import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { FileText, RefreshCw, Download, Search, Filter } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useRequireHumanResources } from '../hooks/useRequireHumanResources';
import HRAccessDenied from '../components/HRAccessDenied';

const TABLE_EMPLOYEES = ['employee_directory', 'employee-directory', 'employee directory', 'Employee Directory', 'employees'];

const getCleanProp = (obj, candidateNames, fallback = '') => {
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

export default function Report() {
  const {
    isAuthorized: isHRAuthorized,
    isUserLoaded: isHRUserLoaded,
    department: userDeptName,
    currentLang: guardLang,
  } = useRequireHumanResources();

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

  const context = useOutletContext() || {};
  const currentUser = context.currentUser;
  const currentLang = context.currentLang || 'id';

  const [records, setRecords] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const t =
    currentLang === 'id'
      ? {
          title: 'Laporan HR',
          subtitle: 'Rekapitulasi data karyawan & departemen',
          refresh: 'Muat Ulang',
          loading: 'Memuat...',
          allDepts: 'Semua Departemen',
          searchPh: 'Cari nama, jabatan, atau ID...',
          exportCsv: 'Export CSV',
          noData: 'Tidak ada data laporan yang ditemukan.',
          colId: 'ID Karyawan',
          colName: 'Nama',
          colDept: 'Departemen',
          colJob: 'Jabatan',
          colStatus: 'Status',
        }
      : {
          title: 'HR Reports',
          subtitle: 'Employee & department summary report',
          refresh: 'Refresh',
          loading: 'Loading...',
          allDepts: 'All Departments',
          searchPh: 'Search name, job title, or ID...',
          exportCsv: 'Export CSV',
          noData: 'No report records found.',
          colId: 'Employee ID',
          colName: 'Name',
          colDept: 'Department',
          colJob: 'Job Title',
          colStatus: 'Status',
        };

  const fetchReportData = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);
    const userCompany = getCleanProp(
      currentUser,
      ['company', 'Company Name', 'companyuid', 'company_uid', 'company_id'],
      ''
    )
      .trim()
      .toLowerCase();

    try {
      for (const tbl of TABLE_EMPLOYEES) {
        const { data, error } = await supabase.from(tbl).select('*').limit(3000);
        if (!error && Array.isArray(data) && data.length > 0) {
          let mapped = data.map((row, idx) => ({
            id: getCleanProp(row, ['employee id', 'employee_id', 'employeeid', 'id'], `EMP-${idx + 1}`),
            name: getCleanProp(row, ['name', 'nama', 'fullname', 'full_name'], 'Employee'),
            department: getCleanProp(row, ['department', 'Department', 'dept'], 'General'),
            jobTitle: getCleanProp(row, ['job title', 'job_title', 'Job Title', 'position'], '-'),
            status: getCleanProp(row, ['status', 'Status', 'STATUS'], 'Active'),
            company: getCleanProp(row, ['company', 'Company Name', 'companyuid', 'company_uid'], '')
              .trim()
              .toLowerCase(),
          }));

          if (userCompany) {
            mapped = mapped.filter(
              (r) =>
                r.company === userCompany ||
                r.company.includes(userCompany) ||
                userCompany.includes(r.company)
            );
          }

          const uniqueDepts = [...new Set(mapped.map((m) => m.department).filter(Boolean))].sort();
          setDepartments(uniqueDepts);
          setRecords(mapped);
          break;
        }
      }
    } catch (err) {
      console.warn('Gagal memuat data laporan:', err);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchReportData();
  }, [fetchReportData]);

  const filteredRecords = useMemo(() => {
    return records.filter((item) => {
      if (selectedDept && item.department !== selectedDept) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        if (
          !item.name.toLowerCase().includes(q) &&
          !item.id.toLowerCase().includes(q) &&
          !item.jobTitle.toLowerCase().includes(q) &&
          !item.department.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [records, selectedDept, searchQuery]);

  const handleExportCsv = () => {
    if (filteredRecords.length === 0) return;
    const headers = [t.colId, t.colName, t.colDept, t.colJob, t.colStatus];
    const escapeVal = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      headers.map(escapeVal).join(','),
      ...filteredRecords.map((r) =>
        [r.id, r.name, r.department, r.jobTitle, r.status].map(escapeVal).join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hr_report_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!isHRUserLoaded) {
    return null;
  }
  if (!isHRAuthorized) {
    return <HRAccessDenied department={userDeptName} currentLang={guardLang} />;
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-gray-900 leading-tight">{t.title}</h3>
            <p className="text-xs text-gray-500 mt-0.5">{t.subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredRecords.length === 0}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.exportCsv}</span>
          </button>

          <button
            type="button"
            onClick={fetchReportData}
            disabled={isLoading}
            className="px-3.5 py-2 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-indigo-600' : 'text-gray-500'}`} />
            <span>{isLoading ? t.loading : t.refresh}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="relative">
          <Filter className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
          >
            <option value="">{t.allDepts}</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchPh}
            className="w-full pl-9 pr-3.5 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
          />
        </div>
      </div>

      <div className="border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-gray-200 text-[11px] font-bold text-gray-600 uppercase">
              <th className="py-2.5 px-3">{t.colId}</th>
              <th className="py-2.5 px-3">{t.colName}</th>
              <th className="py-2.5 px-3">{t.colDept}</th>
              <th className="py-2.5 px-3">{t.colJob}</th>
              <th className="py-2.5 px-3">{t.colStatus}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-gray-400 italic">
                  {t.noData}
                </td>
              </tr>
            ) : (
              filteredRecords.map((row, idx) => (
                <tr key={`${row.id}-${idx}`} className="hover:bg-slate-50/70">
                  <td className="py-2 px-3 font-mono text-[11px] text-gray-600 whitespace-nowrap">{row.id}</td>
                  <td className="py-2 px-3 font-semibold text-gray-800 whitespace-nowrap">{row.name}</td>
                  <td className="py-2 px-3 text-gray-700 whitespace-nowrap">{row.department}</td>
                  <td className="py-2 px-3 text-gray-700 whitespace-nowrap">{row.jobTitle}</td>
                  <td className="py-2 px-3 text-gray-700 whitespace-nowrap">{row.status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
