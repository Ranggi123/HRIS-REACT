import React, { useState, useEffect, useCallback, useMemo } from 'react';

// Konfigurasi koneksi REST Supabase sesuai proyek Anda
const DEFAULT_SUPABASE_URL = 'https://lfexpyqmjfkymvbacweo.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxmZXhweXFtamZreW12YmFjd2VvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA2MzA3OTEsImV4cCI6MjEwNjIwNjc5MX0._e53PLDxsbN0aYM1mqSxLkVGnS0X85D9FYBvb1sQIWY';

const MASTER_TABLE = 'payroll_master';
const DETAIL_TABLE = 'payroll';
const EMPLOYEE_TABLE = 'employee_directory';

const MASTER_ID_KEYS = ['Payrol Master ID', 'Payroll Master ID', 'payroll_master_id', 'master_id'];
const STATUS_KEYS = ['status', 'Status', 'Employee Status', 'employee_status'];

// Mengambil token sesi login pengguna jika tersedia di localStorage, dengan fallback ke anon key
function resolveAuthBearerToken() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_SUPABASE_ANON_KEY;
    }
    const keys = Object.keys(window.localStorage);
    const authKey = keys.find((k) => k.includes('auth-token') && k.includes('lfexpyqmjfkymvbacweo'));
    if (authKey) {
      const parsed = JSON.parse(window.localStorage.getItem(authKey) || 'null');
      const token = parsed?.access_token || parsed?.currentSession?.access_token;
      if (token) return token;
    }
  } catch {
    // Fallback ke anon key jika penyimpanan tidak tersedia atau gagal di-parse
  }
  return DEFAULT_SUPABASE_ANON_KEY;
}

// Klien REST mandiri untuk berinteraksi dengan tabel Supabase
function createRestSupabaseClient(baseUrl = DEFAULT_SUPABASE_URL) {
  const cleanBase = String(baseUrl || DEFAULT_SUPABASE_URL).replace(/\/+$/, '');

  const makeBuilder = (tableName) => {
    const state = {
      selectCols: '*',
      rangeFrom: null,
      rangeTo: null,
      limitCount: null,
      filters: [],
      mode: 'select',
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
      return row[key];
    }
    const normalizedTarget = key.toLowerCase().replace(/[\s_-]/g, '');
    const matched = rowKeys.find((k) => k.toLowerCase().replace(/[\s_-]/g, '') === normalizedTarget);
    if (matched && row[matched] !== null && row[matched] !== undefined && row[matched] !== '') {
      return row[matched];
    }
  }
  return fallback;
}

function parseDateValue(rawVal) {
  if (!rawVal) return null;
  if (rawVal instanceof Date && !Number.isNaN(rawVal.getTime())) return rawVal;
  const str = String(rawVal).trim();
  if (!str) return null;
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) return parsed;
  return null;
}

// Mengambil timestamp dari kolom Created On untuk mengurutkan record terbaru di atas
function getCreatedOnTimestamp(row) {
  const raw = getFieldValue(row, ['Created On', 'created on', 'created_on', 'created_at', 'Created At'], '');
  const d = parseDateValue(raw);
  return d ? d.getTime() : 0;
}

function getDaysInMonth(year, monthIndex0) {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

// Memformat nilai sel tabel maupun modal detail secara aman
function formatCellValue(key, value) {
  if (value === null || value === undefined || value === '') return '-';
  if (typeof value === 'object') {
    if (value.$$typeof || value.type || value.props) return '-';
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
}

// Badge status yang membaca langsung nilai kolom status
function StatusBadge({ statusValue }) {
  const label =
    statusValue === null || statusValue === undefined || statusValue === '' ? '-' : String(statusValue);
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
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeClass}`}>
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
  const bpjsTkStatus = String(getFieldValue(emp, ['BPJS Ketenagakerjaan Status', 'bpjs_tk_status'], '')).trim();
  const bpjsKesStatus = String(getFieldValue(emp, ['BPJS Kesehatan Status', 'bpjs_kes_status'], '')).trim();
  const terCategory = String(getFieldValue(emp, ['TER', 'ter', 'TER Category'], '')).trim();
  const taxAllowanceFlag =
    String(getFieldValue(emp, ['Tax Allowance?', 'tax_allowance'], '')).toLowerCase() === 'true';

  const joinDate = parseDateValue(getFieldValue(emp, ['Join Date', 'join_date', 'joindate'], ''));
  const lastWorkingDate = parseDateValue(getFieldValue(emp, ['Last Working Date', 'last_working_date'], ''));
  const monthsSinceJoinRaw = Number(getFieldValue(emp, ['Months Since Join Date', 'months_since_join_date'], 0));
  const monthsSinceJoin = Number.isNaN(monthsSinceJoinRaw) ? 0 : monthsSinceJoinRaw;
  const daysWorked1stMonthRaw = Number(
    getFieldValue(emp, ['No of days worked on 1st Month', 'no_of_days_worked_on_1st_month'], 0)
  );
  const daysWorked1stMonth = Number.isNaN(daysWorked1stMonthRaw) ? 0 : daysWorked1stMonthRaw;

  const baseBasicSalary = Number(getFieldValue(emp, ['Basic Salary', 'basic_salary'], 0)) || 0;
  const proratedBasic1stMonth =
    Number(getFieldValue(emp, ['Prorated Basic Salary 1st Month', 'prorated_basic_salary_1st_month'], 0)) || 0;
  const basicSalaryLastMonth =
    Number(getFieldValue(emp, ['Basic Salary Last Month', 'basic_salary_last_month'], 0)) || 0;
  const baseTravelAllow =
    Number(getFieldValue(emp, ['Travel & Communication Allowance', 'travel_communication_allowance'], 0)) || 0;
  const baseMealAllow = Number(getFieldValue(emp, ['Meal Allowance', 'meal_allowance'], 0)) || 0;
  const otherAllowances = Number(getFieldValue(emp, ['Other Allowances', 'other_allowances'], 0)) || 0;
  const basePositionAllow = Number(getFieldValue(emp, ['Position Allowance', 'position_allowance'], 0)) || 0;
  const bonus = Number(getFieldValue(emp, ['Bonus', 'bonus'], 0)) || 0;

  const now = new Date();
  const curMonth = now.getMonth() + 1;
  const curYear = now.getFullYear();
  const masterDate = parseDateValue(masterDateStr) || now;
  const prevMonthDays = getDaysInMonth(masterDate.getFullYear(), masterDate.getMonth() - 1);
  const joinedAfterCutoff = Boolean(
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
      basicSalary = proratedBasic1stMonth;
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
    ? Number(getFieldValue(matchedSc, ['Rounded Amount', 'rounded_amount', 'amount'], 0)) || 0
    : 0;

  const getBpjsRule = (bpjsName) => {
    return (
      bpjsRows.find((r) => {
        const rYear = Number(getFieldValue(r, ['Year', 'year'], 0));
        const rName = String(getFieldValue(r, ['BPJS Name', 'bpjs_name', 'name'], '')).trim();
        return rYear === yearNum && rName === bpjsName;
      }) || {}
    );
  };

  const calcBpjsAmount = (bpjsName, sideKey, applyMaxCap, allowEmptyString) => {
    if (joinedAfterCutoff) return 0;
    const rule = getBpjsRule(bpjsName);
    const minVal = Number(getFieldValue(rule, ['Minimum', 'minimum'], 0)) || 0;
    const maxVal = Number(getFieldValue(rule, ['Maximum', 'maximum'], Infinity));
    const pct = Number(getFieldValue(rule, [sideKey, sideKey.toLowerCase().replace(/\s+/g, '_')], 0)) || 0;

    if (bpjsName === 'JHT (Jaminan Hari Tua)') {
      if (!(bpjsTkStatus === 'Active' && empType !== 'DW Contract')) return allowEmptyString ? '' : 0;
      const base = basicSalary <= minVal ? minVal : basicSalary;
      return (base * pct) / 100;
    }
    if (bpjsName === 'JP (Jaminan Pensiun)') {
      if (!(bpjsTkStatus === 'Active' && nationality === 'Indonesian' && empType !== 'DW Contract')) {
        return allowEmptyString ? '' : 0;
      }
      let base = basicSalary;
      if (basicSalary <= minVal) base = minVal;
      else if (applyMaxCap && basicSalary >= maxVal) base = maxVal;
      return (base * pct) / 100;
    }
    if (bpjsName === 'BPJS Health/Jaminan Kesehatan') {
      if (bpjsKesStatus !== 'Active') return allowEmptyString ? '' : 0;
      let base = basicSalary;
      if (basicSalary <= minVal) base = minVal;
      else if (applyMaxCap && basicSalary >= maxVal) base = maxVal;
      return (base * pct) / 100;
    }
    if (bpjsTkStatus !== 'Active') return allowEmptyString ? '' : 0;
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
    const rMonth = Number(getFieldValue(r, ['Month', 'month'], 0));
    const rYear = Number(getFieldValue(r, ['Year', 'year'], 0));
    const rRel = String(getFieldValue(r, ['Religion', 'religion'], '')).trim();
    const rSt = String(getFieldValue(r, ['Status', 'status'], '')).trim();
    return rMonth === monthNum && rYear === yearNum && rRel === religion && rSt === 'Approved';
  });
  let thrAmount = '';
  if (matchedThrDate) {
    const matchedThrPay = thrPaymentsRows.find((r) => {
      const rEmail = String(getFieldValue(r, ['Employee Email', 'employee_email', 'email'], '')).trim().toLowerCase();
      const rYear = Number(getFieldValue(r, ['Year', 'year'], 0));
      return rEmail === empEmail.toLowerCase() && rYear === yearNum;
    });
    thrAmount = matchedThrPay ? Number(getFieldValue(matchedThrPay, ['Amount', 'amount'], 0)) || 0 : 0;
  }

  let positionAllowance = 0;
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

  const netAmount = basicSalary + mealAllowance + travelAllowance + serviceCharge + jkk + jkm + bpjsHealthComp;
  const matchedTax = incomeTaxRows.find((r) => {
    const jenis = String(getFieldValue(r, ['Jenis TER', 'jenis_ter', 'ter'], '')).trim();
    const fromVal = Number(getFieldValue(r, ['From', 'from'], -Infinity));
    const toVal = Number(getFieldValue(r, ['To', 'to'], Infinity));
    return jenis === terCategory && fromVal <= netAmount && toVal >= netAmount;
  });
  const terArt21 = matchedTax ? Number(getFieldValue(matchedTax, ['Percentage', 'percentage'], 0)) || 0 : 0;
  const incomeTaxArt21 = terArt21 > 0 && terArt21 < 1 ? netAmount * terArt21 : (netAmount * terArt21) / 100;
  const taxAllowance = taxAllowanceFlag ? incomeTaxArt21 : 0;
  const grossUpCalc = terArt21 > 0 && terArt21 < 1 ? netAmount / (1 - terArt21) : netAmount;

  const thrNum = Number(thrAmount) || 0;
  const totalBruto =
    basicSalary + serviceCharge + travelAllowance + mealAllowance + thrNum + bonus + otherAllowances + bpjsHealthComp;
  const totalGrossIncome =
    basicSalary !== 0 || mealAllowance !== 0 || travelAllowance !== 0
      ? basicSalary +
        mealAllowance +
        travelAllowance +
        otherAllowances +
        taxAllowance +
        positionAllowance -
        (jpEmployee + jhtEmployee + bpjsHealthEmp + incomeTaxArt21)
      : '';
  const takeHomePay =
    basicSalary +
    serviceCharge +
    mealAllowance +
    travelAllowance +
    otherAllowances +
    taxAllowance +
    positionAllowance -
    (jpEmployee + jhtEmployee + bpjsHealthEmp + incomeTaxArt21);

  const jpRule = getBpjsRule('JP (Jaminan Pensiun)');
  const jpMin = Number(getFieldValue(jpRule, ['Minimum', 'minimum'], 0)) || 0;
  const jpMax = Number(getFieldValue(jpRule, ['Maximum', 'maximum'], Infinity));
  let bpjsTkRate = 0;
  if (!joinedAfterCutoff) {
    if (basicSalary <= jpMin) bpjsTkRate = jpMin;
    else if (basicSalary >= jpMax) bpjsTkRate = jpMax;
    else bpjsTkRate = basicSalary;
  }

  const kesRule = getBpjsRule('BPJS Health/Jaminan Kesehatan');
  const kesMin = Number(getFieldValue(kesRule, ['Minimum', 'minimum'], 0)) || 0;
  const kesMax = Number(getFieldValue(kesRule, ['Maximum', 'maximum'], Infinity));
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

export default function Payroll() {
  const [masterRows, setMasterRows] = useState([]);
  const [detailRows, setDetailRows] = useState([]);
  const [selectedMasterRow, setSelectedMasterRow] = useState(null);

  const [isLoadingMaster, setIsLoadingMaster] = useState(false);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [masterError, setMasterError] = useState('');
  const [detailError, setDetailError] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState('');

  // Mode tampilan: 'split' (berdampingan kiri-kanan) atau 'stacked' (atas-bawah / ke bawah)
  const [viewMode, setViewMode] = useState('split');
  const [masterSearch, setMasterSearch] = useState('');
  const [masterStatusFilter, setMasterStatusFilter] = useState('ALL');
  const [detailSearch, setDetailSearch] = useState('');
  const [detailStatusFilter, setDetailStatusFilter] = useState('ALL');

  const [masterPage, setMasterPage] = useState(1);
  const [masterPageSize, setMasterPageSize] = useState(3);
  const [detailPage, setDetailPage] = useState(1);
  const [detailPageSize, setDetailPageSize] = useState(50);

  const [isAddMasterOpen, setIsAddMasterOpen] = useState(false);
  const [inspectedRow, setInspectedRow] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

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
    const all = [];
    const batchSize = 500;
    let from = 0;
    while (true) {
      const { data, error } = await supabase.from(tableName).select('*').range(from, from + batchSize - 1);
      if (error) throw error;
      const chunk = Array.isArray(data) ? data : [];
      if (chunk.length === 0) break;
      all.push(...chunk);
      if (chunk.length < batchSize) break;
      from += chunk.length;
    }
    return all;
  }, []);

  const safeFetchOptionalTable = useCallback(async (tableNames) => {
    for (const name of tableNames) {
      try {
        const rows = await fetchAllRows(name);
        if (Array.isArray(rows) && rows.length > 0) {
          return rows;
        }
      } catch {
        // Abaikan tabel referensi opsional yang tidak tersedia
      }
    }
    return [];
  }, [fetchAllRows]);
  const loadMasterData = useCallback(
    async (keepSelectedId = '') => {
      setIsLoadingMaster(true);
      setMasterError('');
      try {
        const rows = await fetchAllRows(MASTER_TABLE);
        const sorted = [...rows].sort((a, b) => getCreatedOnTimestamp(b) - getCreatedOnTimestamp(a));
        setMasterRows(sorted);

        if (sorted.length > 0) {
          const targetId = keepSelectedId || selectedMasterId;
          const matched = targetId
            ? sorted.find((r) => String(getFieldValue(r, MASTER_ID_KEYS, '')).trim() === targetId)
            : null;
          setSelectedMasterRow(matched || sorted[0]);
        } else {
          setSelectedMasterRow(null);
        }
      } catch (err) {
        setMasterError(err?.message || 'Failed to load payroll_master');
      } finally {
        setIsLoadingMaster(false);
      }
    },
    [fetchAllRows, selectedMasterId]
  );

  const loadDetailData = useCallback(
    async (masterId) => {
      if (!masterId) {
        setDetailRows([]);
        return;
      }
      setIsLoadingDetail(true);
      setDetailError('');
      try {
        const allPayroll = await fetchAllRows(DETAIL_TABLE);
        const filtered = allPayroll.filter(
          (r) => String(getFieldValue(r, MASTER_ID_KEYS, '')).trim() === String(masterId).trim()
        );
        const sorted = [...filtered].sort((a, b) => getCreatedOnTimestamp(b) - getCreatedOnTimestamp(a));
        setDetailRows(sorted);
      } catch (err) {
        setDetailError(err?.message || 'Failed to load payroll records');
        setDetailRows([]);
      } finally {
        setIsLoadingDetail(false);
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
      setFeedbackMessage(`Date must be within the current month (${monthBounds.minDate} to ${monthBounds.maxDate}).`);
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

      const allEmployees = await fetchAllRows(EMPLOYEE_TABLE);
      const eligibleEmployees = allEmployees.filter((emp) => {
        const st = String(getFieldValue(emp, ['status', 'Status'], '')).trim().toLowerCase();
        return st === 'active' || st === 'off-boarding' || st === 'off boarding';
      });

      const [bpjsRows, thrDatesRows, thrPaymentsRows, serviceChargeRows, incomeTaxRows] = await Promise.all([
        safeFetchOptionalTable(['BPJS', 'bpjs']),
        safeFetchOptionalTable(['THR Dates', 'thr_dates']),
        safeFetchOptionalTable(['THR Payments', 'thr_payments']),
        safeFetchOptionalTable(['Service Charge Payments', 'service_charge_payments']),
        safeFetchOptionalTable(['INCOME_TAX', 'income_tax']),
      ]);

      const existingPayrollSample = await safeFetchOptionalTable([DETAIL_TABLE]);
      const createdAtNow = new Date().toISOString();

      for (const emp of eligibleEmployees) {
        const computed = computePayrollForEmployee(
          emp,
          masterForm.date,
          masterForm.month,
          masterForm.year,
          { bpjsRows, thrDatesRows, thrPaymentsRows, serviceChargeRows, incomeTaxRows }
        );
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
        `Payroll Master (${finalMasterId}) created with ${eligibleEmployees.length} employee payroll records.`
      );
      await loadMasterData(finalMasterId);
      await loadDetailData(finalMasterId);
    } catch (err) {
      setFeedbackMessage(err?.message || 'Failed to create payroll master and records.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsSaving(true);
    setFeedbackMessage('');
    try {
      if (deleteTarget.type === 'master') {
        const targetMasterId = String(getFieldValue(deleteTarget.row, MASTER_ID_KEYS, '')).trim();
        if (targetMasterId) {
          await supabase.from(DETAIL_TABLE).delete().eq('Payrol Master ID', targetMasterId);
        }
        const rowId = deleteTarget.row?.id ?? deleteTarget.row?.ID;
        if (rowId !== undefined && rowId !== null) {
          const { error } = await supabase.from(MASTER_TABLE).delete().eq('id', rowId);
          if (error) throw error;
        } else if (targetMasterId) {
          const { error } = await supabase.from(MASTER_TABLE).delete().eq('Payrol Master ID', targetMasterId);
          if (error) throw error;
        }
        setFeedbackMessage(`Deleted Payroll Master ${targetMasterId || ''}.`);
        await loadMasterData('');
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

  const masterColumns = useMemo(() => {
    if (masterRows.length === 0) {
      return ['Payrol Master ID', 'Month', 'Year', 'Date', 'status', 'Created On'];
    }
    const keys = Object.keys(masterRows[0]).filter((k) => k !== 'id' && k !== 'ID');
    return keys.length > 0 ? keys : ['Payrol Master ID', 'Month', 'Year', 'Date', 'status'];
  }, [masterRows]);

  const detailColumns = useMemo(() => {
    if (detailRows.length === 0) {
      return [
        'payroll id',
        'Payrol Master ID',
        'Employee Name',
        'Employee Email',
        'Employee Status',
        'Basic Salary',
        'TAKE HOME PAY',
      ];
    }
    const keys = Object.keys(detailRows[0]).filter((k) => k !== 'id' && k !== 'ID');
    return keys.length > 0 ? keys : ['payroll id', 'Employee Name', 'TAKE HOME PAY'];
  }, [detailRows]);

  const masterStatusOptions = useMemo(() => {
    const set = new Set();
    masterRows.forEach((r) => {
      const val = getFieldValue(r, STATUS_KEYS, '');
      if (val !== '') set.add(String(val));
    });
    return Array.from(set);
  }, [masterRows]);

  const detailStatusOptions = useMemo(() => {
    const set = new Set();
    detailRows.forEach((r) => {
      const val = getFieldValue(r, STATUS_KEYS, '');
      if (val !== '') set.add(String(val));
    });
    return Array.from(set);
  }, [detailRows]);

  const filteredMasterRows = useMemo(() => {
    const q = masterSearch.trim().toLowerCase();
    return masterRows.filter((r) => {
      const st = String(getFieldValue(r, STATUS_KEYS, '')).trim();
      if (masterStatusFilter !== 'ALL' && st !== masterStatusFilter) return false;
      if (!q) return true;
      return Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q));
    });
  }, [masterRows, masterSearch, masterStatusFilter]);

  const filteredDetailRows = useMemo(() => {
    const q = detailSearch.trim().toLowerCase();
    return detailRows.filter((r) => {
      const st = String(getFieldValue(r, STATUS_KEYS, '')).trim();
      if (detailStatusFilter !== 'ALL' && st !== detailStatusFilter) return false;
      if (!q) return true;
      return Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q));
    });
  }, [detailRows, detailSearch, detailStatusFilter]);

  const masterTotalPages = useMemo(() => {
    if (masterPageSize === 'ALL') return 1;
    return Math.max(1, Math.ceil(filteredMasterRows.length / masterPageSize));
  }, [filteredMasterRows.length, masterPageSize]);

  const detailTotalPages = useMemo(() => {
    if (detailPageSize === 'ALL') return 1;
    return Math.max(1, Math.ceil(filteredDetailRows.length / detailPageSize));
  }, [filteredDetailRows.length, detailPageSize]);

  const paginatedMasterRows = useMemo(() => {
    if (masterPageSize === 'ALL') return filteredMasterRows;
    const start = (masterPage - 1) * masterPageSize;
    return filteredMasterRows.slice(start, start + masterPageSize);
  }, [filteredMasterRows, masterPage, masterPageSize]);

  const paginatedDetailRows = useMemo(() => {
    if (detailPageSize === 'ALL') return filteredDetailRows;
    const start = (detailPage - 1) * detailPageSize;
    return filteredDetailRows.slice(start, start + detailPageSize);
  }, [filteredDetailRows, detailPage, detailPageSize]);

  return (
    <div className="p-3 sm:p-5 space-y-4 bg-slate-50 min-h-screen text-slate-800">
      {/* Header & Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Payroll Management</h1>
          <p className="text-xs text-slate-500">
            Select a row from <span className="font-mono font-semibold text-slate-700">{MASTER_TABLE}</span> to view
            matching <span className="font-mono font-semibold text-slate-700">Payrol Master ID</span> records.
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

      {feedbackMessage && (
        <div className="bg-blue-50 border border-blue-200 text-blue-800 rounded-xl px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-2">
          <span>{feedbackMessage}</span>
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
        {/* TABEL 1: payroll_master */}
        <section
          className={`${
            viewMode === 'split' ? 'lg:col-span-5' : 'w-full'
          } bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col`}
        >
          <div className="p-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">Payroll Master</h2>
              <p className="text-[11px] text-slate-500">
                Database source: <span className="font-mono font-semibold">{MASTER_TABLE}</span> (Sorted by Created On)
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
              {filteredMasterRows.length} rows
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
              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <select
              value={masterStatusFilter}
              onChange={(e) => {
                setMasterStatusFilter(e.target.value);
                setMasterPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Status</option>
              {masterStatusOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {masterError && (
            <div className="p-3 text-xs text-rose-700 bg-rose-50 border-b border-rose-200">{masterError}</div>
          )}

          <div className="overflow-auto max-h-[62vh] relative">
            <table className="min-w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100 text-slate-600 uppercase text-[11px] sticky top-0 z-10">
                <tr>
                  <th className="py-2.5 px-3 font-semibold border-b border-slate-200 whitespace-nowrap">Selection</th>
                  {masterColumns.map((col) => (
                    <th
                      key={col}
                      className="py-2.5 px-3 font-semibold border-b border-slate-200 whitespace-nowrap"
                    >
                      {col}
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
                    <td colSpan={masterColumns.length + 2} className="py-8 px-4 text-center text-slate-400">
                      {isLoadingMaster ? 'Loading...' : 'No payroll master records found.'}
                    </td>
                  </tr>
                ) : (
                  paginatedMasterRows.map((row, idx) => {
                    const rowMasterId = String(getFieldValue(row, MASTER_ID_KEYS, '')).trim();
                    const isSelected = Boolean(rowMasterId && rowMasterId === selectedMasterId);
                    return (
                      <tr
                        key={row.id ?? rowMasterId ?? idx}
                        onClick={() => setSelectedMasterRow(row)}
                        className={`cursor-pointer transition ${
                          isSelected ? 'bg-blue-50/90 hover:bg-blue-100/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                              isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {isSelected ? 'Selected' : 'Select'}
                          </span>
                        </td>
                        {masterColumns.map((col) => {
                          const val = getFieldValue(row, [col], '');
                          const isStatusCol = STATUS_KEYS.some((sk) => sk.toLowerCase() === col.toLowerCase());
                          return (
                            <td key={col} className="py-2.5 px-3 whitespace-nowrap text-slate-700 font-medium">
                              {isStatusCol ? <StatusBadge statusValue={val} /> : formatCellValue(col, val)}
                            </td>
                          );
                        })}
                        <td className="py-2.5 px-3 whitespace-nowrap text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget({ type: 'master', row });
                            }}
                            className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition"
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
                  {masterPage} / {masterTotalPages}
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

        {/* TABEL 2: Detail payroll berdasarkan Payrol Master ID yang dipilih */}
        <section
          className={`${
            viewMode === 'split' ? 'lg:col-span-7' : 'w-full'
          } bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col`}
        >
          <div className="p-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">Payroll Records</h2>
              <p className="text-[11px] text-slate-500">
                Filtered by <span className="font-semibold">Payrol Master ID</span>:{' '}
                <span className="font-mono font-semibold text-blue-700">{selectedMasterId || '-'}</span>
              </p>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
              {filteredDetailRows.length} rows
            </span>
          </div>

          {!selectedMasterId ? (
            <div className="py-12 px-4 text-center text-xs sm:text-sm text-slate-400">
              Select a payroll master row to view matching records.
            </div>
          ) : (
            <>
              <div className="p-3 border-b border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={detailSearch}
                  onChange={(e) => {
                    setDetailSearch(e.target.value);
                    setDetailPage(1);
                  }}
                  placeholder="Search payroll records..."
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <select
                  value={detailStatusFilter}
                  onChange={(e) => {
                    setDetailStatusFilter(e.target.value);
                    setDetailPage(1);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="ALL">All Status</option>
                  {detailStatusOptions.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {detailError && (
                <div className="p-3 text-xs text-rose-700 bg-rose-50 border-b border-rose-200">{detailError}</div>
              )}

              <div className="overflow-auto max-h-[62vh] relative">
                <table className="min-w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-100 text-slate-600 uppercase text-[11px] sticky top-0 z-10">
                    <tr>
                      {detailColumns.map((col) => (
                        <th
                          key={col}
                          className="py-2.5 px-3 font-semibold border-b border-slate-200 whitespace-nowrap"
                        >
                          {col}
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
                          {isLoadingDetail ? 'Loading...' : 'No payroll records found for this Payrol Master ID.'}
                        </td>
                      </tr>
                    ) : (
                      paginatedDetailRows.map((row, idx) => (
                        <tr
                          key={row.id ?? idx}
                          onClick={() => setInspectedRow(row)}
                          className="cursor-pointer hover:bg-slate-50 transition"
                        >
                          {detailColumns.map((col) => {
                            const val = getFieldValue(row, [col], '');
                            const isStatusCol = STATUS_KEYS.some((sk) => sk.toLowerCase() === col.toLowerCase());
                            return (
                              <td key={col} className="py-2.5 px-3 whitespace-nowrap text-slate-700 font-medium">
                                {isStatusCol ? <StatusBadge statusValue={val} /> : formatCellValue(col, val)}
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
                              className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition"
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
                      {detailPage} / {detailTotalPages}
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

      {/* Modal Tambah Payroll Master */}
      {isAddMasterOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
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
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-100 font-mono text-slate-700"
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
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Record Details</h3>
              <button
                type="button"
                onClick={() => setInspectedRow(null)}
                className="text-slate-400 hover:text-slate-700 font-bold"
              >
                ✕
              </button>
            </div>
            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {Object.entries(inspectedRow).map(([key, val]) => (
                <div key={key} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="text-[11px] font-semibold text-slate-500">{key}</div>
                  <div className="mt-0.5 font-medium text-slate-800 break-words">
                    {formatCellValue(key, val)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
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