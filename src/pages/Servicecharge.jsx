import React, { useState, useEffect, useCallback, useMemo } from 'react';

// Konfigurasi koneksi REST Supabase sesuai proyek Anda
const DEFAULT_SUPABASE_URL = 'https://lfexpyqmjfkymvbacweo.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxmZXhweXFtamZreW12YmFjd2VvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA2MzA3OTEsImV4cCI6MjEwNjIwNjc5MX0._e53PLDxsbN0aYM1mqSxLkVGnS0X85D9FYBvb1sQIWY';

const MASTER_TABLE = 'sc_master';
const DETAIL_TABLE = 'sc_payment';
const PRORATE_TABLE = 'sc_prorate';
const EMPLOYEE_TABLE = 'employee_directory';
const PAYROLL_TABLE = 'payroll';

const MASTER_ID_KEYS = [
  'Service Charge ID',
  'service_charge_id',
  'SC Master ID',
  'sc_master_id',
  'Service Charge Master ID',
  'service_charge_master_id',
  'Payrol Master ID',
  'Service Charge Master ID',
  'payrol_master_id',
  'payroll_master_id',
  'payrolmasterid',
  'payrollmasterid',
  'master_id',
  'id',
];

// Kolom penghubung di sc_payment. 'id' dikecualikan karena itu primary key milik sc_payment sendiri
const DETAIL_MASTER_ID_KEYS = MASTER_ID_KEYS.filter((k) => k !== 'id');

const normalizeColumnName = (name) => String(name || '').toLowerCase().replace(/[\s_-]/g, '');

// Mencari nama kolom aktual pada sebuah baris berdasarkan daftar kandidat nama
function findColumnName(row, keys) {
  const rowKeys = Object.keys(row || {});
  for (const key of keys) {
    const matched = rowKeys.find((k) => normalizeColumnName(k) === normalizeColumnName(key));
    if (matched) return matched;
  }
  return '';
}

const STATUS_KEYS = ['status', 'Status', 'STATUS', 'Employee Status', 'employee_status'];
const COMPANY_KEYS = [
  'Company',
  'company',
  'COMPANY',
  'CompanyUID',
  'companyuid',
  'company_uid',
  'company_id',
  'Company Name',
  'company_name',
];

// Mengambil data company milik user yang sedang login dari props atau localStorage (hris_session_data)
function getSessionUser(propUser) {
  if (propUser && typeof propUser === 'object') return propUser;
  try {
    const parsed = JSON.parse(window.localStorage.getItem('hris_session_data') || 'null');
    return parsed?.user || parsed?.profile || parsed;
  } catch {
    return null;
  }
}

function getLoggedInUserCompany(propUser) {
  return String(getFieldValue(getSessionUser(propUser), COMPANY_KEYS, '')).trim();
}

// Nama profil user untuk LastEditBy dan CreatedBy
function getLoggedInUserName(propUser) {
  const nameKeys = ['User Profile Name', 'Profile Name', 'Name', 'full_name', 'Employee Name', 'display_name', 'username', 'Email'];
  return String(getFieldValue(getSessionUser(propUser), nameKeys, '')).trim();
}

function parseDateValue(val) {
  if (!val) return null;
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? null : val;
  }
  const str = String(val).trim();
  if (!str) return null;
  const direct = new Date(str);
  if (!Number.isNaN(direct.getTime())) return direct;
  const isoTry = new Date(str.replace(' ', 'T'));
  if (!Number.isNaN(isoTry.getTime())) return isoTry;
  const dmyMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmyMatch) {
    const dt = new Date(
      parseInt(dmyMatch[3], 10),
      parseInt(dmyMatch[2], 10) - 1,
      parseInt(dmyMatch[1], 10)
    );
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  return null;
}

  const formatCellValue = (key, value) => {
    if (value === null || value === undefined || value === '') return '-';
    if (typeof value === 'object') {
      if (React.isValidElement(value)) {
        return '-';
      }
      if (
        Object.prototype.hasOwnProperty.call(value, '$$typeof') ||
        Object.prototype.hasOwnProperty.call(value, 'type') ||
        Object.prototype.hasOwnProperty.call(value, 'props')
      ) {
        return '-';
      }
      try {
        return JSON.stringify(value);
      } catch {
        return '-';
      }
    }
    const lowerKey = String(key || '').toLowerCase();
    const num = Number(value);
    const isCurrencyKey =
      !lowerKey.startsWith('day') &&
      !lowerKey.startsWith('eligible') &&
      (lowerKey.includes('salary') ||
      lowerKey.includes('allowance') ||
      lowerKey.includes('charge') ||
      lowerKey.includes('jht') ||
      lowerKey.includes('jp') ||
      lowerKey.includes('bpjs') ||
      lowerKey.includes('jkm') ||
      lowerKey.includes('jkk') ||
      lowerKey.includes('thr') ||
      lowerKey.includes('gross') ||
      lowerKey.includes('bruto') ||
      lowerKey.includes('take home') ||
      lowerKey.includes('amount') ||
      lowerKey.includes('revenue') ||
      lowerKey.includes('total payroll'));

    if (isCurrencyKey && !Number.isNaN(num) && String(value).trim() !== '') {
      return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(num);
    }
    return String(value);
  };

// Mendeteksi objek berbentuk React element mentah (misalnya hasil serialisasi JSON/data kotor)
function isRawReactElementLike(val) {
  if (!val || typeof val !== 'object') return false;
  if (React.isValidElement(val)) return false;
  return (
    Object.prototype.hasOwnProperty.call(val, '$$typeof') ||
    Object.prototype.hasOwnProperty.call(val, 'type') ||
    Object.prototype.hasOwnProperty.call(val, 'props') ||
    Object.prototype.hasOwnProperty.call(val, '_owner') ||
    Object.prototype.hasOwnProperty.call(val, '_store')
  );
}

// Membersihkan nilai/baris dari objek React element mentah agar aman dirender di React
function sanitizeValueForRender(val, depth = 0) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return val;
  }
  if (React.isValidElement(val)) {
    return '';
  }
  if (Array.isArray(val)) {
    if (depth > 4) return [];
    return val
      .map((item) => sanitizeValueForRender(item, depth + 1))
      .filter((item) => item !== null && item !== undefined);
  }
  if (typeof val === 'object') {
    if (isRawReactElementLike(val)) {
      return '';
    }
    if (depth > 4) return '';
    const cleaned = {};
    for (const [k, v] of Object.entries(val)) {
      if (k === '$$typeof' || k === '_owner' || k === '_store' || k === '_self' || k === '_source') {
        continue;
      }
      if (isRawReactElementLike(v) || React.isValidElement(v)) {
        continue;
      }
      cleaned[k] = sanitizeValueForRender(v, depth + 1);
    }
    return cleaned;
  }
  return String(val);
}

function sanitizeRowsArray(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => {
    const cleaned = sanitizeValueForRender(row, 0);
    return cleaned && typeof cleaned === 'object' && !Array.isArray(cleaned) ? cleaned : {};
  });
}

// Helper aman untuk merender nilai di modal detail agar tidak pernah melempar React element object
function renderSafeModalValue(key, val) {
  if (val === null || val === undefined || val === '') {
    return '-';
  }
  if (React.isValidElement(val) || isRawReactElementLike(val)) {
    return '-';
  }
  if (typeof val === 'object') {
    const cleaned = sanitizeValueForRender(val, 0);
    if (!cleaned || (typeof cleaned === 'object' && Object.keys(cleaned).length === 0)) {
      return '-';
    }
    try {
      const serialized = JSON.stringify(cleaned);
      return serialized && serialized !== '{}' ? serialized : '-';
    } catch {
      return '-';
    }
  }
  if (STATUS_KEYS.some((sk) => sk.toLowerCase() === String(key || '').toLowerCase())) {
    return <StatusBadge statusValue={toSafePrimitiveText(val, '-')} />;
  }
  return toSafePrimitiveText(formatCellValue(key, val), '-');
}

// Mengambil bearer token sesi login Supabase dari localStorage jika tersedia, atau fallback ke anon key
function resolveAuthBearerToken() {
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
        const raw = window.localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.access_token) return parsed.access_token;
          if (parsed?.currentSession?.access_token) return parsed.currentSession.access_token;
        }
      }
    }
  } catch {
    // Abaikan jika localStorage tidak dapat diakses
  }
  return DEFAULT_SUPABASE_ANON_KEY;
}

// Membuat client REST ringan yang kompatibel dengan query chain Supabase (.from().select().eq().insert().delete())
function createRestSupabaseClient(baseUrl) {
  const cleanBase = String(baseUrl || DEFAULT_SUPABASE_URL).replace(/\/+$/, '');

  const makeBuilder = (tableName) => {
    const state = {
      mode: 'select',
      selectCols: '*',
      filters: [],
      limitCount: null,
      rangeFrom: null,
      rangeTo: null,
      payload: null,
      shouldSelectAfterWrite: false,
    };

    const execute = async () => {
      try {
        const bearer = resolveAuthBearerToken();
        const headers = {
          apikey: DEFAULT_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${bearer}`,
          'Content-Type': 'application/json',
        };

        if (state.mode === 'select') {
          const params = new URLSearchParams();
          params.set('select', state.selectCols || '*');
          state.filters.forEach((f) => {
            params.set(f.column, `${f.op}.${f.value}`);
          });
          if (typeof state.limitCount === 'number') {
            params.set('limit', String(state.limitCount));
          }
          if (state.rangeFrom !== null && state.rangeTo !== null) {
            headers.Range = `${state.rangeFrom}-${state.rangeTo}`;
          }

          const url = `${cleanBase}/rest/v1/${encodeURIComponent(tableName)}?${params.toString()}`;
          const res = await fetch(url, { method: 'GET', headers });
          const text = await res.text();
          let json = null;
          try {
            json = text ? JSON.parse(text) : null;
          } catch {
            json = null;
          }
          if (!res.ok) {
            return {
              data: null,
              error: {
                message: json?.message || json?.error || `HTTP ${res.status} (${res.statusText})`,
                status: res.status,
              },
            };
          }
          return { data: Array.isArray(json) ? json : [], error: null };
        }

        if (state.mode === 'insert') {
          if (state.shouldSelectAfterWrite) {
            headers.Prefer = 'return=representation';
          }
          const url = `${cleanBase}/rest/v1/${encodeURIComponent(tableName)}`;
          const res = await fetch(url, {
            method: 'POST',
            headers,
            body: JSON.stringify(state.payload),
          });
          const text = await res.text();
          let json = null;
          try {
            json = text ? JSON.parse(text) : null;
          } catch {
            json = null;
          }
          if (!res.ok) {
            return {
              data: null,
              error: {
                message: json?.message || json?.details || `HTTP ${res.status} (${res.statusText})`,
                status: res.status,
              },
            };
          }
          return { data: Array.isArray(json) ? json : json ? [json] : [], error: null };
        }

        if (state.mode === 'update') {
          const params = new URLSearchParams();
          state.filters.forEach((f) => {
            params.set(f.column, `${f.op}.${f.value}`);
          });
          headers.Prefer = 'return=representation';
          const url = `${cleanBase}/rest/v1/${encodeURIComponent(tableName)}?${params.toString()}`;
          const res = await fetch(url, { method: 'PATCH', headers, body: JSON.stringify(state.payload) });
          const text = await res.text();
          let json = null;
          try {
            json = text ? JSON.parse(text) : null;
          } catch {
            json = null;
          }
          if (!res.ok) {
            return {
              data: null,
              error: { message: json?.message || `HTTP ${res.status} (${res.statusText})`, status: res.status },
            };
          }
          return { data: Array.isArray(json) ? json : [], error: null };
        }

        if (state.mode === 'delete') {
          const params = new URLSearchParams();
          state.filters.forEach((f) => {
            params.set(f.column, `${f.op}.${f.value}`);
          });
          const queryStr = params.toString();
          const url = `${cleanBase}/rest/v1/${encodeURIComponent(tableName)}${queryStr ? `?${queryStr}` : ''}`;
          const res = await fetch(url, {
            method: 'DELETE',
            headers,
          });
          if (!res.ok) {
            const text = await res.text();
            let json = null;
            try {
              json = text ? JSON.parse(text) : null;
            } catch {
              json = null;
            }
            return {
              data: null,
              error: {
                message: json?.message || `HTTP ${res.status} (${res.statusText})`,
                status: res.status,
              },
            };
          }
          return { data: [], error: null };
        }

        return { data: null, error: { message: 'Unsupported query mode' } };
      } catch (err) {
        return { data: null, error: { message: err?.message || 'Network request failed' } };
      }
    };

    const builder = {
      select(cols = '*') {
        if (state.mode === 'select') {
          state.selectCols = cols;
          return builder;
        }
        state.shouldSelectAfterWrite = true;
        return execute();
      },
      range(from, to) {
        state.rangeFrom = from;
        state.rangeTo = to;
        return execute();
      },
      limit(count) {
        state.limitCount = count;
        return execute();
      },
      eq(column, value) {
        state.filters.push({ column, op: 'eq', value });
        if (state.mode === 'delete' || state.mode === 'update') {
          return execute();
        }
        return builder;
      },
      insert(rows) {
        state.mode = 'insert';
        state.payload = rows;
        return builder;
      },
      update(values) {
        state.mode = 'update';
        state.payload = values;
        return builder;
      },
      delete() {
        state.mode = 'delete';
        return builder;
      },
      then(resolve, reject) {
        return execute().then(resolve, reject);
      },
    };

    return builder;
  };

  return {
    from(tableName) {
      return makeBuilder(tableName);
    },
  };
}

const supabase = createRestSupabaseClient(DEFAULT_SUPABASE_URL);

// Daftar kolom dari skema API Supabase, dipakai saat tabel masih kosong. Hasil null jika skema tidak boleh dibaca.
let schemaPromise = null;
function fetchTableColumns(tableName) {
  if (!schemaPromise) {
    schemaPromise = fetch(`${DEFAULT_SUPABASE_URL}/rest/v1/`, {
      headers: {
        apikey: DEFAULT_SUPABASE_ANON_KEY,
        Authorization: `Bearer ${resolveAuthBearerToken()}`,
        Accept: 'application/openapi+json',
      },
    })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
  }
  return schemaPromise.then((schema) => {
    const columns = Object.keys(schema?.definitions?.[tableName]?.properties || {});
    return columns.length > 0 ? columns : null;
  });
}

// Membuat ID unik untuk SC Master ID maupun SC Payment ID
function generateUniqueId(prefix = 'SC') {
  const randomPart = Math.random().toString(36).substring(2, 8).toUpperCase();
  const timePart = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${timePart}${randomPart}`;
}

// Mengambil nilai field dengan pencocokan eksak maupun normalisasi spasi/underscore/case
function getFieldValue(row, keys = [], fallback = '') {
  if (!row || typeof row !== 'object') return fallback;
  const rowKeys = Object.keys(row);
  for (const key of keys) {
    if (
      Object.prototype.hasOwnProperty.call(row, key) &&
      row[key] !== null &&
      row[key] !== undefined &&
      row[key] !== ''
    ) {
      const candidateVal = row[key];
      if (React.isValidElement(candidateVal) || isRawReactElementLike(candidateVal)) {
        continue;
      }
      return candidateVal;
    }
    const normalizedTarget = key.toLowerCase().replace(/[\s_-]/g, '');
    const matched = rowKeys.find((k) => k.toLowerCase().replace(/[\s_-]/g, '') === normalizedTarget);
    if (matched && row[matched] !== null && row[matched] !== undefined && row[matched] !== '') {
      const candidateVal = row[matched];
      if (React.isValidElement(candidateVal) || isRawReactElementLike(candidateVal)) {
        continue;
      }
      return candidateVal;
    }
  }
  return fallback;
}

// Convert any value into a safe primitive string or empty string so React elements/objects never leak as children
function toSafePrimitiveText(val, fallback = '-') {
  if (val === null || val === undefined || val === '') return fallback;
  if (React.isValidElement(val) || isRawReactElementLike(val)) return fallback;
  if (typeof val === 'object') {
    const cleaned = sanitizeValueForRender(val, 0);
    if (!cleaned || (typeof cleaned === 'object' && Object.keys(cleaned).length === 0)) {
      return fallback;
    }
    try {
      const jsonStr = JSON.stringify(cleaned);
      return jsonStr || fallback;
    } catch {
      return fallback;
    }
  }
  return String(val);
}

// Helper aman untuk merender isi sel tabel agar tidak pernah melempar objek React element mentah
function renderSafeCellContent(col, row) {
  const rawVal = getFieldValue(row, [col], '');
  if (React.isValidElement(rawVal) || isRawReactElementLike(rawVal)) {
    return '-';
  }
  const isStatusCol = STATUS_KEYS.some((sk) => sk.toLowerCase() === String(col || '').toLowerCase());
  if (isStatusCol) {
    return <StatusBadge statusValue={toSafePrimitiveText(rawVal, '-')} />;
  }
  const formatted = formatCellValue(col, rawVal);
  if (React.isValidElement(formatted) || isRawReactElementLike(formatted)) {
    return '-';
  }
  return toSafePrimitiveText(formatted, '-');
}

// Strict guard for any JSX child expression so objects with {$$typeof, type, key, props, _owner, _store} cannot reach React reconciler
function renderStrictChild(val, fallback = '') {
  if (val === null || val === undefined || typeof val === 'boolean') {
    return fallback;
  }
  if (typeof val === 'string' || typeof val === 'number') {
    return val;
  }
  if (React.isValidElement(val)) {
    return val;
  }
  if (Array.isArray(val)) {
    return val.map((item, index) => (
      <React.Fragment key={index}>{renderStrictChild(item, '')}</React.Fragment>
    ));
  }
  if (typeof val === 'object') {
    if (isRawReactElementLike(val)) {
      return fallback;
    }
    const cleaned = sanitizeValueForRender(val, 0);
    if (!cleaned || (typeof cleaned === 'object' && Object.keys(cleaned).length === 0)) {
      return fallback;
    }
    try {
      const str = JSON.stringify(cleaned);
      return str && str !== '{}' ? str : fallback;
    } catch {
      return fallback;
    }
  }
  return toSafePrimitiveText(val, fallback);
}

// Error boundary around Service Charge UI to catch unexpected child object errors gracefully
class ServiceChargeErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error && error.message ? String(error.message) : 'Render error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-4 m-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-xs space-y-2">
          <div className="font-bold">Display recovered from a rendering error</div>
          <div>{renderStrictChild(this.state.message, 'Unable to render data.')}</div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
          >
            Reload View
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Mengambil timestamp dari kolom Created On untuk mengurutkan record terbaru di atas
function getCreatedOnTimestamp(row) {
  const raw = getFieldValue(row, ['Created On', 'created on', 'created_on', 'created_at', 'Created At'], '');
  const d = parseDateValue(raw);
  return d ? d.getTime() : 0;
}

// Kolom yang tampil di tabel master; kolom lainnya dilihat lewat tombol Details
const MASTER_TABLE_COLUMNS = [
  { label: 'Month', keys: ['Month', 'Month to be Paid in'] },
  { label: 'Year', keys: ['Year', 'Year to be Paid in'] },
  { label: 'Revenue', keys: ['Revenue', 'Total Revenue'] },
  { label: 'Date To Be Paid In', keys: ['Date to be Paid in', 'Date to be Paid', 'Date to be Paid on'] },
  { label: 'Status', keys: STATUS_KEYS },
];

const PAID_DATE_KEYS = ['Date to be Paid in', 'Date to be Paid', 'Date to be Paid on'];

// Membuat pembaca tanggal untuk satu kolom. Format 12/28/2026 hanya dipakai jika datanya membuktikan demikian,
// selain itu dibaca dd/mm/yyyy.
function createDateReader(rows, keys) {
  const slashPattern = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/;
  const rawOf = (row) => String(getFieldValue(row, keys, '')).trim();
  const parts = rows.map((row) => rawOf(row).match(slashPattern)).filter(Boolean);
  const isMonthFirst = parts.some((m) => Number(m[2]) > 12) && !parts.some((m) => Number(m[1]) > 12);
  return (row) => {
    const raw = rawOf(row);
    const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    const m = raw.match(slashPattern);
    if (!m) return parseDateValue(raw);
    const [day, month] = isMonthFirst ? [m[2], m[1]] : [m[1], m[2]];
    return new Date(Number(m[3]), Number(month) - 1, Number(day));
  };
}

const createPaidDateReader = (rows) => createDateReader(rows, PAID_DATE_KEYS);

// Mengurutkan berdasarkan Date to be Paid in (terbaru di atas) sebagai tanggal, bukan teks.
// Baris tanpa tanggal tampil paling atas agar data baru tidak tersembunyi; jika sama, pakai Created On.
function sortByPaidDateDesc(rows) {
  const readDate = createPaidDateReader(rows);
  return rows
    .map((row) => {
      const date = readDate(row);
      return { row, paid: date ? date.getTime() : Number.MAX_SAFE_INTEGER, created: getCreatedOnTimestamp(row) };
    })
    .sort((a, b) => b.paid - a.paid || b.created - a.created)
    .map((item) => item.row);
}

// Nilai tetap pada template Service Charge Official CSV
const CSV_TEMPLATE = {
  currency: 'IDR',
  bankCity: 'Denpasar',
  columnCount: 44,
};

// Tabel referensi bank ([BANK_UID].[NAMA SINGKAT] pada template); tabel pertama yang ditemukan dipakai
const BANK_TABLE_NAMES = ['bank', 'banks', 'bank_list', 'bank_codes', 'bank_directory', 'master_bank'];
const BANK_UID_KEYS = ['BANK_UID', 'Bank ID', 'UID', 'id'];
const BANK_SHORT_NAME_KEYS = ['NAMA SINGKAT'];
const BANK_CHOICE_KEYS = ['Bank Choice'];
const BANK_CODE_KEYS = ['Bank Code'];
const CSV_DESCRIPTION_KEYS = ['CSV Description Month Year'];

const BANK_ACCOUNT_KEYS = [
  'BANK ACC NUMBER FORMATTED',
  'Bank Account Number',
  'Bank Account No',
  'Bank Account No.',
  'Bank Account',
  'Account Number',
  'Account No',
  'Account No.',
  'No Rekening',
  'No. Rekening',
  'Nomor Rekening',
  'Rekening',
];
const ACCOUNT_NAME_KEYS = [
  'Bank Account Name',
  'Bank Account Holder',
  'Account Holder Name',
  'Account Holder',
  'Account Name',
  'Nama Rekening',
];
const EMAIL_KEYS = ['Employee Email', 'Email', 'Employee work email', 'work_email'];
const EMPLOYEE_NAME_KEYS = ['Employee Name', 'Name', 'full_name'];
const PAYMENT_AMOUNT_KEYS = ['Amount'];
const COMPANY_TABLE = 'company';
const COMPANY_MATCH_KEYS = [...COMPANY_KEYS, 'Name', 'id'];
const BANK_PAYROLL_KEYS = ['Bank Payroll'];
const MONTH_NAMES = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER',
];

// Membaca Month berupa angka (12) maupun nama (December / Dec); hasil 0-11, atau -1 jika tidak dikenali
function getMonthIndex(row) {
  return parseMonthIndex(getFieldValue(row, ['Month', 'Month to be Paid in', 'Month Paid'], ''));
}

function parseMonthIndex(rawValue) {
  const value = String(rawValue ?? '').trim();
  if (/^\d+$/.test(value)) return Number(value) >= 1 && Number(value) <= 12 ? Number(value) - 1 : -1;
  return value.length >= 3 ? MONTH_NAMES.findIndex((m) => m.startsWith(value.toUpperCase().slice(0, 3))) : -1;
}

function getYearText(row) {
  return String(getFieldValue(row, ['Year', 'Year to be Paid in', 'Year Paid'], '')).trim();
}

// Baris company milik user yang login: INDEX(SELECT(company[...], Company = User login company), 1)
function findUserCompanyRow(companyRows, userCompany) {
  const target = String(userCompany || '').trim().toLowerCase();
  if (!target) return null;
  return (
    companyRows.find((row) =>
      COMPANY_MATCH_KEYS.some((key) => String(row?.[findColumnName(row, [key])] ?? '').trim().toLowerCase() === target)
    ) || null
  );
}

// Menyusun CSV sesuai template Service Charge Official: semua baris sc_payment ikut ditulis,
// dan data yang kurang ditandai lewat peringatan
function buildPaymentCsv({ masterRow, paidDate, paymentRows, employeeRows, bankRows, companyRows, userCompany, today }) {
  const text = (row, keys) => String(getFieldValue(row, keys, '')).trim();
  const toCsvField = (value) => {
    const str = String(value).replace(/[\r\n]+/g, ' ').trim();
    return /[",]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };

  const byEmail = new Map();
  employeeRows.forEach((emp) => {
    const email = text(emp, EMAIL_KEYS).toLowerCase();
    if (email) byEmail.set(email, emp);
  });
  const bankByUid = new Map();
  bankRows.forEach((bank) => {
    const uid = text(bank, BANK_UID_KEYS).toLowerCase();
    if (uid) bankByUid.set(uid, bank);
  });

  // [CSV Description Month Year], atau disusun dari Month dan Year jika kolomnya tidak ada
  const describeMonthYear = (row) => {
    const monthIndex = getMonthIndex(row);
    const year = getYearText(row);
    return MONTH_NAMES[monthIndex] && year ? `${MONTH_NAMES[monthIndex]} ${year.slice(-2)}` : '';
  };

  // Keterangan memakai bulan pembayaran (Desember), bukan bulan revenue (November)
  const paidMonthYear = paidDate
    ? `${MONTH_NAMES[paidDate.getMonth()]} ${String(paidDate.getFullYear()).slice(-2)}`
    : '';

  const problems = {
    'No matching employee in employee_directory': [],
    'Missing or invalid bank account number': [],
    'Missing Bank Account Name': [],
    'Missing Bank Choice': [],
    'Missing Bank Code': [],
    'Missing bank short name (NAMA SINGKAT)': [],
    'Missing month and year in the description': [],
    'Amount is 0 or empty': [],
  };
  const seen = new Map();
  const lines = [];
  let total = 0;

  paymentRows.forEach((payment) => {
    const email = text(payment, EMAIL_KEYS);
    const employee = byEmail.get(email.toLowerCase());
    const pick = (keys) => text(employee, keys) || text(payment, keys);
    const accountName = pick(ACCOUNT_NAME_KEYS);
    const label = accountName || pick(EMPLOYEE_NAME_KEYS) || email || 'Unnamed employee';
    const account = pick(BANK_ACCOUNT_KEYS).replace(/[\s'-]/g, '');
    const amount = Math.round(parseNumericFlexible(getFieldValue(payment, PAYMENT_AMOUNT_KEYS, 0), 0));
    const bankChoice = pick(BANK_CHOICE_KEYS);
    const bankCode = pick(BANK_CODE_KEYS).replace(/,/g, '');
    const bank = bankByUid.get(pick(['BANK_UID']).toLowerCase());
    const bankShortName = text(bank, BANK_SHORT_NAME_KEYS) || pick(BANK_SHORT_NAME_KEYS);
    const monthYear =
      text(payment, CSV_DESCRIPTION_KEYS) || paidMonthYear || describeMonthYear(payment) || describeMonthYear(masterRow);

    if (!employee) {
      problems['No matching employee in employee_directory'].push(label);
    } else {
      if (!/^\d+$/.test(account)) problems['Missing or invalid bank account number'].push(label);
      if (!accountName) problems['Missing Bank Account Name'].push(label);
      if (!bankChoice) problems['Missing Bank Choice'].push(label);
      if (!bankCode) problems['Missing Bank Code'].push(label);
      if (!bankShortName) problems['Missing bank short name (NAMA SINGKAT)'].push(label);
    }
    if (!monthYear) problems['Missing month and year in the description'].push(label);
    if (!(amount > 0)) problems['Amount is 0 or empty'].push(label);

    if (account) seen.set(account, [...(seen.get(account) || []), label]);
    total += amount;
    const cols = new Array(CSV_TEMPLATE.columnCount).fill('');
    cols[0] = account;
    cols[1] = accountName;
    cols[5] = CSV_TEMPLATE.currency;
    cols[6] = amount;
    cols[7] = `SERVICE CHARGE ${monthYear}`;
    cols[9] = bankChoice;
    cols[10] = bankCode;
    cols[11] = bankShortName;
    cols[12] = CSV_TEMPLATE.bankCity;
    cols[16] = 'Y';
    cols[17] = email;
    cols[38] = 'OUR';
    cols[39] = '1';
    cols[40] = 'E';
    lines.push(cols.map(toCsvField).join(','));
  });

  const warnings = Object.entries(problems)
    .filter(([, names]) => names.length > 0)
    .map(([title, names]) => `${title} (${names.length}): ${names.join('; ')}.`);
  const duplicates = [...seen.values()].filter((names) => names.length > 1);
  if (duplicates.length > 0) {
    warnings.unshift(
      `Possible double payment: ${duplicates.length} bank accounts appear more than once (${duplicates
        .map((names) => `${names[0]} x${names.length}`)
        .join('; ')}).`
    );
  }

  // Data dipilih berdasarkan Year dan Month, jadi tandai jika ada data dari Service Charge ID lain
  const masterId = text(masterRow, MASTER_ID_KEYS);
  const fromOthers = paymentRows.filter((r) => text(r, DETAIL_MASTER_ID_KEYS) !== masterId);
  if (fromOthers.length > 0) {
    const otherTotal = fromOthers.reduce(
      (sum, r) => sum + Math.round(parseNumericFlexible(getFieldValue(r, PAYMENT_AMOUNT_KEYS, 0), 0)),
      0
    );
    warnings.unshift(
      `${fromOthers.length} payments (${formatDetailValue(otherTotal, 'money')}) have the same Month and Year but a different Service Charge ID.`
    );
  }

  const companyRow = findUserCompanyRow(companyRows, userCompany);
  const debitAccount = text(companyRow, BANK_PAYROLL_KEYS).replace(/[\s'-]/g, '');
  if (!userCompany) {
    warnings.unshift('Debit account is blank: the company of the logged-in user was not found.');
  } else if (!companyRow) {
    warnings.unshift(`Debit account is blank: "${userCompany}" was not found in the ${COMPANY_TABLE} table.`);
  } else if (!/^\d+$/.test(debitAccount)) {
    warnings.unshift(`Bank Payroll for "${userCompany}" is empty or is not an account number.`);
  }

  const pad2 = (n) => String(n).padStart(2, '0');
  const header = new Array(CSV_TEMPLATE.columnCount).fill(' ');
  header[0] = 'P';
  header[1] = `${today.getFullYear()}${pad2(today.getMonth() + 1)}${pad2(today.getDate())}`;
  header[2] = toCsvField(debitAccount);
  header[3] = lines.length;
  header[4] = total;
  header[CSV_TEMPLATE.columnCount - 1] = '';
  return { csv: `${[header.join(','), ...lines].join('\n')}\n`, count: lines.length, total, warnings };
}

// Mengambil angka dari kolom pertama yang cocok; NaN jika kolom tidak ada atau kosong
function getDetailNumber(row, keys) {
  return parseNumericFlexible(row?.[findDetailColumn(row, { keys })], NaN);
}

const TOTAL_SC5_KEYS = ['Total Service Charge (5%)', 'Total Service Charge 5%'];
const TOTAL_SC10_KEYS = ['Total Service Charge', 'Total Service Charge (10%)'];

// Total Service Charge (5%); dihitung dari Revenue for SC 5% jika kolomnya tidak ada
function getTotalSc5(row) {
  const stored = getDetailNumber(row, TOTAL_SC5_KEYS);
  return Number.isNaN(stored) ? getDetailNumber(row, ['Revenue for SC 5%']) * 0.05 : stored;
}

const STAFF_COUNT_KEYS = {
  full: ['No of Full SC', 'No of All Staff With Full SC'],
  75: ['No. of Staff 75%', 'No. of Staff with 75% Allocation'],
  50: ['No. of Staff 50%', 'No. of Staff with 50% Allocation'],
  25: ['No. of Staff 25%', 'No. of Staff with 25% Allocation'],
};

// Nilai per staff = total alokasi / jumlah staff
const allocationPerStaff = (percent) => (row) => {
  const count = getDetailNumber(row, STAFF_COUNT_KEYS[percent]);
  return count === 0 ? 0 : getDetailNumber(row, [`${percent}% Allocation`]) / count;
};

// Full SC per orang = total alokasi Full SC / jumlah staff Full SC
function fullScPerStaff(row) {
  const count = getDetailNumber(row, STAFF_COUNT_KEYS.full);
  if (count === 0) return 0;
  const perStaff = getDetailNumber(row, ['100% Allocation', 'Distributable Service Charge Final']) / count;
  return Number.isNaN(perStaff) ? getDetailNumber(row, ['Full of SC per Person', 'Full SC per Person']) : perStaff;
}

// Total Allocation = jumlah semua baris alokasi di atasnya
function sumAllocations(row) {
  const values = [
    ['100% Allocation', 'Distributable Service Charge Final'],
    ...['75%', '50%', '25%', 'Prorated 100%', 'Prorated 75%', 'Prorated 50%', 'Prorated 25%'].map((name) => [
      `${name} Allocation`,
    ]),
  ]
    .map((keys) => getDetailNumber(row, keys))
    .filter((value) => !Number.isNaN(value));
  return values.length > 0 ? values.reduce((sum, value) => sum + value, 0) : NaN;
}

// Susunan Record Details untuk Service Charge Master, urut dari atas ke bawah
const DETAIL_SECTIONS_TOP = [
  [
    { label: 'DATE', keys: ['Date'], type: 'date', hideIfMissing: true },
    { label: 'Revenue Month', keys: ['Month', 'Revenue Month'], type: 'month' },
    { label: 'Revenue Year', keys: ['Year', 'Revenue Year'] },
    { label: 'Date to be Paid', keys: PAID_DATE_KEYS, type: 'paidDate' },
    { label: 'Revenue', type: 'money' },
    { label: 'Total Service Charge (10%)', keys: TOTAL_SC10_KEYS, type: 'money' },
    { label: 'Total Service Charge (5%)', keys: TOTAL_SC5_KEYS, type: 'money', compute: getTotalSc5 },
    {
      label: 'Reserved for Loss & Breakage',
      keys: ['Reserved for Loss & Breakage', 'Reserved for Loss and Breakage'],
      type: 'money',
    },
    { label: 'Reserved for Employee Development', type: 'money' },
    {
      label: 'Distributable Service Charge (90%)',
      type: 'money',
      // 90% dari Total Service Charge (10%) + Total Service Charge (5%)
      compute: (row) => (getDetailNumber(row, TOTAL_SC10_KEYS) + (getTotalSc5(row) || 0)) * 0.9,
    },
    {
      label: 'Standard Service Charge per Personnel',
      keys: ['Service Charge per Personnel', 'Standard Service Charge per Personnel'],
      type: 'money',
    },
    {
      label: 'Standard Service Charge per Personnel (Based on Eligibility Factor)',
      prefix: 'Standard Service Charge per Personnel Based on',
      keys: ['Full of SC per Person', 'Full SC per Person'],
      type: 'money',
    },
  ],
  [
    {
      label: 'No of All Staff With Full SC',
      keys: STAFF_COUNT_KEYS.full,
      extra: fullScPerStaff,
    },
    { label: 'No. of Staff with 75% Allocation', keys: STAFF_COUNT_KEYS[75], extra: allocationPerStaff(75) },
    { label: 'No. of staff with 50% Allocation', keys: STAFF_COUNT_KEYS[50], extra: allocationPerStaff(50) },
    { label: 'No. of Staff with 25% Allocation', keys: STAFF_COUNT_KEYS[25], extra: allocationPerStaff(25) },
    {
      label: 'No. of staff with Prorated Allocation',
      keys: ['No. of Prorated', 'No. of Staff Prorated', 'No. of Staff with Prorated Allocation'],
    },
  ],
];
const DETAIL_SECTIONS_MIDDLE = [
  [
    { label: '100% Allocation', keys: ['100% Allocation', 'Distributable Service Charge Final'], type: 'money' },
    { label: '75% Allocation', type: 'money' },
    { label: '50% Allocation', type: 'money' },
    { label: '25% Allocation', type: 'money' },
    { label: 'Prorated 100% Allocation', type: 'money' },
    { label: 'Prorated 75% Allocation', type: 'money' },
    { label: 'Prorated 50% Allocation', type: 'money' },
    { label: 'Prorated 25% Allocation', type: 'money' },
    { label: 'Total Allocation', type: 'money', isTotal: true, compute: sumAllocations },
  ],
];
const ELIGIBILITY_FIELDS = [
  { label: 'Eligibility Factor 100%', type: 'factor' },
  { label: 'Eligibility Factor 75%', type: 'factor' },
  { label: 'Eligibility Factor 50%', type: 'factor' },
  { label: 'Eligibility Factor 25%', type: 'factor' },
  { label: 'Eligibility Factor Prorate', type: 'factor' },
  { label: 'Sum Eligibility Factor', type: 'factor' },
];
// Kolom yang sengaja tidak ditampilkan
const HIDDEN_DETAIL_FIELDS = ['100% Per Staff', '75% Per Staff', '50% Per Staff', '25% Per Staff'].map((label) => ({ label }));
const DETAIL_SECTIONS_BOTTOM = [
  [
    { label: 'LastEditBy', keys: ['LastEditBy', 'Last Edited By'] },
    { label: 'LastEditDate', keys: ['LastEditDate', 'Last Edited Date'], type: 'datetime' },
  ],
];

// Mencocokkan nama kolom tanpa memperhatikan spasi, tanda baca, dan huruf besar/kecil
const toLooseKey = (name) => String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '');

function findDetailColumn(row, field) {
  const columns = Object.keys(row || {});
  if (field.prefix) {
    const matched = columns.find((c) => toLooseKey(c).startsWith(toLooseKey(field.prefix)));
    if (matched) return matched;
  }
  for (const key of field.keys || [field.label]) {
    const matched = columns.find((c) => toLooseKey(c) === toLooseKey(key));
    if (matched) return matched;
  }
  return '';
}

function formatDetailValue(value, type) {
  const raw = toSafePrimitiveText(value, '').trim();
  if (raw === '') return '-';
  if (type === 'money' || type === 'factor') {
    const num = parseNumericFlexible(value, NaN);
    if (Number.isNaN(num)) return raw;
    if (type === 'factor') return num.toFixed(6);
    const rounded = Math.round(num);
    return rounded === 0 ? 'Rp -' : `Rp ${rounded.toLocaleString('en-US')}`;
  }
  if (type === 'percent') {
    const num = parseNumericFlexible(raw.replace('%', ''), NaN);
    if (Number.isNaN(num)) return raw;
    // Persentase bisa tersimpan sebagai 0.25 maupun 25
    return `${Number((!raw.includes('%') && num <= 1 ? num * 100 : num).toFixed(2))}%`;
  }
  if (type === 'month') {
    const name = MONTH_NAMES[parseMonthIndex(raw)];
    return name ? name[0] + name.slice(1).toLowerCase() : raw;
  }
  if (type === 'date' || type === 'datetime') {
    const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const date = iso ? new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])) : parseDateValue(raw);
    if (!date) return raw;
    const options = { month: 'short', day: 'numeric', year: 'numeric' };
    if (type === 'datetime') Object.assign(options, { hour: 'numeric', minute: '2-digit' });
    return date.toLocaleString('en-US', options);
  }
  return raw;
}

// Date to be Paid; jika tanggalnya kosong, gabungkan Month to be Paid in dan Year to be Paid in
function formatPaidDate(row, readDate) {
  const date = readDate(row);
  if (date) return formatDetailValue(date.toISOString(), 'date');
  const month = formatDetailValue(row?.[findDetailColumn(row, { label: 'Month to be Paid in' })], 'month');
  const year = formatDetailValue(row?.[findDetailColumn(row, { label: 'Year to be Paid in' })]);
  return [month, year].filter((part) => part !== '-').join(' ') || '-';
}

function DetailField({ row, field, readDate }) {
  const column = findDetailColumn(row, field);
  if (field.hideIfMissing && !column) return null;
  const formatNumber = (num, type) => (Number.isFinite(num) ? formatDetailValue(num, type) : '-');
  let value;
  if (field.type === 'paidDate') value = formatPaidDate(row, readDate);
  else if (field.compute) value = formatNumber(field.compute(row), field.type);
  else value = formatDetailValue(row?.[column], field.type);

  return (
    <div
      className={`grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 ${
        field.isTotal ? 'pt-3 border-t border-slate-300' : ''
      }`}
    >
      <div className="text-slate-500 font-medium">{field.label}</div>
      <div
        className={`break-words text-[13px] ${field.isTotal ? 'font-bold text-emerald-600' : 'font-medium text-slate-800'}`}
      >
        {field.extra ? (
          <div className="flex">
            <span className="w-16 shrink-0">{value}</span>
            <span>{formatNumber(field.extra(row), 'money')}</span>
          </div>
        ) : (
          value
        )}
      </div>
    </div>
  );
}

function DetailSections({ row, sections, readDate }) {
  return sections.map((fields, index) => (
    <div key={fields[0].label} className={`space-y-3 ${index > 0 ? 'mt-4 pt-4 border-t border-dashed border-slate-400' : ''}`}>
      {fields.map((field) => (
        <DetailField key={field.label} row={row} field={field} readDate={readDate} />
      ))}
    </div>
  ));
}

const EMPLOYEE_PHOTO_KEYS = ['Photo', 'Employee Photo', 'Profile Picture', 'Profile Photo', 'Picture', 'Image', 'photo_url', 'avatar_url'];

function EmployeeCell({ name, photo }) {
  return (
    <div className="flex items-center gap-2">
      <span className="relative w-6 h-7 shrink-0 overflow-hidden rounded bg-slate-200 text-slate-600 text-[10px] font-semibold flex items-center justify-center">
        {name.charAt(0).toUpperCase()}
        {/^https?:\/\//i.test(photo) && (
          <img
            src={photo}
            alt=""
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        )}
      </span>
      <span>{name}</span>
    </div>
  );
}

function RelatedTable({ title, rows, columns, employees, isLoading, error }) {
  // Kolom karyawan bisa berisi email maupun Employee ID
  const directory = useMemo(() => {
    const map = new Map();
    employees.forEach((emp) => {
      [EMAIL_KEYS, ['Employee ID'], ['id']].forEach((keys) => {
        const key = String(getFieldValue(emp, keys, '')).trim().toLowerCase();
        if (key && !map.has(key)) map.set(key, emp);
      });
    });
    return map;
  }, [employees]);

  const getEmployee = (row) => {
    const refs = [EMAIL_KEYS, ['Employee ID'], ['Employee']].map((keys) => String(getFieldValue(row, keys, '')).trim());
    const employee = refs.map((ref) => ref && directory.get(ref.toLowerCase())).find(Boolean);
    const name = String(
      getFieldValue(employee, EMPLOYEE_NAME_KEYS, '') || getFieldValue(row, ['Employee Name'], '') || refs.find(Boolean) || '-'
    );
    return { name, photo: String(getFieldValue(employee, EMPLOYEE_PHOTO_KEYS, '')) };
  };

  // Klik judul kolom: urut naik, klik lagi: urut turun
  const [sort, setSort] = useState({ label: '', isDescending: false });
  const sortColumn = columns.find((col) => col.label === sort.label);
  const getSortValue = (row, col) => {
    if (col.isEmployee) return getEmployee(row).name.toLowerCase();
    const value = row?.[findDetailColumn(row, col)];
    if (value === null || value === undefined || value === '') return null;
    if (col.type === 'month') return parseMonthIndex(value);
    if (col.type === 'date') return parseDateValue(value)?.getTime() ?? null;
    const num = col.type === 'percent' ? parseFloat(formatDetailValue(value, 'percent')) : parseNumericFlexible(value, NaN);
    return Number.isNaN(num) ? String(value).toLowerCase() : num;
  };
  const sortedRows = !sortColumn
    ? rows
    : rows
        .map((row) => ({ row, value: getSortValue(row, sortColumn) }))
        .sort((a, b) => {
          // Sel kosong selalu di bawah
          if (a.value === null || b.value === null) return (a.value === null) - (b.value === null);
          const result =
            typeof a.value === 'number' && typeof b.value === 'number'
              ? a.value - b.value
              : String(a.value).localeCompare(String(b.value), 'id', { numeric: true });
          return sort.isDescending ? -result : result;
        })
        .map((item) => item.row);

  return (
    <div className="my-4 rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-3 py-2.5 border-b border-slate-200 flex items-center gap-2">
        <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-semibold">{rows.length}</span>
      </div>
      {error ? (
        <div className="p-3 text-rose-700 bg-rose-50">{error}</div>
      ) : (
        <div className="overflow-auto max-h-80">
          <table className="min-w-full border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-50 text-slate-700">
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.label}
                    aria-sort={sort.label !== col.label ? 'none' : sort.isDescending ? 'descending' : 'ascending'}
                    className={`py-2 px-3 font-semibold border-b border-slate-200 whitespace-nowrap ${
                      col.isNumber ? 'text-right' : 'text-left'
                    }`}
                  >
                    <button
                      type="button"
                      title={`Sort by ${col.label}`}
                      onClick={() =>
                        setSort((prev) => ({
                          label: col.label,
                          isDescending: prev.label === col.label && !prev.isDescending,
                        }))
                      }
                      className="inline-flex items-center gap-1 font-semibold hover:text-blue-600"
                    >
                      {col.label}
                      <span className={`text-[10px] ${sort.label === col.label ? 'text-blue-600' : 'text-slate-300'}`}>
                        {sort.label !== col.label ? '↕' : sort.isDescending ? '▼' : '▲'}
                      </span>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="py-5 px-3 text-center text-slate-400">
                    {isLoading ? 'Loading...' : 'No records found.'}
                  </td>
                </tr>
              ) : (
                sortedRows.map((row, index) => (
                  <tr key={toSafePrimitiveText(row?.id, `row-${index}`)}>
                    {columns.map((col) => (
                      <td
                        key={col.label}
                        className={`py-1.5 px-3 whitespace-nowrap text-slate-700 ${col.isNumber ? 'text-right' : ''}`}
                      >
                        {col.isEmployee
                          ? <EmployeeCell {...getEmployee(row)} />
                          : formatDetailValue(row?.[findDetailColumn(row, col)], col.type)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const PRORATE_COLUMNS = [
  { label: 'Employee ID', isEmployee: true },
  { label: 'Pro Rate %', keys: ['Pro Rate %', 'Pro Rate Percentage'], type: 'percent', isNumber: true },
  { label: 'Days Worked', keys: ['Days Worked', 'No of Days Worked'], isNumber: true },
  { label: 'Allocation', type: 'money', isNumber: true },
  { label: 'Last Working Date', type: 'date' },
];
const PAYMENT_COLUMNS = [
  { label: 'Employee', isEmployee: true },
  { label: 'Rounded Amount', keys: ['Rounded Amount', 'Amount', 'Service Charge'], type: 'money', isNumber: true },
  { label: 'Month Paid', keys: ['Month Paid', 'Month'], type: 'month' },
  { label: 'Year', keys: ['Year', 'Year Paid'], isNumber: true },
];

function MasterDetails({ row, related, readDate }) {
  const prorateRate = (r) => {
    const value = formatDetailValue(r?.[findDetailColumn(r, PRORATE_COLUMNS[1])], 'percent');
    return parseFloat(value) || 0;
  };
  const prorateRows = [...related.prorate].sort((a, b) => prorateRate(b) - prorateRate(a));
  // Kolom database yang tidak ada di susunan tetap bisa dilihat di bagian paling bawah
  const usedColumns = new Set(
    [
      ...DETAIL_SECTIONS_TOP,
      ...DETAIL_SECTIONS_MIDDLE,
      ...DETAIL_SECTIONS_BOTTOM,
      ELIGIBILITY_FIELDS,
      HIDDEN_DETAIL_FIELDS,
    ]
      .flat()
      .map((f) => findDetailColumn(row, f))
  );
  usedColumns.add(findColumnName(row, STATUS_KEYS));
  const otherColumns = Object.keys(row).filter((c) => !usedColumns.has(c));

  return (
    <div className="p-5 overflow-y-auto text-xs">
      <DetailSections row={row} sections={DETAIL_SECTIONS_TOP} readDate={readDate} />
      <RelatedTable
        title="Staff with Prorated Allocations"
        rows={prorateRows}
        columns={PRORATE_COLUMNS}
        employees={related.employees}
        isLoading={related.isLoading}
        error={related.prorateError}
      />
      <DetailSections row={row} sections={DETAIL_SECTIONS_MIDDLE} readDate={readDate} />
      <RelatedTable
        title="Related Service Charge Payments"
        rows={related.payments}
        columns={PAYMENT_COLUMNS}
        employees={related.employees}
        isLoading={related.isLoading}
        error={related.paymentsError}
      />
      <DetailSections row={row} sections={DETAIL_SECTIONS_BOTTOM} readDate={readDate} />
      <details className="mt-4 pt-3 border-t border-slate-200">
        <summary className="cursor-pointer font-semibold text-slate-500">Other Fields ({ELIGIBILITY_FIELDS.length + otherColumns.length})</summary>
        <div className="mt-3 space-y-3">
          {ELIGIBILITY_FIELDS.map((field) => (
            <DetailField key={field.label} row={row} field={field} readDate={readDate} />
          ))}
          {otherColumns.map((column) => (
            <div key={column} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4">
              <div className="text-slate-500 font-medium">{column}</div>
              <div className="break-words font-medium text-slate-800">{renderSafeModalValue(column, row[column])}</div>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}

const EMPTY_RELATED = { isLoading: false, prorate: [], payments: [], employees: [], prorateError: '', paymentsError: '' };

function downloadTextFile(fileName, content) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isApprovedRow(row) {
  return String(getFieldValue(row, STATUS_KEYS, '')).trim().toLowerCase() === 'approved';
}

function getDaysInMonth(year, monthIndex0) {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

// Mem-parsing nilai angka baik yang berupa number murni maupun string berformat Rupiah/ribuan/persen
function parseNumericFlexible(val, fallback = 0) {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val === 'number') return Number.isNaN(val) ? fallback : val;
  if (typeof val === 'boolean') return val ? 1 : 0;

  let str = String(val).trim();
  if (!str) return fallback;

  // Hilangkan label mata uang atau spasi
  str = str.replace(/idr|rp|\s+/gi, '');

  // Jika ada koma dan titik, tentukan separator desimal vs ribuan
  if (str.includes(',') && str.includes('.')) {
    if (str.lastIndexOf('.') > str.lastIndexOf(',')) {
      // Format US: 1,000,000.50
      str = str.replace(/,/g, '');
    } else {
      // Format ID: 1.000.000,50
      str = str.replace(/\./g, '').replace(',', '.');
    }
  } else if (str.includes('.')) {
    // Jika titik dipakai sebagai pemisah ribuan seperti 5.000.000 atau 10.500
    const parts = str.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      str = parts.join('');
    }
  } else if (str.includes(',')) {
    const parts = str.split(',');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      str = parts.join('');
    } else {
      str = str.replace(',', '.');
    }
  }

  const parsed = Number(str);
  return Number.isNaN(parsed) ? fallback : parsed;
}

// Badge status yang membaca langsung nilai kolom status secara aman
function StatusBadge({ statusValue }) {
  const safeInput =
    statusValue && (React.isValidElement(statusValue) || isRawReactElementLike(statusValue))
      ? '-'
      : statusValue;
  const label = toSafePrimitiveText(safeInput, '-');
  const lower = label.toLowerCase();
  let badgeClass = 'bg-slate-100 text-slate-700 border-slate-200';
  if (lower.includes('paid') || lower.includes('approved') || lower === 'active') {
    badgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (lower.includes('pending')) {
    badgeClass = 'bg-orange-50 text-orange-700 border-orange-200';
  } else if (
    lower.includes('draft') ||
    lower.includes('off-boarding') ||
    lower.includes('off boarding')
  ) {
    badgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
  } else if (
    lower.includes('cancel') ||
    lower.includes('reject') ||
    lower.includes('inactive') ||
    lower.includes('resign')
  ) {
    badgeClass = 'bg-rose-50 text-rose-700 border-rose-200';
  }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeClass}`}>
      {label}
    </span>
  );
}

const SC_RATES = { 100: 1, 75: 0.75, 50: 0.5, 25: 0.25 };
const isTrueValue = (value) => ['true', 'yes', 'y', '1'].includes(String(value ?? '').trim().toLowerCase());

// Tanggal 15 di bulan setelah bulan revenue; Desember menjadi 15 Januari tahun berikutnya
function getPaidDateFor(month, year) {
  return new Date(month === 12 ? year + 1 : year, month === 12 ? 0 : month, 15);
}

function toDateKey(date) {
  const pad2 = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

// Input Rupiah: menerima 1,257,339,397 maupun hasil tempel 1.257.339.397 atau Rp 1.257.339.397
function parseMoneyInput(raw) {
  const str = String(raw).replace(/rp|idr|\s/gi, '');
  if (str === '') return '';
  if (/^[\d,]+$/.test(str)) return Number(str.replace(/,/g, ''));
  const num = parseNumericFlexible(str, NaN);
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : null;
}

// Menghitung seluruh nilai Service Charge dari payroll dan employee_directory.
// Setiap karyawan masuk tepat satu kelompok: Prorated, 75%, 50%, 25%, atau 100%.
function calculateServiceCharge({ month, year, revenue, revenueSc5, payrollRows, employeeRows, userCompany }) {
  const text = (row, keys) => String(getFieldValue(row, keys, '')).trim();
  const readJoinDate = createDateReader(employeeRows, ['Join Date', 'joindate']);
  const readLastDate = createDateReader(employeeRows, ['Last Working Date', 'Last Working']);
  const monthDays = getDaysInMonth(year, month - 1);
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month - 1, monthDays);
  const paidDate = getPaidDateFor(month, year);

  const byEmail = new Map();
  employeeRows.forEach((emp) => {
    const email = text(emp, EMAIL_KEYS).toLowerCase();
    if (email && !byEmail.has(email)) byEmail.set(email, emp);
  });
  const company = String(userCompany || '').trim().toLowerCase();
  const usesCompany = company && employeeRows.some((emp) => text(emp, COMPANY_KEYS) !== '');

  const warnings = [];
  const unmatched = [];
  const duplicates = [];
  const excluded = { company: 0, eligible: 0, inactive: 0 };
  const seen = new Set();
  const staff = [];
  const periodRows = payrollRows.filter((r) => getMonthIndex(r) === month - 1 && getYearText(r) === String(year));

  periodRows.forEach((payroll) => {
    const email = text(payroll, EMAIL_KEYS);
    const employee = byEmail.get(email.toLowerCase());
    if (!employee) {
      unmatched.push(email || text(payroll, EMPLOYEE_NAME_KEYS) || 'no email');
      return;
    }
    if (usesCompany && text(employee, COMPANY_KEYS).toLowerCase() !== company) {
      excluded.company += 1;
      return;
    }
    if (!isTrueValue(getFieldValue(employee, ['Eligible for Service Charge?', 'Eligible for Service Charge'], ''))) {
      excluded.eligible += 1;
      return;
    }
    if (text(employee, ['Status', 'Employee Status']).toLowerCase() === 'inactive') {
      excluded.inactive += 1;
      return;
    }
    const name = text(employee, EMPLOYEE_NAME_KEYS) || email;
    if (seen.has(email.toLowerCase())) {
      duplicates.push(name);
      return;
    }
    seen.add(email.toLowerCase());

    const joinDate = readJoinDate(employee);
    const lastDate = readLastDate(employee);
    // Kolom virtual AppSheet bisa tidak ada di database, jadi dihitung dari Join Date terhadap bulan revenue
    const monthsFromJoin = joinDate
      ? (year - joinDate.getFullYear()) * 12 + (month - 1 - joinDate.getMonth())
      : Infinity;
    const storedServiceMonth = parseNumericFlexible(getFieldValue(employee, ['Month Service Charge'], ''), 0);
    const serviceMonth = storedServiceMonth >= 1 ? storedServiceMonth : Math.max(1, monthsFromJoin + 1);
    const storedMonthsSinceJoin = parseNumericFlexible(getFieldValue(employee, ['Months Since Join Date'], ''), NaN);
    const hasStoredMonths = !Number.isNaN(storedMonthsSinceJoin);
    const monthsSinceJoin = hasStoredMonths ? storedMonthsSinceJoin : monthsFromJoin;
    const groupPercent = { 1: 25, 2: 50, 3: 75 }[serviceMonth] || 100;

    // Syarat Prorated sesuai SELECT Employee ID pada SERVICE CHARGE PRO RATE CALCULATIONS
    const joinDay = joinDate ? joinDate.getDate() : 0;
    const joinedMidMonth =
      joinDay > 1 &&
      ((hasStoredMonths && monthsSinceJoin === 1) || (monthsSinceJoin === 0 && joinDate.getMonth() === month - 1));
    const leftMidMonth =
      Boolean(lastDate) &&
      lastDate.getFullYear() === year &&
      lastDate.getMonth() === month - 1 &&
      lastDate.getDate() !== monthDays;
    const isProrated = joinedMidMonth || leftMidMonth;

    // Days Worked sesuai rumus
    let daysWorked;
    if (lastDate) {
      daysWorked = monthsSinceJoin === 0 ? lastDate.getDate() - (joinDay - 1) : lastDate.getDate();
    } else {
      daysWorked = joinDay > 1 ? monthDays - (joinDay - 1) || 1 : monthDays;
    }
    daysWorked = Math.max(0, daysWorked);

    // Hari kerja menurut kalender, hanya untuk memeriksa hasil rumus
    const from = joinDate && joinDate > monthStart ? joinDate : monthStart;
    const to = lastDate && lastDate < monthEnd ? lastDate : monthEnd;
    const calendarDays = Math.max(0, Math.round((to - from) / 86400000) + 1);

    // Pro Rate % sesuai rumus
    const proratePercent =
      monthsSinceJoin === 1 && joinDay > 15 ? 25 : { 0: 25, 1: 50, 2: 75 }[monthsSinceJoin] || 100;
    const percent = isProrated ? proratePercent : groupPercent;

    staff.push({
      email,
      name,
      employeeId: text(employee, ['Employee ID', 'id']),
      payrollId: text(payroll, ['Payroll ID', 'id']),
      percent,
      isProrated,
      daysWorked,
      calendarDays,
      monthsSinceJoin: Number.isFinite(monthsSinceJoin) ? monthsSinceJoin : null,
      lastDate,
      joinDate,
      factor: SC_RATES[percent] * (isProrated ? daysWorked / monthDays : 1),
    });
  });

  const group = (percent) => staff.filter((p) => !p.isProrated && p.percent === percent);
  const groups = { 100: group(100), 75: group(75), 50: group(50), 25: group(25) };
  const prorated = staff.filter((p) => p.isProrated);

  const totalSc10 = revenue * 0.1;
  const totalSc5 = revenueSc5 * 0.05;
  // Cadangan dan Distributable dihitung dari gabungan 10% dan 5%
  const totalSc = totalSc10 + totalSc5;
  const distributable = totalSc * 0.9;
  const prorateFactor = prorated.reduce((sum, p) => sum + p.factor, 0);
  const sumFactor =
    groups[100].length + groups[75].length * 0.75 + groups[50].length * 0.5 + groups[25].length * 0.25 + prorateFactor;
  const standard = sumFactor > 0 ? distributable / sumFactor : 0;
  staff.forEach((p) => {
    p.amount = Math.round(standard * p.factor);
  });

  const allocationOf = (list) => list.reduce((sum, p) => sum + p.amount, 0);
  const proratedAllocation = (percent) => allocationOf(prorated.filter((p) => p.percent === percent));

  if (staff.length === 0) {
    const period = `${MONTH_NAMES[month - 1]} ${year}`;
    if (payrollRows.length === 0) {
      warnings.push(`No staff: the ${PAYROLL_TABLE} table is empty or this user is not allowed to read it.`);
    } else if (periodRows.length === 0) {
      const periods = [
        ...new Set(payrollRows.map((r) => `${MONTH_NAMES[getMonthIndex(r)] || 'unknown month'} ${getYearText(r)}`)),
      ];
      warnings.push(
        `No staff: ${PAYROLL_TABLE} has no records for ${period}. Periods found: ${periods.slice(-6).join(', ')}.`
      );
    } else {
      warnings.push(
        `No staff: ${periodRows.length} ${PAYROLL_TABLE} records found for ${period}, but none can be counted. ` +
          `Different company from "${userCompany}": ${excluded.company}; not eligible for service charge: ${excluded.eligible}; ` +
          `inactive: ${excluded.inactive}; email not found: ${unmatched.length}.`
      );
    }
  }
  if (duplicates.length > 0) {
    warnings.push(
      `Payroll has more than one record for ${duplicates.length} employees this month; each is counted once: ${duplicates.join('; ')}.`
    );
  }
  if (unmatched.length > 0) {
    warnings.push(`Not counted, email not found in ${EMPLOYEE_TABLE} (${unmatched.length}): ${unmatched.join('; ')}.`);
  }
  const differentDays = prorated.filter((p) => p.daysWorked !== p.calendarDays);
  if (differentDays.length > 0) {
    warnings.push(
      `Days Worked from the formula differs from the calendar (${differentDays.length}): ${differentDays
        .map((p) => `${p.name} (formula ${p.daysWorked}, calendar ${p.calendarDays})`)
        .join('; ')}. The formula result is used.`
    );
  }
  const leftEarlier = staff.filter((p) => p.lastDate && p.lastDate < monthStart);
  if (leftEarlier.length > 0) {
    warnings.push(
      `Last Working Date is before this month, but still counted because the status is not Inactive (${leftEarlier.length}): ${leftEarlier
        .map((p) => p.name)
        .join('; ')}.`
    );
  }
  const zeroDays = staff.filter((p) => p.factor === 0);
  if (zeroDays.length > 0) {
    warnings.push(`No days worked in this month (${zeroDays.length}): ${zeroDays.map((p) => p.name).join('; ')}.`);
  }

  return {
    paidDate,
    monthDays,
    staff,
    groups,
    prorated,
    payrollCount: periodRows.length,
    warnings,
    totalSc10: Math.round(totalSc10),
    totalSc5: Math.round(totalSc5),
    lossBreakage: Math.round(totalSc * 0.08),
    development: Math.round(totalSc * 0.02),
    distributable: Math.round(distributable),
    perPersonnel: staff.length > 0 ? Math.round(distributable / staff.length) : 0,
    standard: Math.round(standard),
    prorateFactor,
    sumFactor,
    allocations: {
      100: allocationOf(groups[100]),
      75: allocationOf(groups[75]),
      50: allocationOf(groups[50]),
      25: allocationOf(groups[25]),
    },
    proratedAllocations: {
      100: proratedAllocation(100),
      75: proratedAllocation(75),
      50: proratedAllocation(50),
      25: proratedAllocation(25),
    },
    totalAllocation: allocationOf(staff),
  };
}

// Mencocokkan daftar isian { keys, value } dengan kolom database yang sebenarnya
function mapFieldsToColumns(fields, sampleRows) {
  const sample = sampleRows[0];
  const payload = {};
  fields.forEach((field) => {
    const column = sample ? findDetailColumn(sample, field) : field.keys[0];
    if (!column || Object.prototype.hasOwnProperty.call(payload, column)) return;
    const existing = sampleRows.map((row) => row[column]).find((v) => v !== null && v !== undefined && v !== '');
    let { value } = field;
    if (field.kind === 'month') {
      // Ikuti format yang sudah dipakai di tabel: angka (11) atau nama (November)
      const name = MONTH_NAMES[value - 1];
      if (/[a-z]/i.test(String(existing ?? ''))) value = name[0] + name.slice(1).toLowerCase();
    } else if (field.kind === 'list') {
      if (!Array.isArray(existing)) value = value.join(' , ');
    } else if (field.kind === 'employee') {
      value = String(existing ?? '').includes('@') || !field.value.id ? field.value.email : field.value.id;
    }
    payload[column] = value;
  });
  return payload;
}

// Nama lain untuk tiap kolom, dicoba berurutan saat nama kolom di database belum diketahui
function getColumnAliases(fields) {
  const toSnake = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return Object.fromEntries(
    fields.map(({ keys }) => [keys[0], [...new Set([...keys.slice(1), ...keys.map(toSnake)])].filter((k) => k !== keys[0])])
  );
}

const getMissingFields = (fields, savedRow) =>
  fields.filter((f) => !f.optional && !findDetailColumn(savedRow, f)).map((f) => f.keys[0]);

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500';
const LOCKED_INPUT_CLASS = 'w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-700';

// Ringkasan hasil hitung otomatis pada form Add
function CalculationSummary({ calculation: c }) {
  const money = (value) => formatDetailValue(value, 'money');
  const rows = [
    ['Total Service Charge (10%)', '', money(c.totalSc10)],
    ['Total Service Charge (5%)', '', money(c.totalSc5)],
    ['Reserved for Loss & Breakage (8%)', '', money(c.lossBreakage)],
    ['Reserved for Employee Development (2%)', '', money(c.development)],
    ['Distributable (90%)', '', money(c.distributable)],
    ['Service Charge per Personnel', '', money(c.perPersonnel)],
    ['Full of SC per Person', '', money(c.standard)],
    ['Full SC', c.groups[100].length, money(c.allocations[100])],
    ['Staff 75%', c.groups[75].length, money(c.allocations[75])],
    ['Staff 50%', c.groups[50].length, money(c.allocations[50])],
    ['Staff 25%', c.groups[25].length, money(c.allocations[25])],
    ['Prorated', c.prorated.length, money(c.prorated.reduce((sum, p) => sum + p.amount, 0))],
    ['Total Allocation', c.staff.length, money(c.totalAllocation)],
  ];
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="font-semibold text-slate-700 mb-2">Calculated automatically</div>
      <table className="w-full text-xs">
        <tbody>
          {rows.map(([label, count, value]) => (
            <tr key={label} className={label === 'Total Allocation' ? 'font-bold text-emerald-600' : 'text-slate-700'}>
              <td className="py-1">{label}</td>
              <td className="py-1 px-3 text-right">{count}</td>
              <td className="py-1 text-right whitespace-nowrap">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ServiceChargeContent({ currentUser = null }) {
  const [masterRows, setMasterRows] = useState([]);

  const [isLoadingMaster, setIsLoadingMaster] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [masterError, setMasterError] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');

  const [masterSearch, setMasterSearch] = useState('');
  const [masterStatusFilter, setMasterStatusFilter] = useState('ALL');

  const [masterPage, setMasterPage] = useState(1);
  const [masterPageSize, setMasterPageSize] = useState(7);

  const [isAddMasterOpen, setIsAddMasterOpen] = useState(false);
  const [inspectedRow, setInspectedRow] = useState(null);
  const [inspectError, setInspectError] = useState('');
  const [csvResult, setCsvResult] = useState(null);
  const csvRequestRef = React.useRef(0);
  const [relatedData, setRelatedData] = useState(EMPTY_RELATED);
  const relatedRequestRef = React.useRef(0);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const missingOptionalTablesRef = React.useRef(
    (() => {
      try {
        const raw = window.sessionStorage.getItem('sc_missing_optional_tables');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            return new Set(parsed.map((item) => String(item).trim().toLowerCase()).filter(Boolean));
          }
        }
      } catch {
        // Abaikan jika sessionStorage tidak tersedia
      }
      return new Set();
    })()
  );

  const markOptionalTableMissing = useCallback((tableName) => {
    const key = String(tableName || '').trim().toLowerCase();
    if (!key) return;
    missingOptionalTablesRef.current.add(key);
    try {
      window.sessionStorage.setItem(
        'sc_missing_optional_tables',
        JSON.stringify(Array.from(missingOptionalTablesRef.current))
      );
    } catch {
      // Abaikan jika sessionStorage tidak tersedia
    }
  }, []);

  const [masterForm, setMasterForm] = useState(null);
  const [formSource, setFormSource] = useState({ isLoading: false, error: '', payrollRows: [], employeeRows: [] });
  const [formError, setFormError] = useState('');
  const formRequestRef = React.useRef(0);

  const fetchAllRows = useCallback(async (tableName) => {
    const all = [];
    const batchSize = 500;
    let from = 0;
    while (true) {
      const { data, error } = await supabase.from(tableName).select('*').range(from, from + batchSize - 1);
      if (error) throw error;
      const chunk = sanitizeRowsArray(Array.isArray(data) ? data : []);
      if (chunk.length === 0) break;
      all.push(...chunk);
      if (chunk.length < batchSize) break;
      from += chunk.length;
    }
    return all;
  }, []);

  const safeFetchOptionalTable = useCallback(async (tableNames) => {
    for (const name of tableNames) {
      const normalizedTableKey = String(name || '').trim().toLowerCase();
      if (!normalizedTableKey || missingOptionalTablesRef.current.has(normalizedTableKey)) {
        continue;
      }
      try {
        const { data, error } = await supabase.from(name).select('*').limit(1000);
        if (error) {
          const msg = String(error.message || '').toLowerCase();
          if (
            error.status === 404 ||
            error.status === 400 ||
            msg.includes('not found') ||
            msg.includes('does not exist') ||
            msg.includes('404')
          ) {
            markOptionalTableMissing(normalizedTableKey);
          }
          continue;
        }
        const rows = sanitizeRowsArray(Array.isArray(data) ? data : []);
        if (rows.length > 0) {
          return rows;
        }
      } catch (err) {
        const msg = String(err?.message || '').toLowerCase();
        if (
          !err ||
          err.status === 404 ||
          err.status === 400 ||
          msg.includes('not found') ||
          msg.includes('does not exist')
        ) {
          markOptionalTableMissing(normalizedTableKey);
        }
      }
    }
    return [];
  }, [markOptionalTableMissing]);

  const loadMasterData = useCallback(
    async () => {
      setIsLoadingMaster(true);
      setMasterError('');
      try {
        const rows = await fetchAllRows(MASTER_TABLE);
        setMasterRows(sortByPaidDateDesc(rows));
      } catch (err) {
        setMasterError(err?.message || 'Failed to load sc_master');
      } finally {
        setIsLoadingMaster(false);
      }
    },
    [fetchAllRows]
  );

  useEffect(() => {
    loadMasterData();
  }, [loadMasterData]);

  // Menentukan nama kolom aktual di database, juga saat tabel masih kosong
  const resolveColumnName = async (tableName, keys, sampleRows = []) => {
    if (sampleRows.length > 0) return findColumnName(sampleRows[0], keys);
    for (const key of keys) {
      const { error } = await supabase.from(tableName).select(`"${key}"`).limit(1);
      if (!error) return key;
      if (error.status !== 400) throw error;
    }
    return '';
  };

  // Menyimpan beberapa baris sekaligus. Kolom yang tidak dikenal dicoba dengan nama lain, lalu dilepas
  const insertRows = async (tableName, rows, columnAliases = {}) => {
    let candidates = rows;
    const aliases = Object.fromEntries(Object.entries(columnAliases).map(([key, names]) => [key, [...names]]));
    for (let attempt = 0; attempt < 300; attempt += 1) {
      const { data, error } = await supabase.from(tableName).insert(candidates).select();
      if (!error) return data.length > 0 ? data : candidates;
      const message = String(error.message || '');

      const badColumn = (message.match(/Could not find the '(.+)' column of/i) ||
        message.match(/column "([^"]+)" of relation .* does not exist/i) ||
        [])[1];
      if (badColumn && badColumn in candidates[0]) {
        const names = aliases[badColumn] || [];
        let nextName = names.shift();
        while (nextName && nextName in candidates[0]) nextName = names.shift();
        if (nextName) aliases[nextName] = names;
        candidates = candidates.map((row) =>
          Object.fromEntries(
            Object.entries(row)
              .filter(([key]) => key !== badColumn || nextName)
              .map(([key, value]) => [key === badColumn ? nextName : key, value])
          )
        );
        continue;
      }

      // Primary key tanpa nilai otomatis: isi dengan ID unik
      const emptyColumn = (message.match(/null value in column "([^"]+)"/i) || [])[1];
      const looseName = toLooseKey(emptyColumn);
      if (
        emptyColumn &&
        candidates[0][emptyColumn] === undefined &&
        (looseName === 'id' || /^(sc|servicecharge)?(prorate|payment|master)(calc|calculations?)?id$/.test(looseName))
      ) {
        candidates = candidates.map((row) => ({ ...row, [emptyColumn]: generateUniqueId('SC') }));
        continue;
      }

      // Pesan tipe data dari Postgres hanya menyebut nilainya, jadi cari kolom yang berisi nilai itu
      const badValue = (message.match(/(?:invalid input syntax for type|out of range for type)[^:]*: "(.*)"$/i) || [])[1];
      const columns =
        badValue === undefined
          ? []
          : Object.keys(candidates[0]).filter((key) => candidates.some((row) => String(row[key] ?? '') === badValue));
      throw new Error(
        `${tableName}: ${message}${columns.length > 0 ? ` (column: ${columns.join(' or ')})` : ''}.`.replace(/\.\.$/, '.')
      );
    }
    throw new Error(`Unable to insert into ${tableName}.`);
  };

  // Contoh baris untuk mengetahui nama kolom; jika tabel kosong, nama kolom diambil dari skema API
  const withColumnSample = async (tableName, rows) => {
    if (rows.length > 0) return rows;
    const columns = await fetchTableColumns(tableName);
    return columns ? [Object.fromEntries(columns.map((column) => [column, null]))] : [];
  };

  const fetchSampleRows = async (tableName) => {
    const { data, error } = await supabase.from(tableName).select('*').limit(200);
    if (error) throw new Error(`Could not read ${tableName}: ${error.message}`);
    return withColumnSample(tableName, sanitizeRowsArray(data));
  };

  const openAddMasterModal = async () => {
    const now = new Date();
    setMasterForm({
      masterId: generateUniqueId('SCM'),
      month: now.getMonth() + 1,
      year: String(now.getFullYear()),
      revenue: '',
      revenueSc5: '',
    });
    setFeedbackMessage('');
    setFormError('');
    setIsAddMasterOpen(true);

    formRequestRef.current += 1;
    const requestId = formRequestRef.current;
    setFormSource({ isLoading: true, error: '', payrollRows: [], employeeRows: [] });
    let next;
    try {
      const [payrollRows, employeeRows] = await Promise.all([fetchAllRows(PAYROLL_TABLE), fetchAllRows(EMPLOYEE_TABLE)]);
      next = { isLoading: false, error: '', payrollRows, employeeRows };
    } catch (err) {
      const error = `Could not read ${PAYROLL_TABLE} or ${EMPLOYEE_TABLE}: ${err?.message || 'unknown error'}`;
      next = { isLoading: false, error, payrollRows: [], employeeRows: [] };
    }
    if (requestId === formRequestRef.current) setFormSource(next);
  };

  const formYear = /^20\d{2}$/.test(masterForm?.year || '') ? Number(masterForm.year) : 0;
  const formMonth = masterForm?.month;
  const formRevenue = Number(masterForm?.revenue || 0);
  const formRevenueSc5 = Number(masterForm?.revenueSc5 || 0);
  const calculation = useMemo(() => {
    if (!isAddMasterOpen || !formYear) return null;
    return calculateServiceCharge({
      month: formMonth,
      year: formYear,
      revenue: formRevenue,
      revenueSc5: formRevenueSc5,
      payrollRows: formSource.payrollRows,
      employeeRows: formSource.employeeRows,
      userCompany: getLoggedInUserCompany(currentUser),
    });
  }, [isAddMasterOpen, formMonth, formYear, formRevenue, formRevenueSc5, formSource, currentUser]);

  const samePeriodRows = masterRows.filter(
    (r) => formYear && getMonthIndex(r) === formMonth - 1 && getYearText(r) === String(formYear)
  );

  const updateMoneyField = (field) => (e) => {
    const value = parseMoneyInput(e.target.value);
    if (value !== null) setMasterForm((prev) => ({ ...prev, [field]: value }));
  };

  // Menghapus data yang sempat tersimpan jika proses simpan gagal di tengah jalan
  const rollbackMaster = async (targets) => {
    const failed = [];
    for (const { tableName, column, value } of targets) {
      const { error } = await supabase.from(tableName).delete().eq(column, value);
      // RLS yang menolak hapus tidak memberi error, jadi periksa apakah datanya benar-benar hilang
      const check = error ? null : await supabase.from(tableName).select('*').eq(column, value).limit(1);
      if (error || check.error || check.data.length > 0) failed.push(tableName);
    }
    return failed;
  };

  const handleSubmitMaster = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    setFormError('');
    if (formSource.isLoading || formSource.error) return;
    if (!calculation) {
      setFormError('Year is not valid.');
      return;
    }
    if (!(formRevenue > 0)) {
      setFormError('Revenue must be greater than 0.');
      return;
    }
    if (calculation.staff.length === 0) {
      setFormError(
        calculation.payrollCount === 0
          ? `No ${PAYROLL_TABLE} records found for this Month and Year.`
          : 'No employees in this payroll are eligible for service charge.'
      );
      return;
    }

    setIsSaving(true);
    setFeedbackMessage('');
    const calc = calculation;
    const savedTargets = [];
    try {
      const { masterId } = masterForm;
      const paidMonth = calc.paidDate.getMonth() + 1;
      const paidYear = calc.paidDate.getFullYear();
      const paidDateKey = toDateKey(calc.paidDate);
      const nowIso = new Date().toISOString();
      const userName = getLoggedInUserName(currentUser);
      const company = getLoggedInUserCompany(currentUser);

      // Pastikan semua kolom penghubung tersedia sebelum ada data yang disimpan
      const [paymentSample, prorateSample] = [await fetchSampleRows(DETAIL_TABLE), await fetchSampleRows(PRORATE_TABLE)];
      const masterSample = await withColumnSample(MASTER_TABLE, masterRows);
      const linkColumns = {};
      for (const [tableName, sample] of [
        [MASTER_TABLE, masterSample],
        [PRORATE_TABLE, prorateSample],
        [DETAIL_TABLE, paymentSample],
      ]) {
        linkColumns[tableName] = await resolveColumnName(tableName, DETAIL_MASTER_ID_KEYS, sample);
        if (!linkColumns[tableName]) throw new Error(`No "Service Charge ID" column found in ${tableName}.`);
      }

      const count = (percent) => calc.groups[percent].length;
      const factor = (value) => Number(value.toFixed(6));
      const payrollIds = (list) => list.map((p) => p.payrollId);
      const auditFields = [
        { keys: ['LastEditBy', 'Last Edited By'], value: userName },
        { keys: ['LastEditDate', 'Last Edited Date'], value: nowIso },
        { keys: ['CreatedBy', 'Created By'], value: userName },
        { keys: ['CreatedDate', 'Created Date', 'Created On', 'Created At'], value: nowIso },
        { keys: ['Company', 'CompanyUID', 'Company ID', 'Company Name'], value: company, optional: true },
      ];
      const masterFields = [
        { keys: ['Month', 'Revenue Month'], value: formMonth, kind: 'month' },
        { keys: ['Year', 'Revenue Year'], value: formYear },
        { keys: PAID_DATE_KEYS.concat('Date'), value: paidDateKey },
        { keys: ['Month to be Paid in'], value: paidMonth, kind: 'month', optional: true },
        { keys: ['Year to be Paid in'], value: paidYear, optional: true },
        { keys: ['Revenue'], value: formRevenue },
        { keys: ['Revenue for SC 5%'], value: masterForm.revenueSc5 === '' ? null : masterForm.revenueSc5 },
        { keys: TOTAL_SC10_KEYS, value: calc.totalSc10 },
        { keys: TOTAL_SC5_KEYS, value: calc.totalSc5 },
        { keys: ['Reserved for Loss & Breakage', 'Reserved for Loss and Breakage'], value: calc.lossBreakage },
        { keys: ['Reserved for Employee Development'], value: calc.development },
        {
          keys: ['Distributable (90%)', 'Distributable Service Charge (90%)', 'Distributable Service Charge', 'Distributable'],
          value: calc.distributable,
        },
        { keys: ['Service Charge per Personnel', 'Standard Service Charge per Personnel'], value: calc.perPersonnel },
        { keys: STAFF_COUNT_KEYS[75], value: count(75) },
        { keys: STAFF_COUNT_KEYS[50], value: count(50) },
        { keys: STAFF_COUNT_KEYS[25], value: count(25) },
        {
          keys: ['No. of Prorated', 'No. of Staff Prorated', 'No. of Staff with Prorated Allocation'],
          value: calc.prorated.length,
        },
        { keys: STAFF_COUNT_KEYS.full, value: count(100) },
        ...[75, 50, 25, 100].map((percent) => ({
          keys: [`Staff Payroll IDs with ${percent}%`, `Staff Payroll IDs with ${percent}% Allocation`],
          value: payrollIds(calc.groups[percent]),
          kind: 'list',
        })),
        {
          keys: ['Staff Payroll IDs with Prorated', 'Staff Payroll IDs with Prorated Allocation'],
          value: payrollIds(calc.prorated),
          kind: 'list',
        },
        ...[100, 75, 50, 25].map((percent) => ({
          keys: [`Eligibility Factor ${percent}%`],
          value: factor(count(percent) * SC_RATES[percent]),
        })),
        { keys: ['Eligibility Factor Prorate'], value: factor(calc.prorateFactor) },
        { keys: ['Sum Eligibility Factor'], value: factor(calc.sumFactor), optional: true },
        ...[75, 50, 25].map((percent) => ({ keys: [`${percent}% Allocation`], value: calc.allocations[percent] })),
        { keys: ['100% Allocation'], value: calc.allocations[100], optional: true },
        ...[100, 75, 50, 25].map((percent) => ({
          keys: [`Prorated ${percent}% Allocation`],
          value: calc.proratedAllocations[percent],
        })),
        { keys: ['Total Allocation'], value: calc.totalAllocation, optional: true },
        { keys: ['Distributable Service Charge Final'], value: calc.allocations[100] },
        { keys: ['Full of SC per Person', 'Full SC per Person'], value: calc.standard },
        {
          keys: ['Standard Service Charge per Personnel (Based on Eligibility Factor)'],
          prefix: 'Standard Service Charge per Personnel Based on',
          value: calc.standard,
          optional: true,
        },
        { keys: ['Status'], value: 'Pending Approval' },
        ...auditFields,
      ];

      const optional = (fields) => fields.map((f) => ({ ...f, optional: true }));
      const prorateFieldsOf = (p) => [
        { keys: ['SC Pro Rate Calc ID', 'SC Prorate ID', 'Prorate ID'], value: generateUniqueId('SCR') },
        // Employee ID adalah referensi ke employee_directory, berisi Employee Email dari payroll
        { keys: ['Employee ID'], value: p.email },
        { keys: ['Employee Name', 'Name'], value: p.name },
        { keys: ['Join Date'], value: p.joinDate ? toDateKey(p.joinDate) : null },
        { keys: ['Last Working Date', 'Last Working'], value: p.lastDate ? toDateKey(p.lastDate) : null },
        { keys: ['Months Since Join Date'], value: p.monthsSinceJoin },
        { keys: ['Days Worked', 'No of Days Worked'], value: p.daysWorked },
        { keys: ['Month Days'], value: calc.monthDays },
        { keys: ['Pro Rate %', 'Pro Rate Percentage'], value: SC_RATES[p.percent] },
        { keys: ['Eligibility Factor'], value: factor(p.factor) },
        { keys: ['Allocation'], value: p.amount },
        { keys: ['Recalculate'], value: nowIso },
        ...auditFields,
        ...optional([
          { keys: ['Employee Email', 'Email'], value: p.email },
          { keys: ['Month'], value: formMonth, kind: 'month' },
          { keys: ['Year'], value: formYear },
          { keys: ['Payroll ID'], value: p.payrollId },
        ]),
      ];

      // Month di sc_payment bisa bulan revenue atau bulan pembayaran: ikuti data yang sudah ada
      const usesRevenueMonth = paymentSample.some((payment) => {
        const id = String(getFieldValue(payment, DETAIL_MASTER_ID_KEYS, '')).trim();
        const master = id && masterRows.find((m) => String(getFieldValue(m, MASTER_ID_KEYS, '')).trim() === id);
        return master && getMonthIndex(master) >= 0 && getMonthIndex(payment) === getMonthIndex(master);
      });
      const paymentFieldsOf = (p) => [
        { keys: ['Employee Email', 'Email', 'Employee'], value: p.email },
        { keys: ['Amount'], value: p.amount },
        { keys: ['Month', 'Month Paid', 'Month to be Paid in'], value: usesRevenueMonth ? formMonth : paidMonth, kind: 'month' },
        { keys: ['Year', 'Year Paid', 'Year to be Paid in'], value: usesRevenueMonth ? formYear : paidYear },
        ...optional([
          { keys: ['Service Charge Payment ID', 'SC Payment ID'], value: generateUniqueId('SCP') },
          { keys: ['Rounded Amount'], value: p.amount },
          { keys: ['Service Charge'], value: p.amount },
          { keys: ['Employee ID'], value: { email: p.email, id: p.employeeId }, kind: 'employee' },
          { keys: ['Employee Name', 'Name'], value: p.name },
          { keys: ['Month Paid'], value: paidMonth, kind: 'month' },
          { keys: ['Year Paid'], value: paidYear },
          { keys: PAID_DATE_KEYS, value: paidDateKey },
          { keys: ['Payroll ID'], value: p.payrollId },
          {
            keys: ['CSV Description Month Year'],
            value: `${MONTH_NAMES[paidMonth - 1]} ${String(paidYear).slice(-2)}`,
          },
          ...auditFields,
        ]),
      ];

      const missing = [];
      const save = async (tableName, fieldSets, sample) => {
        const column = linkColumns[tableName];
        const rows = fieldSets.map((fields) => ({ ...mapFieldsToColumns(fields, sample), [column]: masterId }));
        const saved = await insertRows(tableName, rows, sample.length > 0 ? {} : getColumnAliases(fieldSets[0]));
        savedTargets.unshift({ tableName, column, value: masterId });
        const absent = getMissingFields(fieldSets[0], saved[0]);
        if (absent.length > 0) missing.push(`${tableName}: ${absent.join(', ')}`);
      };
      await save(MASTER_TABLE, [masterFields], masterSample);
      if (calc.prorated.length > 0) await save(PRORATE_TABLE, calc.prorated.map(prorateFieldsOf), prorateSample);
      await save(DETAIL_TABLE, calc.staff.map(paymentFieldsOf), paymentSample);

      setIsAddMasterOpen(false);
      setFeedbackMessage(
        `Service Charge ${masterId} created with ${calc.staff.length} payments, total ${formatDetailValue(calc.totalAllocation, 'money')}.` +
          (missing.length > 0 ? ` Not saved because the column does not exist: ${missing.join(' | ')}.` : '')
      );
      await loadMasterData();
    } catch (err) {
      const failed = savedTargets.length > 0 ? await rollbackMaster(savedTargets) : [];
      setFormError(
        `${err?.message || 'Failed to save.'} ${
          failed.length > 0 ? `Partly saved data could not be removed from: ${failed.join(', ')}.` : 'Nothing was saved.'
        }`
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Menutup modal saat area di luar kotak diklik. Klik harus dimulai di luar kotak,
  // agar menyeleksi teks lalu melepas mouse di luar tidak ikut menutup modal
  const outsidePressRef = React.useRef(false);
  const closeOnOutsideClick = (onClose) => ({
    onMouseDown: (e) => {
      outsidePressRef.current = e.target === e.currentTarget;
    },
    onClick: (e) => {
      if (outsidePressRef.current && e.target === e.currentTarget) onClose();
    },
  });

  const loadRelatedData = async (row) => {
    relatedRequestRef.current += 1;
    const requestId = relatedRequestRef.current;
    setRelatedData({ ...EMPTY_RELATED, isLoading: true });
    const masterId = String(getFieldValue(row, MASTER_ID_KEYS, '')).trim();
    const [prorate, payments, employees] = await Promise.allSettled(
      [PRORATE_TABLE, DETAIL_TABLE, EMPLOYEE_TABLE].map((tableName) => fetchAllRows(tableName))
    );
    if (requestId !== relatedRequestRef.current) return;
    const linked = (result) =>
      (result.value || []).filter(
        (r) => masterId && String(getFieldValue(r, DETAIL_MASTER_ID_KEYS, '')).trim() === masterId
      );
    const errorOf = (result, tableName) =>
      result.status === 'rejected' ? `Could not read ${tableName}: ${result.reason?.message || 'unknown error'}` : '';
    setRelatedData({
      isLoading: false,
      prorate: linked(prorate),
      payments: linked(payments),
      employees: employees.value || [],
      prorateError: errorOf(prorate, PRORATE_TABLE),
      paymentsError: errorOf(payments, DETAIL_TABLE),
    });
  };

  const openDetails = (row) => {
    loadRelatedData(row);
    csvRequestRef.current += 1;
    setCsvResult(null);
    setInspectError('');
    setInspectedRow(row);
  };

  const handleApprove = async (row) => {
    if (isSaving) return;
    setIsSaving(true);
    setFeedbackMessage('');
    setInspectError('');
    try {
      const statusColumn = findColumnName(row, STATUS_KEYS);
      if (!statusColumn) throw new Error(`No status column found in ${MASTER_TABLE}.`);
      const hasValue = (k) => row?.[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '';
      const keyColumn = ['id', 'ID', findColumnName(row, DETAIL_MASTER_ID_KEYS)].find((k) => k && hasValue(k));
      if (!keyColumn) throw new Error('This record has no ID, so it cannot be approved.');

      const { data, error } = await supabase
        .from(MASTER_TABLE)
        .update({ [statusColumn]: 'Approved' })
        .eq(keyColumn, row[keyColumn]);
      if (error) throw error;
      // Supabase tidak memberi error jika RLS menolak update, hanya mengembalikan 0 baris
      if (data.length === 0) throw new Error('Status was not changed (check the RLS update policy).');

      const updatedRow = { ...row, [statusColumn]: 'Approved' };
      const isSame = (r) => r && r[keyColumn] === row[keyColumn];
      setMasterRows((prev) => prev.map((r) => (isSame(r) ? updatedRow : r)));
      setInspectedRow((prev) => (isSame(prev) ? updatedRow : prev));
      setFeedbackMessage(`Service Charge ${getFieldValue(row, MASTER_ID_KEYS, '')} approved.`);
    } catch (err) {
      const message = err?.message || 'Failed to approve.';
      setFeedbackMessage(message);
      setInspectError(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadCsv = async (row) => {
    csvRequestRef.current += 1;
    const requestId = csvRequestRef.current;
    const isLatest = () => requestId === csvRequestRef.current;
    setCsvResult({ isLoading: true });
    try {
      if (getMonthIndex(row) < 0 || !getYearText(row)) throw new Error('Month or Year is empty on this record.');
      const [payments, employees, banks, companies] = await Promise.all([
        fetchAllRows(DETAIL_TABLE),
        fetchAllRows(EMPLOYEE_TABLE),
        safeFetchOptionalTable(BANK_TABLE_NAMES),
        safeFetchOptionalTable([COMPANY_TABLE]),
      ]);
      if (!isLatest()) return;
      // Month di sc_master adalah bulan revenue, sedangkan di sc_payment bisa bulan pembayaran.
      // Karena itu periode diambil dari data payment milik Service Charge ini.
      const masterId = String(getFieldValue(row, MASTER_ID_KEYS, '')).trim();
      const periodOf = (r) => `${getMonthIndex(r)}|${getYearText(r)}`;
      const linkedPeriods = payments
        .filter((r) => masterId && String(getFieldValue(r, DETAIL_MASTER_ID_KEYS, '')).trim() === masterId)
        .map(periodOf);
      const periods = new Set(linkedPeriods.length > 0 ? linkedPeriods : [periodOf(row)]);

      const today = new Date();
      const result = buildPaymentCsv({
        masterRow: row,
        paidDate: createPaidDateReader(masterRows)(row),
        paymentRows: payments.filter((r) => periods.has(periodOf(r))),
        employeeRows: employees,
        bankRows: banks,
        companyRows: companies,
        userCompany: getLoggedInUserCompany(currentUser),
        today,
      });
      if (result.count === 0) throw new Error(`No ${DETAIL_TABLE} records found for this Month and Year.`);

      const pad2 = (n) => String(n).padStart(2, '0');
      const fileName = `${pad2(today.getDate())}_${pad2(today.getMonth() + 1)}_${today.getFullYear()}_Official_Service_Charge.csv`;
      downloadTextFile(fileName, result.csv);
      setCsvResult({ ...result, fileName });
    } catch (err) {
      if (isLatest()) setCsvResult({ error: err?.message || 'Failed to create the CSV.' });
    }
  };

  const closeDetails = () => {
    // Batalkan unduhan yang masih diproses
    csvRequestRef.current += 1;
    setCsvResult(null);
    setInspectedRow(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsSaving(true);
    setFeedbackMessage('');
    try {
      const masterRow = deleteTarget.row;
      // Jika kolom Service Charge ID ada tetapi kosong, jangan memakai 'id' agar data lain tidak ikut terhapus
      const masterIdColumn = findColumnName(masterRow, DETAIL_MASTER_ID_KEYS) || 'id';
      const targetMasterId = String(masterRow?.[masterIdColumn] ?? '').trim();
      const isLinked = (r) => String(getFieldValue(r, DETAIL_MASTER_ID_KEYS, '')).trim() === targetMasterId;
      const deletedCounts = { [DETAIL_TABLE]: 0, [PRORATE_TABLE]: 0 };

      if (targetMasterId) {
        // Baca kedua tabel lebih dulu: jika salah satunya gagal, belum ada data yang terhapus
        const childTables = [];
        for (const tableName of [PRORATE_TABLE, DETAIL_TABLE]) {
          let rows;
          try {
            rows = await fetchAllRows(tableName);
          } catch (err) {
            throw new Error(`Nothing was deleted. Could not read ${tableName}: ${err?.message || 'unknown error'}`);
          }
          const linkColumn = rows.length > 0 ? findColumnName(rows[0], DETAIL_MASTER_ID_KEYS) : '';
          if (rows.length > 0 && !linkColumn) {
            throw new Error(`Nothing was deleted. No Service Charge ID column found in ${tableName}.`);
          }
          childTables.push({ tableName, linkColumn, linked: rows.filter(isLinked) });
        }

        for (const { tableName, linkColumn, linked } of childTables) {
          if (linked.length === 0) continue;
          for (const value of new Set(linked.map((r) => r[linkColumn]))) {
            const { error } = await supabase.from(tableName).delete().eq(linkColumn, value);
            if (error) throw new Error(`Failed to delete from ${tableName}: ${error.message}`);
          }
          // Supabase tidak memberi error jika RLS menolak hapus, jadi pastikan datanya benar-benar hilang
          const remaining = (await fetchAllRows(tableName)).filter(isLinked).length;
          if (remaining > 0) {
            throw new Error(
              `${remaining} records in ${tableName} could not be deleted (check the RLS delete policy). The master was kept.`
            );
          }
          deletedCounts[tableName] = linked.length;
        }
      }

      const pkColumn = ['id', 'ID'].find((k) => masterRow?.[k] !== undefined && masterRow[k] !== null && masterRow[k] !== '');
      if (!pkColumn && !targetMasterId) throw new Error('This record has no ID, so it cannot be deleted.');
      const { error: masterDelErr } = await supabase
        .from(MASTER_TABLE)
        .delete()
        .eq(pkColumn || masterIdColumn, masterRow[pkColumn || masterIdColumn]);
      if (masterDelErr) throw masterDelErr;
      const { data: remainingMaster, error: masterCheckErr } = await supabase
        .from(MASTER_TABLE)
        .select('*')
        .eq(pkColumn || masterIdColumn, masterRow[pkColumn || masterIdColumn])
        .limit(1);
      if (masterCheckErr) throw masterCheckErr;
      if (remainingMaster.length > 0) {
        throw new Error(
          `${MASTER_TABLE} could not be deleted (check the RLS delete policy), but its ${DETAIL_TABLE} and ${PRORATE_TABLE} records are already deleted.`
        );
      }
      setFeedbackMessage(
        `Deleted Service Charge ${targetMasterId}, with ${deletedCounts[DETAIL_TABLE]} ${DETAIL_TABLE} and ${deletedCounts[PRORATE_TABLE]} ${PRORATE_TABLE} records.`
      );
      await loadMasterData();
      setDeleteTarget(null);
    } catch (err) {
      setFeedbackMessage(err?.message || 'Failed to delete record.');
      setDeleteTarget(null);
    } finally {
      setIsSaving(false);
    }
  };

  const masterStatusOptions = useMemo(() => {
    const set = new Set();
    masterRows.forEach((r) => {
      const val = getFieldValue(r, STATUS_KEYS, '');
      const safeVal = toSafePrimitiveText(val, '');
      if (safeVal !== '') set.add(safeVal);
    });
    return Array.from(set);
  }, [masterRows]);

  const filteredMasterRows = useMemo(() => {
    const q = masterSearch.trim().toLowerCase();
    return masterRows.filter((r) => {
      const st = String(getFieldValue(r, STATUS_KEYS, '')).trim();
      if (masterStatusFilter !== 'ALL' && st !== masterStatusFilter) return false;
      if (!q) return true;
      return Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q));
    });
  }, [masterRows, masterSearch, masterStatusFilter]);

  const masterTotalPages = useMemo(() => {
    if (masterPageSize === 'ALL') return 1;
    return Math.max(1, Math.ceil(filteredMasterRows.length / masterPageSize));
  }, [filteredMasterRows.length, masterPageSize]);

  const paginatedMasterRows = useMemo(() => {
    if (masterPageSize === 'ALL') return filteredMasterRows;
    const start = (masterPage - 1) * masterPageSize;
    return filteredMasterRows.slice(start, start + masterPageSize);
  }, [filteredMasterRows, masterPage, masterPageSize]);

  return (
    <div className="p-3 sm:p-5 space-y-4 bg-slate-50 min-h-screen text-slate-800 tracking-[0.01em] leading-relaxed">
      {/* Header & Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-normal">Service Charge Management</h1>
          <p className="text-xs text-slate-500 tracking-[0.015em] leading-relaxed mt-0.5">
            Click a row to view its details.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadMasterData()}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
          >
            Refresh
          </button>

          <button
            type="button"
            onClick={openAddMasterModal}
            className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition"
          >
            + Add
          </button>
        </div>
      </div>
            {/* Feedback Banner */}
      {feedbackMessage && (
        <div className="bg-blue-50 border border-blue-200 text-blue-800 rounded-xl px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-2">
          <span>{renderStrictChild(feedbackMessage, '')}</span>
          <button
            type="button"
            onClick={() => setFeedbackMessage('')}
            className="text-blue-600 hover:text-blue-900 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      <div>
        {/* Tabel sc_master */}
        <section
          className="w-full bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col"
        >
          <div className="p-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-normal">Service Charge Master</h2>
              <p className="text-[11px] text-slate-500 tracking-[0.015em]">
                Database source:{' '}
                <span className="font-mono font-semibold tracking-[0.04em]">{MASTER_TABLE}</span> (Sorted by Date to be Paid in, newest first)
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold tracking-[0.02em]">
              {renderStrictChild(filteredMasterRows.length, 0)} rows
            </span>
          </div>

          <div className="p-3 border-b border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={masterSearch}
              onChange={(e) => {
                setMasterSearch(e.target.value);
                setMasterPage(1);
              }}
              placeholder="Search service charge master..."
              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs tracking-[0.015em] focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <select
              value={masterStatusFilter}
              onChange={(e) => {
                setMasterStatusFilter(e.target.value);
                setMasterPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs tracking-[0.015em] focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Status</option>
              {masterStatusOptions.map((st) => (
                <option key={st} value={st}>
                  {renderStrictChild(st, '-')}
                </option>
              ))}
            </select>
          </div>

          {masterError && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border-b border-rose-200">
              {renderStrictChild(masterError, '')}
            </div>
          )}

          <div className="overflow-auto max-h-[62vh] relative">
            <table className="min-w-full text-left border-collapse text-xs tracking-[0.015em]">
              <thead className="bg-slate-100 text-slate-600 uppercase text-[11px] tracking-[0.05em] sticky top-0 z-10">
                <tr>
                  {MASTER_TABLE_COLUMNS.map((col) => (
                    <th
                      key={col.label}
                      className="py-2.5 px-3 font-semibold border-b border-slate-200 whitespace-nowrap"
                    >
                      {col.label}
                    </th>
                  ))}
                  <th className="py-2.5 px-3 font-semibold border-b border-slate-200 whitespace-nowrap text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedMasterRows.length === 0 ? (
                  <tr>
                    <td colSpan={MASTER_TABLE_COLUMNS.length + 1} className="py-8 px-4 text-center text-slate-400">
                      {isLoadingMaster ? 'Loading...' : 'No service charge master records found.'}
                    </td>
                  </tr>
                ) : (
                  paginatedMasterRows.map((row, idx) => {
                    const rowMasterId = String(getFieldValue(row, MASTER_ID_KEYS, '')).trim();
                    return (
                      <tr
                        key={toSafePrimitiveText(row?.id ?? rowMasterId ?? idx, String(idx))}
                        tabIndex={0}
                        onClick={() => openDetails(row)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && e.target === e.currentTarget) openDetails(row);
                        }}
                        className="cursor-pointer transition hover:bg-blue-50 focus:outline-none focus-visible:bg-blue-50"
                      >
                        {MASTER_TABLE_COLUMNS.map((col) => (
                          <td
                            key={col.label}
                            className="py-2.5 px-3 whitespace-nowrap text-slate-700 font-medium tracking-[0.015em]"
                          >
                            {renderStrictChild(
                              renderSafeCellContent(findColumnName(row, col.keys) || col.label, row),
                              '-'
                            )}
                          </td>
                        ))}
                        <td className="py-2.5 px-3 whitespace-nowrap text-right">
                          {!isApprovedRow(row) && (
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleApprove(row);
                              }}
                              className="mr-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold tracking-[0.02em] bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition disabled:opacity-50"
                            >
                              Approve
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget({ row });
                            }}
                            className="px-2.5 py-1 rounded-md text-[11px] font-semibold tracking-[0.02em] bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="p-2.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
            <label className="flex items-center gap-1.5 text-slate-600">
              <span>Rows:</span>
              <select
                value={masterPageSize}
                onChange={(e) => {
                  const val = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value);
                  setMasterPageSize(val);
                  setMasterPage(1);
                }}
                className="px-1.5 py-0.5 rounded border border-slate-300 bg-white text-xs"
              >
                <option value={7}>7</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value="ALL">All</option>
              </select>
            </label>

            {masterPageSize !== 'ALL' && masterTotalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={masterPage <= 1}
                  onClick={() => setMasterPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded border border-slate-300 bg-white disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="px-1.5 font-semibold">
                  {renderStrictChild(masterPage, 1)} / {renderStrictChild(masterTotalPages, 1)}
                </span>
                <button
                  type="button"
                  disabled={masterPage >= masterTotalPages}
                  onClick={() => setMasterPage((p) => Math.min(masterTotalPages, p + 1))}
                  className="px-2.5 py-1 rounded border border-slate-300 bg-white disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Modal Tambah Service Charge Master */}
      {isAddMasterOpen && masterForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Add Service Charge Master</h3>
              <button
                type="button"
                onClick={() => setIsAddMasterOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitMaster} className="flex flex-col min-h-0 text-xs">
              <div className="p-5 space-y-3.5 overflow-y-auto">
                <label className="block">
                  <span className="block font-semibold text-slate-700 mb-1">Service Charge ID (Locked)</span>
                  <input type="text" readOnly value={masterForm.masterId} className={`${LOCKED_INPUT_CLASS} font-mono tracking-[0.06em]`} />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="block font-semibold text-slate-700 mb-1">Month</span>
                    <select
                      value={masterForm.month}
                      onChange={(e) => setMasterForm((prev) => ({ ...prev, month: Number(e.target.value) }))}
                      className={INPUT_CLASS}
                    >
                      {MONTH_NAMES.map((name, index) => (
                        <option key={name} value={index + 1}>
                          {name[0] + name.slice(1).toLowerCase()}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="block font-semibold text-slate-700 mb-1">Year</span>
                    <input
                      type="number"
                      required
                      min="2000"
                      max="2099"
                      value={masterForm.year}
                      onChange={(e) => setMasterForm((prev) => ({ ...prev, year: e.target.value }))}
                      className={INPUT_CLASS}
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="block font-semibold text-slate-700 mb-1">Date to be Paid in (Automatic)</span>
                  <input
                    type="text"
                    readOnly
                    value={calculation ? formatDetailValue(toDateKey(calculation.paidDate), 'date') : '-'}
                    className={LOCKED_INPUT_CLASS}
                  />
                </label>

                {[
                  { field: 'revenue', label: 'Revenue', required: true },
                  { field: 'revenueSc5', label: 'Revenue for SC 5%', required: false },
                ].map(({ field, label, required }) => (
                  <label key={field} className="block">
                    <span className="block font-semibold text-slate-700 mb-1">{label}</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      required={required}
                      placeholder="0"
                      value={masterForm[field] === '' ? '' : masterForm[field].toLocaleString('en-US')}
                      onChange={updateMoneyField(field)}
                      className={INPUT_CLASS}
                    />
                  </label>
                ))}

                <label className="block">
                  <span className="block font-semibold text-slate-700 mb-1">Status (Locked)</span>
                  <input type="text" readOnly value="Pending Approval" className={LOCKED_INPUT_CLASS} />
                </label>

                {samePeriodRows.length > 0 && (
                  <div className="p-2.5 rounded-lg text-orange-800 bg-orange-50 border border-orange-200">
                    A Service Charge for this Month and Year already exists ({samePeriodRows.length}). Saving another one
                    can cause double payment.
                  </div>
                )}
                {formSource.isLoading && <div className="text-slate-400">Loading payroll...</div>}
                {calculation && !formSource.isLoading && !formSource.error && (
                  <>
                    {calculation.warnings.map((warning) => (
                      <div
                        key={warning}
                        className="p-2.5 rounded-lg text-orange-800 bg-orange-50 border border-orange-200 break-words"
                      >
                        {warning}
                      </div>
                    ))}
                    <CalculationSummary calculation={calculation} />
                  </>
                )}
              </div>

              {(formSource.error || formError) && (
                <div className="px-5 py-2.5 text-rose-700 bg-rose-50 border-t border-rose-200">
                  {formSource.error || formError}
                </div>
              )}
              <div className="px-5 py-3.5 flex items-center justify-end gap-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddMasterOpen(false)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving || formSource.isLoading || Boolean(formSource.error)}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Baris */}
      {inspectedRow && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" {...closeOnOutsideClick(closeDetails)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">Record Details</h3>
                <StatusBadge statusValue={getFieldValue(inspectedRow, STATUS_KEYS, '-')} />
                {!isApprovedRow(inspectedRow) && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleApprove(inspectedRow)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {isSaving ? 'Saving...' : 'Approval'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={Boolean(csvResult?.isLoading)}
                  onClick={() => handleDownloadCsv(inspectedRow)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold disabled:opacity-50"
                >
                  {csvResult?.isLoading ? 'Preparing...' : 'Download CSV'}
                </button>
              </div>
              <button
                type="button"
                onClick={closeDetails}
                className="text-slate-400 hover:text-slate-700 font-bold"
              >
                ✕
              </button>
            </div>
            {csvResult?.error && (
              <div className="px-5 py-2.5 text-xs text-rose-700 bg-rose-50 border-b border-rose-200">
                {csvResult.error}
              </div>
            )}
            {csvResult?.fileName && (
              <div className="px-5 py-2.5 text-xs border-b border-slate-200 space-y-1.5 max-h-[35vh] overflow-y-auto shrink-0">
                <div className="font-semibold text-slate-700">
                  Downloaded {csvResult.fileName}: {csvResult.count} payments, total{' '}
                  {formatDetailValue(csvResult.total, 'money')}
                </div>
                {csvResult.warnings.map((warning) => (
                  <div
                    key={warning}
                    className="p-2.5 rounded-lg text-orange-800 bg-orange-50 border border-orange-200 break-words"
                  >
                    {warning}
                  </div>
                ))}
              </div>
            )}
            {inspectError && (
              <div className="px-5 py-2.5 text-xs text-rose-700 bg-rose-50 border-b border-rose-200">{inspectError}</div>
            )}
            <MasterDetails row={inspectedRow} related={relatedData} readDate={createPaidDateReader(masterRows)} />
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-sm p-5 space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900">Confirm Delete</h3>
            <p className="text-slate-600">
              {`Delete Service Charge ${toSafePrimitiveText(
                getFieldValue(deleteTarget.row, MASTER_ID_KEYS, ''),
                ''
              )}? All ${DETAIL_TABLE} and ${PRORATE_TABLE} records with the same Service Charge ID will also be deleted. This cannot be undone.`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-50"
              >
                {isSaving ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ServiceCharge(props) {
  return (
    <ServiceChargeErrorBoundary>
      <ServiceChargeContent currentUser={props?.currentUser || null} />
    </ServiceChargeErrorBoundary>
  );
}