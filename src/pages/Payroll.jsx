import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';

// ============================================================================
// SUPABASE CONFIGURATION (Linked directly to src/lib/supabase.js)
// ============================================================================
const SUPABASE_URL = 'https://lfexpyqmjfkymvbacweo.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxmZXhweXFtamZreW12YmFjd2VvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA2MzA3OTEsImV4cCI6MjEwNjIwNjc5MX0._e53PLDxsbN0aYM1mqSxLkVGnS0X85D9FYBvb1sQIWY';
const SUPABASE_PROJECT_REF = 'lfexpyqmjfkymvbacweo';

/**
 * Retrieves active user JWT token from localStorage if signed in via supabase-js
 */
const getActiveAuthToken = () => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return SUPABASE_ANON_KEY;
    const storageKey = `sb-${SUPABASE_PROJECT_REF}-auth-token`;
    const raw = window.localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      const token =
        parsed?.access_token ||
        parsed?.currentSession?.access_token ||
        (Array.isArray(parsed) ? parsed[0]?.access_token : null);
      if (token) return token;
    }
  } catch (_) {
    // Fallback to anon key
  }
  return SUPABASE_ANON_KEY;
};

const getRestHeaders = (extra = {}) => {
  const bearer = getActiveAuthToken();
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${bearer}`,
    'Content-Type': 'application/json',
    ...extra
  };
};

/**
 * Fetches all rows from a Supabase table in batches of 1000 so records > 1000 are never truncated
 */
const fetchAllTableRows = async (tableName, filterCol = null, filterVal = null) => {
  const batchSize = 1000;
  let start = 0;
  let allRows = [];

  while (start < 10000) {
    const encodedTable = encodeURIComponent(tableName);
    let url = `${SUPABASE_URL}/rest/v1/${encodedTable}?select=*`;
    if (filterCol && filterVal !== null && filterVal !== undefined) {
      url += `&${encodeURIComponent(filterCol)}=eq.${encodeURIComponent(String(filterVal))}`;
    }

    const res = await fetch(url, {
      method: 'GET',
      headers: getRestHeaders({
        Range: `${start}-${start + batchSize - 1}`,
        Prefer: 'count=exact'
      })
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      const errMsg = errBody?.message || errBody?.error || `HTTP ${res.status}`;
      return { data: null, error: { message: errMsg, status: res.status } };
    }

    const rows = await res.json();
    if (!Array.isArray(rows)) {
      return { data: [], error: null };
    }

    allRows = allRows.concat(rows);
    if (rows.length < batchSize) {
      break;
    }
    start += batchSize;
  }

  return { data: allRows, error: null };
};

/**
 * Inserts a new record into a Supabase table via REST API
 */
const insertTableRow = async (tableName, payload) => {
  const encodedTable = encodeURIComponent(tableName);
  const url = `${SUPABASE_URL}/rest/v1/${encodedTable}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: getRestHeaders({
      Prefer: 'return=representation'
    }),
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    return {
      data: null,
      error: { message: errBody?.message || errBody?.details || `HTTP ${res.status}` }
    };
  }

  const data = await res.json().catch(() => []);
  return { data: Array.isArray(data) ? data : [data], error: null };
};

/**
 * Discovers public table definitions from PostgREST OpenAPI spec to automatically find
 * the detail table linked by "Payrol Master ID" / "payroll_master_id"
 */
const discoverSupabaseSchema = async () => {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/`, {
      method: 'GET',
      headers: getRestHeaders({ Accept: 'application/openapi+json' })
    });
    if (!res.ok) return null;
    const spec = await res.json();
    return spec?.definitions || null;
  } catch (_) {
    return null;
  }
};

// ============================================================================
// CONSTANTS & DATA HELPERS
// ============================================================================
const TABLE_PAYROLL_MASTER_CANDIDATES = [
  'payroll_master',
  'Payroll Master',
  'payroll master',
  'PAYROLL_MASTER'
];

const TABLE_PAYROLL_DETAIL_CANDIDATES = [
  'payroll',
  'payroll_detail',
  'payroll_details',
  'payroll_list',
  'payroll_items',
  'payroll_item',
  'payroll_records',
  'payroll_employee',
  'payroll_employees',
  'payroll_data',
  'payroll_transaction',
  'payroll_transactions',
  'employee_payroll',
  'payrolls',
  'Payroll',
  'Payroll Detail',
  'Payroll List'
];

const MASTER_ID_CANDIDATES = [
  'Payrol Master ID',
  'Payroll Master ID',
  'payrol_master_id',
  'payroll_master_id',
  'payrol master id',
  'payroll master id',
  'payrolmasterid',
  'payrollmasterid',
  'master_id',
  'id'
];

const DETAIL_MASTER_FK_CANDIDATES = [
  'Payrol Master ID',
  'Payroll Master ID',
  'payrol_master_id',
  'payroll_master_id',
  'payrol master id',
  'payroll master id',
  'payrolmasterid',
  'payrollmasterid',
  'master_id'
];

const HIDDEN_SYSTEM_COLS = new Set([
  'raw',
  'password',
  'token',
  'user_uid',
  'company_uid',
  'companyuid'
]);

const DEFAULT_MASTER_PER_PAGE = 100;
const DEFAULT_DETAIL_PER_PAGE = 100;
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100, 'All'];

const normalizeKey = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/[\s_-]/g, '');

const findActualKey = (obj, candidates) => {
  if (!obj || typeof obj !== 'object') return null;
  const keys = Object.keys(obj);
  for (const cand of candidates) {
    const normCand = normalizeKey(cand);
    const match = keys.find((k) => normalizeKey(k) === normCand);
    if (match) return match;
  }
  return null;
};

/**
 * Strictly finds the 'status' column from a list of column names
 */
const findStatusColumnKey = (columns) => {
  if (!Array.isArray(columns) || columns.length === 0) return null;
  const exact = columns.find((c) => c.trim().toLowerCase() === 'status');
  if (exact) return exact;
  return columns.find((c) => normalizeKey(c) === 'status') || null;
};

const extractOrderedColumns = (rows, priorityFirstKey = null) => {
  if (!rows || rows.length === 0) return [];
  const colSet = new Set();

  rows.forEach((r) => {
    Object.keys(r || {}).forEach((k) => {
      if (!HIDDEN_SYSTEM_COLS.has(k.toLowerCase())) {
        colSet.add(k);
      }
    });
  });

  const allCols = Array.from(colSet);
  if (!priorityFirstKey || !allCols.includes(priorityFirstKey)) return allCols;

  return [priorityFirstKey, ...allCols.filter((c) => c !== priorityFirstKey)];
};

const isCurrencyColumn = (colName) => {
  const lower = String(colName || '').toLowerCase();
  if (lower.includes('id') || lower.includes('count') || lower.includes('days') || lower.includes('hari')) {
    return false;
  }
  return (
    lower.includes('salary') ||
    lower.includes('gaji') ||
    lower.includes('amount') ||
    lower.includes('total_payroll') ||
    lower.includes('total payroll') ||
    lower.includes('gross') ||
    lower.includes('net') ||
    lower.includes('thp') ||
    lower.includes('take_home') ||
    lower.includes('take home') ||
    lower.includes('allowance') ||
    lower.includes('tunjangan') ||
    lower.includes('deduction') ||
    lower.includes('potongan') ||
    lower.includes('bonus') ||
    lower.includes('overtime') ||
    lower.includes('lembur') ||
    lower.includes('bpjs') ||
    lower.includes('tax') ||
    lower.includes('pph') ||
    lower.includes('nominal') ||
    lower.includes('upah')
  );
};

const formatDisplayValue = (colName, val, lang = 'en') => {
  if (val === null || val === undefined || String(val).trim() === '') return '-';

  if (typeof val === 'boolean') {
    return val ? (lang === 'id' ? 'Ya' : 'Yes') : (lang === 'id' ? 'Tidak' : 'No');
  }

  if (isCurrencyColumn(colName)) {
    const cleaned =
      typeof val === 'number'
        ? val
        : Number(String(val).replace(/[^0-9.-]+/g, ''));
    if (!Number.isNaN(cleaned) && String(val).trim() !== '') {
      return new Intl.NumberFormat(lang === 'id' ? 'id-ID' : 'en-US', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0
      }).format(cleaned);
    }
  }

  if (typeof val === 'object') {
    try {
      return JSON.stringify(val);
    } catch (_) {
      return String(val);
    }
  }

  return String(val);
};

const formatColumnHeader = (colName) => {
  if (!colName) return '';
  if (colName.includes(' ')) return colName;
  return colName.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
};

const getStatusBadgeClasses = (val) => {
  const s = String(val || '').trim().toLowerCase();
  if (
    s.includes('paid') ||
    s.includes('approved') ||
    s.includes('completed') ||
    s.includes('done') ||
    s.includes('active') ||
    s.includes('lunas') ||
    s.includes('selesai')
  ) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (
    s.includes('pending') ||
    s.includes('draft') ||
    s.includes('process') ||
    s.includes('review') ||
    s.includes('open') ||
    s.includes('menunggu')
  ) {
    return 'bg-amber-50 text-amber-700 border-amber-200';
  }
  if (
    s.includes('cancel') ||
    s.includes('reject') ||
    s.includes('fail') ||
    s.includes('unpaid') ||
    s.includes('void') ||
    s.includes('batal')
  ) {
    return 'bg-rose-50 text-rose-700 border-rose-200';
  }
  return 'bg-slate-100 text-slate-700 border-slate-200';
};

// ============================================================================
// DATE PARSING & NEWEST-DATE SORTING HELPERS
// ============================================================================
const MONTH_NAME_MAP = {
  jan: 0, january: 0, januari: 0,
  feb: 1, february: 1, februari: 1, pebruari: 1,
  mar: 2, march: 2, maret: 2,
  apr: 3, april: 3,
  may: 4, mei: 4,
  jun: 5, june: 5, juni: 5,
  jul: 6, july: 6, juli: 6,
  aug: 7, august: 7, agt: 7, agu: 7, agustus: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9, okt: 9, oktober: 9,
  nov: 10, november: 10, nopember: 10,
  dec: 11, december: 11, des: 11, desember: 11
};

const parseFlexibleTimestamp = (rawVal) => {
  if (rawVal === null || rawVal === undefined) return null;
  if (typeof rawVal === 'number' && !Number.isNaN(rawVal) && rawVal > 1000000000) {
    return rawVal;
  }

  const str = String(rawVal).trim();
  if (!str || str === '-') return null;

  // 0. Full ISO / Postgres timestamptz (preserves milliseconds & timezone offset)
  if (/^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}/.test(str)) {
    const parsedIso = Date.parse(str.replace(' ', 'T'));
    if (!Number.isNaN(parsedIso)) return parsedIso;
  }

  // 1. YYYY-MM-DD or YYYY/MM/DD (with optional time & milliseconds)
  const isoMatch = str.match(
    /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2})(?:\.(\d+))?)?)?/
  );
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10);
    const m = parseInt(isoMatch[2], 10) - 1;
    const d = parseInt(isoMatch[3], 10);
    const hh = isoMatch[4] ? parseInt(isoMatch[4], 10) : 0;
    const mm = isoMatch[5] ? parseInt(isoMatch[5], 10) : 0;
    const ss = isoMatch[6] ? parseInt(isoMatch[6], 10) : 0;
    const ms = isoMatch[7] ? parseInt(isoMatch[7].slice(0, 3).padEnd(3, '0'), 10) : 0;
    return new Date(y, m, d, hh, mm, ss, ms).getTime();
  }

  // 2. YYYY-MM or YYYY/MM
  const ymMatch = str.match(/^(\d{4})[-/](\d{1,2})$/);
  if (ymMatch) {
    return new Date(parseInt(ymMatch[1], 10), parseInt(ymMatch[2], 10) - 1, 1).getTime();
  }

  // 3. DD/MM/YYYY or DD-MM-YYYY (with optional HH:mm:ss & AM/PM)
  const dmyMatch = str.match(
    /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:[T,\s]+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?\s*(AM|PM|am|pm)?)?/
  );
  if (dmyMatch) {
    const p1 = parseInt(dmyMatch[1], 10);
    const p2 = parseInt(dmyMatch[2], 10);
    const y = parseInt(dmyMatch[3], 10);
    const day = p1 > 12 ? p1 : p2 > 12 ? p2 : p1;
    const month = (p1 > 12 ? p2 : p2 > 12 ? p1 : p2) - 1;
    let hh = dmyMatch[4] ? parseInt(dmyMatch[4], 10) : 0;
    const mm = dmyMatch[5] ? parseInt(dmyMatch[5], 10) : 0;
    const ss = dmyMatch[6] ? parseInt(dmyMatch[6], 10) : 0;
    const meridiem = dmyMatch[7] ? dmyMatch[7].toUpperCase() : null;
    if (meridiem === 'PM' && hh < 12) hh += 12;
    if (meridiem === 'AM' && hh === 12) hh = 0;

    if (month >= 0 && month <= 11) {
      return new Date(y, month, day, hh, mm, ss).getTime();
    }
  }

  // 4. Month Name + Year (e.g. "March 2026", "28 Maret 2026", "Maret 2026")
  const cleaned = str.toLowerCase().replace(/[,]/g, ' ').trim();
  const tokens = cleaned.split(/\s+/);
  let foundYear = null;
  let foundMonth = null;
  let foundDay = 1;

  tokens.forEach((tok) => {
    if (/^\d{4}$/.test(tok)) {
      foundYear = parseInt(tok, 10);
    } else if (/^\d{1,2}$/.test(tok)) {
      const n = parseInt(tok, 10);
      if (n >= 1 && n <= 31) foundDay = n;
    } else if (Object.prototype.hasOwnProperty.call(MONTH_NAME_MAP, tok)) {
      foundMonth = MONTH_NAME_MAP[tok];
    }
  });

  if (foundYear !== null && foundMonth !== null) {
    return new Date(foundYear, foundMonth, foundDay).getTime();
  }

  // 5. Fallback native Date.parse
  const nativeParsed = Date.parse(str);
  if (!Number.isNaN(nativeParsed)) {
    return nativeParsed;
  }

  return null;
};

const CREATED_ON_CANDIDATES = [
  'Created On',
  'created on',
  'created_on',
  'createdon',
  'Created_On',
  'CREATED_ON',
  'Created At',
  'created at',
  'created_at',
  'createdat'
];

const PRIORITY_DATE_CANDIDATES = [
  ...CREATED_ON_CANDIDATES,
  'date',
  'Date',
  'payment_date',
  'Payment Date',
  'payroll_date',
  'Payroll Date',
  'pay_date',
  'Pay Date',
  'tanggal',
  'Tanggal',
  'end_date',
  'End Date',
  'start_date',
  'Start Date',
  'period',
  'Period',
  'periode',
  'Periode',
  'updated_on',
  'updated_at'
];

const getRowCreatedOnTimestamp = (row) => {
  if (!row || typeof row !== 'object') return null;

  const exactCreatedKey = findActualKey(row, CREATED_ON_CANDIDATES);
  if (exactCreatedKey) {
    const ts = parseFlexibleTimestamp(row[exactCreatedKey]);
    if (ts !== null) return ts;
  }

  for (const key of Object.keys(row)) {
    if (key.toLowerCase().includes('created')) {
      const ts = parseFlexibleTimestamp(row[key]);
      if (ts !== null) return ts;
    }
  }

  return null;
};

const getRowDateTimestamp = (row) => {
  if (!row || typeof row !== 'object') return null;

  const createdTs = getRowCreatedOnTimestamp(row);
  if (createdTs !== null) return createdTs;

  for (const cand of PRIORITY_DATE_CANDIDATES) {
    const matchedKey = findActualKey(row, [cand]);
    if (matchedKey) {
      const ts = parseFlexibleTimestamp(row[matchedKey]);
      if (ts !== null) return ts;
    }
  }

  for (const key of Object.keys(row)) {
    const lower = key.toLowerCase();
    if (
      lower.includes('created') ||
      lower.includes('date') ||
      lower.includes('tanggal') ||
      lower.includes('tgl') ||
      lower.includes('period')
    ) {
      const ts = parseFlexibleTimestamp(row[key]);
      if (ts !== null) return ts;
    }
  }

  return null;
};

const compareRowsByNewestDate = (a, b, fallbackIdCol = '') => {
  // 1. Primary sort: Created On (newest first)
  const createdA = getRowCreatedOnTimestamp(a);
  const createdB = getRowCreatedOnTimestamp(b);

  if (createdA !== null && createdB !== null && createdA !== createdB) {
    return createdB - createdA;
  }
  if (createdA !== null && createdB === null) return -1;
  if (createdA === null && createdB !== null) return 1;

  // 2. Secondary fallback: other date columns if Created On is identical or missing
  const tsA = getRowDateTimestamp(a);
  const tsB = getRowDateTimestamp(b);

  if (tsA !== null && tsB !== null && tsA !== tsB) {
    return tsB - tsA;
  }
  if (tsA !== null && tsB === null) return -1;
  if (tsA === null && tsB !== null) return 1;

  // 3. Tertiary fallback: ID descending
  if (fallbackIdCol) {
    const idA = String(a?.[fallbackIdCol] ?? '').trim();
    const idB = String(b?.[fallbackIdCol] ?? '').trim();
    if (idA !== idB) {
      return idB.localeCompare(idA, undefined, { numeric: true, sensitivity: 'base' });
    }
  }

  return 0;
};

// ============================================================================
// MAIN PAYROLL COMPONENT
// ============================================================================
export default function Payroll() {
  let outletContext = null;
  try {
    outletContext = useOutletContext();
  } catch (_) {
    outletContext = null;
  }

  const currentLang = outletContext?.currentLang || 'en';

  const t =
    currentLang === 'id'
      ? {
          pageTitle: 'Daftar Payroll',
          pageSubtitle:
            'Pilih baris dari tabel Payroll Master untuk memuat daftar rincian berdasarkan Payrol Master ID (diurutkan berdasarkan Created On terbaru)',
          btnRefresh: 'Muat Ulang',
          btnLoading: 'Memuat...',
          btnAdd: 'Tambah',
          btnSave: 'Simpan',
          btnSaving: 'Menyimpan...',
          btnCancel: 'Batal',
          btnClose: 'Tutup',
          masterTitle: 'Tabel 1: Payroll Master',
          masterSubtitle: 'Sumber database: payroll_master (Klik baris untuk memilih)',
          detailTitle: 'Tabel 2: Rincian Daftar Payroll',
          detailSubtitleSelected: 'Menampilkan data dengan Payrol Master ID =',
          detailSubtitleEmpty:
            'Pilih salah satu baris pada panel Payroll Master untuk melihat daftar rinciannya',
          searchMasterPh: 'Cari di Payroll Master...',
          searchDetailPh: 'Cari karyawan atau rincian payroll...',
          allStatus: 'Semua Status',
          colSelection: 'Pilihan',
          colAction: 'Aksi',
          selectedBadge: 'Terpilih',
          selectBtn: 'Pilih',
          viewDetail: 'Detail',
          noMasterData: 'Tidak ada data ditemukan pada tabel payroll_master.',
          noDetailData: 'Tidak ada rincian payroll untuk Payrol Master ID ini.',
          selectPrompt: 'Silakan klik salah satu baris pada Tabel 1 (Payroll Master) terlebih dahulu.',
          showing: 'Menampilkan',
          of: 'dari',
          records: 'data',
          rowsPerPage: 'Baris:',
          allRows: 'Semua',
          prev: 'Sebelumnya',
          next: 'Selanjutnya',
          sortedNewest: 'Urut Created On Terbaru',
          splitView: 'Tampilan Split',
          stackView: 'Tampilan Atas-Bawah',
          modalDetailTitle: 'Detail Data Payroll',
          modalAddMasterTitle: 'Tambah Data Payroll Master',
          modalAddDetailTitle: 'Tambah Data Rincian Payroll',
          requiredIdMsg: 'Kolom Payrol Master ID wajib diisi.',
          duplicateIdMsg: 'Payrol Master ID tersebut sudah terdaftar.',
          addSuccessMaster: 'Data Payroll Master berhasil ditambahkan.',
          addSuccessDetail: 'Data rincian payroll berhasil ditambahkan.'
        }
      : {
          pageTitle: 'Payroll List',
          pageSubtitle:
            'Select a row from Payroll Master to load linked payroll records by Payrol Master ID (sorted by newest Created On)',
          btnRefresh: 'Refresh',
          btnLoading: 'Loading...',
          btnAdd: 'Add',
          btnSave: 'Save',
          btnSaving: 'Saving...',
          btnCancel: 'Cancel',
          btnClose: 'Close',
          masterTitle: 'Table 1: Payroll Master',
          masterSubtitle: 'Database source: payroll_master (Click a row to select)',
          detailTitle: 'Table 2: Payroll Detail Records',
          detailSubtitleSelected: 'Showing records where Payrol Master ID =',
          detailSubtitleEmpty:
            'Select a row from the Payroll Master panel to view its linked payroll list',
          searchMasterPh: 'Search Payroll Master...',
          searchDetailPh: 'Search employee or payroll details...',
          allStatus: 'All Status',
          colSelection: 'Selection',
          colAction: 'Action',
          selectedBadge: 'Selected',
          selectBtn: 'Select',
          viewDetail: 'View',
          noMasterData: 'No records found in payroll_master.',
          noDetailData: 'No linked payroll records found for this Payrol Master ID.',
          selectPrompt: 'Please click a row in Table 1 (Payroll Master) above to load linked records.',
          showing: 'Showing',
          of: 'of',
          records: 'records',
          rowsPerPage: 'Rows:',
          allRows: 'All',
          prev: 'Previous',
          next: 'Next',
          sortedNewest: 'Sorted by Created On',
          splitView: 'Split View',
          stackView: 'Stacked View',
          modalDetailTitle: 'Payroll Record Details',
          modalAddMasterTitle: 'Add Payroll Master Record',
          modalAddDetailTitle: 'Add Payroll Detail Record',
          requiredIdMsg: 'Payrol Master ID is required.',
          duplicateIdMsg: 'This Payrol Master ID already exists.',
          addSuccessMaster: 'Payroll Master record added successfully.',
          addSuccessDetail: 'Payroll detail record added successfully.'
        };

  // State: Table 1 (payroll_master)
  const [masterTableName, setMasterTableName] = useState('payroll_master');
  const [masterRows, setMasterRows] = useState([]);
  const [masterColumns, setMasterColumns] = useState([]);
  const [masterIdColName, setMasterIdColName] = useState('Payrol Master ID');
  const [isLoadingMaster, setIsLoadingMaster] = useState(false);
  const [masterError, setMasterError] = useState('');
  const [masterSearch, setMasterSearch] = useState('');
  const [masterStatusFilter, setMasterStatusFilter] = useState('All');
  const [masterPage, setMasterPage] = useState(1);
  const [masterPageSize, setMasterPageSize] = useState(DEFAULT_MASTER_PER_PAGE);

  // State: Selected Master Row
  const [selectedMasterRow, setSelectedMasterRow] = useState(null);
  const [selectedMasterIdValue, setSelectedMasterIdValue] = useState('');

  // State: Table 2 (Detail table filtered by Payrol Master ID)
  const [detailTableName, setDetailTableName] = useState('');
  const [detailMasterColKey, setDetailMasterColKey] = useState('Payrol Master ID');
  const [detailSchemaCols, setDetailSchemaCols] = useState([]);
  const [detailRows, setDetailRows] = useState([]);
  const [detailColumns, setDetailColumns] = useState([]);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailSearch, setDetailSearch] = useState('');
  const [detailStatusFilter, setDetailStatusFilter] = useState('All');
  const [detailPage, setDetailPage] = useState(1);
  const [detailPageSize, setDetailPageSize] = useState(DEFAULT_DETAIL_PER_PAGE);

  // State: Modals & Toast notification
  const [inspectRow, setInspectRow] = useState(null);
  const [addModalMode, setAddModalMode] = useState(null); // 'master' | 'detail' | null
  const [formValues, setFormValues] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [layoutMode, setLayoutMode] = useState('split'); // 'split' | 'stack'

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? '' : prev));
    }, 3500);
  }, []);

  // Dynamically extract status column and unique status values from Table 1
  const masterStatusCol = useMemo(() => findStatusColumnKey(masterColumns), [masterColumns]);
  const masterStatusOptions = useMemo(() => {
    if (!masterStatusCol) return [];
    const unique = new Map();
    masterRows.forEach((r) => {
      const raw = String(r?.[masterStatusCol] ?? '').trim();
      if (raw && raw !== '-') {
        const lower = raw.toLowerCase();
        if (!unique.has(lower)) unique.set(lower, raw);
      }
    });
    return Array.from(unique.values());
  }, [masterRows, masterStatusCol]);

  // Dynamically extract status column and unique status values from Table 2
  const detailStatusCol = useMemo(() => findStatusColumnKey(detailColumns), [detailColumns]);
  const detailStatusOptions = useMemo(() => {
    if (!detailStatusCol) return [];
    const unique = new Map();
    detailRows.forEach((r) => {
      const raw = String(r?.[detailStatusCol] ?? '').trim();
      if (raw && raw !== '-') {
        const lower = raw.toLowerCase();
        if (!unique.has(lower)) unique.set(lower, raw);
      }
    });
    return Array.from(unique.values());
  }, [detailRows, detailStatusCol]);

  // ============================================================================
  // FETCH TABLE 1: payroll_master
  // ============================================================================
  const fetchPayrollMaster = useCallback(async () => {
    setIsLoadingMaster(true);
    setMasterError('');

    try {
      const schemaDefs = await discoverSupabaseSchema();

      // Determine exact master table name & detail table name from schema if available
      let resolvedMasterTable = 'payroll_master';
      let schemaMasterCols = [];

      if (schemaDefs) {
        const tableNames = Object.keys(schemaDefs);
        const matchedMaster = tableNames.find(
          (tName) => normalizeKey(tName) === 'payrollmaster'
        );
        if (matchedMaster) {
          resolvedMasterTable = matchedMaster;
          schemaMasterCols = Object.keys(schemaDefs[matchedMaster]?.properties || {});
        }

        // Auto-discover Table 2 (any table other than payroll_master that has a Payrol Master ID / payroll_master_id column)
        const otherTables = tableNames.filter((tName) => tName !== resolvedMasterTable);
        for (const tbl of otherTables) {
          const props = Object.keys(schemaDefs[tbl]?.properties || {});
          const fkMatch = props.find((col) =>
            DETAIL_MASTER_FK_CANDIDATES.some((cand) => normalizeKey(cand) === normalizeKey(col))
          );
          if (fkMatch) {
            setDetailTableName(tbl);
            setDetailMasterColKey(fkMatch);
            setDetailSchemaCols(props.filter((c) => !HIDDEN_SYSTEM_COLS.has(c.toLowerCase())));
            break;
          }
        }
      }

      let loadedRows = null;
      let lastErr = null;
      const candidatesToTry = Array.from(
        new Set([resolvedMasterTable, ...TABLE_PAYROLL_MASTER_CANDIDATES])
      );

      for (const tbl of candidatesToTry) {
        const { data, error } = await fetchAllTableRows(tbl);
        if (!error && Array.isArray(data)) {
          resolvedMasterTable = tbl;
          loadedRows = data;
          break;
        }
        lastErr = error;
      }

      if (!loadedRows) {
        setMasterError(lastErr?.message || 'Failed to load payroll_master.');
        setMasterRows([]);
        return;
      }

      setMasterTableName(resolvedMasterTable);

      // Detect the Payrol Master ID column name
      let detectedIdKey = 'Payrol Master ID';
      if (loadedRows.length > 0) {
        const found = findActualKey(loadedRows[0], MASTER_ID_CANDIDATES);
        if (found) detectedIdKey = found;
      } else if (schemaMasterCols.length > 0) {
        const dummy = schemaMasterCols.reduce((acc, c) => ({ ...acc, [c]: '' }), {});
        const found = findActualKey(dummy, MASTER_ID_CANDIDATES);
        if (found) detectedIdKey = found;
      }
      setMasterIdColName(detectedIdKey);

      // Sort rows by newest date first right away so default auto-selected row is the newest one
      const sortedLoaded = [...loadedRows].sort((a, b) =>
        compareRowsByNewestDate(a, b, detectedIdKey)
      );

      const cols =
        sortedLoaded.length > 0
          ? extractOrderedColumns(sortedLoaded, detectedIdKey)
          : schemaMasterCols.filter((c) => !HIDDEN_SYSTEM_COLS.has(c.toLowerCase()));

      setMasterColumns(cols);
      setMasterRows(sortedLoaded);

      // Preserve current selection if still present, otherwise select the newest row
      if (sortedLoaded.length > 0) {
        setSelectedMasterRow((prevRow) => {
          if (prevRow) {
            const prevId = String(prevRow[detectedIdKey] ?? '').trim();
            const stillExists = sortedLoaded.find(
              (r) => String(r[detectedIdKey] ?? '').trim() === prevId
            );
            if (stillExists) {
              setSelectedMasterIdValue(prevId);
              return stillExists;
            }
          }
          const newestRow = sortedLoaded[0];
          const newestId = String(newestRow[detectedIdKey] ?? '').trim();
          setSelectedMasterIdValue(newestId);
          return newestRow;
        });
      } else {
        setSelectedMasterRow(null);
        setSelectedMasterIdValue('');
      }
    } catch (err) {
      setMasterError(err?.message || 'Unexpected error while loading payroll_master.');
    } finally {
      setIsLoadingMaster(false);
    }
  }, []);

  // ============================================================================
  // FETCH TABLE 2: Records matching Payrol Master ID
  // ============================================================================
  const fetchPayrollDetailsByMasterId = useCallback(
    async (masterIdVal) => {
      const targetId = String(masterIdVal ?? '').trim();
      if (!targetId) {
        setDetailRows([]);
        return;
      }

      setIsLoadingDetail(true);
      setDetailError('');

      try {
        const tryFetchFromTable = async (tbl, knownFkCol = null) => {
          // 1. Try direct server-side equality filter if FK column is known
          if (knownFkCol) {
            const direct = await fetchAllTableRows(tbl, knownFkCol, targetId);
            if (!direct.error && Array.isArray(direct.data)) {
              return { rows: direct.data, fkCol: knownFkCol, table: tbl };
            }
          }

          // 2. Fallback: fetch all rows from candidate table & match Payrol Master ID case-insensitively
          const full = await fetchAllTableRows(tbl);
          if (full.error || !Array.isArray(full.data)) return null;

          if (full.data.length === 0) {
            return { rows: [], fkCol: knownFkCol || 'Payrol Master ID', table: tbl };
          }

          const detectedFk = findActualKey(full.data[0], DETAIL_MASTER_FK_CANDIDATES);
          if (!detectedFk) return null;

          const matched = full.data.filter(
            (r) => String(r[detectedFk] ?? '').trim().toLowerCase() === targetId.toLowerCase()
          );

          return {
            rows: matched,
            allSampleCols: extractOrderedColumns(full.data, detectedFk),
            fkCol: detectedFk,
            table: tbl
          };
        };

        let result = null;

        if (detailTableName) {
          result = await tryFetchFromTable(detailTableName, detailMasterColKey);
        }

        if (!result) {
          for (const candidateTbl of TABLE_PAYROLL_DETAIL_CANDIDATES) {
            if (normalizeKey(candidateTbl) === normalizeKey(masterTableName)) continue;
            const attempt = await tryFetchFromTable(candidateTbl, null);
            if (attempt) {
              result = attempt;
              break;
            }
          }
        }

        if (!result) {
          setDetailRows([]);
          return;
        }

        setDetailTableName(result.table);
        setDetailMasterColKey(result.fkCol);

        const sortedDetails = [...result.rows].sort((a, b) =>
          compareRowsByNewestDate(a, b, result.fkCol)
        );

        const cols =
          sortedDetails.length > 0
            ? extractOrderedColumns(sortedDetails, result.fkCol)
            : result.allSampleCols && result.allSampleCols.length > 0
            ? result.allSampleCols
            : detailSchemaCols;

        if (cols.length > 0) {
          setDetailColumns(cols);
        }
        setDetailRows(sortedDetails);
      } catch (err) {
        setDetailError(err?.message || 'Failed to load linked payroll records.');
      } finally {
        setIsLoadingDetail(false);
      }
    },
    [detailTableName, detailMasterColKey, detailSchemaCols, masterTableName]
  );

  useEffect(() => {
    fetchPayrollMaster();
  }, [fetchPayrollMaster]);

  useEffect(() => {
    if (selectedMasterIdValue) {
      setDetailPage(1);
      setDetailStatusFilter('All');
      fetchPayrollDetailsByMasterId(selectedMasterIdValue);
    } else {
      setDetailRows([]);
    }
  }, [selectedMasterIdValue, fetchPayrollDetailsByMasterId]);

  useEffect(() => {
    setMasterPage(1);
  }, [masterSearch, masterStatusFilter, masterPageSize]);

  useEffect(() => {
    setDetailPage(1);
  }, [detailSearch, detailStatusFilter, detailPageSize]);

  // ============================================================================
  // FILTERING, NEWEST-DATE SORTING & PAGINATION
  // ============================================================================
  const filteredMasterRows = useMemo(() => {
    const q = masterSearch.trim().toLowerCase();
    return masterRows
      .filter((row) => {
        if (masterStatusFilter !== 'All' && masterStatusCol) {
          const rowStatus = String(row?.[masterStatusCol] ?? '').trim();
          if (rowStatus.toLowerCase() !== masterStatusFilter.toLowerCase()) {
            return false;
          }
        }
        if (!q) return true;
        return masterColumns.some((col) =>
          String(row?.[col] ?? '')
            .toLowerCase()
            .includes(q)
        );
      })
      .sort((a, b) => compareRowsByNewestDate(a, b, masterIdColName));
  }, [
    masterRows,
    masterColumns,
    masterSearch,
    masterStatusFilter,
    masterStatusCol,
    masterIdColName
  ]);

  const effectiveMasterLimit =
    masterPageSize === 'All'
      ? Math.max(filteredMasterRows.length, 1)
      : Number(masterPageSize) || DEFAULT_MASTER_PER_PAGE;

  const totalMasterPages = Math.max(
    1,
    Math.ceil(filteredMasterRows.length / effectiveMasterLimit)
  );

  const paginatedMasterRows = useMemo(() => {
    if (masterPageSize === 'All') return filteredMasterRows;
    const start = (masterPage - 1) * effectiveMasterLimit;
    return filteredMasterRows.slice(start, start + effectiveMasterLimit);
  }, [filteredMasterRows, masterPage, masterPageSize, effectiveMasterLimit]);

  const filteredDetailRows = useMemo(() => {
    const q = detailSearch.trim().toLowerCase();
    return detailRows
      .filter((row) => {
        if (detailStatusFilter !== 'All' && detailStatusCol) {
          const rowStatus = String(row?.[detailStatusCol] ?? '').trim();
          if (rowStatus.toLowerCase() !== detailStatusFilter.toLowerCase()) {
            return false;
          }
        }
        if (!q) return true;
        return detailColumns.some((col) =>
          String(row?.[col] ?? '')
            .toLowerCase()
            .includes(q)
        );
      })
      .sort((a, b) => compareRowsByNewestDate(a, b, detailMasterColKey));
  }, [
    detailRows,
    detailColumns,
    detailSearch,
    detailStatusFilter,
    detailStatusCol,
    detailMasterColKey
  ]);

  const effectiveDetailLimit =
    detailPageSize === 'All'
      ? Math.max(filteredDetailRows.length, 1)
      : Number(detailPageSize) || DEFAULT_DETAIL_PER_PAGE;

  const totalDetailPages = Math.max(
    1,
    Math.ceil(filteredDetailRows.length / effectiveDetailLimit)
  );

  const paginatedDetailRows = useMemo(() => {
    if (detailPageSize === 'All') return filteredDetailRows;
    const start = (detailPage - 1) * effectiveDetailLimit;
    return filteredDetailRows.slice(start, start + effectiveDetailLimit);
  }, [filteredDetailRows, detailPage, detailPageSize, effectiveDetailLimit]);

  // ============================================================================
  // HANDLERS: SELECT ROW & ADD RECORD MODAL
  // ============================================================================
  const handleSelectMasterRow = (row) => {
    const idVal = String(row?.[masterIdColName] ?? '').trim();
    setSelectedMasterRow(row);
    setSelectedMasterIdValue(idVal);
  };

  const openAddMasterModal = () => {
    const autoTimestampCols = new Set(['createdat', 'createdon', 'updatedat', 'updatedon']);
    const editableCols = (
      masterColumns.length > 0
        ? masterColumns
        : [masterIdColName, 'Period', 'Payment Date', 'status']
    ).filter((c) => !autoTimestampCols.has(normalizeKey(c)));

    const initial = {};
    editableCols.forEach((col) => {
      if (col === masterStatusCol && masterStatusOptions.length > 0) {
        initial[col] = masterStatusOptions[0];
      } else {
        initial[col] = '';
      }
    });

    setFormValues(initial);
    setFormError('');
    setAddModalMode('master');
  };

  const openAddDetailModal = () => {
    if (!selectedMasterIdValue) return;
    const autoTimestampCols = new Set(['createdat', 'createdon', 'updatedat', 'updatedon']);
    const baseCols =
      detailColumns.length > 0
        ? detailColumns
        : detailSchemaCols.length > 0
        ? detailSchemaCols
        : [detailMasterColKey, 'Employee Name', 'Department', 'Net Salary', 'status'];

    const editableCols = baseCols.filter(
      (c) => c !== 'id' && !autoTimestampCols.has(normalizeKey(c))
    );

    const initial = {};
    editableCols.forEach((col) => {
      if (col === detailMasterColKey) {
        initial[col] = selectedMasterIdValue;
      } else if (col === detailStatusCol && detailStatusOptions.length > 0) {
        initial[col] = detailStatusOptions[0];
      } else {
        initial[col] = '';
      }
    });

    if (!Object.prototype.hasOwnProperty.call(initial, detailMasterColKey)) {
      initial[detailMasterColKey] = selectedMasterIdValue;
    }

    setFormValues(initial);
    setFormError('');
    setAddModalMode('detail');
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (addModalMode === 'master') {
      const newId = String(formValues[masterIdColName] ?? '').trim();
      if (!newId) {
        setFormError(t.requiredIdMsg);
        return;
      }
      const isDuplicate = masterRows.some(
        (r) => String(r?.[masterIdColName] ?? '').trim().toLowerCase() === newId.toLowerCase()
      );
      if (isDuplicate) {
        setFormError(t.duplicateIdMsg);
        return;
      }

      setIsSubmitting(true);
      try {
        const cleanPayload = {};
        Object.entries(formValues).forEach(([k, v]) => {
          cleanPayload[k] = typeof v === 'string' && v.trim() === '' ? null : v;
        });
        cleanPayload[masterIdColName] = newId;

        const { error } = await insertTableRow(masterTableName, cleanPayload);
        if (error) {
          setFormError(error.message);
          return;
        }

        setAddModalMode(null);
        showToast(t.addSuccessMaster);
        await fetchPayrollMaster();
      } finally {
        setIsSubmitting(false);
      }
    } else if (addModalMode === 'detail') {
      const targetTable = detailTableName || 'payroll';
      setIsSubmitting(true);
      try {
        const cleanPayload = {};
        Object.entries(formValues).forEach(([k, v]) => {
          cleanPayload[k] = typeof v === 'string' && v.trim() === '' ? null : v;
        });
        cleanPayload[detailMasterColKey] = selectedMasterIdValue;

        const { error } = await insertTableRow(targetTable, cleanPayload);
        if (error) {
          setFormError(error.message);
          return;
        }

        setAddModalMode(null);
        showToast(t.addSuccessDetail);
        await fetchPayrollDetailsByMasterId(selectedMasterIdValue);
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const handleRefreshAll = () => {
    fetchPayrollMaster();
    if (selectedMasterIdValue) {
      fetchPayrollDetailsByMasterId(selectedMasterIdValue);
    }
  };

  const masterStartIdx =
    filteredMasterRows.length === 0
      ? 0
      : masterPageSize === 'All'
      ? 1
      : (masterPage - 1) * effectiveMasterLimit + 1;
  const masterEndIdx =
    masterPageSize === 'All'
      ? filteredMasterRows.length
      : Math.min(masterPage * effectiveMasterLimit, filteredMasterRows.length);

  const detailStartIdx =
    filteredDetailRows.length === 0
      ? 0
      : detailPageSize === 'All'
      ? 1
      : (detailPage - 1) * effectiveDetailLimit + 1;
  const detailEndIdx =
    detailPageSize === 'All'
      ? filteredDetailRows.length
      : Math.min(detailPage * effectiveDetailLimit, filteredDetailRows.length);

  return (
    <div className="space-y-4">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg text-xs sm:text-sm font-medium flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Page Header (No duplicate Add buttons here; Add buttons live in each table) */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-lg sm:text-xl font-bold text-gray-900">{t.pageTitle}</h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" />
                </svg>
                {t.sortedNewest}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">{t.pageSubtitle}</p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {/* Toggle Split / Stacked Layout */}
            <div className="hidden lg:inline-flex bg-slate-100 p-1 rounded-xl border border-gray-200">
              <button
                type="button"
                onClick={() => setLayoutMode('split')}
                title={t.splitView}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  layoutMode === 'split'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 4H5a2 2 0 00-2 2v12a2 2 0 002 2h4m0-16v16m0-16h10a2 2 0 012 2v12a2 2 0 01-2 2H9" />
                </svg>
                <span>{t.splitView}</span>
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('stack')}
                title={t.stackView}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  layoutMode === 'stack'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
                <span>{t.stackView}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleRefreshAll}
              disabled={isLoadingMaster || isLoadingDetail}
              className="px-4 py-2 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold transition flex items-center gap-2 shadow-xs cursor-pointer disabled:opacity-50"
            >
              <svg
                className={`w-4 h-4 ${
                  isLoadingMaster || isLoadingDetail ? 'animate-spin text-blue-600' : 'text-gray-500'
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              <span>{isLoadingMaster || isLoadingDetail ? t.btnLoading : t.btnRefresh}</span>
            </button>
          </div>
        </div>
      </div>

      {/* SPLIT CONTAINER FOR TABLE 1 & TABLE 2 */}
      <div
        className={
          layoutMode === 'split'
            ? 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-start'
            : 'space-y-6'
        }
      >
        {/* ==================================================================== */}
        {/* TABLE 1: PAYROLL MASTER (LEFT PANEL IN SPLIT VIEW)                   */}
        {/* ==================================================================== */}
        <div
          className={`${
            layoutMode === 'split' ? 'lg:col-span-5' : ''
          } bg-white rounded-2xl shadow-sm border border-gray-200 p-4 sm:p-5 relative flex flex-col min-w-0`}
        >
          <div className="flex flex-col gap-3 pb-3.5 border-b border-gray-100 mb-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0 mt-0.5">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm sm:text-base font-bold text-gray-900">{t.masterTitle}</h3>
                    <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-slate-100 text-slate-700">
                      {filteredMasterRows.length}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5 truncate">{t.masterSubtitle}</p>
                </div>
              </div>

              {/* Table 1 + Add Button */}
              <button
                type="button"
                onClick={openAddMasterModal}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer shrink-0"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
                </svg>
                <span>{t.btnAdd}</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              {/* Dynamic Status Filter from 'status' column */}
              {masterStatusCol && masterStatusOptions.length > 0 && (
                <select
                  value={masterStatusFilter}
                  onChange={(e) => setMasterStatusFilter(e.target.value)}
                  className="px-3 py-1.5 bg-white border border-gray-300 rounded-xl text-xs font-medium text-gray-700 focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer sm:w-36 shrink-0"
                >
                  <option value="All">{t.allStatus}</option>
                  {masterStatusOptions.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              )}

              {/* Search Input */}
              <div className="relative flex-1 min-w-0">
                <input
                  type="text"
                  value={masterSearch}
                  onChange={(e) => setMasterSearch(e.target.value)}
                  placeholder={t.searchMasterPh}
                  className="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                />
                <svg
                  className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </div>
            </div>
          </div>

          {masterError && (
            <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {masterError}
            </div>
          )}

          <div className="overflow-auto max-h-[62vh] border border-gray-200 rounded-xl">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-50 shadow-2xs">
                <tr className="border-b border-gray-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-2.5 px-3 whitespace-nowrap bg-slate-50">{t.colSelection}</th>
                  {masterColumns.map((col) => (
                    <th key={col} className="py-2.5 px-3 whitespace-nowrap bg-slate-50">
                      {formatColumnHeader(col)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {isLoadingMaster ? (
                  <tr>
                    <td
                      colSpan={Math.max(masterColumns.length + 1, 2)}
                      className="py-10 text-center text-gray-500 font-medium"
                    >
                      {t.btnLoading}
                    </td>
                  </tr>
                ) : paginatedMasterRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={Math.max(masterColumns.length + 1, 2)}
                      className="py-10 text-center text-gray-400 italic"
                    >
                      {t.noMasterData}
                    </td>
                  </tr>
                ) : (
                  paginatedMasterRows.map((row, idx) => {
                    const rowIdVal = String(row?.[masterIdColName] ?? '').trim();
                    const isSelected =
                      selectedMasterIdValue !== '' &&
                      rowIdVal.toLowerCase() === selectedMasterIdValue.toLowerCase();

                    return (
                      <tr
                        key={`${rowIdVal}-${idx}`}
                        onClick={() => handleSelectMasterRow(row)}
                        className={`transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-blue-50/80 hover:bg-blue-50'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectMasterRow(row);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                              isSelected
                                ? 'bg-blue-600 text-white shadow-xs'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {isSelected ? `✓ ${t.selectedBadge}` : t.selectBtn}
                          </button>
                        </td>

                        {masterColumns.map((col) => {
                          const rawVal = row?.[col];
                          const isMasterId = col === masterIdColName;
                          const isStatus = masterStatusCol && col === masterStatusCol;

                          return (
                            <td key={col} className="py-2.5 px-3 whitespace-nowrap text-gray-700">
                              {isMasterId ? (
                                <span className="font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                                  {formatDisplayValue(col, rawVal, currentLang)}
                                </span>
                              ) : isStatus ? (
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getStatusBadgeClasses(
                                    rawVal
                                  )}`}
                                >
                                  {formatDisplayValue(col, rawVal, currentLang)}
                                </span>
                              ) : (
                                <span
                                  className={
                                    isCurrencyColumn(col) ? 'font-semibold text-gray-900 font-mono' : ''
                                  }
                                >
                                  {formatDisplayValue(col, rawVal, currentLang)}
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Table 1 Pagination & Rows Per Page */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-1">
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-gray-500">
              <span>
                {t.showing} <strong className="text-gray-800">{masterStartIdx}</strong> -{' '}
                <strong className="text-gray-800">{masterEndIdx}</strong> {t.of}{' '}
                <strong className="text-gray-800">{filteredMasterRows.length}</strong>
              </span>
              <div className="flex items-center gap-1">
                <span>{t.rowsPerPage}</span>
                <select
                  value={masterPageSize}
                  onChange={(e) =>
                    setMasterPageSize(e.target.value === 'All' ? 'All' : Number(e.target.value))
                  }
                  className="px-2 py-1 border border-gray-300 rounded-lg text-xs bg-white text-gray-700 cursor-pointer"
                >
                  {PAGE_SIZE_OPTIONS.map((opt) => (
                    <option key={String(opt)} value={opt}>
                      {opt === 'All' ? t.allRows : opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {masterPageSize !== 'All' && totalMasterPages > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setMasterPage((p) => Math.max(1, p - 1))}
                  disabled={masterPage === 1}
                  className="px-2.5 py-1 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
                >
                  {t.prev}
                </button>
                <span className="px-2 text-xs font-bold text-gray-700">
                  {masterPage}/{totalMasterPages}
                </span>
                <button
                  type="button"
                  onClick={() => setMasterPage((p) => Math.min(totalMasterPages, p + 1))}
                  disabled={masterPage === totalMasterPages}
                  className="px-2.5 py-1 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
                >
                  {t.next}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ==================================================================== */}
        {/* TABLE 2: LINKED PAYROLL LIST BY PAYROL MASTER ID (RIGHT PANEL)       */}
        {/* ==================================================================== */}
        <div
          className={`${
            layoutMode === 'split' ? 'lg:col-span-7' : ''
          } bg-white rounded-2xl shadow-sm border border-gray-200 p-4 sm:p-5 flex flex-col min-w-0`}
        >
          <div className="flex flex-col gap-3 pb-3.5 border-b border-gray-100 mb-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0 mt-0.5">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm sm:text-base font-bold text-gray-900">{t.detailTitle}</h3>
                    {selectedMasterIdValue && (
                      <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full">
                        {selectedMasterIdValue}
                      </span>
                    )}
                    <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-slate-100 text-slate-700">
                      {filteredDetailRows.length}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5 truncate">
                    {selectedMasterIdValue
                      ? `${t.detailSubtitleSelected} ${selectedMasterIdValue}${
                          detailTableName ? ` (${detailTableName})` : ''
                        }`
                      : t.detailSubtitleEmpty}
                  </p>
                </div>
              </div>

              {/* Table 2 + Add Button */}
              {selectedMasterIdValue && (
                <button
                  type="button"
                  onClick={openAddDetailModal}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer shrink-0"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
                  </svg>
                  <span>{t.btnAdd}</span>
                </button>
              )}
            </div>

            {selectedMasterIdValue && (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                {/* Dynamic Status Filter from Table 2 'status' column */}
                {detailStatusCol && detailStatusOptions.length > 0 && (
                  <select
                    value={detailStatusFilter}
                    onChange={(e) => setDetailStatusFilter(e.target.value)}
                    className="px-3 py-1.5 bg-white border border-gray-300 rounded-xl text-xs font-medium text-gray-700 focus:ring-2 focus:ring-indigo-500 outline-none cursor-pointer sm:w-36 shrink-0"
                  >
                    <option value="All">{t.allStatus}</option>
                    {detailStatusOptions.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                )}

                {/* Search Input */}
                <div className="relative flex-1 min-w-0">
                  <input
                    type="text"
                    value={detailSearch}
                    onChange={(e) => setDetailSearch(e.target.value)}
                    placeholder={t.searchDetailPh}
                    className="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                  <svg
                    className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </div>
              </div>
            )}
          </div>

          {detailError && (
            <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {detailError}
            </div>
          )}

          {!selectedMasterIdValue ? (
            <div className="p-10 text-center text-gray-400 text-sm border border-dashed border-gray-200 rounded-xl">
              {t.selectPrompt}
            </div>
          ) : (
            <>
              <div className="overflow-auto max-h-[62vh] border border-gray-200 rounded-xl">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-slate-50 shadow-2xs">
                    <tr className="border-b border-gray-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                      {detailColumns.map((col) => (
                        <th key={col} className="py-2.5 px-3 whitespace-nowrap bg-slate-50">
                          {formatColumnHeader(col)}
                        </th>
                      ))}
                      <th className="py-2.5 px-3 whitespace-nowrap text-right bg-slate-50">
                        {t.colAction}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs">
                    {isLoadingDetail ? (
                      <tr>
                        <td
                          colSpan={Math.max(detailColumns.length + 1, 2)}
                          className="py-10 text-center text-gray-500 font-medium"
                        >
                          {t.btnLoading}
                        </td>
                      </tr>
                    ) : paginatedDetailRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={Math.max(detailColumns.length + 1, 2)}
                          className="py-10 text-center text-gray-400 italic"
                        >
                          {t.noDetailData}
                        </td>
                      </tr>
                    ) : (
                      paginatedDetailRows.map((row, idx) => (
                        <tr
                          key={idx}
                          onClick={() => setInspectRow(row)}
                          className="hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          {detailColumns.map((col) => {
                            const rawVal = row?.[col];
                            const isFkCol = col === detailMasterColKey;
                            const isStatus = detailStatusCol && col === detailStatusCol;

                            return (
                              <td key={col} className="py-2.5 px-3 whitespace-nowrap text-gray-700">
                                {isFkCol ? (
                                  <span className="font-mono font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-md">
                                    {formatDisplayValue(col, rawVal, currentLang)}
                                  </span>
                                ) : isStatus ? (
                                  <span
                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getStatusBadgeClasses(
                                      rawVal
                                    )}`}
                                  >
                                    {formatDisplayValue(col, rawVal, currentLang)}
                                  </span>
                                ) : (
                                  <span
                                    className={
                                      isCurrencyColumn(col)
                                        ? 'font-semibold text-gray-900 font-mono'
                                        : ''
                                    }
                                  >
                                    {formatDisplayValue(col, rawVal, currentLang)}
                                  </span>
                                )}
                              </td>
                            );
                          })}
                          <td className="py-2.5 px-3 whitespace-nowrap text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setInspectRow(row);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] transition cursor-pointer"
                            >
                              {t.viewDetail}
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Table 2 Pagination & Rows Per Page */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-1">
                <div className="flex flex-wrap items-center gap-2.5 text-xs text-gray-500">
                  <span>
                    {t.showing} <strong className="text-gray-800">{detailStartIdx}</strong> -{' '}
                    <strong className="text-gray-800">{detailEndIdx}</strong> {t.of}{' '}
                    <strong className="text-gray-800">{filteredDetailRows.length}</strong>
                  </span>
                  <div className="flex items-center gap-1">
                    <span>{t.rowsPerPage}</span>
                    <select
                      value={detailPageSize}
                      onChange={(e) =>
                        setDetailPageSize(e.target.value === 'All' ? 'All' : Number(e.target.value))
                      }
                      className="px-2 py-1 border border-gray-300 rounded-lg text-xs bg-white text-gray-700 cursor-pointer"
                    >
                      {PAGE_SIZE_OPTIONS.map((opt) => (
                        <option key={String(opt)} value={opt}>
                          {opt === 'All' ? t.allRows : opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {detailPageSize !== 'All' && totalDetailPages > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setDetailPage((p) => Math.max(1, p - 1))}
                      disabled={detailPage === 1}
                      className="px-2.5 py-1 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
                    >
                      {t.prev}
                    </button>
                    <span className="px-2 text-xs font-bold text-gray-700">
                      {detailPage}/{totalDetailPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDetailPage((p) => Math.min(totalDetailPages, p + 1))}
                      disabled={detailPage === totalDetailPages}
                      className="px-2.5 py-1 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
                    >
                      {t.next}
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* MODAL: ADD MASTER / ADD DETAIL RECORD                                */}
      {/* ==================================================================== */}
      {addModalMode && (
        <div
          onClick={() => !isSubmitting && setAddModalMode(null)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h4 className="text-base font-bold text-gray-900">
                {addModalMode === 'master' ? t.modalAddMasterTitle : t.modalAddDetailTitle}
              </h4>
              <button
                type="button"
                onClick={() => !isSubmitting && setAddModalMode(null)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="p-5 overflow-y-auto space-y-3.5">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {formError}
                </div>
              )}

              {Object.keys(formValues).map((col) => {
                const isLockedFk = addModalMode === 'detail' && col === detailMasterColKey;
                const activeStatusCol =
                  addModalMode === 'master' ? masterStatusCol : detailStatusCol;
                const activeStatusOpts =
                  addModalMode === 'master' ? masterStatusOptions : detailStatusOptions;
                const isStatusSelect = col === activeStatusCol && activeStatusOpts.length > 0;
                const lowerCol = col.toLowerCase();
                const isDateInput = lowerCol.includes('date') || lowerCol.includes('tanggal');

                return (
                  <div key={col}>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      {formatColumnHeader(col)}
                    </label>
                    {isStatusSelect ? (
                      <select
                        value={formValues[col] ?? ''}
                        onChange={(e) =>
                          setFormValues((prev) => ({ ...prev, [col]: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                      >
                        {activeStatusOpts.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={isDateInput ? 'date' : 'text'}
                        value={formValues[col] ?? ''}
                        readOnly={isLockedFk}
                        onChange={(e) =>
                          setFormValues((prev) => ({ ...prev, [col]: e.target.value }))
                        }
                        className={`w-full px-3 py-2 border border-gray-300 rounded-xl text-xs outline-none ${
                          isLockedFk
                            ? 'bg-slate-100 text-slate-600 font-mono cursor-not-allowed'
                            : 'focus:ring-2 focus:ring-blue-500'
                        }`}
                      />
                    )}
                  </div>
                );
              })}

              <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setAddModalMode(null)}
                  className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  {t.btnCancel}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? t.btnSaving : t.btnSave}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: VIEW DETAIL RECORD                                            */}
      {/* ==================================================================== */}
      {inspectRow && (
        <div
          onClick={() => setInspectRow(null)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h4 className="text-base font-bold text-gray-900">{t.modalDetailTitle}</h4>
              <button
                type="button"
                onClick={() => setInspectRow(null)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-5 overflow-y-auto divide-y divide-gray-100">
              {Object.entries(inspectRow)
                .filter(([k]) => !HIDDEN_SYSTEM_COLS.has(k.toLowerCase()))
                .map(([k, v]) => (
                  <div key={k} className="py-2.5 flex items-start justify-between gap-4 text-xs">
                    <span className="font-semibold text-gray-500">{formatColumnHeader(k)}</span>
                    <span className="font-medium text-gray-900 text-right break-all">
                      {formatDisplayValue(k, v, currentLang)}
                    </span>
                  </div>
                ))}
            </div>
            <div className="px-5 py-3.5 border-t border-gray-100 flex justify-end">
              <button
                type="button"
                onClick={() => setInspectRow(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                {t.btnClose}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}