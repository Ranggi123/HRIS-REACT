import React, { useState, useEffect, useCallback, useMemo } from 'react';

// Konfigurasi koneksi REST Supabase sesuai proyek Anda
const DEFAULT_SUPABASE_URL = 'https://lfexpyqmjfkymvbacweo.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxmZXhweXFtamZreW12YmFjd2VvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA2MzA3OTEsImV4cCI6MjEwNjIwNjc5MX0._e53PLDxsbN0aYM1mqSxLkVGnS0X85D9FYBvb1sQIWY';

const MASTER_TABLE = 'sc_master';
const DETAIL_TABLE = 'sc_payment';
const PRORATE_TABLE = 'sc_prorate';
const EMPLOYEE_TABLE = 'employee_directory';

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

const PAYMENT_ID_KEYS = [
  'SC Payment ID',
  'sc_payment_id',
  'Service Charge Payment ID',
  'service_charge_payment_id',
  'payroll id',
  'payroll_id',
];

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
function getLoggedInUserCompany(propUser) {
  let sessionUser = propUser;
  if (!sessionUser || typeof sessionUser !== 'object') {
    try {
      const rawSession = window.localStorage.getItem('hris_session_data');
      if (rawSession) {
        const parsed = JSON.parse(rawSession);
        sessionUser = parsed?.user || parsed?.profile || parsed;
      }
    } catch {
      // Abaikan jika localStorage tidak dapat diakses
    }
  }
  return String(getFieldValue(sessionUser, COMPANY_KEYS, '')).trim();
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
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
      }).format(num);
    }
    return String(value);
  };

  // Helper untuk mengecek apakah kolom merupakan kode/ID agar diberi spasi antar karakter yang nyaman dibaca
const isCodeOrIdColumn = (colName) => {
  const c = String(colName || '').toLowerCase();
  return c.includes('id') || c.includes('code') || c.includes('email');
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

// Membuat pembaca Date to be Paid in. Format 12/28/2026 hanya dipakai jika datanya membuktikan demikian,
// selain itu dibaca dd/mm/yyyy.
function createPaidDateReader(rows) {
  const slashPattern = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/;
  const rawOf = (row) => String(getFieldValue(row, PAID_DATE_KEYS, '')).trim();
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
      `${fromOthers.length} payments (${formatCellValue('amount', otherTotal)}) have the same Month and Year but a different Service Charge ID.`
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

// Susunan Record Details untuk Service Charge Master, urut dari atas ke bawah
const DETAIL_SECTIONS_TOP = [
  [
    { label: 'DATE', keys: ['Date'], type: 'date', hideIfMissing: true },
    { label: 'Revenue Month', keys: ['Month', 'Revenue Month'], type: 'month' },
    { label: 'Revenue Year', keys: ['Year', 'Revenue Year'] },
    { label: 'Date to be Paid', keys: PAID_DATE_KEYS, type: 'paidDate' },
    { label: 'Revenue', type: 'money' },
    { label: 'Total Service Charge', type: 'money' },
    {
      label: 'Reserved for Loss & Breakage',
      keys: ['Reserved for Loss & Breakage', 'Reserved for Loss and Breakage'],
      type: 'money',
    },
    { label: 'Reserved for Employee Development', type: 'money' },
    {
      label: 'Distributable Service Charge (90%)',
      type: 'money',
      // Total Service Charge dikurangi 10%
      compute: (row) => getDetailNumber(row, ['Total Service Charge']) * 0.9,
    },
    {
      label: 'Standard Service Charge per Personnel',
      keys: ['Service Charge per Personnel', 'Standard Service Charge per Personnel'],
      type: 'money',
    },
    {
      label: 'Standard Service Charge per Personnel (Based on Eligibility Factor)',
      prefix: 'Standard Service Charge per Personnel Based on',
      type: 'money',
    },
  ],
  [
    {
      label: 'No of All Staff With Full SC',
      keys: STAFF_COUNT_KEYS.full,
      extra: (row) =>
        getDetailNumber(row, ['Full of SC per Person', 'Full SC per Person']) *
        getDetailNumber(row, STAFF_COUNT_KEYS.full),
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
    { label: '100% Allocation', type: 'money' },
    { label: '75% Allocation', type: 'money' },
    { label: '50% Allocation', type: 'money' },
    { label: '25% Allocation', type: 'money' },
    { label: 'Prorated 100% Allocation', type: 'money' },
    { label: 'Prorated 75% Allocation', type: 'money' },
    { label: 'Prorated 50% Allocation', type: 'money' },
    { label: 'Prorated 25% Allocation', type: 'money' },
    { label: 'Total Allocation', type: 'money', isTotal: true },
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
  if (field.prefix) return columns.find((c) => toLooseKey(c).startsWith(toLooseKey(field.prefix))) || '';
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
    <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4">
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

  const renderEmployee = (row) => {
    const refs = [EMAIL_KEYS, ['Employee ID'], ['Employee']].map((keys) => String(getFieldValue(row, keys, '')).trim());
    const employee = refs.map((ref) => ref && directory.get(ref.toLowerCase())).find(Boolean);
    const name = String(
      getFieldValue(employee, EMPLOYEE_NAME_KEYS, '') || getFieldValue(row, ['Employee Name'], '') || refs.find(Boolean) || '-'
    );
    return <EmployeeCell name={name} photo={String(getFieldValue(employee, EMPLOYEE_PHOTO_KEYS, ''))} />;
  };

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
                    className={`py-2 px-3 font-semibold border-b border-slate-200 whitespace-nowrap ${
                      col.isNumber ? 'text-right' : 'text-left'
                    }`}
                  >
                    {col.label}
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
                rows.map((row, index) => (
                  <tr key={toSafePrimitiveText(row?.id, `row-${index}`)}>
                    {columns.map((col) => (
                      <td
                        key={col.label}
                        className={`py-1.5 px-3 whitespace-nowrap text-slate-700 ${col.isNumber ? 'text-right' : ''}`}
                      >
                        {col.isEmployee
                          ? renderEmployee(row)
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

// Menghitung seluruh komponen gaji, tunjangan, BPJS, PPh 21/TER, THR, Service Charge, dan Take Home Pay
function computeServiceChargeForEmployee(emp, masterDateStr, monthNum, yearNum, lookupTables) {
  const {
    bpjsRows = [],
    thrDatesRows = [],
    thrPaymentsRows = [],
    serviceChargeRows = [],
    incomeTaxRows = [],
  } = lookupTables;

  const empEmail = String(getFieldValue(emp, ['email', 'Email', 'Employee work email', 'work_email'], '')).trim();
  const empId = String(getFieldValue(emp, ['employee id', 'employee_id', 'Employee ID', 'id'], '')).trim();
  const empName = String(getFieldValue(emp, ['name', 'Name', 'full_name', 'fullname'], '')).trim();
  const empStatus = String(getFieldValue(emp, ['status', 'Status'], 'Active')).trim();
  const empType = String(getFieldValue(emp, ['Employee Type', 'employee_type', 'type'], '')).trim();
  const nationality = String(getFieldValue(emp, ['Nationality', 'nationality'], 'Indonesian')).trim();
  const religion = String(getFieldValue(emp, ['Religion', 'religion'], '')).trim();
  const jobGrade = String(getFieldValue(emp, ['Job Grade', 'job_grade'], '')).trim();
  const eligibleServiceCharge = getFieldValue(emp, ['Eligible for Service Charge?', 'eligible_for_service_charge'], '');
  const bpjsTkStatus = String(
    getFieldValue(emp, ['BPJS Ketenagakerjaan Status', 'bpjs_ketenagakerjaan_status', 'bpjs_tk_status'], '')
  ).trim();
  const bpjsKesStatus = String(
    getFieldValue(emp, ['BPJS Kesehatan Status', 'bpjs_kesehatan_status', 'bpjs_kes_status'], '')
  ).trim();
  const terCategory = String(getFieldValue(emp, ['TER', 'ter', 'TER Category', 'Jenis TER'], '')).trim();
  const rawTaxAllowanceFlag = String(getFieldValue(emp, ['Tax Allowance?', 'tax_allowance', 'Tax Allowance'], '')).trim().toLowerCase();
  const taxAllowanceFlag = rawTaxAllowanceFlag === 'true' || rawTaxAllowanceFlag === 'yes' || rawTaxAllowanceFlag === '1';

  const joinDate = parseDateValue(getFieldValue(emp, ['Join Date', 'join_date', 'joindate'], ''));
  const lastWorkingDate = parseDateValue(getFieldValue(emp, ['Last Working Date', 'last_working_date'], ''));
  const rawMonthsSinceJoinField = getFieldValue(emp, ['Months Since Join Date', 'months_since_join_date'], '');
  const hasMonthsSinceJoinField =
    rawMonthsSinceJoinField !== null &&
    rawMonthsSinceJoinField !== undefined &&
    String(rawMonthsSinceJoinField).trim() !== '';
  const monthsSinceJoinRaw = parseNumericFlexible(rawMonthsSinceJoinField, 0);
  const monthsSinceJoin = hasMonthsSinceJoinField
    ? monthsSinceJoinRaw
    : joinDate
      ? Math.max(0, (yearNum - joinDate.getFullYear()) * 12 + (monthNum - (joinDate.getMonth() + 1)))
      : 1;
  const daysWorked1stMonth = parseNumericFlexible(
    getFieldValue(emp, ['No of days worked on 1st Month', 'no_of_days_worked_on_1st_month'], 0),
    0
  );

  const rawBasicSalaryField = getFieldValue(emp, ['Basic Salary', 'basic_salary'], '');
  const isBasicSalaryBlank =
    rawBasicSalaryField === null ||
    rawBasicSalaryField === undefined ||
    String(rawBasicSalaryField).trim() === '';
  const baseBasicSalary = parseNumericFlexible(rawBasicSalaryField, 0);
  const proratedBasic1stMonth = parseNumericFlexible(
    getFieldValue(emp, ['Prorated Basic Salary 1st Month', 'prorated_basic_salary_1st_month'], baseBasicSalary),
    baseBasicSalary
  );
  const basicSalaryLastMonth = parseNumericFlexible(
    getFieldValue(emp, ['Basic Salary Last Month', 'basic_salary_last_month'], baseBasicSalary),
    baseBasicSalary
  );
  const baseTravelAllow = parseNumericFlexible(
    getFieldValue(emp, ['Travel & Communication Allowance', 'travel_communication_allowance'], 0),
    0
  );
  const baseMealAllow = parseNumericFlexible(getFieldValue(emp, ['Meal Allowance', 'meal_allowance'], 0), 0);
  const otherAllowances = parseNumericFlexible(getFieldValue(emp, ['Other Allowances', 'other_allowances'], 0), 0);
  const basePositionAllow = parseNumericFlexible(
    getFieldValue(emp, ['Position Allowance', 'position_allowance'], 0),
    0
  );
  const bonus = parseNumericFlexible(getFieldValue(emp, ['Bonus', 'bonus'], 0), 0);

  const now = new Date();
  const curMonth = now.getMonth() + 1;
  const curYear = now.getFullYear();
  const masterDate = parseDateValue(masterDateStr) || now;
  const prevMonthDays = getDaysInMonth(masterDate.getFullYear(), masterDate.getMonth() - 1);
  const rawJoinedAfterCutoff = getFieldValue(emp, ['Joined after Cutoff Date?', 'joined_after_cutoff'], '');
  const joinedAfterCutoff =
    String(rawJoinedAfterCutoff).trim() !== ''
      ? ['true', 'yes', '1'].includes(String(rawJoinedAfterCutoff).trim().toLowerCase())
      : Boolean(
          joinDate &&
            joinDate.getDate() > 20 &&
            joinDate.getMonth() + 1 === curMonth &&
            joinDate.getFullYear() === curYear
        );

  let basicSalary = 0;
  const statusLower = empStatus.toLowerCase();
  if (statusLower === 'active') {
    if (monthsSinceJoin > 0) {
      basicSalary = baseBasicSalary;
    } else if (joinDate && joinDate.getMonth() + 1 === curMonth && joinDate.getDate() > 20) {
      basicSalary = 0;
    } else {
      basicSalary = proratedBasic1stMonth > 0 ? proratedBasic1stMonth : baseBasicSalary;
    }
  } else if (statusLower.includes('off-boarding') || statusLower.includes('off boarding')) {
    if (lastWorkingDate) {
      const lwdMonth = lastWorkingDate.getMonth() + 1;
      const lwdDay = lastWorkingDate.getDate();
      if (lwdMonth === curMonth && lwdDay <= 20) {
        basicSalary = basicSalaryLastMonth;
      } else if ((lwdMonth < curMonth || (lwdMonth === 12 && curMonth === 1)) && lwdDay > 20) {
        basicSalary = basicSalaryLastMonth;
      } else if (lwdMonth === curMonth && lwdDay > 20) {
        basicSalary = baseBasicSalary;
      } else if (lwdMonth > curMonth) {
        basicSalary = baseBasicSalary;
      } else {
        basicSalary = 0;
      }
    }
  }

  let travelAllowance = 0;
  if (statusLower === 'active') {
    if (monthsSinceJoin > 0) {
      travelAllowance = baseTravelAllow;
    } else if (joinDate && joinDate.getMonth() + 1 === curMonth && joinDate.getDate() > 20) {
      travelAllowance = 0;
    } else {
      travelAllowance = prevMonthDays ? (baseTravelAllow / prevMonthDays) * daysWorked1stMonth : 0;
    }
  } else if ((statusLower.includes('off-boarding') || statusLower.includes('off boarding')) && lastWorkingDate) {
    const lwdMonth = lastWorkingDate.getMonth() + 1;
    const lwdDay = lastWorkingDate.getDate();
    if (lwdMonth === curMonth && lwdDay <= 20) {
      travelAllowance = prevMonthDays ? (baseTravelAllow / prevMonthDays) * (lwdDay + prevMonthDays - 20) : 0;
    } else if (lwdMonth < curMonth && lwdDay > 20) {
      travelAllowance = prevMonthDays ? (baseTravelAllow / prevMonthDays) * (lwdDay - 20) : 0;
    } else if (lwdMonth === curMonth && lwdDay > 20) {
      travelAllowance = baseTravelAllow;
    } else if (lwdMonth > curMonth) {
      travelAllowance = baseTravelAllow;
    }
  }

  let mealAllowance = 0;
  if (statusLower === 'active') {
    if (monthsSinceJoin > 0) {
      mealAllowance = baseMealAllow;
    } else if (joinDate && joinDate.getMonth() + 1 === curMonth && joinDate.getDate() > 20) {
      mealAllowance = 0;
    } else {
      mealAllowance = prevMonthDays ? (baseMealAllow * daysWorked1stMonth) / prevMonthDays : 0;
    }
  } else if ((statusLower.includes('off-boarding') || statusLower.includes('off boarding')) && lastWorkingDate) {
    const lwdMonth = lastWorkingDate.getMonth() + 1;
    const lwdDay = lastWorkingDate.getDate();
    if (lwdMonth === curMonth && lwdDay <= 20) {
      mealAllowance = prevMonthDays ? (baseMealAllow * (lwdDay + prevMonthDays - 20)) / prevMonthDays : 0;
    } else if (lwdMonth < curMonth && lwdDay > 20) {
      mealAllowance = prevMonthDays ? (baseMealAllow * (lwdDay - 20)) / prevMonthDays : 0;
    } else if (lwdMonth === curMonth && lwdDay > 20) {
      mealAllowance = baseMealAllow;
    } else if (lwdMonth > curMonth) {
      mealAllowance = baseMealAllow;
    }
  }

  let daysUntilResign = 0;
  if (lastWorkingDate) {
    const lwdYear = lastWorkingDate.getFullYear();
    const lwdMonth = lastWorkingDate.getMonth() + 1;
    const lwdDay = lastWorkingDate.getDate();
    const lwdMonthDays = getDaysInMonth(lwdYear, lastWorkingDate.getMonth());
    if (lwdYear === curYear && lwdMonth === curMonth && lwdDay < 20) {
      daysUntilResign = lwdDay + lwdMonthDays - 20;
    } else if (lwdYear === curYear && lwdMonth === curMonth - 1 && lwdDay > 20) {
      daysUntilResign = lwdDay - 20;
    }
  }

  let dayServiceCharge = 0;
  if (lastWorkingDate) {
    const lwdMonthDays = getDaysInMonth(lastWorkingDate.getFullYear(), lastWorkingDate.getMonth());
    if (
      lastWorkingDate.getFullYear() === yearNum &&
      lastWorkingDate.getMonth() + 1 === monthNum &&
      lastWorkingDate.getDate() !== lwdMonthDays
    ) {
      dayServiceCharge = lastWorkingDate.getDate();
    } else if (monthsSinceJoin <= 1 && joinDate) {
      const joinMonthDays = getDaysInMonth(joinDate.getFullYear(), joinDate.getMonth());
      dayServiceCharge = joinMonthDays - joinDate.getDate() + 1;
    }
  } else if (monthsSinceJoin <= 1 && joinDate) {
    const joinMonthDays = getDaysInMonth(joinDate.getFullYear(), joinDate.getMonth());
    dayServiceCharge = joinMonthDays - joinDate.getDate() + 1;
  }

  const matchedSc = serviceChargeRows.find((r) => {
    const rEmail = String(getFieldValue(r, ['Employee Email', 'employee_email', 'email'], '')).trim().toLowerCase();
    const rMonth = Number(getFieldValue(r, ['Month', 'month'], 0));
    const rYear = Number(getFieldValue(r, ['Year', 'year'], 0));
    return rEmail === empEmail.toLowerCase() && rMonth === monthNum && rYear === yearNum;
  });
  const serviceCharge = matchedSc
    ? parseNumericFlexible(getFieldValue(matchedSc, ['Rounded Amount', 'rounded_amount', 'amount'], 0), 0)
    : 0;

  const getBpjsRule = (bpjsName) => {
    const targetNorm = bpjsName.toLowerCase().trim();
    return (
      bpjsRows.find((r) => {
        const rYear = parseNumericFlexible(getFieldValue(r, ['Year', 'year'], 0), 0);
        const rName = String(getFieldValue(r, ['BPJS Name', 'bpjs_name', 'name'], '')).trim().toLowerCase();
        return rYear === yearNum && (rName === targetNorm || rName.includes(targetNorm.split(' ')[0].toLowerCase()));
      }) || {}
    );
  };

  const calcBpjsAmount = (bpjsName, sideKey, applyMaxCap, allowEmptyString) => {
    if (joinedAfterCutoff) return 0;
    const rule = getBpjsRule(bpjsName);
    const minVal = parseNumericFlexible(getFieldValue(rule, ['Minimum', 'minimum'], 0), 0);
    const rawMax = getFieldValue(rule, ['Maximum', 'maximum'], '');
    const maxVal =
      rawMax !== null && rawMax !== undefined && String(rawMax).trim() !== ''
        ? parseNumericFlexible(rawMax, Infinity)
        : Infinity;
    const pct = parseNumericFlexible(
      getFieldValue(rule, [sideKey, sideKey.toLowerCase().replace(/[^a-z0-9]/g, '_')], 0),
      0
    );

    if (bpjsName === 'JHT (Jaminan Hari Tua)') {
      if (!(bpjsTkStatus.toLowerCase() === 'active' && empType.toLowerCase() !== 'dw contract')) {
        return allowEmptyString ? '' : 0;
      }
      const base = basicSalary <= minVal ? minVal : basicSalary;
      return (base * pct) / 100;
    }
    if (bpjsName === 'JP (Jaminan Pensiun)') {
      if (!(bpjsTkStatus.toLowerCase() === 'active' && nationality.toLowerCase() === 'indonesian' && empType.toLowerCase() !== 'dw contract')) {
        return allowEmptyString ? '' : 0;
      }
      let base = basicSalary;
      if (basicSalary <= minVal) base = minVal;
      else if (applyMaxCap && basicSalary >= maxVal) base = maxVal;
      return (base * pct) / 100;
    }
    if (bpjsName === 'BPJS Health/Jaminan Kesehatan') {
      if (bpjsKesStatus.toLowerCase() !== 'active') return allowEmptyString ? '' : 0;
      let base = basicSalary;
      if (basicSalary <= minVal) base = minVal;
      else if (applyMaxCap && basicSalary >= maxVal) base = maxVal;
      return (base * pct) / 100;
    }
    if (bpjsTkStatus.toLowerCase() !== 'active') return allowEmptyString ? '' : 0;
    const base = basicSalary <= minVal ? minVal : basicSalary;
    return (base * pct) / 100;
  };

  const jhtEmployeeRaw = calcBpjsAmount('JHT (Jaminan Hari Tua)', 'Employee %', false, true);
  const jpEmployeeRaw = calcBpjsAmount('JP (Jaminan Pensiun)', 'Employee %', true, true);
  const bpjsHealthEmpRaw = calcBpjsAmount('BPJS Health/Jaminan Kesehatan', 'Employee %', true, true);

  const jhtCompanyRaw = calcBpjsAmount('JHT (Jaminan Hari Tua)', 'Company %', false, true);
  const jpCompanyRaw = calcBpjsAmount('JP (Jaminan Pensiun)', 'Company %', true, true);
  const bpjsHealthCompRaw = calcBpjsAmount('BPJS Health/Jaminan Kesehatan', 'Company %', true, true);
  const jkmRaw = calcBpjsAmount('JKM (Jaminan Kematian)', 'Company %', false, true);
  const jkkRaw = calcBpjsAmount('JKK (Jaminan Kecelakaan Kerja)', 'Company %', false, true);

  const jhtEmployee = Number(jhtEmployeeRaw) || 0;
  const jpEmployee = Number(jpEmployeeRaw) || 0;
  const bpjsHealthEmp = Number(bpjsHealthEmpRaw) || 0;
  const bpjsHealthComp = Number(bpjsHealthCompRaw) || 0;
  const jkm = Number(jkmRaw) || 0;
  const jkk = Number(jkkRaw) || 0;

  const matchedThrDate = thrDatesRows.find((r) => {
    const rMonth = parseNumericFlexible(getFieldValue(r, ['Month', 'month'], 0), 0);
    const rYear = parseNumericFlexible(getFieldValue(r, ['Year', 'year'], 0), 0);
    const rRel = String(getFieldValue(r, ['Religion', 'religion'], '')).trim().toLowerCase();
    const rSt = String(getFieldValue(r, ['Status', 'status'], '')).trim().toLowerCase();
    return rMonth === monthNum && rYear === yearNum && rRel === religion.toLowerCase() && rSt === 'approved';
  });
  let thrAmount = '';
  if (matchedThrDate) {
    const matchedThrPay = thrPaymentsRows.find((r) => {
      const rEmail = String(getFieldValue(r, ['Employee Email', 'employee_email', 'email'], '')).trim().toLowerCase();
      const rYear = parseNumericFlexible(getFieldValue(r, ['Year', 'year'], 0), 0);
      return rEmail === empEmail.toLowerCase() && rYear === yearNum;
    });
    thrAmount = matchedThrPay ? parseNumericFlexible(getFieldValue(matchedThrPay, ['Amount', 'amount'], 0), 0) : 0;
  }

  // Position Allowance: "" when condition does not match, numeric when matched
  let positionAllowance = '';
  if (
    (statusLower.includes('off-boarding') || statusLower.includes('off boarding')) &&
    lastWorkingDate &&
    lastWorkingDate.getMonth() + 1 === curMonth
  ) {
    const lwdDays = getDaysInMonth(lastWorkingDate.getFullYear(), lastWorkingDate.getMonth());
    positionAllowance = lwdDays ? (basePositionAllow / lwdDays) * lastWorkingDate.getDate() : 0;
  } else if (statusLower === 'active' && monthsSinceJoin === 1 && joinDate) {
    const joinDays = getDaysInMonth(joinDate.getFullYear(), joinDate.getMonth());
    positionAllowance = joinDays ? (basePositionAllow / joinDays) * daysWorked1stMonth : 0;
  } else if (statusLower === 'active' && monthsSinceJoin > 1) {
    positionAllowance = basePositionAllow;
  }
  const positionAllowanceNum = Number(positionAllowance) || 0;

  const netAmount = basicSalary + mealAllowance + travelAllowance + serviceCharge + jkk + jkm + bpjsHealthComp;
  const matchedTax = incomeTaxRows.find((r) => {
    const jenis = String(getFieldValue(r, ['Jenis TER', 'jenis_ter', 'ter'], '')).trim().toLowerCase();
    const fromVal = parseNumericFlexible(getFieldValue(r, ['From', 'from'], -Infinity), -Infinity);
    const rawTo = getFieldValue(r, ['To', 'to'], '');
    const toVal =
      rawTo !== null && rawTo !== undefined && String(rawTo).trim() !== ''
        ? parseNumericFlexible(rawTo, Infinity)
        : Infinity;
    return jenis === terCategory.toLowerCase() && fromVal <= netAmount && toVal >= netAmount;
  });
  const terArt21 = matchedTax
    ? parseNumericFlexible(getFieldValue(matchedTax, ['Percentage', 'percentage'], 0), 0)
    : 0;
  // Normalisasi persentase TER jika disimpan dalam bentuk angka persen (misalnya 5 -> 0.05) maupun desimal (0.05)
  const terRateFactor = terArt21 > 1 ? terArt21 / 100 : terArt21;
  const grossUpCalc = terRateFactor > 0 && terRateFactor < 1 ? netAmount / (1 - terRateFactor) : netAmount;
  // Income Tax Art. 21 = [Gross Up Calculation] * [TER Art. 21]
  const incomeTaxArt21 = grossUpCalc * terRateFactor;
  const taxAllowance = taxAllowanceFlag ? incomeTaxArt21 : 0;

  const thrNum = Number(thrAmount) || 0;
  const totalBruto =
    basicSalary + serviceCharge + travelAllowance + mealAllowance + thrNum + bonus + otherAllowances + bpjsHealthComp;

  // Total Gross Income: IF(ISNOTBLANK([Basic Salary]), ... , "")
  const totalGrossIncome = !isBasicSalaryBlank
    ? basicSalary +
      mealAllowance +
      travelAllowance +
      otherAllowances +
      taxAllowance +
      positionAllowanceNum -
      (jpEmployee + jhtEmployee + bpjsHealthEmp + incomeTaxArt21)
    : '';

  const takeHomePay =
    basicSalary +
    serviceCharge +
    mealAllowance +
    travelAllowance +
    otherAllowances +
    taxAllowance +
    positionAllowanceNum -
    (jpEmployee + jhtEmployee + bpjsHealthEmp + incomeTaxArt21);

  const jpRule = getBpjsRule('JP (Jaminan Pensiun)');
  const jpMin = parseNumericFlexible(getFieldValue(jpRule, ['Minimum', 'minimum'], 0), 0);
  const rawJpMax = getFieldValue(jpRule, ['Maximum', 'maximum'], '');
  const jpMax =
    rawJpMax !== null && rawJpMax !== undefined && String(rawJpMax).trim() !== ''
      ? parseNumericFlexible(rawJpMax, Infinity)
      : Infinity;
  let bpjsTkRate = 0;
  if (!joinedAfterCutoff) {
    if (basicSalary <= jpMin) bpjsTkRate = jpMin;
    else if (basicSalary >= jpMax) bpjsTkRate = jpMax;
    else bpjsTkRate = basicSalary;
  }

  const kesRule = getBpjsRule('BPJS Health/Jaminan Kesehatan');
  const kesMin = parseNumericFlexible(getFieldValue(kesRule, ['Minimum', 'minimum'], 0), 0);
  const rawKesMax = getFieldValue(kesRule, ['Maximum', 'maximum'], '');
  const kesMax =
    rawKesMax !== null && rawKesMax !== undefined && String(rawKesMax).trim() !== ''
      ? parseNumericFlexible(rawKesMax, Infinity)
      : Infinity;
  let bpjsKesRate = 0;
  if (!joinedAfterCutoff) {
    if (basicSalary <= kesMin) bpjsKesRate = kesMin;
    else if (basicSalary >= kesMax) bpjsKesRate = kesMax;
    else bpjsKesRate = basicSalary;
  }

  return {
    'Employee Email': empEmail,
    'Employee ID': empId,
    'Employee Name': empName,
    'Employee Status': empStatus,
    Company: String(getFieldValue(emp, COMPANY_KEYS, '')).trim(),
    Date: masterDateStr,
    Month: monthNum,
    Year: yearNum,
    'Basic Salary': basicSalary,
    'Travel & Communication Allowance': travelAllowance,
    'Meal Allowance': mealAllowance,
    'Other Allowances': otherAllowances,
    'Months Since Join Date': monthsSinceJoin,
    'Days in Month Until Resign Date': daysUntilResign,
    'Day Service Charge': dayServiceCharge,
    'Service Charge': serviceCharge,
    'JHT Employee': jhtEmployeeRaw,
    'JP Employee': jpEmployeeRaw,
    'BPJS Health/Jaminan Kesehatan Employee': bpjsHealthEmpRaw,
    'Income Tax Art. 21': incomeTaxArt21,
    'TAKE HOME PAY': takeHomePay,
    'JHT Company': jhtCompanyRaw,
    'JP Company': jpCompanyRaw,
    'BPJS Health/Jaminan Kesehatan Company': bpjsHealthCompRaw,
    'JKM (Jaminan Kematian)': jkmRaw,
    'JKK (Jaminan Kecelakaan Kerja)': jkkRaw,
    'Religious Holiday Allowance/THR': thrAmount,
    'Total Gross Income': totalGrossIncome,
    'TER Category': terCategory,
    'TER Art. 21': terArt21,
    'Tax Allowance': taxAllowance,
    'Position Allowance': positionAllowance,
    'Total Bruto': totalBruto,
    'BPJS Ketenagakerjaan Rate': bpjsTkRate,
    'BPJS Kesehatan Rate': bpjsKesRate,
    'Net Amount': netAmount,
    'Gross Up Calculation': grossUpCalc,
    'Job Grade': jobGrade,
    'Eligible for Service Charge?': eligibleServiceCharge,
  };
}

function ServiceChargeContent({ currentUser = null }) {
  const [masterRows, setMasterRows] = useState([]);
  const [detailRows, setDetailRows] = useState([]);
  const [selectedMasterRow, setSelectedMasterRow] = useState(null);

  const [isLoadingMaster, setIsLoadingMaster] = useState(false);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [masterError, setMasterError] = useState('');
  const [detailError, setDetailError] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');

  // Mode tampilan default: 'stacked' (atas-bawah / ke bawah) atau 'split' (berdampingan kiri-kanan)
  const [viewMode, setViewMode] = useState('stacked');
  const [masterSearch, setMasterSearch] = useState('');
  const [masterStatusFilter, setMasterStatusFilter] = useState('ALL');

  const [masterPage, setMasterPage] = useState(1);
  const [masterPageSize, setMasterPageSize] = useState(3);
  const [detailPage, setDetailPage] = useState(1);
  const [detailPageSize, setDetailPageSize] = useState(50);

  const [isAddMasterOpen, setIsAddMasterOpen] = useState(false);
  const [inspectedRow, setInspectedRow] = useState(null);
  const [isInspectingMaster, setIsInspectingMaster] = useState(false);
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

  const monthBounds = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const pad2 = (n) => String(n).padStart(2, '0');
    const lastDay = getDaysInMonth(year, now.getMonth());
    const minDate = `${year}-${pad2(month)}-01`;
    const maxDate = `${year}-${pad2(month)}-${pad2(lastDay)}`;
    const todayStr = `${year}-${pad2(month)}-${pad2(now.getDate())}`;
    return { year, month, minDate, maxDate, todayStr };
  }, []);

  const [masterForm, setMasterForm] = useState(() => ({
    masterId: generateUniqueId('SCM'),
    month: monthBounds.month,
    year: monthBounds.year,
    status: 'Pending',
    date: monthBounds.todayStr,
  }));

  const selectedMasterId = useMemo(() => {
    if (!selectedMasterRow) return '';
    return String(getFieldValue(selectedMasterRow, MASTER_ID_KEYS, '')).trim();
  }, [selectedMasterRow]);

  // Disimpan di ref agar klik baris tidak memuat ulang seluruh tabel master
  const selectedMasterIdRef = React.useRef('');
  selectedMasterIdRef.current = selectedMasterId;
  const detailRequestRef = React.useRef(0);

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
    async (keepSelectedId = '') => {
      setIsLoadingMaster(true);
      setMasterError('');
      try {
        const rows = await fetchAllRows(MASTER_TABLE);
        const sorted = sortByPaidDateDesc(rows);
        setMasterRows(sorted);

        if (sorted.length > 0) {
          const targetId = keepSelectedId || selectedMasterIdRef.current;
          const matched = targetId
            ? sorted.find((r) => String(getFieldValue(r, MASTER_ID_KEYS, '')).trim() === targetId)
            : null;
          setSelectedMasterRow(matched || sorted[0]);
        } else {
          setSelectedMasterRow(null);
        }
      } catch (err) {
        setMasterError(err?.message || 'Failed to load sc_master');
      } finally {
        setIsLoadingMaster(false);
      }
    },
    [fetchAllRows]
  );

  const loadDetailData = useCallback(
    async (masterId) => {
      // Hanya hasil dari klik terakhir yang ditampilkan
      detailRequestRef.current += 1;
      const requestId = detailRequestRef.current;
      const isLatest = () => requestId === detailRequestRef.current;
      setDetailRows([]);
      if (!masterId) {
        setIsLoadingDetail(false);
        return;
      }
      setIsLoadingDetail(true);
      setDetailError('');
      try {
        const allPayments = await fetchAllRows(DETAIL_TABLE);
        const filtered = allPayments.filter(
          (r) => String(getFieldValue(r, DETAIL_MASTER_ID_KEYS, '')).trim() === String(masterId).trim()
        );
        const sorted = sortByPaidDateDesc(filtered);
        if (isLatest()) setDetailRows(sorted);
      } catch (err) {
        if (isLatest()) setDetailError(err?.message || 'Failed to load service charge records');
      } finally {
        if (isLatest()) setIsLoadingDetail(false);
      }
    },
    [fetchAllRows]
  );

  useEffect(() => {
    loadMasterData();
  }, [loadMasterData]);

  useEffect(() => {
    loadDetailData(selectedMasterId);
    setDetailPage(1);
  }, [selectedMasterId, loadDetailData]);

  const alignPayloadToSchema = (payload, sampleRows = []) => {
    const sampleKeys = sampleRows.length > 0 ? Object.keys(sampleRows[0]) : [];
    if (sampleKeys.length === 0) return payload;
    const aligned = {};
    for (const [k, v] of Object.entries(payload)) {
      const exact = sampleKeys.find((sk) => sk === k);
      if (exact) {
        aligned[exact] = v;
        continue;
      }
      const norm = k.toLowerCase().replace(/[\s_-]/g, '');
      const fuzzy = sampleKeys.find((sk) => sk.toLowerCase().replace(/[\s_-]/g, '') === norm);
      if (fuzzy) {
        aligned[fuzzy] = v;
      }
    }
    return Object.keys(aligned).length > 0 ? aligned : payload;
  };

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

  const insertWithColumnFallback = async (tableName, rowPayload, sampleRows = []) => {
    let candidate = alignPayloadToSchema(rowPayload, sampleRows);
    for (let attempt = 0; attempt <= Object.keys(rowPayload).length; attempt += 1) {
      const { data, error } = await supabase.from(tableName).insert([candidate]).select();
      if (!error) return Array.isArray(data) && data.length > 0 ? data[0] : candidate;
      const msg = String(error.message || '');
      const colMatch = msg.match(/column "([^"]+)"/i) || msg.match(/'([^']+)' column/i);
      if (colMatch && colMatch[1]) {
        const badCol = colMatch[1];
        const nextCandidate = { ...candidate };
        for (const key of Object.keys(nextCandidate)) {
          if (key === badCol || key.toLowerCase() === badCol.toLowerCase()) {
            delete nextCandidate[key];
          }
        }
        // Error bukan karena kolom tidak dikenal: tampilkan error aslinya
        if (Object.keys(nextCandidate).length === Object.keys(candidate).length) throw error;
        candidate = nextCandidate;
        continue;
      }
      throw error;
    }
    throw new Error(`Unable to insert into ${tableName} after aligning columns.`);
  };

  const openAddMasterModal = () => {
    setMasterForm({
      masterId: generateUniqueId('SCM'),
      month: monthBounds.month,
      year: monthBounds.year,
      status: 'Pending',
      date: monthBounds.todayStr,
    });
    setFeedbackMessage('');
    setIsAddMasterOpen(true);
  };

  const handleSubmitMaster = async (e) => {
    e.preventDefault();
    if (!masterForm.date || masterForm.date < monthBounds.minDate || masterForm.date > monthBounds.maxDate) {
      setFeedbackMessage(`Date must be within the current month (${monthBounds.minDate} to ${monthBounds.maxDate}).`);
      return;
    }

    setIsSaving(true);
    setFeedbackMessage('');
    try {
      const masterIdValue = masterForm.masterId;
      // Pastikan kolom penghubung tersedia sebelum ada data yang disimpan
      let paymentSample = await safeFetchOptionalTable([DETAIL_TABLE]);
      const masterIdColumn = await resolveColumnName(MASTER_TABLE, DETAIL_MASTER_ID_KEYS, masterRows);
      const detailMasterIdColumn = await resolveColumnName(DETAIL_TABLE, DETAIL_MASTER_ID_KEYS, paymentSample);
      const paymentIdColumn = await resolveColumnName(DETAIL_TABLE, PAYMENT_ID_KEYS, paymentSample);
      if (!detailMasterIdColumn) {
        throw new Error(`No master ID column found in ${DETAIL_TABLE} (e.g. "Service Charge ID").`);
      }

      const rawMasterPayload = {
        ...(masterIdColumn ? { [masterIdColumn]: masterIdValue } : {}),
        Month: masterForm.month,
        Year: masterForm.year,
        status: 'Pending',
        Date: masterForm.date,
        'Created On': new Date().toISOString(),
      };

      const insertedMaster = await insertWithColumnFallback(MASTER_TABLE, rawMasterPayload, masterRows);
      const finalMasterId =
        String(getFieldValue(insertedMaster, MASTER_ID_KEYS, masterIdValue)).trim() || masterIdValue;

      const userCompany = getLoggedInUserCompany(currentUser).toLowerCase();
      const allEmployees = await fetchAllRows(EMPLOYEE_TABLE);
      const eligibleEmployees = allEmployees.filter((emp) => {
        const st = String(getFieldValue(emp, ['status', 'Status'], '')).trim().toLowerCase();
        const isEligibleStatus = st === 'active' || st === 'off-boarding' || st === 'off boarding';
        if (!isEligibleStatus) return false;
        if (!userCompany) return true;
        const empCompany = String(getFieldValue(emp, COMPANY_KEYS, '')).trim().toLowerCase();
        return empCompany === userCompany;
      });

      const [bpjsRows, thrDatesRows, thrPaymentsRows, serviceChargeRows, incomeTaxRows] = await Promise.all([
        safeFetchOptionalTable(['bpjs', 'BPJS']),
        safeFetchOptionalTable(['thr_dates', 'THR Dates']),
        safeFetchOptionalTable(['thr_payments', 'THR Payments']),
        safeFetchOptionalTable(['service_charge_payments', 'Service Charge Payments']),
        safeFetchOptionalTable(['income_tax', 'INCOME_TAX']),
      ]);

      const createdAtNow = new Date().toISOString();

      for (const emp of eligibleEmployees) {
        const computed = computeServiceChargeForEmployee(
          emp,
          masterForm.date,
          masterForm.month,
          masterForm.year,
          { bpjsRows, thrDatesRows, thrPaymentsRows, serviceChargeRows, incomeTaxRows }
        );
        const detailPayload = {
          [detailMasterIdColumn]: finalMasterId,
          ...(paymentIdColumn ? { [paymentIdColumn]: generateUniqueId('SCP') } : {}),
          ...computed,
          Amount: computed['Service Charge'],
          'Created On': createdAtNow,
        };
        const insertedPayment = await insertWithColumnFallback(DETAIL_TABLE, detailPayload, paymentSample);
        if (paymentSample.length === 0) paymentSample = [insertedPayment];
      }

      setIsAddMasterOpen(false);
      setFeedbackMessage(
        `Service Charge Master (${finalMasterId}) created with ${eligibleEmployees.length} employee service charge records.`
      );
      await loadMasterData(finalMasterId);
      await loadDetailData(finalMasterId);
    } catch (err) {
      setFeedbackMessage(err?.message || 'Failed to create service charge master and records.');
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

  const openDetails = (row, isMaster) => {
    if (isMaster) loadRelatedData(row);
    csvRequestRef.current += 1;
    setCsvResult(null);
    setInspectError('');
    setIsInspectingMaster(isMaster);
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
      setSelectedMasterRow((prev) => (isSame(prev) ? updatedRow : prev));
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
      if (deleteTarget.type === 'master') {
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
        setFeedbackMessage(
          `Deleted Service Charge ${targetMasterId}, with ${deletedCounts[DETAIL_TABLE]} ${DETAIL_TABLE} and ${deletedCounts[PRORATE_TABLE]} ${PRORATE_TABLE} records.`
        );
        await loadMasterData('');
      } else if (deleteTarget.type === 'detail') {
        const rowId = deleteTarget.row?.id ?? deleteTarget.row?.ID;
        const payId = getFieldValue(deleteTarget.row, PAYMENT_ID_KEYS, '');
        if (rowId !== undefined && rowId !== null) {
          const { error } = await supabase.from(DETAIL_TABLE).delete().eq('id', rowId);
          if (error) throw error;
        } else if (payId) {
          const { error } = await supabase.from(DETAIL_TABLE).delete().eq(findColumnName(deleteTarget.row, PAYMENT_ID_KEYS), payId);
          if (error) throw error;
        }
        setFeedbackMessage('Deleted service charge record.');
        await loadDetailData(selectedMasterId);
      }
      setDeleteTarget(null);
    } catch (err) {
      setFeedbackMessage(err?.message || 'Failed to delete record.');
      setDeleteTarget(null);
      loadDetailData(selectedMasterId);
    } finally {
      setIsSaving(false);
    }
  };

  const detailColumns = useMemo(() => {
    if (detailRows.length === 0) {
      return [
        'SC Payment ID',
        'Service Charge ID',
        'Date to be Paid in',
        'Employee Name',
        'Employee Email',
        'Employee Status',
        'Day Service Charge',
        'Service Charge',
      ];
    }
    const keys = Object.keys(detailRows[0]).filter((k) => k !== 'id' && k !== 'ID');
    return keys.length > 0 ? keys : ['SC Payment ID', 'Employee Name', 'Service Charge'];
  }, [detailRows]);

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

  const detailTotalPages = useMemo(() => {
    if (detailPageSize === 'ALL') return 1;
    return Math.max(1, Math.ceil(detailRows.length / detailPageSize));
  }, [detailRows.length, detailPageSize]);

  const paginatedMasterRows = useMemo(() => {
    if (masterPageSize === 'ALL') return filteredMasterRows;
    const start = (masterPage - 1) * masterPageSize;
    return filteredMasterRows.slice(start, start + masterPageSize);
  }, [filteredMasterRows, masterPage, masterPageSize]);

  const paginatedDetailRows = useMemo(() => {
    if (detailPageSize === 'ALL') return detailRows;
    const start = (detailPage - 1) * detailPageSize;
    return detailRows.slice(start, start + detailPageSize);
  }, [detailRows, detailPage, detailPageSize]);

  return (
    <div className="p-3 sm:p-5 space-y-4 bg-slate-50 min-h-screen text-slate-800 tracking-[0.01em] leading-relaxed">
      {/* Header & Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-normal">Service Charge Management</h1>
          <p className="text-xs text-slate-500 tracking-[0.015em] leading-relaxed mt-0.5">
            Select a row from{' '}
            <span className="font-mono font-semibold text-slate-700 tracking-[0.04em] px-1">
              {MASTER_TABLE}
            </span>{' '}
            to view matching{' '}
            <span className="font-mono font-semibold text-slate-700 tracking-[0.04em] px-1">
              Service Charge ID
            </span>{' '}
            records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Tombol switch tampilan Split / Stacked (icon saja) */}
          <div
            className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5"
            role="group"
            aria-label="Layout view switcher"
          >
            <button
              type="button"
              onClick={() => setViewMode('split')}
              title="Split View"
              aria-label="Split View"
              className={`p-1.5 rounded-md transition ${
                viewMode === 'split' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <line x1="12" y1="4" x2="12" y2="20" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('stacked')}
              title="Stacked View"
              aria-label="Stacked View"
              className={`p-1.5 rounded-md transition ${
                viewMode === 'stacked' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="4" width="18" height="7" rx="1.5" />
                <rect x="3" y="13" width="18" height="7" rx="1.5" />
              </svg>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              loadMasterData(selectedMasterId);
              if (selectedMasterId) loadDetailData(selectedMasterId);
            }}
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

      {/* Area Utama Dua Tabel */}
      <div className={viewMode === 'split' ? 'grid grid-cols-1 lg:grid-cols-12 gap-4 items-start' : 'space-y-4'}>
        {/* TABEL 1: sc_master */}
        <section
          className={`${
            viewMode === 'split' ? 'lg:col-span-5' : 'w-full'
          } bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col`}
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
                    const isSelected = Boolean(rowMasterId && rowMasterId === selectedMasterId);
                    return (
                      <tr
                        key={toSafePrimitiveText(row?.id ?? rowMasterId ?? idx, String(idx))}
                        onClick={() => setSelectedMasterRow(row)}
                        className={`cursor-pointer transition ${
                          isSelected ? 'bg-blue-50/90 hover:bg-blue-100/70' : 'hover:bg-slate-50'
                        }`}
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
                              openDetails(row, true);
                            }}
                            className="mr-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold tracking-[0.02em] bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition"
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget({ type: 'master', row });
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
                <option value={3}>3</option>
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

        {/* TABEL 2: Detail sc_payment berdasarkan Service Charge ID yang dipilih */}
        <section
          className={`${
            viewMode === 'split' ? 'lg:col-span-7' : 'w-full'
          } bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col`}
        >
          <div className="p-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-normal">Service Charge Payment</h2>
              <p className="text-[11px] text-slate-500 tracking-[0.015em] flex flex-wrap items-center gap-1.5 mt-0.5">
                <span>
                  Filtered by <span className="font-semibold">Service Charge ID</span>:
                </span>
                <span className="font-mono font-semibold text-blue-700 bg-blue-50 border border-blue-200/80 px-2 py-0.5 rounded tracking-[0.06em]">
                  {renderStrictChild(selectedMasterId, '-')}
                </span>
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold tracking-[0.02em]">
              {renderStrictChild(detailRows.length, 0)} rows
            </span>
          </div>

          {!selectedMasterId ? (
            <div className="py-12 px-4 text-center text-xs sm:text-sm text-slate-400">
              Select a service charge master row to view matching records.
            </div>
          ) : (
            <>
              {detailError && (
                <div className="p-3 text-xs text-rose-700 bg-rose-50 border-b border-rose-200">
                  {renderStrictChild(detailError, '')}
                </div>
              )}

              <div className="overflow-auto max-h-[62vh] relative">
                <table className="min-w-full text-left border-collapse text-xs tracking-[0.015em]">
                  <thead className="bg-slate-100 text-slate-600 uppercase text-[11px] tracking-[0.05em] sticky top-0 z-10">
                    <tr>
                      {detailColumns.map((col) => (
                        <th
                          key={col}
                          className="py-2.5 px-3 font-semibold border-b border-slate-200 whitespace-nowrap"
                        >
                          {renderStrictChild(col, '-')}
                        </th>
                      ))}
                      <th className="py-2.5 px-3 font-semibold border-b border-slate-200 whitespace-nowrap text-right">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedDetailRows.length === 0 ? (
                      <tr>
                        <td colSpan={detailColumns.length + 1} className="py-8 px-4 text-center text-slate-400">
                          {isLoadingDetail ? 'Loading...' : 'No service charge records found for this Service Charge ID.'}
                        </td>
                      </tr>
                    ) : (
                      paginatedDetailRows.map((row, idx) => (
                        <tr
                          key={toSafePrimitiveText(row?.id ?? idx, String(idx))}
                          onClick={() => openDetails(row, false)}
                          className="cursor-pointer hover:bg-slate-50 transition"
                        >
                          {detailColumns.map((col) => {
                            const isIdCol = isCodeOrIdColumn(col);
                            return (
                              <td
                                key={col}
                                className={`py-2.5 px-3 whitespace-nowrap text-slate-700 font-medium ${
                                  isIdCol ? 'font-mono tracking-[0.05em]' : 'tracking-[0.015em]'
                                }`}
                              >
                                {renderStrictChild(renderSafeCellContent(col, row), '-')}
                              </td>
                            );
                          })}
                          <td className="py-2.5 px-3 whitespace-nowrap text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteTarget({ type: 'detail', row });
                              }}
                              className="px-2.5 py-1 rounded-md text-[11px] font-semibold tracking-[0.02em] bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="p-2.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
                <label className="flex items-center gap-1.5 text-slate-600">
                  <span>Rows:</span>
                  <select
                    value={detailPageSize}
                    onChange={(e) => {
                      const val = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value);
                      setDetailPageSize(val);
                      setDetailPage(1);
                    }}
                    className="px-1.5 py-0.5 rounded border border-slate-300 bg-white text-xs"
                  >
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                    <option value="ALL">All</option>
                  </select>
                </label>

                {detailPageSize !== 'ALL' && detailTotalPages > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={detailPage <= 1}
                      onClick={() => setDetailPage((p) => Math.max(1, p - 1))}
                      className="px-2.5 py-1 rounded border border-slate-300 bg-white disabled:opacity-40"
                    >
                      Prev
                    </button>
                    <span className="px-1.5 font-semibold">
                      {renderStrictChild(detailPage, 1)} / {renderStrictChild(detailTotalPages, 1)}
                    </span>
                    <button
                      type="button"
                      disabled={detailPage >= detailTotalPages}
                      onClick={() => setDetailPage((p) => Math.min(detailTotalPages, p + 1))}
                      className="px-2.5 py-1 rounded border border-slate-300 bg-white disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Modal Tambah Service Charge Master */}
      {isAddMasterOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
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

            <form onSubmit={handleSubmitMaster} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Service Charge ID (Locked)</label>
                <input
                  type="text"
                  readOnly
                  value={masterForm.masterId}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-100 font-mono tracking-[0.06em] text-slate-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Month (Locked)</label>
                  <input
                    type="number"
                    readOnly
                    value={masterForm.month}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-700"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Year (Locked)</label>
                  <input
                    type="number"
                    readOnly
                    value={masterForm.year}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-700"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Date (Current Month Only)</label>
                <input
                  type="date"
                  required
                  min={monthBounds.minDate}
                  max={monthBounds.maxDate}
                  value={masterForm.date}
                  onChange={(e) => setMasterForm((prev) => ({ ...prev, date: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status (Locked)</label>
                <input
                  type="text"
                  readOnly
                  value={masterForm.status}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-700"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddMasterOpen(false)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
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
                {isInspectingMaster && (
                  <>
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
                  </>
                )}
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
                  {formatCellValue('amount', csvResult.total)}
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
            {isInspectingMaster ? (
              <MasterDetails row={inspectedRow} related={relatedData} readDate={createPaidDateReader(masterRows)} />
            ) : (
              <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {Object.entries(inspectedRow)
                  .filter(
                    ([key, val]) =>
                      !React.isValidElement(val) &&
                      !isRawReactElementLike(val) &&
                      key !== '$$typeof' &&
                      key !== '_owner' &&
                      key !== '_store' &&
                      key !== '_self' &&
                      key !== '_source'
                  )
                  .map(([key, val]) => {
                    const safeDisplay = renderSafeModalValue(key, val);
                    return (
                      <div key={key} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                        <div className="text-[11px] font-semibold text-slate-500">
                          {renderStrictChild(key, '-')}
                        </div>
                        <div className="mt-0.5 font-medium text-slate-800 break-words">
                          {React.isValidElement(safeDisplay)
                            ? safeDisplay
                            : renderStrictChild(safeDisplay, '-')}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-sm p-5 space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900">Confirm Delete</h3>
            <p className="text-slate-600">
              {deleteTarget.type === 'master'
                ? `Delete Service Charge ${toSafePrimitiveText(
                    getFieldValue(deleteTarget.row, MASTER_ID_KEYS, ''),
                    ''
                  )}? All ${DETAIL_TABLE} and ${PRORATE_TABLE} records with the same Service Charge ID will also be deleted. This cannot be undone.`
                : 'Are you sure you want to delete this service charge record? This cannot be undone.'}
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