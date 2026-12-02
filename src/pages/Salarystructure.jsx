import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../lib/supabase';

const TABLE_EMPLOYEES = ['employee_directory', 'employee-directory', 'employee directory', 'Employee Directory', 'employees'];
const TABLE_SALARY_STRUCTURE = ['salary_structure', 'salary-structure', 'salary structure'];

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

const parseNumeric = (val) => {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const cleaned = String(val).replace(/[^0-9.-]/g, '');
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

export default function SalaryStructure() {
  const context = useOutletContext() || {};
  const currentUser = context.currentUser;
  const currentLang = context.currentLang || 'id';

  const t = currentLang === 'en' ? {
    title: 'Salary Structure',
    subtitle: 'View salary structure, headcount per grade, annual increase & UMK trends',
    refresh: 'Refresh',
    loading: 'Loading...',
    loadingRec: 'Loading salary structure records...',
    allCompanies: 'All Companies',
    allYears: 'All Years',
    allGrades: 'All Job Grades',
    searchPh: 'Search Salary ID, Job Level, Grade, Company...',
    headcountChartTitle: 'Employees per Job Grade',
    headcountChartSub: 'Click a grade bar to view the employee list for that grade',
    empUnit: 'employees',
    selectedGradeEmpTitle: 'Employees in Grade',
    closeGradeList: 'Close',
    noEmpInGrade: 'No active employees in this grade.',
    yearlyIncreaseTitle: 'Annual Salary Increase (Last 5 Years)',
    yearlyIncreaseSub: 'Pareto / cumulative salary increase trend over the last 5 years',
    umkChartTitle: 'UMK Increase Trend',
    umkChartSub: 'Comparison of UMK Last Year vs UMK Now',
    umkLastYearLabel: 'UMK Last Year',
    umkNowLabel: 'UMK Now',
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
    subtitle: 'Daftar struktur gaji, jumlah karyawan per grade, serta grafik kenaikan tahunan & UMK',
    refresh: 'Muat Ulang',
    loading: 'Memuat...',
    loadingRec: 'Memuat data salary structure...',
    allCompanies: 'Semua Company',
    allYears: 'Semua Tahun',
    allGrades: 'Semua Job Grade',
    searchPh: 'Cari Salary ID, Job Level, Grade, Company...',
    headcountChartTitle: 'Jumlah Karyawan per Grade',
    headcountChartSub: 'Klik batang grade untuk melihat daftar nama employee pada grade tersebut',
    empUnit: 'karyawan',
    selectedGradeEmpTitle: 'Daftar Employee pada Grade',
    closeGradeList: 'Tutup',
    noEmpInGrade: 'Tidak ada data employee aktif pada grade ini.',
    yearlyIncreaseTitle: 'Grafik Kenaikan Setiap Tahun (Maks. 5 Tahun Terakhir)',
    yearlyIncreaseSub: 'Grafik kenaikan setiap tahun (maksimal 5 tahun terakhir) dengan garis kumulatif',
    umkChartTitle: 'Grafik Kenaikan UMK',
    umkChartSub: 'Perbandingan UMK LAST YEAR dan UMK NOW',
    umkLastYearLabel: 'UMK Last Year',
    umkNowLabel: 'UMK Now',
    listTitle: 'Daftar Salary Structure',
    totalRows: 'Total data:',
    noData: 'Tidak ada data salary structure yang cocok.',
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
  const [employees, setEmployees] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const [companyFilter, setCompanyFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [clickedGrade, setClickedGrade] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    const userCompany = getPropCaseInsensitive(
      currentUser,
      ['company', 'Company Name', 'companyuid', 'company_uid'],
      ''
    ).trim().toLowerCase();

    try {
      for (const tbl of TABLE_SALARY_STRUCTURE) {
        const { data, error } = await supabase.from(tbl).select('*').limit(3000);
        if (!error && Array.isArray(data) && data.length > 0) {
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
          if (userCompany) {
            const matchedCompany = normalized.find(
              (r) =>
                r.company.toLowerCase() === userCompany ||
                r.company.toLowerCase().includes(userCompany) ||
                userCompany.includes(r.company.toLowerCase())
            );
            if (matchedCompany && matchedCompany.company !== '-') {
              setCompanyFilter((prev) => prev || matchedCompany.company);
            }
          }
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
    } catch (err) {
      console.warn('Gagal memuat data salary structure:', err);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const companyOptions = useMemo(() => {
    return [...new Set(salaryRows.map((r) => r.company).filter((c) => c && c !== '-'))].sort();
  }, [salaryRows]);

  const yearOptions = useMemo(() => {
    return [...new Set(salaryRows.map((r) => r.year).filter(Boolean))].sort((a, b) => b - a);
  }, [salaryRows]);

  const gradeOptions = useMemo(() => {
    const fromSalary = salaryRows.map((r) => r.jobGrade).filter(Boolean);
    const fromEmp = employees.map((e) => e.grade).filter(Boolean);
    return [...new Set([...fromSalary, ...fromEmp])].sort();
  }, [salaryRows, employees]);

  const filteredSalaries = useMemo(() => {
    return salaryRows.filter((row) => {
      if (companyFilter && row.company.toLowerCase() !== companyFilter.toLowerCase()) return false;
      if (yearFilter && String(row.year) !== String(yearFilter)) return false;
      if (gradeFilter && row.jobGrade.toLowerCase() !== gradeFilter.toLowerCase()) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const haystack = [
          row.salaryId,
          row.company,
          row.year,
          row.jobLevel,
          row.jobGrade,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [salaryRows, companyFilter, yearFilter, gradeFilter, searchQuery]);

  // 1. Diagram Batang Jumlah Karyawan per Grade
  const gradeHeadcountData = useMemo(() => {
    const counts = {};

    salaryRows.forEach((r) => {
      if (companyFilter && r.company.toLowerCase() !== companyFilter.toLowerCase()) return;
      const g = r.jobGrade || 'Unassigned';
      if (!(g in counts)) counts[g] = 0;
    });

    employees.forEach((emp) => {
      const s = (emp.status || '').toLowerCase();
      if (s.includes('inactive') || s.includes('resign') || s.includes('off')) return;

      if (companyFilter) {
        const empComp = (emp.company || '').toLowerCase();
        const targetComp = companyFilter.toLowerCase();
        if (empComp && empComp !== targetComp && !empComp.includes(targetComp) && !targetComp.includes(empComp)) {
          return;
        }
      }

      const g = emp.grade || 'Unassigned';
      counts[g] = (counts[g] || 0) + 1;
    });

    const entries = Object.entries(counts)
      .filter(([g]) => !gradeFilter || g.toLowerCase() === gradeFilter.toLowerCase())
      .map(([grade, count]) => ({ grade, count }));

    entries.sort((a, b) => a.grade.localeCompare(b.grade, undefined, { numeric: true, sensitivity: 'base' }));
    return entries;
  }, [employees, salaryRows, companyFilter, gradeFilter]);

  const maxHeadcount = useMemo(() => {
    return Math.max(1, ...gradeHeadcountData.map((d) => d.count));
  }, [gradeHeadcountData]);

  // Daftar nama employee yang muncul saat salah satu batang grade diklik
  const clickedGradeEmployees = useMemo(() => {
    if (!clickedGrade) return [];
    const targetGrade = clickedGrade.toLowerCase();
    return employees
      .filter((emp) => {
        const s = (emp.status || '').toLowerCase();
        if (s.includes('inactive') || s.includes('resign') || s.includes('off')) return false;

        if ((emp.grade || 'Unassigned').toLowerCase() !== targetGrade) return false;

        if (companyFilter) {
          const empComp = (emp.company || '').toLowerCase();
          const targetComp = companyFilter.toLowerCase();
          if (empComp && empComp !== targetComp && !empComp.includes(targetComp) && !targetComp.includes(empComp)) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [clickedGrade, employees, companyFilter]);

  const handleGradeBarClick = (gradeName) => {
    setClickedGrade((prev) => (prev.toLowerCase() === gradeName.toLowerCase() ? '' : gradeName));
  };

  // 2. Grafik Kenaikan Setiap Tahun (Maksimal 5 Tahun Terakhir) dengan gaya Pareto / Bar + Cumulative Line
  const yearlyIncreaseData = useMemo(() => {
    const baseRows = salaryRows.filter((r) => {
      if (companyFilter && r.company.toLowerCase() !== companyFilter.toLowerCase()) return false;
      if (gradeFilter && r.jobGrade.toLowerCase() !== gradeFilter.toLowerCase()) return false;
      return true;
    });

    const groupedByYear = {};
    baseRows.forEach((r) => {
      const y = r.year;
      if (!groupedByYear[y]) {
        groupedByYear[y] = {
          year: y,
          pctSum: 0,
          pctCount: 0,
          nominalDiffSum: 0,
          nominalCount: 0,
        };
      }

      const explicitPct = parseNumeric(r.prosentaseUp);
      const curMed = parseNumeric(r.medium) || ((parseNumeric(r.min) + parseNumeric(r.max)) / 2);
      const lastMed = parseNumeric(r.lastMedium) || ((parseNumeric(r.lastMin) + parseNumeric(r.lastMax)) / 2);

      if (String(r.prosentaseUp).trim() !== '' && !isNaN(Number(String(r.prosentaseUp).replace(/[^0-9.-]/g, '')))) {
        groupedByYear[y].pctSum += explicitPct;
        groupedByYear[y].pctCount += 1;
      } else if (curMed > 0 && lastMed > 0) {
        groupedByYear[y].pctSum += ((curMed - lastMed) / lastMed) * 100;
        groupedByYear[y].pctCount += 1;
      }

      if (curMed > 0 && lastMed > 0) {
        groupedByYear[y].nominalDiffSum += curMed - lastMed;
        groupedByYear[y].nominalCount += 1;
      }
    });

    const latestFiveYears = Object.values(groupedByYear)
      .sort((a, b) => b.year - a.year)
      .slice(0, 5)
      .sort((a, b) => a.year - b.year);

    const mapped = latestFiveYears.map((item) => {
      const avgPct = item.pctCount > 0 ? Number((item.pctSum / item.pctCount).toFixed(2)) : 0;
      const avgNominalIncrease = item.nominalCount > 0 ? Math.round(item.nominalDiffSum / item.nominalCount) : 0;
      const metricValue = Math.max(0, Number((avgNominalIncrease > 0 ? avgNominalIncrease : Math.abs(avgPct)).toFixed(2)));
      return {
        year: item.year,
        avgPct,
        avgNominalIncrease,
        metricValue,
      };
    });

    const totalMetric = mapped.reduce((acc, d) => acc + d.metricValue, 0);
    let runningMetric = 0;

    return mapped.map((d) => {
      runningMetric += d.metricValue;
      const cumulativePct = totalMetric > 0 ? Math.round((runningMetric / totalMetric) * 100) : 0;
      return {
        ...d,
        cumulativePct,
      };
    });
  }, [salaryRows, companyFilter, gradeFilter]);

  const maxYearlyMetric = useMemo(() => {
    return Math.max(1, ...yearlyIncreaseData.map((d) => d.metricValue));
  }, [yearlyIncreaseData]);

  const yearlyParetoSvg = useMemo(() => {
    const count = yearlyIncreaseData.length;
    if (count === 0) return null;

    const width = Math.max(460, count * 92);
    const height = 235;
    const padLeft = 44;
    const padRight = 48;
    const padTop = 28;
    const padBottom = 34;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;
    const slotW = plotW / count;
    const barW = Math.min(42, Math.max(18, slotW * 0.46));

    const points = yearlyIncreaseData.map((d, idx) => {
      const cx = padLeft + idx * slotW + slotW / 2;
      const barH = Math.max(4, (d.metricValue / maxYearlyMetric) * plotH);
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

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      ratio,
      y: padTop + plotH - ratio * plotH,
      rightVal: `${Math.round(100 * ratio)}%`,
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
  }, [yearlyIncreaseData, maxYearlyMetric]);

  const umkTrendData = useMemo(() => {
    const baseRows = salaryRows.filter((r) => {
      if (companyFilter && r.company.toLowerCase() !== companyFilter.toLowerCase()) return false;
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

    return Object.values(groupedByYear)
      .sort((a, b) => a.year - b.year)
      .map((item) => {
        const avgLast = item.umkLastCount > 0 ? Math.round(item.umkLastSum / item.umkLastCount) : 0;
        const avgNow = item.umkNowCount > 0 ? Math.round(item.umkNowSum / item.umkNowCount) : 0;
        const diff = avgNow - avgLast;
        const growthPct = avgLast > 0 ? Number(((diff / avgLast) * 100).toFixed(2)) : 0;
        return {
          year: item.year,
          umkLast: avgLast,
          umkNow: avgNow,
          diff,
          growthPct,
        };
      });
  }, [salaryRows, companyFilter, yearFilter]);

  const maxUmkValue = useMemo(() => {
    const vals = umkTrendData.flatMap((d) => [d.umkLast, d.umkNow]);
    return Math.max(1, ...vals);
  }, [umkTrendData]);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-3.5 sm:p-6 relative space-y-5">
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
      <div className="flex flex-wrap justify-between items-start gap-3 pb-4 border-b border-gray-100">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-gray-900 leading-tight">{t.title}</h3>
          <p className="text-xs text-gray-500 mt-0.5">{t.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={fetchData}
          disabled={isLoading}
          className="px-3.5 py-2 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold transition flex items-center gap-2 shadow-xs cursor-pointer active:scale-95 disabled:opacity-50"
        >
          <svg className={`w-4 h-4 ${isLoading ? 'animate-spin text-blue-600' : 'text-gray-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>{isLoading ? t.loading : t.refresh}</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <select
          value={companyFilter}
          onChange={(e) => setCompanyFilter(e.target.value)}
          className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm text-gray-700 focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
        >
          <option value="">{t.allCompanies}</option>
          {companyOptions.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <select
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm text-gray-700 focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
        >
          <option value="">{t.allYears}</option>
          {yearOptions.map((y) => (
            <option key={y} value={String(y)}>{y}</option>
          ))}
        </select>

        <select
          value={gradeFilter}
          onChange={(e) => setGradeFilter(e.target.value)}
          className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm text-gray-700 focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
        >
          <option value="">{t.allGrades}</option>
          {gradeOptions.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>

        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t.searchPh}
          className="w-full px-3.5 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
        />
      </div>

      {/* 1. Diagram Batang Jumlah Karyawan Setiap Grade (Klik batang untuk memunculkan daftar nama employee) */}
      <div className="border border-gray-200 rounded-2xl p-4 sm:p-5 bg-slate-50/40 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm sm:text-base font-bold text-gray-900">{t.headcountChartTitle}</h4>
            <p className="text-xs text-gray-500">{t.headcountChartSub}</p>
          </div>
          {(gradeFilter || clickedGrade) && (
            <button
              type="button"
              onClick={() => {
                setGradeFilter('');
                setClickedGrade('');
              }}
              className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              Reset Grade ({clickedGrade || gradeFilter})
            </button>
          )}
        </div>

        {gradeHeadcountData.length === 0 ? (
          <div className="py-8 text-center text-xs text-gray-400 italic">{t.noData}</div>
        ) : (
          <div className="overflow-x-auto pb-2">
            <div className="min-w-[420px] h-56 flex items-end justify-around gap-3 pt-6 px-3 border-b border-gray-200">
              {gradeHeadcountData.map((item) => {
                const heightPct = Math.max(6, Math.round((item.count / maxHeadcount) * 100));
                const isSelected = clickedGrade && clickedGrade.toLowerCase() === item.grade.toLowerCase();
                return (
                  <button
                    key={item.grade}
                    type="button"
                    onClick={() => handleGradeBarClick(item.grade)}
                    className="flex-1 max-w-[90px] h-full flex flex-col items-center justify-end group cursor-pointer focus:outline-none"
                    title={`${item.grade}: ${item.count} ${t.empUnit}`}
                  >
                    <span className="text-xs font-bold text-gray-800 mb-1.5">{item.count}</span>
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-9 sm:w-11 rounded-t-xl transition-all duration-300 ${
                          isSelected
                            ? 'bg-indigo-600 shadow-md ring-2 ring-indigo-300'
                            : 'bg-blue-500 group-hover:bg-blue-600'
                        }`}
                      />
                    </div>
                    <span
                      className={`mt-2 text-[11px] font-bold truncate max-w-full ${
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

        {/* Panel Daftar Nama Employee Saat Batang Grade Diklik */}
        {clickedGrade && (
          <div className="border border-indigo-200 bg-white rounded-xl p-3.5 sm:p-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-gray-100">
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
              <p className="text-xs text-gray-400 italic py-2">{t.noEmpInGrade}</p>
            ) : (
              <ul className="divide-y divide-gray-100 text-xs">
                {clickedGradeEmployees.map((emp, idx) => (
                  <li key={`${emp._id}-${idx}`} className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-[11px] font-mono text-gray-400 w-6">{idx + 1}.</span>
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
      </div>

      {/* 2 & 3. Grafik Kenaikan Setiap Tahun (Maks. 5 Tahun Terakhir - Gaya Gambar 2) & Grafik Kenaikan UMK */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Grafik Kenaikan Setiap Tahun (Maksimal 5 Tahun Terakhir - Gaya Gambar 2) */}
        <div className="border border-gray-200 rounded-2xl p-4 sm:p-5 bg-white flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm sm:text-base font-bold text-gray-900">{t.yearlyIncreaseTitle}</h4>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-rose-700">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-700 inline-block" />
                Cumulative %
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">{t.yearlyIncreaseSub}</p>
          </div>

          {!yearlyParetoSvg || yearlyParetoSvg.points.length === 0 ? (
            <div className="py-10 text-center text-xs text-gray-400 italic">{t.noData}</div>
          ) : (
            <div className="mt-3 space-y-2.5">
              <div className="overflow-x-auto">
                <svg
                  viewBox={`0 0 ${yearlyParetoSvg.width} ${yearlyParetoSvg.height}`}
                  className="w-full min-w-[440px] h-56 select-none"
                  role="img"
                  aria-label={t.yearlyIncreaseTitle}
                >
                  {yearlyParetoSvg.yTicks.map((tick) => (
                    <g key={tick.ratio}>
                      <line
                        x1={yearlyParetoSvg.padLeft}
                        y1={tick.y}
                        x2={yearlyParetoSvg.width - yearlyParetoSvg.padRight}
                        y2={tick.y}
                        stroke="#e5e7eb"
                        strokeDasharray={tick.ratio === 0 ? undefined : '3 3'}
                        strokeWidth="1"
                      />
                      <text
                        x={yearlyParetoSvg.width - yearlyParetoSvg.padRight + 6}
                        y={tick.y + 4}
                        textAnchor="start"
                        className="fill-gray-600 text-[10px] font-semibold"
                      >
                        {tick.rightVal}
                      </text>
                    </g>
                  ))}

                  <line
                    x1={yearlyParetoSvg.padLeft}
                    y1={yearlyParetoSvg.cutoff80Y}
                    x2={yearlyParetoSvg.width - yearlyParetoSvg.padRight}
                    y2={yearlyParetoSvg.cutoff80Y}
                    stroke="#84cc16"
                    strokeWidth="1.6"
                  />
                  <text
                    x={yearlyParetoSvg.width - yearlyParetoSvg.padRight - 4}
                    y={yearlyParetoSvg.cutoff80Y - 4}
                    textAnchor="end"
                    className="fill-lime-600 text-[9px] font-bold"
                  >
                    80% Cut off
                  </text>

                  {yearlyParetoSvg.points.map((pt) => (
                    <g key={pt.year}>
                      <rect
                        x={pt.barX}
                        y={pt.barY}
                        width={yearlyParetoSvg.barW}
                        height={pt.barH}
                        rx="2"
                        fill="#3b82f6"
                      />
                      <text
                        x={pt.cx}
                        y={pt.barY - 5}
                        textAnchor="middle"
                        className="fill-gray-800 text-[10px] font-bold"
                      >
                        {pt.avgPct >= 0 ? `+${pt.avgPct}%` : `${pt.avgPct}%`}
                      </text>
                      <text
                        x={pt.cx}
                        y={yearlyParetoSvg.padTop + yearlyParetoSvg.plotH + 15}
                        textAnchor="middle"
                        className="fill-gray-700 text-[10px] font-bold"
                      >
                        {pt.year}
                      </text>
                    </g>
                  ))}

                  {yearlyParetoSvg.points.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#b91c1c"
                      strokeWidth="2"
                      points={yearlyParetoSvg.polylineStr}
                    />
                  )}
                  {yearlyParetoSvg.points.map((pt) => (
                    <g key={`${pt.year}-cum`}>
                      <rect
                        x={pt.cx - 3.5}
                        y={pt.lineY - 3.5}
                        width="7"
                        height="7"
                        fill="#b91c1c"
                      />
                      <title>{`${pt.year}: ${pt.avgPct}% (${pt.cumulativePct}% cumulative)`}</title>
                    </g>
                  ))}
                </svg>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {yearlyIncreaseData.map((d) => (
                  <div key={d.year} className="bg-slate-50 border border-slate-100 rounded-xl px-2.5 py-1.5 text-[11px]">
                    <span className="font-bold text-gray-800">{d.year}: </span>
                    <span className="text-gray-600">
                      {d.avgNominalIncrease !== 0 ? formatRupiah(d.avgNominalIncrease) : `${d.avgPct}%`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Grafik Kenaikan UMK */}
        <div className="border border-gray-200 rounded-2xl p-4 sm:p-5 bg-white flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm sm:text-base font-bold text-gray-900">{t.umkChartTitle}</h4>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" />
                  {t.umkLastYearLabel}
                </span>
                <span className="inline-flex items-center gap-1.5 text-indigo-700">
                  <span className="w-2.5 h-2.5 rounded-xs bg-indigo-600 inline-block" />
                  {t.umkNowLabel}
                </span>
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">{t.umkChartSub}</p>
          </div>

          {umkTrendData.length === 0 ? (
            <div className="py-10 text-center text-xs text-gray-400 italic">{t.noData}</div>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="h-48 flex items-end justify-around gap-3 pt-6 px-2 border-b border-gray-200">
                {umkTrendData.map((item) => {
                  const lastPct = Math.max(6, Math.round((item.umkLast / maxUmkValue) * 100));
                  const nowPct = Math.max(6, Math.round((item.umkNow / maxUmkValue) * 100));
                  return (
                    <div key={item.year} className="flex-1 flex flex-col items-center justify-end h-full">
                      <span className="text-[10px] font-bold text-indigo-700 mb-1">
                        {item.growthPct > 0 ? `+${item.growthPct}%` : `${item.growthPct}%`}
                      </span>
                      <div className="w-full flex-1 flex items-end justify-center gap-1">
                        <div
                          style={{ height: `${lastPct}%` }}
                          title={`${t.umkLastYearLabel} (${item.year}): ${formatRupiah(item.umkLast)}`}
                          className="w-4 sm:w-5 bg-slate-400 hover:bg-slate-500 rounded-t-md transition-all"
                        />
                        <div
                          style={{ height: `${nowPct}%` }}
                          title={`${t.umkNowLabel} (${item.year}): ${formatRupiah(item.umkNow)}`}
                          className="w-4 sm:w-5 bg-indigo-600 hover:bg-indigo-700 rounded-t-md transition-all"
                        />
                      </div>
                      <span className="mt-2 text-xs font-bold text-gray-700">{item.year}</span>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {umkTrendData.slice(-4).map((item) => (
                  <div key={item.year} className="bg-indigo-50/50 border border-indigo-100 rounded-xl px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2">
                    <span className="font-bold text-gray-800">{item.year}</span>
                    <span className="text-gray-700 truncate">
                      {formatRupiah(item.umkLast)} → <strong className="text-indigo-700">{formatRupiah(item.umkNow)}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 4. List Semua Structure Salary dari Database salary_structure */}
      <div className="border border-gray-200 rounded-2xl overflow-hidden bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-50 border-b border-gray-200">
          <h4 className="text-sm font-bold text-gray-900">{t.listTitle}</h4>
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
                  <th className="py-3 px-3 whitespace-nowrap">{t.colSalaryId}</th>
                  <th className="py-3 px-3 whitespace-nowrap">{t.colCompany}</th>
                  <th className="py-3 px-3 whitespace-nowrap">{t.colYear}</th>
                  <th className="py-3 px-3 whitespace-nowrap">{t.colJobLevel}</th>
                  <th className="py-3 px-3 whitespace-nowrap">{t.colJobGrade}</th>
                  <th className="py-3 px-3 whitespace-nowrap text-right">{t.colMin}</th>
                  <th className="py-3 px-3 whitespace-nowrap text-right">{t.colMedium}</th>
                  <th className="py-3 px-3 whitespace-nowrap text-right">{t.colMax}</th>
                  <th className="py-3 px-3 whitespace-nowrap text-right">{t.colTravelComm}</th>
                  <th className="py-3 px-3 whitespace-nowrap text-right">{t.colMeal}</th>
                  <th className="py-3 px-3 whitespace-nowrap text-right">{t.colUmkLast}</th>
                  <th className="py-3 px-3 whitespace-nowrap text-right">{t.colUmkNow}</th>
                  <th className="py-3 px-3 whitespace-nowrap text-right">{t.colPctUp}</th>
                  <th className="py-3 px-3 whitespace-nowrap text-right">{t.colLastMin}</th>
                  <th className="py-3 px-3 whitespace-nowrap text-right">{t.colLastMedium}</th>
                  <th className="py-3 px-3 whitespace-nowrap text-right">{t.colLastMax}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {filteredSalaries.map((row) => (
                  <tr key={row._key} className="hover:bg-blue-50/40 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-[11px] font-semibold text-gray-800 whitespace-nowrap">{row.salaryId}</td>
                    <td className="py-2.5 px-3 text-gray-700 whitespace-nowrap">{row.company}</td>
                    <td className="py-2.5 px-3 font-semibold text-gray-800 whitespace-nowrap">{row.year}</td>
                    <td className="py-2.5 px-3 text-gray-700 whitespace-nowrap">{row.jobLevel}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold border border-blue-100 text-[11px]">
                        {row.jobGrade}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-gray-800 whitespace-nowrap">{formatRupiah(row.min)}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-gray-900 whitespace-nowrap">{formatRupiah(row.medium)}</td>
                    <td className="py-2.5 px-3 text-right font-medium text-gray-800 whitespace-nowrap">{formatRupiah(row.max)}</td>
                    <td className="py-2.5 px-3 text-right text-gray-700 whitespace-nowrap">{formatRupiah(row.travelComm)}</td>
                    <td className="py-2.5 px-3 text-right text-gray-700 whitespace-nowrap">{formatRupiah(row.mealAllowance)}</td>
                    <td className="py-2.5 px-3 text-right text-gray-600 whitespace-nowrap">{formatRupiah(row.umkLastYear)}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-indigo-700 whitespace-nowrap">{formatRupiah(row.umkNow)}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-600 whitespace-nowrap">{formatPercent(row.prosentaseUp)}</td>
                    <td className="py-2.5 px-3 text-right text-gray-600 whitespace-nowrap">{formatRupiah(row.lastMin)}</td>
                    <td className="py-2.5 px-3 text-right text-gray-600 whitespace-nowrap">{formatRupiah(row.lastMedium)}</td>
                    <td className="py-2.5 px-3 text-right text-gray-600 whitespace-nowrap">{formatRupiah(row.lastMax)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
