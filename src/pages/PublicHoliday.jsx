import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../lib/supabase';

const TABLE_HOLIDAYS = ['public_holiday', 'public holiday', 'Public Holiday', 'public_holidays'];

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
  if (r.includes('buddha') || r.includes('budha') || r.includes('buddhist')) return 'bg-amber-50 text-amber-700 border-amber-200';
  if (r.includes('konghucu') || r.includes('confucian')) return 'bg-rose-50 text-rose-700 border-rose-200';
  if (r.includes('national') || r.includes('nasional') || r.includes('all') || r.includes('umum')) return 'bg-red-50 text-red-700 border-red-200';
  return 'bg-purple-50 text-purple-700 border-purple-200';
};

export default function PublicHoliday() {
  // Disable klik kanan, F12, dan shortcut Inspect Element / View Source
  useEffect(() => {
    const handleContextMenu = (e) => {
      e.preventDefault();
    };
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
  const currentLang = context.currentLang || 'en';

  const t = currentLang === 'id' ? {
    loadingRec: 'Memuat data hari libur...',
    title: 'Kalender Hari Libur',
    subtitle: 'Daftar hari libur nasional & perusahaan',
    btnRefresh: 'Muat Ulang',
    btnLoading: 'Memuat...',
    todayBtn: 'Hari Ini',
    allReligions: 'Semua Agama / Kategori',
    searchPh: 'Cari keterangan hari libur, agama, atau ID...',
    listTitle: 'Daftar Hari Libur',
    tabYear: 'Semua di Tahun',
    tabMonth: 'Bulan Ini Saja',
    noHoliday: 'Tidak ada data hari libur yang cocok.',
    totalYear: 'Total Libur Tahun',
    totalMonth: 'Libur Bulan Ini',
    selectedDateTitle: 'Hari Libur pada Tanggal Terpilih',
    clearDate: 'Reset Tanggal',
    colDate: 'Tanggal',
    colDay: 'Hari',
    colRemarks: 'Keterangan (Remarks)',
    colReligion: 'Agama',
    colMeta: 'Info Audit',
    createdBy: 'Dibuat Oleh',
    createdOn: 'Dibuat Pada',
    lastEditBy: 'Diedit Oleh',
    lastEditOn: 'Diedit Pada',
    months: [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ],
    shortMonths: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
    daysShort: ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'],
    daysFull: ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
  } : {
    loadingRec: 'Loading public holidays...',
    title: 'Public Holiday Calendar',
    subtitle: 'View company & national public holidays',
    btnRefresh: 'Refresh',
    btnLoading: 'Loading...',
    todayBtn: 'Today',
    allReligions: 'All Religions / Categories',
    searchPh: 'Search holiday remarks, religion, or ID...',
    listTitle: 'Public Holiday List',
    tabYear: 'All in Year',
    tabMonth: 'Selected Month',
    noHoliday: 'No public holiday records matched.',
    totalYear: 'Total in Year',
    totalMonth: 'This Month',
    selectedDateTitle: 'Holidays on Selected Date',
    clearDate: 'Clear Date',
    colDate: 'Date',
    colDay: 'Day',
    colRemarks: 'Remarks',
    colReligion: 'Religions',
    colMeta: 'Audit Info',
    createdBy: 'Created By',
    createdOn: 'Created On',
    lastEditBy: 'Last Edit By',
    lastEditOn: 'Lasted Edit On',
    months: [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ],
    shortMonths: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    daysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    daysFull: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  };

  const today = useMemo(() => new Date(), []);
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [selectedDateKey, setSelectedDateKey] = useState(null);

  const [holidays, setHolidays] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [religionFilter, setReligionFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [listScope, setListScope] = useState('year'); // 'year' | 'month'
  const [expandedId, setExpandedId] = useState(null);

  const getPropCaseInsensitive = (obj, candidateNames, fallback = '') => {
    if (!obj) return fallback;
    const keys = Object.keys(obj);
    for (const cand of candidateNames) {
      const normalizedCand = cand.toLowerCase().replace(/[\s_-]/g, '');
      const found = keys.find(k => k.toLowerCase().replace(/[\s_-]/g, '') === normalizedCand);
      if (found && obj[found] !== null && obj[found] !== undefined && String(obj[found]).trim() !== '') {
        return String(obj[found]).trim();
      }
    }
    return fallback;
  };

  const parseMonthValue = (monthStr) => {
    if (!monthStr) return null;
    const clean = String(monthStr).trim().toLowerCase();
    if (MONTH_NAME_TO_INDEX[clean] !== undefined) {
      return MONTH_NAME_TO_INDEX[clean];
    }
    const num = parseInt(clean, 10);
    if (!isNaN(num) && num >= 1 && num <= 12) {
      return num - 1;
    }
    for (const [key, idx] of Object.entries(MONTH_NAME_TO_INDEX)) {
      if (clean.startsWith(key)) return idx;
    }
    return null;
  };

  const parseHolidayDate = (dateRaw, monthRaw, createdOnRaw, fallbackYear) => {
    const str = String(dateRaw || '').trim();
    const parsedMonthIdx = parseMonthValue(monthRaw);

    // 1. Format ISO YYYY-MM-DD atau YYYY/MM/DD
    const mIso = str.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (mIso) {
      return new Date(parseInt(mIso[1], 10), parseInt(mIso[2], 10) - 1, parseInt(mIso[3], 10));
    }

    // 2. Format DD/MM/YYYY atau MM/DD/YYYY
    const mSlash = str.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
    if (mSlash) {
      const n1 = parseInt(mSlash[1], 10);
      const n2 = parseInt(mSlash[2], 10);
      const y = parseInt(mSlash[3], 10);
      // Jika kolom Month tersedia, gunakan sebagai acuan akurat bulan
      if (parsedMonthIdx !== null) {
        if (n2 - 1 === parsedMonthIdx) return new Date(y, parsedMonthIdx, n1);
        if (n1 - 1 === parsedMonthIdx) return new Date(y, parsedMonthIdx, n2);
      }
      if (n1 > 12) return new Date(y, n2 - 1, n1);
      return new Date(y, n2 - 1, n1);
    }

    // 3. Jika Date hanya berisi angka tanggal (1-31) dan Month berisi bulan
    if (/^\d{1,2}$/.test(str) && parsedMonthIdx !== null) {
      const dayNum = parseInt(str, 10);
      let yearToUse = fallbackYear;
      const yearMatch = String(monthRaw || '').match(/(\d{4})/) || String(createdOnRaw || '').match(/(\d{4})/);
      if (yearMatch) {
        yearToUse = parseInt(yearMatch[1], 10);
      }
      return new Date(yearToUse, parsedMonthIdx, dayNum);
    }

    // 4.Format teks seperti "17 Agustus 2026" atau "1 Jan 2026"
    const mText = str.match(/^(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})/);
    if (mText) {
      const d = parseInt(mText[1], 10);
      const mIdx = parseMonthValue(mText[2]);
      const y = parseInt(mText[3], 10);
      if (mIdx !== null) return new Date(y, mIdx, d);
    }

    // 5. Fallback native Date parser
    if (str && str !== '-') {
      const nativeParsed = new Date(str);
      if (!isNaN(nativeParsed.getTime())) {
        return new Date(nativeParsed.getFullYear(), nativeParsed.getMonth(), nativeParsed.getDate());
      }
    }

    return null;
  };

  const toDateKey = (dateObj) => {
    if (!dateObj) return '';
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const fetchHolidays = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);

    const userCompanyRaw = getPropCaseInsensitive(currentUser, ['company', 'Company Name', 'companyuid', 'company_uid']).trim();
    const userCompanyLower = userCompanyRaw.toLowerCase();

    try {
      let rawData = [];
      for (const tbl of TABLE_HOLIDAYS) {
        const { data: resData, error } = await supabase.from(tbl).select('*').limit(3000);
        if (!error && resData) {
          rawData = resData;
          if (resData.length > 0) break;
        }
      }

      if (rawData.length > 0) {
        const defaultYear = new Date().getFullYear();

        const mapped = rawData
          .map((row, index) => {
            const holidayId = getPropCaseInsensitive(row, ['Public Holiday ID', 'public_holiday_id', 'publicholidayid', 'id'], `PH-${index + 1}`);
            const company = getPropCaseInsensitive(row, ['company', 'Company', 'Company Name', 'company_uid'], '');
            const religions = getPropCaseInsensitive(row, ['Religions', 'religions', 'Religion', 'religion'], 'National');
            const dateRaw = getPropCaseInsensitive(row, ['Date', 'date', 'holiday_date'], '');
            const monthRaw = getPropCaseInsensitive(row, ['Month', 'month'], '');
            const dayRaw = getPropCaseInsensitive(row, ['Day', 'day'], '');
            const remarks = getPropCaseInsensitive(row, ['Remarks', 'remarks', 'Remark', 'description', 'holiday_name'], '-');
            const createdOn = getPropCaseInsensitive(row, ['Created On', 'created_on', 'createdon', 'created_at'], '-');
            const createdBy = getPropCaseInsensitive(row, ['Created By', 'created_by', 'createdby'], '-');
            const lastedEditOn = getPropCaseInsensitive(row, ['Lasted Edit On', 'lasted_edit_on', 'Last Edit On', 'last_edit_on', 'updated_at'], '-');
            const lastEditBy = getPropCaseInsensitive(row, ['Last Edit By', 'last_edit_by', 'lasteditby', 'updated_by'], '-');

            const parsedDate = parseHolidayDate(dateRaw, monthRaw, createdOn, defaultYear);
            const dateKey = parsedDate ? toDateKey(parsedDate) : '';

            return {
              holidayId,
              company,
              companyLower: company.trim().toLowerCase(),
              religions,
              dateRaw,
              monthRaw,
              dayRaw,
              remarks,
              createdOn,
              createdBy,
              lastedEditOn,
              lastEditBy,
              parsedDate,
              dateKey,
              raw: row,
            };
          })
          // Filter ketat company = user login company
          .filter((item) => {
            if (!userCompanyLower) return true;
            return item.companyLower === userCompanyLower;
          })
          .sort((a, b) => {
            if (a.parsedDate && b.parsedDate) return a.parsedDate - b.parsedDate;
            if (a.parsedDate) return -1;
            if (b.parsedDate) return 1;
            return a.remarks.localeCompare(b.remarks);
          });

        setHolidays(mapped);
      } else {
        setHolidays([]);
      }
    } catch (err) {
      console.warn('Gagal mengambil data public_holiday:', err);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchHolidays();
  }, [fetchHolidays]);

  // Daftar agama unik untuk dropdown filter
  const religionOptions = useMemo(() => {
    return [...new Set(holidays.map((h) => h.religions))]
      .filter((r) => r && r !== '-')
      .sort((a, b) => a.localeCompare(b));
  }, [holidays]);

  // Daftar tahun yang tersedia dari data + tahun sekarang
  const availableYears = useMemo(() => {
    const yearsSet = new Set([today.getFullYear() - 1, today.getFullYear(), today.getFullYear() + 1]);
    holidays.forEach((h) => {
      if (h.parsedDate) yearsSet.add(h.parsedDate.getFullYear());
    });
    return [...yearsSet].sort((a, b) => a - b);
  }, [holidays, today]);

  // Filter berdasarkan Agama & Pencarian
  const baseFilteredHolidays = useMemo(() => {
    return holidays.filter((h) => {
      if (religionFilter && h.religions !== religionFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchRemarks = h.remarks.toLowerCase().includes(q);
        const matchRel = h.religions.toLowerCase().includes(q);
        const matchId = h.holidayId.toLowerCase().includes(q);
        const matchDay = h.dayRaw.toLowerCase().includes(q);
        const matchDate = h.dateRaw.toLowerCase().includes(q);
        if (!matchRemarks && !matchRel && !matchId && !matchDay && !matchDate) return false;
      }
      return true;
    });
  }, [holidays, religionFilter, searchQuery]);

  // Map dateKey -> array of holidays untuk render cepat di grid kalender
  const holidaysByDateMap = useMemo(() => {
    const map = {};
    baseFilteredHolidays.forEach((h) => {
      if (!h.dateKey) return;
      if (!map[h.dateKey]) map[h.dateKey] = [];
      map[h.dateKey].push(h);
    });
    return map;
  }, [baseFilteredHolidays]);

  // Statistik ringkas
  const yearHolidaysCount = useMemo(() => {
    return baseFilteredHolidays.filter((h) => h.parsedDate && h.parsedDate.getFullYear() === currentYear).length;
  }, [baseFilteredHolidays, currentYear]);

  const monthHolidaysCount = useMemo(() => {
    return baseFilteredHolidays.filter(
      (h) => h.parsedDate && h.parsedDate.getFullYear() === currentYear && h.parsedDate.getMonth() === currentMonth
    ).length;
  }, [baseFilteredHolidays, currentYear, currentMonth]);

  // Data untuk List di bagian bawah
  const displayedList = useMemo(() => {
    if (selectedDateKey) {
      return baseFilteredHolidays.filter((h) => h.dateKey === selectedDateKey);
    }
    return baseFilteredHolidays.filter((h) => {
      if (!h.parsedDate) return listScope === 'year';
      if (h.parsedDate.getFullYear() !== currentYear) return false;
      if (listScope === 'month' && h.parsedDate.getMonth() !== currentMonth) return false;
      return true;
    });
  }, [baseFilteredHolidays, selectedDateKey, currentYear, currentMonth, listScope]);

  // Navigasi Kalender
  const handlePrevMonth = () => {
    setSelectedDateKey(null);
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    setSelectedDateKey(null);
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    const now = new Date();
    setCurrentMonth(now.getMonth());
    setCurrentYear(now.getFullYear());
    setSelectedDateKey(null);
  };

  // Pembentukan sel-sel Kalender Bulanan
  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();

    const cells = [];

    // Padding tanggal bulan sebelumnya
    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const dateObj = new Date(currentYear, currentMonth - 1, d);
      cells.push({
        day: d,
        isCurrentMonth: false,
        dateObj,
        dateKey: toDateKey(dateObj),
      });
    }

    // Tanggal bulan aktif
    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = new Date(currentYear, currentMonth, d);
      cells.push({
        day: d,
        isCurrentMonth: true,
        dateObj,
        dateKey: toDateKey(dateObj),
      });
    }

    // Padding tanggal bulan berikutnya agar genap kelipatan 7
    const remaining = (7 - (cells.length % 7)) % 7;
    for (let d = 1; d <= remaining; d++) {
      const dateObj = new Date(currentYear, currentMonth + 1, d);
      cells.push({
        day: d,
        isCurrentMonth: false,
        dateObj,
        dateKey: toDateKey(dateObj),
      });
    }

    return cells;
  }, [currentYear, currentMonth]);

  const todayKey = toDateKey(today);
  const userCompanyDisplay = getPropCaseInsensitive(currentUser, ['company', 'Company Name', 'companyuid', 'company_uid'], '');

  const formatDisplayDate = (h) => {
    if (h.parsedDate) {
      const d = String(h.parsedDate.getDate()).padStart(2, '0');
      const m = t.months[h.parsedDate.getMonth()];
      const y = h.parsedDate.getFullYear();
      return `${d} ${m} ${y}`;
    }
    return [h.dateRaw, h.monthRaw].filter(Boolean).join(' ') || '-';
  };

  const formatDisplayDay = (h) => {
    if (h.dayRaw && h.dayRaw !== '-') return h.dayRaw;
    if (h.parsedDate) return t.daysFull[h.parsedDate.getDay()];
    return '-';
  };

  return (
    <div className="space-y-5">
      {/* CARD UTAMA: HEADER, FILTER, DAN KALENDER */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-3.5 sm:p-6 relative">
        {isLoading && (
          <div className="absolute inset-0 bg-white/75 z-20 flex flex-col items-center justify-center rounded-2xl backdrop-blur-xs">
            <svg className="animate-spin h-8 w-8 text-blue-600 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span className="text-xs font-semibold text-blue-600">{t.loadingRec}</span>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-wrap justify-between items-start gap-3 pb-4 border-b border-gray-100 mb-4 sm:mb-5">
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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleGoToday}
              className="px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-xs font-semibold transition cursor-pointer active:scale-95"
            >
              {t.todayBtn}
            </button>
            <button
              type="button"
              onClick={fetchHolidays}
              disabled={isLoading}
              className="px-3.5 py-2 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold transition flex items-center gap-2 shadow-xs cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <svg className={`w-4 h-4 ${isLoading ? 'animate-spin text-blue-600' : 'text-gray-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path>
              </svg>
              <span>{isLoading ? t.btnLoading : t.btnRefresh}</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 sm:gap-3 mb-5">
          <div className="sm:col-span-4">
            <select
              value={religionFilter}
              onChange={(e) => setReligionFilter(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none text-gray-700 shadow-xs cursor-pointer"
            >
              <option value="">{t.allReligions}</option>
              {religionOptions.map((rel) => (
                <option key={rel} value={rel}>{rel}</option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-8">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPh}
              className="w-full px-3.5 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none shadow-xs"
            />
          </div>
        </div>

        {/* Navigasi Bulan & Tahun + Summary */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 bg-slate-50 p-3 rounded-xl border border-slate-200/70">
          <div className="flex items-center justify-between sm:justify-start gap-2">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-2 rounded-lg bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 transition cursor-pointer shadow-2xs"
              title="Previous Month"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" />
              </svg>
            </button>

            <div className="flex items-center gap-2">
              <select
                value={currentMonth}
                onChange={(e) => {
                  setSelectedDateKey(null);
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
                  setCurrentYear(parseInt(e.target.value, 10));
                }}
                className="px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-sm font-bold text-gray-800 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>{yr}</option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              className="p-2 rounded-lg bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 transition cursor-pointer shadow-2xs"
              title="Next Month"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-gray-700">
              {t.totalMonth}: <strong className="text-red-600">{monthHolidaysCount}</strong>
            </span>
            <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-gray-700">
              {t.totalYear} {currentYear}: <strong className="text-blue-600">{yearHolidaysCount}</strong>
            </span>
          </div>
        </div>

        {/* Grid Kalender */}
        <div className="border border-gray-200 rounded-xl overflow-hidden">
          {/* Header Nama Hari */}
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

          {/* Sel Tanggal */}
          <div className="grid grid-cols-7 divide-x divide-y divide-gray-200 bg-white">
            {calendarCells.map((cell) => {
              const dayHolidays = holidaysByDateMap[cell.dateKey] || [];
              const hasHoliday = dayHolidays.length > 0;
              const isToday = cell.dateKey === todayKey;
              const isSelected = cell.dateKey === selectedDateKey;
              const isSunday = cell.dateObj.getDay() === 0;

              return (
                <div
                  key={cell.dateKey}
                  onClick={() => {
                    if (!cell.isCurrentMonth) {
                      setCurrentMonth(cell.dateObj.getMonth());
                      setCurrentYear(cell.dateObj.getFullYear());
                    }
                    setSelectedDateKey((prev) => (prev === cell.dateKey ? null : cell.dateKey));
                  }}
                  className={`min-h-[72px] sm:min-h-[98px] p-1.5 sm:p-2 flex flex-col transition cursor-pointer select-none relative ${
                    !cell.isCurrentMonth ? 'bg-gray-50/70 opacity-55' : 'hover:bg-blue-50/40'
                  } ${hasHoliday && cell.isCurrentMonth ? 'bg-red-50/35' : ''} ${
                    isSelected ? 'ring-2 ring-inset ring-blue-600 bg-blue-50/50' : ''
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center rounded-full text-xs sm:text-sm font-bold ${
                        isToday
                          ? 'bg-blue-600 text-white shadow-xs'
                          : hasHoliday || isSunday
                          ? 'text-red-600'
                          : 'text-gray-700'
                      }`}
                    >
                      {cell.day}
                    </span>

                    {hasHoliday && (
                      <span className="w-2 h-2 rounded-full bg-red-500 sm:hidden" title={dayHolidays.map(h => h.remarks).join(', ')}></span>
                    )}
                  </div>

                  {/* Label Hari Libur di dalam sel kalender */}
                  <div className="space-y-1 overflow-hidden mt-0.5">
                    {dayHolidays.slice(0, 2).map((h, i) => (
                      <div
                        key={`${h.holidayId}-${i}`}
                        title={`${h.remarks} (${h.religions})`}
                        className="text-[10px] sm:text-[11px] leading-tight font-semibold px-1.5 py-0.5 rounded bg-red-100/90 text-red-800 truncate border border-red-200/70"
                      >
                        {h.remarks}
                      </div>
                    ))}
                    {dayHolidays.length > 2 && (
                      <div className="text-[10px] font-bold text-red-600 pl-1">
                        +{dayHolidays.length - 2} lainnya
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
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
              {displayedList.length}
            </span>
            {selectedDateKey && (
              <button
                type="button"
                onClick={() => setSelectedDateKey(null)}
                className="text-xs font-semibold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 px-2.5 py-1 rounded-lg transition cursor-pointer"
              >
                {t.clearDate} ({selectedDateKey})
              </button>
            )}
          </div>

          {!selectedDateKey && (
            <div className="flex bg-slate-100 rounded-xl p-1 w-full sm:w-fit gap-1">
              <button
                type="button"
                onClick={() => setListScope('year')}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                  listScope === 'year'
                    ? 'bg-white text-slate-900 font-bold shadow-xs'
                    : 'text-blue-700 font-semibold hover:bg-slate-200/60'
                }`}
              >
                {t.tabYear} {currentYear} ({yearHolidaysCount})
              </button>
              <button
                type="button"
                onClick={() => setListScope('month')}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                  listScope === 'month'
                    ? 'bg-white text-slate-900 font-bold shadow-xs'
                    : 'text-blue-700 font-semibold hover:bg-slate-200/60'
                }`}
              >
                {t.tabMonth} ({monthHolidaysCount})
              </button>
            </div>
          )}
        </div>

        {/* Daftar Item Libur */}
        {displayedList.length === 0 ? (
          <div className="p-8 text-center text-gray-400 text-sm border border-dashed border-gray-200 rounded-2xl italic">
            {t.noHoliday}
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {displayedList.map((h, idx) => {
              const rowKey = `${h.holidayId}-${idx}`;
              const isExpanded = expandedId === rowKey;
              const dayNum = h.parsedDate ? String(h.parsedDate.getDate()).padStart(2, '0') : h.dateRaw || '?';
              const shortMon = h.parsedDate ? t.shortMonths[h.parsedDate.getMonth()] : (h.monthRaw || '').slice(0, 3);

              return (
                <div
                  key={rowKey}
                  onClick={() => setExpandedId(isExpanded ? null : rowKey)}
                  className="py-3.5 px-2 sm:px-3 hover:bg-slate-50/80 transition rounded-xl cursor-pointer"
                >
                  <div className="flex items-start sm:items-center justify-between gap-3">
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                      {/* Date Box */}
                      <div className="w-12 h-13 sm:w-14 sm:h-14 rounded-xl bg-red-50 border border-red-200 flex flex-col items-center justify-center shrink-0">
                        <span className="text-sm sm:text-base font-extrabold text-red-600 leading-none">
                          {dayNum}
                        </span>
                        <span className="text-[10px] sm:text-[11px] font-bold uppercase text-red-800 mt-0.5">
                          {shortMon}
                        </span>
                      </div>

                      {/* Main Details */}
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
                          <span className="font-medium text-gray-700">{formatDisplayDay(h)}</span>
                          <span>•</span>
                          <span>{formatDisplayDate(h)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Right Side: Religion Badge & Expand Arrow */}
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${getReligionBadgeClass(h.religions)}`}>
                        {h.religions}
                      </span>
                      <svg
                        className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </div>

                  {/* Detail Kolom Tambahan saat diklik */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs text-gray-600 bg-gray-50/70 p-3 rounded-xl">
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-gray-400 block font-semibold">Company</span>
                        <span className="font-medium text-gray-800">{h.company || '-'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-gray-400 block font-semibold">{t.createdBy} / {t.createdOn}</span>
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
            })}
          </div>
        )}
      </div>
    </div>
  );
}
