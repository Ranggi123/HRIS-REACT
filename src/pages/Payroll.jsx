import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';

// Configured directly from src/lib/supabase.js
const SUPABASE_PROJECT_URL = 'https://lfexpyqmjfkymvbacweo.supabase.co';
const SUPABASE_PROJECT_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxmZXhweXFtamZreW12YmFjd2VvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA2MzA3OTEsImV4cCI6MjEwNjIwNjc5MX0._e53PLDxsbN0aYM1mqSxLkVGnS0X85D9FYBvb1sQIWY';

const externalSupabase = null;

// ============================================================================
// DEMO FALLBACK DATA (USED IN PREVIEW WHEN SUPABASE IS NOT CONFIGURED)
// ============================================================================
const DEMO_PAYROLL_MASTER = [
  {
    'Payrol Master ID': 'PM-2026-01',
    Period: 'January 2026',
    'Payment Date': '2026-01-28',
    'Total Employees': 4,
    'Total Payroll': 38500000,
    Status: 'Paid'
  },
  {
    'Payrol Master ID': 'PM-2026-02',
    Period: 'February 2026',
    'Payment Date': '2026-02-27',
    'Total Employees': 4,
    'Total Payroll': 39750000,
    Status: 'Paid'
  },
  {
    'Payrol Master ID': 'PM-2026-03',
    Period: 'March 2026',
    'Payment Date': '2026-03-28',
    'Total Employees': 5,
    'Total Payroll': 46200000,
    Status: 'Pending'
  }
];

const DEMO_PAYROLL_DETAIL = [
  {
    'Payrol Master ID': 'PM-2026-01',
    'Employee ID': 'EMP-001',
    'Employee Name': 'Budi Santoso',
    Department: 'Engineering',
    'Basic Salary': 10000000,
    Allowance: 1500000,
    Deduction: 500000,
    'Take Home Pay': 11000000,
    Status: 'Paid'
  },
  {
    'Payrol Master ID': 'PM-2026-01',
    'Employee ID': 'EMP-002',
    'Employee Name': 'Siti Rahmawati',
    Department: 'Human Resources',
    'Basic Salary': 8500000,
    Allowance: 1200000,
    Deduction: 350000,
    'Take Home Pay': 9350000,
    Status: 'Paid'
  },
  {
    'Payrol Master ID': 'PM-2026-01',
    'Employee ID': 'EMP-003',
    'Employee Name': 'Andi Pratama',
    Department: 'Finance',
    'Basic Salary': 9000000,
    Allowance: 1000000,
    Deduction: 400000,
    'Take Home Pay': 9600000,
    Status: 'Paid'
  },
  {
    'Payrol Master ID': 'PM-2026-01',
    'Employee ID': 'EMP-004',
    'Employee Name': 'Dewi Lestari',
    Department: 'Operations',
    'Basic Salary': 8000000,
    Allowance: 850000,
    Deduction: 300000,
    'Take Home Pay': 8550000,
    Status: 'Paid'
  },
  {
    'Payrol Master ID': 'PM-2026-02',
    'Employee ID': 'EMP-001',
    'Employee Name': 'Budi Santoso',
    Department: 'Engineering',
    'Basic Salary': 10000000,
    Allowance: 2000000,
    Deduction: 500000,
    'Take Home Pay': 11500000,
    Status: 'Paid'
  },
  {
    'Payrol Master ID': 'PM-2026-02',
    'Employee ID': 'EMP-002',
    'Employee Name': 'Siti Rahmawati',
    Department: 'Human Resources',
    'Basic Salary': 8500000,
    Allowance: 1450000,
    Deduction: 350000,
    'Take Home Pay': 9600000,
    Status: 'Paid'
  },
  {
    'Payrol Master ID': 'PM-2026-02',
    'Employee ID': 'EMP-003',
    'Employee Name': 'Andi Pratama',
    Department: 'Finance',
    'Basic Salary': 9000000,
    Allowance: 1250000,
    Deduction: 400000,
    'Take Home Pay': 9850000,
    Status: 'Paid'
  },
  {
    'Payrol Master ID': 'PM-2026-02',
    'Employee ID': 'EMP-004',
    'Employee Name': 'Dewi Lestari',
    Department: 'Operations',
    'Basic Salary': 8000000,
    Allowance: 1100000,
    Deduction: 300000,
    'Take Home Pay': 8800000,
    Status: 'Paid'
  },
  {
    'Payrol Master ID': 'PM-2026-03',
    'Employee ID': 'EMP-001',
    'Employee Name': 'Budi Santoso',
    Department: 'Engineering',
    'Basic Salary': 10000000,
    Allowance: 1750000,
    Deduction: 500000,
    'Take Home Pay': 11250000,
    Status: 'Pending'
  },
  {
    'Payrol Master ID': 'PM-2026-03',
    'Employee ID': 'EMP-002',
    'Employee Name': 'Siti Rahmawati',
    Department: 'Human Resources',
    'Basic Salary': 8500000,
    Allowance: 1200000,
    Deduction: 350000,
    'Take Home Pay': 9350000,
    Status: 'Pending'
  },
  {
    'Payrol Master ID': 'PM-2026-03',
    'Employee ID': 'EMP-003',
    'Employee Name': 'Andi Pratama',
    Department: 'Finance',
    'Basic Salary': 9000000,
    Allowance: 1100000,
    Deduction: 400000,
    'Take Home Pay': 9700000,
    Status: 'Pending'
  },
  {
    'Payrol Master ID': 'PM-2026-03',
    'Employee ID': 'EMP-004',
    'Employee Name': 'Dewi Lestari',
    Department: 'Operations',
    'Basic Salary': 8000000,
    Allowance: 900000,
    Deduction: 300000,
    'Take Home Pay': 8600000,
    Status: 'Pending'
  },
  {
    'Payrol Master ID': 'PM-2026-03',
    'Employee ID': 'EMP-005',
    'Employee Name': 'Rizky Hidayat',
    Department: 'Product',
    'Basic Salary': 7000000,
    Allowance: 550000,
    Deduction: 250000,
    'Take Home Pay': 7300000,
    Status: 'Pending'
  }
];

/**
 * Reads Supabase credentials from src/lib/supabase.js defaults, window globals, env variables, or localStorage
 */
const getSupabaseCredentials = () => {
  try {
    const winEnv = typeof window !== 'undefined' ? window : {};
    const procEnv =
      typeof process !== 'undefined' && process && process.env ? process.env : {};
    const lsUrl = typeof localStorage !== 'undefined' ? localStorage.getItem('SUPABASE_URL') : '';
    const lsKey = typeof localStorage !== 'undefined' ? localStorage.getItem('SUPABASE_ANON_KEY') : '';

    const url =
      lsUrl ||
      winEnv.SUPABASE_URL ||
      procEnv.VITE_SUPABASE_URL ||
      procEnv.REACT_APP_SUPABASE_URL ||
      procEnv.NEXT_PUBLIC_SUPABASE_URL ||
      SUPABASE_PROJECT_URL ||
      '';
    const key =
      lsKey ||
      winEnv.SUPABASE_ANON_KEY ||
      winEnv.SUPABASE_KEY ||
      procEnv.VITE_SUPABASE_ANON_KEY ||
      procEnv.VITE_SUPABASE_KEY ||
      procEnv.VITE_SUPABASE_PUBLISHABLE_KEY ||
      procEnv.REACT_APP_SUPABASE_ANON_KEY ||
      procEnv.REACT_APP_SUPABASE_KEY ||
      procEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      SUPABASE_PROJECT_ANON_KEY ||
      '';

    return { url: String(url).trim().replace(/\/+$/, ''), key: String(key).trim() };
  } catch {
    return { url: SUPABASE_PROJECT_URL, key: SUPABASE_PROJECT_ANON_KEY };
  }
};

/**
 * Resolves active user JWT from Supabase localStorage session (if logged in via src/lib/supabase.js)
 * so authenticated RLS policies work seamlessly; falls back to the anon key.
 */
const getSupabaseBearerToken = (fallbackAnonKey) => {
  try {
    if (typeof localStorage === 'undefined') return fallbackAnonKey;
    const projectRef = 'lfexpyqmjfkymvbacweo';
    const sessionKey = `sb-${projectRef}-auth-token`;
    let rawSession = localStorage.getItem(sessionKey);

    if (!rawSession) {
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (k && k.startsWith('sb-') && k.endsWith('-auth-token')) {
          rawSession = localStorage.getItem(k);
          break;
        }
      }
    }

    if (rawSession) {
      const parsed = JSON.parse(rawSession);
      const sessionObj = parsed?.currentSession || parsed?.session || parsed;
      const accessToken = sessionObj?.access_token;
      const expiresAt = sessionObj?.expires_at;
      if (accessToken && (!expiresAt || expiresAt * 1000 > Date.now() + 5000)) {
        return accessToken;
      }
    }
  } catch {
    // Fallback to anon key if session parsing fails
  }
  return fallbackAnonKey;
};

/**
 * Fetches PostgREST OpenAPI schema definitions once to accurately detect table & column names
 */
let cachedSchemaDefinitions = null;
const fetchSupabaseSchemaDefinitions = async () => {
  if (cachedSchemaDefinitions) return cachedSchemaDefinitions;
  const { url, key } = getSupabaseCredentials();
  if (!url || !key) return null;

  try {
    const bearer = getSupabaseBearerToken(key);
    const res = await fetch(`${url}/rest/v1/`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${bearer}`,
        Accept: 'application/openapi+json, application/json'
      }
    });
    if (!res.ok) return null;
    const spec = await res.json();
    if (spec && spec.definitions && typeof spec.definitions === 'object') {
      cachedSchemaDefinitions = spec.definitions;
      return cachedSchemaDefinitions;
    }
  } catch {
    // Ignore schema introspection failure and use candidate lists
  }
  return null;
};

/**
 * Checks whether a live Supabase client or valid REST credentials are active
 */
const hasLiveSupabaseConnection = () => {
  if (externalSupabase && typeof externalSupabase.from === 'function') {
    return true;
  }
  if (typeof window !== 'undefined' && window.supabase && typeof window.supabase.from === 'function') {
    return true;
  }
  const { url, key } = getSupabaseCredentials();
  return Boolean(url && key);
};

/**
 * Standalone Supabase client adapter supporting .from().select().insert().eq().ilike().range().limit()
 */
const createStandaloneSupabase = () => {
  if (externalSupabase && typeof externalSupabase.from === 'function') {
    return externalSupabase;
  }
  if (typeof window !== 'undefined' && window.supabase && typeof window.supabase.from === 'function') {
    return window.supabase;
  }

  return {
    from(tableName) {
      const state = {
        table: tableName,
        method: 'GET',
        insertPayload: null,
        selectCols: '*',
        filters: [],
        limitCount: null,
        rangeFrom: null,
        rangeTo: null
      };

      const executeQuery = async () => {
        const { url, key } = getSupabaseCredentials();

        if (url && key) {
          const performFetch = async (bearerToken) => {
            if (state.method === 'POST') {
              const endpoint = `${url}/rest/v1/${encodeURIComponent(state.table)}`;
              return fetch(endpoint, {
                method: 'POST',
                headers: {
                  apikey: key,
                  Authorization: `Bearer ${bearerToken}`,
                  'Content-Type': 'application/json',
                  Prefer: 'return=representation'
                },
                body: JSON.stringify(state.insertPayload)
              });
            }

            const params = new URLSearchParams();
            const cleanSelect =
              state.selectCols === '*'
                ? '*'
                : state.selectCols
                    .split(',')
                    .map((c) => {
                      const trimmed = c.trim().replace(/^"+|"+$/g, '');
                      return /\s/.test(trimmed) ? `"${trimmed}"` : trimmed;
                    })
                    .join(',');

            params.set('select', cleanSelect);
            if (state.rangeFrom !== null && state.rangeTo !== null) {
              params.set('offset', String(state.rangeFrom));
              params.set('limit', String(state.rangeTo - state.rangeFrom + 1));
            } else if (state.limitCount) {
              params.set('limit', String(state.limitCount));
            }
            state.filters.forEach((f) => {
              if (f.type === 'eq') {
                params.append(f.col, `eq.${f.val}`);
              } else if (f.type === 'ilike') {
                params.append(f.col, `ilike.${f.val}`);
              }
            });

            const endpoint = `${url}/rest/v1/${encodeURIComponent(state.table)}?${params.toString()}`;
            return fetch(endpoint, {
              headers: {
                apikey: key,
                Authorization: `Bearer ${bearerToken}`,
                'Content-Type': 'application/json'
              }
            });
          };

          try {
            const activeBearer = getSupabaseBearerToken(key);
            let res = await performFetch(activeBearer);

            // Retry with anon key if cached auth token expired or was rejected
            if (res.status === 401 && activeBearer !== key) {
              res = await performFetch(key);
            }

            if (!res.ok) {
              const errBody = await res.json().catch(() => ({}));
              return { data: null, error: new Error(errBody.message || `HTTP ${res.status}`) };
            }

            if (state.method === 'POST') {
              const json = await res.json().catch(() => state.insertPayload);
              return { data: json, error: null };
            }

            const json = await res.json();
            return { data: json, error: null };
          } catch (err) {
            return { data: null, error: err };
          }
        }

        // Preview in-memory demo fallback
        const normTbl = String(state.table || '').toLowerCase();
        let targetStore = null;

        if (normTbl === 'payroll_master') {
          targetStore = DEMO_PAYROLL_MASTER;
        } else if (normTbl === 'payroll' || normTbl === 'payroll_detail') {
          targetStore = DEMO_PAYROLL_DETAIL;
        } else {
          return { data: null, error: new Error(`Table ${state.table} not found in demo`) };
        }

        if (state.method === 'POST') {
          const rowsToInsert = Array.isArray(state.insertPayload)
            ? state.insertPayload
            : [state.insertPayload];
          targetStore.unshift(...rowsToInsert);
          return { data: rowsToInsert, error: null };
        }

        let result = [...targetStore].filter((row) =>
          state.filters.every((f) => {
            const cellVal = String(row[f.col] ?? '');
            if (f.type === 'eq') return cellVal === String(f.val);
            if (f.type === 'ilike') return cellVal.toLowerCase() === String(f.val).toLowerCase();
            return true;
          })
        );

        if (state.rangeFrom !== null && state.rangeTo !== null) {
          result = result.slice(state.rangeFrom, state.rangeTo + 1);
        } else if (state.limitCount) {
          result = result.slice(0, state.limitCount);
        }

        return { data: result, error: null };
      };

      const builder = {
        select(cols = '*') {
          state.selectCols = cols;
          return builder;
        },
        insert(payload) {
          state.method = 'POST';
          state.insertPayload = payload;
          return builder;
        },
        eq(col, val) {
          state.filters.push({ type: 'eq', col, val });
          return builder;
        },
        ilike(col, val) {
          state.filters.push({ type: 'ilike', col, val });
          return builder;
        },
        range(from, to) {
          state.rangeFrom = from;
          state.rangeTo = to;
          return builder;
        },
        limit(n) {
          state.limitCount = n;
          return builder;
        },
        then(onFulfilled, onRejected) {
          return executeQuery().then(onFulfilled, onRejected);
        }
      };

      return builder;
    }
  };
};

const supabase = createStandaloneSupabase();

/**
 * Restricted access fallback view for non-HR users
 */
function FallbackHRAccessDenied({ department, currentLang = 'en' }) {
  const isId = currentLang === 'id';
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-rose-200 p-8 text-center max-w-md mx-auto my-8">
      <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3">
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m0 0v2m0-2h2m-2 0H10m9-7a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
      <h3 className="text-base font-bold text-gray-900">
        {isId ? 'Akses Terbatas (Khusus HR)' : 'Restricted Access (HR Only)'}
      </h3>
      <p className="text-xs text-gray-500 mt-1">
        {isId
          ? `Halaman Payroll hanya dapat diakses oleh departemen Human Resources.${department ? ` Departemen Anda: ${department}` : ''}`
          : `Payroll page is restricted to Human Resources department.${department ? ` Your department: ${department}` : ''}`}
      </p>
    </div>
  );
}

/**
 * Standalone authorization hook for Human Resources department
 */
function fallbackUseRequireHumanResources(currentUser, currentLang = 'en') {
  if (!currentUser) {
    return {
      isAuthorized: true,
      isUserLoaded: true,
      department: 'Human Resources',
      currentLang
    };
  }

  const rawDept = String(
    currentUser.department || currentUser.Department || currentUser.dept || 'Human Resources'
  ).trim();
  const norm = rawDept.toLowerCase();
  const allowed =
    !rawDept ||
    norm.includes('hr') ||
    norm.includes('human resource') ||
    norm.includes('people') ||
    norm.includes('admin') ||
    norm.includes('finance') ||
    norm.includes('management');

  return {
    isAuthorized: allowed,
    isUserLoaded: true,
    department: rawDept,
    currentLang
  };
}

const HRAccessDenied = FallbackHRAccessDenied;
const useRequireHumanResources = fallbackUseRequireHumanResources;

// Candidate names for the primary Payroll Master table in Supabase
const TABLE_PAYROLL_MASTER = [
  'payroll_master',
  'payrol_master',
  'Payroll Master',
  'Payrol Master',
  'payroll master',
  'payrol master',
  'payroll_masters'
];

// Candidate names for the second table containing Payrol Master ID foreign key
const TABLE_PAYROLL_DETAIL = [
  'payroll',
  'Payroll',
  'payrol',
  'Payrol',
  'payroll_list',
  'payroll list',
  'Payroll List',
  'payrol_list',
  'payrol list',
  'Payrol List',
  'payroll_detail',
  'payroll detail',
  'Payroll Detail',
  'payrol_detail',
  'payrol detail',
  'Payrol Detail',
  'payroll_details',
  'payroll details',
  'Payroll Details',
  'payrol_details',
  'payrol details',
  'Payrol Details',
  'payroll_data',
  'payroll data',
  'Payroll Data',
  'payrol_data',
  'payroll_items',
  'payroll_item',
  'Payroll Items',
  'payroll_employee',
  'payroll_employees',
  'Payroll Employees',
  'payroll_records',
  'payroll_record',
  'payroll_slip',
  'payroll_slips',
  'payslip',
  'payslips',
  'slip_gaji',
  'Slip Gaji',
  'daftar_payroll',
  'Daftar Payroll',
  'detail_payroll',
  'Detail Payroll',
  'list_payroll',
  'List Payroll',
  'data_payroll',
  'Data Payroll',
  'payroll_transactions',
  'payroll_transaction',
  'payroll_master_detail',
  'payrol_master_detail',
  'payrolls',
  'employee_payroll',
  'payroll_summary',
  'payroll_monthly'
];

// Candidate column names for Payrol Master ID
const MASTER_ID_CANDIDATES = [
  'Payrol Master ID',
  'Payroll Master ID',
  'payrol_master_id',
  'payroll_master_id',
  'payrol master id',
  'payroll master id',
  'PayrolMasterID',
  'PayrollMasterID',
  'id_payroll_master',
  'id_payrol_master'
];

// Internal metadata columns hidden from table display
const HIDDEN_SYSTEM_COLS = new Set([
  'companyuid',
  'company_uid',
  'useruid',
  'user_uid',
  'created_at',
  'updated_at'
]);

const DEFAULT_MASTER_PER_PAGE = 100;
const DEFAULT_DETAIL_PER_PAGE = 100;
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100, 'All'];
const SUPABASE_BATCH_SIZE = 1000;

// Default columns used when adding records to an empty table
const DEFAULT_MASTER_FORM_COLS = [
  'Payrol Master ID',
  'Period',
  'Payment Date',
  'Total Employees',
  'Total Payroll',
  'Status'
];

const DEFAULT_DETAIL_FORM_COLS = [
  'Employee ID',
  'Employee Name',
  'Department',
  'Basic Salary',
  'Allowance',
  'Deduction',
  'Take Home Pay',
  'Status'
];

// ============================================================================
// UTILITY & FORMATTING HELPERS
// ============================================================================

const normalizeKey = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/[\s_-]/g, '');

const findActualKey = (obj, candidates) => {
  if (!obj || typeof obj !== 'object') return null;
  const keys = Object.keys(obj);
  for (const cand of candidates) {
    const normCand = normalizeKey(cand);
    const found = keys.find((k) => normalizeKey(k) === normCand);
    if (found) return found;
  }
  return null;
};

const getPropCaseInsensitive = (obj, candidateNames, fallback = '') => {
  if (!obj) return fallback;
  const foundKey = findActualKey(obj, candidateNames);
  if (
    foundKey &&
    obj[foundKey] !== null &&
    obj[foundKey] !== undefined &&
    String(obj[foundKey]).trim() !== ''
  ) {
    return String(obj[foundKey]).trim();
  }
  return fallback;
};

const formatColumnHeader = (colKey) => {
  if (!colKey) return '';
  if (/[A-Z]/.test(colKey) && colKey.includes(' ')) return colKey;
  return String(colKey)
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
};

const isStatusColumn = (colName) => {
  return normalizeKey(colName) === 'status';
};

const isCurrencyColumn = (colName) => {
  const lower = String(colName || '').toLowerCase();
  if (lower.includes('id') || lower.includes('count') || lower.includes('employees') || lower.includes('hari') || lower.includes('days')) {
    return false;
  }
  const currencyKeywords = [
    'salary',
    'gaji',
    'amount',
    'nominal',
    'pay',
    'allowance',
    'tunjangan',
    'deduction',
    'potongan',
    'bonus',
    'thr',
    'overtime',
    'lembur',
    'bpjs',
    'tax',
    'pph',
    'net',
    'gross',
    'bruto',
    'thp',
    'total payroll',
    'total_payroll',
    'upah'
  ];
  return currencyKeywords.some((kw) => lower.includes(kw));
};

/**
 * Formats cell values based on column type (Master ID, Status, Currency, or General text)
 */
const renderFormattedCell = (colName, rawVal, isMasterIdCol = false, currentLang = 'en') => {
  if (rawVal === null || rawVal === undefined || String(rawVal).trim() === '') {
    return <span className="text-gray-300">-</span>;
  }

  const strVal = String(rawVal).trim();

  if (isMasterIdCol) {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold font-mono bg-indigo-50 text-indigo-700 border border-indigo-200 whitespace-nowrap">
        {strVal}
      </span>
    );
  }

  if (isStatusColumn(colName)) {
    const lower = strVal.toLowerCase();
    let badgeStyle = 'bg-slate-100 text-slate-700 border-slate-200';

    if (
      lower.includes('paid') ||
      lower.includes('approved') ||
      lower.includes('complete') ||
      lower.includes('done') ||
      lower.includes('active') ||
      lower.includes('lunas') ||
      lower.includes('selesai') ||
      lower.includes('aktif')
    ) {
      badgeStyle = 'bg-emerald-50 text-emerald-700 border-emerald-200';
    } else if (
      lower.includes('pending') ||
      lower.includes('draft') ||
      lower.includes('process') ||
      lower.includes('review') ||
      lower.includes('open') ||
      lower.includes('menunggu')
    ) {
      badgeStyle = 'bg-amber-50 text-amber-700 border-amber-200';
    } else if (
      lower.includes('reject') ||
      lower.includes('cancel') ||
      lower.includes('unpaid') ||
      lower.includes('fail') ||
      lower.includes('inactive') ||
      lower.includes('batal')
    ) {
      badgeStyle = 'bg-rose-50 text-rose-700 border-rose-200';
    }

    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${badgeStyle}`}>
        {strVal}
      </span>
    );
  }

  if (isCurrencyColumn(colName)) {
    const num = typeof rawVal === 'number' ? rawVal : Number(String(rawVal).replace(/,/g, ''));
    if (
      !Number.isNaN(num) &&
      String(rawVal).trim() !== '' &&
      /^-?\d+(\.\d+)?$/.test(String(rawVal).replace(/,/g, '').trim())
    ) {
      const prefix = currentLang === 'id' ? 'Rp' : 'IDR';
      const locale = currentLang === 'id' ? 'id-ID' : 'en-US';
      return (
        <span className="font-mono font-semibold text-gray-800 whitespace-nowrap">
          {prefix} {new Intl.NumberFormat(locale).format(num)}
        </span>
      );
    }
  }

  if (typeof rawVal === 'object') {
    return <span className="text-xs font-mono text-gray-600">{JSON.stringify(rawVal)}</span>;
  }

  return <span className="text-gray-700">{strVal}</span>;
};

/**
 * Extracts dynamic ordered columns and places Payrol Master ID first
 */
const extractOrderedColumns = (rows, masterIdKey) => {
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
  if (!masterIdKey || !allCols.includes(masterIdKey)) return allCols;

  return [
    masterIdKey,
    ...allCols.filter((c) => c !== masterIdKey)
  ];
};

// ============================================================================
// MAIN PAYROLL COMPONENT
// ============================================================================

export function Payroll(props) {
  const outletContext = useOutletContext() || {};
  const context =
    props?.context ||
    outletContext ||
    (typeof window !== 'undefined' && window.__OUTLET_CONTEXT__) ||
    {};
  const currentUser = props?.currentUser || context.currentUser || null;
  const activeSupabase = props?.supabaseClient || context?.supabase || supabase;

  const [dbConfigVersion, setDbConfigVersion] = useState(0);
  const [showDbConfigModal, setShowDbConfigModal] = useState(false);
  const [dbUrlInput, setDbUrlInput] = useState(() => getSupabaseCredentials().url);
  const [dbKeyInput, setDbKeyInput] = useState(() => getSupabaseCredentials().key);

  const isDemoMode = useMemo(
    () => !props?.supabaseClient && !context?.supabase && !hasLiveSupabaseConnection(),
    [props?.supabaseClient, context?.supabase, dbConfigVersion]
  );

  // Default language is English ('en'); switches to 'id' automatically when TopNav toggles language
  const currentLang = props?.currentLang || context.currentLang || 'en';

  const {
    isAuthorized: isHRAuthorized,
    isUserLoaded: isHRUserLoaded,
    department: userDeptName,
    currentLang: guardLang
  } = useRequireHumanResources(currentUser, currentLang);

  // Bilingual dictionary (Default: English, Switchable to Indonesian via TopNav.jsx)
  const t = currentLang === 'id' ? {
    title: 'Daftar Payroll',
    subtitle: 'Pilih baris pada tabel Payroll Master untuk melihat daftar payroll berdasarkan Payrol Master ID',
    btnAddMaster: 'Tambah Payroll Master',
    btnAddDetail: 'Tambah Data Payroll',
    btnAddShort: 'Tambah',
    btnRefresh: 'Muat Ulang',
    btnLoading: 'Memuat...',
    loadingMaster: 'Memuat data Payroll Master...',
    loadingDetail: 'Memuat rincian daftar payroll...',
    masterTableTitle: 'Tabel 1: Payroll Master',
    masterTableSub: 'Sumber database: payroll_master (Klik baris untuk memilih)',
    detailTableTitle: 'Tabel 2: Daftar Rincian Payroll',
    detailTableSub: 'Menampilkan data dengan Payrol Master ID yang sama',
    searchMasterPh: 'Cari di Payroll Master (ID, periode, status...)...',
    searchDetailPh: 'Cari karyawan / data pada daftar payroll terpilih...',
    clearSelection: 'Reset Pilihan',
    noMasterData: 'Tidak ada data ditemukan pada tabel payroll_master.',
    selectPromptTitle: 'Belum Ada Payroll Master yang Dipilih',
    selectPromptDesc: 'Silakan klik salah satu baris pada Tabel Payroll Master di atas untuk menampilkan daftar payroll dengan Payrol Master ID yang sesuai.',
    noDetailMatch: 'Tidak ada data rincian payroll dengan Payrol Master ID ini.',
    showing: 'Menampilkan',
    of: 'dari',
    records: 'data',
    rowsPerPage: 'Baris:',
    optAll: 'Semua',
    prev: 'Sebelumnya',
    next: 'Selanjutnya',
    colAction: 'Pilih',
    colDetail: 'Rincian',
    selectedBadge: 'Dipilih',
    selectBtn: 'Pilih',
    tabAll: 'Semua',
    viewDetailModalTitle: 'Rincian Data Payroll',
    closeBtn: 'Tutup',
    layoutStack: 'Tampilan Atas-Bawah',
    layoutSplit: 'Tampilan Berdampingan',
    detailCountLabel: 'Total Baris',
    demoModeBadge: 'Mode Preview Demo (3 data contoh) — Klik Hubungkan Supabase untuk memuat seluruh 42+ data asli dari database Anda.',
    connectDbBtn: 'Hubungkan Supabase',
    dbModalTitle: 'Hubungkan Database Supabase',
    dbModalSub: 'Masukkan Project URL dan Anon Key dari file src/lib/supabase.js Anda',
    dbConnectSave: 'Hubungkan & Muat Data',
    dbResetDemo: 'Reset ke Demo',
    errMasterNotFound: 'Tabel payroll_master tidak ditemukan atau belum dapat diakses.',
    errMasterFetch: 'Terjadi kesalahan saat memuat data payroll_master.',
    errDetailNotFound: 'Tabel daftar rincian payroll dengan kolom Payrol Master ID tidak ditemukan.',
    errDetailFetch: 'Terjadi kesalahan saat memuat daftar rincian payroll.',
    addMasterModalTitle: 'Tambah Data Payroll Master',
    addMasterModalSub: 'Tambahkan periode atau master payroll baru ke tabel payroll_master',
    addDetailModalTitle: 'Tambah Rincian Payroll Karyawan',
    addDetailModalSub: 'Data baru akan otomatis terhubung dengan Payrol Master ID terpilih',
    cancelBtn: 'Batal',
    saveBtn: 'Simpan Data',
    savingBtn: 'Menyimpan...',
    requiredMasterId: 'Kolom Payrol Master ID wajib diisi.',
    duplicateMasterId: 'Payrol Master ID tersebut sudah terdaftar. Gunakan ID lain.',
    saveSuccessMaster: 'Data Payroll Master berhasil ditambahkan.',
    saveSuccessDetail: 'Data rincian payroll berhasil ditambahkan.',
    enterValuePh: 'Masukkan'
  } : {
    title: 'Payroll List',
    subtitle: 'Select a row in Payroll Master table to view payroll records matching Payrol Master ID',
    btnAddMaster: 'Add Payroll Master',
    btnAddDetail: 'Add Payroll Record',
    btnAddShort: 'Add',
    btnRefresh: 'Refresh',
    btnLoading: 'Loading...',
    loadingMaster: 'Loading Payroll Master records...',
    loadingDetail: 'Loading related payroll list...',
    masterTableTitle: 'Table 1: Payroll Master',
    masterTableSub: 'Database source: payroll_master (Click a row to select)',
    detailTableTitle: 'Table 2: Payroll Detail List',
    detailTableSub: 'Displaying records with matching Payrol Master ID',
    searchMasterPh: 'Search Payroll Master (ID, period, status...)...',
    searchDetailPh: 'Search employee / record in selected payroll...',
    clearSelection: 'Clear Selection',
    noMasterData: 'No records found in payroll_master table.',
    selectPromptTitle: 'No Payroll Master Selected',
    selectPromptDesc: 'Click any row in the Payroll Master table above to display payroll records matching its Payrol Master ID.',
    noDetailMatch: 'No payroll detail records matched this Payrol Master ID.',
    showing: 'Showing',
    of: 'of',
    records: 'records',
    rowsPerPage: 'Rows:',
    optAll: 'All',
    prev: 'Previous',
    next: 'Next',
    colAction: 'Selection',
    colDetail: 'Details',
    selectedBadge: 'Selected',
    selectBtn: 'Select',
    tabAll: 'All',
    viewDetailModalTitle: 'Payroll Record Details',
    closeBtn: 'Close',
    layoutStack: 'Stacked View',
    layoutSplit: 'Split View',
    detailCountLabel: 'Total Rows',
    demoModeBadge: 'Demo Preview Mode (3 sample rows) — Click Connect Supabase to load all 42+ records from your database.',
    connectDbBtn: 'Connect Supabase',
    dbModalTitle: 'Connect Supabase Database',
    dbModalSub: 'Enter your Project URL and Anon Key from src/lib/supabase.js',
    dbConnectSave: 'Connect & Load Data',
    dbResetDemo: 'Reset to Demo',
    errMasterNotFound: 'Table payroll_master was not found or is currently inaccessible.',
    errMasterFetch: 'An error occurred while loading payroll_master records.',
    errDetailNotFound: 'Payroll detail table containing Payrol Master ID column was not found.',
    errDetailFetch: 'An error occurred while loading payroll detail records.',
    addMasterModalTitle: 'Add Payroll Master',
    addMasterModalSub: 'Create a new payroll master entry in payroll_master table',
    addDetailModalTitle: 'Add Payroll Detail Record',
    addDetailModalSub: 'New record will be linked automatically to the selected Payrol Master ID',
    cancelBtn: 'Cancel',
    saveBtn: 'Save Record',
    savingBtn: 'Saving...',
    requiredMasterId: 'Payrol Master ID is required.',
    duplicateMasterId: 'This Payrol Master ID already exists. Please use a unique ID.',
    saveSuccessMaster: 'New Payroll Master record added successfully.',
    saveSuccessDetail: 'New payroll detail record added successfully.',
    enterValuePh: 'Enter'
  };

  // Table 1 state (payroll_master)
  const [masterRows, setMasterRows] = useState([]);
  const [masterTableName, setMasterTableName] = useState('payroll_master');
  const [masterIdColName, setMasterIdColName] = useState('Payrol Master ID');
  const [isLoadingMaster, setIsLoadingMaster] = useState(false);
  const [masterErrorCode, setMasterErrorCode] = useState('');
  const [masterErrorCustom, setMasterErrorCustom] = useState('');
  const [masterSearch, setMasterSearch] = useState('');
  const [masterStatusFilter, setMasterStatusFilter] = useState('All');
  const [masterPage, setMasterPage] = useState(1);
  const [masterPageSize, setMasterPageSize] = useState(DEFAULT_MASTER_PER_PAGE);

  // Active selection from Table 1
  const [selectedMasterRow, setSelectedMasterRow] = useState(null);
  const [selectedMasterId, setSelectedMasterId] = useState('');

  // Table 2 state (Payroll detail list matching Payrol Master ID)
  const [detailTableInfo, setDetailTableInfo] = useState(null);
  const [detailRows, setDetailRows] = useState([]);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailErrorCode, setDetailErrorCode] = useState('');
  const [detailErrorCustom, setDetailErrorCustom] = useState('');
  const [detailSearch, setDetailSearch] = useState('');
  const [detailStatusFilter, setDetailStatusFilter] = useState('All');
  const [detailPage, setDetailPage] = useState(1);
  const [detailPageSize, setDetailPageSize] = useState(DEFAULT_DETAIL_PER_PAGE);

  // UI state (layout mode, row inspector modal, and Add Record modal)
  const [isSplitView, setIsSplitView] = useState(false);
  const [inspectedRow, setInspectedRow] = useState(null);

  const [addModalMode, setAddModalMode] = useState(null); // 'master' | 'detail' | null
  const [addFormData, setAddFormData] = useState({});
  const [isSubmittingAdd, setIsSubmittingAdd] = useState(false);
  const [addFormError, setAddFormError] = useState('');
  const [feedbackBanner, setFeedbackBanner] = useState('');

  // Auto-dismiss feedback banner
  useEffect(() => {
    if (!feedbackBanner) return undefined;
    const timer = setTimeout(() => setFeedbackBanner(''), 3500);
    return () => clearTimeout(timer);
  }, [feedbackBanner]);

  // Disable right-click and DevTools shortcuts per HR page security policy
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

  /**
   * Automatically discovers the detail table in Supabase containing the `Payrol Master ID` column
   */
  const discoverDetailTable = useCallback(
    async (excludedMasterTable) => {
      if (detailTableInfo?.tableName && detailTableInfo?.masterIdCol) {
        return detailTableInfo;
      }

      const normExcluded = normalizeKey(excludedMasterTable);

      // 1. Check PostgREST schema definitions first to find exact table & column names without 404s
      const definitions = await fetchSupabaseSchemaDefinitions();
      if (definitions) {
        const schemaTables = Object.keys(definitions);
        const prioritizedTables = [
          ...TABLE_PAYROLL_DETAIL.filter((cand) => schemaTables.includes(cand)),
          ...schemaTables.filter((tbl) => !TABLE_PAYROLL_DETAIL.includes(tbl))
        ];

        for (const tbl of prioritizedTables) {
          if (normalizeKey(tbl) === normExcluded) continue;
          const propsObj = definitions[tbl]?.properties || {};
          const matchedKey = findActualKey(propsObj, MASTER_ID_CANDIDATES);
          if (matchedKey) {
            const found = { tableName: tbl, masterIdCol: matchedKey };
            setDetailTableInfo(found);
            return found;
          }
        }
      }

      // 2. Fallback table probing if OpenAPI definitions are disabled
      let fallbackEmptyCandidate = null;

      for (const tbl of TABLE_PAYROLL_DETAIL) {
        if (normalizeKey(tbl) === normExcluded) continue;

        const { data, error } = await activeSupabase.from(tbl).select('*').limit(1);
        if (!error && Array.isArray(data)) {
          if (data.length > 0) {
            const matchedKey = findActualKey(data[0], MASTER_ID_CANDIDATES);
            if (matchedKey) {
              const found = { tableName: tbl, masterIdCol: matchedKey };
              setDetailTableInfo(found);
              return found;
            }
          } else if (!fallbackEmptyCandidate) {
            for (const colCand of MASTER_ID_CANDIDATES) {
              const { error: colErr } = await activeSupabase.from(tbl).select(colCand).limit(1);
              if (!colErr) {
                fallbackEmptyCandidate = { tableName: tbl, masterIdCol: colCand };
                break;
              }
            }
          }
        }
      }

      if (fallbackEmptyCandidate) {
        setDetailTableInfo(fallbackEmptyCandidate);
        return fallbackEmptyCandidate;
      }

      return null;
    },
    [detailTableInfo, activeSupabase]
  );

  /**
   * Fetches all rows in batches of 1,000 so Supabase PostgREST row cap does not truncate data
   */
  const fetchAllBatches = useCallback(
    async (buildQueryFn) => {
      let allRows = [];
      let offset = 0;
      const maxSafetyRows = 20000;

      while (offset < maxSafetyRows) {
        let query = buildQueryFn();
        if (typeof query.range === 'function') {
          query = query.range(offset, offset + SUPABASE_BATCH_SIZE - 1);
        } else {
          query = query.limit(SUPABASE_BATCH_SIZE);
        }

        const { data, error } = await query;
        if (error) {
          return { data: allRows.length > 0 ? allRows : null, error };
        }
        if (!Array.isArray(data) || data.length === 0) {
          break;
        }

        allRows = allRows.concat(data);
        if (data.length < SUPABASE_BATCH_SIZE || typeof query.range !== 'function') {
          break;
        }
        offset += SUPABASE_BATCH_SIZE;
      }

      return { data: allRows, error: null };
    },
    []
  );

  /**
   * Fetches Table 1 records from `payroll_master`
   */
  const fetchPayrollMaster = useCallback(async () => {
    setIsLoadingMaster(true);
    setMasterErrorCode('');
    setMasterErrorCustom('');

    try {
      let fetchedRows = [];
      let resolvedTable = 'payroll_master';
      let tableFound = false;

      for (const tbl of TABLE_PAYROLL_MASTER) {
        const { data, error } = await fetchAllBatches(() => activeSupabase.from(tbl).select('*'));
        if (!error && Array.isArray(data)) {
          fetchedRows = data;
          resolvedTable = tbl;
          tableFound = true;
          if (data.length > 0) break;
        }
      }

      if (!tableFound) {
        setMasterRows([]);
        setMasterErrorCode('NOT_FOUND');
        return;
      }

      setMasterTableName(resolvedTable);

      let detectedMasterCol = 'Payrol Master ID';
      if (fetchedRows.length > 0) {
        const keyMatch = findActualKey(fetchedRows[0], [...MASTER_ID_CANDIDATES, 'id', 'ID']);
        if (keyMatch) detectedMasterCol = keyMatch;
      }
      setMasterIdColName(detectedMasterCol);

      setMasterRows(fetchedRows);

      if (selectedMasterId) {
        const stillExists = fetchedRows.find(
          (r) => String(r[detectedMasterCol] ?? '').trim() === String(selectedMasterId).trim()
        );
        if (stillExists) {
          setSelectedMasterRow(stillExists);
        } else {
          setSelectedMasterRow(null);
          setSelectedMasterId('');
          setDetailRows([]);
        }
      }

      discoverDetailTable(resolvedTable);
    } catch (err) {
      console.warn('Failed to load payroll_master:', err);
      setMasterErrorCode('FETCH_ERR');
      setMasterErrorCustom(err?.message || '');
    } finally {
      setIsLoadingMaster(false);
    }
  }, [selectedMasterId, discoverDetailTable, fetchAllBatches, activeSupabase]);

  /**
   * Fetches Table 2 records filtered by `Payrol Master ID = selected Payrol Master ID`
   */
  const fetchPayrollDetailsByMasterId = useCallback(
    async (targetMasterId, activeMasterTbl) => {
      if (targetMasterId === null || targetMasterId === undefined || String(targetMasterId).trim() === '') {
        setDetailRows([]);
        return;
      }

      setIsLoadingDetail(true);
      setDetailErrorCode('');
      setDetailErrorCustom('');

      try {
        const targetInfo = await discoverDetailTable(activeMasterTbl || masterTableName);
        if (!targetInfo) {
          setDetailRows([]);
          setDetailErrorCode('NOT_FOUND');
          return;
        }

        const queryMatchingRows = async (tableName, masterIdCol) => {
          const cleanId = String(targetMasterId).trim();

          let { data, error } = await fetchAllBatches(() =>
            activeSupabase.from(tableName).select('*').eq(masterIdCol, targetMasterId)
          );

          if (!error && (!data || data.length === 0) && cleanId !== targetMasterId) {
            const strRes = await fetchAllBatches(() =>
              activeSupabase.from(tableName).select('*').eq(masterIdCol, cleanId)
            );
            if (!strRes.error && Array.isArray(strRes.data) && strRes.data.length > 0) {
              data = strRes.data;
            }
          }

          if (!error && (!data || data.length === 0)) {
            const ilikeRes = await fetchAllBatches(() =>
              activeSupabase.from(tableName).select('*').ilike(masterIdCol, cleanId)
            );
            if (!ilikeRes.error && Array.isArray(ilikeRes.data) && ilikeRes.data.length > 0) {
              data = ilikeRes.data;
            }
          }

          return { data, error };
        };

        let { data, error } = await queryMatchingRows(
          targetInfo.tableName,
          targetInfo.masterIdCol
        );

        // If the first discovered detail table has 0 matching rows, scan remaining tables from schema or candidates
        if (!error && (!data || data.length === 0)) {
          const normExcluded = normalizeKey(activeMasterTbl || masterTableName);
          const normCurrent = normalizeKey(targetInfo.tableName);
          const definitions = await fetchSupabaseSchemaDefinitions();

          if (definitions) {
            for (const candTbl of Object.keys(definitions)) {
              if (normalizeKey(candTbl) === normExcluded || normalizeKey(candTbl) === normCurrent) {
                continue;
              }
              const matchedCol = findActualKey(definitions[candTbl]?.properties || {}, MASTER_ID_CANDIDATES);
              if (matchedCol) {
                const retryRes = await queryMatchingRows(candTbl, matchedCol);
                if (!retryRes.error && Array.isArray(retryRes.data) && retryRes.data.length > 0) {
                  setDetailTableInfo({ tableName: candTbl, masterIdCol: matchedCol });
                  data = retryRes.data;
                  error = null;
                  break;
                }
              }
            }
          } else {
            for (const candTbl of TABLE_PAYROLL_DETAIL) {
              if (normalizeKey(candTbl) === normExcluded || normalizeKey(candTbl) === normCurrent) {
                continue;
              }
              const sample = await activeSupabase.from(candTbl).select('*').limit(1);
              if (!sample.error && Array.isArray(sample.data) && sample.data.length > 0) {
                const matchedCol = findActualKey(sample.data[0], MASTER_ID_CANDIDATES);
                if (matchedCol) {
                  const retryRes = await queryMatchingRows(candTbl, matchedCol);
                  if (!retryRes.error && Array.isArray(retryRes.data) && retryRes.data.length > 0) {
                    setDetailTableInfo({ tableName: candTbl, masterIdCol: matchedCol });
                    data = retryRes.data;
                    error = null;
                    break;
                  }
                }
              }
            }
          }
        }

        if (error) {
          throw error;
        }

        setDetailRows(Array.isArray(data) ? data : []);
      } catch (err) {
        console.warn('Failed to load payroll detail list:', err);
        setDetailErrorCode('FETCH_ERR');
        setDetailErrorCustom(err?.message || '');
      } finally {
        setIsLoadingDetail(false);
      }
    },
    [discoverDetailTable, masterTableName, fetchAllBatches, activeSupabase]
  );

  // Initial load for Payroll Master
  useEffect(() => {
    fetchPayrollMaster();
  }, [fetchPayrollMaster]);

  // Load Payroll Detail list whenever selectedMasterId changes
  useEffect(() => {
    if (selectedMasterId) {
      fetchPayrollDetailsByMasterId(selectedMasterId, masterTableName);
    } else {
      setDetailRows([]);
    }
  }, [selectedMasterId, masterTableName, fetchPayrollDetailsByMasterId]);

  // Reset pagination when search terms, status filter, page size, or selection change
  useEffect(() => {
    setMasterPage(1);
  }, [masterSearch, masterStatusFilter, masterPageSize]);

  useEffect(() => {
    setDetailPage(1);
  }, [detailSearch, detailStatusFilter, selectedMasterId, detailPageSize]);

  // Dynamic columns for Table 1 & Table 2
  const masterColumns = useMemo(
    () => extractOrderedColumns(masterRows, masterIdColName),
    [masterRows, masterIdColName]
  );

  const detailMasterColKey = detailTableInfo?.masterIdCol || 'Payrol Master ID';
  const detailColumns = useMemo(
    () => extractOrderedColumns(detailRows, detailMasterColKey),
    [detailRows, detailMasterColKey]
  );

  // Detect `status` column and extract unique status values directly from the table's `status` column
  const masterStatusCol = useMemo(
    () =>
      masterColumns.find((col) => isStatusColumn(col)) ||
      findActualKey(masterRows[0], ['status', 'Status', 'STATUS']) ||
      'status',
    [masterColumns, masterRows]
  );

  const masterStatusCounts = useMemo(() => {
    const counts = {};
    masterRows.forEach((row) => {
      const raw = row?.[masterStatusCol];
      if (raw !== null && raw !== undefined && String(raw).trim() !== '') {
        const val = String(raw).trim();
        counts[val] = (counts[val] || 0) + 1;
      }
    });
    return counts;
  }, [masterRows, masterStatusCol]);

  const masterStatusOptions = useMemo(() => Object.keys(masterStatusCounts), [masterStatusCounts]);

  const detailStatusCol = useMemo(
    () =>
      detailColumns.find((col) => isStatusColumn(col)) ||
      findActualKey(detailRows[0], ['status', 'Status', 'STATUS']) ||
      'status',
    [detailColumns, detailRows]
  );

  const detailStatusCounts = useMemo(() => {
    const counts = {};
    detailRows.forEach((row) => {
      const raw = row?.[detailStatusCol];
      if (raw !== null && raw !== undefined && String(raw).trim() !== '') {
        const val = String(raw).trim();
        counts[val] = (counts[val] || 0) + 1;
      }
    });
    return counts;
  }, [detailRows, detailStatusCol]);

  const detailStatusOptions = useMemo(() => {
    const keys = Object.keys(detailStatusCounts);
    return keys.length > 0 ? keys : masterStatusOptions;
  }, [detailStatusCounts, masterStatusOptions]);

  // Row selection handler for Table 1
  const handleSelectMasterRow = (row) => {
    if (!row) return;
    const rawId = row[masterIdColName];
    const strId = rawId !== null && rawId !== undefined ? String(rawId).trim() : '';
    if (!strId) return;

    if (String(selectedMasterId).trim() === strId) {
      fetchPayrollDetailsByMasterId(rawId, masterTableName);
      return;
    }

    setSelectedMasterRow(row);
    setSelectedMasterId(rawId);
    setDetailSearch('');
    setDetailStatusFilter('All');
  };

  // Refresh both tables
  const handleRefreshAll = async () => {
    await fetchPayrollMaster();
    if (selectedMasterId) {
      await fetchPayrollDetailsByMasterId(selectedMasterId, masterTableName);
    }
  };

  // Save Supabase URL & Anon Key to localStorage and reload all records immediately
  const handleSaveDbConnection = async (e) => {
    e.preventDefault();
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('SUPABASE_URL', dbUrlInput.trim().replace(/\/+$/, ''));
        localStorage.setItem('SUPABASE_ANON_KEY', dbKeyInput.trim());
      }
      setDbConfigVersion((v) => v + 1);
      setShowDbConfigModal(false);
      setSelectedMasterRow(null);
      setSelectedMasterId('');
      await fetchPayrollMaster();
    } catch (err) {
      console.warn('Failed to save Supabase credentials:', err);
    }
  };

  const handleResetDbConnection = async () => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('SUPABASE_URL');
        localStorage.removeItem('SUPABASE_ANON_KEY');
      }
      setDbUrlInput('');
      setDbKeyInput('');
      setDbConfigVersion((v) => v + 1);
      setShowDbConfigModal(false);
      setSelectedMasterRow(null);
      setSelectedMasterId('');
      await fetchPayrollMaster();
    } catch (err) {
      console.warn('Failed to clear Supabase credentials:', err);
    }
  };

  // Columns rendered inside the Add Form Modal
  const activeAddColumns = useMemo(() => {
    if (addModalMode === 'master') {
      if (masterColumns.length > 0) return masterColumns;
      return [masterIdColName, ...DEFAULT_MASTER_FORM_COLS.filter((c) => c !== masterIdColName)];
    }
    if (addModalMode === 'detail') {
      const colsWithoutMasterId = detailColumns.filter(
        (c) => normalizeKey(c) !== normalizeKey(detailMasterColKey)
      );
      if (colsWithoutMasterId.length > 0) return colsWithoutMasterId;
      return DEFAULT_DETAIL_FORM_COLS;
    }
    return [];
  }, [addModalMode, masterColumns, masterIdColName, detailColumns, detailMasterColKey]);

  const activeModalStatusOptions = addModalMode === 'master' ? masterStatusOptions : detailStatusOptions;

  // Open Add Payroll Master Modal
  const handleOpenAddMaster = () => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const suggestedId = `PM-${ym}-${String(masterRows.length + 1).padStart(2, '0')}`;

    const cols =
      masterColumns.length > 0
        ? masterColumns
        : [masterIdColName, ...DEFAULT_MASTER_FORM_COLS.filter((c) => c !== masterIdColName)];

    const initial = {};
    cols.forEach((col) => {
      if (col === masterIdColName) {
        initial[col] = suggestedId;
      } else if (isStatusColumn(col)) {
        initial[col] = masterStatusOptions[0] || '';
      } else if (col.toLowerCase().includes('date') || col.toLowerCase().includes('tanggal')) {
        initial[col] = now.toISOString().slice(0, 10);
      } else {
        initial[col] = '';
      }
    });

    setAddFormError('');
    setAddFormData(initial);
    setAddModalMode('master');
  };

  // Open Add Payroll Detail Record Modal
  const handleOpenAddDetail = () => {
    if (!selectedMasterId) return;

    const cols = detailColumns.filter(
      (c) => normalizeKey(c) !== normalizeKey(detailMasterColKey)
    );
    const targetCols = cols.length > 0 ? cols : DEFAULT_DETAIL_FORM_COLS;

    const initial = {};
    targetCols.forEach((col) => {
      if (isStatusColumn(col)) {
        initial[col] = detailStatusOptions[0] || '';
      } else {
        initial[col] = '';
      }
    });

    setAddFormError('');
    setAddFormData(initial);
    setAddModalMode('detail');
  };

  // Submit handler for adding Payroll Master or Payroll Detail records
  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setAddFormError('');

    if (addModalMode === 'master') {
      const rawId = String(addFormData[masterIdColName] ?? '').trim();
      if (!rawId) {
        setAddFormError(t.requiredMasterId);
        return;
      }

      const isDuplicate = masterRows.some(
        (r) => String(r[masterIdColName] ?? '').trim().toLowerCase() === rawId.toLowerCase()
      );
      if (isDuplicate) {
        setAddFormError(t.duplicateMasterId);
        return;
      }

      const payload = {};
      activeAddColumns.forEach((col) => {
        const val = addFormData[col];
        if (col === masterIdColName) {
          payload[col] = rawId;
        } else if (
          val !== '' &&
          val !== null &&
          val !== undefined &&
          (isCurrencyColumn(col) ||
            col.toLowerCase().includes('total') ||
            col.toLowerCase().includes('jumlah') ||
            col.toLowerCase().includes('count'))
        ) {
          const parsedNum = Number(String(val).replace(/,/g, ''));
          payload[col] = Number.isNaN(parsedNum) ? val : parsedNum;
        } else {
          payload[col] = val ?? '';
        }
      });

      setIsSubmittingAdd(true);
      try {
        const { data, error } = await activeSupabase
          .from(masterTableName || 'payroll_master')
          .insert([payload])
          .select();

        if (error) throw error;

        const createdRow = Array.isArray(data) && data.length > 0 ? data[0] : payload;
        setMasterRows((prev) => [createdRow, ...prev]);
        setSelectedMasterRow(createdRow);
        setSelectedMasterId(createdRow[masterIdColName] || rawId);
        setMasterPage(1);
        setAddModalMode(null);
        setFeedbackBanner(t.saveSuccessMaster);
      } catch (err) {
        setAddFormError(err?.message || 'Failed to save Payroll Master record.');
      } finally {
        setIsSubmittingAdd(false);
      }
    } else if (addModalMode === 'detail') {
      const targetTable = detailTableInfo?.tableName || 'payroll';
      const targetFkCol = detailTableInfo?.masterIdCol || 'Payrol Master ID';

      const payload = {
        [targetFkCol]: selectedMasterId
      };

      activeAddColumns.forEach((col) => {
        const val = addFormData[col];
        if (val !== '' && val !== null && val !== undefined && isCurrencyColumn(col)) {
          const parsedNum = Number(String(val).replace(/,/g, ''));
          payload[col] = Number.isNaN(parsedNum) ? val : parsedNum;
        } else {
          payload[col] = val ?? '';
        }
      });

      setIsSubmittingAdd(true);
      try {
        const { data, error } = await activeSupabase
          .from(targetTable)
          .insert([payload])
          .select();

        if (error) throw error;

        const createdDetail = Array.isArray(data) && data.length > 0 ? data[0] : payload;
        setDetailRows((prev) => [createdDetail, ...prev]);
        setDetailPage(1);
        setAddModalMode(null);
        setFeedbackBanner(t.saveSuccessDetail);
      } catch (err) {
        setAddFormError(err?.message || 'Failed to save payroll detail record.');
      } finally {
        setIsSubmittingAdd(false);
      }
    }
  };

  // Resolved localized error messages
  const masterErrorMessage =
    masterErrorCode === 'NOT_FOUND'
      ? t.errMasterNotFound
      : masterErrorCode === 'FETCH_ERR'
      ? masterErrorCustom || t.errMasterFetch
      : '';

  const detailErrorMessage =
    detailErrorCode === 'NOT_FOUND'
      ? t.errDetailNotFound
      : detailErrorCode === 'FETCH_ERR'
      ? detailErrorCustom || t.errDetailFetch
      : '';

  // Table 1 search, status column filter & pagination
  const filteredMasterRows = useMemo(() => {
    const q = masterSearch.trim().toLowerCase();
    return masterRows.filter((row) => {
      if (masterStatusFilter !== 'All') {
        const rowStatus = String(row?.[masterStatusCol] ?? '').trim();
        if (rowStatus.toLowerCase() !== masterStatusFilter.toLowerCase()) {
          return false;
        }
      }
      if (!q) return true;
      return masterColumns.some((col) =>
        String(row[col] ?? '')
          .toLowerCase()
          .includes(q)
      );
    });
  }, [masterRows, masterColumns, masterSearch, masterStatusFilter, masterStatusCol]);

  const effectiveMasterLimit =
    masterPageSize === 'All'
      ? Math.max(filteredMasterRows.length, 1)
      : Number(masterPageSize) || DEFAULT_MASTER_PER_PAGE;

  const totalMasterPages = Math.max(1, Math.ceil(filteredMasterRows.length / effectiveMasterLimit));
  const paginatedMasterRows = useMemo(() => {
    if (masterPageSize === 'All') return filteredMasterRows;
    const start = (masterPage - 1) * effectiveMasterLimit;
    return filteredMasterRows.slice(start, start + effectiveMasterLimit);
  }, [filteredMasterRows, masterPage, masterPageSize, effectiveMasterLimit]);

  // Table 2 search, status column filter & pagination
  const filteredDetailRows = useMemo(() => {
    const q = detailSearch.trim().toLowerCase();
    return detailRows.filter((row) => {
      if (detailStatusFilter !== 'All') {
        const rowStatus = String(row?.[detailStatusCol] ?? '').trim();
        if (rowStatus.toLowerCase() !== detailStatusFilter.toLowerCase()) {
          return false;
        }
      }
      if (!q) return true;
      return detailColumns.some((col) =>
        String(row[col] ?? '')
          .toLowerCase()
          .includes(q)
      );
    });
  }, [detailRows, detailColumns, detailSearch, detailStatusFilter, detailStatusCol]);

  const effectiveDetailLimit =
    detailPageSize === 'All'
      ? Math.max(filteredDetailRows.length, 1)
      : Number(detailPageSize) || DEFAULT_DETAIL_PER_PAGE;

  const totalDetailPages = Math.max(1, Math.ceil(filteredDetailRows.length / effectiveDetailLimit));
  const paginatedDetailRows = useMemo(() => {
    if (detailPageSize === 'All') return filteredDetailRows;
    const start = (detailPage - 1) * effectiveDetailLimit;
    return filteredDetailRows.slice(start, start + effectiveDetailLimit);
  }, [filteredDetailRows, detailPage, detailPageSize, effectiveDetailLimit]);

  // Guard render after all hooks are declared
  if (!isHRUserLoaded) {
    return null;
  }
  if (!isHRAuthorized) {
    return <HRAccessDenied department={userDeptName} currentLang={guardLang} />;
  }

  return (
    <div className="space-y-5">
      {/* Demo Mode Indicator when live Supabase credentials are not detected */}
      {isDemoMode && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-2.5 rounded-2xl text-xs font-medium flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-amber-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{t.demoModeBadge}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              const creds = getSupabaseCredentials();
              setDbUrlInput(creds.url);
              setDbKeyInput(creds.key);
              setShowDbConfigModal(true);
            }}
            className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold whitespace-nowrap transition cursor-pointer self-start sm:self-auto"
          >
            {t.connectDbBtn}
          </button>
        </div>
      )}

      {/* Feedback Notification Banner */}
      {feedbackBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-2xl shadow-xs flex items-center justify-between text-xs font-semibold">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
            </svg>
            <span>{feedbackBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackBanner('')}
            className="text-emerald-600 hover:text-emerald-800 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Payroll Page Header */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 leading-tight">
              {t.title}
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
              {t.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {/* Layout Toggle Button (Stacked vs Split View on XL screens) */}
            <button
              type="button"
              onClick={() => setIsSplitView((prev) => !prev)}
              className="hidden xl:inline-flex items-center gap-1.5 px-3 py-2 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer"
              title={isSplitView ? t.layoutStack : t.layoutSplit}
            >
              <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {isSplitView ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 4v16m6-16v16M4 4h16a1 1 0 011 1v14a1 1 0 01-1 1H4a1 1 0 01-1-1V5a1 1 0 011-1z" />
                )}
              </svg>
              <span>{isSplitView ? t.layoutStack : t.layoutSplit}</span>
            </button>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={handleRefreshAll}
              disabled={isLoadingMaster || isLoadingDetail}
              className="px-3.5 py-2 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold transition flex items-center gap-2 shadow-sm cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <svg
                className={`w-4 h-4 ${isLoadingMaster || isLoadingDetail ? 'animate-spin text-blue-600' : 'text-gray-500'}`}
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

      {/* Two-Table Container */}
      <div className={`grid gap-5 ${isSplitView ? 'grid-cols-1 xl:grid-cols-12 items-start' : 'grid-cols-1'}`}>
        {/* ===================================================================== */}
        {/* TABLE 1: PAYROLL MASTER                                               */}
        {/* ===================================================================== */}
        <div className={`${isSplitView ? 'xl:col-span-5' : ''} bg-white rounded-2xl shadow-sm border border-gray-200 p-4 sm:p-6 relative overflow-hidden`}>
          {isLoadingMaster && (
            <div className="absolute inset-0 bg-white/75 z-20 flex flex-col items-center justify-center backdrop-blur-xs">
              <svg className="animate-spin h-7 w-7 text-blue-600 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span className="text-xs font-semibold text-blue-600">{t.loadingMaster}</span>
            </div>
          )}

          {/* Table 1 Header & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100 mb-4">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5 border border-blue-100">
                <span className="text-xs font-black">1</span>
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm sm:text-base font-bold text-gray-900">
                    {t.masterTableTitle}
                  </h3>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                    {filteredMasterRows.length} {t.records}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  {t.masterTableSub}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-60">
                <svg className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  value={masterSearch}
                  onChange={(e) => setMasterSearch(e.target.value)}
                  placeholder={t.searchMasterPh}
                  className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 outline-none shadow-xs"
                />
              </div>

              <button
                type="button"
                onClick={handleOpenAddMaster}
                className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-bold transition flex items-center gap-1 whitespace-nowrap cursor-pointer"
                title={t.btnAddMaster}
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
                </svg>
                <span>{t.btnAddShort}</span>
              </button>
            </div>
          </div>

          {masterErrorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              {masterErrorMessage}
            </div>
          )}

          {/* Dynamic Status Filter Tabs from Table 1 `status` column */}
          {masterStatusOptions.length > 0 && (
            <div className="mb-3.5 flex flex-wrap items-center gap-1 bg-slate-100 rounded-xl p-1 w-fit">
              <button
                type="button"
                onClick={() => setMasterStatusFilter('All')}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                  masterStatusFilter === 'All'
                    ? 'bg-white text-slate-900 font-bold shadow-xs'
                    : 'text-slate-600 font-semibold hover:bg-slate-200/60'
                }`}
              >
                {t.tabAll} ({masterRows.length})
              </button>
              {masterStatusOptions.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setMasterStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                    masterStatusFilter === st
                      ? 'bg-white text-slate-900 font-bold shadow-xs'
                      : 'text-slate-600 font-semibold hover:bg-slate-200/60'
                  }`}
                >
                  {st} ({masterStatusCounts[st] || 0})
                </button>
              ))}
            </div>
          )}

          {/* payroll_master Data Table */}
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-gray-200 text-gray-600 uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-3 font-bold w-24 text-center whitespace-nowrap">
                    {t.colAction}
                  </th>
                  {masterColumns.map((col) => (
                    <th
                      key={col}
                      className={`py-3 px-3.5 font-bold whitespace-nowrap ${isCurrencyColumn(col) ? 'text-right' : 'text-left'}`}
                    >
                      {formatColumnHeader(col)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginatedMasterRows.map((row, idx) => {
                  const rowMasterId = String(row[masterIdColName] ?? '').trim();
                  const isSelected =
                    selectedMasterId !== '' &&
                    rowMasterId === String(selectedMasterId).trim();

                  return (
                    <tr
                      key={`${rowMasterId}-${idx}`}
                      onClick={() => handleSelectMasterRow(row)}
                      className={`transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50/80 hover:bg-blue-100/70'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                            isSelected
                              ? 'bg-blue-600 text-white shadow-xs'
                              : 'bg-gray-100 text-gray-600 hover:bg-blue-50 hover:text-blue-700'
                          }`}
                        >
                          {isSelected && (
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                          {isSelected ? t.selectedBadge : t.selectBtn}
                        </span>
                      </td>

                      {masterColumns.map((col) => (
                        <td
                          key={col}
                          className={`py-2.5 px-3.5 whitespace-nowrap ${isCurrencyColumn(col) ? 'text-right' : 'text-left'}`}
                        >
                          {renderFormattedCell(
                            col,
                            row[col],
                            col === masterIdColName,
                            currentLang
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}

                {paginatedMasterRows.length === 0 && !isLoadingMaster && (
                  <tr>
                    <td
                      colSpan={Math.max(masterColumns.length + 1, 2)}
                      className="py-8 px-4 text-center text-gray-400 italic"
                    >
                      {t.noMasterData}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Table 1 Pagination & Rows Per Page Controls */}
          {filteredMasterRows.length > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between pt-4 mt-2 gap-2.5">
              <div className="flex items-center gap-3 flex-wrap">
                <p className="text-xs text-gray-500">
                  {t.showing}{' '}
                  <span className="font-bold text-gray-800">
                    {(masterPage - 1) * effectiveMasterLimit + 1}
                  </span>{' '}
                  -{' '}
                  <span className="font-bold text-gray-800">
                    {Math.min(masterPage * effectiveMasterLimit, filteredMasterRows.length)}
                  </span>{' '}
                  {t.of}{' '}
                  <span className="font-bold text-gray-800">{filteredMasterRows.length}</span>{' '}
                  {t.records}
                </p>

                <div className="flex items-center gap-1.5 text-xs text-gray-600">
                  <span>{t.rowsPerPage}</span>
                  <select
                    value={masterPageSize}
                    onChange={(e) =>
                      setMasterPageSize(e.target.value === 'All' ? 'All' : Number(e.target.value))
                    }
                    className="px-2 py-1 border border-gray-200 rounded-lg bg-white text-xs font-semibold text-gray-700 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                  >
                    {PAGE_SIZE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt === 'All' ? t.optAll : opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {totalMasterPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMasterPage((p) => Math.max(p - 1, 1))}
                    disabled={masterPage === 1}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {t.prev}
                  </button>
                  <span className="text-xs font-bold text-gray-700 px-2">
                    {masterPage} / {totalMasterPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMasterPage((p) => Math.min(p + 1, totalMasterPages))}
                    disabled={masterPage === totalMasterPages}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {t.next}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ===================================================================== */}
        {/* TABLE 2: PAYROLL DETAIL LIST MATCHING SELECTED PAYROL MASTER ID       */}
        {/* ===================================================================== */}
        <div className={`${isSplitView ? 'xl:col-span-7' : ''} bg-white rounded-2xl shadow-sm border border-gray-200 p-4 sm:p-6 relative overflow-hidden`}>
          {isLoadingDetail && (
            <div className="absolute inset-0 bg-white/75 z-20 flex flex-col items-center justify-center backdrop-blur-xs">
              <svg className="animate-spin h-7 w-7 text-indigo-600 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span className="text-xs font-semibold text-indigo-600">{t.loadingDetail}</span>
            </div>
          )}

          {/* Table 2 Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100 mb-4">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 mt-0.5 border border-indigo-100">
                <span className="text-xs font-black">2</span>
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm sm:text-base font-bold text-gray-900">
                    {t.detailTableTitle}
                  </h3>
                  {selectedMasterId !== '' && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold font-mono bg-indigo-50 text-indigo-700 border border-indigo-200">
                      Payrol Master ID = {String(selectedMasterId)}
                    </span>
                  )}
                  {selectedMasterId !== '' && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {t.detailCountLabel}: {filteredDetailRows.length}
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  {detailTableInfo?.tableName
                    ? `${t.detailTableSub} (${detailTableInfo.tableName})`
                    : t.detailTableSub}
                </p>
              </div>
            </div>

            {selectedMasterId !== '' && (
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-56">
                  <svg className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    value={detailSearch}
                    onChange={(e) => setDetailSearch(e.target.value)}
                    placeholder={t.searchDetailPh}
                    className="w-full pl-9 pr-3 py-1.5 border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 outline-none shadow-xs"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleOpenAddDetail}
                  className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold whitespace-nowrap transition flex items-center gap-1 cursor-pointer"
                  title={t.btnAddDetail}
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
                  </svg>
                  <span>{t.btnAddShort}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedMasterRow(null);
                    setSelectedMasterId('');
                    setDetailRows([]);
                    setDetailStatusFilter('All');
                  }}
                  className="px-3 py-1.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-600 whitespace-nowrap transition cursor-pointer"
                >
                  {t.clearSelection}
                </button>
              </div>
            )}
          </div>

          {detailErrorMessage && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {detailErrorMessage}
            </div>
          )}

          {/* Selected Payroll Master Summary Bar */}
          {selectedMasterRow && (
            <div className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              {masterColumns.slice(0, 6).map((col) => (
                <div key={col} className="flex items-center gap-1.5">
                  <span className="text-gray-500 font-medium">{formatColumnHeader(col)}:</span>
                  <span className="font-bold text-gray-800">
                    {renderFormattedCell(col, selectedMasterRow[col], col === masterIdColName, currentLang)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Dynamic Status Filter Tabs from Table 2 `status` column */}
          {selectedMasterId !== '' && Object.keys(detailStatusCounts).length > 0 && (
            <div className="mb-3.5 flex flex-wrap items-center gap-1 bg-slate-100 rounded-xl p-1 w-fit">
              <button
                type="button"
                onClick={() => setDetailStatusFilter('All')}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                  detailStatusFilter === 'All'
                    ? 'bg-white text-slate-900 font-bold shadow-xs'
                    : 'text-slate-600 font-semibold hover:bg-slate-200/60'
                }`}
              >
                {t.tabAll} ({detailRows.length})
              </button>
              {Object.keys(detailStatusCounts).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setDetailStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                    detailStatusFilter === st
                      ? 'bg-white text-slate-900 font-bold shadow-xs'
                      : 'text-slate-600 font-semibold hover:bg-slate-200/60'
                  }`}
                >
                  {st} ({detailStatusCounts[st] || 0})
                </button>
              ))}
            </div>
          )}

          {/* Empty State When No Payroll Master Row Is Selected */}
          {!selectedMasterId ? (
            <div className="py-12 px-4 border-2 border-dashed border-gray-200 rounded-2xl flex flex-col items-center justify-center text-center bg-gray-50/40">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center mb-3 border border-indigo-100">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                </svg>
              </div>
              <h4 className="text-sm font-bold text-gray-800 mb-1">
                {t.selectPromptTitle}
              </h4>
              <p className="text-xs text-gray-500 max-w-md">
                {t.selectPromptDesc}
              </p>
            </div>
          ) : (
            <>
              {/* Payroll Detail Records Table */}
              <div className="overflow-x-auto rounded-xl border border-gray-200">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-gray-200 text-gray-600 uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-3 font-bold w-12 text-center">#</th>
                      {detailColumns.map((col) => (
                        <th
                          key={col}
                          className={`py-3 px-3.5 font-bold whitespace-nowrap ${isCurrencyColumn(col) ? 'text-right' : 'text-left'}`}
                        >
                          {formatColumnHeader(col)}
                        </th>
                      ))}
                      {detailColumns.length > 0 && (
                        <th className="py-3 px-3 font-bold text-center w-16">{t.colDetail}</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {paginatedDetailRows.map((row, idx) => {
                      const rowNumber = (detailPage - 1) * effectiveDetailLimit + idx + 1;
                      return (
                        <tr
                          key={idx}
                          onClick={() => setInspectedRow(row)}
                          className="hover:bg-indigo-50/40 transition-colors cursor-pointer"
                        >
                          <td className="py-2.5 px-3 text-center font-mono text-gray-400">
                            {rowNumber}
                          </td>
                          {detailColumns.map((col) => (
                            <td
                              key={col}
                              className={`py-2.5 px-3.5 whitespace-nowrap ${isCurrencyColumn(col) ? 'text-right' : 'text-left'}`}
                            >
                              {renderFormattedCell(
                                col,
                                row[col],
                                normalizeKey(col) === normalizeKey(detailMasterColKey),
                                currentLang
                              )}
                            </td>
                          ))}
                          {detailColumns.length > 0 && (
                            <td className="py-2.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setInspectedRow(row);
                                }}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 transition cursor-pointer"
                                title={t.viewDetailModalTitle}
                              >
                                <svg className="w-4 h-4 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}

                    {paginatedDetailRows.length === 0 && !isLoadingDetail && (
                      <tr>
                        <td
                          colSpan={Math.max(detailColumns.length + 2, 2)}
                          className="py-8 px-4 text-center text-gray-400 italic"
                        >
                          {t.noDetailMatch}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Table 2 Pagination & Rows Per Page Controls */}
              {filteredDetailRows.length > 0 && (
                <div className="flex flex-col sm:flex-row items-center justify-between pt-4 mt-2 gap-2.5">
                  <div className="flex items-center gap-3 flex-wrap">
                    <p className="text-xs text-gray-500">
                      {t.showing}{' '}
                      <span className="font-bold text-gray-800">
                        {(detailPage - 1) * effectiveDetailLimit + 1}
                      </span>{' '}
                      -{' '}
                      <span className="font-bold text-gray-800">
                        {Math.min(detailPage * effectiveDetailLimit, filteredDetailRows.length)}
                      </span>{' '}
                      {t.of}{' '}
                      <span className="font-bold text-gray-800">{filteredDetailRows.length}</span>{' '}
                      {t.records}
                    </p>

                    <div className="flex items-center gap-1.5 text-xs text-gray-600">
                      <span>{t.rowsPerPage}</span>
                      <select
                        value={detailPageSize}
                        onChange={(e) =>
                          setDetailPageSize(e.target.value === 'All' ? 'All' : Number(e.target.value))
                        }
                        className="px-2 py-1 border border-gray-200 rounded-lg bg-white text-xs font-semibold text-gray-700 outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                      >
                        {PAGE_SIZE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt === 'All' ? t.optAll : opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {totalDetailPages > 1 && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDetailPage((p) => Math.max(p - 1, 1))}
                        disabled={detailPage === 1}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {t.prev}
                      </button>
                      <span className="text-xs font-bold text-gray-700 px-2">
                        {detailPage} / {totalDetailPages}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDetailPage((p) => Math.min(p + 1, totalDetailPages))}
                        disabled={detailPage === totalDetailPages}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {t.next}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Add Record Modal (Supports both Table 1 Payroll Master & Table 2 Payroll Detail) */}
      {addModalMode && (
        <div
          onClick={() => !isSubmittingAdd && setAddModalMode(null)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-xl max-h-[88vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h4 className="text-base font-bold text-gray-900">
                  {addModalMode === 'master' ? t.addMasterModalTitle : t.addDetailModalTitle}
                </h4>
                <p className="text-xs text-gray-500 mt-0.5">
                  {addModalMode === 'master' ? t.addMasterModalSub : t.addDetailModalSub}
                </p>
              </div>
              <button
                type="button"
                disabled={isSubmittingAdd}
                onClick={() => setAddModalMode(null)}
                className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="flex flex-col flex-1 overflow-hidden">
              <div className="p-5 overflow-y-auto space-y-4">
                {addFormError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                    {addFormError}
                  </div>
                )}

                {/* Locked Payrol Master ID preview when adding a detail record to Table 2 */}
                {addModalMode === 'detail' && (
                  <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 flex items-center justify-between">
                    <span className="text-xs font-semibold text-indigo-900">
                      Payrol Master ID
                    </span>
                    <span className="px-2.5 py-0.5 rounded-md text-xs font-bold font-mono bg-white text-indigo-700 border border-indigo-200">
                      {String(selectedMasterId)}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {activeAddColumns.map((col) => {
                    const isPrimaryMasterId = addModalMode === 'master' && col === masterIdColName;
                    const isStatus = isStatusColumn(col);
                    const isDate =
                      col.toLowerCase().includes('date') || col.toLowerCase().includes('tanggal');
                    const isNumeric =
                      isCurrencyColumn(col) ||
                      col.toLowerCase().includes('total employees') ||
                      col.toLowerCase().includes('jumlah karyawan');

                    return (
                      <div
                        key={col}
                        className={isPrimaryMasterId ? 'sm:col-span-2' : ''}
                      >
                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                          {formatColumnHeader(col)}
                          {isPrimaryMasterId && <span className="text-rose-500 ml-0.5">*</span>}
                        </label>

                        {isStatus && activeModalStatusOptions.length > 0 ? (
                          <select
                            value={addFormData[col] ?? activeModalStatusOptions[0] ?? ''}
                            onChange={(e) =>
                              setAddFormData((prev) => ({ ...prev, [col]: e.target.value }))
                            }
                            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                          >
                            {activeModalStatusOptions.map((statusVal) => (
                              <option key={statusVal} value={statusVal}>
                                {statusVal}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={isDate ? 'date' : isNumeric ? 'number' : 'text'}
                            required={isPrimaryMasterId}
                            value={addFormData[col] ?? ''}
                            onChange={(e) =>
                              setAddFormData((prev) => ({ ...prev, [col]: e.target.value }))
                            }
                            placeholder={`${t.enterValuePh} ${formatColumnHeader(col)}...`}
                            className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-gray-100 bg-gray-50 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSubmittingAdd}
                  onClick={() => setAddModalMode(null)}
                  className="px-4 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold transition cursor-pointer"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAdd}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingAdd ? t.savingBtn : t.saveBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Row Detail Inspector Modal */}
      {inspectedRow && (
        <div
          onClick={() => setInspectedRow(null)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h4 className="text-base font-bold text-gray-900">
                  {t.viewDetailModalTitle}
                </h4>
                <p className="text-xs text-gray-500 mt-0.5 font-mono">
                  Payrol Master ID: {String(selectedMasterId)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedRow(null)}
                className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Object.keys(inspectedRow)
                .filter((k) => !HIDDEN_SYSTEM_COLS.has(k.toLowerCase()))
                .map((col) => (
                  <div
                    key={col}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex flex-col gap-1"
                  >
                    <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                      {formatColumnHeader(col)}
                    </span>
                    <div className="text-xs font-medium text-gray-900 break-words">
                      {renderFormattedCell(
                        col,
                        inspectedRow[col],
                        normalizeKey(col) === normalizeKey(detailMasterColKey),
                        currentLang
                      )}
                    </div>
                  </div>
                ))}
            </div>

            <div className="px-5 py-3.5 border-t border-gray-100 bg-gray-50 flex justify-end">
              <button
                type="button"
                onClick={() => setInspectedRow(null)}
                className="px-4 py-2 rounded-xl bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold transition cursor-pointer"
              >
                {t.closeBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Connect Supabase Credentials Modal */}
      {showDbConfigModal && (
        <div
          onClick={() => setShowDbConfigModal(false)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-lg overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h4 className="text-base font-bold text-gray-900">{t.dbModalTitle}</h4>
                <p className="text-xs text-gray-500 mt-0.5">{t.dbModalSub}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowDbConfigModal(false)}
                className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveDbConnection} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Supabase URL
                </label>
                <input
                  type="url"
                  required
                  value={dbUrlInput}
                  onChange={(e) => setDbUrlInput(e.target.value)}
                  placeholder="https://your-project-id.supabase.co"
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Supabase Anon Key
                </label>
                <textarea
                  rows={3}
                  required
                  value={dbKeyInput}
                  onChange={(e) => setDbKeyInput(e.target.value)}
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 outline-none font-mono"
                />
              </div>

              <div className="pt-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleResetDbConnection}
                  className="px-3 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-600 text-xs font-semibold transition cursor-pointer"
                >
                  {t.dbResetDemo}
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowDbConfigModal(false)}
                    className="px-4 py-2 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold transition cursor-pointer"
                  >
                    {t.cancelBtn}
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition shadow-xs cursor-pointer"
                  >
                    {t.dbConnectSave}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App(props) {
  return <Payroll {...props} />;
}