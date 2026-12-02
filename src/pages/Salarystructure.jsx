import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../lib/supabase';

const TABLE_EMPLOYEES = ['employee_directory', 'employee-directory', 'employee directory', 'Employee Directory', 'employees'];
const TABLE_SALARY_STRUCTURE = ['salary_structure', 'salary-structure', 'salary structure'];
const TABLE_ORG_STRUCTURE = ['organisation_structure', 'organization_structure', 'organisation-structure', 'organization-structure', 'organisation structure', 'organization structure'];

const formatRupiah = (val) => {
  if (val === null || val === undefined || String(val).trim() === '' || String(val).trim() === '-') return '-';
  const str = String(val).trim();
  if (str.toLowerCase().startsWith('rp')) return str;
  const num = Number(str.replace(/[^0-9.-]/g, ''));
  if (!isNaN(num)) {
    return 'Rp' + num.toLocaleString('id-ID');
  }
  return str;
};

// Supports Indonesian format (dot thousands, comma decimal) as well as standard formats
const parseNumeric = (val) => {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;

  let cleaned = String(val)
    .replace(/rp/gi, '')
    .replace(/[^0-9.,-]/g, '')
    .trim();

  if (!cleaned || cleaned === '-') return 0;

  const hasDot = cleaned.includes('.');
  const hasComma = cleaned.includes(',');

  if (hasDot && hasComma) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasDot) {
    const dotParts = cleaned.split('.');
    if (dotParts.length > 2 || (dotParts.length === 2 && dotParts[1].length === 3)) {
      cleaned = cleaned.replace(/\./g, '');
    }
  } else if (hasComma) {
    const commaParts = cleaned.split(',');
    if (commaParts.length > 2 || (commaParts.length === 2 && commaParts[1].length === 3)) {
      cleaned = cleaned.replace(/,/g, '');
    } else {
      cleaned = cleaned.replace(',', '.');
    }
  }

  const parsed = Number(cleaned);
  return isNaN(parsed) ? 0 : parsed;
};

const formatPercent = (val) => {
  if (val === null || val === undefined || String(val).trim() === '' || String(val).trim() === '-') return '-';
  const str = String(val).trim();
  if (str.includes('%')) return str;
  const num = Number(str.replace(/[^0-9.-]/g, ''));
  if (!isNaN(num)) {
    return `${num}%`;
  }
  return str;
};

const getPropCaseInsensitive = (obj, candidateNames, fallback = '') => {
  if (!obj) return fallback;
  const keys = Object.keys(obj);
  for (const cand of candidateNames) {
    const normalizedCand = cand.toLowerCase().replace(/[^a-z0-9]/g, '');
    const found = keys.find((k) => k.toLowerCase().replace(/[^a-z0-9]/g, '') === normalizedCand);
    if (found && obj[found] !== null && obj[found] !== undefined && String(obj[found]).trim() !== '') {
      return String(obj[found]).trim();
    }
  }
  return fallback;
};

const findActualKey = (obj, candidateNames) => {
  if (!obj) return null;
  const keys = Object.keys(obj);
  for (const cand of candidateNames) {
    const normalizedCand = cand.toLowerCase().replace(/[^a-z0-9]/g, '');
    const found = keys.find((k) => k.toLowerCase().replace(/[^a-z0-9]/g, '') === normalizedCand);
    if (found) return found;
  }
  return null;
};

// Increases base value by percentage and enforces a minimum floor (e.g., new UMK NOW)
const applyIncreasePctWithFloor = (baseVal, pct, minFloor = 0) => {
  const num = parseNumeric(baseVal);
  if (num <= 0) {
    return minFloor > 0 ? Math.round(minFloor) : (baseVal || 0);
  }
  const increased = Math.round(num * (1 + pct / 100));
  return minFloor > 0 ? Math.max(increased, Math.round(minFloor)) : increased;
};

export default function SalaryStructure() {
  const context = useOutletContext() || {};
  const currentLang = context.currentLang || 'en';

  const t = currentLang === 'id' ? {
    title: 'Salary Structure',
    subtitle: 'View salary structure, headcount per grade, and UMK increase trend',
    updateNewUmk: 'Update New UMK Next Year',
    refresh: 'Refresh',
    loading: 'Loading...',
    loadingRec: 'Loading salary structure records...',
    allYears: 'All Years',
    headcountChartTitle: 'Employees per Job Grade',
    headcountChartSub: 'Click a bar to see employee names',
    empUnit: 'employees',
    selectedGradeEmpTitle: 'Employees in Grade',
    closeGradeList: 'Close',
    noEmpInGrade: 'No active employees in this grade.',
    umkChartTitle: 'UMK Increase Trend',
    umkChartSub: 'Pareto & cumulative UMK increase',
    listTitle: 'Salary Structure List',
    totalRows: 'Total records:',
    noData: 'No salary structure data matched.',
    colSalaryId: 'Salary_ID',
    colCompany: 'Company',
    colYear: 'Year',
    colJobLevel: 'JOB LEVEL',
    colJobGrade: 'JOB GRADE',
    colMin: 'MIN',
    colMedium: 'MEDIUM',
    colMax: 'MAX',
    colTravelComm: 'TRAVEL & COMMUNICATION ALLOWANCE',
    colMeal: 'MEAL ALLOWANCE',
    colUmkLast: 'UMK LAST YEAR',
    colUmkNow: 'UMK NOW',
    colPctUp: 'PROSENTASE UP',
    colLastMin: 'LAST MIN',
    colLastMedium: 'LAST MEDIUM',
    colLastMax: 'LAST MAX',
  } : {
    title: 'Salary Structure',
    subtitle: 'View salary structure, headcount per grade, and UMK increase trend',
    updateNewUmk: 'Update New UMK Next Year',
    refresh: 'Refresh',
    loading: 'Loading...',
    loadingRec: 'Loading salary structure records...',
    allYears: 'All Years',
    headcountChartTitle: 'Employees per Job Grade',
    headcountChartSub: 'Click a bar to see employee names',
    empUnit: 'employees',
    selectedGradeEmpTitle: 'Employees in Grade',
    closeGradeList: 'Close',
    noEmpInGrade: 'No active employees in this grade.',
    umkChartTitle: 'UMK Increase Trend',
    umkChartSub: 'Pareto & cumulative UMK increase',
    listTitle: 'Salary Structure List',
    totalRows: 'Total records:',
    noData: 'No salary structure data matched.',
    colSalaryId: 'Salary_ID',
    colCompany: 'Company',
    colYear: 'Year',
    colJobLevel: 'JOB LEVEL',
    colJobGrade: 'JOB GRADE',
    colMin: 'MIN',
    colMedium: 'MEDIUM',
    colMax: 'MAX',
    colTravelComm: 'TRAVEL & COMMUNICATION ALLOWANCE',
    colMeal: 'MEAL ALLOWANCE',
    colUmkLast: 'UMK LAST YEAR',
    colUmkNow: 'UMK NOW',
    colPctUp: 'PROSENTASE UP',
    colLastMin: 'LAST MIN',
    colLastMedium: 'LAST MEDIUM',
    colLastMax: 'LAST MAX',
  };

  const [salaryRows, setSalaryRows] = useState([]);
  const [activeTableName, setActiveTableName] = useState('salary_structure');
  const [employees, setEmployees] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [userCompany, setUserCompany] = useState('');

  const [yearFilter, setYearFilter] = useState('');
  const [clickedGrade, setClickedGrade] = useState('');
  const [selectedSalaryRow, setSelectedSalaryRow] = useState(null);
  const [orgRows, setOrgRows] = useState([]);
  const [activeOrgTable, setActiveOrgTable] = useState('organisation_structure');
  const [savingOrgKey, setSavingOrgKey] = useState('');
  const [orgFeedback, setOrgFeedback] = useState({ type: '', message: '' });

  // State Modal Update New UMK Next Year
  const [isUmkModalOpen, setIsUmkModalOpen] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [inputYear, setInputYear] = useState(String(new Date().getFullYear() + 1));
  const [newUmkRaw, setNewUmkRaw] = useState('');
  const [isSubmittingUmk, setIsSubmittingUmk] = useState(false);
  const [umkFeedback, setUmkFeedback] = useState({ type: '', message: '' });

  // Resolve logged-in user's Company
  useEffect(() => {
    const resolveUserCompany = async () => {
      const fromContext =
        getPropCaseInsensitive(context, ['company', 'userCompany', 'companyName'], '') ||
        getPropCaseInsensitive(context.user, ['company', 'company_name', 'Company'], '') ||
        getPropCaseInsensitive(context.currentUser, ['company', 'company_name', 'Company'], '');

      if (fromContext) {
        setUserCompany(fromContext);
        return;
      }

      try {
        const { data } = await supabase.auth.getUser();
        const meta = data?.user?.user_metadata || {};
        const appMeta = data?.user?.app_metadata || {};
        const authComp = getPropCaseInsensitive({ ...appMeta, ...meta }, ['company', 'company_name', 'Company'], '');
        if (authComp) {
          setUserCompany(authComp);
          return;
        }
      } catch {
        // ignore auth lookup error
      }

      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k) continue;
          const v = localStorage.getItem(k);
          if (v && (v.trim().startsWith('{') || v.trim().startsWith('['))) {
            const parsed = JSON.parse(v);
            const foundComp = getPropCaseInsensitive(parsed, ['company', 'company_name', 'Company'], '');
            if (foundComp) {
              setUserCompany(foundComp);
              return;
            }
          }
        }
      } catch {
        // ignore localStorage error
      }
    };

    resolveUserCompany();
  }, [context]);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      for (const tbl of TABLE_SALARY_STRUCTURE) {
        const { data, error } = await supabase.from(tbl).select('*').limit(3000);
        if (!error && Array.isArray(data) && data.length > 0) {
          setActiveTableName(tbl);
          const normalized = data.map((row, idx) => {
            const salaryId = getPropCaseInsensitive(row, ['Salary_ID', 'salary_id', 'salaryid', 'id'], `SL-${idx + 1}`);
            const company = getPropCaseInsensitive(row, ['Company', 'company', 'Company Name', 'company_uid'], '-');
            const yearRaw = getPropCaseInsensitive(row, ['Year', 'year', 'tahun'], '');
            const yearNum = parseInt(String(yearRaw).replace(/[^0-9]/g, ''), 10) || new Date().getFullYear();
            const jobLevel = getPropCaseInsensitive(row, ['JOB LEVEL', 'job_level', 'joblevel', 'level'], '-');
            const jobGrade = getPropCaseInsensitive(row, ['JOB GRADE', 'job_grade', 'jobgrade', 'grade'], 'Unassigned');

            const minVal = getPropCaseInsensitive(row, ['MIN', 'min', 'salary_min'], '');
            const mediumVal = getPropCaseInsensitive(row, ['MEDIUM', 'medium', 'mid', 'salary_medium'], '');
            const maxVal = getPropCaseInsensitive(row, ['MAX', 'max', 'salary_max'], '');

            const travelComm = getPropCaseInsensitive(
              row,
              [
                'TRAVEL & COMMUNICATION ALLOWANCE',
                'travel_and_communication_allowance',
                'travel_communication_allowance',
                'travel_allowance'
              ],
              ''
            );
            const mealAllowance = getPropCaseInsensitive(
              row,
              ['MEAL ALLOWANCE', 'meal_allowance', 'mealallowance', 'tunjangan_makan'],
              ''
            );

            const umkLastYear = getPropCaseInsensitive(
              row,
              ['UMK LAST YEAR', 'umk_last_year', 'umklastyear', 'last_umk'],
              ''
            );
            const umkNow = getPropCaseInsensitive(
              row,
              ['UMK NOW', 'umk_now', 'umknow', 'current_umk'],
              ''
            );

            const prosentaseUp = getPropCaseInsensitive(
              row,
              ['PROSENTASE UP', 'prosentase_up', 'prosentaseup', 'percentage_up', 'increase_pct'],
              ''
            );

            const lastMin = getPropCaseInsensitive(row, ['LAST MIN', 'last_min', 'lastmin'], '');
            const lastMedium = getPropCaseInsensitive(row, ['LAST MEDIUM', 'last_medium', 'lastmedium'], '');
            const lastMax = getPropCaseInsensitive(row, ['LAST MAX', 'last_max', 'lastmax'], '');

            return {
              _key: `${salaryId}-${yearNum}-${idx}`,
              salaryId,
              company,
              year: yearNum,
              jobLevel,
              jobGrade,
              min: minVal,
              medium: mediumVal,
              max: maxVal,
              travelComm,
              mealAllowance,
              umkLastYear,
              umkNow,
              prosentaseUp,
              lastMin,
              lastMedium,
              lastMax,
              raw: row,
            };
          });

          setSalaryRows(normalized);

          setUserCompany((prev) => {
            if (prev) return prev;
            const firstComp = normalized.find((r) => r.company && r.company !== '-')?.company;
            return firstComp || '';
          });
          break;
        }
      }

      for (const empTbl of TABLE_EMPLOYEES) {
        const { data: empData, error: empErr } = await supabase.from(empTbl).select('*').limit(3000);
        if (!empErr && Array.isArray(empData) && empData.length > 0) {
          const mappedEmp = empData.map((emp, idx) => ({
            _id: getPropCaseInsensitive(emp, ['Employee ID', 'employee_id', 'employeeid', 'id'], `EMP-${idx + 1}`),
            name: getPropCaseInsensitive(emp, ['Name', 'name', 'Full Name', 'full_name', 'nama'], 'Employee'),
            jobTitle: getPropCaseInsensitive(emp, ['Job Title', 'job_title', 'jobtitle', 'position'], '-'),
            department: getPropCaseInsensitive(emp, ['Department', 'department', 'dept'], '-'),
            grade: getPropCaseInsensitive(emp, ['Job Grade', 'job_grade', 'jobgrade', 'grade'], 'Unassigned'),
            company: getPropCaseInsensitive(emp, ['Company', 'Company Name', 'companyuid', 'company_uid'], ''),
            status: getPropCaseInsensitive(emp, ['Status', 'status', 'STATUS'], 'Active'),
          }));
          setEmployees(mappedEmp);
          break;
        }
      }

      for (const orgTbl of TABLE_ORG_STRUCTURE) {
        const { data: orgData, error: orgErr } = await supabase.from(orgTbl).select('*').limit(5000);
        if (!orgErr && Array.isArray(orgData) && orgData.length > 0) {
          setActiveOrgTable(orgTbl);
          const mappedOrg = orgData.map((item, idx) => {
            const jobTitle = getPropCaseInsensitive(item, ['job_title', 'JOB TITLE', 'Job Title', 'position', 'role'], '-');
            const jobGrade = getPropCaseInsensitive(item, ['job_grade', 'JOB GRADE', 'Job Grade', 'grade'], '');
            const company = getPropCaseInsensitive(item, ['company', 'Company', 'Company Name', 'company_uid'], '');
            const department = getPropCaseInsensitive(item, ['department', 'Department', 'dept'], '-');
            const gradeKey = findActualKey(item, ['job_grade', 'JOB GRADE', 'Job Grade', 'grade']) || 'job_grade';
            const idKey = findActualKey(item, ['id', 'org_id', 'organisation_id', 'organization_id', 'job_id']) || null;
            const rowId = idKey ? item[idKey] : null;
            return {
              _orgKey: `${rowId ?? 'row'}-${idx}`,
              _rowId: rowId,
              _idKey: idKey,
              _gradeKey: gradeKey,
              jobTitle,
              jobGrade,
              company,
              department,
              raw: item,
            };
          });
          setOrgRows(mappedOrg);
          break;
        }
      }
    } catch (err) {
      console.warn('Failed to load salary structure data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Max row from salary_structure where Company matches userCompany
  const maxCompanySalaryRow = useMemo(() => {
    if (!userCompany) return null;
    const compLower = userCompany.trim().toLowerCase();
    const matching = salaryRows.filter((r) => (r.company || '').trim().toLowerCase() === compLower);
    if (matching.length === 0) return null;

    return matching.reduce((best, curr) => {
      if (!best) return curr;
      if (curr.year > best.year) return curr;
      if (curr.year === best.year) {
        const currIdNum = parseNumeric(curr.salaryId);
        const bestIdNum = parseNumeric(best.salaryId);
        if (currIdNum > bestIdNum) return curr;
      }
      return best;
    }, null);
  }, [salaryRows, userCompany]);

  // Locked Year value for next year based on max row year + 1
  const lockedYearValue = useMemo(() => {
    if (maxCompanySalaryRow?.year) {
      return String(maxCompanySalaryRow.year + 1);
    }
    return String(new Date().getFullYear() + 1);
  }, [maxCompanySalaryRow]);

  // Locked UMK LAST YEAR displayed in form (taken from max row for user's company)
  const lockedUmkLastYear = useMemo(() => {
    if (!maxCompanySalaryRow) return 0;
    const nowVal = parseNumeric(maxCompanySalaryRow.umkNow);
    if (nowVal > 0) return nowVal;
    return parseNumeric(maxCompanySalaryRow.umkLastYear);
  }, [maxCompanySalaryRow]);

  const lockedUmkDisplayText = useMemo(() => {
    return lockedUmkLastYear > 0 ? formatRupiah(lockedUmkLastYear) : '-';
  }, [lockedUmkLastYear]);

  const parsedNewUmk = useMemo(() => parseNumeric(newUmkRaw), [newUmkRaw]);

  // Percentage difference between UMK LAST YEAR displayed on screen and NEW UMK
  const computedDiffPct = useMemo(() => {
    const baseUmk = parseNumeric(lockedUmkDisplayText);
    const targetUmk = parsedNewUmk;
    if (baseUmk <= 0 || targetUmk <= 0) return 0;
    return Number((((targetUmk - baseUmk) / baseUmk) * 100).toFixed(2));
  }, [lockedUmkDisplayText, parsedNewUmk]);

  // Source rows where Year = lockedYear - 1 and Company = userCompany
  const previousYearRows = useMemo(() => {
    const yr = parseInt(String(inputYear || lockedYearValue).replace(/[^0-9]/g, ''), 10);
    if (!yr || !userCompany) return [];
    const targetPrevYear = yr - 1;
    const compLower = userCompany.trim().toLowerCase();
    return salaryRows.filter(
      (r) => r.year === targetPrevYear && (r.company || '').trim().toLowerCase() === compLower
    );
  }, [salaryRows, inputYear, lockedYearValue, userCompany]);

  const handleOpenUmkModal = () => {
    setInputYear(lockedYearValue);
    setNewUmkRaw('');
    setShowDiscardConfirm(false);
    setUmkFeedback({ type: '', message: '' });
    setIsUmkModalOpen(true);
  };

  const handleRequestCloseModal = () => {
    if (isSubmittingUmk) return;
    setShowDiscardConfirm(true);
  };

  const handleConfirmDiscard = () => {
    setShowDiscardConfirm(false);
    setIsUmkModalOpen(false);
    setUmkFeedback({ type: '', message: '' });
  };

  const handleNewUmkChange = (e) => {
    const rawDigits = e.target.value.replace(/[^0-9]/g, '');
    if (!rawDigits) {
      setNewUmkRaw('');
      return;
    }
    setNewUmkRaw('Rp' + Number(rawDigits).toLocaleString('id-ID'));
  };

  const handleSubmitNewUmk = async (e) => {
    e.preventDefault();
    setUmkFeedback({ type: '', message: '' });

    const targetYear = parseInt(String(inputYear || lockedYearValue).replace(/[^0-9]/g, ''), 10);
    if (!targetYear || targetYear < 1900 || targetYear > 2100) {
      setUmkFeedback({ type: 'error', message: 'Please enter a valid Year.' });
      return;
    }
    if (!userCompany) {
      setUmkFeedback({ type: 'error', message: 'Logged-in user Company was not found.' });
      return;
    }
    if (parsedNewUmk <= 0) {
      setUmkFeedback({ type: 'error', message: 'NEW UMK must be greater than 0.' });
      return;
    }
    if (previousYearRows.length === 0) {
      setUmkFeedback({
        type: 'error',
        message: `No salary_structure records found for Year = ${targetYear - 1} and Company = "${userCompany}".`,
      });
      return;
    }

    setIsSubmittingUmk(true);
    try {
      const existingIds = new Set(salaryRows.map((r) => String(r.salaryId || '').trim()));
      let runningSeq = salaryRows.length + 1;

      const rowsToInsert = previousYearRows.map((prevRow, idx) => {
        let generatedId = `SL-${targetYear}-${String(runningSeq + idx).padStart(3, '0')}`;
        while (existingIds.has(generatedId)) {
          runningSeq += 1;
          generatedId = `SL-${targetYear}-${String(runningSeq + idx).padStart(3, '0')}`;
        }
        existingIds.add(generatedId);

        const prevMin = prevRow.min;
        const prevMedium = prevRow.medium;
        const prevMax = prevRow.max;
        const prevTravel = prevRow.travelComm;
        const prevMeal = prevRow.mealAllowance;
        const prevUmkNow = parseNumeric(prevRow.umkNow) || lockedUmkLastYear;

        // MIN, MEDIUM, MAX increase by computedDiffPct, with new UMK NOW as minimum floor
        const newMin = applyIncreasePctWithFloor(prevMin, computedDiffPct, parsedNewUmk);
        const newMedium = applyIncreasePctWithFloor(prevMedium, computedDiffPct, parsedNewUmk);
        const newMax = applyIncreasePctWithFloor(prevMax, computedDiffPct, parsedNewUmk);

        // TRAVEL & COMMUNICATION ALLOWANCE and MEAL ALLOWANCE stay unchanged from previous year
        const newTravel = prevTravel;
        const newMeal = prevMeal;

        const rawSample = prevRow.raw || {};
        const kSalaryId = findActualKey(rawSample, ['Salary_ID', 'salary_id', 'salaryid']) || 'Salary_ID';
        const kCompany = findActualKey(rawSample, ['Company', 'company']) || 'Company';
        const kYear = findActualKey(rawSample, ['Year', 'year']) || 'Year';
        const kJobLevel = findActualKey(rawSample, ['JOB LEVEL', 'job_level', 'joblevel']) || 'JOB LEVEL';
        const kJobGrade = findActualKey(rawSample, ['JOB GRADE', 'job_grade', 'jobgrade']) || 'JOB GRADE';
        const kMin = findActualKey(rawSample, ['MIN', 'min']) || 'MIN';
        const kMedium = findActualKey(rawSample, ['MEDIUM', 'medium']) || 'MEDIUM';
        const kMax = findActualKey(rawSample, ['MAX', 'max']) || 'MAX';
        const kTravel =
          findActualKey(rawSample, [
            'TRAVEL & COMMUNICATION ALLOWANCE',
            'travel_and_communication_allowance',
            'travel_communication_allowance',
          ]) || 'TRAVEL & COMMUNICATION ALLOWANCE';
        const kMeal = findActualKey(rawSample, ['MEAL ALLOWANCE', 'meal_allowance', 'mealallowance']) || 'MEAL ALLOWANCE';
        const kUmkLast =
          findActualKey(rawSample, ['UMK LAST YEAR', 'umk_last_year', 'umklastyear']) || 'UMK LAST YEAR';
        const kUmkNow = findActualKey(rawSample, ['UMK NOW', 'umk_now', 'umknow']) || 'UMK NOW';
        const kPctUp =
          findActualKey(rawSample, ['PROSENTASE UP', 'prosentase_up', 'prosentaseup', 'percentage_up']) ||
          'PROSENTASE UP';
        const kLastMin = findActualKey(rawSample, ['LAST MIN', 'last_min', 'lastmin']) || 'LAST MIN';
        const kLastMedium =
          findActualKey(rawSample, ['LAST MEDIUM', 'last_medium', 'lastmedium']) || 'LAST MEDIUM';
        const kLastMax = findActualKey(rawSample, ['LAST MAX', 'last_max', 'lastmax']) || 'LAST MAX';

        return {
          [kSalaryId]: generatedId,
          [kCompany]: userCompany,
          [kYear]: targetYear,
          [kJobLevel]: prevRow.jobLevel,
          [kJobGrade]: prevRow.jobGrade,
          [kMin]: newMin,
          [kMedium]: newMedium,
          [kMax]: newMax,
          [kTravel]: newTravel,
          [kMeal]: newMeal,
          [kUmkLast]: prevUmkNow,
          [kUmkNow]: parsedNewUmk,
          [kPctUp]: computedDiffPct,
          [kLastMin]: parseNumeric(prevMin),
          [kLastMedium]: parseNumeric(prevMedium),
          [kLastMax]: parseNumeric(prevMax),
        };
      });

      const { error: insertErr } = await supabase.from(activeTableName).insert(rowsToInsert);
      if (insertErr) {
        throw insertErr;
      }

      setUmkFeedback({
        type: 'success',
        message: `Successfully added ${rowsToInsert.length} salary structure rows for year ${targetYear} (${userCompany}).`,
      });
      await fetchData();
      setTimeout(() => {
        setShowDiscardConfirm(false);
        setIsUmkModalOpen(false);
        setUmkFeedback({ type: '', message: '' });
      }, 900);
    } catch (err) {
      setUmkFeedback({
        type: 'error',
        message: err?.message || 'Failed to save new UMK records to database.',
      });
    } finally {
      setIsSubmittingUmk(false);
    }
  };

  const yearOptions = useMemo(() => {
    const compLower = (userCompany || '').trim().toLowerCase();
    const companyScopedRows = compLower
      ? salaryRows.filter((r) => (r.company || '').trim().toLowerCase() === compLower)
      : salaryRows;
    return [...new Set(companyScopedRows.map((r) => r.year).filter(Boolean))].sort((a, b) => b - a);
  }, [salaryRows, userCompany]);

  const filteredSalaries = useMemo(() => {
    const compLower = (userCompany || '').trim().toLowerCase();
    return salaryRows.filter((row) => {
      if (compLower && (row.company || '').trim().toLowerCase() !== compLower) return false;
      if (yearFilter && String(row.year) !== String(yearFilter)) return false;
      return true;
    });
  }, [salaryRows, yearFilter, userCompany]);

  const gradeHeadcountData = useMemo(() => {
    const counts = {};
    const compLower = (userCompany || '').trim().toLowerCase();

    employees.forEach((emp) => {
      if (compLower && (emp.company || '').trim().toLowerCase() !== compLower) return;
      const s = (emp.status || '').toLowerCase();
      if (s.includes('inactive') || s.includes('resign') || s.includes('off')) return;

      const g = emp.grade || 'Unassigned';
      counts[g] = (counts[g] || 0) + 1;
    });

    const entries = Object.entries(counts)
      .filter(([, count]) => count > 0)
      .map(([grade, count]) => ({ grade, count }));

    entries.sort((a, b) => a.grade.localeCompare(b.grade, undefined, { numeric: true, sensitivity: 'base' }));
    return entries;
  }, [employees]);

  const maxHeadcount = useMemo(() => {
    return Math.max(1, ...gradeHeadcountData.map((d) => d.count));
  }, [gradeHeadcountData]);

  const clickedGradeEmployees = useMemo(() => {
    if (!clickedGrade) return [];
    const targetGrade = clickedGrade.toLowerCase();
    const compLower = (userCompany || '').trim().toLowerCase();
    return employees
      .filter((emp) => {
        if (compLower && (emp.company || '').trim().toLowerCase() !== compLower) return false;
        const s = (emp.status || '').toLowerCase();
        if (s.includes('inactive') || s.includes('resign') || s.includes('off')) return false;
        return (emp.grade || 'Unassigned').toLowerCase() === targetGrade;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [clickedGrade, employees, userCompany]);

  const handleGradeBarClick = (gradeName) => {
    setClickedGrade((prev) => (prev.toLowerCase() === gradeName.toLowerCase() ? '' : gradeName));
  };

  const umkTrendData = useMemo(() => {
    const compLower = (userCompany || '').trim().toLowerCase();
    const baseRows = salaryRows.filter((r) => {
      if (compLower && (r.company || '').trim().toLowerCase() !== compLower) return false;
      if (yearFilter && String(r.year) !== String(yearFilter)) return false;
      return true;
    });

    const groupedByYear = {};
    baseRows.forEach((r) => {
      const y = r.year;
      const lastUmk = parseNumeric(r.umkLastYear);
      const nowUmk = parseNumeric(r.umkNow);
      if (lastUmk <= 0 && nowUmk <= 0) return;

      if (!groupedByYear[y]) {
        groupedByYear[y] = {
          year: y,
          umkLastSum: 0,
          umkLastCount: 0,
          umkNowSum: 0,
          umkNowCount: 0,
        };
      }

      if (lastUmk > 0) {
        groupedByYear[y].umkLastSum += lastUmk;
        groupedByYear[y].umkLastCount += 1;
      }
      if (nowUmk > 0) {
        groupedByYear[y].umkNowSum += nowUmk;
        groupedByYear[y].umkNowCount += 1;
      }
    });

    const mapped = Object.values(groupedByYear)
      .sort((a, b) => a.year - b.year)
      .map((item) => {
        const avgLast = item.umkLastCount > 0 ? Math.round(item.umkLastSum / item.umkLastCount) : 0;
        const avgNow = item.umkNowCount > 0 ? Math.round(item.umkNowSum / item.umkNowCount) : 0;
        const diff = avgNow - avgLast;
        const growthPct = avgLast > 0 ? Number(((diff / avgLast) * 100).toFixed(2)) : 0;
        const increaseMagnitude = Math.max(0, diff > 0 ? diff : Math.abs(growthPct));
        return {
          year: item.year,
          umkLast: avgLast,
          umkNow: avgNow,
          diff,
          growthPct,
          increaseMagnitude,
        };
      });

    const totalMagnitude = mapped.reduce((acc, d) => acc + d.increaseMagnitude, 0);
    let runningMagnitude = 0;

    return mapped.map((item) => {
      runningMagnitude += item.increaseMagnitude;
      const cumulativePct = totalMagnitude > 0 ? Math.round((runningMagnitude / totalMagnitude) * 100) : 0;
      return {
        ...item,
        cumulativePct,
      };
    });
  }, [salaryRows, yearFilter]);

  const maxUmkMagnitude = useMemo(() => {
    return Math.max(1, ...umkTrendData.map((d) => d.increaseMagnitude));
  }, [umkTrendData]);

  const availableJobGrades = useMemo(() => {
    const compLower = (userCompany || '').trim().toLowerCase();
    const fromOrg = orgRows
      .filter((r) => (!compLower || !r.company || r.company.trim().toLowerCase() === compLower) && r.jobGrade)
      .map((r) => r.jobGrade.trim());
    const fromSalary = salaryRows
      .filter((r) => (!compLower || (r.company || '').trim().toLowerCase() === compLower) && r.jobGrade)
      .map((r) => r.jobGrade.trim());
    return [...new Set([...fromOrg, ...fromSalary])].sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [orgRows, salaryRows, userCompany]);

  const matchingJobTitlesForSelectedRow = useMemo(() => {
    if (!selectedSalaryRow) return [];
    const targetGrade = (selectedSalaryRow.jobGrade || '').trim().toLowerCase();
    const compLower = (userCompany || '').trim().toLowerCase();
    return orgRows.filter((item) => {
      if (compLower && item.company && item.company.trim().toLowerCase() !== compLower) return false;
      return (item.jobGrade || '').trim().toLowerCase() === targetGrade;
    });
  }, [orgRows, selectedSalaryRow, userCompany]);

  const handleUpdateOrgJobGrade = async (orgItem, nextGrade) => {
    if (!orgItem || !nextGrade) return;
    const currentGrade = (orgItem.jobGrade || '').trim();
    if (currentGrade === nextGrade.trim()) return;

    setSavingOrgKey(orgItem._orgKey);
    setOrgFeedback({ type: '', message: '' });

    try {
      const gradeCol = orgItem._gradeKey || 'job_grade';
      let query = supabase.from(activeOrgTable).update({ [gradeCol]: nextGrade.trim() });

      if (orgItem._idKey && orgItem._rowId !== null && orgItem._rowId !== undefined && String(orgItem._rowId).trim() !== '') {
        query = query.eq(orgItem._idKey, orgItem._rowId);
      } else {
        const titleCol = findActualKey(orgItem.raw, ['job_title', 'JOB TITLE', 'Job Title']) || 'job_title';
        query = query.eq(titleCol, orgItem.jobTitle);
      }

      const { error: updateErr } = await query;
      if (updateErr) throw updateErr;

      setOrgRows((prev) =>
        prev.map((item) =>
          item._orgKey === orgItem._orgKey
            ? {
                ...item,
                jobGrade: nextGrade.trim(),
                raw: { ...item.raw, [gradeCol]: nextGrade.trim() },
              }
            : item
        )
      );

      setOrgFeedback({
        type: 'success',
        message: `Updated job_grade for "${orgItem.jobTitle}" to "${nextGrade.trim()}".`,
      });
    } catch (err) {
      setOrgFeedback({
        type: 'error',
        message: err?.message || 'Failed to update job_grade in organisation_structure.',
      });
    } finally {
      setSavingOrgKey('');
    }
  };

  const umkParetoSvg = useMemo(() => {
    const count = umkTrendData.length;
    if (count === 0) return null;

    const width = Math.max(360, count * 84);
    const height = 175;
    const padLeft = 24;
    const padRight = 24;
    const padTop = 32;
    const padBottom = 24;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;
    const slotW = plotW / count;
    const barW = Math.min(28, Math.max(14, slotW * 0.42));

    const maxUmkNowVal = Math.max(1, ...umkTrendData.map((d) => d.umkNow || 0));
    const points = umkTrendData.map((d, idx) => {
      const cx = padLeft + idx * slotW + slotW / 2;
      const umkVal = d.umkNow || 0;
      const barH = Math.max(4, (umkVal / maxUmkNowVal) * plotH);
      const barY = padTop + plotH - barH;
      const lineY = padTop + plotH - (d.cumulativePct / 100) * plotH;
      return {
        ...d,
        cx,
        barX: cx - barW / 2,
        barY,
        barH,
        lineY,
      };
    });

    const polylineStr = points.map((p) => `${p.cx},${p.lineY}`).join(' ');
    const cutoff80Y = padTop + plotH - 0.8 * plotH;

    const yTicks = [0, 0.5, 1].map((ratio) => ({
      ratio,
      y: padTop + plotH - ratio * plotH,
      rightVal: '',
    }));

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotW,
      plotH,
      barW,
      cutoff80Y,
      yTicks,
      points,
      polylineStr,
    };
  }, [umkTrendData, maxUmkMagnitude]);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-3.5 sm:p-5 relative space-y-4">
      {isLoading && (
        <div className="absolute inset-0 bg-white/75 z-20 flex flex-col items-center justify-center rounded-2xl backdrop-blur-xs">
          <svg className="animate-spin h-7 w-7 text-blue-600 mb-1.5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span className="text-xs font-semibold text-blue-600">{t.loadingRec}</span>
        </div>
      )}

      {/* Header + Year Filter + Update New UMK Next Year Button */}
      <div className="flex flex-wrap justify-between items-center gap-3 pb-3 border-b border-gray-100">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-gray-900 leading-tight">{t.title}</h3>
          <p className="text-xs text-gray-500 mt-0.5">{t.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleOpenUmkModal}
            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold transition flex items-center gap-1.5 shadow-2xs cursor-pointer active:scale-95"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
            </svg>
            <span>{t.updateNewUmk}</span>
          </button>

          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="px-3 py-1.5 bg-white border border-gray-300 rounded-xl text-xs font-semibold text-gray-700 focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
          >
            <option value="">{t.allYears}</option>
            {yearOptions.map((y) => (
              <option key={y} value={String(y)}>{y}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={fetchData}
            disabled={isLoading}
            className="px-3 py-1.5 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 shadow-2xs cursor-pointer active:scale-95 disabled:opacity-50"
          >
            <svg className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-blue-600' : 'text-gray-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>{isLoading ? t.loading : t.refresh}</span>
          </button>
        </div>
      </div>

      {/* Modal Form Update New UMK Next Year */}
      {isUmkModalOpen && (
        <div
          onClick={handleRequestCloseModal}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-gray-200 shadow-xl w-full max-w-lg overflow-hidden relative"
          >
            <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 border-b border-gray-200">
              <div>
                <h4 className="text-sm sm:text-base font-bold text-gray-900">{t.updateNewUmk}</h4>
                <p className="text-[11px] text-gray-500">
                  Company: <strong className="text-gray-800">{userCompany || '-'}</strong> • Source data: Year - 1 ({previousYearRows.length} rows)
                </p>
              </div>
              <button
                type="button"
                onClick={handleRequestCloseModal}
                className="text-gray-400 hover:text-gray-700 text-sm font-bold px-2 py-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitNewUmk} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Year (Locked)</label>
                <input
                  type="number"
                  value={inputYear || lockedYearValue}
                  readOnly
                  disabled
                  className="w-full px-3 py-2 border border-gray-200 bg-gray-100 rounded-xl font-bold text-gray-700 cursor-not-allowed"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-gray-700">UMK LAST YEAR (Locked)</label>
                  <span className="text-[11px] text-gray-500">
                    {maxCompanySalaryRow
                      ? `Max row Company "${userCompany}" (Year ${maxCompanySalaryRow.year})`
                      : 'No reference record found'}
                  </span>
                </div>
                <input
                  type="text"
                  value={lockedUmkDisplayText}
                  readOnly
                  disabled
                  className="w-full px-3 py-2 border border-gray-200 bg-gray-100 rounded-xl font-bold text-gray-700 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">NEW UMK (Rupiah)</label>
                <input
                  type="text"
                  value={newUmkRaw}
                  onChange={handleNewUmkChange}
                  placeholder="Rp0"
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl font-semibold text-gray-900 focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">PROSENTASE UP (Difference: New UMK vs UMK Last Year)</label>
                <input
                  type="text"
                  value={`${computedDiffPct}%`}
                  readOnly
                  disabled
                  className="w-full px-3 py-2 border border-emerald-200 bg-emerald-50/70 rounded-xl font-bold text-emerald-700 cursor-not-allowed"
                />
              </div>

              {umkFeedback.message && (
                <div
                  className={`p-3 rounded-xl border text-xs font-semibold ${
                    umkFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-rose-50 border-rose-200 text-rose-700'
                  }`}
                >
                  {umkFeedback.message}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={handleRequestCloseModal}
                  disabled={isSubmittingUmk}
                  className="px-4 py-2 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingUmk}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-semibold cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingUmk ? 'Saving...' : 'Submit'}
                </button>
              </div>
            </form>

            {/* Discard Form Confirmation Dialog */}
            {showDiscardConfirm && (
              <div className="fixed inset-0 z-60 bg-slate-900/60 flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-sm p-5 space-y-4">
                  <div>
                    <h5 className="text-sm font-bold text-gray-900">Discard Form?</h5>
                    <p className="text-xs text-gray-500 mt-1">
                      Are you sure you want to discard your changes and close this form?
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 text-xs">
                    <button
                      type="button"
                      onClick={() => setShowDiscardConfirm(false)}
                      className="px-3.5 py-1.5 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl font-semibold cursor-pointer"
                    >
                      Keep Editing
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmDiscard}
                      className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-semibold cursor-pointer"
                    >
                      Discard Form
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2 Side-by-Side Compact Charts: Left = Employees per Grade (0 hidden), Right = UMK Increase Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        <div className="border border-gray-200 rounded-xl p-3.5 bg-slate-50/40 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-gray-900">{t.headcountChartTitle}</h4>
              <p className="text-[11px] text-gray-500">{t.headcountChartSub}</p>
            </div>
            {clickedGrade && (
              <button
                type="button"
                onClick={() => setClickedGrade('')}
                className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer shrink-0"
              >
                Reset ({clickedGrade})
              </button>
            )}
          </div>

          {gradeHeadcountData.length === 0 ? (
            <div className="py-8 text-center text-xs text-gray-400 italic">{t.noData}</div>
          ) : (
            <div className="overflow-x-auto pb-1">
              <div className="min-w-[320px] h-40 flex items-end justify-around gap-2 pt-5 px-2 border-b border-gray-200">
                {gradeHeadcountData.map((item) => {
                  const heightPct = Math.max(10, Math.round((item.count / maxHeadcount) * 100));
                  const isSelected = clickedGrade && clickedGrade.toLowerCase() === item.grade.toLowerCase();
                  return (
                    <button
                      key={item.grade}
                      type="button"
                      onClick={() => handleGradeBarClick(item.grade)}
                      className="flex-1 max-w-[46px] h-full flex flex-col items-center justify-end group cursor-pointer focus:outline-none"
                      title={`${item.grade}: ${item.count} ${t.empUnit}`}
                    >
                      <span className="text-[10px] font-bold text-gray-800 mb-1">{item.count}</span>
                      <div className="w-full flex-1 flex items-end justify-center">
                        <div
                          style={{ height: `${heightPct}%` }}
                          className={`w-5 sm:w-6 rounded-t-md transition-all duration-200 ${
                            isSelected
                              ? 'bg-indigo-600 ring-2 ring-indigo-300'
                              : 'bg-blue-500 group-hover:bg-blue-600'
                          }`}
                        />
                      </div>
                      <span
                        className={`mt-1.5 text-[10px] font-bold truncate max-w-full ${
                          isSelected ? 'text-indigo-700 underline' : 'text-gray-700'
                        }`}
                      >
                        {item.grade}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="border border-gray-200 rounded-xl p-3.5 bg-white flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-gray-900">{t.umkChartTitle}</h4>
              <p className="text-[11px] text-gray-500">{t.umkChartSub}</p>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-700 shrink-0">
              <span className="w-2 h-2 rounded-2xs bg-rose-700 inline-block" />
              UMK Now & Increase %
            </span>
          </div>

          {!umkParetoSvg || umkParetoSvg.points.length === 0 ? (
            <div className="py-8 text-center text-xs text-gray-400 italic">{t.noData}</div>
          ) : (
            <div className="space-y-1.5">
              <div className="overflow-x-auto">
                <svg
                  viewBox={`0 0 ${umkParetoSvg.width} ${umkParetoSvg.height}`}
                  className="w-full min-w-[320px] h-40 select-none"
                  role="img"
                  aria-label={t.umkChartTitle}
                >
                  {umkParetoSvg.yTicks.map((tick) => (
                    <g key={tick.ratio}>
                      <line
                        x1={umkParetoSvg.padLeft}
                        y1={tick.y}
                        x2={umkParetoSvg.width - umkParetoSvg.padRight}
                        y2={tick.y}
                        stroke="#e5e7eb"
                        strokeDasharray={tick.ratio === 0 ? undefined : '3 3'}
                        strokeWidth="1"
                      />
                      <text
                        x={umkParetoSvg.width - umkParetoSvg.padRight + 5}
                        y={tick.y + 3}
                        textAnchor="start"
                        className="fill-gray-600 text-[9px] font-semibold"
                      >
                        {tick.rightVal}
                      </text>
                    </g>
                  ))}



                  {umkParetoSvg.points.map((pt) => {
                    const pctLabel = pt.growthPct > 0 ? `+${pt.growthPct}%` : `${pt.growthPct}%`;
                    return (
                      <g key={pt.year}>
                        <rect
                          x={pt.barX}
                          y={pt.barY}
                          width={umkParetoSvg.barW}
                          height={pt.barH}
                          rx="2"
                          fill="#3b82f6"
                        />
                        <text
                          x={pt.cx}
                          y={pt.barY - 14}
                          textAnchor="middle"
                          className="fill-emerald-700 text-[8.5px] font-bold"
                        >
                          {pctLabel}
                        </text>
                        <text
                          x={pt.cx}
                          y={pt.barY - 4}
                          textAnchor="middle"
                          className="fill-gray-800 text-[8.5px] font-bold"
                        >
                          {formatRupiah(pt.umkNow)}
                        </text>
                        <text
                          x={pt.cx}
                          y={umkParetoSvg.padTop + umkParetoSvg.plotH + 13}
                          textAnchor="middle"
                          className="fill-gray-700 text-[9.5px] font-bold"
                        >
                          {pt.year}
                        </text>
                      </g>
                    );
                  })}

                  {umkParetoSvg.points.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#b91c1c"
                      strokeWidth="1.8"
                      points={umkParetoSvg.polylineStr}
                    />
                  )}
                  {umkParetoSvg.points.map((pt) => (
                    <g key={`${pt.year}-cum`}>
                      <rect
                        x={pt.cx - 3}
                        y={pt.lineY - 3}
                        width="6"
                        height="6"
                        fill="#b91c1c"
                      />
                      <title>{`${pt.year}: UMK Now ${formatRupiah(pt.umkNow)} (${pt.growthPct > 0 ? `+${pt.growthPct}%` : `${pt.growthPct}%`})`}</title>
                    </g>
                  ))}
                </svg>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {umkTrendData.slice(-2).map((item) => (
                  <div key={item.year} className="bg-indigo-50/60 border border-indigo-100 rounded-lg px-2 py-1 text-[10px] flex items-center gap-1.5">
                    <span className="font-bold text-gray-800">{item.year}:</span>
                    <span className="text-gray-700">
                      {formatRupiah(item.umkLast)} → <strong className="text-indigo-700">{formatRupiah(item.umkNow)}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Employee List When a Grade Bar is Clicked */}
      {clickedGrade && (
        <div className="border border-indigo-200 bg-white rounded-xl p-3.5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-bold text-gray-900">
                {t.selectedGradeEmpTitle} <span className="text-indigo-600">{clickedGrade}</span>
              </span>
              <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold border border-indigo-100">
                {clickedGradeEmployees.length} {t.empUnit}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setClickedGrade('')}
              className="text-xs font-semibold text-gray-500 hover:text-gray-800 cursor-pointer"
            >
              {t.closeGradeList}
            </button>
          </div>

          {clickedGradeEmployees.length === 0 ? (
            <p className="text-xs text-gray-400 italic py-1.5">{t.noEmpInGrade}</p>
          ) : (
            <ul className="divide-y divide-gray-100 text-xs max-h-48 overflow-y-auto">
              {clickedGradeEmployees.map((emp, idx) => (
                <li key={`${emp._id}-${idx}`} className="py-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-gray-400 w-5">{idx + 1}.</span>
                    <span className="font-bold text-gray-900">{emp.name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-gray-500">
                    {emp.jobTitle && emp.jobTitle !== '-' && <span>{emp.jobTitle}</span>}
                    {emp.department && emp.department !== '-' && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                        {emp.department}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Salary Structure Table from salary_structure Database */}
      <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-50 border-b border-gray-200">
          <h4 className="text-xs sm:text-sm font-bold text-gray-900">{t.listTitle}</h4>
          <span className="text-xs text-gray-600 font-medium">
            {t.totalRows} <strong className="text-gray-900">{filteredSalaries.length}</strong>
          </span>
        </div>

        {filteredSalaries.length === 0 ? (
          <div className="p-8 text-center text-xs sm:text-sm text-gray-400 italic">{t.noData}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/80 border-b border-gray-200 text-[11px] font-bold text-gray-700 uppercase tracking-wider">
                  <th className="py-2.5 px-3 whitespace-nowrap">{t.colSalaryId}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">{t.colCompany}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">{t.colYear}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">{t.colJobLevel}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">{t.colJobGrade}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap text-right">{t.colMin}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap text-right">{t.colMedium}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap text-right">{t.colMax}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap text-right">{t.colTravelComm}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap text-right">{t.colMeal}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap text-right">{t.colUmkLast}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap text-right">{t.colUmkNow}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap text-right">{t.colPctUp}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap text-right">{t.colLastMin}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap text-right">{t.colLastMedium}</th>
                  <th className="py-2.5 px-3 whitespace-nowrap text-right">{t.colLastMax}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {filteredSalaries.map((row) => {
                  const isRowSelected = selectedSalaryRow && selectedSalaryRow._key === row._key;
                  return (
                    <React.Fragment key={row._key}>
                      <tr
                        onClick={() => {
                          setSelectedSalaryRow((prev) => (prev && prev._key === row._key ? null : row));
                          setOrgFeedback({ type: '', message: '' });
                        }}
                        className={`transition-colors cursor-pointer ${
                          isRowSelected ? 'bg-indigo-50/80 ring-1 ring-inset ring-indigo-200' : 'hover:bg-blue-50/40'
                        }`}
                      >
                        <td className="py-2 px-3 font-mono text-[11px] font-semibold text-gray-800 whitespace-nowrap">{row.salaryId}</td>
                        <td className="py-2 px-3 text-gray-700 whitespace-nowrap">{row.company}</td>
                        <td className="py-2 px-3 font-semibold text-gray-800 whitespace-nowrap">{row.year}</td>
                        <td className="py-2 px-3 text-gray-700 whitespace-nowrap">{row.jobLevel}</td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold border border-blue-100 text-[11px]">
                            {row.jobGrade}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-medium text-gray-800 whitespace-nowrap">{formatRupiah(row.min)}</td>
                        <td className="py-2 px-3 text-right font-bold text-gray-900 whitespace-nowrap">{formatRupiah(row.medium)}</td>
                        <td className="py-2 px-3 text-right font-medium text-gray-800 whitespace-nowrap">{formatRupiah(row.max)}</td>
                        <td className="py-2 px-3 text-right text-gray-700 whitespace-nowrap">{formatRupiah(row.travelComm)}</td>
                        <td className="py-2 px-3 text-right text-gray-700 whitespace-nowrap">{formatRupiah(row.mealAllowance)}</td>
                        <td className="py-2 px-3 text-right text-gray-600 whitespace-nowrap">{formatRupiah(row.umkLastYear)}</td>
                        <td className="py-2 px-3 text-right font-semibold text-indigo-700 whitespace-nowrap">{formatRupiah(row.umkNow)}</td>
                        <td className="py-2 px-3 text-right font-bold text-emerald-600 whitespace-nowrap">{formatPercent(row.prosentaseUp)}</td>
                        <td className="py-2 px-3 text-right text-gray-600 whitespace-nowrap">{formatRupiah(row.lastMin)}</td>
                        <td className="py-2 px-3 text-right text-gray-600 whitespace-nowrap">{formatRupiah(row.lastMedium)}</td>
                        <td className="py-2.5 px-3 text-right text-gray-600 whitespace-nowrap">{formatRupiah(row.lastMax)}</td>
                      </tr>

                      {isRowSelected && (
                        <tr className="bg-slate-50/80">
                          <td colSpan={16} className="p-3.5 border-t border-b border-indigo-200">
                            <div className="border border-indigo-200 rounded-2xl bg-white p-4 space-y-4 shadow-2xs">
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-indigo-100">
                                <div>
                                  <h4 className="text-sm font-bold text-gray-900">
                                    Salary Structure Detail — <span className="font-mono text-indigo-700">{selectedSalaryRow.salaryId}</span>
                                  </h4>
                                  <p className="text-[11px] text-gray-500">
                                    Company: <strong className="text-gray-800">{selectedSalaryRow.company}</strong> • Year: <strong className="text-gray-800">{selectedSalaryRow.year}</strong> • JOB LEVEL: <strong className="text-gray-800">{selectedSalaryRow.jobLevel}</strong> • JOB GRADE: <strong className="text-indigo-700">{selectedSalaryRow.jobGrade}</strong>
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedSalaryRow(null);
                                    setOrgFeedback({ type: '', message: '' });
                                  }}
                                  className="px-3 py-1 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer"
                                >
                                  Close Detail
                                </button>
                              </div>

                              {/* Summary figures of selected salary structure */}
                              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 text-xs">
                                <div className="bg-slate-50/70 border border-gray-200 rounded-xl p-2.5">
                                  <div className="text-[10px] font-bold text-gray-500 uppercase">MIN</div>
                                  <div className="font-bold text-gray-900 mt-0.5">{formatRupiah(selectedSalaryRow.min)}</div>
                                </div>
                                <div className="bg-slate-50/70 border border-gray-200 rounded-xl p-2.5">
                                  <div className="text-[10px] font-bold text-gray-500 uppercase">MEDIUM</div>
                                  <div className="font-bold text-gray-900 mt-0.5">{formatRupiah(selectedSalaryRow.medium)}</div>
                                </div>
                                <div className="bg-slate-50/70 border border-gray-200 rounded-xl p-2.5">
                                  <div className="text-[10px] font-bold text-gray-500 uppercase">MAX</div>
                                  <div className="font-bold text-gray-900 mt-0.5">{formatRupiah(selectedSalaryRow.max)}</div>
                                </div>
                                <div className="bg-slate-50/70 border border-gray-200 rounded-xl p-2.5">
                                  <div className="text-[10px] font-bold text-gray-500 uppercase">TRAVEL & COMM</div>
                                  <div className="font-semibold text-gray-800 mt-0.5">{formatRupiah(selectedSalaryRow.travelComm)}</div>
                                </div>
                                <div className="bg-slate-50/70 border border-gray-200 rounded-xl p-2.5">
                                  <div className="text-[10px] font-bold text-gray-500 uppercase">MEAL ALLOWANCE</div>
                                  <div className="font-semibold text-gray-800 mt-0.5">{formatRupiah(selectedSalaryRow.mealAllowance)}</div>
                                </div>
                                <div className="bg-slate-50/70 border border-gray-200 rounded-xl p-2.5">
                                  <div className="text-[10px] font-bold text-gray-500 uppercase">UMK NOW</div>
                                  <div className="font-bold text-indigo-700 mt-0.5">{formatRupiah(selectedSalaryRow.umkNow)}</div>
                                </div>
                              </div>

                              {/* Job titles from organisation_structure where job_grade = selectedSalaryRow.jobGrade */}
                              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-50 border-b border-gray-200">
                                  <div>
                                    <h5 className="text-xs font-bold text-gray-900">
                                      Positions Using This Salary Structure (organisation_structure • job_grade = "{selectedSalaryRow.jobGrade}")
                                    </h5>
                                    <p className="text-[11px] text-gray-500">
                                      Change job_grade directly below (only job_grade is updated).
                                    </p>
                                  </div>
                                  <span className="text-xs font-semibold text-gray-700">
                                    Total: <strong>{matchingJobTitlesForSelectedRow.length}</strong>
                                  </span>
                                </div>

                                {orgFeedback.message && (
                                  <div
                                    className={`mx-4 mt-3 p-2.5 rounded-xl border text-xs font-semibold ${
                                      orgFeedback.type === 'success'
                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                        : 'bg-rose-50 border-rose-200 text-rose-700'
                                    }`}
                                  >
                                    {orgFeedback.message}
                                  </div>
                                )}

                                {matchingJobTitlesForSelectedRow.length === 0 ? (
                                  <div className="p-6 text-center text-xs text-gray-400 italic">
                                    No positions in organisation_structure match job_grade = "{selectedSalaryRow.jobGrade}".
                                  </div>
                                ) : (
                                  <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse text-xs">
                                      <thead>
                                        <tr className="bg-slate-100/70 border-b border-gray-200 text-[11px] font-bold text-gray-700 uppercase">
                                          <th className="py-2 px-3">job_title</th>
                                          <th className="py-2 px-3">department</th>
                                          <th className="py-2 px-3">job_grade</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-gray-100">
                                        {matchingJobTitlesForSelectedRow.map((orgItem) => {
                                          const gradeOptions = availableJobGrades.includes(orgItem.jobGrade)
                                            ? availableJobGrades
                                            : [orgItem.jobGrade, ...availableJobGrades].filter(Boolean);
                                          const isSavingThis = savingOrgKey === orgItem._orgKey;

                                          return (
                                            <tr key={orgItem._orgKey} className="hover:bg-slate-50/70">
                                              <td className="py-2 px-3 font-semibold text-gray-900">{orgItem.jobTitle}</td>
                                              <td className="py-2 px-3 text-gray-600">{orgItem.department || '-'}</td>
                                              <td className="py-2 px-3">
                                                <div className="flex items-center gap-2">
                                                  <select
                                                    value={orgItem.jobGrade}
                                                    disabled={isSavingThis}
                                                    onChange={(e) => handleUpdateOrgJobGrade(orgItem, e.target.value)}
                                                    className="px-2.5 py-1 border border-gray-300 rounded-lg bg-white text-xs font-semibold text-gray-800 focus:ring-2 focus:ring-indigo-500 outline-none cursor-pointer disabled:opacity-50"
                                                  >
                                                    {gradeOptions.map((gOpt) => (
                                                      <option key={gOpt} value={gOpt}>
                                                        {gOpt}
                                                      </option>
                                                    ))}
                                                  </select>
                                                  {isSavingThis && (
                                                    <span className="text-[11px] font-semibold text-indigo-600">Saving...</span>
                                                  )}
                                                </div>
                                              </td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
