import React, { useState, useEffect, useCallback, useMemo } from 'react';

// Konfigurasi koneksi REST Supabase sesuai proyek Anda
const DEFAULT_SUPABASE_URL = 'https://lfexpyqmjfkymvbacweo.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxmZXhweXFtamZreW12YmFjd2VvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA2MzA3OTEsImV4cCI6MjEwNjIwNjc5MX0._e53PLDxsbN0aYM1mqSxLkVGnS0X85D9FYBvb1sQIWY';

const MASTER_TABLE = 'payroll_master';
const DETAIL_TABLE = 'payroll';
const EMPLOYEE_TABLE = 'employee_directory';

const MASTER_ID_KEYS = [
  'Payrol Master ID',
  'Payroll Master ID',
  'payrol_master_id',
  'payroll_master_id',
  'payrolmasterid',
  'payrollmasterid',
  'master_id',
  'id',
];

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

const ROLE_KEYS = [
  'role',
  'user_role',
  'role_name',
  'system_role',
  'access_role',
  'access_level',
  'user_level',
  'user_type',
];

// Hak akses user yang sedang login, dibaca dari props lalu sesi (hris_session_data)
function isSuperAdminUser(propUser) {
  const candidates = [propUser];
  try {
    const parsed = JSON.parse(window.localStorage.getItem('hris_session_data') || 'null');
    candidates.push(parsed?.user, parsed?.profile, parsed);
  } catch {
    // Abaikan jika localStorage tidak dapat diakses
  }
  for (const user of candidates) {
    const roles = ROLE_KEYS.map((key) => getFieldValue(user, [key], ''))
      .flat()
      .map((role) =>
        String(role?.name ?? role)
          .toLowerCase()
          .replace(/[^a-z]/g, '')
      )
      // 'authenticated' dan 'anon' adalah role bawaan Supabase, bukan role aplikasi
      .filter((role) => role && role !== 'authenticated' && role !== 'anon');
    if (roles.length > 0) return roles.includes('superadmin');
  }
  return false;
}

function isPendingPayroll(masterRow) {
  return (
    String(getFieldValue(masterRow, ['status'], ''))
      .trim()
      .toLowerCase() === 'pending'
  );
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
    const dt = new Date(parseInt(dmyMatch[3], 10), parseInt(dmyMatch[2], 10) - 1, parseInt(dmyMatch[1], 10));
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
    lowerKey.includes('salary') ||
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
    lowerKey.includes('net amount') ||
    lowerKey.includes('total payroll');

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
      orderColumn: null,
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
          if (state.orderColumn) {
            params.set('order', `${state.orderColumn}.asc`);
          }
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
          // Jangan pernah mengubah seluruh tabel tanpa filter
          if (state.filters.length === 0) {
            return { data: null, error: { message: 'Update requires a filter' } };
          }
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
        if (state.mode === 'delete') {
          return execute();
        }
        return builder;
      },
      insert(rows) {
        state.mode = 'insert';
        state.payload = rows;
        return builder;
      },
      order(column) {
        state.orderColumn = column;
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

// Membuat ID unik untuk Payrol Master ID maupun payroll id
function generateUniqueId(prefix = 'PR') {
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
    return val.map((item, index) => <React.Fragment key={index}>{renderStrictChild(item, '')}</React.Fragment>);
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

// Error boundary around Payroll UI to catch unexpected child object errors gracefully
class PayrollErrorBoundary extends React.Component {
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

const CREATED_ON_KEYS = ['Created On', 'created on', 'created_on', 'created_at', 'Created At'];
const MONTHS_LONG_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
const MONTHS_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const SLASH_DATE_PATTERN =
  /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[,\sT]+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*(AM|PM)?)?/i;

// Tanggal seperti 05/06/2026 bisa berarti 5 Juni atau 6 Mei. Urutannya disimpulkan dari
// nilai lain di kolom yang sama (angka > 12 pasti hari); bila tidak ada petunjuk, dd/mm/yyyy.
function isDayFirstColumn(values) {
  let monthFirstSeen = false;
  for (const val of values) {
    const match = String(val ?? '')
      .trim()
      .match(SLASH_DATE_PATTERN);
    if (match) {
      if (Number(match[1]) > 12) return true;
      if (Number(match[2]) > 12) monthFirstSeen = true;
    }
  }
  return !monthFirstSeen;
}

function parseTableDate(val, dayFirst = true) {
  if (val === null || val === undefined || val === '') return null;
  const str = String(val).trim();
  const slash = str.match(SLASH_DATE_PATTERN);
  if (slash) {
    const day = Number(dayFirst ? slash[1] : slash[2]);
    const month = Number(dayFirst ? slash[2] : slash[1]);
    let hour = Number(slash[4] || 0);
    if (slash[7]) hour = (hour % 12) + (slash[7].toUpperCase() === 'PM' ? 12 : 0);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return new Date(Number(slash[3]), month - 1, day, hour, Number(slash[5] || 0), Number(slash[6] || 0));
  }
  // Tanggal tanpa jam dibaca sebagai waktu lokal agar tidak bergeser satu hari
  return parseDateValue(/^\d{4}-\d{2}-\d{2}$/.test(str) ? `${str}T00:00:00` : val);
}

function pad2(num) {
  return String(num).padStart(2, '0');
}

// 30 Desember 2026
function formatDateLongId(val, dayFirst) {
  const d = parseTableDate(val, dayFirst);
  if (!d) return toSafePrimitiveText(val, '-');
  return `${pad2(d.getDate())} ${MONTHS_LONG_ID[d.getMonth()]} ${d.getFullYear()}`;
}

// 30 Des 2026 15:44
function formatDateTimeShortId(val, dayFirst) {
  const d = parseTableDate(val, dayFirst);
  if (!d) return toSafePrimitiveText(val, '-');
  const time = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  return `${pad2(d.getDate())} ${MONTHS_SHORT_ID[d.getMonth()]} ${d.getFullYear()} ${time}`;
}

function getDateColumnKind(col) {
  const name = String(col || '')
    .toLowerCase()
    .replace(/[\s_-]/g, '');
  if (name === 'date') return 'date';
  if (name === 'createdon' || name === 'createdat') return 'datetime';
  return '';
}

// Mengembalikan fungsi (kolom) => apakah tanggal di kolom itu berformat dd/mm
function createDayFirstLookup(rows) {
  const cache = new Map();
  return (col) => {
    if (!cache.has(col)) cache.set(col, isDayFirstColumn(rows.map((r) => getFieldValue(r, [col], ''))));
    return cache.get(col);
  };
}

function formatDateColumn(col, val, isDayFirst) {
  return getDateColumnKind(col) === 'date'
    ? formatDateLongId(val, isDayFirst(col))
    : formatDateTimeShortId(val, isDayFirst(col));
}

// Record terbaru di atas
function sortByCreatedOnDesc(rows) {
  const read = (row) => getFieldValue(row, CREATED_ON_KEYS, '');
  const dayFirst = isDayFirstColumn(rows.map(read));
  const time = (row) => parseTableDate(read(row), dayFirst)?.getTime() ?? 0;
  return [...rows].sort((a, b) => time(b) - time(a));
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

// ---------------------------------------------------------------------------
// Payroll Expenses: ringkasan biaya per departemen di halaman detail
// ---------------------------------------------------------------------------

// Kolom payroll yang dijumlahkan. Ganti ke 'Total Bruto' bila ingin memakai angka bruto.
const EXPENSE_AMOUNT_COLUMN = 'TAKE HOME PAY';

const TOTAL_EMPLOYEE_COLUMN = 'Total Employee';
const TOTAL_EXPENSE_COLUMN = 'Total Expense';

const DEPARTMENT_KEYS = ['Department', 'Department Name', 'Dept', 'Departemen', 'Division', 'Divisi'];

const PHOTO_KEYS = [
  'Photo',
  'Employee Photo',
  'Profile Photo',
  'Photo URL',
  'Image',
  'Employee Image',
  'Picture',
  'Avatar',
  'Avatar URL',
];

// Urutan di sini adalah urutan tampil
const EXPENSE_CATEGORIES = [
  { key: 'admin', label: 'Admin & General Expense', pattern: /admin|general|a\s*&\s*g/i },
  { key: 'hr', label: 'Human Resources Expense', pattern: /human\s*(resource|capital)|\bhrd?\b/i },
  { key: 'finance', label: 'Finance & Accounting Expenses', pattern: /financ|account/i },
  { key: 'sales', label: 'Sales & Marketing Expenses', pattern: /sales|marketing/i },
  { key: 'kitchen', label: 'Kitchen Expenses', pattern: /kitchen|culinary/i },
  { key: 'banquet', label: 'Banquet & Bar Expenses', pattern: /banquet|\bbar\b/i },
  { key: 'property', label: 'Property Expenses', pattern: /property|engineering|maintenance/i },
];

// 'admin' dicek terakhir agar "HR & General Affairs" atau "Sales Admin" tidak salah masuk
const EXPENSE_MATCH_ORDER = [...EXPENSE_CATEGORIES.slice(1), EXPENSE_CATEGORIES[0]];

function normalizeKey(val) {
  return String(val ?? '')
    .trim()
    .toLowerCase();
}

function normalizeColumn(col) {
  return String(col || '')
    .toLowerCase()
    .replace(/[\s_-]/g, '');
}

function toNumberOrNull(val) {
  if (val === null || val === undefined || typeof val === 'boolean' || String(val).trim() === '') return null;
  const direct = Number(val);
  if (!Number.isNaN(direct)) return direct;
  const flexible = parseNumericFlexible(val, NaN);
  return Number.isNaN(flexible) ? null : flexible;
}

function formatRupiah(amount) {
  const rounded = Math.round(Number(amount) || 0);
  return rounded === 0 ? '-' : new Intl.NumberFormat('en-US').format(rounded);
}

function buildEmployeeIndex(employees) {
  const byEmail = new Map();
  const byId = new Map();
  employees.forEach((emp) => {
    const email = normalizeKey(getFieldValue(emp, ['email', 'Employee work email', 'work_email'], ''));
    const id = normalizeKey(getFieldValue(emp, ['employee id', 'id'], ''));
    if (email && !byEmail.has(email)) byEmail.set(email, emp);
    if (id && !byId.has(id)) byId.set(id, emp);
  });
  return { byEmail, byId };
}

function findEmployeeForPayroll(row, index) {
  const email = normalizeKey(getFieldValue(row, ['Employee Email'], ''));
  const id = normalizeKey(getFieldValue(row, ['Employee ID'], ''));
  return (email && index.byEmail.get(email)) || (id && index.byId.get(id)) || null;
}

function getPayrollEmployeeName(row, emp) {
  return toSafePrimitiveText(
    getFieldValue(row, ['Employee Name'], '') || getFieldValue(emp, ['name', 'full_name', 'fullname'], ''),
    '-'
  );
}

function computePayrollExpenses(rows, index) {
  const totals = {};
  EXPENSE_CATEGORIES.forEach((c) => {
    totals[c.key] = 0;
  });
  let other = 0;
  let otherCount = 0;
  let total = 0;
  const otherDepartments = new Set();
  rows.forEach((row) => {
    const amount = toNumberOrNull(getFieldValue(row, [EXPENSE_AMOUNT_COLUMN], '')) || 0;
    const department = toSafePrimitiveText(
      getFieldValue(row, DEPARTMENT_KEYS, '') || getFieldValue(findEmployeeForPayroll(row, index), DEPARTMENT_KEYS, ''),
      ''
    ).trim();
    const category = department ? EXPENSE_MATCH_ORDER.find((c) => c.pattern.test(department)) : null;
    total += amount;
    if (category) {
      totals[category.key] += amount;
    } else {
      other += amount;
      otherCount += 1;
      otherDepartments.add(department || 'No department');
    }
  });
  return { totals, other, otherCount, otherDepartments: Array.from(otherDepartments), total };
}

// ---------------------------------------------------------------------------
// Sortir tabel seperti Excel: klik header = naik, klik lagi = turun, klik lagi = urutan awal
// ---------------------------------------------------------------------------

const NO_SORT = { column: null, direction: 'asc' };

function nextSort(current, column) {
  if (current.column !== column) return { column, direction: 'asc' };
  if (current.direction === 'asc') return { column, direction: 'desc' };
  return NO_SORT;
}

function sortRowsByColumn(rows, sort, getValue, isDayFirst) {
  if (!sort.column) return rows;
  const readDate = (raw) => parseTableDate(raw, isDayFirst(sort.column));
  const entries = rows.map((row) => {
    const raw = getValue(row, sort.column);
    const isBlank = raw === null || raw === undefined || String(raw).trim() === '' || raw === '-';
    return { row, raw, isBlank };
  });
  const filled = entries.filter((e) => !e.isBlank);
  const blanks = entries.filter((e) => e.isBlank);

  // Tipe ditentukan per kolom supaya angka, tanggal, dan teks tidak tercampur
  let toComparable = (raw) => toSafePrimitiveText(raw, '');
  if (filled.every((e) => toNumberOrNull(e.raw) !== null)) {
    toComparable = toNumberOrNull;
  } else if (/date|created|updated/i.test(sort.column) && filled.every((e) => readDate(e.raw))) {
    toComparable = (raw) => readDate(raw).getTime();
  }

  const factor = sort.direction === 'desc' ? -1 : 1;
  filled.forEach((e) => {
    e.value = toComparable(e.raw);
  });
  filled.sort((a, b) => {
    const diff =
      typeof a.value === 'number'
        ? a.value - b.value
        : a.value.localeCompare(b.value, undefined, { numeric: true, sensitivity: 'base' });
    return diff * factor;
  });
  // Sel kosong selalu di bawah, sama seperti Excel
  return [...filled, ...blanks].map((e) => e.row);
}

const MASTER_ID_COLUMNS = new Set(MASTER_ID_KEYS.map(normalizeColumn));

// Payrol Master ID hanya dipakai sebagai penghubung data, tidak ditampilkan di daftar maupun detail
function isHiddenColumn(col) {
  return MASTER_ID_COLUMNS.has(normalizeColumn(col));
}

function formatMonthName(val) {
  const month = toNumberOrNull(val);
  if (!Number.isInteger(month) || month < 1 || month > 12) return toSafePrimitiveText(val, '-');
  return new Date(2000, month - 1, 1).toLocaleDateString('en-US', { month: 'long' });
}

function toCsvCell(val) {
  let text = toSafePrimitiveText(val, '');
  // Cegah teks yang diawali =, +, -, @ dijalankan sebagai formula di Excel
  if (/^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text))) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadCsv(fileName, columns, rows, getValue) {
  const lines = [columns, ...rows.map((row) => columns.map((col) => getValue(row, col)))];
  const csv = lines.map((line) => line.map(toCsvCell).join(',')).join('\r\n');
  // BOM agar Excel membaca UTF-8 dengan benar
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function DetailField({ label, children }) {
  return (
    <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 text-xs">
      <dt className="text-slate-500">{label}</dt>
      <dd className="tabular-nums font-medium text-slate-900">{children}</dd>
    </div>
  );
}

function SortableHeader({ column, sort, onSort }) {
  const isActive = sort.column === column;
  let arrow = '↕';
  if (isActive) arrow = sort.direction === 'asc' ? '▲' : '▼';
  let ariaSort = 'none';
  if (isActive) ariaSort = sort.direction === 'asc' ? 'ascending' : 'descending';
  return (
    <th aria-sort={ariaSort} className="p-0 font-semibold border-b border-slate-200 whitespace-nowrap">
      <button
        type="button"
        onClick={() => onSort(column)}
        title="Click to sort"
        className={`group w-full flex items-center gap-1.5 py-2.5 px-3 text-left font-semibold uppercase tracking-[0.05em] transition hover:bg-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 ${
          isActive ? 'text-indigo-700' : ''
        }`}
      >
        <span>{renderStrictChild(column, '-')}</span>
        <span
          aria-hidden="true"
          className={`text-[10px] ${
            isActive ? '' : 'text-slate-400 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
          }`}
        >
          {arrow}
        </span>
      </button>
    </th>
  );
}

function EmployeeAvatar({ name, photo }) {
  const [failedUrl, setFailedUrl] = useState('');
  const url = /^(https?:|data:image\/)/i.test(photo) ? photo : '';
  if (url && failedUrl !== url) {
    return (
      <img
        src={url}
        alt=""
        loading="lazy"
        onError={() => setFailedUrl(url)}
        className="w-7 h-7 rounded object-cover bg-slate-100 shrink-0"
      />
    );
  }
  const initials = name
    .split(/\s+/)
    .filter((part) => /^[\p{L}\p{N}]/u.test(part))
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
  return (
    <span
      aria-hidden="true"
      className="w-7 h-7 rounded bg-slate-200 text-slate-600 text-[10px] font-bold flex items-center justify-center shrink-0"
    >
      {initials || '?'}
    </span>
  );
}

// Badge status yang membaca langsung nilai kolom status secara aman
function StatusBadge({ statusValue }) {
  const safeInput =
    statusValue && (React.isValidElement(statusValue) || isRawReactElementLike(statusValue)) ? '-' : statusValue;
  const label = toSafePrimitiveText(safeInput, '-');
  const lower = label.toLowerCase();
  let badgeClass = 'bg-slate-100 text-slate-700 border-slate-200';
  if (lower.includes('paid') || lower.includes('approved') || lower === 'active') {
    badgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (
    lower.includes('pending') ||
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
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeClass}`}
    >
      {label}
    </span>
  );
}

// Menghitung seluruh komponen gaji, tunjangan, BPJS, PPh 21/TER, THR, Service Charge, dan Take Home Pay
function computePayrollForEmployee(emp, masterDateStr, monthNum, yearNum, lookupTables) {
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
  const rawTaxAllowanceFlag = String(getFieldValue(emp, ['Tax Allowance?', 'tax_allowance', 'Tax Allowance'], ''))
    .trim()
    .toLowerCase();
  const taxAllowanceFlag =
    rawTaxAllowanceFlag === 'true' || rawTaxAllowanceFlag === 'yes' || rawTaxAllowanceFlag === '1';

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
    rawBasicSalaryField === null || rawBasicSalaryField === undefined || String(rawBasicSalaryField).trim() === '';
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
    const rEmail = String(getFieldValue(r, ['Employee Email', 'employee_email', 'email'], ''))
      .trim()
      .toLowerCase();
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
        const rName = String(getFieldValue(r, ['BPJS Name', 'bpjs_name', 'name'], ''))
          .trim()
          .toLowerCase();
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
      if (!(
        bpjsTkStatus.toLowerCase() === 'active' &&
        nationality.toLowerCase() === 'indonesian' &&
        empType.toLowerCase() !== 'dw contract'
      )) {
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
    const rRel = String(getFieldValue(r, ['Religion', 'religion'], ''))
      .trim()
      .toLowerCase();
    const rSt = String(getFieldValue(r, ['Status', 'status'], ''))
      .trim()
      .toLowerCase();
    return rMonth === monthNum && rYear === yearNum && rRel === religion.toLowerCase() && rSt === 'approved';
  });
  let thrAmount = '';
  if (matchedThrDate) {
    const matchedThrPay = thrPaymentsRows.find((r) => {
      const rEmail = String(getFieldValue(r, ['Employee Email', 'employee_email', 'email'], ''))
        .trim()
        .toLowerCase();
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
    const jenis = String(getFieldValue(r, ['Jenis TER', 'jenis_ter', 'ter'], ''))
      .trim()
      .toLowerCase();
    const fromVal = parseNumericFlexible(getFieldValue(r, ['From', 'from'], -Infinity), -Infinity);
    const rawTo = getFieldValue(r, ['To', 'to'], '');
    const toVal =
      rawTo !== null && rawTo !== undefined && String(rawTo).trim() !== ''
        ? parseNumericFlexible(rawTo, Infinity)
        : Infinity;
    return jenis === terCategory.toLowerCase() && fromVal <= netAmount && toVal >= netAmount;
  });
  const terArt21 = matchedTax ? parseNumericFlexible(getFieldValue(matchedTax, ['Percentage', 'percentage'], 0), 0) : 0;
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

function PayrollContent({ currentUser = null }) {
  const [masterRows, setMasterRows] = useState([]);
  const [detailRows, setDetailRows] = useState([]);
  const [selectedMasterRow, setSelectedMasterRow] = useState(null);

  const [isLoadingMaster, setIsLoadingMaster] = useState(false);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [masterError, setMasterError] = useState('');
  const [detailError, setDetailError] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');

  // Data karyawan untuk departemen dan foto di halaman detail
  const [employees, setEmployees] = useState([]);
  const [isLoadingEmployees, setIsLoadingEmployees] = useState(false);
  const [employeeError, setEmployeeError] = useState('');

  const [masterSort, setMasterSort] = useState(NO_SORT);
  const [detailSort, setDetailSort] = useState(NO_SORT);
  const [masterSearch, setMasterSearch] = useState('');
  const [masterStatusFilter, setMasterStatusFilter] = useState('ALL');
  const [detailSearch, setDetailSearch] = useState('');
  const [detailStatusFilter, setDetailStatusFilter] = useState('ALL');

  const [masterPage, setMasterPage] = useState(1);
  const [masterPageSize, setMasterPageSize] = useState(7);
  const [detailPage, setDetailPage] = useState(1);
  const [detailPageSize, setDetailPageSize] = useState(50);

  const [isAddMasterOpen, setIsAddMasterOpen] = useState(false);
  const [inspectedRow, setInspectedRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [approveTarget, setApproveTarget] = useState(null);
  const [payrollRows, setPayrollRows] = useState([]);
  const [payrollTotalsState, setPayrollTotalsState] = useState('loading');
  const payrollRequestRef = React.useRef(0);
  const detailRequestRef = React.useRef(0);
  const missingOptionalTablesRef = React.useRef(
    (() => {
      try {
        const raw = window.sessionStorage.getItem('payroll_missing_optional_tables');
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
    const key = String(tableName || '')
      .trim()
      .toLowerCase();
    if (!key) return;
    missingOptionalTablesRef.current.add(key);
    try {
      window.sessionStorage.setItem(
        'payroll_missing_optional_tables',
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
    const lastDay = getDaysInMonth(year, now.getMonth());
    const minDate = `${year}-${pad2(month)}-01`;
    const maxDate = `${year}-${pad2(month)}-${pad2(lastDay)}`;
    const todayStr = `${year}-${pad2(month)}-${pad2(now.getDate())}`;
    return { year, month, minDate, maxDate, todayStr };
  }, []);

  const [masterForm, setMasterForm] = useState(() => ({
    masterId: generateUniqueId('PM'),
    month: monthBounds.month,
    year: monthBounds.year,
    status: 'Pending',
    date: monthBounds.todayStr,
  }));

  const selectedMasterId = useMemo(() => {
    if (!selectedMasterRow) return '';
    return String(getFieldValue(selectedMasterRow, MASTER_ID_KEYS, '')).trim();
  }, [selectedMasterRow]);

  const fetchAllRows = useCallback(async (tableName) => {
    let all = [];
    const batchSize = 500;
    let from = 0;
    let orderColumn = '';
    while (true) {
      const query = supabase.from(tableName).select('*');
      if (orderColumn) query.order(orderColumn);
      const { data, error } = await query.range(from, from + batchSize - 1);
      if (error) throw error;
      const chunk = sanitizeRowsArray(Array.isArray(data) ? data : []);
      if (chunk.length === 0) break;
      // Tabel lebih dari satu halaman harus diurutkan agar tidak ada baris yang terlewat atau dobel
      if (from === 0 && !orderColumn && chunk.length === batchSize) {
        orderColumn = ['id', 'ID', 'payroll id', 'payroll_id'].find((k) => k in chunk[0]) || '';
        if (orderColumn) {
          all = [];
          continue;
        }
      }
      all.push(...chunk);
      if (chunk.length < batchSize) break;
      from += chunk.length;
    }
    return all;
  }, []);

  const safeFetchOptionalTable = useCallback(
    async (tableNames) => {
      for (const name of tableNames) {
        const normalizedTableKey = String(name || '')
          .trim()
          .toLowerCase();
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
    },
    [markOptionalTableMissing]
  );

  // Semua baris payroll, dipakai untuk total per master dan isi pop up
  const fetchPayrollRows = useCallback(async () => {
    payrollRequestRef.current += 1;
    const requestId = payrollRequestRef.current;
    try {
      const rows = await fetchAllRows(DETAIL_TABLE);
      if (payrollRequestRef.current === requestId) {
        setPayrollRows(rows);
        setPayrollTotalsState('ready');
      }
      return rows;
    } catch (err) {
      if (payrollRequestRef.current === requestId) setPayrollTotalsState('error');
      throw err;
    }
  }, [fetchAllRows]);

  const loadMasterData = useCallback(
    async (keepSelectedId = '') => {
      setIsLoadingMaster(true);
      setMasterError('');
      // Total dimuat terpisah agar daftar tetap tampil walau tabel payroll gagal dibaca
      fetchPayrollRows().catch(() => {});
      try {
        const rows = await fetchAllRows(MASTER_TABLE);
        const sorted = sortByCreatedOnDesc(rows);
        setMasterRows(sorted);

        // Tetap di halaman detail hanya jika master yang dibuka masih ada
        setSelectedMasterRow((prev) => {
          const targetId = keepSelectedId || String(getFieldValue(prev, MASTER_ID_KEYS, '')).trim();
          if (!targetId) return null;
          return sorted.find((r) => String(getFieldValue(r, MASTER_ID_KEYS, '')).trim() === targetId) || null;
        });
      } catch (err) {
        setMasterError(err?.message || 'Failed to load payroll_master');
      } finally {
        setIsLoadingMaster(false);
      }
    },
    [fetchAllRows, fetchPayrollRows]
  );

  const loadDetailData = useCallback(
    async (masterId) => {
      // Abaikan respons lama jika user sudah berpindah ke master lain
      detailRequestRef.current += 1;
      const requestId = detailRequestRef.current;
      const isCurrent = () => detailRequestRef.current === requestId;
      if (!masterId) {
        setDetailRows([]);
        setIsLoadingDetail(false);
        return;
      }
      setIsLoadingDetail(true);
      setDetailError('');
      try {
        const allPayroll = await fetchPayrollRows();
        if (!isCurrent()) return;
        const filtered = allPayroll.filter(
          (r) => String(getFieldValue(r, MASTER_ID_KEYS, '')).trim() === String(masterId).trim()
        );
        const sorted = sortByCreatedOnDesc(filtered);
        setDetailRows(sorted);
      } catch (err) {
        if (!isCurrent()) return;
        setDetailError(err?.message || 'Failed to load payroll records');
        setDetailRows([]);
      } finally {
        if (isCurrent()) setIsLoadingDetail(false);
      }
    },
    [fetchPayrollRows]
  );

  const loadEmployees = useCallback(async () => {
    setIsLoadingEmployees(true);
    setEmployeeError('');
    try {
      setEmployees(await fetchAllRows(EMPLOYEE_TABLE));
    } catch (err) {
      setEmployeeError(err?.message || 'Failed to load employee_directory');
    } finally {
      setIsLoadingEmployees(false);
    }
  }, [fetchAllRows]);

  useEffect(() => {
    loadMasterData();
  }, [loadMasterData]);

  useEffect(() => {
    setDetailRows([]);
    setDetailError('');
    setDetailPage(1);
    setDetailSearch('');
    setDetailStatusFilter('ALL');
    setDetailSort(NO_SORT);
    loadDetailData(selectedMasterId);
    if (selectedMasterId) loadEmployees();
  }, [selectedMasterId, loadDetailData, loadEmployees]);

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

  const insertWithColumnFallback = async (tableName, rowPayload, sampleRows = []) => {
    let candidate = alignPayloadToSchema(rowPayload, sampleRows);
    for (let attempt = 0; attempt < 15; attempt += 1) {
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
        candidate = nextCandidate;
        continue;
      }
      throw error;
    }
    throw new Error(`Unable to insert into ${tableName} after aligning columns.`);
  };

  const openAddMasterModal = () => {
    setMasterForm({
      masterId: generateUniqueId('PM'),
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
      setFeedbackMessage(
        `Payment Date must be within the current month (${monthBounds.minDate} to ${monthBounds.maxDate}).`
      );
      return;
    }

    setIsSaving(true);
    setFeedbackMessage('');
    try {
      const masterIdValue = masterForm.masterId;
      const rawMasterPayload = {
        'Payrol Master ID': masterIdValue,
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
        const st = String(getFieldValue(emp, ['status', 'Status'], ''))
          .trim()
          .toLowerCase();
        const isEligibleStatus = st === 'active' || st === 'off-boarding' || st === 'off boarding';
        if (!isEligibleStatus) return false;
        if (!userCompany) return true;
        const empCompany = String(getFieldValue(emp, COMPANY_KEYS, ''))
          .trim()
          .toLowerCase();
        return empCompany === userCompany;
      });

      const [bpjsRows, thrDatesRows, thrPaymentsRows, serviceChargeRows, incomeTaxRows] = await Promise.all([
        safeFetchOptionalTable(['bpjs', 'BPJS']),
        safeFetchOptionalTable(['thr_dates', 'THR Dates']),
        safeFetchOptionalTable(['thr_payments', 'THR Payments']),
        safeFetchOptionalTable(['service_charge_payments', 'Service Charge Payments']),
        safeFetchOptionalTable(['income_tax', 'INCOME_TAX']),
      ]);

      const existingPayrollSample = await safeFetchOptionalTable([DETAIL_TABLE]);
      const createdAtNow = new Date().toISOString();

      for (const emp of eligibleEmployees) {
        const computed = computePayrollForEmployee(emp, masterForm.date, masterForm.month, masterForm.year, {
          bpjsRows,
          thrDatesRows,
          thrPaymentsRows,
          serviceChargeRows,
          incomeTaxRows,
        });
        const detailPayload = {
          'Payrol Master ID': finalMasterId,
          'payroll id': generateUniqueId('PAY'),
          ...computed,
          'Created On': createdAtNow,
        };
        await insertWithColumnFallback(DETAIL_TABLE, detailPayload, existingPayrollSample);
      }

      setIsAddMasterOpen(false);
      setFeedbackMessage(
        `Payroll ${masterForm.month}/${masterForm.year} created with ${eligibleEmployees.length} employee payroll records.`
      );
      // Langsung membuka halaman detail master yang baru dibuat
      await loadMasterData(finalMasterId);
    } catch (err) {
      setFeedbackMessage(err?.message || 'Failed to create payroll master and records.');
    } finally {
      setIsSaving(false);
    }
  };

  // Super admin boleh menghapus semua; user lain hanya payroll yang masih Pending
  const isSuperAdmin = isSuperAdminUser(currentUser);
  const canDeletePayroll = (masterRow) => isSuperAdmin || isPendingPayroll(masterRow);
  const canDeleteDetail = canDeletePayroll(selectedMasterRow);

  const handleConfirmApprove = async () => {
    if (!approveTarget) return;
    setIsSaving(true);
    setFeedbackMessage('');
    try {
      const findKey = (names) =>
        Object.keys(approveTarget).find((k) => names.some((name) => normalizeColumn(name) === normalizeColumn(k)));
      const statusKey = findKey(['status']);
      const idKey = ['id', 'ID'].find((k) => String(approveTarget[k] ?? '') !== '') || findKey(MASTER_ID_KEYS);
      // Filter status memastikan hanya payroll yang masih Pending yang berubah
      const { data, error } = await supabase
        .from(MASTER_TABLE)
        .update({ [statusKey]: 'Approved' })
        .eq(idKey, approveTarget[idKey])
        .eq(statusKey, approveTarget[statusKey])
        .select();
      if (error) throw error;
      // Supabase mengembalikan 0 baris (tanpa error) bila ditolak RLS atau status sudah berubah
      if (data.length === 0) {
        throw new Error('Payroll was not approved. Its status may have changed, or you may not have permission.');
      }
      setFeedbackMessage(
        `Payroll ${getFieldValue(approveTarget, ['Month'], '-')}/${getFieldValue(approveTarget, ['Year'], '-')} approved.`
      );
    } catch (err) {
      setFeedbackMessage(err?.message || 'Failed to approve payroll.');
    } finally {
      setApproveTarget(null);
      setIsSaving(false);
    }
    await loadMasterData();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (!canDeletePayroll(deleteTarget.type === 'master' ? deleteTarget.row : selectedMasterRow)) {
      setDeleteTarget(null);
      setFeedbackMessage('Only a super admin can delete a payroll that is no longer pending.');
      return;
    }
    setIsSaving(true);
    setFeedbackMessage('');
    try {
      if (deleteTarget.type === 'master') {
        const targetMasterId = String(getFieldValue(deleteTarget.row, MASTER_ID_KEYS, '')).trim();
        if (targetMasterId) {
          // Ambil baris payroll yang ada untuk mendeteksi nama kolom aktual dan menghapus baris yang cocok saja
          const existingPayroll = await fetchAllRows(DETAIL_TABLE).catch(() => []);
          const matchingDetailRows = existingPayroll.filter((r) => {
            const rawVal = getFieldValue(r, MASTER_ID_KEYS, '');
            return (
              String(rawVal || '')
                .trim()
                .toLowerCase() === targetMasterId.toLowerCase()
            );
          });

          for (const detailRow of matchingDetailRows) {
            const detailPk = detailRow?.id ?? detailRow?.ID;
            if (detailPk !== undefined && detailPk !== null && String(detailPk).trim() !== '') {
              const pkKey = Object.prototype.hasOwnProperty.call(detailRow, 'ID') ? 'ID' : 'id';
              const { error: pkDelErr } = await supabase.from(DETAIL_TABLE).delete().eq(pkKey, detailPk);
              if (pkDelErr) throw pkDelErr;
              continue;
            }

            const matchedCol = Object.keys(detailRow || {}).find((k) =>
              MASTER_ID_KEYS.some(
                (mk) => mk.toLowerCase().replace(/[\s_-]/g, '') === k.toLowerCase().replace(/[\s_-]/g, '')
              )
            );
            const actualVal = String(getFieldValue(detailRow, MASTER_ID_KEYS, '')).trim();
            if (matchedCol && actualVal) {
              const { error: colDelErr } = await supabase.from(DETAIL_TABLE).delete().eq(matchedCol, actualVal);
              if (colDelErr) throw colDelErr;
            }
          }
        }

        const rowId = deleteTarget.row?.id ?? deleteTarget.row?.ID;
        if (rowId !== undefined && rowId !== null) {
          const { error } = await supabase.from(MASTER_TABLE).delete().eq('id', rowId);
          if (error) throw error;
        } else if (targetMasterId) {
          const { error } = await supabase.from(MASTER_TABLE).delete().eq('Payrol Master ID', targetMasterId);
          if (error) throw error;
        }
        setFeedbackMessage(
          `Deleted Payroll ${getFieldValue(deleteTarget.row, ['Month'], '-')}/${getFieldValue(deleteTarget.row, ['Year'], '-')} and all matching payroll records.`
        );
        await loadMasterData('');
        await loadDetailData('');
      } else if (deleteTarget.type === 'detail') {
        const rowId = deleteTarget.row?.id ?? deleteTarget.row?.ID;
        const payId = getFieldValue(deleteTarget.row, ['payroll id', 'Payroll ID', 'payroll_id'], '');
        if (rowId !== undefined && rowId !== null) {
          const { error } = await supabase.from(DETAIL_TABLE).delete().eq('id', rowId);
          if (error) throw error;
        } else if (payId) {
          const { error } = await supabase.from(DETAIL_TABLE).delete().eq('payroll id', payId);
          if (error) throw error;
        }
        setFeedbackMessage('Deleted payroll record.');
        await loadDetailData(selectedMasterId);
      }
      setDeleteTarget(null);
    } catch (err) {
      setFeedbackMessage(err?.message || 'Failed to delete record.');
    } finally {
      setIsSaving(false);
    }
  };

  // Jumlah karyawan dan total expense per Payrol Master ID
  const payrollTotals = useMemo(() => {
    const totals = new Map();
    payrollRows.forEach((row) => {
      const id = String(getFieldValue(row, MASTER_ID_KEYS, '')).trim();
      const entry = totals.get(id) || { count: 0, amount: 0 };
      entry.count += 1;
      entry.amount += toNumberOrNull(getFieldValue(row, [EXPENSE_AMOUNT_COLUMN], '')) || 0;
      totals.set(id, entry);
    });
    return totals;
  }, [payrollRows]);

  // null = belum tersedia (masih dimuat atau gagal)
  const getMasterValue = useCallback(
    (row, col) => {
      if (col !== TOTAL_EMPLOYEE_COLUMN && col !== TOTAL_EXPENSE_COLUMN) return getFieldValue(row, [col], '');
      if (col === TOTAL_EXPENSE_COLUMN) {
        // Pakai kolom Total Payroll di payroll_master bila terisi, selain itu jumlah dari tabel payroll
        const stored = toNumberOrNull(getFieldValue(row, ['Total Payroll'], ''));
        if (stored !== null) return stored;
      }
      if (payrollTotalsState !== 'ready') return null;
      const entry = payrollTotals.get(String(getFieldValue(row, MASTER_ID_KEYS, '')).trim());
      return (col === TOTAL_EMPLOYEE_COLUMN ? entry?.count : entry?.amount) || 0;
    },
    [payrollTotals, payrollTotalsState]
  );

  const masterDayFirst = useMemo(() => createDayFirstLookup(masterRows), [masterRows]);
  const detailDayFirst = useMemo(() => createDayFirstLookup(detailRows), [detailRows]);

  const renderMasterCell = (row, col) => {
    if (getDateColumnKind(col)) return formatDateColumn(col, getFieldValue(row, [col], ''), masterDayFirst);
    if (col === TOTAL_EMPLOYEE_COLUMN || col === TOTAL_EXPENSE_COLUMN) {
      const value = getMasterValue(row, col);
      if (value === null) return payrollTotalsState === 'loading' ? '...' : '-';
      return col === TOTAL_EXPENSE_COLUMN ? `Rp ${formatRupiah(value)}` : value;
    }
    return renderStrictChild(renderSafeCellContent(col, row), '-');
  };

  const masterColumns = useMemo(() => {
    const totals = [TOTAL_EMPLOYEE_COLUMN, TOTAL_EXPENSE_COLUMN];
    if (masterRows.length === 0) {
      return ['Month', 'Year', 'Date', ...totals, 'Created On', 'status'];
    }
    const keys = Object.keys(masterRows[0]).filter(
      (k) => !isHiddenColumn(k) && !['totalemployee', 'totalexpense', 'totalpayroll'].includes(normalizeColumn(k))
    );
    if (keys.length === 0) return ['Month', 'Year', 'Date', ...totals, 'status'];
    // Status selalu di kolom terakhir, tepat sebelum Action
    const isStatus = (k) => STATUS_KEYS.some((sk) => normalizeColumn(sk) === normalizeColumn(k));
    const columns = keys.filter((k) => !isStatus(k));
    // Total Employee dan Total Expense tepat di kanan kolom Date
    const dateIndex = columns.findIndex((k) => getDateColumnKind(k) === 'date');
    columns.splice(dateIndex >= 0 ? dateIndex + 1 : columns.length, 0, ...totals);
    return [...columns, ...keys.filter(isStatus)];
  }, [masterRows]);

  const detailColumns = useMemo(() => {
    // Tiga kolom pertama tetap, sisanya mengikuti kolom tabel payroll
    const leading = ['Employee Name', 'Employee', 'Employee ID'];
    if (detailRows.length === 0) {
      return [...leading, 'Employee Email', 'Employee Status', 'Basic Salary', 'TAKE HOME PAY'];
    }
    const leadingNormalized = leading.map(normalizeColumn);
    const rest = Object.keys(detailRows[0]).filter(
      (k) => !isHiddenColumn(k) && !leadingNormalized.includes(normalizeColumn(k))
    );
    return [...leading, ...rest];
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

  const detailStatusOptions = useMemo(() => {
    const set = new Set();
    detailRows.forEach((r) => {
      const val = getFieldValue(r, STATUS_KEYS, '');
      const safeVal = toSafePrimitiveText(val, '');
      if (safeVal !== '') set.add(safeVal);
    });
    return Array.from(set);
  }, [detailRows]);

  const filteredMasterRows = useMemo(() => {
    const q = masterSearch.trim().toLowerCase();
    return masterRows.filter((r) => {
      const st = String(getFieldValue(r, STATUS_KEYS, '')).trim();
      if (masterStatusFilter !== 'ALL' && st !== masterStatusFilter) return false;
      if (!q) return true;
      return Object.values(r).some((v) =>
        String(v ?? '')
          .toLowerCase()
          .includes(q)
      );
    });
  }, [masterRows, masterSearch, masterStatusFilter]);

  const filteredDetailRows = useMemo(() => {
    const q = detailSearch.trim().toLowerCase();
    return detailRows.filter((r) => {
      const st = String(getFieldValue(r, STATUS_KEYS, '')).trim();
      if (detailStatusFilter !== 'ALL' && st !== detailStatusFilter) return false;
      if (!q) return true;
      return Object.values(r).some((v) =>
        String(v ?? '')
          .toLowerCase()
          .includes(q)
      );
    });
  }, [detailRows, detailSearch, detailStatusFilter]);

  const employeeIndex = useMemo(() => buildEmployeeIndex(employees), [employees]);

  const expenses = useMemo(() => computePayrollExpenses(detailRows, employeeIndex), [detailRows, employeeIndex]);

  const sortedMasterRows = useMemo(
    () => sortRowsByColumn(filteredMasterRows, masterSort, getMasterValue, masterDayFirst),
    [filteredMasterRows, masterSort, getMasterValue, masterDayFirst]
  );

  const sortedDetailRows = useMemo(
    () =>
      sortRowsByColumn(
        filteredDetailRows,
        detailSort,
        (row, col) =>
          col === 'Employee' || col === 'Employee Name'
            ? getPayrollEmployeeName(row, findEmployeeForPayroll(row, employeeIndex))
            : getFieldValue(row, [col], ''),
        detailDayFirst
      ),
    [filteredDetailRows, detailSort, employeeIndex, detailDayFirst]
  );

  // Mengunduh baris yang sedang tampil sesuai pencarian, filter, dan urutan aktif
  const handleDownloadCsv = () => {
    const columns = detailColumns.filter((col) => col !== 'Employee');
    const period = [getFieldValue(selectedMasterRow, ['Year'], ''), getFieldValue(selectedMasterRow, ['Month'], '')]
      .map((part) => String(part).replace(/[^\w]/g, '').padStart(2, '0'))
      .join('-');
    downloadCsv(`payroll-${period}.csv`, columns, sortedDetailRows, (row, col) =>
      col === 'Employee Name'
        ? getPayrollEmployeeName(row, findEmployeeForPayroll(row, employeeIndex))
        : getFieldValue(row, [col], '')
    );
  };

  // Escape menutup pop up yang paling atas
  useEffect(() => {
    if (!selectedMasterRow && !inspectedRow && !deleteTarget && !approveTarget) return undefined;
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape' || isSaving) return;
      if (deleteTarget) setDeleteTarget(null);
      else if (approveTarget) setApproveTarget(null);
      else if (inspectedRow) setInspectedRow(null);
      else setSelectedMasterRow(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedMasterRow, inspectedRow, deleteTarget, approveTarget, isSaving]);

  const handleMasterSort = (column) => {
    setMasterSort((prev) => nextSort(prev, column));
    setMasterPage(1);
  };

  const handleDetailSort = (column) => {
    setDetailSort((prev) => nextSort(prev, column));
    setDetailPage(1);
  };

  const masterTotalPages = useMemo(() => {
    if (masterPageSize === 'ALL') return 1;
    return Math.max(1, Math.ceil(filteredMasterRows.length / masterPageSize));
  }, [filteredMasterRows.length, masterPageSize]);

  const detailTotalPages = useMemo(() => {
    if (detailPageSize === 'ALL') return 1;
    return Math.max(1, Math.ceil(filteredDetailRows.length / detailPageSize));
  }, [filteredDetailRows.length, detailPageSize]);

  const paginatedMasterRows = useMemo(() => {
    if (masterPageSize === 'ALL') return sortedMasterRows;
    const start = (masterPage - 1) * masterPageSize;
    return sortedMasterRows.slice(start, start + masterPageSize);
  }, [sortedMasterRows, masterPage, masterPageSize]);

  const paginatedDetailRows = useMemo(() => {
    if (detailPageSize === 'ALL') return sortedDetailRows;
    const start = (detailPage - 1) * detailPageSize;
    return sortedDetailRows.slice(start, start + detailPageSize);
  }, [sortedDetailRows, detailPage, detailPageSize]);

  const feedbackBanner = feedbackMessage && (
    <div className="bg-indigo-50 border border-indigo-200 text-indigo-800 rounded-xl px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-2">
      <span>{renderStrictChild(feedbackMessage, '')}</span>
      <button
        type="button"
        onClick={() => setFeedbackMessage('')}
        className="text-indigo-600 hover:text-indigo-900 font-bold"
      >
        ✕
      </button>
    </div>
  );

  return (
    <div className="p-3 sm:p-5 space-y-4 bg-slate-50 min-h-screen text-slate-800 tracking-[0.01em] leading-relaxed">
      {/* Header & Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-normal">Payroll Management</h1>
          <p className="text-xs text-slate-500 tracking-[0.015em] leading-relaxed mt-0.5">
            Click a row to view its details.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              loadMasterData();
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
          >
            Refresh
          </button>

          <button
            type="button"
            onClick={openAddMasterModal}
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition"
          >
            + Add
          </button>
        </div>
      </div>
      {/* Feedback Banner */}
      {!selectedMasterRow && feedbackBanner}

      {/* Daftar payroll_master */}
      <section className="w-full bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
        <div className="p-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-normal">Payroll Master</h2>
            <p className="text-[11px] text-slate-500 tracking-[0.015em]">
              Database source: <span className="font-mono font-semibold tracking-[0.04em]">{MASTER_TABLE}</span> (Sorted
              by Created On, newest first)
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
            placeholder="Search payroll master..."
            className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs tracking-[0.015em] focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <select
            value={masterStatusFilter}
            onChange={(e) => {
              setMasterStatusFilter(e.target.value);
              setMasterPage(1);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs tracking-[0.015em] focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
                {masterColumns.map((col) => (
                  <SortableHeader key={col} column={col} sort={masterSort} onSort={handleMasterSort} />
                ))}
                <th className="py-2.5 px-3 font-semibold border-b border-slate-200 whitespace-nowrap text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedMasterRows.length === 0 ? (
                <tr>
                  <td colSpan={masterColumns.length + 1} className="py-8 px-4 text-center text-slate-400">
                    {isLoadingMaster ? 'Loading...' : 'No payroll master records found.'}
                  </td>
                </tr>
              ) : (
                paginatedMasterRows.map((row, idx) => {
                  const rowMasterId = String(getFieldValue(row, MASTER_ID_KEYS, '')).trim();
                  return (
                    <tr
                      key={toSafePrimitiveText(row?.id ?? rowMasterId ?? idx, String(idx))}
                      onClick={() => {
                        setFeedbackMessage('');
                        setSelectedMasterRow(row);
                      }}
                      className="cursor-pointer hover:bg-indigo-50/70 transition"
                    >
                      {masterColumns.map((col) => {
                        const isIdCol = isCodeOrIdColumn(col);
                        return (
                          <td
                            key={col}
                            className={`py-2.5 px-3 whitespace-nowrap text-slate-700 font-medium ${
                              isIdCol ? 'font-mono tracking-[0.05em]' : 'tracking-[0.015em]'
                            }`}
                          >
                            {renderMasterCell(row, col)}
                          </td>
                        );
                      })}
                      <td className="py-2.5 px-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {isPendingPayroll(row) && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setApproveTarget(row);
                              }}
                              className="px-2.5 py-1 rounded-md text-[11px] font-semibold tracking-[0.02em] bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition"
                            >
                              Approve
                            </button>
                          )}
                          {canDeletePayroll(row) && (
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
                          )}
                        </div>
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
              <option value={10}>10</option>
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

      {/* Pop up detail payroll master yang diklik */}
      {selectedMasterRow && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          style={{ margin: 0 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedMasterRow(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="payroll-detail-title"
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="payroll-detail-title" className="text-base font-bold text-slate-900">
                  Record Details
                </h2>
                <StatusBadge statusValue={getFieldValue(selectedMasterRow, STATUS_KEYS, '')} />
                <button
                  type="button"
                  disabled={isLoadingDetail || sortedDetailRows.length === 0}
                  onClick={handleDownloadCsv}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition disabled:opacity-50"
                >
                  Download CSV
                </button>
                {isPendingPayroll(selectedMasterRow) && (
                  <button
                    type="button"
                    disabled={isLoadingDetail || isSaving}
                    onClick={() => setApproveTarget(selectedMasterRow)}
                    className="px-3 py-1.5 rounded-lg border border-emerald-600 bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white transition disabled:opacity-50"
                  >
                    Approve
                  </button>
                )}
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setSelectedMasterRow(null)}
                className="text-slate-400 hover:text-slate-700 font-bold"
              >
                ✕
              </button>
            </div>
            <div className="p-5 overflow-y-auto overscroll-contain space-y-4">
              {feedbackBanner}
              <dl className="space-y-3">
                <DetailField label="Payroll Month">
                  {formatMonthName(getFieldValue(selectedMasterRow, ['Month'], ''))}
                </DetailField>
                <DetailField label="Payroll Year">
                  {toSafePrimitiveText(getFieldValue(selectedMasterRow, ['Year'], ''), '-')}
                </DetailField>
                <DetailField label="Date">
                  {formatDateLongId(getFieldValue(selectedMasterRow, ['Date'], ''), masterDayFirst('Date'))}
                </DetailField>
              </dl>

              <section className="pt-4 border-t border-dashed border-slate-300">
                <h3 className="text-sm font-bold text-slate-900 tracking-normal">Payroll Expenses</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">Based on {EXPENSE_AMOUNT_COLUMN}</p>
                {employeeError && (
                  <div className="mt-3 p-2.5 rounded-lg text-xs text-rose-700 bg-rose-50 border border-rose-200">
                    Employee departments could not be loaded: {renderStrictChild(employeeError, '')}
                  </div>
                )}
                {isLoadingDetail || isLoadingEmployees ? (
                  <div className="py-8 text-center text-xs text-slate-400">Loading...</div>
                ) : (
                  <dl className="mt-3 space-y-3">
                    {EXPENSE_CATEGORIES.map((c) => (
                      <DetailField key={c.key} label={c.label}>
                        Rp {formatRupiah(expenses.totals[c.key])}
                      </DetailField>
                    ))}
                    {expenses.otherCount > 0 && (
                      <DetailField
                        label={
                          <>
                            Other Expenses
                            <span className="block text-[11px] text-slate-400 break-words">
                              {expenses.otherDepartments.join(', ')}
                            </span>
                          </>
                        }
                      >
                        Rp {formatRupiah(expenses.other)}
                      </DetailField>
                    )}
                    <div className="pt-3 border-t border-slate-200">
                      <DetailField label={<span className="font-bold text-slate-900">Total Payroll</span>}>
                        <span className="font-bold">Rp {formatRupiah(expenses.total)}</span>
                      </DetailField>
                    </div>
                  </dl>
                )}
              </section>

              <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
                <div className="p-3.5 border-b border-slate-200 flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 tracking-normal">Number of employee</h3>
                  <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[11px] font-semibold">
                    {filteredDetailRows.length === detailRows.length
                      ? detailRows.length
                      : `${filteredDetailRows.length} / ${detailRows.length}`}
                  </span>
                </div>

                <div className="p-3 border-b border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={detailSearch}
                    onChange={(e) => {
                      setDetailSearch(e.target.value);
                      setDetailPage(1);
                    }}
                    placeholder="Search payroll records..."
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs tracking-[0.015em] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <select
                    value={detailStatusFilter}
                    onChange={(e) => {
                      setDetailStatusFilter(e.target.value);
                      setDetailPage(1);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs tracking-[0.015em] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="ALL">All Status</option>
                    {detailStatusOptions.map((st) => (
                      <option key={st} value={st}>
                        {renderStrictChild(st, '-')}
                      </option>
                    ))}
                  </select>
                </div>

                {detailError && (
                  <div className="p-3 text-xs text-rose-700 bg-rose-50 border-b border-rose-200">
                    {renderStrictChild(detailError, '')}
                  </div>
                )}

                <div className="overflow-auto max-h-[50vh] relative">
                  <table className="min-w-full text-left border-collapse text-xs tracking-[0.015em]">
                    <thead className="bg-slate-100 text-slate-600 uppercase text-[11px] tracking-[0.05em] sticky top-0 z-10">
                      <tr>
                        {detailColumns.map((col) => (
                          <SortableHeader key={col} column={col} sort={detailSort} onSort={handleDetailSort} />
                        ))}
                        {canDeleteDetail && (
                          <th className="py-2.5 px-3 font-semibold border-b border-slate-200 whitespace-nowrap text-right">
                            Action
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedDetailRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={detailColumns.length + (canDeleteDetail ? 1 : 0)}
                            className="py-8 px-4 text-center text-slate-400"
                          >
                            {isLoadingDetail ? 'Loading...' : 'No payroll records found for this payroll.'}
                          </td>
                        </tr>
                      ) : (
                        paginatedDetailRows.map((row, idx) => {
                          const employee = findEmployeeForPayroll(row, employeeIndex);
                          const employeeName = getPayrollEmployeeName(row, employee);
                          return (
                            <tr
                              key={toSafePrimitiveText(row?.id ?? idx, String(idx))}
                              onClick={() => setInspectedRow(row)}
                              className="cursor-pointer hover:bg-slate-50 transition"
                            >
                              {detailColumns.map((col) => {
                                if (col === 'Employee') {
                                  return (
                                    <td key={col} className="py-1.5 px-3 whitespace-nowrap text-slate-700 font-medium">
                                      <div className="flex items-center gap-2">
                                        <EmployeeAvatar
                                          name={employeeName}
                                          photo={toSafePrimitiveText(getFieldValue(employee, PHOTO_KEYS, ''), '')}
                                        />
                                        <span>{employeeName}</span>
                                      </div>
                                    </td>
                                  );
                                }
                                const isIdCol = isCodeOrIdColumn(col);
                                return (
                                  <td
                                    key={col}
                                    className={`py-2.5 px-3 whitespace-nowrap text-slate-700 font-medium ${
                                      isIdCol ? 'font-mono tracking-[0.05em]' : 'tracking-[0.015em]'
                                    }`}
                                  >
                                    {col === 'Employee Name'
                                      ? employeeName
                                      : getDateColumnKind(col)
                                        ? formatDateColumn(col, getFieldValue(row, [col], ''), detailDayFirst)
                                        : renderStrictChild(renderSafeCellContent(col, row), '-')}
                                  </td>
                                );
                              })}
                              {canDeleteDetail && (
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
                              )}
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
              </section>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah Payroll Master */}
      {isAddMasterOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" style={{ margin: 0 }}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Add Payroll Master</h3>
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
                <label className="block font-semibold text-slate-700 mb-1">Payrol Master ID (Locked)</label>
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
                <label className="block font-semibold text-slate-700 mb-1">Payment Date</label>
                <input
                  type="date"
                  required
                  min={monthBounds.minDate}
                  max={monthBounds.maxDate}
                  value={masterForm.date}
                  onChange={(e) => setMasterForm((prev) => ({ ...prev, date: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold disabled:opacity-50"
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
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" style={{ margin: 0 }}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Employee Payroll Details</h3>
              <button
                type="button"
                onClick={() => setInspectedRow(null)}
                className="text-slate-400 hover:text-slate-700 font-bold"
              >
                ✕
              </button>
            </div>
            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {Object.entries(inspectedRow)
                .filter(
                  ([key, val]) =>
                    !React.isValidElement(val) &&
                    !isRawReactElementLike(val) &&
                    !isHiddenColumn(key) &&
                    key !== '$$typeof' &&
                    key !== '_owner' &&
                    key !== '_store' &&
                    key !== '_self' &&
                    key !== '_source'
                )
                .map(([key, val]) => {
                  const safeDisplay = getDateColumnKind(key)
                    ? formatDateColumn(key, val, detailDayFirst)
                    : renderSafeModalValue(key, val);
                  return (
                    <div key={key} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                      <div className="text-[11px] font-semibold text-slate-500">{renderStrictChild(key, '-')}</div>
                      <div className="mt-0.5 font-medium text-slate-800 break-words">
                        {React.isValidElement(safeDisplay) ? safeDisplay : renderStrictChild(safeDisplay, '-')}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Approve */}
      {approveTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" style={{ margin: 0 }}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-sm p-5 space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900">Confirm Approve</h3>
            <p className="text-slate-600">
              Approve payroll {formatMonthName(getFieldValue(approveTarget, ['Month'], ''))}{' '}
              {toSafePrimitiveText(getFieldValue(approveTarget, ['Year'], ''), '-')}?
            </p>
            <dl className="space-y-2">
              <DetailField label={TOTAL_EMPLOYEE_COLUMN}>
                {renderMasterCell(approveTarget, TOTAL_EMPLOYEE_COLUMN)}
              </DetailField>
              <DetailField label={TOTAL_EXPENSE_COLUMN}>
                {renderMasterCell(approveTarget, TOTAL_EXPENSE_COLUMN)}
              </DetailField>
            </dl>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setApproveTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleConfirmApprove}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50"
              >
                {isSaving ? 'Approving...' : 'Approve'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" style={{ margin: 0 }}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-sm p-5 space-y-4 text-xs">
            <h3 className="text-base font-bold text-slate-900">Confirm Delete</h3>
            <p className="text-slate-600">
              Are you sure you want to delete this {deleteTarget.type === 'master' ? 'payroll master' : 'payroll'}{' '}
              record?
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

export default function Payroll(props) {
  return (
    <PayrollErrorBoundary>
      <PayrollContent currentUser={props?.currentUser || null} />
    </PayrollErrorBoundary>
  );
}
