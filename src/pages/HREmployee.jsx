import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../lib/supabase';

const TABLE_EMPLOYEES = ['employee_directory', 'employee directory', 'Employee Directory', 'employees'];
const ITEMS_PER_PAGE = 12; // Jumlah kartu per halaman agar pas 3 baris x 4 kolom
const EMPLOYEE_TYPES = ['Permanent', 'Contract', 'Daily Worker', 'Intern', 'Outsource'];

// Helper function untuk memformat URL WhatsApp
const formatWhatsappUrl = (phone) => {
  if (!phone || phone === '-') return '#';
  let clean = phone.replace(/[^0-9]/g, '');
  if (clean.startsWith('0')) clean = '62' + clean.slice(1);
  return `https://wa.me/${clean}`;
};

// Komponen Kartu Karyawan (Bisa di-expand/collapse)
const EmployeeCard = ({ emp, t }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const s = emp.status.toLowerCase();
  const isActive = !s.includes('inactive') && !s.includes('resign') && !s.includes('off');
  const stripColor = isActive ? 'bg-green-500' : 'bg-red-500';
  const initials = emp.name ? emp.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase() : '?';

  return (
    <div 
      onClick={() => setIsExpanded(!isExpanded)}
      className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col relative overflow-hidden group cursor-pointer"
    >
      {/* Top Colored Status Strip */}
      <div className={`absolute top-0 left-0 right-0 h-1.5 ${stripColor}`}></div>

      {/* Avatar + Name + Emp ID */}
      <div className="flex items-start justify-between mb-3 mt-1">
        <div className="flex items-center space-x-3 min-w-0 pr-2">
          <div className="relative shrink-0">
            <img 
              src={emp.photo} 
              alt="Photo" 
              className="w-12 h-12 rounded-full object-cover border-2 border-gray-100 bg-gray-50"
              onError={(e) => {
                e.target.onerror = null;
                e.target.src = `https://ui-avatars.com/api/?name=${initials}&background=e0e7ff&color=4f46e5&bold=true`;
              }} 
            />
            <span className={`absolute bottom-0 right-0 w-3 h-3 border-2 border-white rounded-full ${stripColor}`}></span>
          </div>
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-gray-800 leading-tight break-words whitespace-normal" title={emp.name}>
              {emp.name}
            </h4>
            <div className="flex flex-wrap items-center gap-1 mt-1">
              <span className="text-[10px] text-gray-500 font-mono bg-gray-50 px-1.5 py-0.5 rounded border border-gray-100 inline-block">
                {emp.empId}
              </span>
              {emp.empType && emp.empType !== '-' && (
                <span className="text-[10px] text-blue-700 font-medium bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 inline-block">
                  {emp.empType}
                </span>
              )}
            </div>
          </div>
        </div>
        {/* Icon Indikator Expand/Collapse */}
        <div className="shrink-0 pt-1">
          <svg className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path>
          </svg>
        </div>
      </div>

      {/* Job Title & Department */}
      <div className="space-y-2 mt-auto">
        <div className="flex items-start space-x-2 text-xs">
          <svg className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
          </svg>
          <div className="min-w-0">
            <p className="font-semibold text-gray-700 leading-tight truncate">{emp.jobTitle}</p>
            <p className="text-[10px] text-gray-500 uppercase tracking-wider truncate">{emp.dept}</p>
          </div>
        </div>

        {/* Email & Phone WhatsApp Button - Muncul jika diklik */}
        {isExpanded && (
          <div className="pt-3 mt-3 border-t border-gray-100 space-y-1.5">
            <div className="flex items-center space-x-2 text-xs text-gray-600 truncate" title={emp.workEmail}>
              <svg className="w-3.5 h-3.5 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
              </svg>
              <span className="truncate">{emp.workEmail}</span>
            </div>

            <a 
              href={formatWhatsappUrl(emp.phone)} 
              target="_blank" 
              rel="noreferrer" 
              onClick={(e) => e.stopPropagation()} // Mencegah card tertutup saat link diklik
              className="flex items-center space-x-2 text-xs text-gray-600 hover:text-green-600 truncate transition-colors cursor-pointer group w-fit"
              title={t.chatWa}
            >
              <div className="bg-gray-100 group-hover:bg-green-100 p-1 rounded-full transition-colors flex items-center justify-center shrink-0">
                <svg className="w-3.5 h-3.5 text-gray-500 group-hover:text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"></path>
                </svg>
              </div>
              <span className="truncate font-medium">{emp.phone}</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
};


export default function EmployeeDirectory() {
  const context = useOutletContext() || {};
  const currentUser = context.currentUser;
  const currentLang = context.currentLang || 'en';

  const t = currentLang === 'id' ? {
    loadingRec: 'Memuat data direktori...',
    title: 'Direktori Karyawan',
    subtitle: 'Lihat daftar karyawan',
    btnRefresh: 'Muat Ulang',
    btnLoading: 'Memuat...',
    btnAddEmp: 'Tambah Karyawan',
    newEmpTitle: 'Karyawan Baru (Bulan Ini)',
    offEmpTitle: 'Resign / Off-Boarding',
    allDepts: 'Semua Departemen',
    allTypes: 'Semua Tipe Karyawan',
    searchPh: 'Cari karyawan...',
    tabTotal: 'Total',
    tabActive: 'Aktif',
    tabInactive: 'Tidak Aktif',
    noMatch: 'Tidak ada data karyawan yang cocok.',
    showing: 'Menampilkan',
    of: 'dari',
    empStr: 'karyawan',
    prev: 'Sebelumnya',
    next: 'Selanjutnya',
    chatWa: 'Chat via WhatsApp',
    modalTitle: 'Tambah Karyawan Baru',
    labelName: 'Nama Lengkap *',
    labelEmpId: 'ID Karyawan *',
    labelDept: 'Departemen',
    labelJobTitle: 'Jabatan / Job Title',
    labelEmpType: 'Tipe Karyawan',
    labelEmail: 'Email Kerja',
    labelPhone: 'Nomor Telepon / WA',
    labelJoinDate: 'Tanggal Bergabung',
    labelStatus: 'Status',
    btnCancel: 'Batal',
    btnSave: 'Simpan',
    btnSaving: 'Menyimpan...',
    errRequired: 'Nama dan ID Karyawan wajib diisi.',
    errSave: 'Gagal menyimpan data karyawan: '
  } : {
    loadingRec: 'Loading directory records...',
    title: 'Employee Directory',
    subtitle: 'View list of employees',
    btnRefresh: 'Refresh',
    btnLoading: 'Loading...',
    btnAddEmp: 'Add Employee',
    newEmpTitle: 'New Employees (This Month)',
    offEmpTitle: 'Resign / Off-Boarding',
    allDepts: 'All Departments',
    allTypes: 'All Employee Types',
    searchPh: 'Search employee...',
    tabTotal: 'Total',
    tabActive: 'Active',
    tabInactive: 'Inactive',
    noMatch: 'No employee records matched.',
    showing: 'Showing',
    of: 'of',
    empStr: 'employees',
    prev: 'Previous',
    next: 'Next',
    chatWa: 'Chat via WhatsApp',
    modalTitle: 'Add New Employee',
    labelName: 'Full Name *',
    labelEmpId: 'Employee ID *',
    labelDept: 'Department',
    labelJobTitle: 'Job Title',
    labelEmpType: 'Employee Type',
    labelEmail: 'Work Email',
    labelPhone: 'Phone / WhatsApp',
    labelJoinDate: 'Join Date',
    labelStatus: 'Status',
    btnCancel: 'Cancel',
    btnSave: 'Save',
    btnSaving: 'Saving...',
    errRequired: 'Name and Employee ID are required.',
    errSave: 'Failed to save employee: '
  };

  const [employees, setEmployees] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [activeTableName, setActiveTableName] = useState(TABLE_EMPLOYEES[0]);

  const [deptFilter, setDeptFilter] = useState('');
  const [empTypeFilter, setEmpTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [currentPage, setCurrentPage] = useState(1);

  const [showNewEmp, setShowNewEmp] = useState(true);
  const [showOffEmp, setShowOffEmp] = useState(true);

  // State untuk Modal Add Employee
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [newEmpForm, setNewEmpForm] = useState({
    name: '',
    empId: '',
    dept: '',
    jobTitle: '',
    empType: 'Permanent',
    workEmail: '',
    phone: '',
    joinDate: new Date().toISOString().split('T')[0],
    status: 'Active'
  });

  const getPropCaseInsensitive = (obj, candidateNames, fallback = '') => {
    if (!obj) return fallback;
    const keys = Object.keys(obj);
    for (const cand of candidateNames) {
      const normalizedCand = cand.toLowerCase().replace(/[\s_-]/g, '');
      const found = keys.find(k => k.toLowerCase().replace(/[\s_-]/g, '') === normalizedCand);
      if (found && obj[found] !== null && obj[found] !== undefined && String(obj[found]).trim() !== '') {
        return String(obj[found]).trim();
      }
    }
    return fallback;
  };

  const parseFlexibleDate = (dateVal) => {
    if (!dateVal) return null;
    const str = String(dateVal).trim();
    if (!str || str === '-') return null;

    const parsed = new Date(str);
    if (!isNaN(parsed.getTime())) return parsed;
    
    const mIso = str.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (mIso) {
      return new Date(parseInt(mIso[1], 10), parseInt(mIso[2], 10) - 1, parseInt(mIso[3], 10));
    }

    const mSlash = str.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
    if (mSlash) {
      const n1 = parseInt(mSlash[1], 10);
      const n2 = parseInt(mSlash[2], 10);
      const y = parseInt(mSlash[3], 10);
      return new Date(y, n2 - 1, n1);
    }
    return null;
  };

  const fetchDirectory = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);

    const userCompany = getPropCaseInsensitive(currentUser, ['company', 'Company Name', 'companyuid']).trim().toLowerCase();

    try {
      let rawData = [];
      for (const tbl of TABLE_EMPLOYEES) {
        const { data: resData, error } = await supabase.from(tbl).select('*').limit(3000);
        if (!error && resData && resData.length > 0) {
          rawData = resData;
          setActiveTableName(tbl);
          break;
        }
      }

      if (rawData.length > 0) {
        const defaultAvatar = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png';

        let formattedData = rawData.map(emp => {
          const name = getPropCaseInsensitive(emp, ['name', 'nama', 'fullname', 'full_name'], 'User');
          const dept = getPropCaseInsensitive(emp, ['department', 'Department', 'dept'], 'General');
          const jobTitle = getPropCaseInsensitive(emp, ['job title', 'job_title', 'Job Title', 'position'], '-');
          const empId = getPropCaseInsensitive(emp, ['employee id', 'employee_id', 'employeeid', 'id'], '-');
          const empType = getPropCaseInsensitive(emp, ['employee type', 'employee_type', 'employeetype', 'type', 'employment_type', 'employment type'], '-');
          const email = getPropCaseInsensitive(emp, ['email', 'Email', 'user_uid'], '-');
          const workEmail = getPropCaseInsensitive(emp, ['Employee work email', 'work_email', 'work email'], email);
          const phone = getPropCaseInsensitive(emp, ['phone number', 'phone_number', 'phone', 'telepon'], '-');
          const status = getPropCaseInsensitive(emp, ['status', 'Status', 'STATUS'], 'Active');
          const photo = getPropCaseInsensitive(emp, ['link', 'Link', 'photo', 'picture', 'avatar'], defaultAvatar);
          const comp = getPropCaseInsensitive(emp, ['company', 'Company Name', 'companyuid', 'company_uid'], '').trim().toLowerCase();
          const joinDate = getPropCaseInsensitive(emp, ['join date', 'joindate', 'Join Date', 'date_of_joining'], '');

          return { name, dept, jobTitle, empId, empType, email, workEmail, phone, status, photo, comp, joinDate, raw: emp };
        });

        if (userCompany) {
          formattedData = formattedData.filter(emp => 
            emp.comp === userCompany || 
            emp.comp.includes(userCompany) || 
            userCompany.includes(emp.comp)
          );
        }

        const depts = [...new Set(formattedData.map(e => e.dept))].filter(d => d && d !== '-').sort();
        setDepartments(depts);
        setEmployees(formattedData);
      }
    } catch (e) {
      console.warn("Gagal mengambil data direktori:", e);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchDirectory();
  }, [fetchDirectory]);

  useEffect(() => {
    setCurrentPage(1);
  }, [deptFilter, empTypeFilter, statusFilter, searchQuery]);

  const handleOpenAddModal = () => {
    setFormError('');
    setNewEmpForm({
      name: '',
      empId: '',
      dept: departments[0] || '',
      jobTitle: '',
      empType: 'Permanent',
      workEmail: '',
      phone: '',
      joinDate: new Date().toISOString().split('T')[0],
      status: 'Active'
    });
    setIsAddModalOpen(true);
  };

  const handleSaveEmployee = async (e) => {
    e.preventDefault();
    if (!newEmpForm.name.trim() || !newEmpForm.empId.trim()) {
      setFormError(t.errRequired);
      return;
    }

    setIsSaving(true);
    setFormError('');

    const rawUserCompany = getPropCaseInsensitive(currentUser, ['company', 'Company Name', 'companyuid'], '');

    try {
      // Menyesuaikan struktur kolom dari data yang sudah ada di tabel jika tersedia
      const sampleKeys = employees[0]?.raw ? Object.keys(employees[0].raw) : [];
      const resolveKey = (candidates, defaultKey) => {
        for (const cand of candidates) {
          const found = sampleKeys.find(k => k.toLowerCase().replace(/[\s_-]/g, '') === cand.toLowerCase().replace(/[\s_-]/g, ''));
          if (found) return found;
        }
        return defaultKey;
      };

      const payload = {
        [resolveKey(['name', 'nama', 'fullname', 'full_name'], 'name')]: newEmpForm.name.trim(),
        [resolveKey(['employee id', 'employee_id', 'employeeid'], 'employee_id')]: newEmpForm.empId.trim(),
        [resolveKey(['department', 'Department', 'dept'], 'department')]: newEmpForm.dept.trim() || 'General',
        [resolveKey(['job title', 'job_title', 'Job Title', 'position'], 'job_title')]: newEmpForm.jobTitle.trim() || '-',
        [resolveKey(['employee type', 'employee_type', 'employeetype', 'type'], 'employee_type')]: newEmpForm.empType,
        [resolveKey(['Employee work email', 'work_email', 'work email', 'email'], 'work_email')]: newEmpForm.workEmail.trim() || '-',
        [resolveKey(['phone number', 'phone_number', 'phone', 'telepon'], 'phone_number')]: newEmpForm.phone.trim() || '-',
        [resolveKey(['join date', 'joindate', 'Join Date', 'date_of_joining'], 'join_date')]: newEmpForm.joinDate,
        [resolveKey(['status', 'Status'], 'status')]: newEmpForm.status,
      };

      if (rawUserCompany) {
        payload[resolveKey(['company', 'Company Name', 'companyuid', 'company_uid'], 'company')] = rawUserCompany;
      }

      const { error } = await supabase.from(activeTableName).insert([payload]);
      if (error) throw error;

      setIsAddModalOpen(false);
      await fetchDirectory();
    } catch (err) {
      setFormError(t.errSave + (err.message || 'Unknown error'));
    } finally {
      setIsSaving(false);
    }
  };

  const newEmployees = useMemo(() => {
    const today = new Date();
    const curM = today.getMonth();
    const curY = today.getFullYear();

    return employees.filter(emp => {
      if (!emp.joinDate || emp.joinDate === '-') return false;
      const pDate = parseFlexibleDate(emp.joinDate);
      return pDate && pDate.getMonth() === curM && pDate.getFullYear() === curY;
    });
  }, [employees]);

  const offBoardingEmployees = useMemo(() => {
    return employees.filter(emp => {
      const s = emp.status.toLowerCase();
      return s.includes('resign') || s.includes('off-boarding') || s.includes('off boarding');
    });
  }, [employees]);

  const summaryBase = useMemo(() => {
    return employees.filter(emp => {
      if (deptFilter && emp.dept !== deptFilter) return false;
      if (empTypeFilter && emp.empType.toLowerCase() !== empTypeFilter.toLowerCase()) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        if (!emp.name.toLowerCase().includes(q) && 
            !emp.empId.toLowerCase().includes(q) && 
            !emp.email.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [employees, deptFilter, empTypeFilter, searchQuery]);

  const totalCount = summaryBase.length;
  const activeCount = summaryBase.filter(emp => {
    const s = emp.status.toLowerCase();
    return !s.includes('inactive') && !s.includes('resign') && !s.includes('off');
  }).length;
  const inactiveCount = totalCount - activeCount;

  const filteredList = useMemo(() => {
    const today = new Date();
    const curM = today.getMonth();
    const curY = today.getFullYear();

    return employees.filter(emp => {
      const s = emp.status.toLowerCase();
      const isOff = s.includes('resign') || s.includes('off-boarding') || s.includes('off boarding');
      if (isOff) return false;

      if (emp.joinDate && emp.joinDate !== '-') {
        const pDate = parseFlexibleDate(emp.joinDate);
        if (pDate && pDate.getMonth() === curM && pDate.getFullYear() === curY) {
          return false;
        }
      }

      if (deptFilter && emp.dept !== deptFilter) return false;
      if (empTypeFilter && emp.empType.toLowerCase() !== empTypeFilter.toLowerCase()) return false;

      if (statusFilter === 'Active') {
        if (s.includes('inactive') || s.includes('resign') || s.includes('off')) return false;
      } else if (statusFilter === 'Inactive') {
        if (!s.includes('inactive') && !s.includes('resign') && !s.includes('off')) return false;
      }

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        if (!emp.name.toLowerCase().includes(q) && 
            !emp.empId.toLowerCase().includes(q) && 
            !emp.email.toLowerCase().includes(q)) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => a.name.localeCompare(b.name));
  }, [employees, deptFilter, empTypeFilter, statusFilter, searchQuery]);

  const totalPages = Math.ceil(filteredList.length / ITEMS_PER_PAGE) || 1;
  const paginatedEmployees = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredList.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredList, currentPage]);

  const startIndexDisplay = filteredList.length === 0 ? 0 : (currentPage - 1) * ITEMS_PER_PAGE + 1;
  const endIndexDisplay = Math.min(currentPage * ITEMS_PER_PAGE, filteredList.length);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-3.5 sm:p-6 relative">
      {isLoading && (
        <div className="absolute inset-0 bg-white bg-opacity-70 z-20 flex flex-col items-center justify-center rounded-2xl backdrop-blur-sm">
          <svg className="animate-spin h-8 w-8 text-blue-600 mb-2" xmlns="http://www.w3.org/200/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span className="text-xs font-semibold text-blue-600">{t.loadingRec}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap justify-between items-start gap-3 pb-4 border-b border-gray-100 mb-4 sm:mb-5">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-gray-900 leading-tight">
            {t.title}
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            {t.subtitle}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={handleOpenAddModal}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition flex items-center gap-1.5 shadow-sm cursor-pointer active:scale-95"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M12 4v16m8-8H4"></path>
            </svg>
            <span>{t.btnAddEmp}</span>
          </button>

          <button 
            onClick={fetchDirectory} 
            disabled={isLoading}
            className="px-3.5 py-2 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold transition flex items-center gap-2 shadow-sm cursor-pointer active:scale-95 disabled:opacity-50"
            title="Refresh Data"
          >
            <svg className={`w-4 h-4 ${isLoading ? 'animate-spin text-blue-600' : 'text-gray-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path>
            </svg>
            <span>{isLoading ? t.btnLoading : t.btnRefresh}</span>
          </button>
        </div>
      </div>

      {/* Accordion 1: New Employees (This Month) */}
      {newEmployees.length > 0 && (
        <div className="mb-3.5 border-l-4 border-indigo-500 bg-indigo-50/50 rounded-r-xl overflow-hidden shadow-xs">
          <div 
            onClick={() => setShowNewEmp(!showNewEmp)}
            className="w-full flex items-center justify-between p-3 sm:p-4 hover:bg-indigo-100/60 transition cursor-pointer select-none"
          >
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
              </svg>
              <h4 className="font-bold text-indigo-900 text-sm">
                {t.newEmpTitle}
              </h4>
              <span className="bg-indigo-200 text-indigo-800 text-[10px] font-black px-2 py-0.5 rounded-full ml-1">
                {newEmployees.length}
              </span>
            </div>
            <svg className={`w-5 h-5 text-indigo-600 transition-transform duration-200 ${showNewEmp ? 'transform rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path>
            </svg>
          </div>

          {showNewEmp && (
            <div className="p-3 sm:p-4 pt-0 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {newEmployees.map((emp, i) => (
                <div key={i} className="bg-white border border-gray-100 rounded-lg p-2.5 flex items-center justify-between shadow-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <img 
                      src={emp.photo} 
                      alt={emp.name} 
                      className="w-10 h-10 rounded-full object-cover border border-gray-200 bg-gray-50 shrink-0" 
                      onError={(e) => { e.target.src = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png'; }} 
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 break-words whitespace-normal">{emp.name}</p>
                      <p className="text-[11px] text-gray-500 truncate">{emp.jobTitle}</p>
                    </div>
                  </div>
                  <a 
                    href={formatWhatsappUrl(emp.phone)} 
                    target="_blank" 
                    rel="noreferrer" 
                    className="w-8 h-8 rounded-full bg-green-50 flex items-center justify-center text-green-600 hover:bg-green-100 transition shrink-0 ml-2"
                    title={t.chatWa}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"></path>
                    </svg>
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Accordion 2: Resign / Off-Boarding */}
      {offBoardingEmployees.length > 0 && (
        <div className="mb-4 sm:mb-5 border-l-4 border-red-500 bg-red-50/40 rounded-r-xl overflow-hidden shadow-xs">
          <div 
            onClick={() => setShowOffEmp(!showOffEmp)}
            className="w-full flex items-center justify-between p-3 sm:p-4 hover:bg-red-100/60 transition cursor-pointer select-none"
          >
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
              </svg>
              <h4 className="font-bold text-red-900 text-sm">{t.offEmpTitle}</h4>
              <span className="bg-red-200 text-red-800 text-[10px] font-black px-2 py-0.5 rounded-full ml-1">
                {offBoardingEmployees.length}
              </span>
            </div>
            <svg className={`w-5 h-5 text-red-600 transition-transform duration-200 ${showOffEmp ? 'transform rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path>
            </svg>
          </div>

          {showOffEmp && (
            <div className="p-3 sm:p-4 pt-0 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {offBoardingEmployees.map((emp, i) => (
                <div key={i} className="bg-white border border-gray-100 rounded-lg p-2.5 flex items-center justify-between shadow-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <img 
                      src={emp.photo} 
                      alt={emp.name} 
                      className="w-10 h-10 rounded-full object-cover border border-gray-200 bg-gray-50 shrink-0" 
                      onError={(e) => { e.target.src = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png'; }} 
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 break-words whitespace-normal">{emp.name}</p>
                      <p className="text-[11px] text-gray-500 truncate">{emp.jobTitle}</p>
                    </div>
                  </div>
                  <a 
                    href={formatWhatsappUrl(emp.phone)} 
                    target="_blank" 
                    rel="noreferrer" 
                    className="w-8 h-8 rounded-full bg-green-50 flex items-center justify-center text-green-600 hover:bg-green-100 transition shrink-0 ml-2"
                    title={t.chatWa}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"></path>
                    </svg>
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Filter Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 mb-4 sm:mb-5">
        <div>
          <select 
            value={deptFilter} 
            onChange={(e) => setDeptFilter(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none text-gray-700 shadow-xs cursor-pointer"
          >
            <option value="">{t.allDepts}</option>
            {departments.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>

        <div>
          <select 
            value={empTypeFilter} 
            onChange={(e) => setEmpTypeFilter(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none text-gray-700 shadow-xs cursor-pointer"
          >
            <option value="">{t.allTypes}</option>
            {EMPLOYEE_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
          </select>
        </div>

        <div>
          <input 
            type="text" 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchPh}
            className="w-full px-3.5 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none shadow-xs"
          />
        </div>
      </div>

      {/* Summary Tabs */}
      <div className="mb-4 sm:mb-6">
        <div className="flex bg-slate-100 rounded-xl p-1 sm:p-1.5 w-full sm:w-fit gap-1">
          <button
            type="button"
            onClick={() => setStatusFilter('All')}
            className={`flex-1 sm:flex-none whitespace-nowrap px-3 sm:px-4 py-2 sm:py-1.5 rounded-lg text-xs sm:text-sm text-center transition-all cursor-pointer ${
              statusFilter === 'All' 
                ? 'bg-white text-slate-900 font-bold shadow-sm' 
                : 'text-blue-700 font-semibold hover:bg-slate-200/60'
            }`}
          >
            {t.tabTotal} ({totalCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('Active')}
            className={`flex-1 sm:flex-none whitespace-nowrap px-3 sm:px-4 py-2 sm:py-1.5 rounded-lg text-xs sm:text-sm text-center transition-all cursor-pointer ${
              statusFilter === 'Active' 
                ? 'bg-white text-slate-900 font-bold shadow-sm' 
                : 'text-blue-700 font-semibold hover:bg-slate-200/60'
            }`}
          >
            {t.tabActive} ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('Inactive')}
            className={`flex-1 sm:flex-none whitespace-nowrap px-3 sm:px-4 py-2 sm:py-1.5 rounded-lg text-xs sm:text-sm text-center transition-all cursor-pointer ${
              statusFilter === 'Inactive' 
                ? 'bg-white text-slate-900 font-bold shadow-sm' 
                : 'text-blue-700 font-semibold hover:bg-slate-200/60'
            }`}
          >
            {t.tabInactive} ({inactiveCount})
          </button>
        </div>
      </div>

      {/* Grid Kartu Karyawan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {paginatedEmployees.map((emp, idx) => (
          <EmployeeCard key={idx} emp={emp} t={t} />
        ))}

        {filteredList.length === 0 && !isLoading && (
          <div className="col-span-full p-8 text-center text-gray-400 text-sm border border-dashed border-gray-200 rounded-2xl italic">
            {t.noMatch}
          </div>
        )}
      </div>

      {/* Pagination Controls */}
      {filteredList.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between border-t border-gray-100 pt-5 mt-6 gap-3">
          <p className="text-xs text-gray-500 font-medium">
            {t.showing} <span className="font-bold text-gray-800">{startIndexDisplay}</span> - <span className="font-bold text-gray-800">{endIndexDisplay}</span> {t.of} <span className="font-bold text-gray-800">{filteredList.length}</span> {t.empStr}
          </p>

          <div className="flex items-center space-x-1.5">
            <button
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition ${
                currentPage === 1 
                  ? 'bg-gray-100 text-gray-300 cursor-not-allowed' 
                  : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 active:scale-95 shadow-xs cursor-pointer'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" />
              </svg>
              <span>{t.prev}</span>
            </button>

            <div className="flex items-center space-x-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(page => page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1)
                .map((page, idx, arr) => {
                  const prevPage = arr[idx - 1];
                  const showEllipsis = prevPage && page - prevPage > 1;

                  return (
                    <React.Fragment key={page}>
                      {showEllipsis && <span className="px-1 text-xs text-gray-400">...</span>}
                      <button
                        onClick={() => setCurrentPage(page)}
                        className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-xs font-bold transition flex items-center justify-center cursor-pointer ${
                          currentPage === page
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        {page}
                      </button>
                    </React.Fragment>
                  );
                })}
            </div>

            <button
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition ${
                currentPage === totalPages 
                  ? 'bg-gray-100 text-gray-300 cursor-not-allowed' 
                  : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50 active:scale-95 shadow-xs cursor-pointer'
              }`}
            >
              <span>{t.next}</span>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Modal Add Employee */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h4 className="text-base font-bold text-gray-900">{t.modalTitle}</h4>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 transition cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleSaveEmployee} className="p-5 space-y-3.5 max-h-[80vh] overflow-y-auto">
              {formError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">{t.labelName}</label>
                  <input
                    type="text"
                    required
                    value={newEmpForm.name}
                    onChange={(e) => setNewEmpForm({ ...newEmpForm, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">{t.labelEmpId}</label>
                  <input
                    type="text"
                    required
                    value={newEmpForm.empId}
                    onChange={(e) => setNewEmpForm({ ...newEmpForm, empId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">{t.labelDept}</label>
                  <input
                    type="text"
                    list="dept-suggestions"
                    value={newEmpForm.dept}
                    onChange={(e) => setNewEmpForm({ ...newEmpForm, dept: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                  <datalist id="dept-suggestions">
                    {departments.map(d => <option key={d} value={d} />)}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">{t.labelJobTitle}</label>
                  <input
                    type="text"
                    value={newEmpForm.jobTitle}
                    onChange={(e) => setNewEmpForm({ ...newEmpForm, jobTitle: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">{t.labelEmpType}</label>
                  <select
                    value={newEmpForm.empType}
                    onChange={(e) => setNewEmpForm({ ...newEmpForm, empType: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                  >
                    {EMPLOYEE_TYPES.map(type => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">{t.labelStatus}</label>
                  <select
                    value={newEmpForm.status}
                    onChange={(e) => setNewEmpForm({ ...newEmpForm, status: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">{t.labelEmail}</label>
                  <input
                    type="email"
                    value={newEmpForm.workEmail}
                    onChange={(e) => setNewEmpForm({ ...newEmpForm, workEmail: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">{t.labelPhone}</label>
                  <input
                    type="text"
                    value={newEmpForm.phone}
                    onChange={(e) => setNewEmpForm({ ...newEmpForm, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">{t.labelJoinDate}</label>
                <input
                  type="date"
                  value={newEmpForm.joinDate}
                  onChange={(e) => setNewEmpForm({ ...newEmpForm, joinDate: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  disabled={isSaving}
                  className="px-4 py-2 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                  {t.btnCancel}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? t.btnSaving : t.btnSave}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
