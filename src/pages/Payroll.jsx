import React, { useState, useEffect, useCallback, useMemo } from 'react';

const SUPABASE_URL = 'https://lfexpyqmjfkymvbacweo.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxmZXhweXFtamZreW12YmFjd2VvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA2MzA3OTEsImV4cCI6MjEwNjIwNjc5MX0._e53PLDxsbN0aYM1mqSxLkVGnS0X85D9FYBvb1sQIWY';

const MASTER_TABLE = 'payroll_master';
const DETAIL_TABLE = 'payroll';
const EMPLOYEE_TABLE = 'employee_directory';
const SERVICE_CHARGE_TABLE = 'service_charge_payments';
const BPJS_TABLE = 'bpjs';
const THR_DATES_TABLE = 'thr_dates';
const THR_PAYMENTS_TABLE = 'thr_payments';
const INCOME_TAX_TABLE = 'income_tax';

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

const CREATED_ON_KEYS = [
  'Created On',
  'created on',
  'created_on',
  'createdon',
  'created_at',
  'createdAt',
  'date_created',
];

const STATUS_KEYS = ['status', 'Status', 'STATUS'];

const DEMO_MASTER_ROWS = [
  {
    'Payrol Master ID': 'PM-2026-03',
    Period: 'March 2026',
    'Payment Date': '2026-03-28',
    'Total Employees': 5,
    'Total Payroll': 46200000,
    status: 'Pending',
    'Created On': '2026-03-25T10:15:00Z',
  },
  {
    'Payrol Master ID': 'PM-2026-02',
    Period: 'February 2026',
    'Payment Date': '2026-02-27',
    'Total Employees': 4,
    'Total Payroll': 39750000,
    status: 'Paid',
    'Created On': '2026-02-24T09:30:00Z',
  },
  {
    'Payrol Master ID': 'PM-2026-01',
    Period: 'January 2026',
    'Payment Date': '2026-01-28',
    'Total Employees': 4,
    'Total Payroll': 38500000,
    status: 'Paid',
    'Created On': '2026-01-25T08:00:00Z',
  },
];

const DEMO_DETAIL_ROWS = [
  {
    id: 'PR-101',
    'Payrol Master ID': 'PM-2026-03',
    'Employee Name': 'Andi Pratama',
    Department: 'Operations',
    'Basic Salary': 8500000,
    Allowance: 1200000,
    Deduction: 300000,
    'Net Salary': 9400000,
    status: 'Pending',
    'Created On': '2026-03-25T10:20:00Z',
  },
  {
    id: 'PR-102',
    'Payrol Master ID': 'PM-2026-03',
    'Employee Name': 'Siti Rahmawati',
    Department: 'Finance',
    'Basic Salary': 9000000,
    Allowance: 1500000,
    Deduction: 400000,
    'Net Salary': 10100000,
    status: 'Pending',
    'Created On': '2026-03-25T10:22:00Z',
  },
  {
    id: 'PR-103',
    'Payrol Master ID': 'PM-2026-02',
    'Employee Name': 'Budi Santoso',
    Department: 'Engineering',
    'Basic Salary': 10500000,
    Allowance: 1800000,
    Deduction: 500000,
    'Net Salary': 11800000,
    status: 'Paid',
    'Created On': '2026-02-24T09:40:00Z',
  },
  {
    id: 'PR-104',
    'Payrol Master ID': 'PM-2026-01',
    'Employee Name': 'Dewi Kusuma',
    Department: 'HR',
    'Basic Salary': 8000000,
    Allowance: 1000000,
    Deduction: 250000,
    'Net Salary': 8750000,
    status: 'Paid',
    'Created On': '2026-01-25T08:15:00Z',
  },
];

// Normalize object keys for case-insensitive and separator-insensitive lookups
function getFieldValue(row, candidates, fallback = '') {
  if (!row || typeof row !== 'object') return fallback;
  const entries = Object.entries(row);

  for (const candidate of candidates) {
    const exactMatch = entries.find(([key]) => key === candidate);
    if (exactMatch && exactMatch[1] !== null && exactMatch[1] !== undefined && String(exactMatch[1]).trim() !== '') {
      return exactMatch[1];
    }
  }

  for (const candidate of candidates) {
    const normalizedTarget = String(candidate).toLowerCase().replace(/[\s_-]/g, '');
    const fuzzyMatch = entries.find(
      ([key]) => String(key).toLowerCase().replace(/[\s_-]/g, '') === normalizedTarget
    );
    if (fuzzyMatch && fuzzyMatch[1] !== null && fuzzyMatch[1] !== undefined && String(fuzzyMatch[1]).trim() !== '') {
      return fuzzyMatch[1];
    }
  }

  return fallback;
}

// Parse timestamps including date and time components for accurate sorting
function parseTimestampMs(val) {
  if (!val) return 0;
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? 0 : val.getTime();
  }
  const str = String(val).trim();
  if (!str) return 0;

  const direct = Date.parse(str);
  if (!Number.isNaN(direct)) return direct;

  const normalized = str.replace(' ', 'T');
  const isoTry = Date.parse(normalized);
  if (!Number.isNaN(isoTry)) return isoTry;

  const dmyMatch = str.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2})(?:\.(\d{1,3}))?)?)?$/
  );
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10) - 1;
    const year = parseInt(dmyMatch[3], 10);
    const hour = parseInt(dmyMatch[4] || '0', 10);
    const minute = parseInt(dmyMatch[5] || '0', 10);
    const second = parseInt(dmyMatch[6] || '0', 10);
    const ms = parseInt((dmyMatch[7] || '0').padEnd(3, '0'), 10);
    const dt = new Date(year, month, day, hour, minute, second, ms);
    return Number.isNaN(dt.getTime()) ? 0 : dt.getTime();
  }

  return 0;
}

// Sort rows newest first by Created On, with fallback to master ID
function sortByCreatedOnDesc(rows) {
  return [...rows].sort((a, b) => {
    const timeA = parseTimestampMs(getFieldValue(a, CREATED_ON_KEYS, ''));
    const timeB = parseTimestampMs(getFieldValue(b, CREATED_ON_KEYS, ''));
    if (timeB !== timeA) return timeB - timeA;

    const idA = String(getFieldValue(a, MASTER_ID_KEYS, ''));
    const idB = String(getFieldValue(b, MASTER_ID_KEYS, ''));
    return idB.localeCompare(idA);
  });
}

// Retrieve optional stored Supabase access token if authenticated locally
function getStoredAccessToken() {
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
    // Ignore storage access errors in restricted sandboxes
  }
  return SUPABASE_ANON_KEY;
}

// Fetch all rows from a Supabase table using paginated ranges
async function fetchAllTableRows(tableName, batchSize = 500) {
  const token = getStoredAccessToken();
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
  };

  let allRows = [];
  let from = 0;

  while (true) {
    const to = from + batchSize - 1;
    const url = `${SUPABASE_URL}/rest/v1/${encodeURIComponent(tableName)}?select=*`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        ...headers,
        Range: `${from}-${to}`,
        Prefer: 'count=exact',
      },
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => response.statusText);
      const err = new Error(errText || `HTTP ${response.status}`);
      err.status = response.status;
      throw err;
    }

    const chunk = await response.json();
    if (!Array.isArray(chunk) || chunk.length === 0) {
      break;
    }

    allRows = allRows.concat(chunk);
    if (chunk.length < batchSize) {
      break;
    }
    from += batchSize;
  }

  return allRows;
}

// Insert a single record into a Supabase table and return the created row
async function insertTableRow(tableName, payload) {
  const token = getStoredAccessToken();
  const url = `${SUPABASE_URL}/rest/v1/${encodeURIComponent(tableName)}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => response.statusText);
    throw new Error(errText || `Failed to insert into ${tableName}`);
  }

  const inserted = await response.json();
  return Array.isArray(inserted) ? inserted[0] : inserted;
}

// Delete matching rows from a Supabase table using exact or case-insensitive column/value filters
async function deleteMatchingTableRows(tableName, columnName, value) {
  const token = getStoredAccessToken();
  const cleanVal = String(value ?? '').trim();
  if (!cleanVal) return;

  const tryDelete = async (col) => {
    const url = `${SUPABASE_URL}/rest/v1/${encodeURIComponent(
      tableName
    )}?${encodeURIComponent(col)}=eq.${encodeURIComponent(cleanVal)}`;
    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
        Prefer: 'return=representation',
      },
    });
    return response;
  };

  let res = await tryDelete(columnName);
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    const lowerErr = errText.toLowerCase();
    const isMissingCol =
      lowerErr.includes('column') &&
      (lowerErr.includes('does not exist') || lowerErr.includes('could not find'));

    if (isMissingCol && columnName !== 'id') {
      const altCol = columnName === columnName.toLowerCase() ? 'Payrol Master ID' : 'payrol_master_id';
      const altRes = await tryDelete(altCol);
      if (!altRes.ok) {
        const altErrText = await altRes.text().catch(() => altRes.statusText);
        throw new Error(altErrText || `Failed to delete from ${tableName}`);
      }
      return;
    }
    throw new Error(errText || `Failed to delete from ${tableName}`);
  }
}

// Batch-insert rows into a Supabase table, stripping unknown columns on 400 errors if needed
async function insertTableRows(tableName, rows) {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const token = getStoredAccessToken();
  const url = `${SUPABASE_URL}/rest/v1/${encodeURIComponent(tableName)}`;

  let payloadRows = rows;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify(payloadRows),
    });

    if (response.ok) {
      const inserted = await response.json();
      return Array.isArray(inserted) ? inserted : [inserted];
    }

    const errText = await response.text().catch(() => response.statusText);
    const colMatch =
      errText.match(/column\s+"([^"]+)"/i) ||
      errText.match(/'([^']+)'\s+column/i) ||
      errText.match(/Could not find the '([^']+)' column/i);

    if (colMatch && colMatch[1] && payloadRows.some((r) => Object.prototype.hasOwnProperty.call(r, colMatch[1]))) {
      const missingKey = colMatch[1];
      payloadRows = payloadRows.map((r) => {
        const next = { ...r };
        delete next[missingKey];
        return next;
      });
      continue;
    }

    throw new Error(errText || `Failed to insert into ${tableName}`);
  }

  return [];
}

// Safe table fetcher that returns [] if an optional lookup table does not exist
async function safeFetchOptionalTable(tableName) {
  try {
    const token = getStoredAccessToken();
    const url = `${SUPABASE_URL}/rest/v1/${encodeURIComponent(tableName)}?select=*&limit=1000`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });
    if (!response.ok) {
      return [];
    }
    const rows = await response.json();
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

// Normalize a column name for loose schema matching
function normalizeColKey(key) {
  return String(key || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

// Remap generated payroll rows to match existing columns in the target payroll table
// and strip columns that do not exist when rows already exist in the table
function alignPayrollRowsToSchema(rows, existingPayrollRows) {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  if (!Array.isArray(existingPayrollRows) || existingPayrollRows.length === 0) {
    return rows;
  }

  const existingKeys = new Set();
  existingPayrollRows.forEach((r) => {
    if (r && typeof r === 'object') {
      Object.keys(r).forEach((k) => existingKeys.add(k));
    }
  });

  if (existingKeys.size === 0) return rows;

  const existingKeyList = Array.from(existingKeys);
  const existingByNorm = new Map();
  existingKeyList.forEach((k) => {
    const norm = normalizeColKey(k);
    if (!existingByNorm.has(norm)) {
      existingByNorm.set(norm, k);
    }
  });

  return rows.map((row) => {
    const aligned = {};
    Object.entries(row).forEach(([colName, val]) => {
      if (existingKeys.has(colName)) {
        aligned[colName] = val;
        return;
      }
      const matchedKey = existingByNorm.get(normalizeColKey(colName));
      if (matchedKey) {
        aligned[matchedKey] = val;
      }
    });
    return aligned;
  });
}

// Parse numeric helper
function toNum(val, fallback = 0) {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val === 'boolean') return val ? 1 : 0;
  const cleaned = typeof val === 'string' ? val.replace(/[^0-9.-]/g, '') : val;
  const n = Number(cleaned);
  return Number.isNaN(n) ? fallback : n;
}

// Parse boolean helper
function toBool(val) {
  if (typeof val === 'boolean') return val;
  if (val === null || val === undefined) return false;
  const s = String(val).trim().toLowerCase();
  return s === 'true' || s === 'yes' || s === 'y' || s === '1' || s === 'active';
}

// Parse date string/Date safely into { year, month (1..12), day (1..31), valid }
function parseDateParts(input) {
  if (!input) return { valid: false, year: 0, month: 0, day: 0 };
  if (input instanceof Date && !Number.isNaN(input.getTime())) {
    return {
      valid: true,
      year: input.getFullYear(),
      month: input.getMonth() + 1,
      day: input.getDate(),
    };
  }
  const str = String(input).trim();
  if (!str) return { valid: false, year: 0, month: 0, day: 0 };

  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    return {
      valid: true,
      year: parseInt(isoMatch[1], 10),
      month: parseInt(isoMatch[2], 10),
      day: parseInt(isoMatch[3], 10),
    };
  }

  const dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    return {
      valid: true,
      year: parseInt(dmyMatch[3], 10),
      month: parseInt(dmyMatch[2], 10),
      day: parseInt(dmyMatch[1], 10),
    };
  }

  const dt = new Date(str);
  if (!Number.isNaN(dt.getTime())) {
    return {
      valid: true,
      year: dt.getFullYear(),
      month: dt.getMonth() + 1,
      day: dt.getDate(),
    };
  }

  return { valid: false, year: 0, month: 0, day: 0 };
}

// Days in month helper equivalent to DAY(EOMONTH(date, monthOffset))
// month1Based: 1..12, offsetMonths: e.g. 0 or -1
function daysInMonthWithOffset(year, month1Based, offsetMonths = 0) {
  const dt = new Date(year, month1Based - 1 + offsetMonths + 1, 0);
  return dt.getDate();
}

// Generate unique payroll id
function generateUniquePayrollId(index = 0) {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  const stamp = Date.now().toString(36).toUpperCase();
  return `PR-${stamp}-${rand}-${index + 1}`;
}

// Build calculated payroll detail row for an Active or Off-boarding employee
function buildPayrollRowForEmployee({
  emp,
  index,
  masterId,
  dateStr,
  monthNum,
  yearNum,
  todayParts,
  serviceChargeRows,
  bpjsRows,
  thrDatesRows,
  thrPaymentsRows,
  incomeTaxRows,
}) {
  const dateParts = parseDateParts(dateStr);
  const effYear = dateParts.valid ? dateParts.year : yearNum;
  const effMonth = dateParts.valid ? dateParts.month : monthNum;
  const effDay = dateParts.valid ? dateParts.day : todayParts.day;

  const empEmail = String(getFieldValue(emp, ['Email', 'email', 'Employee Email', 'employee_email'], '')).trim();
  const empId = String(getFieldValue(emp, ['Employee ID', 'employee_id', 'EmployeeId', 'id'], '')).trim();
  const empName = String(getFieldValue(emp, ['Name', 'name', 'Employee Name', 'Full Name'], '')).trim();
  const empStatus = String(getFieldValue(emp, ['Status', 'status', 'Employee Status'], '')).trim();
  const empStatusLower = empStatus.toLowerCase();

  const joinDateParts = parseDateParts(getFieldValue(emp, ['Join Date', 'join_date', 'JoinDate'], ''));
  const lastWorkingParts = parseDateParts(
    getFieldValue(emp, ['Last Working Date', 'last_working_date', 'LastWorkingDate'], '')
  );

  const rawMonthsSinceJoin = getFieldValue(emp, ['Months Since Join Date', 'months_since_join_date'], '');
  let monthsSinceJoin = toNum(rawMonthsSinceJoin, NaN);
  if (Number.isNaN(monthsSinceJoin)) {
    if (joinDateParts.valid) {
      monthsSinceJoin =
        (effYear - joinDateParts.year) * 12 + (effMonth - joinDateParts.month);
    } else {
      monthsSinceJoin = 2;
    }
  }

  const empBasicSalary = toNum(getFieldValue(emp, ['Basic Salary', 'basic_salary'], 0), 0);
  const empProratedBasic1st = toNum(
    getFieldValue(emp, ['Prorated Basic Salary 1st Month', 'prorated_basic_salary_1st_month'], 0),
    0
  );
  const empBasicLastMonth = toNum(
    getFieldValue(emp, ['Basic Salary Last Month', 'basic_salary_last_month'], 0),
    0
  );

  const empTravelAllow = toNum(
    getFieldValue(
      emp,
      ['Travel & Communication Allowance', 'travel_communication_allowance', 'Travel Allowance'],
      0
    ),
    0
  );
  const empMealAllow = toNum(
    getFieldValue(emp, ['Meal Allowance', 'meal_allowance'], 0),
    0
  );
  const empOtherAllow = toNum(
    getFieldValue(emp, ['Other Allowances', 'other_allowances', 'Other Allowance'], 0),
    0
  );
  const empPositionAllow = toNum(
    getFieldValue(emp, ['Position Allowance', 'position_allowance'], 0),
    0
  );
  const empDaysWorked1st = toNum(
    getFieldValue(
      emp,
      ['No of days worked on 1st Month', 'no_of_days_worked_on_1st_month', 'Days Worked 1st Month'],
      0
    ),
    0
  );

  const joinedAfterCutoff = toBool(
    getFieldValue(emp, ['Joined after Cutoff Date?', 'Joined after Cutoff Date', 'joined_after_cutoff'], false)
  );
  const bpjsTkStatus = String(
    getFieldValue(emp, ['BPJS Ketenagakerjaan Status', 'bpjs_ketenagakerjaan_status'], '')
  ).trim();
  const bpjsKesStatus = String(
    getFieldValue(emp, ['BPJS Kesehatan Status', 'bpjs_kesehatan_status'], '')
  ).trim();
  const empType = String(getFieldValue(emp, ['Employee Type', 'employee_type'], '')).trim();
  const nationality = String(getFieldValue(emp, ['Nationality', 'nationality'], '')).trim();
  const religion = String(getFieldValue(emp, ['Religion', 'religion'], '')).trim();
  const terCategory = String(getFieldValue(emp, ['TER', 'TER Category', 'ter'], '')).trim();
  const hasTaxAllowance = toBool(
    getFieldValue(emp, ['Tax Allowance?', 'Tax Allowance', 'tax_allowance'], false)
  );
  const bonusVal = toNum(getFieldValue(emp, ['Bonus', 'bonus'], 0), 0);
  const jobGrade = String(getFieldValue(emp, ['Job Grade', 'job_grade'], '')).trim();
  const eligibleServiceCharge = toBool(
    getFieldValue(
      emp,
      ['Eligible for Service Charge?', 'Eligible for Service Charge', 'eligible_for_service_charge'],
      false
    )
  );

  const daysPrevMonth = daysInMonthWithOffset(effYear, effMonth, -1);

  // 1. Basic Salary
  let basicSalary = 0;
  if (empStatusLower === 'active') {
    if (monthsSinceJoin > 0) {
      basicSalary = empBasicSalary;
    } else if (
      joinDateParts.valid &&
      joinDateParts.month === todayParts.month &&
      joinDateParts.day > 20
    ) {
      basicSalary = 0;
    } else {
      basicSalary = empProratedBasic1st;
    }
  } else if (empStatusLower === 'off-boarding') {
    if (
      lastWorkingParts.valid &&
      lastWorkingParts.month === todayParts.month &&
      lastWorkingParts.day <= 20
    ) {
      basicSalary = empBasicLastMonth;
    } else if (
      lastWorkingParts.valid &&
      (lastWorkingParts.month < todayParts.month ||
        (lastWorkingParts.month === 12 && todayParts.month === 1)) &&
      lastWorkingParts.day > 20
    ) {
      basicSalary = empBasicLastMonth;
    } else if (
      lastWorkingParts.valid &&
      lastWorkingParts.month === todayParts.month &&
      lastWorkingParts.day > 20
    ) {
      basicSalary = empBasicSalary;
    } else if (lastWorkingParts.valid && lastWorkingParts.month > todayParts.month) {
      basicSalary = empBasicSalary;
    } else {
      basicSalary = 0;
    }
  }

  // 2. Travel & Communication Allowance
  let travelAllowance = 0;
  if (empStatusLower === 'active') {
    if (monthsSinceJoin > 0) {
      travelAllowance = empTravelAllow;
    } else if (
      joinDateParts.valid &&
      joinDateParts.month === todayParts.month &&
      joinDateParts.day > 20
    ) {
      travelAllowance = 0;
    } else {
      travelAllowance = (empTravelAllow / daysPrevMonth) * empDaysWorked1st;
    }
  } else if (empStatusLower === 'off-boarding') {
    if (
      lastWorkingParts.valid &&
      lastWorkingParts.month === todayParts.month &&
      lastWorkingParts.day <= 20
    ) {
      travelAllowance =
        (empTravelAllow / daysPrevMonth) * (lastWorkingParts.day + daysPrevMonth - 20);
    } else if (
      lastWorkingParts.valid &&
      lastWorkingParts.month < todayParts.month &&
      lastWorkingParts.day > 20
    ) {
      travelAllowance = (empTravelAllow / daysPrevMonth) * (lastWorkingParts.day - 20);
    } else if (
      lastWorkingParts.valid &&
      lastWorkingParts.month === todayParts.month &&
      lastWorkingParts.day > 20
    ) {
      travelAllowance = empTravelAllow;
    } else if (lastWorkingParts.valid && lastWorkingParts.month > todayParts.month) {
      travelAllowance = empTravelAllow;
    } else {
      travelAllowance = 0;
    }
  }

  // 3. Meal Allowance
  let mealAllowance = 0;
  if (empStatusLower === 'active') {
    if (monthsSinceJoin > 0) {
      mealAllowance = empMealAllow;
    } else if (
      joinDateParts.valid &&
      joinDateParts.month === todayParts.month &&
      joinDateParts.day > 20
    ) {
      mealAllowance = 0;
    } else {
      mealAllowance = (empMealAllow / daysPrevMonth) * empDaysWorked1st;
    }
  } else if (empStatusLower === 'off-boarding') {
    if (
      lastWorkingParts.valid &&
      lastWorkingParts.month === todayParts.month &&
      lastWorkingParts.day <= 20
    ) {
      mealAllowance =
        (empMealAllow * (lastWorkingParts.day + daysPrevMonth - 20)) / daysPrevMonth;
    } else if (
      lastWorkingParts.valid &&
      lastWorkingParts.month < todayParts.month &&
      lastWorkingParts.day > 20
    ) {
      mealAllowance = (empMealAllow * (lastWorkingParts.day - 20)) / daysPrevMonth;
    } else if (
      lastWorkingParts.valid &&
      lastWorkingParts.month === todayParts.month &&
      lastWorkingParts.day > 20
    ) {
      mealAllowance = empMealAllow;
    } else if (lastWorkingParts.valid && lastWorkingParts.month > todayParts.month) {
      mealAllowance = empMealAllow;
    } else {
      mealAllowance = 0;
    }
  }

  // 4. Days in Month Until Resign Date
  let daysUntilResign = 0;
  if (lastWorkingParts.valid) {
    if (
      lastWorkingParts.year === todayParts.year &&
      lastWorkingParts.month === todayParts.month &&
      lastWorkingParts.day < 20
    ) {
      const eomLastWorking = daysInMonthWithOffset(
        lastWorkingParts.year,
        lastWorkingParts.month,
        0
      );
      daysUntilResign = lastWorkingParts.day + eomLastWorking - 20;
    } else if (
      lastWorkingParts.year === todayParts.year &&
      lastWorkingParts.month === todayParts.month - 1 &&
      lastWorkingParts.day > 20
    ) {
      daysUntilResign = lastWorkingParts.day - 20;
    }
  }

  // 5. Day Service Charge
  let dayServiceCharge = 0;
  if (lastWorkingParts.valid) {
    const eomLastWorking = daysInMonthWithOffset(
      lastWorkingParts.year,
      lastWorkingParts.month,
      0
    );
    if (
      lastWorkingParts.year === effYear &&
      lastWorkingParts.month === effMonth &&
      lastWorkingParts.day !== eomLastWorking
    ) {
      dayServiceCharge = lastWorkingParts.day;
    } else if (monthsSinceJoin <= 1 && joinDateParts.valid) {
      const eomJoin = daysInMonthWithOffset(joinDateParts.year, joinDateParts.month, 0);
      dayServiceCharge = eomJoin - joinDateParts.day + 1;
    }
  } else if (monthsSinceJoin <= 1 && joinDateParts.valid) {
    const eomJoin = daysInMonthWithOffset(joinDateParts.year, joinDateParts.month, 0);
    dayServiceCharge = eomJoin - joinDateParts.day + 1;
  }

  // 6. Service Charge from Service Charge Payments
  const matchedSc = (serviceChargeRows || []).find((sc) => {
    const scEmail = String(getFieldValue(sc, ['Employee Email', 'employee_email', 'email'], '')).trim();
    const scMonth = toNum(getFieldValue(sc, ['Month', 'month'], 0), 0);
    const scYear = toNum(getFieldValue(sc, ['Year', 'year'], 0), 0);
    return (
      empEmail &&
      scEmail.toLowerCase() === empEmail.toLowerCase() &&
      scMonth === effMonth &&
      scYear === effYear
    );
  });
  const serviceCharge = matchedSc
    ? toNum(getFieldValue(matchedSc, ['Rounded Amount', 'rounded_amount', 'Amount', 'amount'], 0), 0)
    : 0;

  // BPJS rate helper
  const getBpjsRule = (bpjsName) => {
    const found = (bpjsRows || []).find((b) => {
      const bYear = toNum(getFieldValue(b, ['Year', 'year'], 0), 0);
      const bName = String(getFieldValue(b, ['BPJS Name', 'bpjs_name', 'name'], '')).trim();
      return bYear === effYear && bName === bpjsName;
    });
    return {
      min: found ? toNum(getFieldValue(found, ['Minimum', 'minimum'], 0), 0) : 0,
      max: found ? toNum(getFieldValue(found, ['Maximum', 'maximum'], Infinity), Infinity) : Infinity,
      empPct: found ? toNum(getFieldValue(found, ['Employee %', 'employee_%', 'employee_pct'], 0), 0) : 0,
      compPct: found ? toNum(getFieldValue(found, ['Company %', 'company_%', 'company_pct'], 0), 0) : 0,
    };
  };

  const jhtRule = getBpjsRule('JHT (Jaminan Hari Tua)');
  const jpRule = getBpjsRule('JP (Jaminan Pensiun)');
  const kesRule = getBpjsRule('BPJS Health/Jaminan Kesehatan');
  const jkmRule = getBpjsRule('JKM (Jaminan Kematian)');
  const jkkRule = getBpjsRule('JKK (Jaminan Kecelakaan Kerja)');

  const isNonDw = empType.toLowerCase() !== 'dw contract';
  const isTkActive = bpjsTkStatus.toLowerCase() === 'active';
  const isIndonesian = nationality.toLowerCase() === 'indonesian';
  const isKesActive = bpjsKesStatus.toLowerCase() === 'active';

  // 7. JHT Employee & Company
  let jhtEmployee = 0;
  let jhtCompany = 0;
  if (!joinedAfterCutoff) {
    if (isTkActive && isNonDw) {
      const baseJht = basicSalary <= jhtRule.min ? jhtRule.min : basicSalary;
      jhtEmployee = (baseJht * jhtRule.empPct) / 100;
      jhtCompany = (baseJht * jhtRule.compPct) / 100;
    }
  }

  // 8. JP Employee & Company
  let jpEmployee = 0;
  let jpCompany = 0;
  if (!joinedAfterCutoff) {
    if (isTkActive && isIndonesian && isNonDw) {
      let baseJp = basicSalary;
      if (basicSalary <= jpRule.min) baseJp = jpRule.min;
      else if (basicSalary >= jpRule.max) baseJp = jpRule.max;
      jpEmployee = (baseJp * jpRule.empPct) / 100;
      jpCompany = (baseJp * jpRule.compPct) / 100;
    }
  }

  // 9. BPJS Health/Jaminan Kesehatan Employee & Company
  let bpjsHealthEmployee = 0;
  let bpjsHealthCompany = 0;
  if (!joinedAfterCutoff) {
    if (isKesActive) {
      let baseKes = basicSalary;
      if (basicSalary <= kesRule.min) baseKes = kesRule.min;
      else if (basicSalary >= kesRule.max) baseKes = kesRule.max;
      bpjsHealthEmployee = (baseKes * kesRule.empPct) / 100;
      bpjsHealthCompany = (baseKes * kesRule.compPct) / 100;
    }
  }

  // 10. JKM & JKK Company
  let jkmCompany = 0;
  let jkkCompany = 0;
  if (!joinedAfterCutoff && isTkActive) {
    const baseJkm = basicSalary <= jkmRule.min ? jkmRule.min : basicSalary;
    jkmCompany = (baseJkm * jkmRule.compPct) / 100;

    const baseJkk = basicSalary <= jkkRule.min ? jkkRule.min : basicSalary;
    jkkCompany = (baseJkk * jkkRule.compPct) / 100;
  }

  // 11. Religious Holiday Allowance / THR
  const approvedThrDate = (thrDatesRows || []).find((td) => {
    const tdReligion = String(getFieldValue(td, ['Religion', 'religion'], '')).trim();
    const tdYear = toNum(getFieldValue(td, ['Year', 'year'], 0), 0);
    const tdStatus = String(getFieldValue(td, ['Status', 'status'], '')).trim().toLowerCase();
    return (
      religion &&
      tdReligion.toLowerCase() === religion.toLowerCase() &&
      tdYear === effYear &&
      tdStatus === 'approved'
    );
  });
  const thrMonth = approvedThrDate ? toNum(getFieldValue(approvedThrDate, ['Month', 'month'], 0), 0) : 0;
  let thrAmount = 0;
  if (thrMonth > 0 && effMonth === thrMonth) {
    const matchedThrPay = (thrPaymentsRows || []).find((tp) => {
      const tpEmail = String(getFieldValue(tp, ['Employee Email', 'employee_email', 'email'], '')).trim();
      const tpYear = toNum(getFieldValue(tp, ['Year', 'year'], 0), 0);
      return empEmail && tpEmail.toLowerCase() === empEmail.toLowerCase() && tpYear === effYear;
    });
    thrAmount = matchedThrPay
      ? toNum(getFieldValue(matchedThrPay, ['Amount', 'amount'], 0), 0)
      : 0;
  }

  // 12. Position Allowance
  let positionAllowance = 0;
  if (
    empStatusLower === 'off-boarding' &&
    lastWorkingParts.valid &&
    lastWorkingParts.month === todayParts.month
  ) {
    const eomLw = daysInMonthWithOffset(lastWorkingParts.year, lastWorkingParts.month, 0);
    positionAllowance = (empPositionAllow / eomLw) * lastWorkingParts.day;
  } else if (empStatusLower === 'active' && monthsSinceJoin === 1 && joinDateParts.valid) {
    const eomJoin = daysInMonthWithOffset(joinDateParts.year, joinDateParts.month, 0);
    positionAllowance = (empPositionAllow / eomJoin) * empDaysWorked1st;
  } else if (empStatusLower === 'active' && monthsSinceJoin > 1) {
    positionAllowance = empPositionAllow;
  }

  // 13. Net Amount & TER Art. 21 & Income Tax Art. 21 & Tax Allowance
  const netAmount =
    basicSalary +
    mealAllowance +
    travelAllowance +
    serviceCharge +
    jkkCompany +
    jkmCompany +
    bpjsHealthCompany;

  const matchedTaxRule = (incomeTaxRows || []).find((it) => {
    const jenisTer = String(getFieldValue(it, ['Jenis TER', 'jenis_ter', 'TER'], '')).trim();
    const fromAmt = toNum(getFieldValue(it, ['From', 'from'], 0), 0);
    const toAmt = toNum(getFieldValue(it, ['To', 'to'], Infinity), Infinity);
    return (
      terCategory &&
      jenisTer.toLowerCase() === terCategory.toLowerCase() &&
      fromAmt <= netAmount &&
      toAmt >= netAmount
    );
  });
  const terArt21 = matchedTaxRule
    ? toNum(getFieldValue(matchedTaxRule, ['Percentage', 'percentage'], 0), 0)
    : 0;

  const incomeTaxArt21 = (netAmount * terArt21) / 100;
  const taxAllowance = hasTaxAllowance ? incomeTaxArt21 : 0;

  // 14. TAKE HOME PAY, Total Gross Income, Total Bruto, Rates, Gross Up
  const takeHomePay =
    basicSalary +
    serviceCharge +
    mealAllowance +
    travelAllowance +
    empOtherAllow +
    taxAllowance +
    positionAllowance -
    (jpEmployee + jhtEmployee + bpjsHealthEmployee + incomeTaxArt21);

  const totalGrossIncome =
    basicSalary +
    mealAllowance +
    travelAllowance +
    empOtherAllow +
    taxAllowance +
    positionAllowance -
    (jpEmployee + jhtEmployee + bpjsHealthEmployee + incomeTaxArt21);

  const totalBruto =
    basicSalary +
    serviceCharge +
    travelAllowance +
    mealAllowance +
    thrAmount +
    bonusVal +
    empOtherAllow +
    bpjsHealthCompany;

  let bpjsTkRate = 0;
  if (!joinedAfterCutoff) {
    if (basicSalary <= jpRule.min) bpjsTkRate = jpRule.min;
    else if (basicSalary >= jpRule.max) bpjsTkRate = jpRule.max;
    else bpjsTkRate = basicSalary;
  }

  let bpjsKesRate = 0;
  if (!joinedAfterCutoff) {
    if (basicSalary <= kesRule.min) bpjsKesRate = kesRule.min;
    else if (basicSalary >= kesRule.max) bpjsKesRate = kesRule.max;
    else bpjsKesRate = basicSalary;
  }

  const denom = 1 - terArt21 / 100;
  const grossUpCalculation = denom !== 0 ? netAmount / denom : netAmount;

  return {
    'Payrol Master ID': masterId,
    'payroll id': generateUniquePayrollId(index),
    'Employee Email': empEmail,
    'Employee ID': empId,
    'Employee Name': empName,
    'Employee Status': empStatus,
    Date: dateStr,
    Month: effMonth,
    Year: effYear,
    'Basic Salary': basicSalary,
    'Travel & Communication Allowance': travelAllowance,
    'Meal Allowance': mealAllowance,
    'Other Allowances': empOtherAllow,
    'Months Since Join Date': monthsSinceJoin,
    'Days in Month Until Resign Date': daysUntilResign,
    'Day Service Charge': dayServiceCharge,
    'Service Charge': serviceCharge,
    'JHT Employee': jhtEmployee,
    'JP Employee': jpEmployee,
    'BPJS Health/Jaminan Kesehatan Employee': bpjsHealthEmployee,
    'TAKE HOME PAY': takeHomePay,
    'JHT Company': jhtCompany,
    'JP Company': jpCompany,
    'BPJS Health/Jaminan Kesehatan Company': bpjsHealthCompany,
    'JKM (Jaminan Kematian)': jkmCompany,
    'JKK (Jaminan Kecelakaan Kerja)': jkkCompany,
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
    'Gross Up Calculation': grossUpCalculation,
    'Job Grade': jobGrade,
    'Eligible for Service Charge?': eligibleServiceCharge,
    'Created On': new Date().toISOString(),
  };
}

// Format cell values with currency styling for monetary columns while guarding objects
function formatCellValue(key, value) {
  if (value === null || value === undefined || String(value).trim() === '') {
    return '-';
  }

  // Guard against accidental React element or object payloads
  if (typeof value === 'object') {
    if (React.isValidElement(value)) {
      return '';
    }
    try {
      return JSON.stringify(value);
    } catch {
      return '[Object]';
    }
  }

  const keyLower = String(key).toLowerCase();
  const isMoneyColumn =
    keyLower.includes('total') ||
    keyLower.includes('salary') ||
    keyLower.includes('allowance') ||
    keyLower.includes('deduction') ||
    keyLower.includes('amount') ||
    keyLower.includes('pay');

  if (isMoneyColumn && !Number.isNaN(Number(value)) && String(value).trim() !== '') {
    const num = Number(value);
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(num);
  }

  return String(value);
}

// Render status badge based on values read directly from the status column
function StatusBadge({ statusValue }) {
  if (statusValue === null || statusValue === undefined || typeof statusValue === 'object') {
    return <span className="text-slate-400 text-xs">-</span>;
  }

  const raw = String(statusValue).trim();
  if (!raw) {
    return <span className="text-slate-400 text-xs">-</span>;
  }

  const lower = raw.toLowerCase();
  let badgeStyle = 'bg-slate-100 text-slate-700 border-slate-200';
  if (lower.includes('paid') || lower.includes('approved') || lower.includes('done') || lower.includes('active')) {
    badgeStyle = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (lower.includes('pending') || lower.includes('draft') || lower.includes('process')) {
    badgeStyle = 'bg-amber-50 text-amber-700 border-amber-200';
  } else if (lower.includes('cancel') || lower.includes('reject') || lower.includes('fail')) {
    badgeStyle = 'bg-rose-50 text-rose-700 border-rose-200';
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeStyle}`}>
      {raw}
    </span>
  );
}

export default function Payroll() {
  // Detect language toggle from TopNav / global context if available (defaults to English)
  const [lang, setLang] = useState(() => {
    try {
      const stored = window.localStorage.getItem('lang') || window.localStorage.getItem('currentLang');
      if (stored && stored.toLowerCase().startsWith('id')) return 'id';
    } catch {
      // Ignore storage read errors
    }
    return 'en';
  });

  useEffect(() => {
    const syncLang = () => {
      try {
        const nextLang =
          window.__CURRENT_LANG__ ||
          document.documentElement.getAttribute('lang') ||
          window.localStorage.getItem('lang') ||
          window.localStorage.getItem('currentLang') ||
          'en';
        setLang(String(nextLang).toLowerCase().startsWith('id') ? 'id' : 'en');
      } catch {
        // Ignore
      }
    };

    const handleCustomLangEvent = (event) => {
      const detailLang = event?.detail?.lang || event?.detail;
      if (typeof detailLang === 'string') {
        setLang(detailLang.toLowerCase().startsWith('id') ? 'id' : 'en');
      } else {
        syncLang();
      }
    };

    window.addEventListener('storage', syncLang);
    window.addEventListener('languagechange', syncLang);
    window.addEventListener('langChange', handleCustomLangEvent);
    window.addEventListener('setLanguage', handleCustomLangEvent);

    const observer = new MutationObserver(syncLang);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

    return () => {
      window.removeEventListener('storage', syncLang);
      window.removeEventListener('languagechange', syncLang);
      window.removeEventListener('langChange', handleCustomLangEvent);
      window.removeEventListener('setLanguage', handleCustomLangEvent);
      observer.disconnect();
    };
  }, []);

  const t = useMemo(() => {
    if (lang === 'id') {
      return {
        pageTitle: 'Daftar Payroll',
        pageSubtitle: 'Tampilan terpisah dua tabel: pilih baris pada payroll_master untuk melihat rincian Payrol Master ID.',
        refresh: 'Muat Ulang',
        loading: 'Memuat...',
        masterTitle: 'Payroll Master',
        masterSource: 'Sumber: payroll_master (Klik baris untuk memilih)',
        detailTitle: 'Rincian Payroll',
        detailSource: 'Difilter berdasarkan Payrol Master ID =',
        selectPrompt: 'Pilih salah satu baris pada tabel Payroll Master untuk memuat data.',
        searchMaster: 'Cari master ID, periode, status...',
        searchDetail: 'Cari nama, departemen, status...',
        allStatus: 'Semua Status',
        selectBtn: 'Pilih',
        selectedBtn: 'Terpilih',
        addBtn: '+ Tambah',
        noMasterData: 'Tidak ada data pada payroll_master.',
        noDetailData: 'Tidak ada data rincian untuk Payrol Master ID ini.',
        records: 'data',
        rowsPerPage: 'Baris:',
        allRows: 'Semua',
        prev: 'Sebelumnya',
        next: 'Berikutnya',
        addMasterModalTitle: 'Tambah Data Payroll Master',
        addDetailModalTitle: 'Tambah Rincian Payroll',
        deleteBtn: 'Hapus',
        deletingBtn: 'Menghapus...',
        confirmDeleteMaster: 'Hapus data Payroll Master ini beserta rincian payroll terkait?',
        confirmDeleteDetail: 'Hapus data rincian payroll ini?',
        saveBtn: 'Simpan',
        savingBtn: 'Menyimpan...',
        cancelBtn: 'Batal',
        demoNotice: 'Mode pratinjau offline aktif: menampilkan data contoh karena jaringan tidak tersedia.',
        detailModalTitle: 'Detail Data',
        closeBtn: 'Tutup',
      };
    }
    return {
      pageTitle: 'Payroll List',
      pageSubtitle: 'Split two-table view: select a row in payroll_master to inspect matching Payrol Master ID records.',
      refresh: 'Refresh',
      loading: 'Loading...',
      masterTitle: 'Payroll Master',
      masterSource: 'Source: payroll_master (Click a row to select)',
      detailTitle: 'Payroll Records',
      detailSource: 'Filtered by Payrol Master ID =',
      selectPrompt: 'Select a row in the Payroll Master table to view matching records.',
      searchMaster: 'Search master ID, period, status...',
      searchDetail: 'Search employee, department, status...',
      allStatus: 'All Status',
      selectBtn: 'Select',
      selectedBtn: 'Selected',
      addBtn: '+ Add',
      noMasterData: 'No records found in payroll_master.',
      noDetailData: 'No payroll records found for this Payrol Master ID.',
      records: 'records',
      rowsPerPage: 'Rows:',
      allRows: 'All',
      prev: 'Previous',
      next: 'Next',
      addMasterModalTitle: 'Add Payroll Master',
      addDetailModalTitle: 'Add Payroll Record',
      deleteBtn: 'Delete',
      deletingBtn: 'Deleting...',
      confirmDeleteMaster: 'Delete this Payroll Master record and its matching payroll records?',
      confirmDeleteDetail: 'Delete this payroll record?',
      saveBtn: 'Save',
      savingBtn: 'Saving...',
      cancelBtn: 'Cancel',
      demoNotice: 'Offline preview mode active: displaying sample records because live network fetch failed.',
      detailModalTitle: 'Record Details',
      closeBtn: 'Close',
    };
  }, [lang]);

  const [masterRows, setMasterRows] = useState([]);
  const [selectedMasterId, setSelectedMasterId] = useState('');
  const [detailTableName, setDetailTableName] = useState(DETAIL_TABLE);
  const [detailRows, setDetailRows] = useState([]);

  const [isLoadingMaster, setIsLoadingMaster] = useState(false);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isUsingDemo, setIsUsingDemo] = useState(false);

  const [masterSearch, setMasterSearch] = useState('');
  const [masterStatusFilter, setMasterStatusFilter] = useState('ALL');
  const [masterPageSize, setMasterPageSize] = useState(50);
  const [masterPage, setMasterPage] = useState(1);

  const [detailSearch, setDetailSearch] = useState('');
  const [detailStatusFilter, setDetailStatusFilter] = useState('ALL');
  const [detailPageSize, setDetailPageSize] = useState(50);
  const [detailPage, setDetailPage] = useState(1);

  // Add modal state for either Master or Detail table
  const [addModalType, setAddModalType] = useState(null); // 'master' | 'detail' | null
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'master' | 'detail', row, label, masterId, payrollId }
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Restrict date picker to the current calendar month (YYYY-MM-DD)
  const monthBounds = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const monthIndex = now.getMonth();
    const monthStr = String(monthIndex + 1).padStart(2, '0');
    const lastDay = new Date(year, monthIndex + 1, 0).getDate();
    const todayStr = `${year}-${monthStr}-${String(now.getDate()).padStart(2, '0')}`;
    return {
      year: now.getFullYear(),
      month: monthIndex + 1,
      minDate: `${year}-${monthStr}-01`,
      maxDate: `${year}-${monthStr}-${String(lastDay).padStart(2, '0')}`,
      todayStr,
    };
  }, []);

  const [masterForm, setMasterForm] = useState({
    'Payrol Master ID': '',
    Month: monthBounds.month,
    Year: monthBounds.year,
    Date: monthBounds.todayStr,
    status: 'Pending',
  });

  const [detailForm, setDetailForm] = useState({
    'Employee Name': '',
    Department: '',
    'Basic Salary': '',
    Allowance: '',
    Deduction: '',
    'Net Salary': '',
    status: '',
  });

  const [inspectedRow, setInspectedRow] = useState(null);

  // Use the payroll table directly to avoid 404 lookups on non-existent candidate tables
  const resolveDetailTable = useCallback(async () => {
    setDetailTableName(DETAIL_TABLE);
    return DETAIL_TABLE;
  }, []);

  // Load payroll_master sorted newest first by Created On
  const loadPayrollMaster = useCallback(async (keepSelectedId = '') => {
    setIsLoadingMaster(true);
    setErrorMsg('');

    try {
      const rows = await fetchAllTableRows(MASTER_TABLE, 500);
      const sorted = sortByCreatedOnDesc(rows);
      setMasterRows(sorted);
      setIsUsingDemo(false);

      if (sorted.length > 0) {
        const targetId = keepSelectedId || selectedMasterId;
        const matchedExisting = sorted.find(
          (r) => String(getFieldValue(r, MASTER_ID_KEYS, '')).trim() === String(targetId).trim()
        );
        const nextId = matchedExisting
          ? String(getFieldValue(matchedExisting, MASTER_ID_KEYS, '')).trim()
          : String(getFieldValue(sorted[0], MASTER_ID_KEYS, '')).trim();
        setSelectedMasterId(nextId);
      } else {
        setSelectedMasterId('');
        setDetailRows([]);
      }
    } catch (err) {
      console.warn('Failed to load payroll_master:', err);
      const fallbackSorted = sortByCreatedOnDesc(DEMO_MASTER_ROWS);
      setMasterRows(fallbackSorted);
      setIsUsingDemo(true);
      setErrorMsg(err?.message || 'Unable to connect to payroll_master.');
      if (!selectedMasterId && fallbackSorted.length > 0) {
        setSelectedMasterId(String(getFieldValue(fallbackSorted[0], MASTER_ID_KEYS, '')).trim());
      }
    } finally {
      setIsLoadingMaster(false);
    }
  }, [selectedMasterId]);

  // Load detail records where Payrol Master ID matches selected payroll_master row
  const loadPayrollDetailsByMasterId = useCallback(
    async (masterId) => {
      const cleanId = String(masterId || '').trim();
      if (!cleanId) {
        setDetailRows([]);
        return;
      }

      setIsLoadingDetail(true);
      try {
        if (isUsingDemo) {
          const matchedDemo = DEMO_DETAIL_ROWS.filter(
            (r) => String(getFieldValue(r, MASTER_ID_KEYS, '')).trim() === cleanId
          );
          setDetailRows(sortByCreatedOnDesc(matchedDemo));
          return;
        }

        const tableName = await resolveDetailTable();
        const allDetails = await fetchAllTableRows(tableName, 500);
        const matched = allDetails.filter(
          (row) => String(getFieldValue(row, MASTER_ID_KEYS, '')).trim() === cleanId
        );
        setDetailRows(sortByCreatedOnDesc(matched));
      } catch (err) {
        console.warn('Failed to load detail records:', err);
        const matchedDemo = DEMO_DETAIL_ROWS.filter(
          (r) => String(getFieldValue(r, MASTER_ID_KEYS, '')).trim() === cleanId
        );
        setDetailRows(sortByCreatedOnDesc(matchedDemo));
      } finally {
        setIsLoadingDetail(false);
      }
    },
    [isUsingDemo, resolveDetailTable]
  );

  useEffect(() => {
    loadPayrollMaster();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedMasterId) {
      loadPayrollDetailsByMasterId(selectedMasterId);
      setDetailPage(1);
    } else {
      setDetailRows([]);
    }
  }, [selectedMasterId, loadPayrollDetailsByMasterId]);

  // Extract unique status values directly from the status column
  const masterStatusOptions = useMemo(() => {
    const set = new Set();
    masterRows.forEach((row) => {
      const val = getFieldValue(row, STATUS_KEYS, '');
      if (String(val).trim()) set.add(String(val).trim());
    });
    return Array.from(set);
  }, [masterRows]);

  const detailStatusOptions = useMemo(() => {
    const set = new Set();
    detailRows.forEach((row) => {
      const val = getFieldValue(row, STATUS_KEYS, '');
      if (String(val).trim()) set.add(String(val).trim());
    });
    return Array.from(set);
  }, [detailRows]);

  // Filtered and sorted master rows
  const filteredMasterRows = useMemo(() => {
    const q = masterSearch.trim().toLowerCase();
    const filtered = masterRows.filter((row) => {
      const st = String(getFieldValue(row, STATUS_KEYS, '')).trim();
      if (masterStatusFilter !== 'ALL' && st !== masterStatusFilter) {
        return false;
      }
      if (!q) return true;
      return Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(q));
    });
    return sortByCreatedOnDesc(filtered);
  }, [masterRows, masterSearch, masterStatusFilter]);

  // Filtered and sorted detail rows
  const filteredDetailRows = useMemo(() => {
    const q = detailSearch.trim().toLowerCase();
    const filtered = detailRows.filter((row) => {
      const st = String(getFieldValue(row, STATUS_KEYS, '')).trim();
      if (detailStatusFilter !== 'ALL' && st !== detailStatusFilter) {
        return false;
      }
      if (!q) return true;
      return Object.values(row).some((v) => String(v ?? '').toLowerCase().includes(q));
    });
    return sortByCreatedOnDesc(filtered);
  }, [detailRows, detailSearch, detailStatusFilter]);

  // Pagination slices
  const paginatedMasterRows = useMemo(() => {
    if (masterPageSize === 'ALL') return filteredMasterRows;
    const size = Number(masterPageSize) || 50;
    const start = (masterPage - 1) * size;
    return filteredMasterRows.slice(start, start + size);
  }, [filteredMasterRows, masterPage, masterPageSize]);

  const masterTotalPages = useMemo(() => {
    if (masterPageSize === 'ALL') return 1;
    const size = Number(masterPageSize) || 50;
    return Math.max(1, Math.ceil(filteredMasterRows.length / size));
  }, [filteredMasterRows.length, masterPageSize]);

  const paginatedDetailRows = useMemo(() => {
    if (detailPageSize === 'ALL') return filteredDetailRows;
    const size = Number(detailPageSize) || 50;
    const start = (detailPage - 1) * size;
    return filteredDetailRows.slice(start, start + size);
  }, [filteredDetailRows, detailPage, detailPageSize]);

  const detailTotalPages = useMemo(() => {
    if (detailPageSize === 'ALL') return 1;
    const size = Number(detailPageSize) || 50;
    return Math.max(1, Math.ceil(filteredDetailRows.length / size));
  }, [filteredDetailRows.length, detailPageSize]);

  // Dynamic columns for Master & Detail tables
  const masterColumns = useMemo(() => {
    const defaultCols = ['Payrol Master ID', 'Period', 'Payment Date', 'Total Employees', 'Total Payroll', 'status', 'Created On'];
    if (masterRows.length === 0) return defaultCols;
    const keys = Object.keys(masterRows[0]);
    const preferred = defaultCols.filter((c) =>
      keys.some((k) => k.toLowerCase().replace(/[\s_-]/g, '') === c.toLowerCase().replace(/[\s_-]/g, ''))
    );
    const remaining = keys.filter(
      (k) => !preferred.some((p) => p.toLowerCase().replace(/[\s_-]/g, '') === k.toLowerCase().replace(/[\s_-]/g, ''))
    );
    return [...preferred, ...remaining].slice(0, 8);
  }, [masterRows]);

  const detailColumns = useMemo(() => {
    const defaultCols = [
      'Payrol Master ID',
      'Employee Name',
      'Department',
      'Basic Salary',
      'Allowance',
      'Deduction',
      'Net Salary',
      'status',
      'Created On',
    ];
    if (detailRows.length === 0) return defaultCols;
    const keys = Object.keys(detailRows[0]);
    const preferred = defaultCols.filter((c) =>
      keys.some((k) => k.toLowerCase().replace(/[\s_-]/g, '') === c.toLowerCase().replace(/[\s_-]/g, ''))
    );
    const remaining = keys.filter(
      (k) => !preferred.some((p) => p.toLowerCase().replace(/[\s_-]/g, '') === k.toLowerCase().replace(/[\s_-]/g, ''))
    );
    return [...preferred, ...remaining].slice(0, 9);
  }, [detailRows]);

  const openAddMaster = () => {
    const uniqueId = `PM-${Date.now().toString(36).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;
    setFormError('');
    setMasterForm({
      'Payrol Master ID': uniqueId,
      Month: monthBounds.month,
      Year: monthBounds.year,
      Date: monthBounds.todayStr,
      status: 'Pending',
    });
    setAddModalType('master');
  };

  const openAddDetail = () => {
    if (!selectedMasterId) return;
    setFormError('');
    setDetailForm({
      'Employee Name': '',
      Department: '',
      'Basic Salary': '',
      Allowance: '',
      Deduction: '',
      'Net Salary': '',
      status: detailStatusOptions[0] || masterStatusOptions[0] || '',
    });
    setAddModalType('detail');
  };

  const handleSaveMaster = async (e) => {
    e.preventDefault();
    const idVal = String(masterForm['Payrol Master ID'] || '').trim();
    if (!idVal) {
      setFormError('Payrol Master ID is required.');
      return;
    }

    setIsSaving(true);
    setFormError('');

    const nowIso = new Date().toISOString();
    const selectedDateStr = String(masterForm.Date || monthBounds.todayStr).trim();
    const monthNum = Number(masterForm.Month) || monthBounds.month;
    const yearNum = Number(masterForm.Year) || monthBounds.year;

    // Detect existing column naming style from loaded masterRows when available
    const sampleKeys = masterRows.length > 0 ? Object.keys(masterRows[0]) : [];
    const findExistingKey = (candidates, fallbackKey) => {
      for (const cand of candidates) {
        const exact = sampleKeys.find((k) => k === cand);
        if (exact) return exact;
      }
      for (const cand of candidates) {
        const norm = cand.toLowerCase().replace(/[\s_-]/g, '');
        const fuzzy = sampleKeys.find((k) => k.toLowerCase().replace(/[\s_-]/g, '') === norm);
        if (fuzzy) return fuzzy;
      }
      return fallbackKey;
    };

    const masterIdKey = findExistingKey(MASTER_ID_KEYS, 'Payrol Master ID');
    const monthKey = findExistingKey(['Month', 'month'], 'Month');
    const yearKey = findExistingKey(['Year', 'year'], 'Year');
    const dateKey = findExistingKey(['Date', 'date', 'Payment Date', 'payment_date'], 'Date');
    const statusKey = findExistingKey(STATUS_KEYS, 'status');
    const createdOnKey = findExistingKey(CREATED_ON_KEYS, 'Created On');

    const basePayload = {
      [masterIdKey]: idVal,
      [monthKey]: monthNum,
      [yearKey]: yearNum,
      [dateKey]: selectedDateStr || null,
      [statusKey]: 'Pending',
      [createdOnKey]: nowIso,
    };

    try {
      if (isUsingDemo) {
        setMasterRows((prev) => sortByCreatedOnDesc([basePayload, ...prev]));
        setSelectedMasterId(idVal);
        setAddModalType(null);
      } else {
        // Retry by stripping unknown columns if Supabase returns 400 for a missing column
        let attemptPayload = { ...basePayload };
        let lastErr = null;

        for (let attempt = 0; attempt < 6; attempt += 1) {
          try {
            await insertTableRow(MASTER_TABLE, attemptPayload);
            lastErr = null;
            break;
          } catch (err) {
            lastErr = err;
            const msg = String(err?.message || '');
            const colMatch =
              msg.match(/column\s+"([^"]+)"/i) ||
              msg.match(/'([^']+)'\s+column/i) ||
              msg.match(/Could not find the '([^']+)' column/i);

            if (colMatch && colMatch[1] && Object.prototype.hasOwnProperty.call(attemptPayload, colMatch[1])) {
              const nextPayload = { ...attemptPayload };
              delete nextPayload[colMatch[1]];
              attemptPayload = nextPayload;
              continue;
            }
            throw err;
          }
        }

        const [allEmployees, existingPayrollRows] = await Promise.all([
          fetchAllTableRows(EMPLOYEE_TABLE, 1000),
          fetchAllTableRows(DETAIL_TABLE, 200).catch(() => []),
        ]);

        const eligibleEmployees = allEmployees.filter((emp) => {
          const st = String(getFieldValue(emp, STATUS_KEYS, '')).trim().toLowerCase();
          return st === 'active' || st === 'off-boarding';
        });

        if (eligibleEmployees.length > 0) {
          const [serviceChargeRows, bpjsRows, thrDatesRows, thrPaymentsRows, incomeTaxRows] =
            await Promise.all([
              safeFetchOptionalTable(SERVICE_CHARGE_TABLE),
              safeFetchOptionalTable(BPJS_TABLE),
              safeFetchOptionalTable(THR_DATES_TABLE),
              safeFetchOptionalTable(THR_PAYMENTS_TABLE),
              safeFetchOptionalTable(INCOME_TAX_TABLE),
            ]);

          const todayDate = new Date();
          const todayParts = {
            valid: true,
            year: todayDate.getFullYear(),
            month: todayDate.getMonth() + 1,
            day: todayDate.getDate(),
          };

          const generatedPayrollRows = eligibleEmployees.map((emp, idx) =>
            buildPayrollRowForEmployee({
              emp,
              index: idx,
              masterId: idVal,
              dateStr: selectedDateStr,
              monthNum,
              yearNum,
              todayParts,
              serviceChargeRows,
              bpjsRows,
              thrDatesRows,
              thrPaymentsRows,
              incomeTaxRows,
            })
          );

          const targetDetailTbl = await resolveDetailTable();
          const alignedRows = alignPayrollRowsToSchema(generatedPayrollRows, existingPayrollRows);
          await insertTableRows(targetDetailTbl, alignedRows);
        }

        setAddModalType(null);
        await loadPayrollMaster(idVal);
        await loadPayrollDetailsByMasterId(idVal);
      }
    } catch (err) {
      setFormError(err?.message || 'Failed to save payroll master record.');
    } finally {
      setIsSaving(false);
    }
  };

  const requestDeleteMaster = (e, row, rowId) => {
    e.stopPropagation();
    setDeleteError('');
    setDeleteTarget({
      type: 'master',
      row,
      masterId: String(rowId || '').trim(),
      label: String(rowId || '').trim(),
    });
  };

  const requestDeleteDetail = (e, row) => {
    e.stopPropagation();
    setDeleteError('');
    const payrollId = String(
      getFieldValue(row, ['payroll id', 'payroll_id', 'payrollid', 'id'], '')
    ).trim();
    const empName = String(
      getFieldValue(row, ['Employee Name', 'employee_name', 'Employee Email', 'email'], '')
    ).trim();
    setDeleteTarget({
      type: 'detail',
      row,
      payrollId,
      label: empName ? `${empName} (${payrollId || '-'})` : payrollId || 'Record',
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError('');

    try {
      if (deleteTarget.type === 'master') {
        const targetMasterId = deleteTarget.masterId;
        if (isUsingDemo) {
          const nextMaster = masterRows.filter(
            (r) => String(getFieldValue(r, MASTER_ID_KEYS, '')).trim() !== targetMasterId
          );
          setMasterRows(nextMaster);
          setDetailRows((prev) =>
            prev.filter(
              (r) => String(getFieldValue(r, MASTER_ID_KEYS, '')).trim() !== targetMasterId
            )
          );
          if (selectedMasterId === targetMasterId) {
            const nextId =
              nextMaster.length > 0
                ? String(getFieldValue(nextMaster[0], MASTER_ID_KEYS, '')).trim()
                : '';
            setSelectedMasterId(nextId);
          }
        } else {
          const sampleKeys = masterRows.length > 0 ? Object.keys(masterRows[0]) : [];
          const masterIdCol =
            MASTER_ID_KEYS.find((cand) => sampleKeys.includes(cand)) || 'Payrol Master ID';

          const targetDetailTbl = await resolveDetailTable();
          await deleteMatchingTableRows(targetDetailTbl, 'Payrol Master ID', targetMasterId);
          await deleteMatchingTableRows(MASTER_TABLE, masterIdCol, targetMasterId);

          const remainingAfterDelete =
            selectedMasterId === targetMasterId ? '' : selectedMasterId;
          await loadPayrollMaster(remainingAfterDelete);
        }
      } else if (deleteTarget.type === 'detail') {
        const targetRow = deleteTarget.row;
        const targetPayrollId = deleteTarget.payrollId;

        if (isUsingDemo) {
          setDetailRows((prev) => prev.filter((r) => r !== targetRow));
        } else {
          const targetDetailTbl = await resolveDetailTable();
          const rowKeys = targetRow ? Object.keys(targetRow) : [];
          const hasPayrollIdCol = rowKeys.some(
            (k) => k.toLowerCase().replace(/[\s_-]/g, '') === 'payrollid'
          );
          const actualPayrollIdKey =
            rowKeys.find((k) => k.toLowerCase().replace(/[\s_-]/g, '') === 'payrollid') ||
            'payroll id';

          if (hasPayrollIdCol && targetPayrollId) {
            await deleteMatchingTableRows(targetDetailTbl, actualPayrollIdKey, targetPayrollId);
          } else if (targetRow?.id !== undefined && targetRow?.id !== null) {
            await deleteMatchingTableRows(targetDetailTbl, 'id', targetRow.id);
          } else if (targetPayrollId) {
            await deleteMatchingTableRows(targetDetailTbl, 'payroll id', targetPayrollId);
          }

          await loadPayrollDetailsByMasterId(selectedMasterId);
        }
      }

      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err?.message || 'Failed to delete record.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 bg-slate-50 min-h-screen text-slate-800">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{t.pageTitle}</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{t.pageSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => loadPayrollMaster(selectedMasterId)}
          disabled={isLoadingMaster}
          className="px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs sm:text-sm font-medium shadow-xs transition disabled:opacity-50"
        >
          {isLoadingMaster ? t.loading : t.refresh}
        </button>
      </div>

      {/* Offline Demo Notice */}
      {isUsingDemo && (
        <div className="mb-4 px-4 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center justify-between gap-2">
          <span>{t.demoNotice}</span>
          {errorMsg && <span className="font-mono text-[11px] truncate max-w-md">{errorMsg}</span>}
        </div>
      )}

      {/* Split View: Left = payroll_master, Right = Matching Payrol Master ID records */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT PANEL: payroll_master */}
        <section className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
          <div className="p-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">{t.masterTitle}</h2>
              <p className="text-[11px] text-slate-500">{t.masterSource}</p>
            </div>
            <button
              type="button"
              onClick={openAddMaster}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition shrink-0"
            >
              {t.addBtn}
            </button>
          </div>

          {/* Search & Status Filter */}
          <div className="p-3 border-b border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={masterSearch}
              onChange={(e) => {
                setMasterSearch(e.target.value);
                setMasterPage(1);
              }}
              placeholder={t.searchMaster}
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
              <option value="ALL">{t.allStatus}</option>
              {masterStatusOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {/* Master Table Container */}
          <div className="overflow-auto max-h-[62vh] relative">
            <table className="min-w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100 text-slate-600 uppercase text-[11px] sticky top-0 z-10">
                <tr>
                  <th className="py-2.5 px-3 font-semibold border-b border-slate-200 whitespace-nowrap">
                    Action
                  </th>
                  {masterColumns.map((col) => (
                    <th
                      key={col}
                      className="py-2.5 px-3 font-semibold border-b border-slate-200 whitespace-nowrap"
                    >
                      {col}
                    </th>
                  ))}
                  <th className="py-2.5 px-3 font-semibold border-b border-slate-200 whitespace-nowrap text-right">
                    {t.deleteBtn}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedMasterRows.length === 0 ? (
                  <tr>
                    <td colSpan={masterColumns.length + 2} className="py-8 px-4 text-center text-slate-400">
                      {isLoadingMaster ? t.loading : t.noMasterData}
                    </td>
                  </tr>
                ) : (
                  paginatedMasterRows.map((row, idx) => {
                    const rowId = String(getFieldValue(row, MASTER_ID_KEYS, idx)).trim();
                    const isSelected = rowId === selectedMasterId;

                    return (
                      <tr
                        key={`${rowId}-${idx}`}
                        onClick={() => setSelectedMasterId(rowId)}
                        className={`cursor-pointer transition ${
                          isSelected ? 'bg-blue-50/90 hover:bg-blue-100/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedMasterId(rowId);
                            }}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                              isSelected
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {isSelected ? t.selectedBtn : t.selectBtn}
                          </button>
                        </td>
                        {masterColumns.map((col) => {
                          const val = getFieldValue(row, [col], '');
                          const isStatusCol = STATUS_KEYS.some(
                            (sk) => sk.toLowerCase() === col.toLowerCase()
                          );
                          return (
                            <td
                              key={col}
                              className="py-2.5 px-3 whitespace-nowrap text-slate-700 font-medium"
                            >
                              {isStatusCol ? (
                                <StatusBadge statusValue={val} />
                              ) : (
                                formatCellValue(col, val)
                              )}
                            </td>
                          );
                        })}
                        <td className="py-2.5 px-3 whitespace-nowrap text-right">
                          <button
                            type="button"
                            onClick={(e) => requestDeleteMaster(e, row, rowId)}
                            className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition"
                          >
                            {t.deleteBtn}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Master Pagination Footer */}
          <div className="p-2.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-600">
              <span>
                {filteredMasterRows.length} {t.records}
              </span>
              <span className="text-slate-300">|</span>
              <label className="flex items-center gap-1">
                <span>{t.rowsPerPage}</span>
                <select
                  value={masterPageSize}
                  onChange={(e) => {
                    const val = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value);
                    setMasterPageSize(val);
                    setMasterPage(1);
                  }}
                  className="px-1.5 py-0.5 rounded border border-slate-300 bg-white text-xs"
                >
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                  <option value="ALL">{t.allRows}</option>
                </select>
              </label>
            </div>

            {masterPageSize !== 'ALL' && masterTotalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={masterPage <= 1}
                  onClick={() => setMasterPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded border border-slate-300 bg-white disabled:opacity-40"
                >
                  {t.prev}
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
                  {t.next}
                </button>
              </div>
            )}
          </div>
        </section>

        {/* RIGHT PANEL: Matching Payrol Master ID Records */}
        <section className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
          <div className="p-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                {t.detailTitle}
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                {t.detailSource}{' '}
                <span className="font-mono font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                  {selectedMasterId || '-'}
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={openAddDetail}
              disabled={!selectedMasterId}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-semibold shadow-xs transition shrink-0"
            >
              {t.addBtn}
            </button>
          </div>

          {/* Search & Status Filter */}
          <div className="p-3 border-b border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={detailSearch}
              onChange={(e) => {
                setDetailSearch(e.target.value);
                setDetailPage(1);
              }}
              placeholder={t.searchDetail}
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
              <option value="ALL">{t.allStatus}</option>
              {detailStatusOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {/* Detail Table Container */}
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
                    {t.deleteBtn}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {!selectedMasterId ? (
                  <tr>
                    <td colSpan={detailColumns.length + 1} className="py-10 px-4 text-center text-slate-400">
                      {t.selectPrompt}
                    </td>
                  </tr>
                ) : paginatedDetailRows.length === 0 ? (
                  <tr>
                    <td colSpan={detailColumns.length + 1} className="py-10 px-4 text-center text-slate-400">
                      {isLoadingDetail ? t.loading : t.noDetailData}
                    </td>
                  </tr>
                ) : (
                  paginatedDetailRows.map((row, idx) => (
                    <tr
                      key={row.id || `${selectedMasterId}-${idx}`}
                      onClick={() => setInspectedRow(row)}
                      className="hover:bg-slate-50 cursor-pointer transition"
                    >
                      {detailColumns.map((col) => {
                        const val = getFieldValue(row, [col], '');
                        const isStatusCol = STATUS_KEYS.some(
                          (sk) => sk.toLowerCase() === col.toLowerCase()
                        );
                        return (
                          <td
                            key={col}
                            className="py-2.5 px-3 whitespace-nowrap text-slate-700 font-medium"
                          >
                            {isStatusCol ? (
                              <StatusBadge statusValue={val} />
                            ) : (
                              formatCellValue(col, val)
                            )}
                          </td>
                        );
                      })}
                      <td className="py-2.5 px-3 whitespace-nowrap text-right">
                        <button
                          type="button"
                          onClick={(e) => requestDeleteDetail(e, row)}
                          className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition"
                        >
                          {t.deleteBtn}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Detail Pagination Footer */}
          <div className="p-2.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-600">
              <span>
                {filteredDetailRows.length} {t.records}
              </span>
              <span className="text-slate-300">|</span>
              <label className="flex items-center gap-1">
                <span>{t.rowsPerPage}</span>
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
                  <option value="ALL">{t.allRows}</option>
                </select>
              </label>
            </div>

            {detailPageSize !== 'ALL' && detailTotalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={detailPage <= 1}
                  onClick={() => setDetailPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded border border-slate-300 bg-white disabled:opacity-40"
                >
                  {t.prev}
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
                  {t.next}
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Add Modal (Master or Detail) */}
      {addModalType && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => !isSaving && setAddModalType(null)}
        >
          <div
            className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {addModalType === 'master' ? t.addMasterModalTitle : t.addDetailModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setAddModalType(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold px-1.5"
              >
                ✕
              </button>
            </div>

            {addModalType === 'master' ? (
              <form onSubmit={handleSaveMaster} className="p-4 space-y-3 text-xs">
                {formError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700">
                    {formError}
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Payrol Master ID</label>
                  <input
                    type="text"
                    readOnly
                    value={masterForm['Payrol Master ID']}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-600 font-mono cursor-not-allowed"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Month</label>
                    <input
                      type="number"
                      readOnly
                      value={masterForm.Month}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-600 cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Year</label>
                    <input
                      type="number"
                      readOnly
                      value={masterForm.Year}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-600 cursor-not-allowed"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    min={monthBounds.minDate}
                    max={monthBounds.maxDate}
                    value={masterForm.Date}
                    onChange={(e) =>
                      setMasterForm((prev) => ({ ...prev, Date: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">status</label>
                  <input
                    type="text"
                    readOnly
                    value={masterForm.status}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-600 font-semibold cursor-not-allowed"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddModalType(null)}
                    disabled={isSaving}
                    className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium"
                  >
                    {t.cancelBtn}
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
                  >
                    {isSaving ? t.savingBtn : t.saveBtn}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSaveDetail} className="p-4 space-y-3 text-xs">
                {formError && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700">
                    {formError}
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Payrol Master ID</label>
                  <input
                    type="text"
                    readOnly
                    value={selectedMasterId}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-600 font-mono"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Employee Name</label>
                    <input
                      type="text"
                      value={detailForm['Employee Name']}
                      onChange={(e) =>
                        setDetailForm((prev) => ({ ...prev, 'Employee Name': e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Department</label>
                    <input
                      type="text"
                      value={detailForm.Department}
                      onChange={(e) =>
                        setDetailForm((prev) => ({ ...prev, Department: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Basic Salary</label>
                    <input
                      type="number"
                      value={detailForm['Basic Salary']}
                      onChange={(e) =>
                        setDetailForm((prev) => ({ ...prev, 'Basic Salary': e.target.value }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Allowance</label>
                    <input
                      type="number"
                      value={detailForm.Allowance}
                      onChange={(e) =>
                        setDetailForm((prev) => ({ ...prev, Allowance: e.target.value }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Deduction</label>
                    <input
                      type="number"
                      value={detailForm.Deduction}
                      onChange={(e) =>
                        setDetailForm((prev) => ({ ...prev, Deduction: e.target.value }))
                      }
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">status</label>
                  <select
                    value={detailForm.status}
                    onChange={(e) => setDetailForm((prev) => ({ ...prev, status: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">-</option>
                    {[...new Set([...detailStatusOptions, ...masterStatusOptions])].map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddModalType(null)}
                    disabled={isSaving}
                    className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium"
                  >
                    {t.cancelBtn}
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50"
                  >
                    {isSaving ? t.savingBtn : t.saveBtn}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Row Detail Inspection Modal */}
      {inspectedRow && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setInspectedRow(null)}
        >
          <div
            className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{t.detailModalTitle}</h3>
              <button
                type="button"
                onClick={() => setInspectedRow(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold px-1.5"
              >
                ✕
              </button>
            </div>
            <div className="p-4 max-h-[70vh] overflow-y-auto divide-y divide-slate-100 text-xs">
              {Object.entries(inspectedRow).map(([key, val]) => (
                <div key={key} className="py-2 flex items-start justify-between gap-4">
                  <span className="font-semibold text-slate-500 shrink-0">{key}</span>
                  <span className="text-slate-800 font-medium text-right break-all">
                    {STATUS_KEYS.some((sk) => sk.toLowerCase() === key.toLowerCase()) ? (
                      <StatusBadge statusValue={val} />
                    ) : (
                      formatCellValue(key, val)
                    )}
                  </span>
                </div>
              ))}
            </div>
            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                type="button"
                onClick={() => setInspectedRow(null)}
                className="px-3.5 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900"
              >
                {t.closeBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => !isDeleting && setDeleteTarget(null)}
        >
          <div
            className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-sm overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{t.deleteBtn}</h3>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold px-1.5"
              >
                ✕
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              {deleteError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700">
                  {deleteError}
                </div>
              )}

              <p className="text-slate-700 leading-relaxed">
                {deleteTarget.type === 'master'
                  ? t.confirmDeleteMaster
                  : t.confirmDeleteDetail}
              </p>

              {deleteTarget.label && (
                <div className="px-3 py-2 rounded-lg bg-slate-100 text-slate-800 font-mono font-semibold break-all">
                  {deleteTarget.label}
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeleteTarget(null)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleConfirmDelete}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-50"
                >
                  {isDeleting ? t.deletingBtn : t.deleteBtn}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}