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
const LIST_PAGE_SIZE = 20;

const RELIGION_SUGGESTIONS = [
  'National',
  'Islam',
  'Christian',
  'Catholic',
  'Hindu',
  'Buddhist',
  'Confucian',
  'Christian , Buddhist',
  'All',
];

const TRANSLATIONS = {
  id: {
    loadingRec: 'Memuat data hari libur...',
    title: 'Kalender Hari Libur',
    subtitle: 'Daftar hari libur nasional & perusahaan',
    btnAdd: 'Tambah Libur',
    btnExport: 'Export',
    exportPdf: 'Export to PDF (.pdf)',
    exportXls: 'Export to Excel (.xls)',
    exportCsv: 'Export to CSV (.csv)',
    btnRefresh: 'Refresh',
    btnLoading: 'Memuat...',
    todayBtn: 'Hari Ini',
    listTitle: 'Daftar Hari Libur',
    tabYear: 'Semua di Tahun',
    tabMonth: 'Bulan Terpilih',
    noHoliday: 'Tidak ada data hari libur pada periode ini.',
    tableNotFound: 'Tabel hari libur (public_holiday / public_holidays) tidak ditemukan atau belum diizinkan (RLS/Grant) di Supabase.',
    selectedDateTitle: 'Hari Libur pada Tanggal Terpilih',
    clearDate: 'Reset Tanggal',
    createdBy: 'Dibuat Oleh',
    createdOn: 'Dibuat Pada',
    lastEditBy: 'Diedit Oleh',
    lastEditOn: 'Diedit Pada',
    showing: 'Menampilkan',
    of: 'dari',
    prev: 'Sebelumnya',
    next: 'Selanjutnya',
    more: 'lainnya',
    modalAddTitle: 'Tambah Hari Libur Baru',
    modalAddSub: 'Data otomatis tersimpan untuk perusahaan Anda',
    lblHolidayId: 'Public Holiday ID',
    lblDate: 'Tanggal',
    lblReligion: 'Agama / Kategori',
    lblRemarks: 'Keterangan Hari Libur (Remarks)',
    phRemarks: 'Contoh: Hari Raya Idul Fitri / Tahun Baru...',
    lblAutoMonthDay: 'Bulan & Hari (Otomatis)',
    btnCancel: 'Batal',
    btnSave: 'Simpan Hari Libur',
    btnSaving: 'Menyimpan...',
    errRequired: 'Tanggal dan Keterangan wajib diisi.',
    months: [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ],
    shortMonths: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
    daysShort: ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'],
    daysFull: ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
  },
  en: {
    loadingRec: 'Loading public holidays...',
    title: 'Public Holiday Calendar',
    subtitle: 'View company & national public holidays',
    btnAdd: 'Add Holiday',
    btnExport: 'Export',
    exportPdf: 'Export to PDF (.pdf)',
    exportXls: 'Export to Excel (.xls)',
    exportCsv: 'Export to CSV (.csv)',
    btnRefresh: 'Refresh',
    btnLoading: 'Loading...',
    todayBtn: 'Today',
    listTitle: 'Public Holiday List',
    tabYear: 'All in Year',
    tabMonth: 'Selected Month',
    noHoliday: 'No public holiday records for this period.',
    tableNotFound: 'Public holiday table (public_holiday / public_holidays) was not found or is not exposed/permitted in Supabase.',
    selectedDateTitle: 'Holidays on Selected Date',
    clearDate: 'Clear Date',
    createdBy: 'Created By',
    createdOn: 'Created On',
    lastEditBy: 'Last Edit By',
    lastEditOn: 'Lasted Edit On',
    showing: 'Showing',
    of: 'of',
    prev: 'Previous',
    next: 'Next',
    more: 'more',
    modalAddTitle: 'Add Public Holiday',
    modalAddSub: 'Record will be saved under your company',
    lblHolidayId: 'Public Holiday ID',
    lblDate: 'Date',
    lblReligion: 'Religions / Category',
    lblRemarks: 'Remarks',
    phRemarks: 'e.g. New Year Holiday / Independence Day...',
    lblAutoMonthDay: 'Month & Day (Auto)',
    btnCancel: 'Cancel',
    btnSave: 'Save Holiday',
    btnSaving: 'Saving...',
    errRequired: 'Date and Remarks are required.',
    months: [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ],
    shortMonths: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    daysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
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

const getReligionBadgeClass = (religion = '') => {
  const r = religion.toLowerCase();
  if (r.includes('islam') || r.includes('muslim')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (r.includes('hindu')) return 'bg-orange-50 text-orange-700 border-orange-200';
  if (r.includes('kristen') || r.includes('christian') || r.includes('protestan')) return 'bg-sky-50 text-sky-700 border-sky-200';
  if (r.includes('katolik') || r.includes('catholic')) return 'bg-indigo-50 text-indigo-700 border-indigo-200';
  if (r.includes('buddha') || r.includes('budha') || r.includes('buddhist') || r.includes('buddist')) return 'bg-amber-50 text-amber-700 border-amber-200';
  if (r.includes('konghucu') || r.includes('confucian')) return 'bg-rose-50 text-rose-700 border-rose-200';
  if (r.includes('national') || r.includes('nasional') || r.includes('all') || r.includes('umum')) return 'bg-red-50 text-red-700 border-red-200';
  return 'bg-purple-50 text-purple-700 border-purple-200';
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

  const mSlash = str.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
  if (mSlash) {
    const n1 = parseInt(mSlash[1], 10);
    const n2 = parseInt(mSlash[2], 10);
    const y = parseInt(mSlash[3], 10);
    if (parsedMonthIdx !== null) {
      if (n2 - 1 === parsedMonthIdx) return makeDateKey(y, parsedMonthIdx, n1);
      if (n1 - 1 === parsedMonthIdx) return makeDateKey(y, parsedMonthIdx, n2);
    }
    if (n1 > 12) return makeDateKey(y, n2 - 1, n1);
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

  const mText = str.match(/^(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})/);
  if (mText) {
    const d = parseInt(mText[1], 10);
    const mIdx = parseMonthValue(mText[2]);
    const y = parseInt(mText[3], 10);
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

// Resolver Nama Hari: selalu mengembalikan nama hari (Senin, Selasa / Monday, Tuesday), bukan angka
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

// Komponen Tab Switcher (Selected Month / All in Year) yang dipakai seragam di atas & bawah
const ScopeTabs = memo(function ScopeTabs({
  listScope,
  selectedDateKey,
  monthLabel,
  yearLabel,
  monthCount,
  yearCount,
  currentYear,
  onSelectScope,
  containerBg = 'bg-slate-100',
}) {
  const isMonthActive = !selectedDateKey && listScope === 'month';
  const isYearActive = !selectedDateKey && listScope === 'year';

  return (
    <div className={`flex ${containerBg} rounded-xl p-1 w-full sm:w-fit gap-1`}>
      <button
        type="button"
        onClick={() => onSelectScope('month')}
        className={`flex-1 sm:flex-none whitespace-nowrap px-3 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
          isMonthActive
            ? 'bg-white text-slate-900 font-bold shadow-xs'
            : 'text-blue-700 font-semibold hover:bg-white/60'
        }`}
      >
        {monthLabel} ({monthCount})
      </button>
      <button
        type="button"
        onClick={() => onSelectScope('year')}
        className={`flex-1 sm:flex-none whitespace-nowrap px-3 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
          isYearActive
            ? 'bg-white text-slate-900 font-bold shadow-xs'
            : 'text-blue-700 font-semibold hover:bg-white/60'
        }`}
      >
        {yearLabel} {currentYear} ({yearCount})
      </button>
    </div>
  );
});

const CalendarCell = memo(function CalendarCell({
  cell,
  dayHolidays,
  isToday,
  isSelected,
  moreText,
  onSelectCell,
}) {
  const hasHoliday = dayHolidays && dayHolidays.length > 0;
  const isSunday = cell.dayOfWeek === 0;

  return (
    <div
      onClick={() => onSelectCell(cell)}
      className={`min-h-[72px] sm:min-h-[96px] p-1.5 sm:p-2 flex flex-col cursor-pointer select-none relative ${
        !cell.isCurrentMonth ? 'bg-gray-50/70 opacity-55' : 'hover:bg-blue-50/40'
      } ${hasHoliday && cell.isCurrentMonth ? 'bg-red-50/35' : ''} ${
        isSelected ? 'ring-2 ring-inset ring-blue-600 bg-blue-50/50' : ''
      }`}
    >
      <div className="flex items-center justify-between mb-1">
        <span
          className={`w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center rounded-full text-xs sm:text-sm font-bold ${
            isToday
              ? 'bg-blue-600 text-white'
              : hasHoliday || isSunday
              ? 'text-red-600'
              : 'text-gray-700'
          }`}
        >
          {cell.day}
        </span>

        {hasHoliday && (
          <span
            className="w-2 h-2 rounded-full bg-red-500 sm:hidden"
            title={dayHolidays.map((h) => h.remarks).join(', ')}
          />
        )}
      </div>

      {hasHoliday && (
        <div className="space-y-1 overflow-hidden mt-0.5">
          {dayHolidays.slice(0, 2).map((h, i) => (
            <div
              key={`${h.holidayId}-${i}`}
              title={`${h.remarks} (${h.religions})`}
              className="text-[10px] sm:text-[11px] leading-tight font-semibold px-1.5 py-0.5 rounded bg-red-100 text-red-800 truncate border border-red-200/70"
            >
              {h.remarks}
            </div>
          ))}
          {dayHolidays.length > 2 && (
            <div className="text-[10px] font-bold text-red-600 pl-1">
              +{dayHolidays.length - 2} {moreText}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

const HolidayRow = memo(function HolidayRow({
  h,
  rowKey,
  isExpanded,
  onToggle,
  t,
}) {
  const dayNum = h.parsed ? (h.parsed.day < 10 ? `0${h.parsed.day}` : String(h.parsed.day)) : '?';
  const shortMon = h.parsed ? t.shortMonths[h.parsed.month] : (h.monthRaw || '').slice(0, 3);
  const displayDayName = resolveDayName(h, t.daysFull);
  const displayDate = h.parsed
    ? `${dayNum} ${t.months[h.parsed.month]} ${h.parsed.year}`
    : [h.dateRaw, h.monthRaw].filter(Boolean).join(' ') || '-';

  return (
    <div
      onClick={() => onToggle(rowKey)}
      className="py-3.5 px-2 sm:px-3 hover:bg-slate-50/80 rounded-xl cursor-pointer"
    >
      <div className="flex items-start sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-12 h-13 sm:w-14 sm:h-14 rounded-xl bg-red-50 border border-red-200 flex flex-col items-center justify-center shrink-0">
            <span className="text-sm sm:text-base font-extrabold text-red-600 leading-none">
              {dayNum}
            </span>
            <span className="text-[10px] sm:text-[11px] font-bold uppercase text-red-800 mt-0.5">
              {shortMon}
            </span>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h5 className="text-sm sm:text-base font-bold text-gray-900 break-words">
                {h.remarks}
              </h5>
              <span className="text-[10px] font-mono bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded border border-gray-200">
                {h.holidayId}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-500 mt-1 flex-wrap">
              <span className="font-semibold text-gray-700">{displayDayName}</span>
              <span>•</span>
              <span>{displayDate}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${h.badgeClass}`}>
            {h.religions}
          </span>
          <svg
            className={`w-4 h-4 text-gray-400 transition-transform duration-150 ${isExpanded ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </div>

      {isExpanded && (
        <div className="mt-3 pt-3 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs text-gray-600 bg-gray-50/70 p-3 rounded-xl">
          <div>
            <span className="text-[10px] uppercase tracking-wider text-gray-400 block font-semibold">Company</span>
            <span className="font-medium text-gray-800">{h.company || '-'}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-gray-400 block font-semibold">
              {t.createdBy} / {t.createdOn}
            </span>
            <span className="font-medium text-gray-800">{h.createdBy} ({h.createdOn})</span>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-gray-400 block font-semibold">{t.lastEditBy}</span>
            <span className="font-medium text-gray-800">{h.lastEditBy}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-gray-400 block font-semibold">{t.lastEditOn}</span>
            <span className="font-medium text-gray-800">{h.lastedEditOn}</span>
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

  const [holidays, setHolidays] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [tableMissingError, setTableMissingError] = useState(false);
  const [listScope, setListScope] = useState('month');
  const [listPage, setListPage] = useState(1);
  const [expandedId, setExpandedId] = useState(null);

  // Ref nama tabel & struktur kolom asli dari database untuk operasi Insert
  const resolvedTableRef = useRef('public_holiday');
  const sampleColumnsRef = useRef([]);

  // State Dropdown Export
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportMenuRef = useRef(null);

  // State Modal Add Holiday
  const [showAddModal, setShowAddModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [formData, setFormData] = useState({
    holidayId: '',
    date: todayInfo.dateKey,
    religions: 'National',
    remarks: '',
  });

  // Tutup dropdown Export saat klik di luar
  useEffect(() => {
    if (!showExportMenu) return;
    const handleClickOutside = (e) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showExportMenu]);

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

        for (let index = 0; index < rawData.length; index++) {
          const row = rawData[index];
          const company = getPropCaseInsensitive(row, ['company', 'Company', 'Company Name', 'company_uid'], '');
          const companyLower = company.trim().toLowerCase();

          if (userCompanyLower && companyLower !== userCompanyLower) continue;

          const holidayId = getPropCaseInsensitive(row, ['Public Holiday ID', 'public_holiday_id', 'publicholidayid', 'id'], `PH-${index + 1}`);
          const religions = getPropCaseInsensitive(row, ['Religions', 'religions', 'Religion', 'religion'], 'National');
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
            badgeClass: getReligionBadgeClass(religions),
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
        setHolidays(mapped);
      } else {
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

  const availableYears = useMemo(() => {
    const yearsSet = new Set([todayInfo.year - 1, todayInfo.year, todayInfo.year + 1]);
    for (let i = 0; i < holidays.length; i++) {
      if (holidays[i].parsed) yearsSet.add(holidays[i].parsed.year);
    }
    return [...yearsSet].sort((a, b) => a - b);
  }, [holidays, todayInfo.year]);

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

  const yearHolidaysCount = yearList.length;
  const monthHolidaysCount = monthList.length;

  const fullDisplayedList = useMemo(() => {
    if (selectedDateKey) {
      return indexedData.byDate[selectedDateKey] || [];
    }
    return listScope === 'month' ? monthList : yearList;
  }, [indexedData, selectedDateKey, listScope, monthList, yearList]);

  const totalListPages = Math.max(1, Math.ceil(fullDisplayedList.length / LIST_PAGE_SIZE));
  const paginatedList = useMemo(() => {
    const start = (listPage - 1) * LIST_PAGE_SIZE;
    return fullDisplayedList.slice(start, start + LIST_PAGE_SIZE);
  }, [fullDisplayedList, listPage]);

  // Generator ID otomatis saat klik tombol + Add Holiday
  const generateNextHolidayId = useCallback(() => {
    const prefix = `PH-${currentYear}-`;
    let maxNum = 0;
    holidays.forEach((h) => {
      const m = String(h.holidayId).match(/(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum && n < 999999) maxNum = n;
      }
    });
    return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
  }, [holidays, currentYear]);

  const handleOpenAddModal = useCallback(() => {
    const defaultDate =
      selectedDateKey ||
      `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`;
    setFormError('');
    setFormData({
      holidayId: generateNextHolidayId(),
      date: defaultDate,
      religions: 'National',
      remarks: '',
    });
    setShowAddModal(true);
  }, [selectedDateKey, currentYear, currentMonth, generateNextHolidayId]);

  // Simpan data hari libur baru ke Supabase dengan pemetaan kolom dinamis
  const handleSaveHoliday = async (e) => {
    e.preventDefault();
    if (!formData.date || !formData.remarks.trim()) {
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

      const cols = sampleColumnsRef.current;

      const buildPayload = (useSnakeFallback = false) => {
        if (!useSnakeFallback && cols.length > 0) {
          const payload = {};
          const setIfFound = (candidates, val) => {
            const key = matchExistingColKey(cols, candidates, null);
            if (key) payload[key] = val;
          };

          setIfFound(['Public Holiday ID', 'public_holiday_id', 'publicholidayid'], formData.holidayId.trim() || generateNextHolidayId());
          setIfFound(['company', 'Company', 'Company Name', 'company_uid'], userCompanyDisplay);
          setIfFound(['Religions', 'religions', 'Religion', 'religion'], formData.religions.trim() || 'National');
          setIfFound(['Date', 'date', 'holiday_date'], formData.date);
          setIfFound(['Month', 'month'], monthNameEn);
          setIfFound(['Day', 'day'], dayNameEn);
          setIfFound(['Remarks', 'remarks', 'Remark', 'description', 'holiday_name'], formData.remarks.trim());
          setIfFound(['Created On', 'created_on', 'createdon'], nowIso);
          setIfFound(['Created By', 'created_by', 'createdby'], userDisplayName);
          setIfFound(['Lasted Edit On', 'lasted_edit_on', 'Last Edit On', 'last_edit_on'], nowIso);
          setIfFound(['Last Edit By', 'last_edit_by', 'lasteditby'], userDisplayName);
          return payload;
        }

        if (useSnakeFallback) {
          return {
            public_holiday_id: formData.holidayId.trim() || generateNextHolidayId(),
            company: userCompanyDisplay,
            religions: formData.religions.trim() || 'National',
            date: formData.date,
            month: monthNameEn,
            day: dayNameEn,
            remarks: formData.remarks.trim(),
            created_on: nowIso,
            created_by: userDisplayName,
            lasted_edit_on: nowIso,
            last_edit_by: userDisplayName,
          };
        }

        // Default sesuai nama kolom spesifikasi tabel
        return {
          'Public Holiday ID': formData.holidayId.trim() || generateNextHolidayId(),
          company: userCompanyDisplay,
          Religions: formData.religions.trim() || 'National',
          Date: formData.date,
          Month: monthNameEn,
          Day: dayNameEn,
          Remarks: formData.remarks.trim(),
          'Created On': nowIso,
          'Created By': userDisplayName,
          'Lasted Edit On': nowIso,
          'Last Edit By': userDisplayName,
        };
      };

      const targetTable = resolvedTableRef.current || 'public_holiday';
      let { error } = await supabase.from(targetTable).insert([buildPayload(false)]);

      // Jika kolom pakai format snake_case di DB saat tabel masih kosong
      if (error && cols.length === 0) {
        const retry = await supabase.from(targetTable).insert([buildPayload(true)]);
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

  // Data yang diekspor (mengikuti tab aktif atau tahun berjalan jika bulan terpilih kosong)
  const getExportRows = useCallback(() => {
    const source = fullDisplayedList.length > 0 ? fullDisplayedList : yearList.length > 0 ? yearList : holidays;
    return source.map((h) => {
      const formattedDate = h.parsed ? h.parsed.dateKey : h.dateRaw || '-';
      const formattedMonth = h.parsed ? t.months[h.parsed.month] : h.monthRaw || '-';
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
  }, [fullDisplayedList, yearList, holidays, t.months, t.daysFull, userCompanyDisplay]);

  // 1. Export ke CSV (.csv)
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

  // 2. Export ke Excel (.xls)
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

  // 3. Export ke PDF (.pdf)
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

  const handleSelectScope = useCallback((scope) => {
    setSelectedDateKey(null);
    setListScope(scope);
    setListPage(1);
  }, []);

  const handlePrevMonth = useCallback(() => {
    setSelectedDateKey(null);
    setListPage(1);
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
    setListPage(1);
    setCurrentMonth((prevM) => {
      if (prevM === 11) {
        setCurrentYear((y) => y + 1);
        return 0;
      }
      return prevM + 1;
    });
  }, []);

  const handleGoToday = useCallback(() => {
    const now = new Date();
    setCurrentMonth(now.getMonth());
    setCurrentYear(now.getFullYear());
    setSelectedDateKey(null);
    setListPage(1);
  }, []);

  const handleSelectCell = useCallback((cell) => {
    if (!cell.isCurrentMonth) {
      setCurrentMonth(cell.month);
      setCurrentYear(cell.year);
    }
    setListPage(1);
    setSelectedDateKey((prev) => (prev === cell.dateKey ? null : cell.dateKey));
  }, []);

  const handleToggleExpand = useCallback((rowKey) => {
    setExpandedId((prev) => (prev === rowKey ? null : rowKey));
  }, []);

  // Preview Bulan & Nama Hari otomatis di dalam Modal Add
  const modalPreviewMonthDay = useMemo(() => {
    if (!formData.date) return '-';
    const parts = formData.date.split('-');
    if (parts.length !== 3) return '-';
    const info = makeDateKey(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    return `${t.daysFull[info.dayOfWeek]}, ${t.months[info.month]} ${info.year}`;
  }, [formData.date, t.daysFull, t.months]);

  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

    const prevMonthYear = currentMonth === 0 ? currentYear - 1 : currentYear;
    const prevMonthIdx = currentMonth === 0 ? 11 : currentMonth - 1;

    const nextMonthYear = currentMonth === 11 ? currentYear + 1 : currentYear;
    const nextMonthIdx = currentMonth === 11 ? 0 : currentMonth + 1;

    const cells = [];

    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const m = prevMonthIdx + 1;
      cells.push({
        day: d,
        month: prevMonthIdx,
        year: prevMonthYear,
        dayOfWeek: cells.length % 7,
        isCurrentMonth: false,
        dateKey: `${prevMonthYear}-${m < 10 ? '0' + m : m}-${d < 10 ? '0' + d : d}`,
      });
    }

    const curM = currentMonth + 1;
    const curMStr = curM < 10 ? '0' + curM : String(curM);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        month: currentMonth,
        year: currentYear,
        dayOfWeek: cells.length % 7,
        isCurrentMonth: true,
        dateKey: `${currentYear}-${curMStr}-${d < 10 ? '0' + d : d}`,
      });
    }

    const remaining = (7 - (cells.length % 7)) % 7;
    const nextM = nextMonthIdx + 1;
    const nextMStr = nextM < 10 ? '0' + nextM : String(nextM);
    for (let d = 1; d <= remaining; d++) {
      cells.push({
        day: d,
        month: nextMonthIdx,
        year: nextMonthYear,
        dayOfWeek: cells.length % 7,
        isCurrentMonth: false,
        dateKey: `${nextMonthYear}-${nextMStr}-${d < 10 ? '0' + d : d}`,
      });
    }

    return cells;
  }, [currentYear, currentMonth]);

  return (
    <div className="space-y-5">
      {/* CARD UTAMA: HEADER DAN KALENDER */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-3.5 sm:p-6 relative">
        {isLoading && (
          <div className="absolute inset-0 bg-white/80 z-20 flex flex-col items-center justify-center rounded-2xl">
            <svg className="animate-spin h-8 w-8 text-blue-600 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span className="text-xs font-semibold text-blue-600">{t.loadingRec}</span>
          </div>
        )}

        {/* Header dengan Tombol + Add, Export Dropdown, dan Refresh */}
        <div className="flex flex-wrap justify-between items-center gap-3 pb-4 border-b border-gray-100 mb-4 sm:mb-5">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold text-gray-900 leading-tight">
                {t.title}
              </h3>
              {userCompanyDisplay && (
                <span className="text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-0.5 rounded-full">
                  {userCompanyDisplay}
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-0.5">{t.subtitle}</p>
          </div>

          {/* Action Buttons: + Add Holiday | Export v | Refresh */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Tombol Biru: + Add Holiday */}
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

            {/* Tombol Hijau: Export Dropdown */}
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => setShowExportMenu((prev) => !prev)}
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

            {/* Tombol Putih: Refresh */}
            <button
              type="button"
              onClick={fetchHolidays}
              disabled={isLoading}
              className="px-4 py-2 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-full text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-2xs transition cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <svg className={`w-4 h-4 ${isLoading ? 'animate-spin text-blue-600' : 'text-gray-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>{isLoading ? t.btnLoading : t.btnRefresh}</span>
            </button>
          </div>
        </div>

        {/* Peringatan jika tabel belum ada / belum di-expose di Supabase */}
        {tableMissingError && (
          <div className="mb-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium flex items-center gap-2.5">
            <svg className="w-5 h-5 text-amber-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span>{t.tableNotFound}</span>
          </div>
        )}

        {/* Navigasi Bulan & Tahun + Tab Selected Month / All in Year */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 bg-slate-50 p-3 rounded-xl border border-slate-200/70">
          <div className="flex items-center justify-between sm:justify-start gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-2 rounded-lg bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 cursor-pointer"
                title="Previous Month"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" />
                </svg>
              </button>

              <select
                value={currentMonth}
                onChange={(e) => {
                  setSelectedDateKey(null);
                  setListPage(1);
                  setCurrentMonth(parseInt(e.target.value, 10));
                }}
                className="px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-sm font-bold text-gray-800 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                {t.months.map((mName, idx) => (
                  <option key={mName} value={idx}>{mName}</option>
                ))}
              </select>

              <select
                value={currentYear}
                onChange={(e) => {
                  setSelectedDateKey(null);
                  setListPage(1);
                  setCurrentYear(parseInt(e.target.value, 10));
                }}
                className="px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-sm font-bold text-gray-800 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>{yr}</option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleNextMonth}
                className="p-2 rounded-lg bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 cursor-pointer"
                title="Next Month"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>

            <button
              type="button"
              onClick={handleGoToday}
              className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/70 rounded-lg text-xs font-semibold cursor-pointer active:scale-95"
            >
              {t.todayBtn}
            </button>
          </div>

          <ScopeTabs
            listScope={listScope}
            selectedDateKey={selectedDateKey}
            monthLabel={t.tabMonth}
            yearLabel={t.tabYear}
            monthCount={monthHolidaysCount}
            yearCount={yearHolidaysCount}
            currentYear={currentYear}
            onSelectScope={handleSelectScope}
            containerBg="bg-slate-200/70"
          />
        </div>

        {/* Grid Kalender */}
        <div className="border border-gray-200 rounded-xl overflow-hidden">
          <div className="grid grid-cols-7 bg-gray-50 border-b border-gray-200">
            {t.daysShort.map((dayName, idx) => (
              <div
                key={dayName}
                className={`py-2.5 text-center text-[11px] sm:text-xs font-bold uppercase tracking-wider ${
                  idx === 0 ? 'text-red-600' : 'text-gray-600'
                }`}
              >
                {dayName}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-gray-200 bg-white">
            {calendarCells.map((cell) => (
              <CalendarCell
                key={cell.dateKey}
                cell={cell}
                dayHolidays={indexedData.byDate[cell.dateKey]}
                isToday={cell.dateKey === todayInfo.dateKey}
                isSelected={cell.dateKey === selectedDateKey}
                moreText={t.more}
                onSelectCell={handleSelectCell}
              />
            ))}
          </div>
        </div>
      </div>

      {/* CARD KEDUA: LIST HARI LIBUR DI BAWAH KALENDER */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-3.5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100 mb-4">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-base font-bold text-gray-900">
              {selectedDateKey ? t.selectedDateTitle : t.listTitle}
            </h4>
            <span className="bg-blue-100 text-blue-800 text-xs font-extrabold px-2.5 py-0.5 rounded-full">
              {fullDisplayedList.length}
            </span>
            {selectedDateKey && (
              <button
                type="button"
                onClick={() => {
                  setSelectedDateKey(null);
                  setListPage(1);
                }}
                className="text-xs font-semibold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 px-2.5 py-1 rounded-lg cursor-pointer"
              >
                {t.clearDate} ({selectedDateKey})
              </button>
            )}
          </div>

          <ScopeTabs
            listScope={listScope}
            selectedDateKey={selectedDateKey}
            monthLabel={t.tabMonth}
            yearLabel={t.tabYear}
            monthCount={monthHolidaysCount}
            yearCount={yearHolidaysCount}
            currentYear={currentYear}
            onSelectScope={handleSelectScope}
            containerBg="bg-slate-100"
          />
        </div>

        {/* Daftar Item Libur */}
        {paginatedList.length === 0 ? (
          <div className="p-8 text-center text-gray-400 text-sm border border-dashed border-gray-200 rounded-2xl italic">
            {t.noHoliday}
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {paginatedList.map((h, idx) => {
              const rowKey = `${h.holidayId}-${idx}`;
              return (
                <HolidayRow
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

        {fullDisplayedList.length > LIST_PAGE_SIZE && (
          <div className="flex items-center justify-between border-t border-gray-100 pt-4 mt-4 text-xs text-gray-500">
            <span>
              {t.showing} <strong>{(listPage - 1) * LIST_PAGE_SIZE + 1}</strong> -{' '}
              <strong>{Math.min(listPage * LIST_PAGE_SIZE, fullDisplayedList.length)}</strong> {t.of}{' '}
              <strong>{fullDisplayedList.length}</strong>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={listPage === 1}
                onClick={() => setListPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-gray-200 font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
              >
                {t.prev}
              </button>
              <button
                type="button"
                disabled={listPage === totalListPages}
                onClick={() => setListPage((p) => Math.min(totalListPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-gray-200 font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
              >
                {t.next}
              </button>
            </div>
          </div>
        )}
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
                    value={formData.holidayId}
                    onChange={(e) => setFormData((p) => ({ ...p, holidayId: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm font-mono focus:ring-2 focus:ring-blue-500 outline-none"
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
                    onChange={(e) => setFormData((p) => ({ ...p, date: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                  />
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-gray-500 font-medium">{t.lblAutoMonthDay}:</span>
                <span className="font-bold text-slate-800">{modalPreviewMonthDay}</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  {t.lblReligion}
                </label>
                <input
                  type="text"
                  list="holiday-religion-suggestions"
                  value={formData.religions}
                  onChange={(e) => setFormData((p) => ({ ...p, religions: e.target.value }))}
                  className="w-full px-3.5 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                />
                <datalist id="holiday-religion-suggestions">
                  {RELIGION_SUGGESTIONS.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </div>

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
