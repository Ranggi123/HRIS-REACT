import React, { useState, useEffect, useCallback, useMemo, useRef, memo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../lib/supabase';

const FALLBACK_TABLES = [
  'public_holidays',
  'public_holiday',
  'Public_Holiday',
  'Public_Holidays',
  'holidays',
];

const TABLE_CACHE_KEY = 'supabase_resolved_holiday_table_v1';

// Opsi tetap EnumList untuk kolom Religions
const RELIGION_ENUM_OPTIONS = ['Muslim', 'Hindu', 'Buddhist', 'Christian'];

const TRANSLATIONS = {
  id: {
    loadingRec: 'Memuat data hari libur...',
    importingRec: 'Mengimpor data CSV ke database...',
    title: 'Kalender Hari Libur',
    subtitle: 'Daftar hari libur nasional & perusahaan',
    btnAdd: 'Tambah Libur',
    btnImport: 'Import Data',
    downloadTpl: 'Download Template CSV (.csv)',
    uploadCsv: 'Upload CSV (.csv)',
    btnExport: 'Export',
    exportPdf: 'Export to PDF (.pdf)',
    exportXls: 'Export to Excel (.xls)',
    exportCsv: 'Export to CSV (.csv)',
    btnRefresh: 'Refresh',
    btnLoading: 'Memuat...',
    scheduleHolidays: 'Schedule & Holidays',
    publicHolidaySub: 'Public Holiday',
    seeAll: 'See All',
    showMonth: 'Bulan Ini',
    clearDate: 'Reset Tanggal',
    noHoliday: 'Tidak ada jadwal hari libur pada periode ini.',
    tableNotFound: 'Tabel hari libur (public_holiday / public_holidays) tidak ditemukan atau belum diizinkan (RLS/Grant) di Supabase.',
    createdBy: 'Dibuat Oleh',
    createdOn: 'Dibuat Pada',
    lastEditBy: 'Diedit Oleh',
    lastEditOn: 'Diedit Pada',
    modalAddTitle: 'Tambah Hari Libur Baru',
    modalAddSub: 'Data otomatis tersimpan untuk perusahaan Anda',
    lblHolidayId: 'Public Holiday ID (Otomatis)',
    lblDate: 'Tanggal',
    lblReligion: 'Religions (Pilih satu atau lebih)',
    selectAll: 'Pilih Semua',
    clearAll: 'Reset Pilihan',
    lblRemarks: 'Keterangan Hari Libur (Remarks)',
    phRemarks: 'Contoh: Hari Raya Idul Fitri / Tahun Baru...',
    lblAutoMonthDay: 'Bulan & Hari (Otomatis)',
    btnCancel: 'Batal',
    btnSave: 'Simpan Hari Libur',
    btnSaving: 'Menyimpan...',
    errRequired: 'Tanggal, minimal satu Religion, dan Remarks wajib diisi.',
    importSuccess: 'Berhasil mengimpor {count} data hari libur.',
    importEmpty: 'File CSV kosong atau tidak memiliki baris data yang valid (pastikan kolom Date dan Remarks terisi).',
    importFailed: 'Gagal mengimpor CSV: ',
    months: [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ],
    monthsId: [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ],
    daysInitial: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
    daysFull: ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
  },
  en: {
    loadingRec: 'Loading public holidays...',
    importingRec: 'Importing CSV records to database...',
    title: 'Public Holiday Calendar',
    subtitle: 'View company & national public holidays',
    btnAdd: 'Add Holiday',
    btnImport: 'Import Data',
    downloadTpl: 'Download Template CSV (.csv)',
    uploadCsv: 'Upload CSV (.csv)',
    btnExport: 'Export',
    exportPdf: 'Export to PDF (.pdf)',
    exportXls: 'Export to Excel (.xls)',
    exportCsv: 'Export to CSV (.csv)',
    btnRefresh: 'Refresh',
    btnLoading: 'Loading...',
    scheduleHolidays: 'Schedule & Holidays',
    publicHolidaySub: 'Public Holiday',
    seeAll: 'See All',
    showMonth: 'This Month',
    clearDate: 'Clear Date',
    noHoliday: 'No public holiday records for this period.',
    tableNotFound: 'Public holiday table (public_holiday / public_holidays) was not found or is not exposed/permitted in Supabase.',
    createdBy: 'Created By',
    createdOn: 'Created On',
    lastEditBy: 'Last Edit By',
    lastEditOn: 'Lasted Edit On',
    modalAddTitle: 'Add Public Holiday',
    modalAddSub: 'Record will be saved under your company',
    lblHolidayId: 'Public Holiday ID (Auto)',
    lblDate: 'Date',
    lblReligion: 'Religions (Select one or more)',
    selectAll: 'Select All',
    clearAll: 'Clear',
    lblRemarks: 'Remarks',
    phRemarks: 'e.g. New Year Holiday / Independence Day...',
    lblAutoMonthDay: 'Month & Day (Auto)',
    btnCancel: 'Cancel',
    btnSave: 'Save Holiday',
    btnSaving: 'Saving...',
    errRequired: 'Date, at least one Religion, and Remarks are required.',
    importSuccess: 'Successfully imported {count} public holiday records.',
    importEmpty: 'CSV file is empty or contains no valid rows (ensure Date and Remarks columns are filled).',
    importFailed: 'Failed to import CSV: ',
    months: [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ],
    monthsId: [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ],
    daysInitial: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
    daysFull: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  }
};

const EN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const EN_DAYS = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
];

const MONTH_NAME_TO_INDEX = {
  january: 0, januari: 0, jan: 0,
  february: 1, februari: 1, feb: 1,
  march: 2, maret: 2, mar: 2,
  april: 3, apr: 3,
  may: 4, mei: 4,
  june: 5, juni: 5, jun: 5,
  july: 6, juli: 6, jul: 6,
  august: 7, agustus: 7, aug: 7, agu: 7, ags: 7,
  september: 8, sep: 8, sept: 8,
  october: 9, oktober: 9, oct: 9, okt: 9,
  november: 10, nov: 10,
  december: 11, desember: 11, dec: 11, des: 11,
};

const getPropCaseInsensitive = (obj, candidateNames, fallback = '') => {
  if (!obj) return fallback;
  const keys = Object.keys(obj);
  for (const cand of candidateNames) {
    const normalizedCand = cand.toLowerCase().replace(/[\s_-]/g, '');
    const found = keys.find((k) => k.toLowerCase().replace(/[\s_-]/g, '') === normalizedCand);
    if (found && obj[found] !== null && obj[found] !== undefined && String(obj[found]).trim() !== '') {
      return String(obj[found]).trim();
    }
  }
  return fallback;
};

const matchExistingColKey = (existingKeys, candidates, defaultName) => {
  if (!existingKeys || existingKeys.length === 0) return defaultName;
  for (const cand of candidates) {
    const norm = cand.toLowerCase().replace(/[\s_-]/g, '');
    const found = existingKeys.find((k) => k.toLowerCase().replace(/[\s_-]/g, '') === norm);
    if (found) return found;
  }
  return null;
};

const normalizeEnumListReligions = (rawVal) => {
  const str = String(rawVal || '').trim();
  if (!str) return RELIGION_ENUM_OPTIONS.join(', ');
  if (/^(all|national|nasional|umum)$/i.test(str)) {
    return RELIGION_ENUM_OPTIONS.join(', ');
  }

  const parts = str.split(/[,;/|]+/).map((s) => s.trim()).filter(Boolean);
  const matched = [];

  parts.forEach((p) => {
    const low = p.toLowerCase();
    let canonical = p;
    if (low === 'muslim' || low === 'islam' || low === 'moslem') canonical = 'Muslim';
    else if (low === 'hindu') canonical = 'Hindu';
    else if (low === 'buddhist' || low === 'buddist' || low === 'buddha' || low === 'budha') canonical = 'Buddhist';
    else if (low === 'christian' || low === 'kristen' || low === 'catholic' || low === 'katolik') canonical = 'Christian';

    if (!matched.includes(canonical)) matched.push(canonical);
  });

  return matched.length > 0 ? matched.join(', ') : RELIGION_ENUM_OPTIONS.join(', ');
};

const parseCsvText = (text) => {
  const cleanText = String(text || '').replace(/^\uFEFF/, '');
  const firstLineEnd = cleanText.search(/\r?\n/);
  const firstLine = firstLineEnd === -1 ? cleanText : cleanText.slice(0, firstLineEnd);

  let commaCount = 0;
  let semiCount = 0;
  let inQ = false;
  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') inQ = !inQ;
    else if (!inQ && ch === ',') commaCount++;
    else if (!inQ && ch === ';') semiCount++;
  }
  const delimiter = semiCount > commaCount ? ';' : ',';

  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleanText[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r') {
        if (cleanText[i + 1] === '\n') i++;
        row.push(field.trim());
        if (row.some((c) => c !== '')) rows.push(row);
        row = [];
        field = '';
      } else if (ch === '\n') {
        row.push(field.trim());
        if (row.some((c) => c !== '')) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  row.push(field.trim());
  if (row.some((c) => c !== '')) rows.push(row);

  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.replace(/^\uFEFF/, '').trim());
  return rows.slice(1).map((r) => {
    const obj = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = r[idx] !== undefined ? r[idx] : '';
    });
    return obj;
  });
};

// Auto-deteksi nama tabel asli dari skema OpenAPI Supabase agar tidak memicu error 404 di Console
const discoverHolidayTable = async () => {
  try {
    const cached = sessionStorage.getItem(TABLE_CACHE_KEY);
    if (cached) return { tableName: cached, fromSchema: false };

    const baseUrl = supabase?.supabaseUrl || supabase?.rest?.url?.replace(/\/rest\/v1\/?$/, '');
    const anonKey = supabase?.supabaseKey || supabase?.rest?.headers?.apikey;

    let accessToken = anonKey;
    if (supabase?.auth?.getSession) {
      const { data } = await supabase.auth.getSession();
      if (data?.session?.access_token) {
        accessToken = data.session.access_token;
      }
    }

    if (baseUrl && anonKey) {
      const res = await fetch(`${baseUrl}/rest/v1/`, {
        method: 'GET',
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/openapi+json',
        },
      });

      if (res.ok) {
        const spec = await res.json();
        const availableTables = Object.keys(spec?.paths || {})
          .map((p) => decodeURIComponent(p.replace(/^\//, '')))
          .filter((p) => p && !p.startsWith('rpc/'));

        const exactPriority = [
          'public_holiday',
          'public_holidays',
          'public holiday',
          'Public Holiday',
          'Public_Holiday',
          'Public_Holidays',
          'publicholiday',
          'publicholidays',
          'holidays',
          'holiday',
        ];

        for (const cand of exactPriority) {
          const found = availableTables.find((t) => t.toLowerCase() === cand.toLowerCase());
          if (found) {
            sessionStorage.setItem(TABLE_CACHE_KEY, found);
            return { tableName: found, fromSchema: true, availableTables };
          }
        }

        const fuzzy = availableTables.find((t) => /holiday|libur/i.test(t));
        if (fuzzy) {
          sessionStorage.setItem(TABLE_CACHE_KEY, fuzzy);
          return { tableName: fuzzy, fromSchema: true, availableTables };
        }

        return { tableName: null, fromSchema: true, availableTables };
      }
    }
  } catch (_) {
    // Fallback jika endpoint OpenAPI tidak tersedia
  }
  return { tableName: null, fromSchema: false, availableTables: null };
};

const makeDateKey = (year, monthIndex, day) => {
  const d = new Date(year, monthIndex, day);
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const dt = d.getDate();
  return {
    year: y,
    month: m - 1,
    day: dt,
    dayOfWeek: d.getDay(),
    dateKey: `${y}-${m < 10 ? '0' + m : m}-${dt < 10 ? '0' + dt : dt}`,
    slashDate: `${dt < 10 ? '0' + dt : dt}/${m < 10 ? '0' + m : m}/${y}`,
  };
};

const parseMonthValue = (monthStr) => {
  if (!monthStr) return null;
  const clean = String(monthStr).trim().toLowerCase();
  if (MONTH_NAME_TO_INDEX[clean] !== undefined) return MONTH_NAME_TO_INDEX[clean];
  const num = parseInt(clean, 10);
  if (!isNaN(num) && num >= 1 && num <= 12) return num - 1;
  for (const [key, idx] of Object.entries(MONTH_NAME_TO_INDEX)) {
    if (clean.startsWith(key)) return idx;
  }
  return null;
};

const parseHolidayDate = (dateRaw, monthRaw, dayRaw, createdOnRaw, fallbackYear) => {
  const str = String(dateRaw || '').trim();
  const parsedMonthIdx = parseMonthValue(monthRaw);

  const mIso = str.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
  if (mIso) {
    return makeDateKey(parseInt(mIso[1], 10), parseInt(mIso[2], 10) - 1, parseInt(mIso[3], 10));
  }

  const mSlash = str.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{2,4})/);
  if (mSlash) {
    const n1 = parseInt(mSlash[1], 10);
    const n2 = parseInt(mSlash[2], 10);
    let y = parseInt(mSlash[3], 10);
    if (y < 100) y += 2000;
    if (parsedMonthIdx !== null) {
      if (n2 - 1 === parsedMonthIdx) return makeDateKey(y, parsedMonthIdx, n1);
      if (n1 - 1 === parsedMonthIdx) return makeDateKey(y, parsedMonthIdx, n2);
    }
    if (n1 > 12) return makeDateKey(y, n2 - 1, n1);
    if (n2 > 12) return makeDateKey(y, n1 - 1, n2);
    return makeDateKey(y, n2 - 1, n1);
  }

  if (/^\d{1,2}$/.test(str) && parsedMonthIdx !== null) {
    const dayNum = parseInt(str, 10);
    let yearToUse = fallbackYear;
    const yearMatch = String(monthRaw || '').match(/(\d{4})/) || String(createdOnRaw || '').match(/(\d{4})/);
    if (yearMatch) yearToUse = parseInt(yearMatch[1], 10);
    return makeDateKey(yearToUse, parsedMonthIdx, dayNum);
  }

  if ((!str || str === '-') && /^\d{1,2}$/.test(String(dayRaw || '').trim()) && parsedMonthIdx !== null) {
    const dayNum = parseInt(String(dayRaw).trim(), 10);
    let yearToUse = fallbackYear;
    const yearMatch = String(monthRaw || '').match(/(\d{4})/) || String(createdOnRaw || '').match(/(\d{4})/);
    if (yearMatch) yearToUse = parseInt(yearMatch[1], 10);
    return makeDateKey(yearToUse, parsedMonthIdx, dayNum);
  }

  const mText = str.match(/^(\d{1,2})[\s\-\/]+([a-zA-Z]+)[\s\-\/]+(\d{2,4})/);
  if (mText) {
    const d = parseInt(mText[1], 10);
    const mIdx = parseMonthValue(mText[2]);
    let y = parseInt(mText[3], 10);
    if (y < 100) y += 2000;
    if (mIdx !== null) return makeDateKey(y, mIdx, d);
  }

  if (str && str !== '-') {
    const nativeParsed = new Date(str);
    if (!isNaN(nativeParsed.getTime())) {
      return makeDateKey(nativeParsed.getFullYear(), nativeParsed.getMonth(), nativeParsed.getDate());
    }
  }

  return null;
};

const resolveDayName = (h, daysFull) => {
  if (h.parsed) {
    return daysFull[h.parsed.dayOfWeek];
  }
  const raw = String(h.dayRaw || '').trim();
  if (raw && raw !== '-' && !/^\d+$/.test(raw)) {
    return raw;
  }
  return '-';
};

const escapeHtml = (val) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

// Sel Tanggal Minimalis sesuai desain:
// - Kosong untuk hari sebelum tgl 1 & sesudah akhir bulan
// - Hari Ini: Lingkaran ungu/indigo solid (#5850EC / bg-indigo-600) teks putih
// - Hari Libur: Lingkaran merah muda lembut (bg-red-50/90) teks merah
// - Hari Minggu biasa: Teks merah tanpa background
const MinimalDayCell = memo(function MinimalDayCell({
  cell,
  hasHoliday,
  holidayTooltip,
  isToday,
  isSelected,
  onSelectCell,
}) {
  if (cell.isEmpty) {
    return <div className="h-10 sm:h-11" />;
  }

  const isSunday = cell.dayOfWeek === 0;

  let circleClass = 'text-slate-700 hover:bg-slate-100 font-semibold';
  if (isToday) {
    circleClass = 'bg-[#5850ec] text-white font-bold shadow-xs';
  } else if (hasHoliday) {
    circleClass = 'bg-[#fde8e8] text-red-600 font-semibold hover:bg-red-100';
  } else if (isSunday) {
    circleClass = 'text-red-500 font-medium hover:bg-red-50/60';
  }

  const selectedRing = isSelected && !isToday ? 'ring-2 ring-[#5850ec] ring-offset-1' : '';

  return (
    <div className="h-10 sm:h-11 flex items-center justify-center">
      <button
        type="button"
        onClick={() => onSelectCell(cell)}
        title={holidayTooltip || undefined}
        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-sm transition cursor-pointer select-none ${circleClass} ${selectedRing}`}
      >
        {cell.day}
      </button>
    </div>
  );
});

// Item Kartu Hari Libur di bagian bawah ("Schedule & Holidays") persis sesuai gambar
const ScheduleHolidayCard = memo(function ScheduleHolidayCard({
  h,
  rowKey,
  isExpanded,
  onToggle,
  t,
}) {
  const slashDate = h.parsed ? h.parsed.slashDate : h.dateRaw || '-';
  const dayName = resolveDayName(h, t.daysFull);

  return (
    <div
      onClick={() => onToggle(rowKey)}
      className="bg-[#f8f9fb] hover:bg-[#f1f4f9] border border-slate-100 rounded-2xl px-4 py-3.5 transition cursor-pointer"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          {/* Icon Kalender Bulat Merah Muda */}
          <div className="w-10 h-10 rounded-full bg-[#fde8e8] flex items-center justify-center shrink-0">
            <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" strokeWidth="1.8" />
              <line x1="16" y1="2" x2="16" y2="6" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="8" y1="2" x2="8" y2="6" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="3" y1="10" x2="21" y2="10" strokeWidth="1.8" />
              <circle cx="8.5" cy="14" r="1" fill="currentColor" stroke="none" />
              <circle cx="12" cy="14" r="1" fill="currentColor" stroke="none" />
              <circle cx="15.5" cy="14" r="1" fill="currentColor" stroke="none" />
              <circle cx="8.5" cy="17.5" r="1" fill="currentColor" stroke="none" />
              <circle cx="12" cy="17.5" r="1" fill="currentColor" stroke="none" />
            </svg>
          </div>

          {/* Nama Libur & Subtitle Public Holiday */}
          <div className="min-w-0">
            <h5 className="text-sm font-bold text-slate-800 leading-snug break-words">
              {h.remarks}
            </h5>
            <p className="text-xs text-slate-400 font-medium mt-0.5">
              {t.publicHolidaySub}
            </p>
          </div>
        </div>

        {/* Tanggal Format DD/MM/YYYY di sisi kanan */}
        <span className="text-xs font-semibold text-slate-500 shrink-0 tabular-nums">
          {slashDate}
        </span>
      </div>

      {/* Detail Lengkap jika kartu diklik */}
      {isExpanded && (
        <div className="mt-3 pt-3 border-t border-slate-200/70 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs text-slate-600">
          <div>
            <span className="text-[10px] uppercase tracking-wider text-slate-400 block font-semibold">ID / Day</span>
            <span className="font-semibold text-slate-700">{h.holidayId} • {dayName}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-slate-400 block font-semibold">Religions</span>
            <span className="font-semibold text-slate-700">{h.religions || '-'}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-slate-400 block font-semibold">{t.createdBy}</span>
            <span className="font-medium text-slate-700">{h.createdBy} ({h.createdOn})</span>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-slate-400 block font-semibold">{t.lastEditBy}</span>
            <span className="font-medium text-slate-700">{h.lastEditBy} ({h.lastedEditOn})</span>
          </div>
        </div>
      )}
    </div>
  );
});

export default function PublicHoliday() {
  useEffect(() => {
    const handleContextMenu = (e) => e.preventDefault();
    const handleKeyDown = (e) => {
      if (
        e.key === 'F12' ||
        e.keyCode === 123 ||
        (e.ctrlKey && e.shiftKey && ['I', 'J', 'C', 'i', 'j', 'c'].includes(e.key)) ||
        (e.metaKey && e.altKey && ['I', 'J', 'C', 'i', 'j', 'c'].includes(e.key)) ||
        (e.ctrlKey && ['U', 'u', 'S', 's'].includes(e.key)) ||
        (e.metaKey && ['U', 'u', 'S', 's'].includes(e.key))
      ) {
        e.preventDefault();
      }
    };
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const context = useOutletContext() || {};
  const currentUser = context.currentUser;
  const currentLang = context.currentLang === 'id' ? 'id' : 'en';
  const t = TRANSLATIONS[currentLang];

  const userCompanyDisplay = useMemo(
    () => getPropCaseInsensitive(currentUser, ['company', 'Company Name', 'companyuid', 'company_uid'], ''),
    [currentUser]
  );
  const userCompanyLower = userCompanyDisplay.trim().toLowerCase();

  const userDisplayName = useMemo(
    () => getPropCaseInsensitive(currentUser, ['name', 'nama', 'fullname', 'full_name', 'email', 'username'], 'User'),
    [currentUser]
  );
  const hasUser = Boolean(currentUser);

  const todayInfo = useMemo(() => {
    const now = new Date();
    return makeDateKey(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const [currentMonth, setCurrentMonth] = useState(todayInfo.month);
  const [currentYear, setCurrentYear] = useState(todayInfo.year);
  const [selectedDateKey, setSelectedDateKey] = useState(null);
  const [seeAllYear, setSeeAllYear] = useState(false);

  const [holidays, setHolidays] = useState([]);
  const [allExistingIds, setAllExistingIds] = useState(() => new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState(null);
  const [tableMissingError, setTableMissingError] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  const resolvedTableRef = useRef('public_holiday');
  const sampleColumnsRef = useRef([]);
  const csvFileInputRef = useRef(null);

  // State Dropdown Import & Export
  const [showImportMenu, setShowImportMenu] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const importMenuRef = useRef(null);
  const exportMenuRef = useRef(null);

  // State Modal Add Holiday (Religions berupa array EnumList)
  const [showAddModal, setShowAddModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [formData, setFormData] = useState({
    holidayId: '',
    date: todayInfo.dateKey,
    selectedReligions: [...RELIGION_ENUM_OPTIONS],
    remarks: '',
  });

  useEffect(() => {
    if (!showImportMenu && !showExportMenu) return;
    const handleClickOutside = (e) => {
      if (importMenuRef.current && !importMenuRef.current.contains(e.target)) {
        setShowImportMenu(false);
      }
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showImportMenu, showExportMenu]);

  const fetchHolidays = useCallback(async () => {
    if (!hasUser) return;
    setIsLoading(true);
    setTableMissingError(false);

    try {
      let rawData = null;
      const discovery = await discoverHolidayTable();

      if (discovery.tableName) {
        resolvedTableRef.current = discovery.tableName;
        const { data, error } = await supabase.from(discovery.tableName).select('*').limit(3000);
        if (!error && data) {
          rawData = data;
        } else {
          sessionStorage.removeItem(TABLE_CACHE_KEY);
        }
      }

      if (rawData === null && !discovery.fromSchema) {
        for (const tbl of FALLBACK_TABLES) {
          const { data, error } = await supabase.from(tbl).select('*').limit(3000);
          if (!error && data) {
            rawData = data;
            resolvedTableRef.current = tbl;
            sessionStorage.setItem(TABLE_CACHE_KEY, tbl);
            break;
          }
        }
      }

      if (rawData === null) {
        setTableMissingError(true);
        setHolidays([]);
        return;
      }

      if (rawData.length > 0) {
        sampleColumnsRef.current = Object.keys(rawData[0]);
        const defaultYear = new Date().getFullYear();
        const mapped = [];
        const idSet = new Set();

        for (let index = 0; index < rawData.length; index++) {
          const row = rawData[index];
          const rawId = getPropCaseInsensitive(row, ['Public Holiday ID', 'public_holiday_id', 'publicholidayid', 'id'], '');
          if (rawId) idSet.add(rawId);

          const company = getPropCaseInsensitive(row, ['company', 'Company', 'Company Name', 'company_uid'], '');
          const companyLower = company.trim().toLowerCase();

          if (userCompanyLower && companyLower !== userCompanyLower) continue;

          const holidayId = rawId || `PH-${index + 1}`;
          const religions = getPropCaseInsensitive(row, ['Religions', 'religions', 'Religion', 'religion'], 'Muslim, Hindu, Buddhist, Christian');
          const dateRaw = getPropCaseInsensitive(row, ['Date', 'date', 'holiday_date'], '');
          const monthRaw = getPropCaseInsensitive(row, ['Month', 'month'], '');
          const dayRaw = getPropCaseInsensitive(row, ['Day', 'day'], '');
          const remarks = getPropCaseInsensitive(row, ['Remarks', 'remarks', 'Remark', 'description', 'holiday_name'], '-');
          const createdOn = getPropCaseInsensitive(row, ['Created On', 'created_on', 'createdon', 'created_at'], '-');
          const createdBy = getPropCaseInsensitive(row, ['Created By', 'created_by', 'createdby'], '-');
          const lastedEditOn = getPropCaseInsensitive(row, ['Lasted Edit On', 'lasted_edit_on', 'Last Edit On', 'last_edit_on', 'updated_at'], '-');
          const lastEditBy = getPropCaseInsensitive(row, ['Last Edit By', 'last_edit_by', 'lasteditby', 'updated_by'], '-');

          const parsed = parseHolidayDate(dateRaw, monthRaw, dayRaw, createdOn, defaultYear);
          const sortTime = parsed ? parsed.year * 10000 + parsed.month * 100 + parsed.day : 99999999;

          mapped.push({
            holidayId,
            company,
            religions,
            dateRaw,
            monthRaw,
            dayRaw,
            remarks,
            createdOn,
            createdBy,
            lastedEditOn,
            lastEditBy,
            parsed,
            dateKey: parsed ? parsed.dateKey : '',
            sortTime,
          });
        }

        mapped.sort((a, b) => a.sortTime - b.sortTime || a.remarks.localeCompare(b.remarks));
        setAllExistingIds(idSet);
        setHolidays(mapped);
      } else {
        setAllExistingIds(new Set());
        setHolidays([]);
      }
    } catch (err) {
      console.warn('Gagal mengambil data hari libur:', err);
    } finally {
      setIsLoading(false);
    }
  }, [hasUser, userCompanyLower]);

  useEffect(() => {
    fetchHolidays();
  }, [fetchHolidays]);

  // Pre-index O(1) berdasarkan DateKey, Year, dan Year-Month
  const indexedData = useMemo(() => {
    const byDate = {};
    const byYear = {};
    const byYearMonth = {};

    for (let i = 0; i < holidays.length; i++) {
      const h = holidays[i];
      if (h.dateKey) {
        if (!byDate[h.dateKey]) byDate[h.dateKey] = [];
        byDate[h.dateKey].push(h);
      }
      if (h.parsed) {
        const y = h.parsed.year;
        const ym = `${y}-${h.parsed.month}`;
        if (!byYear[y]) byYear[y] = [];
        byYear[y].push(h);

        if (!byYearMonth[ym]) byYearMonth[ym] = [];
        byYearMonth[ym].push(h);
      }
    }

    return { byDate, byYear, byYearMonth };
  }, [holidays]);

  const yearList = indexedData.byYear[currentYear] || [];
  const monthList = indexedData.byYearMonth[`${currentYear}-${currentMonth}`] || [];

  const displayedList = useMemo(() => {
    if (selectedDateKey) {
      return indexedData.byDate[selectedDateKey] || [];
    }
    return seeAllYear ? yearList : monthList;
  }, [indexedData, selectedDateKey, seeAllYear, yearList, monthList]);

  // Generator Batch Public Holiday ID berurutan & bebas bentrok
  const generateSequentialHolidayIds = useCallback(
    (yearForPrefix, count = 1) => {
      const yr = yearForPrefix || currentYear;
      const prefix = `PH-${yr}-`;
      const regex = new RegExp(`^PH-${yr}-(\\d{1,5})$`, 'i');

      let maxSeq = 0;
      allExistingIds.forEach((idStr) => {
        const m = String(idStr).match(regex);
        if (m) {
          const num = parseInt(m[1], 10);
          if (num > maxSeq) maxSeq = num;
        }
      });

      const used = new Set(allExistingIds);
      const result = [];
      let nextNum = maxSeq + 1;

      while (result.length < count) {
        const candidate = `${prefix}${String(nextNum).padStart(3, '0')}`;
        if (!used.has(candidate)) {
          used.add(candidate);
          result.push(candidate);
        }
        nextNum++;
      }

      return result;
    },
    [allExistingIds, currentYear]
  );

  const buildDbRecord = useCallback(
    ({ holidayId, dateKey, monthNameEn, dayNameEn, religions, remarks, nowIso }, useSnakeFallback = false) => {
      const cols = sampleColumnsRef.current;

      if (!useSnakeFallback && cols.length > 0) {
        const payload = {};
        const setIfFound = (candidates, val) => {
          const key = matchExistingColKey(cols, candidates, null);
          if (key) payload[key] = val;
        };

        setIfFound(['Public Holiday ID', 'public_holiday_id', 'publicholidayid'], holidayId);
        setIfFound(['company', 'Company', 'Company Name', 'company_uid'], userCompanyDisplay);
        setIfFound(['Religions', 'religions', 'Religion', 'religion'], religions);
        setIfFound(['Date', 'date', 'holiday_date'], dateKey);
        setIfFound(['Month', 'month'], monthNameEn);
        setIfFound(['Day', 'day'], dayNameEn);
        setIfFound(['Remarks', 'remarks', 'Remark', 'description', 'holiday_name'], remarks);
        setIfFound(['Created On', 'created_on', 'createdon'], nowIso);
        setIfFound(['Created By', 'created_by', 'createdby'], userDisplayName);
        setIfFound(['Lasted Edit On', 'lasted_edit_on', 'Last Edit On', 'last_edit_on'], nowIso);
        setIfFound(['Last Edit By', 'last_edit_by', 'lasteditby'], userDisplayName);
        return payload;
      }

      if (useSnakeFallback) {
        return {
          public_holiday_id: holidayId,
          company: userCompanyDisplay,
          religions,
          date: dateKey,
          month: monthNameEn,
          day: dayNameEn,
          remarks,
          created_on: nowIso,
          created_by: userDisplayName,
          lasted_edit_on: nowIso,
          last_edit_by: userDisplayName,
        };
      }

      return {
        'Public Holiday ID': holidayId,
        company: userCompanyDisplay,
        Religions: religions,
        Date: dateKey,
        Month: monthNameEn,
        Day: dayNameEn,
        Remarks: remarks,
        'Created On': nowIso,
        'Created By': userDisplayName,
        'Lasted Edit On': nowIso,
        'Last Edit By': userDisplayName,
      };
    },
    [userCompanyDisplay, userDisplayName]
  );

  const handleOpenAddModal = useCallback(() => {
    const defaultDate =
      selectedDateKey ||
      `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`;
    const yr = parseInt(defaultDate.slice(0, 4), 10) || currentYear;
    const [nextId] = generateSequentialHolidayIds(yr, 1);

    setFormError('');
    setFormData({
      holidayId: nextId,
      date: defaultDate,
      selectedReligions: [...RELIGION_ENUM_OPTIONS],
      remarks: '',
    });
    setShowAddModal(true);
  }, [selectedDateKey, currentYear, currentMonth, generateSequentialHolidayIds]);

  const handleToggleReligionOption = useCallback((relOption) => {
    setFormData((prev) => {
      const exists = prev.selectedReligions.includes(relOption);
      const updated = exists
        ? prev.selectedReligions.filter((item) => item !== relOption)
        : RELIGION_ENUM_OPTIONS.filter((opt) => opt === relOption || prev.selectedReligions.includes(opt));
      return { ...prev, selectedReligions: updated };
    });
  }, []);

  const handleSaveHoliday = async (e) => {
    e.preventDefault();
    if (!formData.date || formData.selectedReligions.length === 0 || !formData.remarks.trim()) {
      setFormError(t.errRequired);
      return;
    }

    setIsSaving(true);
    setFormError('');

    try {
      const [yStr, mStr, dStr] = formData.date.split('-');
      const dateInfo = makeDateKey(parseInt(yStr, 10), parseInt(mStr, 10) - 1, parseInt(dStr, 10));
      const monthNameEn = EN_MONTHS[dateInfo.month];
      const dayNameEn = EN_DAYS[dateInfo.dayOfWeek];
      const nowIso = new Date().toISOString().slice(0, 19).replace('T', ' ');
      const finalId = formData.holidayId.trim() || generateSequentialHolidayIds(dateInfo.year, 1)[0];
      const religionsStr = formData.selectedReligions.join(', ');

      const recordInput = {
        holidayId: finalId,
        dateKey: formData.date,
        monthNameEn,
        dayNameEn,
        religions: religionsStr,
        remarks: formData.remarks.trim(),
        nowIso,
      };

      const targetTable = resolvedTableRef.current || 'public_holiday';
      let { error } = await supabase.from(targetTable).insert([buildDbRecord(recordInput, false)]);

      if (error && sampleColumnsRef.current.length === 0) {
        const retry = await supabase.from(targetTable).insert([buildDbRecord(recordInput, true)]);
        error = retry.error;
      }

      if (error) {
        setFormError(error.message || 'Failed to save public holiday.');
        return;
      }

      setShowAddModal(false);
      setCurrentYear(dateInfo.year);
      setCurrentMonth(dateInfo.month);
      await fetchHolidays();
    } catch (err) {
      setFormError(err?.message || 'Unexpected error occurred.');
    } finally {
      setIsSaving(false);
    }
  };

  // Download Template CSV
  const handleDownloadCsvTemplate = useCallback(() => {
    setShowImportMenu(false);
    const sampleYear = currentYear;
    const templateLines = [
      'Date,Religions,Remarks',
      `${sampleYear}-01-01,"Muslim, Hindu, Buddhist, Christian",Tahun Baru Masehi`,
      `${sampleYear}-03-19,Hindu,Hari Suci Nyepi`,
      `${sampleYear}-03-20,Muslim,Hari Raya Idul Fitri`,
      `${sampleYear}-05-31,Buddhist,Hari Raya Waisak`,
      `${sampleYear}-12-25,Christian,Hari Raya Natal (Kelahiran Yesus Kristus)`,
    ];

    const blob = new Blob(['\uFEFF' + templateLines.join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Template_Import_Public_Holiday_${sampleYear}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [currentYear]);

  const handleTriggerUploadCsv = useCallback(() => {
    setShowImportMenu(false);
    setImportFeedback(null);
    if (csvFileInputRef.current) {
      csvFileInputRef.current.value = '';
      csvFileInputRef.current.click();
    }
  }, []);

  // Proses Upload CSV & Bulk Insert dengan Public Holiday ID Otomatis
  const handleCsvFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    setImportFeedback(null);

    try {
      const text = await file.text();
      const parsedObjects = parseCsvText(text);

      if (parsedObjects.length === 0) {
        setImportFeedback({ type: 'error', message: t.importEmpty });
        return;
      }

      const nowIso = new Date().toISOString().slice(0, 19).replace('T', ' ');
      const defaultYear = currentYear;
      const validItems = [];

      for (let i = 0; i < parsedObjects.length; i++) {
        const row = parsedObjects[i];
        const dateRaw = getPropCaseInsensitive(row, ['Date', 'date', 'Tanggal', 'tanggal', 'holiday_date'], '');
        const monthRaw = getPropCaseInsensitive(row, ['Month', 'month', 'Bulan', 'bulan'], '');
        const dayRaw = getPropCaseInsensitive(row, ['Day', 'day', 'Hari', 'hari'], '');
        const remarksRaw = getPropCaseInsensitive(
          row,
          ['Remarks', 'remarks', 'Remark', 'remark', 'Keterangan', 'keterangan', 'Description', 'holiday_name'],
          ''
        );
        const religionsRaw = getPropCaseInsensitive(
          row,
          ['Religions', 'religions', 'Religion', 'religion', 'Agama', 'agama', 'Category'],
          ''
        );

        const parsedDate = parseHolidayDate(dateRaw, monthRaw, dayRaw, '', defaultYear);
        if (!parsedDate || !remarksRaw) continue;

        validItems.push({
          parsedDate,
          religions: normalizeEnumListReligions(religionsRaw),
          remarks: remarksRaw,
        });
      }

      if (validItems.length === 0) {
        setImportFeedback({ type: 'error', message: t.importEmpty });
        return;
      }

      const usedSet = new Set(allExistingIds);
      const maxPerYear = {};

      const getNextAutoIdForYear = (yr) => {
        if (maxPerYear[yr] === undefined) {
          const regex = new RegExp(`^PH-${yr}-(\\d{1,5})$`, 'i');
          let maxSeq = 0;
          usedSet.forEach((idStr) => {
            const m = String(idStr).match(regex);
            if (m) {
              const num = parseInt(m[1], 10);
              if (num > maxSeq) maxSeq = num;
            }
          });
          maxPerYear[yr] = maxSeq;
        }

        let nextNum = maxPerYear[yr] + 1;
        let candidate = `PH-${yr}-${String(nextNum).padStart(3, '0')}`;
        while (usedSet.has(candidate)) {
          nextNum++;
          candidate = `PH-${yr}-${String(nextNum).padStart(3, '0')}`;
        }
        maxPerYear[yr] = nextNum;
        usedSet.add(candidate);
        return candidate;
      };

      const preparedRecords = validItems.map((item) => {
        const autoId = getNextAutoIdForYear(item.parsedDate.year);
        return {
          holidayId: autoId,
          dateKey: item.parsedDate.dateKey,
          monthNameEn: EN_MONTHS[item.parsedDate.month],
          dayNameEn: EN_DAYS[item.parsedDate.dayOfWeek],
          religions: item.religions,
          remarks: item.remarks,
          nowIso,
        };
      });

      const targetTable = resolvedTableRef.current || 'public_holiday';
      const payloadPrimary = preparedRecords.map((rec) => buildDbRecord(rec, false));

      let { error } = await supabase.from(targetTable).insert(payloadPrimary);

      if (error && sampleColumnsRef.current.length === 0) {
        const payloadFallback = preparedRecords.map((rec) => buildDbRecord(rec, true));
        const retry = await supabase.from(targetTable).insert(payloadFallback);
        error = retry.error;
      }

      if (error) {
        setImportFeedback({
          type: 'error',
          message: `${t.importFailed}${error.message}`,
        });
        return;
      }

      const firstImported = validItems[0].parsedDate;
      setCurrentYear(firstImported.year);
      setCurrentMonth(firstImported.month);
      setSelectedDateKey(null);

      await fetchHolidays();

      setImportFeedback({
        type: 'success',
        message: t.importSuccess.replace('{count}', String(preparedRecords.length)),
      });
    } catch (err) {
      setImportFeedback({
        type: 'error',
        message: `${t.importFailed}${err?.message || 'Unknown error'}`,
      });
    } finally {
      setIsImporting(false);
      if (csvFileInputRef.current) csvFileInputRef.current.value = '';
    }
  };

  // Data yang diekspor
  const getExportRows = useCallback(() => {
    const source = displayedList.length > 0 ? displayedList : yearList.length > 0 ? yearList : holidays;
    return source.map((h) => {
      const formattedDate = h.parsed ? h.parsed.dateKey : h.dateRaw || '-';
      const formattedMonth = h.parsed ? t.monthsId[h.parsed.month] : h.monthRaw || '-';
      const formattedDay = resolveDayName(h, t.daysFull);
      return {
        holidayId: h.holidayId,
        company: h.company || userCompanyDisplay || '-',
        religions: h.religions || '-',
        date: formattedDate,
        month: formattedMonth,
        day: formattedDay,
        remarks: h.remarks || '-',
        createdOn: h.createdOn || '-',
        createdBy: h.createdBy || '-',
        lastedEditOn: h.lastedEditOn || '-',
        lastEditBy: h.lastEditBy || '-',
      };
    });
  }, [displayedList, yearList, holidays, t.monthsId, t.daysFull, userCompanyDisplay]);

  const handleExportCsv = useCallback(() => {
    setShowExportMenu(false);
    const rows = getExportRows();
    const headers = [
      'Public Holiday ID',
      'company',
      'Religions',
      'Date',
      'Month',
      'Day',
      'Remarks',
      'Created On',
      'Created By',
      'Lasted Edit On',
      'Last Edit By',
    ];

    const escapeCsv = (val) => {
      const s = String(val ?? '');
      if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
      return s;
    };

    const csvLines = [
      headers.map(escapeCsv).join(','),
      ...rows.map((r) =>
        [
          r.holidayId,
          r.company,
          r.religions,
          r.date,
          r.month,
          r.day,
          r.remarks,
          r.createdOn,
          r.createdBy,
          r.lastedEditOn,
          r.lastEditBy,
        ]
          .map(escapeCsv)
          .join(',')
      ),
    ];

    const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Public_Holiday_${userCompanyDisplay || 'Company'}_${currentYear}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [getExportRows, userCompanyDisplay, currentYear]);

  const handleExportExcel = useCallback(() => {
    setShowExportMenu(false);
    const rows = getExportRows();
    const tableHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="UTF-8" />
        <style>
          table { border-collapse: collapse; font-family: Arial, sans-serif; font-size: 12px; }
          th { background-color: #1e3a8a; color: #ffffff; font-weight: bold; padding: 8px 12px; border: 1px solid #cbd5e1; text-align: left; }
          td { padding: 7px 12px; border: 1px solid #cbd5e1; color: #1e293b; }
          tr:nth-child(even) td { background-color: #f8fafc; }
        </style>
      </head>
      <body>
        <table>
          <thead>
            <tr>
              <th>Public Holiday ID</th>
              <th>Company</th>
              <th>Religions</th>
              <th>Date</th>
              <th>Month</th>
              <th>Day</th>
              <th>Remarks</th>
              <th>Created On</th>
              <th>Created By</th>
              <th>Lasted Edit On</th>
              <th>Last Edit By</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) => `
              <tr>
                <td>${escapeHtml(r.holidayId)}</td>
                <td>${escapeHtml(r.company)}</td>
                <td>${escapeHtml(r.religions)}</td>
                <td>${escapeHtml(r.date)}</td>
                <td>${escapeHtml(r.month)}</td>
                <td>${escapeHtml(r.day)}</td>
                <td>${escapeHtml(r.remarks)}</td>
                <td>${escapeHtml(r.createdOn)}</td>
                <td>${escapeHtml(r.createdBy)}</td>
                <td>${escapeHtml(r.lastedEditOn)}</td>
                <td>${escapeHtml(r.lastEditBy)}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob(['\uFEFF' + tableHtml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Public_Holiday_${userCompanyDisplay || 'Company'}_${currentYear}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [getExportRows, userCompanyDisplay, currentYear]);

  const handleExportPdf = useCallback(() => {
    setShowExportMenu(false);
    const rows = getExportRows();
    const printWin = window.open('', '_blank', 'width=1024,height=768');
    if (!printWin) return;

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8" />
        <title>Public Holiday - ${escapeHtml(userCompanyDisplay || '')} (${currentYear})</title>
        <style>
          @page { size: landscape; margin: 14mm; }
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a; margin: 0; padding: 0; }
          .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 16px; }
          .title { font-size: 20px; font-weight: 800; margin: 0; color: #0f172a; }
          .subtitle { font-size: 12px; color: #64748b; margin-top: 4px; }
          .meta { font-size: 11px; color: #475569; text-align: right; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; }
          th { background-color: #f1f5f9; color: #334155; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; padding: 9px 10px; border: 1px solid #cbd5e1; text-align: left; }
          td { padding: 8px 10px; border: 1px solid #cbd5e1; vertical-align: top; }
          tr:nth-child(even) td { background-color: #f8fafc; }
          .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; background: #fee2e2; color: #991b1b; font-weight: 600; font-size: 10px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h1 class="title">${escapeHtml(t.title)} - ${currentYear}</h1>
            <div class="subtitle">${escapeHtml(userCompanyDisplay || '-')}</div>
          </div>
          <div class="meta">Total: <strong>${rows.length}</strong></div>
        </div>
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Date</th>
              <th>Month</th>
              <th>Day</th>
              <th>Remarks</th>
              <th>Religions</th>
              <th>Company</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) => `
              <tr>
                <td>${escapeHtml(r.holidayId)}</td>
                <td>${escapeHtml(r.date)}</td>
                <td>${escapeHtml(r.month)}</td>
                <td><strong>${escapeHtml(r.day)}</strong></td>
                <td><strong>${escapeHtml(r.remarks)}</strong></td>
                <td><span class="badge">${escapeHtml(r.religions)}</span></td>
                <td>${escapeHtml(r.company)}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.focus();
              window.print();
            }, 250);
          };
        </script>
      </body>
      </html>
    `;

    printWin.document.open();
    printWin.document.write(htmlContent);
    printWin.document.close();
  }, [getExportRows, userCompanyDisplay, currentYear, t.title]);

  const handlePrevMonth = useCallback(() => {
    setSelectedDateKey(null);
    setCurrentMonth((prevM) => {
      if (prevM === 0) {
        setCurrentYear((y) => y - 1);
        return 11;
      }
      return prevM - 1;
    });
  }, []);

  const handleNextMonth = useCallback(() => {
    setSelectedDateKey(null);
    setCurrentMonth((prevM) => {
      if (prevM === 11) {
        setCurrentYear((y) => y + 1);
        return 0;
      }
      return prevM + 1;
    });
  }, []);

  const handleSelectCell = useCallback((cell) => {
    setSelectedDateKey((prev) => (prev === cell.dateKey ? null : cell.dateKey));
  }, []);

  const handleToggleExpand = useCallback((rowKey) => {
    setExpandedId((prev) => (prev === rowKey ? null : rowKey));
  }, []);

  const modalPreviewMonthDay = useMemo(() => {
    if (!formData.date) return '-';
    const parts = formData.date.split('-');
    if (parts.length !== 3) return '-';
    const info = makeDateKey(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    return `${t.daysFull[info.dayOfWeek]}, ${t.monthsId[info.month]} ${info.year}`;
  }, [formData.date, t.daysFull, t.monthsId]);

  // Pembentukan Sel Kalender Minimalis (tanpa angka bulan sebelum/sesudah agar bersih persis gambar)
  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

    const cells = [];

    for (let i = 0; i < firstDayOfMonth; i++) {
      cells.push({
        isEmpty: true,
        key: `empty-start-${i}`,
      });
    }

    const curM = currentMonth + 1;
    const curMStr = curM < 10 ? '0' + curM : String(curM);
    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${currentYear}-${curMStr}-${d < 10 ? '0' + d : d}`;
      cells.push({
        isEmpty: false,
        key: dateKey,
        day: d,
        month: currentMonth,
        year: currentYear,
        dayOfWeek: (firstDayOfMonth + d - 1) % 7,
        dateKey,
      });
    }

    const remaining = (7 - (cells.length % 7)) % 7;
    for (let i = 0; i < remaining; i++) {
      cells.push({
        isEmpty: true,
        key: `empty-end-${i}`,
      });
    }

    return cells;
  }, [currentYear, currentMonth]);

  const allReligionsSelected = formData.selectedReligions.length === RELIGION_ENUM_OPTIONS.length;

  return (
    <div className="space-y-4">
      {/* Hidden Input File untuk Upload CSV */}
      <input
        ref={csvFileInputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={handleCsvFileChange}
        className="hidden"
      />

      {/* SATU CARD MENYATU: KALENDER MINIMALIS + SCHEDULE & HOLIDAYS LIST */}
      <div className="bg-white rounded-3xl shadow-sm border border-slate-200/80 p-5 sm:p-7 relative">
        {(isLoading || isImporting) && (
          <div className="absolute inset-0 bg-white/80 z-20 flex flex-col items-center justify-center rounded-3xl">
            <svg className="animate-spin h-8 w-8 text-indigo-600 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span className="text-xs font-semibold text-indigo-600">
              {isImporting ? t.importingRec : t.loadingRec}
            </span>
          </div>
        )}

        {/* Top Bar: Judul + Action Buttons (+ Add Holiday | Import Data | Export | Refresh) */}
        <div className="flex flex-wrap justify-between items-center gap-3 pb-5 mb-5 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                {t.title}
              </h3>
              {userCompanyDisplay && (
                <span className="text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/80 px-2.5 py-0.5 rounded-full">
                  {userCompanyDisplay}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">{t.subtitle}</p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* 1. + Add Holiday */}
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-xs transition cursor-pointer active:scale-95"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
              </svg>
              <span>{t.btnAdd}</span>
            </button>

            {/* 2. Import Data Dropdown */}
            <div className="relative" ref={importMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setShowExportMenu(false);
                  setShowImportMenu((prev) => !prev);
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-xs transition cursor-pointer active:scale-95"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M16 10l-4-4m0 0L8 10m4-4v12" />
                </svg>
                <span>{t.btnImport}</span>
                <svg
                  className={`w-3.5 h-3.5 ml-0.5 transition-transform duration-150 ${showImportMenu ? 'rotate-180' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {showImportMenu && (
                <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-lg border border-gray-200 py-2 z-30">
                  <button
                    type="button"
                    onClick={handleDownloadCsvTemplate}
                    className="w-full px-4 py-2.5 text-left text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-3 transition cursor-pointer"
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                    <span>{t.downloadTpl}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleTriggerUploadCsv}
                    className="w-full px-4 py-2.5 text-left text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-3 transition cursor-pointer"
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shrink-0" />
                    <span>{t.uploadCsv}</span>
                  </button>
                </div>
              )}
            </div>

            {/* 3. Export Dropdown */}
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setShowImportMenu(false);
                  setShowExportMenu((prev) => !prev);
                }}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-xs transition cursor-pointer active:scale-95"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V4" />
                </svg>
                <span>{t.btnExport}</span>
                <svg
                  className={`w-3.5 h-3.5 ml-0.5 transition-transform duration-150 ${showExportMenu ? 'rotate-180' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {showExportMenu && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-lg border border-gray-200 py-2 z-30">
                  <button
                    type="button"
                    onClick={handleExportPdf}
                    className="w-full px-4 py-2.5 text-left text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-3 transition cursor-pointer"
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
                    <span>{t.exportPdf}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="w-full px-4 py-2.5 text-left text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-3 transition cursor-pointer"
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                    <span>{t.exportXls}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="w-full px-4 py-2.5 text-left text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-3 transition cursor-pointer"
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0" />
                    <span>{t.exportCsv}</span>
                  </button>
                </div>
              )}
            </div>

            {/* 4. Refresh */}
            <button
              type="button"
              onClick={fetchHolidays}
              disabled={isLoading || isImporting}
              className="px-4 py-2 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-full text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-2xs transition cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <svg className={`w-4 h-4 ${isLoading ? 'animate-spin text-blue-600' : 'text-gray-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>{isLoading ? t.btnLoading : t.btnRefresh}</span>
            </button>
          </div>
        </div>

        {/* Notifikasi Hasil Import CSV */}
        {importFeedback && (
          <div
            className={`mb-5 p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 ${
              importFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            <div className="flex items-center gap-2">
              {importFeedback.type === 'success' ? (
                <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <svg className="w-4 h-4 text-red-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              )}
              <span>{importFeedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setImportFeedback(null)}
              className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}

        {/* Peringatan jika tabel belum ada */}
        {tableMissingError && (
          <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium flex items-center gap-2.5">
            <svg className="w-5 h-5 text-amber-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span>{t.tableNotFound}</span>
          </div>
        )}

        {/* AREA KALENDER & LIST MENYATU PERSIS DESAIN REFERENSI */}
        <div className="max-w-xl mx-auto">
          {/* Navigasi Bulan: <   December 2026   > */}
          <div className="flex items-center justify-between px-2 mb-6">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition cursor-pointer"
              title="Previous Month"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => {
                setCurrentMonth(todayInfo.month);
                setCurrentYear(todayInfo.year);
                setSelectedDateKey(null);
              }}
              className="text-base sm:text-lg font-bold text-slate-800 hover:text-indigo-600 transition cursor-pointer"
              title="Back to Current Month"
            >
              {t.months[currentMonth]} {currentYear}
            </button>

            <button
              type="button"
              onClick={handleNextMonth}
              className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition cursor-pointer"
              title="Next Month"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>

          {/* Header Hari: S M T W T F S */}
          <div className="grid grid-cols-7 mb-2">
            {t.daysInitial.map((dChar, idx) => (
              <div
                key={`day-init-${idx}`}
                className="text-center text-xs font-bold text-slate-400 py-1.5 select-none"
              >
                {dChar}
              </div>
            ))}
          </div>

          {/* Grid Angka Tanggal Tanpa Garis Kotak */}
          <div className="grid grid-cols-7 gap-y-1.5">
            {calendarCells.map((cell) => {
              const dayHolidays = !cell.isEmpty ? indexedData.byDate[cell.dateKey] : null;
              const hasHoliday = Boolean(dayHolidays && dayHolidays.length > 0);
              const holidayTooltip = hasHoliday
                ? dayHolidays.map((h) => h.remarks).join(', ')
                : '';

              return (
                <MinimalDayCell
                  key={cell.key}
                  cell={cell}
                  hasHoliday={hasHoliday}
                  holidayTooltip={holidayTooltip}
                  isToday={!cell.isEmpty && cell.dateKey === todayInfo.dateKey}
                  isSelected={!cell.isEmpty && cell.dateKey === selectedDateKey}
                  onSelectCell={handleSelectCell}
                />
              );
            })}
          </div>

          {/* Garis Pemisah Halus */}
          <div className="border-t border-slate-100 my-6" />

          {/* Header List: Schedule & Holidays [2]  --------  See All */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <h4 className="text-sm sm:text-base font-bold text-slate-800">
                {t.scheduleHolidays}
              </h4>
              <span className="min-w-[24px] h-6 px-2 rounded-full bg-[#fde8e8] text-red-500 text-xs font-bold inline-flex items-center justify-center">
                {displayedList.length}
              </span>
            </div>

            <div className="flex items-center gap-3">
              {selectedDateKey && (
                <button
                  type="button"
                  onClick={() => setSelectedDateKey(null)}
                  className="text-xs font-semibold text-red-500 hover:text-red-600 cursor-pointer"
                >
                  {t.clearDate}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedDateKey(null);
                  setSeeAllYear((prev) => !prev);
                }}
                className="text-xs sm:text-sm font-bold text-[#5850ec] hover:text-indigo-700 transition cursor-pointer"
              >
                {seeAllYear ? t.showMonth : t.seeAll}
              </button>
            </div>
          </div>

          {/* Daftar Kartu Hari Libur Menyatu di Bawah Kalender */}
          {displayedList.length === 0 ? (
            <div className="py-8 px-4 text-center text-slate-400 text-xs sm:text-sm bg-[#f8f9fb] rounded-2xl">
              {t.noHoliday}
            </div>
          ) : (
            <div className="space-y-3">
              {displayedList.map((h, idx) => {
                const rowKey = `${h.holidayId}-${idx}`;
                return (
                  <ScheduleHolidayCard
                    key={rowKey}
                    h={h}
                    rowKey={rowKey}
                    isExpanded={expandedId === rowKey}
                    onToggle={handleToggleExpand}
                    t={t}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* MODAL TAMBAH HARI LIBUR BARU */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isSaving && setShowAddModal(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between px-5 py-4 border-b border-gray-100">
              <div>
                <h4 className="text-base font-bold text-gray-900">{t.modalAddTitle}</h4>
                <p className="text-xs text-gray-500 mt-0.5">
                  {t.modalAddSub} {userCompanyDisplay ? `(${userCompanyDisplay})` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !isSaving && setShowAddModal(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSaveHoliday} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    {t.lblHolidayId}
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={formData.holidayId}
                    className="w-full px-3 py-2 bg-slate-50 border border-gray-200 rounded-xl text-xs sm:text-sm font-mono text-gray-600 outline-none cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    {t.lblDate} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.date}
                    onChange={(e) => {
                      const nextDate = e.target.value;
                      const yr = parseInt(String(nextDate).slice(0, 4), 10) || currentYear;
                      const [autoId] = generateSequentialHolidayIds(yr, 1);
                      setFormData((p) => ({
                        ...p,
                        date: nextDate,
                        holidayId: autoId,
                      }));
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                  />
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-gray-500 font-medium">{t.lblAutoMonthDay}:</span>
                <span className="font-bold text-slate-800">{modalPreviewMonthDay}</span>
              </div>

              {/* EnumList Religions: Muslim, Hindu, Buddhist, Christian */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-gray-700">
                    {t.lblReligion} <span className="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((p) => ({
                        ...p,
                        selectedReligions: allReligionsSelected ? [] : [...RELIGION_ENUM_OPTIONS],
                      }))
                    }
                    className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    {allReligionsSelected ? t.clearAll : t.selectAll}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {RELIGION_ENUM_OPTIONS.map((relOpt) => {
                    const isChecked = formData.selectedReligions.includes(relOpt);
                    return (
                      <button
                        key={relOpt}
                        type="button"
                        onClick={() => handleToggleReligionOption(relOpt)}
                        className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                          isChecked
                            ? 'bg-blue-50 border-blue-500 text-blue-800 shadow-2xs'
                            : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                            isChecked
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'border-gray-300 bg-white'
                          }`}
                        >
                          {isChecked && (
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </span>
                        <span>{relOpt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Remarks: Isian Text Bebas */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  {t.lblRemarks} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder={t.phRemarks}
                  value={formData.remarks}
                  onChange={(e) => setFormData((p) => ({ ...p, remarks: e.target.value }))}
                  className="w-full px-3.5 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-full border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  {t.btnCancel}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? t.btnSaving : t.btnSave}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
