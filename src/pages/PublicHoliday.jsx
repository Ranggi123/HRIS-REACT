import React, { useState, useEffect, useCallback, useMemo, useRef, memo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useRequireHumanResources } from '../hooks/useRequireHumanResources';
import HRAccessDenied from '../components/HRAccessDenied';

const FALLBACK_TABLES = [
  'public_holidays',
  'public_holiday',
  'Public_Holiday',
  'Public_Holidays',
  'holidays',
];

const TABLE_CACHE_KEY = 'supabase_resolved_holiday_table_v2';

// Opsi tetap EnumList untuk kolom Religions pada form tambah & edit
const RELIGION_ENUM_OPTIONS = ['Muslim', 'Hindu', 'Buddhist', 'Christian'];

const TRANSLATIONS = {
  id: {
    loadingRec: 'Memuat data hari libur...',
    submittingCsv: 'Menyimpan data ke database...',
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
    thisMonthTab: 'This Month',
    thisYearTab: 'This Year',
    clearDate: 'Reset Tanggal',
    noHoliday: 'Tidak ada jadwal hari libur pada periode ini.',
    noHolidayOnDate: 'Tidak ada hari libur pada tanggal ini.',
    addHolidayOnDate: 'Tambah Hari Libur di Tanggal Ini',
    dateDetailTitle: 'Detail Tanggal',
    btnEdit: 'Edit',
    btnClose: 'Tutup',
    tableNotFound: 'Tabel hari libur (public_holidays / public_holiday) tidak ditemukan atau belum diizinkan (RLS/Grant) di Supabase.',
    createdBy: 'Dibuat Oleh',
    createdOn: 'Dibuat Pada',
    lastEditBy: 'Diedit Oleh',
    lastEditOn: 'Diedit Pada',
    modalAddTitle: 'Tambah Hari Libur Baru',
    modalAddSub: 'Data otomatis tersimpan untuk perusahaan Anda',
    modalEditTitle: 'Edit Hari Libur',
    modalEditSub: 'Perbarui informasi hari libur yang dipilih',
    lblHolidayId: 'Public Holiday ID (Otomatis)',
    lblHolidayIdRead: 'Public Holiday ID',
    lblDate: 'Tanggal',
    lblReligion: 'Religions (Pilih satu atau lebih)',
    selectAll: 'Pilih Semua',
    clearAll: 'Reset Pilihan',
    lblRemarks: 'Keterangan Hari Libur (Remarks)',
    phRemarks: 'Contoh: Hari Raya Idul Fitri / Tahun Baru...',
    lblAutoMonthDay: 'Month & Day (Otomatis)',
    btnCancel: 'Batal',
    btnSave: 'Simpan Hari Libur',
    btnUpdate: 'Simpan Perubahan',
    btnSaving: 'Menyimpan...',
    errRequired: 'Tanggal, minimal satu Religion, dan Remarks wajib diisi.',
    editSuccess: 'Data hari libur berhasil diperbarui.',
    uploadModalTitle: 'Konfirmasi Upload Template Hari Libur',
    uploadModalSub: 'Periksa pratinjau data di bawah, lalu klik Submit untuk menyimpan ke database.',
    btnChangeFile: 'Ganti File CSV',
    btnSubmitUpload: 'Submit',
    btnSubmitting: 'Menyimpan...',
    rowsReady: 'baris siap disimpan',
    importSuccess: 'Berhasil menyimpan {count} data hari libur ke database.',
    importEmpty: 'File CSV kosong atau tidak memiliki baris valid (pastikan kolom Religions, Date, dan Remarks terisi).',
    importFailed: 'Gagal menyimpan data CSV: ',
    months: [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ],
    daysInitial: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
    daysFull: ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
  },
  en: {
    loadingRec: 'Loading public holidays...',
    submittingCsv: 'Submitting records to database...',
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
    thisMonthTab: 'This Month',
    thisYearTab: 'This Year',
    clearDate: 'Clear Date',
    noHoliday: 'No public holiday records for this period.',
    noHolidayOnDate: 'No public holiday scheduled on this date.',
    addHolidayOnDate: 'Add Holiday on This Date',
    dateDetailTitle: 'Date Details',
    btnEdit: 'Edit',
    btnClose: 'Close',
    tableNotFound: 'Public holiday table (public_holidays / public_holiday) was not found or is not exposed/permitted in Supabase.',
    createdBy: 'Created By',
    createdOn: 'Created On',
    lastEditBy: 'Last Edit By',
    lastEditOn: 'Lasted Edit On',
    modalAddTitle: 'Add Public Holiday',
    modalAddSub: 'Record will be saved under your company',
    modalEditTitle: 'Edit Public Holiday',
    modalEditSub: 'Update details for the selected public holiday',
    lblHolidayId: 'Public Holiday ID (Auto)',
    lblHolidayIdRead: 'Public Holiday ID',
    lblDate: 'Date',
    lblReligion: 'Religions (Select one or more)',
    selectAll: 'Select All',
    clearAll: 'Clear',
    lblRemarks: 'Remarks',
    phRemarks: 'e.g. New Year Holiday / Independence Day...',
    lblAutoMonthDay: 'Month & Day (Auto)',
    btnCancel: 'Cancel',
    btnSave: 'Save Holiday',
    btnUpdate: 'Update Holiday',
    btnSaving: 'Saving...',
    errRequired: 'Date, at least one Religion, and Remarks are required.',
    editSuccess: 'Public holiday updated successfully.',
    uploadModalTitle: 'Confirm Public Holiday CSV Upload',
    uploadModalSub: 'Review the mapped records below, then click Submit to insert into database.',
    btnChangeFile: 'Change CSV File',
    btnSubmitUpload: 'Submit',
    btnSubmitting: 'Submitting...',
    rowsReady: 'rows ready to submit',
    importSuccess: 'Successfully submitted {count} public holiday records.',
    importEmpty: 'CSV file is empty or contains no valid rows (ensure Religions, Date, and Remarks columns are filled).',
    importFailed: 'Failed to submit CSV: ',
    months: [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ],
    daysInitial: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
    daysFull: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  }
};

const EN_DAYS = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
];

const ID_DAYS = [
  'Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'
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

// Normalisasi string Religions (merapikan spasi & ejaan seperti "Buddist" -> "Buddhist")
const normalizeReligionsString = (rawStr) => {
  const str = String(rawStr || '').trim();
  if (!str) return '';
  if (/^(all|national|nasional|umum)$/i.test(str)) {
    return RELIGION_ENUM_OPTIONS.join(', ');
  }
  const parts = str.split(/[,;/|]+/).map((s) => s.trim()).filter(Boolean);
  const result = [];
  parts.forEach((p) => {
    const low = p.toLowerCase();
    let item = p;
    if (low === 'muslim' || low === 'islam' || low === 'moslem') item = 'Muslim';
    else if (low === 'hindu') item = 'Hindu';
    else if (low === 'buddhist' || low === 'buddist' || low === 'buddha' || low === 'budha') item = 'Buddhist';
    else if (low === 'christian' || low === 'kristen' || low === 'catholic' || low === 'katolik') item = 'Christian';
    if (!result.includes(item)) result.push(item);
  });
  return result.join(', ');
};

// Ekstrak array opsi EnumList dari teks Religions yang tersimpan di DB
const parseReligionsToEnumList = (rawStr) => {
  const str = String(rawStr || '').trim();
  if (!str || /^(all|national|nasional|umum)$/i.test(str)) {
    return [...RELIGION_ENUM_OPTIONS];
  }
  const parts = str.split(/[,;/|]+/).map((s) => s.trim()).filter(Boolean);
  const matched = [];
  parts.forEach((p) => {
    const low = p.toLowerCase();
    let canonical = null;
    if (low === 'muslim' || low === 'islam' || low === 'moslem') canonical = 'Muslim';
    else if (low === 'hindu') canonical = 'Hindu';
    else if (low === 'buddhist' || low === 'buddist' || low === 'buddha' || low === 'budha') canonical = 'Buddhist';
    else if (low === 'christian' || low === 'kristen' || low === 'catholic' || low === 'katolik') canonical = 'Christian';
    if (canonical && !matched.includes(canonical)) matched.push(canonical);
  });
  return matched.length > 0 ? matched : [...RELIGION_ENUM_OPTIONS];
};

const getNowTimestamp = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
};

const parseCsvText = (text) => {
  const cleanText = String(text || '').replace(/^\uFEFF/, '');
  const firstLineEnd = cleanText.search(/\r?\n/);
  const firstLine = firstLineEnd === -1 ? cleanText : cleanText.slice(0, firstLineEnd);

  let commaCount = 0;
  let semiCount = 0;
  let tabCount = 0;
  let inQ = false;
  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') inQ = !inQ;
    else if (!inQ && ch === ',') commaCount++;
    else if (!inQ && ch === ';') semiCount++;
    else if (!inQ && ch === '\t') tabCount++;
  }

  let delimiter = ',';
  if (tabCount > commaCount && tabCount >= semiCount) delimiter = '\t';
  else if (semiCount > commaCount) delimiter = ';';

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

// Ekstrak nama kolom yang tidak ditemukan di schema cache PostgREST (jika ada)
const extractMissingColumnFromError = (error) => {
  const msg = String(error?.message || error?.details || '');
  const m1 = msg.match(/Could not find the '([^']+)' column/i);
  if (m1) return m1[1];
  const m2 = msg.match(/column "([^"]+)" of relation/i);
  if (m2) return m2[1];
  const m3 = msg.match(/column '([^']+)' does not exist/i);
  if (m3) return m3[1];
  return null;
};

const isBigIntSyntaxError = (error) => {
  const msg = String(error?.message || error?.details || '');
  return /invalid input syntax for type (bigint|integer|smallint|numeric)/i.test(msg);
};

const makeDateKey = (year, monthIndex, day) => {
  const d = new Date(year, monthIndex, day);
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const dt = d.getDate();
  return {
    year: y,
    month: m - 1,
    monthNumber: m,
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

// Generator sel tanggal untuk satu bulan tertentu
const buildMonthCells = (year, month) => {
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];

  for (let i = 0; i < firstDayOfMonth; i++) {
    cells.push({ isEmpty: true, key: `empty-start-${i}` });
  }

  const curM = month + 1;
  const curMStr = curM < 10 ? '0' + curM : String(curM);
  for (let d = 1; d <= daysInMonth; d++) {
    const dateKey = `${year}-${curMStr}-${d < 10 ? '0' + d : d}`;
    cells.push({
      isEmpty: false,
      key: dateKey,
      day: d,
      month,
      year,
      dayOfWeek: (firstDayOfMonth + d - 1) % 7,
      dateKey,
    });
  }

  while (cells.length < 42) {
    cells.push({ isEmpty: true, key: `empty-end-${cells.length}` });
  }

  return cells;
};

// Panel Kalender Bulanan
const MonthCalendarPanel = memo(function MonthCalendarPanel({
  serial,
  diff,
  isMobile,
  monthsLabel,
  daysInitial,
  holidaysByDate,
  todayKey,
  selectedDateKey,
  onPrevMonth,
  onNextMonth,
  onGoToday,
  onSelectDate,
  onActivateSideMonth,
}) {
  const year = Math.floor(serial / 12);
  const month = ((serial % 12) + 12) % 12;
  const isCenter = diff === 0;
  const isSide = diff === -1 || diff === 1;

  const cells = useMemo(() => buildMonthCells(year, month), [year, month]);

  if (isMobile && Math.abs(diff) > 1) {
    return null;
  }

  const getCarouselStyle = () => {
    if (isMobile) {
      if (diff === 0) {
        return {
          transform: 'translateX(0%) rotate(0deg)',
          opacity: 1,
          zIndex: 20,
          pointerEvents: 'auto',
        };
      }
      if (diff === -1) {
        return {
          transform: 'translateX(-106%) rotate(-8deg)',
          opacity: 0,
          zIndex: 10,
          pointerEvents: 'none',
        };
      }
      return {
        transform: 'translateX(106%) rotate(8deg)',
        opacity: 0,
        zIndex: 10,
        pointerEvents: 'none',
      };
    }
    if (diff === 0) {
      return {
        transform: 'translate3d(0, 0, 0) scale(1) rotateY(0deg)',
        opacity: 1,
        zIndex: 30,
        pointerEvents: 'auto',
      };
    }
    if (diff === -1) {
      return {
        transform: 'translate3d(-84%, 4px, 0) scale(0.66) rotateY(18deg)',
        opacity: 0.42,
        zIndex: 20,
        pointerEvents: 'auto',
      };
    }
    if (diff === 1) {
      return {
        transform: 'translate3d(84%, 4px, 0) scale(0.66) rotateY(-18deg)',
        opacity: 0.42,
        zIndex: 20,
        pointerEvents: 'auto',
      };
    }
    if (diff < -1) {
      return {
        transform: 'translate3d(-150%, 8px, 0) scale(0.5) rotateY(28deg)',
        opacity: 0,
        zIndex: 5,
        pointerEvents: 'none',
      };
    }
    return {
      transform: 'translate3d(150%, 8px, 0) scale(0.5) rotateY(-28deg)',
      opacity: 0,
      zIndex: 5,
      pointerEvents: 'none',
    };
  };

  return (
    <div
      style={{
        gridArea: '1 / 1',
        transition: 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1), opacity 420ms ease',
        willChange: 'transform, opacity',
        backfaceVisibility: 'hidden',
        WebkitFontSmoothing: 'antialiased',
        ...getCarouselStyle(),
      }}
      onClick={!isMobile && !isCenter && isSide ? () => onActivateSideMonth(serial) : undefined}
      title={!isCenter && isSide ? `${monthsLabel[month]} ${year}` : undefined}
      className={`w-full sm:w-[74%] lg:w-[46%] max-w-[560px] mx-auto rounded-3xl px-3 sm:px-6 py-4 sm:py-5 select-none ${
        isCenter || isMobile
          ? 'bg-white shadow-[0_12px_32px_-12px_rgba(15,23,42,0.12)] border border-slate-200/80'
          : 'bg-slate-50/90 border border-slate-200/75 shadow-xs cursor-pointer hover:opacity-75'
      }`}
    >
      {/* Header Bulan & Tahun */}
      <div className="flex items-center justify-between px-1 mb-5">
        {isCenter ? (
          <button
            type="button"
            onClick={onPrevMonth}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition cursor-pointer"
            title="Previous Month"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
        ) : (
          <div className="w-8 h-8 flex items-center justify-center text-slate-400">
            {diff === -1 && (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
              </svg>
            )}
          </div>
        )}

        <button
          type="button"
          disabled={!isCenter}
          onClick={isCenter ? onGoToday : undefined}
          className={`text-base sm:text-lg font-bold text-slate-800 transition ${
            isCenter ? 'hover:text-[#5850ec] cursor-pointer' : 'pointer-events-none text-slate-600'
          }`}
        >
          {monthsLabel[month]} {year}
        </button>

        {isCenter ? (
          <button
            type="button"
            onClick={onNextMonth}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition cursor-pointer"
            title="Next Month"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        ) : (
          <div className="w-8 h-8 flex items-center justify-center text-slate-400">
            {diff === 1 && (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
              </svg>
            )}
          </div>
        )}
      </div>

      {/* Baris Inisial Hari: S M T W T F S */}
      <div className="grid grid-cols-7 mb-2">
        {daysInitial.map((dChar, idx) => (
          <div
            key={`d-init-${idx}`}
            className={`text-center text-xs font-bold py-1 ${
              idx === 0 ? 'text-red-400' : 'text-slate-400'
            }`}
          >
            {dChar}
          </div>
        ))}
      </div>

      {/* Grid Tanggal */}
      <div className="grid grid-cols-7 gap-y-1.5">
        {cells.map((cell) => {
          if (cell.isEmpty) {
            return <div key={cell.key} className="h-9 sm:h-10" />;
          }

          const dayHolidays = holidaysByDate[cell.dateKey];
          const hasHoliday = Boolean(dayHolidays && dayHolidays.length > 0);
          const isToday = cell.dateKey === todayKey;
          const isSelected = isCenter && cell.dateKey === selectedDateKey;
          const isSunday = cell.dayOfWeek === 0;

          let circleClass = 'text-slate-700 font-semibold';
          if (isToday) {
            circleClass = 'bg-[#5850ec] text-white font-bold shadow-xs';
          } else if (hasHoliday) {
            circleClass = 'bg-[#fde8e8] text-red-600 font-semibold';
            if (isCenter) circleClass += ' hover:bg-red-100';
          } else if (isSunday) {
            circleClass = 'text-red-500 font-medium';
            if (isCenter) circleClass += ' hover:bg-red-50/60';
          } else if (isCenter) {
            circleClass += ' hover:bg-slate-100';
          }

          const selectedRing = isSelected && !isToday ? 'ring-2 ring-[#5850ec] ring-offset-1' : '';
          const tooltip = isCenter && hasHoliday ? dayHolidays.map((h) => h.remarks).join(', ') : undefined;

          return (
            <div key={cell.key} className="h-10 sm:h-11 flex items-center justify-center">
              <button
                type="button"
                tabIndex={isCenter ? 0 : -1}
                onClick={
                  isCenter
                    ? (e) => {
                        e.stopPropagation();
                        onSelectDate(cell);
                      }
                    : undefined
                }
                title={tooltip}
                className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-sm sm:text-[15px] transition ${circleClass} ${selectedRing} ${
                  isCenter ? 'cursor-pointer' : 'pointer-events-none'
                }`}
              >
                {cell.day}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
});

// Kartu Hari Libur di bawah kalender ("Schedule & Holidays") lengkap dengan detail & tombol Edit
const ScheduleHolidayCard = memo(function ScheduleHolidayCard({
  h,
  rowKey,
  isExpanded,
  onToggle,
  onEdit,
  t,
}) {
  const slashDate = h.parsed ? h.parsed.slashDate : h.dateRaw || '-';
  const dayName = resolveDayName(h, t.daysFull);

  return (
    <div
      onClick={() => onToggle(rowKey)}
      className="bg-[#f8f9fb] hover:bg-[#f1f4f9] border border-slate-100/90 rounded-2xl px-4 sm:px-5 py-3.5 transition cursor-pointer"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#fde8e8] flex items-center justify-center shrink-0">
            <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <rect x="3" y="4" width="18" height="18" rx="2.5" ry="2.5" strokeWidth="1.8" />
              <line x1="16" y1="2.5" x2="16" y2="6" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="8" y1="2.5" x2="8" y2="6" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="3" y1="9.5" x2="21" y2="9.5" strokeWidth="1.8" />
              <circle cx="8.5" cy="13.8" r="1" fill="currentColor" stroke="none" />
              <circle cx="12" cy="13.8" r="1" fill="currentColor" stroke="none" />
              <circle cx="15.5" cy="13.8" r="1" fill="currentColor" stroke="none" />
              <circle cx="8.5" cy="17.2" r="1" fill="currentColor" stroke="none" />
              <circle cx="12" cy="17.2" r="1" fill="currentColor" stroke="none" />
            </svg>
          </div>

          <div className="min-w-0">
            <h5 className="text-sm font-bold text-slate-800 leading-snug break-words">
              {h.remarks}
            </h5>
            <p className="text-xs text-slate-400 font-medium mt-0.5">
              {t.publicHolidaySub} • {dayName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {slashDate}
          </span>
        </div>
      </div>

      {isExpanded && (
        <div className="mt-3 pt-3 border-t border-slate-200/70 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs text-slate-600">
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

          <div className="flex justify-end">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(h);
              }}
              className="px-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer active:scale-95"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              <span>{t.btnEdit}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

export default function PublicHoliday() {
  const {
    isAuthorized: isHRAuthorized,
    isUserLoaded: isHRUserLoaded,
    department: userDeptName,
    currentLang: guardLang,
  } = useRequireHumanResources();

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

  const userLoginName = useMemo(
    () => getPropCaseInsensitive(currentUser, ['name', 'nama', 'fullname', 'full_name', 'username', 'email'], 'User'),
    [currentUser]
  );
  const hasUser = Boolean(currentUser);

  const todayInfo = useMemo(() => {
    const now = new Date();
    return makeDateKey(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const handleChange = () => setIsMobile(mq.matches);
    handleChange();
    if (mq.addEventListener) {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  const [activeSerial, setActiveSerial] = useState(() => todayInfo.year * 12 + todayInfo.month);
  const currentYear = Math.floor(activeSerial / 12);
  const currentMonth = ((activeSerial % 12) + 12) % 12;

  const [selectedDateKey, setSelectedDateKey] = useState(null);
  const [showDateDetailModal, setShowDateDetailModal] = useState(false);
  const [listScope, setListScope] = useState('month'); // 'month' | 'year'

  const [holidays, setHolidays] = useState([]);
  const [allExistingIds, setAllExistingIds] = useState(() => new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [importFeedback, setImportFeedback] = useState(null);
  const [tableMissingError, setTableMissingError] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  const resolvedTableRef = useRef('public_holidays');
  const sampleColumnsRef = useRef([]);
  const sampleDayLangRef = useRef('en');
  // Default ke 'number' (angka tanggal 1..31) agar kolom Day bertipe bigint di Supabase langsung valid
  const sampleDayModeRef = useRef('number');
  const csvFileInputRef = useRef(null);

  // State Dropdown Import & Export
  const [showImportMenu, setShowImportMenu] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const importMenuRef = useRef(null);
  const exportMenuRef = useRef(null);

  // State Modal Form (Add / Edit Holiday)
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [formData, setFormData] = useState({
    holidayId: '',
    date: todayInfo.dateKey,
    selectedReligions: [...RELIGION_ENUM_OPTIONS],
    remarks: '',
  });

  // State Modal Upload Template CSV + Tombol Submit
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [pendingUploadRows, setPendingUploadRows] = useState([]);
  const [uploadModalError, setUploadModalError] = useState('');
  const [isSubmittingCsv, setIsSubmittingCsv] = useState(false);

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

  // Ambil data hari libur langsung lewat Supabase client tanpa GET /rest/v1/ (menghindari 401 Unauthorized)
  const fetchHolidays = useCallback(async () => {
    if (!hasUser || !isHRUserLoaded || !isHRAuthorized) return;
    setIsLoading(true);
    setTableMissingError(false);

    try {
      let rawData = null;
      const cachedTable = sessionStorage.getItem(TABLE_CACHE_KEY);

      if (cachedTable) {
        const { data, error } = await supabase.from(cachedTable).select('*').limit(3000);
        if (!error && Array.isArray(data)) {
          rawData = data;
          resolvedTableRef.current = cachedTable;
        } else {
          sessionStorage.removeItem(TABLE_CACHE_KEY);
        }
      }

      if (rawData === null) {
        for (const tbl of FALLBACK_TABLES) {
          const { data, error } = await supabase.from(tbl).select('*').limit(3000);
          if (!error && Array.isArray(data)) {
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
        const firstRow = rawData[0];
        const firstKeys = Object.keys(firstRow);
        sampleColumnsRef.current = firstKeys;

        const dayColKey = matchExistingColKey(firstKeys, ['Day', 'day'], null);
        const rawDaySample = dayColKey ? firstRow[dayColKey] : null;

        if (
          typeof rawDaySample === 'number' ||
          (rawDaySample !== null && rawDaySample !== undefined && /^\d+$/.test(String(rawDaySample).trim()))
        ) {
          sampleDayModeRef.current = 'number';
        } else if (typeof rawDaySample === 'string' && rawDaySample.trim() !== '') {
          sampleDayModeRef.current = 'text';
          const lowDay = rawDaySample.trim().toLowerCase();
          if (['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'].includes(lowDay)) {
            sampleDayLangRef.current = 'id';
          } else {
            sampleDayLangRef.current = 'en';
          }
        }

        const defaultYear = new Date().getFullYear();
        const mapped = [];
        const idSet = new Set();

        for (let index = 0; index < rawData.length; index++) {
          const row = rawData[index];
          const rowKeys = Object.keys(row);
          const pkCol = matchExistingColKey(
            rowKeys,
            ['Public Holiday ID', 'public_holiday_id', 'publicholidayid', 'id'],
            null
          );
          const pkVal = pkCol ? row[pkCol] : null;

          const rawId = getPropCaseInsensitive(row, ['Public Holiday ID', 'public_holiday_id', 'publicholidayid', 'id'], '');
          if (rawId) idSet.add(rawId);

          const company = getPropCaseInsensitive(row, ['company', 'Company', 'Company Name', 'company_uid'], '');
          const companyLower = company.trim().toLowerCase();

          if (userCompanyLower && companyLower !== userCompanyLower) continue;

          const holidayId = rawId || `PH-${index + 1}`;
          const religions = getPropCaseInsensitive(row, ['Religions', 'religions', 'Religion', 'religion'], '');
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
            pkCol,
            pkVal,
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
            raw: row,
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
  }, [hasUser, isHRUserLoaded, isHRAuthorized, userCompanyLower]);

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

  const monthHolidaysCount = monthList.length;
  const yearHolidaysCount = yearList.length;

  const displayedList = useMemo(() => {
    if (selectedDateKey) {
      return indexedData.byDate[selectedDateKey] || [];
    }
    return listScope === 'year' ? yearList : monthList;
  }, [indexedData, selectedDateKey, listScope, yearList, monthList]);

  const selectedDateHolidays = useMemo(() => {
    if (!selectedDateKey) return [];
    return indexedData.byDate[selectedDateKey] || [];
  }, [indexedData, selectedDateKey]);

  const selectedDateFormattedHeader = useMemo(() => {
    if (!selectedDateKey) return '';
    const parts = selectedDateKey.split('-');
    if (parts.length !== 3) return selectedDateKey;
    const info = makeDateKey(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    return `${t.daysFull[info.dayOfWeek]}, ${String(info.day).padStart(2, '0')} ${t.months[info.month]} ${info.year}`;
  }, [selectedDateKey, t.daysFull, t.months]);

  // Generator Public Holiday ID otomatis bebas bentrok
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

  const getDayNameForDb = useCallback(
    (dayOfWeek) => {
      const daysArr = sampleDayLangRef.current === 'id' || currentLang === 'id' ? ID_DAYS : EN_DAYS;
      if (sampleColumnsRef.current.length > 0 && sampleDayModeRef.current === 'text') {
        return sampleDayLangRef.current === 'id' ? ID_DAYS[dayOfWeek] : EN_DAYS[dayOfWeek];
      }
      return daysArr[dayOfWeek];
    },
    [currentLang]
  );

  // Bangun payload insert yang mendukung skema kolom Title Case maupun snake_case, serta Day bertipe bigint/text
  const buildDbRecord = useCallback(
    (
      { holidayId, dateValue, monthNumber, dayNumber, dayName, religions, remarks, nowTimestamp },
      { namingMode = 'auto', forceNumericDay = false } = {}
    ) => {
      const cols = sampleColumnsRef.current;
      const resolvedDayValue =
        forceNumericDay || sampleDayModeRef.current === 'number' ? Number(dayNumber) : dayName;
      const resolvedMonthValue = Number(monthNumber);

      if (namingMode === 'auto' && cols.length > 0) {
        const payload = {};
        const setIfFound = (candidates, val) => {
          const key = matchExistingColKey(cols, candidates, null);
          if (key) payload[key] = val;
        };

        setIfFound(['Public Holiday ID', 'public_holiday_id', 'publicholidayid'], holidayId);
        setIfFound(['company', 'Company', 'Company Name', 'company_uid'], userCompanyDisplay);
        setIfFound(['Religions', 'religions', 'Religion', 'religion'], religions);
        setIfFound(['Date', 'date', 'holiday_date'], dateValue);
        setIfFound(['Month', 'month'], resolvedMonthValue);
        setIfFound(['Day', 'day'], resolvedDayValue);
        setIfFound(['Remarks', 'remarks', 'Remark', 'description', 'holiday_name'], remarks);
        setIfFound(['Created On', 'created_on', 'createdon', 'created_at'], nowTimestamp);
        setIfFound(['Created By', 'created_by', 'createdby'], userLoginName);
        setIfFound(['Lasted Edit On', 'lasted_edit_on', 'Last Edit On', 'last_edit_on', 'updated_at'], nowTimestamp);
        setIfFound(['Last Edit By', 'last_edit_by', 'lasteditby', 'updated_by'], userLoginName);
        return payload;
      }

      if (namingMode === 'snake') {
        return {
          public_holiday_id: holidayId,
          company: userCompanyDisplay,
          religions,
          date: dateValue,
          month: resolvedMonthValue,
          day: resolvedDayValue,
          remarks,
          created_on: nowTimestamp,
          created_by: userLoginName,
          lasted_edit_on: nowTimestamp,
          last_edit_by: userLoginName,
        };
      }

      return {
        'Public Holiday ID': holidayId,
        company: userCompanyDisplay,
        Religions: religions,
        Date: dateValue,
        Month: resolvedMonthValue,
        Day: resolvedDayValue,
        Remarks: remarks,
        'Created On': nowTimestamp,
        'Created By': userLoginName,
        'Lasted Edit On': nowTimestamp,
        'Last Edit By': userLoginName,
      };
    },
    [userCompanyDisplay, userLoginName]
  );

  // Insert cerdas: otomatis menangani kolom bigint (Day/Month), perbedaan nama kolom, atau kolom opsional yang tidak ada
  const insertHolidayRecords = useCallback(
    async (targetTable, recordInputs) => {
      const hasKnownCols = sampleColumnsRef.current.length > 0;
      const modesToTry = hasKnownCols ? ['auto'] : ['title', 'snake'];
      let lastError = null;

      for (const namingMode of modesToTry) {
        let forceNumericDay = sampleDayModeRef.current === 'number';
        let excludedCols = new Set();

        for (let attempt = 0; attempt < 6; attempt++) {
          const rowsPayload = recordInputs.map((rec) => {
            const built = buildDbRecord(rec, { namingMode, forceNumericDay });
            if (excludedCols.size > 0) {
              excludedCols.forEach((col) => {
                delete built[col];
              });
            }
            return built;
          });

          const { error } = await supabase.from(targetTable).insert(rowsPayload);
          if (!error) {
            if (forceNumericDay) sampleDayModeRef.current = 'number';
            return { error: null };
          }

          lastError = error;

          // Jika gagal karena kolom Day bertipe bigint namun terkirim teks hari
          if (!forceNumericDay && isBigIntSyntaxError(error)) {
            forceNumericDay = true;
            sampleDayModeRef.current = 'number';
            continue;
          }

          // Jika ada kolom opsional yang tidak ada di tabel Supabase, hapus kolom tsb dan coba lagi
          const missingCol = extractMissingColumnFromError(error);
          if (missingCol && !excludedCols.has(missingCol)) {
            excludedCols.add(missingCol);
            continue;
          }

          break;
        }
      }

      return { error: lastError };
    },
    [buildDbRecord]
  );

  const buildUpdateRecord = useCallback(
    (
      { dateValue, monthNumber, dayNumber, dayName, religions, remarks, nowTimestamp },
      existingRowKeys = [],
      forceNumericDay = false
    ) => {
      const cols = existingRowKeys.length > 0 ? existingRowKeys : sampleColumnsRef.current;
      const resolvedDayValue =
        forceNumericDay || sampleDayModeRef.current === 'number' ? Number(dayNumber) : dayName;
      const resolvedMonthValue = Number(monthNumber);

      if (cols.length > 0) {
        const payload = {};
        const setIfFound = (candidates, val) => {
          const key = matchExistingColKey(cols, candidates, null);
          if (key) payload[key] = val;
        };

        setIfFound(['Religions', 'religions', 'Religion', 'religion'], religions);
        setIfFound(['Date', 'date', 'holiday_date'], dateValue);
        setIfFound(['Month', 'month'], resolvedMonthValue);
        setIfFound(['Day', 'day'], resolvedDayValue);
        setIfFound(['Remarks', 'remarks', 'Remark', 'description', 'holiday_name'], remarks);
        setIfFound(['Lasted Edit On', 'lasted_edit_on', 'Last Edit On', 'last_edit_on', 'updated_at'], nowTimestamp);
        setIfFound(['Last Edit By', 'last_edit_by', 'lasteditby', 'updated_by'], userLoginName);
        return payload;
      }

      return {
        Religions: religions,
        Date: dateValue,
        Month: resolvedMonthValue,
        Day: resolvedDayValue,
        Remarks: remarks,
        'Lasted Edit On': nowTimestamp,
        'Last Edit By': userLoginName,
      };
    },
    [userLoginName]
  );

  const handleOpenAddModal = useCallback(
    (presetDateKey = null) => {
      const defaultDate =
        (typeof presetDateKey === 'string' && presetDateKey) ||
        selectedDateKey ||
        `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`;
      const yr = parseInt(defaultDate.slice(0, 4), 10) || currentYear;
      const [nextId] = generateSequentialHolidayIds(yr, 1);

      setShowDateDetailModal(false);
      setEditingHoliday(null);
      setFormError('');
      setFormData({
        holidayId: nextId,
        date: defaultDate,
        selectedReligions: [...RELIGION_ENUM_OPTIONS],
        remarks: '',
      });
      setShowFormModal(true);
    },
    [selectedDateKey, currentYear, currentMonth, generateSequentialHolidayIds]
  );

  const handleOpenEditModal = useCallback(
    (holidayItem) => {
      if (!holidayItem) return;
      const dateStr = holidayItem.parsed
        ? holidayItem.parsed.dateKey
        : todayInfo.dateKey;

      setShowDateDetailModal(false);
      setEditingHoliday(holidayItem);
      setFormError('');
      setFormData({
        holidayId: holidayItem.holidayId,
        date: dateStr,
        selectedReligions: parseReligionsToEnumList(holidayItem.religions),
        remarks: holidayItem.remarks === '-' ? '' : holidayItem.remarks,
      });
      setShowFormModal(true);
    },
    [todayInfo.dateKey]
  );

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
      const nowTimestamp = getNowTimestamp();
      const religionsStr = formData.selectedReligions.join(', ');
      const targetTable = resolvedTableRef.current || 'public_holidays';

      if (editingHoliday) {
        const rowKeys = editingHoliday.raw ? Object.keys(editingHoliday.raw) : sampleColumnsRef.current;
        const baseUpdateData = {
          dateValue: dateInfo.dateKey,
          monthNumber: dateInfo.monthNumber,
          dayNumber: dateInfo.day,
          dayName: getDayNameForDb(dateInfo.dayOfWeek),
          religions: religionsStr,
          remarks: formData.remarks.trim(),
          nowTimestamp,
        };

        const runUpdate = async (forceNumDay) => {
          const updatePayload = buildUpdateRecord(baseUpdateData, rowKeys, forceNumDay);
          let query = supabase.from(targetTable).update(updatePayload);

          if (editingHoliday.pkCol && editingHoliday.pkVal !== null && editingHoliday.pkVal !== undefined) {
            query = query.eq(editingHoliday.pkCol, editingHoliday.pkVal);
          } else {
            const compCol = matchExistingColKey(rowKeys, ['company', 'Company', 'Company Name'], 'company');
            const dateCol = matchExistingColKey(rowKeys, ['Date', 'date', 'holiday_date'], 'Date');
            const remCol = matchExistingColKey(rowKeys, ['Remarks', 'remarks', 'Remark'], 'Remarks');
            if (compCol && editingHoliday.company) query = query.eq(compCol, editingHoliday.company);
            if (dateCol && editingHoliday.dateRaw) query = query.eq(dateCol, editingHoliday.dateRaw);
            if (remCol && editingHoliday.remarks) query = query.eq(remCol, editingHoliday.remarks);
          }
          return query;
        };

        let { error } = await runUpdate(sampleDayModeRef.current === 'number');
        if (error && isBigIntSyntaxError(error)) {
          sampleDayModeRef.current = 'number';
          const retry = await runUpdate(true);
          error = retry.error;
        }

        if (error) {
          setFormError(error.message || 'Failed to update public holiday.');
          return;
        }

        setShowFormModal(false);
        setEditingHoliday(null);
        setActiveSerial(dateInfo.year * 12 + dateInfo.month);
        setSelectedDateKey(dateInfo.dateKey);
        await fetchHolidays();
        setImportFeedback({ type: 'success', message: t.editSuccess });
        return;
      }

      const finalId = formData.holidayId.trim() || generateSequentialHolidayIds(dateInfo.year, 1)[0];
      const recordInput = {
        holidayId: finalId,
        dateValue: dateInfo.dateKey,
        monthNumber: dateInfo.monthNumber,
        dayNumber: dateInfo.day,
        dayName: getDayNameForDb(dateInfo.dayOfWeek),
        religions: religionsStr,
        remarks: formData.remarks.trim(),
        nowTimestamp,
      };

      const { error } = await insertHolidayRecords(targetTable, [recordInput]);

      if (error) {
        setFormError(error.message || 'Failed to save public holiday.');
        return;
      }

      setShowFormModal(false);
      setActiveSerial(dateInfo.year * 12 + dateInfo.month);
      await fetchHolidays();
    } catch (err) {
      setFormError(err?.message || 'Unexpected error occurred.');
    } finally {
      setIsSaving(false);
    }
  };

  // Download Template CSV dengan kolom persis: Religions, Date, Remarks
  const handleDownloadCsvTemplate = useCallback(() => {
    setShowImportMenu(false);
    const sampleYear = currentYear;
    const templateLines = [
      'Religions,Date,Remarks',
      `"Muslim, Hindu, Buddhist, Christian",${sampleYear}-01-01,Tahun Baru Masehi`,
      `Hindu,${sampleYear}-03-19,Hari Suci Nyepi`,
      `Muslim,${sampleYear}-03-20,Hari Raya Idul Fitri`,
      `Buddhist,${sampleYear}-05-31,Hari Raya Waisak`,
      `Christian,${sampleYear}-12-25,Hari Raya Natal (Kelahiran Yesus Kristus)`,
    ];

    const blob = new Blob(['\uFEFF' + templateLines.join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Template_Public_Holiday_${sampleYear}.csv`;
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

  const handleCsvFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadModalError('');
    setImportFeedback(null);

    try {
      const text = await file.text();
      const parsedObjects = parseCsvText(text);

      if (parsedObjects.length === 0) {
        setUploadedFileName(file.name);
        setPendingUploadRows([]);
        setUploadModalError(t.importEmpty);
        setShowUploadModal(true);
        return;
      }

      const defaultYear = currentYear;
      const validItems = [];

      for (let i = 0; i < parsedObjects.length; i++) {
        const row = parsedObjects[i];
        const religionsRaw = getPropCaseInsensitive(
          row,
          ['Religions', 'religions', 'Religion', 'religion', 'Agama', 'agama'],
          ''
        );
        const dateRaw = getPropCaseInsensitive(
          row,
          ['Date', 'date', 'Tanggal', 'tanggal', 'holiday_date'],
          ''
        );
        const remarksRaw = getPropCaseInsensitive(
          row,
          ['Remarks', 'remarks', 'Remark', 'remark', 'Keterangan', 'keterangan'],
          ''
        );

        const parsedDate = parseHolidayDate(dateRaw, '', '', '', defaultYear);
        if (!parsedDate || !remarksRaw) continue;

        validItems.push({
          religions: normalizeReligionsString(religionsRaw),
          dateOriginal: dateRaw,
          parsedDate,
          remarks: remarksRaw,
        });
      }

      if (validItems.length === 0) {
        setUploadedFileName(file.name);
        setPendingUploadRows([]);
        setUploadModalError(t.importEmpty);
        setShowUploadModal(true);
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

      const previewRows = validItems.map((item) => {
        const autoId = getNextAutoIdForYear(item.parsedDate.year);
        return {
          holidayId: autoId,
          company: userCompanyDisplay,
          religions: item.religions,
          dateValue: item.parsedDate.dateKey,
          dateDisplay: item.dateOriginal,
          monthNumber: item.parsedDate.monthNumber,
          dayNumber: item.parsedDate.day,
          dayName: getDayNameForDb(item.parsedDate.dayOfWeek),
          remarks: item.remarks,
          parsedDate: item.parsedDate,
        };
      });

      setUploadedFileName(file.name);
      setPendingUploadRows(previewRows);
      setShowUploadModal(true);
    } catch (err) {
      setImportFeedback({
        type: 'error',
        message: `${t.importFailed}${err?.message || 'Unknown error'}`,
      });
    } finally {
      if (csvFileInputRef.current) csvFileInputRef.current.value = '';
    }
  };

  const handleConfirmSubmitCsv = async () => {
    if (pendingUploadRows.length === 0) return;

    setIsSubmittingCsv(true);
    setUploadModalError('');

    try {
      const nowTimestamp = getNowTimestamp();
      const targetTable = resolvedTableRef.current || 'public_holidays';

      const recordInputs = pendingUploadRows.map((row) => ({
        holidayId: row.holidayId,
        dateValue: row.dateValue,
        monthNumber: row.monthNumber,
        dayNumber: row.dayNumber,
        dayName: row.dayName,
        religions: row.religions,
        remarks: row.remarks,
        nowTimestamp,
      }));

      const { error } = await insertHolidayRecords(targetTable, recordInputs);

      if (error) {
        setUploadModalError(`${t.importFailed}${error.message}`);
        return;
      }

      const firstImported = pendingUploadRows[0].parsedDate;
      const submittedCount = pendingUploadRows.length;

      setShowUploadModal(false);
      setPendingUploadRows([]);
      setActiveSerial(firstImported.year * 12 + firstImported.month);
      setSelectedDateKey(null);

      await fetchHolidays();

      setImportFeedback({
        type: 'success',
        message: t.importSuccess.replace('{count}', String(submittedCount)),
      });
    } catch (err) {
      setUploadModalError(`${t.importFailed}${err?.message || 'Unknown error'}`);
    } finally {
      setIsSubmittingCsv(false);
    }
  };

  // Data untuk Export
  const getExportRows = useCallback(() => {
    const source = displayedList.length > 0 ? displayedList : yearList.length > 0 ? yearList : holidays;
    return source.map((h) => {
      const formattedDate = h.parsed ? h.parsed.dateKey : h.dateRaw || '-';
      const formattedMonth = h.parsed ? h.parsed.monthNumber : h.monthRaw || '-';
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
  }, [displayedList, yearList, holidays, t.daysFull, userCompanyDisplay]);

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
              <th>company</th>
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
              <th>Public Holiday ID</th>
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

  const [, setNavDir] = useState(0);

  const handlePrevMonth = useCallback(() => {
    setNavDir(-1);
    setSelectedDateKey(null);
    setShowDateDetailModal(false);
    setActiveSerial((s) => s - 1);
  }, []);

  const handleNextMonth = useCallback(() => {
    setNavDir(1);
    setSelectedDateKey(null);
    setShowDateDetailModal(false);
    setActiveSerial((s) => s + 1);
  }, []);

  const handleActivateSideMonth = useCallback(
    (targetSerial) => {
      setNavDir(targetSerial > activeSerial ? 1 : -1);
      setSelectedDateKey(null);
      setShowDateDetailModal(false);
      setActiveSerial(targetSerial);
    },
    [activeSerial]
  );

  const handleGoToday = useCallback(() => {
    setSelectedDateKey(null);
    setShowDateDetailModal(false);
    setActiveSerial(todayInfo.year * 12 + todayInfo.month);
  }, [todayInfo.year, todayInfo.month]);

  const handleSelectCell = useCallback((cell) => {
    setSelectedDateKey(cell.dateKey);
    setShowDateDetailModal(true);
  }, []);

  const handleToggleExpand = useCallback((rowKey) => {
    setExpandedId((prev) => (prev === rowKey ? null : rowKey));
  }, []);

  const modalPreviewMonthDay = useMemo(() => {
    if (!formData.date) return '-';
    const parts = formData.date.split('-');
    if (parts.length !== 3) return '-';
    const info = makeDateKey(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    const dayLabel =
      sampleDayModeRef.current === 'number'
        ? `${info.day} (${getDayNameForDb(info.dayOfWeek)})`
        : getDayNameForDb(info.dayOfWeek);
    return `Month = ${info.monthNumber} • Day = ${dayLabel}`;
  }, [formData.date, getDayNameForDb]);

  const carouselSerials = useMemo(
    () => [
      activeSerial - 2,
      activeSerial - 1,
      activeSerial,
      activeSerial + 1,
      activeSerial + 2,
    ],
    [activeSerial]
  );

  if (!isHRUserLoaded) {
    return null;
  }
  if (!isHRAuthorized) {
    return <HRAccessDenied department={userDeptName} currentLang={guardLang} />;
  }

  const allReligionsSelected = formData.selectedReligions.length === RELIGION_ENUM_OPTIONS.length;
  const isMonthFilterActive = !selectedDateKey && listScope === 'month';
  const isYearFilterActive = !selectedDateKey && listScope === 'year';

  return (
    <div className="space-y-4">
      {/* Hidden Input File untuk memilih CSV */}
      <input
        ref={csvFileInputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={handleCsvFileChange}
        className="hidden"
      />

      {/* BARIS TOMBOL AKSI DI ATAS CARD (+ Add Holiday | Import Data | Export | Refresh) */}
      <div className="flex flex-wrap justify-between items-center gap-3">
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
          <p className="text-xs text-slate-500 mt-0.5">{t.subtitle}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* 1. + Add Holiday */}
          <button
            type="button"
            onClick={() => handleOpenAddModal()}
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
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-lg border border-gray-200 py-2 z-40">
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
              <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-lg border border-gray-200 py-2 z-40">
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

      {/* Notifikasi Sukses / Gagal */}
      {importFeedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-3 ${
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

      {/* Peringatan jika tabel belum tersedia */}
      {tableMissingError && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium flex items-center gap-2.5">
          <svg className="w-5 h-5 text-amber-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span>{t.tableNotFound}</span>
        </div>
      )}

      {/* KARTU UTAMA FULL-WIDTH: 3D CAROUSEL MEMBENTANG PENUH + FULL-WIDTH SCHEDULE & HOLIDAYS */}
      <div className="bg-white rounded-[28px] shadow-xs border border-slate-100 p-4 sm:p-7 lg:p-8 relative overflow-hidden">
        {isLoading && (
          <div className="absolute inset-0 bg-white/80 z-40 flex flex-col items-center justify-center rounded-[28px]">
            <svg className="animate-spin h-8 w-8 text-[#5850ec] mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span className="text-xs font-semibold text-[#5850ec]">{t.loadingRec}</span>
          </div>
        )}

        {/* STAGE CAROUSEL */}
        <div
          className="relative w-full py-1 sm:py-2 overflow-hidden"
          style={isMobile ? undefined : { perspective: '1600px' }}
        >
          <button
            type="button"
            onClick={handlePrevMonth}
            className="hidden lg:flex absolute left-1 top-1/2 -translate-y-1/2 z-40 w-10 h-10 rounded-full bg-white/90 hover:bg-white border border-slate-200 shadow-md items-center justify-center text-slate-600 hover:text-[#5850ec] transition cursor-pointer active:scale-95"
            title="Previous Month"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4" d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <button
            type="button"
            onClick={handleNextMonth}
            className="hidden lg:flex absolute right-1 top-1/2 -translate-y-1/2 z-40 w-10 h-10 rounded-full bg-white/90 hover:bg-white border border-slate-200 shadow-md items-center justify-center text-slate-600 hover:text-[#5850ec] transition cursor-pointer active:scale-95"
            title="Next Month"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4" d="M9 5l7 7-7 7" />
            </svg>
          </button>

          <div
            className="grid place-items-center w-full"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {carouselSerials.map((serial) => (
              <MonthCalendarPanel
                key={serial}
                serial={serial}
                diff={serial - activeSerial}
                isMobile={isMobile}
                monthsLabel={t.months}
                daysInitial={t.daysInitial}
                holidaysByDate={indexedData.byDate}
                todayKey={todayInfo.dateKey}
                selectedDateKey={selectedDateKey}
                onPrevMonth={handlePrevMonth}
                onNextMonth={handleNextMonth}
                onGoToday={handleGoToday}
                onSelectDate={handleSelectCell}
                onActivateSideMonth={handleActivateSideMonth}
              />
            ))}
          </div>
        </div>

        {/* SECTION BAWAH FULL-WIDTH */}
        <div className="w-full px-1 sm:px-2">
          <div className="border-t border-slate-100 my-6 sm:my-7" />

          {/* Header Schedule & Holidays + Clickable Summary Filter Pills */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h4 className="text-sm sm:text-base font-bold text-slate-800">
                {t.scheduleHolidays}
              </h4>
              <span className="min-w-[24px] h-6 px-2 rounded-full bg-[#fde8e8] text-red-500 text-xs font-bold inline-flex items-center justify-center">
                {displayedList.length}
              </span>

              {selectedDateKey && (
                <button
                  type="button"
                  onClick={() => setSelectedDateKey(null)}
                  className="text-xs font-semibold text-red-500 hover:text-red-600 bg-red-50 px-2.5 py-1 rounded-full transition cursor-pointer"
                >
                  {t.clearDate} ({selectedDateKey})
                </button>
              )}
            </div>

            {/* Summary Filter Tabs */}
            <div className="flex bg-slate-100 rounded-xl p-1 w-full sm:w-fit gap-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedDateKey(null);
                  setListScope('month');
                }}
                className={`flex-1 sm:flex-none whitespace-nowrap px-4 py-1.5 rounded-lg text-xs transition cursor-pointer ${
                  isMonthFilterActive
                    ? 'bg-white text-slate-900 font-bold shadow-xs'
                    : 'text-[#5850ec] font-semibold hover:bg-white/60'
                }`}
              >
                {t.thisMonthTab} ({monthHolidaysCount})
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedDateKey(null);
                  setListScope('year');
                }}
                className={`flex-1 sm:flex-none whitespace-nowrap px-4 py-1.5 rounded-lg text-xs transition cursor-pointer ${
                  isYearFilterActive
                    ? 'bg-white text-slate-900 font-bold shadow-xs'
                    : 'text-[#5850ec] font-semibold hover:bg-white/60'
                }`}
              >
                {t.thisYearTab} {currentYear} ({yearHolidaysCount})
              </button>
            </div>
          </div>

          {displayedList.length === 0 ? (
            <div className="py-10 px-4 text-center text-slate-400 text-xs sm:text-sm bg-[#f8f9fb] rounded-2xl">
              {t.noHoliday}
            </div>
          ) : (
            <div
              className={`grid gap-3 ${
                displayedList.length > 1 ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {displayedList.map((h, idx) => {
                const rowKey = `${h.holidayId}-${idx}`;
                return (
                  <ScheduleHolidayCard
                    key={rowKey}
                    h={h}
                    rowKey={rowKey}
                    isExpanded={expandedId === rowKey}
                    onToggle={handleToggleExpand}
                    onEdit={handleOpenEditModal}
                    t={t}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* MODAL DETAIL SAAT TANGGAL KALENDER DIKLIK */}
      {showDateDetailModal && selectedDateKey && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowDateDetailModal(false)}
        >
          <div
            className="bg-white rounded-3xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col max-h-[86vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between px-5 py-4 border-b border-slate-100">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5850ec]">
                  {t.dateDetailTitle}
                </span>
                <h4 className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
                  {selectedDateFormattedHeader}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowDateDetailModal(false)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {selectedDateHolidays.length === 0 ? (
                <div className="py-7 px-4 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-3">
                  <p className="text-xs sm:text-sm text-slate-500 font-medium">
                    {t.noHolidayOnDate}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenAddModal(selectedDateKey)}
                    className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
                    </svg>
                    <span>{t.addHolidayOnDate}</span>
                  </button>
                </div>
              ) : (
                selectedDateHolidays.map((h, i) => {
                  const dayName = resolveDayName(h, t.daysFull);
                  const monthVal = h.parsed ? h.parsed.monthNumber : h.monthRaw || '-';
                  const dateSlash = h.parsed ? h.parsed.slashDate : h.dateRaw || '-';

                  return (
                    <div
                      key={`${h.holidayId}-${i}`}
                      className="rounded-2xl border border-slate-200/90 bg-[#f8f9fb] p-4 space-y-3.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-[#fde8e8] flex items-center justify-center shrink-0 mt-0.5">
                            <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <rect x="3" y="4" width="18" height="18" rx="2.5" ry="2.5" strokeWidth="1.8" />
                              <line x1="16" y1="2.5" x2="16" y2="6" strokeWidth="1.8" strokeLinecap="round" />
                              <line x1="8" y1="2.5" x2="8" y2="6" strokeWidth="1.8" strokeLinecap="round" />
                              <line x1="3" y1="9.5" x2="21" y2="9.5" strokeWidth="1.8" />
                            </svg>
                          </div>
                          <div className="min-w-0">
                            <h5 className="text-sm sm:text-base font-bold text-slate-900 break-words">
                              {h.remarks}
                            </h5>
                            <span className="inline-block mt-1 text-[11px] font-mono bg-white border border-slate-200 text-slate-600 px-2 py-0.5 rounded-md">
                              {h.holidayId}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(h)}
                          className="px-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer shrink-0 active:scale-95"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                          <span>{t.btnEdit}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 bg-white rounded-xl p-3 border border-slate-100 text-xs">
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-slate-400 block font-semibold">Date</span>
                          <span className="font-semibold text-slate-800">{dateSlash}</span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-slate-400 block font-semibold">Month / Day</span>
                          <span className="font-semibold text-slate-800">{monthVal} • {dayName}</span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-slate-400 block font-semibold">Company</span>
                          <span className="font-semibold text-slate-800">{h.company || userCompanyDisplay || '-'}</span>
                        </div>
                        <div className="col-span-2 sm:col-span-3">
                          <span className="text-[10px] uppercase tracking-wider text-slate-400 block font-semibold">Religions</span>
                          <span className="font-semibold text-indigo-700">{h.religions || '-'}</span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-slate-400 block font-semibold">{t.createdBy}</span>
                          <span className="font-medium text-slate-700">{h.createdBy}</span>
                        </div>
                        <div className="col-span-1 sm:col-span-2">
                          <span className="text-[10px] uppercase tracking-wider text-slate-400 block font-semibold">{t.createdOn}</span>
                          <span className="font-medium text-slate-700">{h.createdOn}</span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase tracking-wider text-slate-400 block font-semibold">{t.lastEditBy}</span>
                          <span className="font-medium text-slate-700">{h.lastEditBy}</span>
                        </div>
                        <div className="col-span-1 sm:col-span-2">
                          <span className="text-[10px] uppercase tracking-wider text-slate-400 block font-semibold">{t.lastEditOn}</span>
                          <span className="font-medium text-slate-700">{h.lastedEditOn}</span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-t border-slate-100 bg-slate-50/70">
              {selectedDateHolidays.length > 0 ? (
                <button
                  type="button"
                  onClick={() => handleOpenAddModal(selectedDateKey)}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
                  </svg>
                  <span>{t.addHolidayOnDate}</span>
                </button>
              ) : (
                <div />
              )}

              <button
                type="button"
                onClick={() => setShowDateDetailModal(false)}
                className="px-4 py-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                {t.btnClose}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI UPLOAD TEMPLATE CSV + TOMBOL SUBMIT */}
      {showUploadModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !isSubmittingCsv && setShowUploadModal(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-3xl overflow-hidden flex flex-col max-h-[88vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between px-5 py-4 border-b border-gray-100">
              <div>
                <h4 className="text-base font-bold text-gray-900">{t.uploadModalTitle}</h4>
                <p className="text-xs text-gray-500 mt-0.5">{t.uploadModalSub}</p>
              </div>
              <button
                type="button"
                onClick={() => !isSubmittingCsv && setShowUploadModal(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-slate-800">{uploadedFileName}</span>
                  <span className="bg-indigo-100 text-indigo-800 font-bold px-2 py-0.5 rounded-full">
                    {pendingUploadRows.length} {t.rowsReady}
                  </span>
                  {userCompanyDisplay && (
                    <span className="bg-blue-50 text-blue-700 border border-blue-200 font-semibold px-2 py-0.5 rounded-full">
                      company: {userCompanyDisplay}
                    </span>
                  )}
                  <span className="text-slate-500">
                    By: <strong>{userLoginName}</strong>
                  </span>
                </div>

                <button
                  type="button"
                  disabled={isSubmittingCsv}
                  onClick={handleTriggerUploadCsv}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  {t.btnChangeFile}
                </button>
              </div>

              {uploadModalError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                  {uploadModalError}
                </div>
              )}

              {pendingUploadRows.length > 0 && (
                <div className="border border-gray-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-gray-200 text-slate-600 font-bold">
                        <th className="py-2.5 px-3 whitespace-nowrap">Public Holiday ID</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">company</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Religions</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Date</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Month</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Day</th>
                        <th className="py-2.5 px-3">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {pendingUploadRows.map((r, i) => (
                        <tr key={`${r.holidayId}-${i}`} className="hover:bg-slate-50/70">
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            {r.holidayId}
                          </td>
                          <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                            {r.company || '-'}
                          </td>
                          <td className="py-2 px-3 text-slate-700 font-medium">
                            {r.religions || '-'}
                          </td>
                          <td className="py-2 px-3 text-slate-700 whitespace-nowrap tabular-nums">
                            {r.dateValue}
                          </td>
                          <td className="py-2 px-3 text-slate-700 text-center font-semibold">
                            {r.monthNumber}
                          </td>
                          <td className="py-2 px-3 text-slate-700 font-medium whitespace-nowrap">
                            {r.dayNumber} <span className="text-slate-400">({r.dayName})</span>
                          </td>
                          <td className="py-2 px-3 text-slate-900 font-semibold">
                            {r.remarks}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t border-gray-100 bg-gray-50/60">
              <button
                type="button"
                disabled={isSubmittingCsv}
                onClick={() => setShowUploadModal(false)}
                className="px-4 py-2 rounded-full border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                {t.btnCancel}
              </button>
              <button
                type="button"
                disabled={isSubmittingCsv || pendingUploadRows.length === 0}
                onClick={handleConfirmSubmitCsv}
                className="px-6 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold shadow-xs cursor-pointer disabled:opacity-50 flex items-center gap-2"
              >
                {isSubmittingCsv && (
                  <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                <span>{isSubmittingCsv ? t.btnSubmitting : t.btnSubmitUpload}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL FORM HARI LIBUR (MENDUKUNG TAMBAH BARU & EDIT) */}
      {showFormModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            if (!isSaving) {
              setShowFormModal(false);
              setEditingHoliday(null);
            }
          }}
        >
          <div
            className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between px-5 py-4 border-b border-gray-100">
              <div>
                <h4 className="text-base font-bold text-gray-900">
                  {editingHoliday ? t.modalEditTitle : t.modalAddTitle}
                </h4>
                <p className="text-xs text-gray-500 mt-0.5">
                  {editingHoliday ? t.modalEditSub : t.modalAddSub}{' '}
                  {userCompanyDisplay ? `(${userCompanyDisplay})` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!isSaving) {
                    setShowFormModal(false);
                    setEditingHoliday(null);
                  }
                }}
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
                    {editingHoliday ? t.lblHolidayIdRead : t.lblHolidayId}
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
                      if (editingHoliday) {
                        setFormData((p) => ({ ...p, date: nextDate }));
                      } else {
                        const yr = parseInt(String(nextDate).slice(0, 4), 10) || currentYear;
                        const [autoId] = generateSequentialHolidayIds(yr, 1);
                        setFormData((p) => ({
                          ...p,
                          date: nextDate,
                          holidayId: autoId,
                        }));
                      }
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                  />
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-gray-500 font-medium">{t.lblAutoMonthDay}:</span>
                <span className="font-bold text-slate-800">{modalPreviewMonthDay}</span>
              </div>

              {/* EnumList Religions */}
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

              {/* Remarks */}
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
                  onClick={() => {
                    setShowFormModal(false);
                    setEditingHoliday(null);
                  }}
                  className="px-4 py-2 rounded-full border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  {t.btnCancel}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSaving
                    ? t.btnSaving
                    : editingHoliday
                    ? t.btnUpdate
                    : t.btnSave}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
