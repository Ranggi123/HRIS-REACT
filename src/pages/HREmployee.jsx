import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../lib/supabase';

const TABLE_EMPLOYEES = ['employee_directory', 'employee-directory', 'employee directory', 'Employee Directory', 'employees'];
const EMPLOYEE_TYPES = ['Permanent', 'Contract', 'Daily Worker', 'Intern', 'Outsource'];

// Helper function untuk memformat URL WhatsApp
const formatWhatsappUrl = (phone) => {
  if (!phone || phone === '-') return '#';
  let clean = phone.replace(/[^0-9]/g, '');
  if (clean.startsWith('0')) clean = '62' + clean.slice(1);
  return `https://wa.me/${clean}`;
};

// Helper function untuk memformat tanggal Last Working Date seperti 29/Sep/2026
const formatDisplayDate = (dateVal) => {
  if (!dateVal || dateVal === '-') return '-';
  const str = String(dateVal).trim();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  let dObj = null;
  const mIso = str.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
  const mSlash = str.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);

  if (mIso) {
    dObj = new Date(parseInt(mIso[1], 10), parseInt(mIso[2], 10) - 1, parseInt(mIso[3], 10));
  } else if (mSlash) {
    dObj = new Date(parseInt(mSlash[3], 10), parseInt(mSlash[2], 10) - 1, parseInt(mSlash[1], 10));
  } else {
    const parsed = new Date(str);
    if (!isNaN(parsed.getTime())) dObj = parsed;
  }

  if (dObj && !isNaN(dObj.getTime())) {
    const day = String(dObj.getDate()).padStart(2, '0');
    const month = months[dObj.getMonth()];
    const year = dObj.getFullYear();
    return `${day}/${month}/${year}`;
  }

  return str;
};

const formatColumnLabel = (colName) => {
  return colName
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, char => char.toUpperCase());
};

// Badge Status bergaya tabel/list
const StatusBadge = ({ status }) => {
  const s = (status || '').toLowerCase();
  if (s.includes('resign') || s.includes('off')) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 whitespace-nowrap">
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
        </svg>
        {status}
      </span>
    );
  }
  if (s.includes('inactive')) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 whitespace-nowrap">
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
        {status}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 whitespace-nowrap">
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
      </svg>
      {status || 'Active'}
    </span>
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
    lastWorkingDay: 'Hari Kerja Terakhir:',
    closeStr: 'Tutup',
    openStr: 'Buka',
    allDepts: 'Semua Departemen',
    allTypes: 'Semua Tipe Karyawan',
    searchPh: 'Cari karyawan...',
    tabTotal: 'Total',
    tabActive: 'Aktif',
    tabInactive: 'Tidak Aktif',
    noMatch: 'Tidak ada data karyawan yang cocok.',
    empStr: 'karyawan',
    chatWa: 'Chat via WhatsApp',
    modalTitle: 'Tambah Karyawan Baru',
    modalSubtitle: 'Isi seluruh kolom dari tabel',
    detailModalTitle: 'Detail Lengkap Karyawan',
    editModalTitle: 'Edit Data Karyawan',
    btnEdit: 'Edit',
    btnOffBoarding: 'Off-Boarding',
    btnInactive: 'Inactive',
    offBoardingTitle: 'Proses Off-Boarding Karyawan',
    inactiveTitle: 'Proses Nonaktifkan Karyawan (Inactive)',
    labelPersonalEmail: 'Personal Email',
    labelBpjsTk: 'Have you off-boarded them for BPJS Ketenagakerjaan Status',
    labelBpjsKes: 'Have you off-boarded them for BPJS Kesehatan Status',
    labelServiceCharge: 'Have you paid the last Service charge?',
    labelStatus: 'Status',
    reqEntry: 'This entry is required',
    btnSaveChanges: 'Simpan Perubahan',
    btnCancel: 'Batal',
    btnClose: 'Tutup',
    btnSave: 'Simpan',
    btnSaving: 'Menyimpan...',
    errRequired: 'Mohon isi minimal nama atau ID karyawan.',
    errSave: 'Gagal menyimpan data karyawan: ',
    errUpdate: 'Gagal memperbarui data karyawan: ',
    colEmpId: 'ID Karyawan',
    colPhoto: 'Foto',
    colName: 'Nama',
    colStatus: 'Status',
    colJobTitle: 'Jabatan',
    colEmpType: 'Tipe',
    colEmail: 'Email',
    colPhone: 'Telepon / WA',
    colJoinDate: 'Tgl Bergabung'
  } : {
    loadingRec: 'Loading directory records...',
    title: 'Employee Directory',
    subtitle: 'View list of employees',
    btnRefresh: 'Refresh',
    btnLoading: 'Loading...',
    btnAddEmp: 'Add Employee',
    newEmpTitle: 'New Employees (This Month)',
    offEmpTitle: 'Resign / Off-Boarding',
    lastWorkingDay: 'Last Working Day:',
    closeStr: 'Close',
    openStr: 'Open',
    allDepts: 'All Departments',
    allTypes: 'All Employee Types',
    searchPh: 'Search employee...',
    tabTotal: 'Total',
    tabActive: 'Active',
    tabInactive: 'Inactive',
    noMatch: 'No employee records matched.',
    empStr: 'employees',
    chatWa: 'Chat via WhatsApp',
    modalTitle: 'Add New Employee',
    modalSubtitle: 'Fill all columns from table',
    detailModalTitle: 'Employee Full Details',
    editModalTitle: 'Edit Employee Details',
    btnEdit: 'Edit',
    btnOffBoarding: 'Off-Boarding',
    btnInactive: 'Inactive',
    offBoardingTitle: 'Employee Off-Boarding Process',
    inactiveTitle: 'Set Employee to Inactive',
    labelPersonalEmail: 'Personal Email',
    labelBpjsTk: 'Have you off-boarded them for BPJS Ketenagakerjaan Status',
    labelBpjsKes: 'Have you off-boarded them for BPJS Kesehatan Status',
    labelServiceCharge: 'Have you paid the last Service charge?',
    labelStatus: 'Status',
    reqEntry: 'This entry is required',
    btnSaveChanges: 'Save Changes',
    btnCancel: 'Cancel',
    btnClose: 'Close',
    btnSave: 'Save',
    btnSaving: 'Saving...',
    errRequired: 'Please fill in at least a name or employee ID.',
    errSave: 'Failed to save employee: ',
    errUpdate: 'Failed to update employee: ',
    colEmpId: 'Employee ID',
    colPhoto: 'Photo',
    colName: 'Name',
    colStatus: 'Status',
    colJobTitle: 'Job Title',
    colEmpType: 'Type',
    colEmail: 'Email',
    colPhone: 'Phone / WA',
    colJoinDate: 'Join Date'
  };

  const [employees, setEmployees] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [activeTableName, setActiveTableName] = useState('employee_directory');
  const [tableColumns, setTableColumns] = useState([]);

  const [deptFilter, setDeptFilter] = useState('');
  const [empTypeFilter, setEmpTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('Active');
  const [searchQuery, setSearchQuery] = useState('');

  // State collapse/expand per grup Departemen
  const [collapsedDepts, setCollapsedDepts] = useState({});

  const [showNewEmp, setShowNewEmp] = useState(true);
  const [showOffEmp, setShowOffEmp] = useState(true);

  // State untuk Modal Detail & Edit Karyawan (muncul saat baris diklik, tertutup saat klik luar)
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [isEditingDetail, setIsEditingDetail] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [isUpdating, setIsUpdating] = useState(false);
  const [editError, setEditError] = useState('');

  // State untuk form transisi status (Off-Boarding / Inactive)
  const [statusModalMode, setStatusModalMode] = useState(null); // 'Off-Boarding' | 'Inactive' | null
  const [statusForm, setStatusForm] = useState({
    personalEmail: '',
    bpjsTk: '',
    bpjsKes: '',
    serviceCharge: '',
    status: 'Off-Boarding'
  });
  const [statusTouched, setStatusTouched] = useState(false);

  // State untuk Modal Add Employee
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [dynamicForm, setDynamicForm] = useState({});

  const handleSelectEmployee = (emp) => {
    setSelectedEmployee(emp);
    setIsEditingDetail(false);
    setStatusModalMode(null);
    setStatusTouched(false);
    setEditError('');
    setEditForm(emp?.raw ? { ...emp.raw } : {});
  };

  const handleCloseDetailModal = () => {
    if (isUpdating) return;
    setSelectedEmployee(null);
    setIsEditingDetail(false);
    setStatusModalMode(null);
    setStatusTouched(false);
    setEditError('');
  };

  const handleOpenStatusWorkflow = (targetMode) => {
    if (!selectedEmployee) return;
    setEditError('');
    setIsEditingDetail(false);
    setStatusTouched(false);
    const rawObj = selectedEmployee.raw || {};
    const existingPersonalEmail = getPropCaseInsensitive(
      rawObj,
      ['Personal Email', 'personal_email', 'personalemail', 'email', 'Email'],
      selectedEmployee.email !== '-' ? selectedEmployee.email : ''
    );
    const existingBpjsTk = getPropCaseInsensitive(
      rawObj,
      [
        'Have you off-boarded them for BPJS Ketenagakerjaan Status',
        'bpjs_ketenagakerjaan_status',
        'bpjs_tk_status',
        'bpjs_ketenagakerjaan'
      ],
      ''
    );
    const existingBpjsKes = getPropCaseInsensitive(
      rawObj,
      [
        'Have you off-boarded them for BPJS Kesehatan Status',
        'bpjs_kesehatan_status',
        'bpjs_kes_status',
        'bpjs_kesehatan'
      ],
      ''
    );
    const existingServiceCharge = getPropCaseInsensitive(
      rawObj,
      [
        'Have you paid the last Service charge?',
        'Have you paid the last Service charge',
        'paid_last_service_charge',
        'service_charge_paid',
        'last_service_charge'
      ],
      ''
    );

    setStatusForm({
      personalEmail: existingPersonalEmail,
      bpjsTk: existingBpjsTk === 'Yes' || existingBpjsTk === 'No' ? existingBpjsTk : '',
      bpjsKes: existingBpjsKes === 'Yes' || existingBpjsKes === 'No' ? existingBpjsKes : '',
      serviceCharge: existingServiceCharge === 'Yes' || existingServiceCharge === 'No' ? existingServiceCharge : '',
      status: targetMode
    });
    setStatusModalMode(targetMode);
  };

  const handleSaveStatusWorkflow = async (e) => {
    e.preventDefault();
    if (!selectedEmployee || !statusModalMode) return;
    setStatusTouched(true);

    if (
      !statusForm.personalEmail.trim() ||
      !statusForm.bpjsTk ||
      !statusForm.bpjsKes ||
      !statusForm.serviceCharge ||
      !statusForm.status
    ) {
      return;
    }

    setIsUpdating(true);
    setEditError('');

    try {
      const rawObj = selectedEmployee.raw || {};
      const allKeys = Object.keys(rawObj);
      const resolveExistingKey = (candidates) => {
        for (const cand of candidates) {
          const normCand = cand.toLowerCase().replace(/[^a-z0-9]/g, '');
          const found = allKeys.find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === normCand);
          if (found) return found;
        }
        return null;
      };

      const payload = {};

      const personalEmailKey = resolveExistingKey(['Personal Email', 'personal_email', 'personalemail']);
      if (personalEmailKey) payload[personalEmailKey] = statusForm.personalEmail.trim();

      const bpjsTkKey = resolveExistingKey([
        'Have you off-boarded them for BPJS Ketenagakerjaan Status',
        'bpjs_ketenagakerjaan_status',
        'bpjs_tk_status',
        'bpjs_ketenagakerjaan'
      ]);
      if (bpjsTkKey) payload[bpjsTkKey] = statusForm.bpjsTk;

      const bpjsKesKey = resolveExistingKey([
        'Have you off-boarded them for BPJS Kesehatan Status',
        'bpjs_kesehatan_status',
        'bpjs_kes_status',
        'bpjs_kesehatan'
      ]);
      if (bpjsKesKey) payload[bpjsKesKey] = statusForm.bpjsKes;

      const serviceChargeKey = resolveExistingKey([
        'Have you paid the last Service charge?',
        'Have you paid the last Service charge',
        'paid_last_service_charge',
        'service_charge_paid',
        'last_service_charge'
      ]);
      if (serviceChargeKey) payload[serviceChargeKey] = statusForm.serviceCharge;

      const statusKey = resolveExistingKey(['status', 'Status', 'STATUS']) || 'status';
      payload[statusKey] = statusForm.status;

      const idKey = allKeys.find(k => k.toLowerCase() === 'id');
      const empIdKey = allKeys.find(k => ['employeeid', 'employee_id', 'employee id'].includes(k.toLowerCase()));
      const emailKey = allKeys.find(k => ['email', 'work_email', 'work email', 'employeeworkemail'].includes(k.toLowerCase().replace(/[\s_-]/g, '')));

      let query = supabase.from(activeTableName).update(payload);

      if (idKey && rawObj[idKey] !== null && rawObj[idKey] !== undefined && String(rawObj[idKey]).trim() !== '') {
        query = query.eq(idKey, rawObj[idKey]);
      } else if (empIdKey && rawObj[empIdKey] !== null && rawObj[empIdKey] !== undefined && String(rawObj[empIdKey]).trim() !== '') {
        query = query.eq(empIdKey, rawObj[empIdKey]);
      } else if (emailKey && rawObj[emailKey] !== null && rawObj[emailKey] !== undefined && String(rawObj[emailKey]).trim() !== '') {
        query = query.eq(emailKey, rawObj[emailKey]);
      } else {
        const matchEntries = Object.entries(rawObj).filter(([k, v]) => v !== null && v !== undefined && String(v).trim() !== '').slice(0, 3);
        matchEntries.forEach(([k, v]) => {
          query = query.eq(k, v);
        });
      }

      const { error } = await query;
      if (error) throw error;

      setStatusModalMode(null);
      setSelectedEmployee(null);
      await fetchDirectory();
    } catch (err) {
      setEditError(t.errUpdate + (err.message || 'Unknown error'));
    } finally {
      setIsUpdating(false);
    }
  };

  const handleStartEditDetail = () => {
    setEditError('');
    const initialEdit = {};
    const sourceObj = selectedEmployee?.raw || {};
    const colsToUse = tableColumns.length > 0 ? tableColumns : Object.keys(sourceObj);

    colsToUse.forEach((col) => {
      const val = sourceObj[col];
      const inputType = getFieldInputType(col);
      if (inputType === 'date' && val) {
        const parsed = parseFlexibleDate(val);
        if (parsed && !isNaN(parsed.getTime())) {
          const y = parsed.getFullYear();
          const m = String(parsed.getMonth() + 1).padStart(2, '0');
          const d = String(parsed.getDate()).padStart(2, '0');
          initialEdit[col] = `${y}-${m}-${d}`;
        } else {
          initialEdit[col] = String(val);
        }
      } else {
        initialEdit[col] = val !== null && val !== undefined ? String(val) : '';
      }
    });

    setEditForm(initialEdit);
    setIsEditingDetail(true);
  };

  const handleUpdateEmployee = async (e) => {
    e.preventDefault();
    if (!selectedEmployee) return;
    setIsUpdating(true);
    setEditError('');

    try {
      const rawObj = selectedEmployee.raw || {};
      const payload = {};

      editableColumns.forEach((col) => {
        if (Object.prototype.hasOwnProperty.call(editForm, col)) {
          const val = editForm[col];
          payload[col] = typeof val === 'string' ? (val.trim() === '' ? null : val.trim()) : val;
        }
      });

      // Tentukan kunci identifikasi baris di Supabase (prioritas: id -> employee_id -> email -> fallback match)
      const allKeys = Object.keys(rawObj);
      const idKey = allKeys.find(k => k.toLowerCase() === 'id');
      const empIdKey = allKeys.find(k => ['employeeid', 'employee_id', 'employee id'].includes(k.toLowerCase()));
      const emailKey = allKeys.find(k => ['email', 'work_email', 'work email', 'employeeworkemail'].includes(k.toLowerCase().replace(/[\s_-]/g, '')));

      let query = supabase.from(activeTableName).update(payload);

      if (idKey && rawObj[idKey] !== null && rawObj[idKey] !== undefined && String(rawObj[idKey]).trim() !== '') {
        query = query.eq(idKey, rawObj[idKey]);
      } else if (empIdKey && rawObj[empIdKey] !== null && rawObj[empIdKey] !== undefined && String(rawObj[empIdKey]).trim() !== '') {
        query = query.eq(empIdKey, rawObj[empIdKey]);
      } else if (emailKey && rawObj[emailKey] !== null && rawObj[emailKey] !== undefined && String(rawObj[emailKey]).trim() !== '') {
        query = query.eq(emailKey, rawObj[emailKey]);
      } else {
        // Fallback: cocokkan beberapa kolom non-null yang ada
        const matchEntries = Object.entries(rawObj).filter(([k, v]) => v !== null && v !== undefined && String(v).trim() !== '').slice(0, 3);
        matchEntries.forEach(([k, v]) => {
          query = query.eq(k, v);
        });
      }

      const { error } = await query;
      if (error) throw error;

      setIsEditingDetail(false);
      setSelectedEmployee(null);
      await fetchDirectory();
    } catch (err) {
      setEditError(t.errUpdate + (err.message || 'Unknown error'));
    } finally {
      setIsUpdating(false);
    }
  };

  // Tutup modal detail / add saat tombol Escape ditekan
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (selectedEmployee && !isUpdating) handleCloseDetailModal();
        if (isAddModalOpen && !isSaving) setIsAddModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedEmployee, isAddModalOpen, isSaving, isUpdating]);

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
        const allColSet = new Set();
        rawData.forEach(row => {
          Object.keys(row).forEach(k => allColSet.add(k));
        });
        setTableColumns(Array.from(allColSet));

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
          const lastWorkingDate = getPropCaseInsensitive(emp, ['Last Working Date', 'last_working_date', 'last working date', 'lastworkingdate', 'Last Working Day', 'last_working_day'], '');

          return { name, dept, jobTitle, empId, empType, email, workEmail, phone, status, photo, comp, joinDate, lastWorkingDate, raw: emp };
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

  const editableColumns = useMemo(() => {
    const fallbackCols = [
      'employee_id', 'name', 'department', 'job_title', 'employee_type',
      'email', 'work_email', 'phone_number', 'join_date', 'Last Working Date',
      'status', 'company', 'link'
    ];
    const sourceCols = tableColumns.length > 0 ? tableColumns : fallbackCols;
    return sourceCols.filter(col => {
      const norm = col.toLowerCase().replace(/[\s_-]/g, '');
      if (norm === 'createdat' || norm === 'updatedat' || norm === 'uuid') return false;
      if (norm === 'id') {
        const sampleVal = employees[0]?.raw?.[col];
        if (typeof sampleVal === 'number') return false;
      }
      return true;
    });
  }, [tableColumns, employees]);

  const handleOpenAddModal = () => {
    setFormError('');
    const rawUserCompany = getPropCaseInsensitive(currentUser, ['company', 'Company Name', 'companyuid'], '');
    const initialValues = {};

    editableColumns.forEach(col => {
      const norm = col.toLowerCase().replace(/[\s_-]/g, '');
      if (norm === 'status') {
        initialValues[col] = 'Active';
      } else if (norm.includes('employeetype') || norm === 'type' || norm.includes('employmenttype')) {
        initialValues[col] = 'Permanent';
      } else if (norm === 'company' || norm === 'companyname' || norm === 'companyuid') {
        initialValues[col] = rawUserCompany;
      } else if (norm.includes('joindate') || norm.includes('dateofjoining')) {
        initialValues[col] = new Date().toISOString().split('T')[0];
      } else {
        initialValues[col] = '';
      }
    });

    setDynamicForm(initialValues);
    setIsAddModalOpen(true);
  };

  const handleSaveEmployee = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    setFormError('');

    try {
      const payload = {};
      let hasAnyValue = false;

      Object.entries(dynamicForm).forEach(([key, val]) => {
        if (val !== '' && val !== null && val !== undefined) {
          payload[key] = typeof val === 'string' ? val.trim() : val;
          hasAnyValue = true;
        }
      });

      if (!hasAnyValue) {
        setFormError(t.errRequired);
        setIsSaving(false);
        return;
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

  const getFieldInputType = (colName) => {
    const norm = colName.toLowerCase().replace(/[\s_-]/g, '');
    if (norm.includes('date') || norm.includes('dob') || norm.includes('birth')) return 'date';
    if (norm.includes('email')) return 'email';
    return 'text';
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
            !emp.email.toLowerCase().includes(q) &&
            !emp.jobTitle.toLowerCase().includes(q)) {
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

  // Daftar utama (tampilan list ke bawah)
  const filteredList = useMemo(() => {
    return employees.filter(emp => {
      const s = emp.status.toLowerCase();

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
            !emp.email.toLowerCase().includes(q) &&
            !emp.jobTitle.toLowerCase().includes(q)) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => a.dept.localeCompare(b.dept) || a.name.localeCompare(b.name));
  }, [employees, deptFilter, empTypeFilter, statusFilter, searchQuery]);

  // Kelompokkan list berdasarkan Departemen seperti gambar 2
  const groupedByDept = useMemo(() => {
    const groups = {};
    filteredList.forEach(emp => {
      const key = emp.dept || 'General';
      if (!groups[key]) groups[key] = [];
      groups[key].push(emp);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredList]);

  const toggleDeptGroup = (deptName) => {
    setCollapsedDepts(prev => ({
      ...prev,
      [deptName]: !prev[deptName]
    }));
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-3.5 sm:p-6 relative">
      {isLoading && (
        <div className="absolute inset-0 bg-white bg-opacity-70 z-20 flex flex-col items-center justify-center rounded-2xl backdrop-blur-sm">
          <svg className="animate-spin h-8 w-8 text-blue-600 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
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
                <div 
                  key={i} 
                  onClick={() => handleSelectEmployee(emp)}
                  className="bg-white border border-gray-100 rounded-lg p-2.5 flex items-center justify-between shadow-xs hover:border-indigo-200 cursor-pointer transition"
                >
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
                    onClick={(e) => e.stopPropagation()}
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
            <span className="text-xs font-semibold text-red-600 hover:text-red-700">
              {showOffEmp ? t.closeStr : t.openStr}
            </span>
          </div>

          {showOffEmp && (
            <div className="p-3 sm:p-4 pt-0 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {offBoardingEmployees.map((emp, i) => (
                <div 
                  key={i} 
                  onClick={() => handleSelectEmployee(emp)}
                  className="bg-white border border-red-100/80 rounded-2xl p-3.5 flex items-center justify-between shadow-xs hover:border-red-300 cursor-pointer transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img 
                      src={emp.photo} 
                      alt={emp.name} 
                      className="w-12 h-12 rounded-full object-cover border border-gray-200 bg-gray-50 shrink-0" 
                      onError={(e) => { e.target.src = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png'; }} 
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-gray-900 truncate" title={emp.name}>
                        {emp.name}
                      </p>
                      <p className="text-xs text-gray-500 truncate mb-2" title={emp.jobTitle}>
                        {emp.jobTitle}
                      </p>

                      {/* Badge Last Working Day */}
                      <div className="bg-rose-50/90 border border-rose-100 rounded-xl px-2.5 py-1.5 flex items-center gap-2 w-fit">
                        <svg className="w-4 h-4 text-rose-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                        </svg>
                        <div className="text-[11px] leading-tight">
                          <p className="text-rose-600 font-medium">{t.lastWorkingDay}</p>
                          <p className="text-rose-700 font-bold mt-0.5">
                            {formatDisplayDate(emp.lastWorkingDate)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <a 
                    href={formatWhatsappUrl(emp.phone)} 
                    target="_blank" 
                    rel="noreferrer" 
                    onClick={(e) => e.stopPropagation()}
                    className="w-9 h-9 rounded-full bg-green-50 flex items-center justify-center text-green-600 hover:bg-green-100 transition shrink-0 ml-2"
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
      <div className="mb-4 sm:mb-5 flex flex-wrap items-center justify-between gap-3">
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

        <p className="text-xs text-gray-500 font-medium">
          Total: <span className="font-bold text-gray-800">{filteredList.length}</span> {t.empStr}
        </p>
      </div>

      {/* Model List Ke Bawah (Dikelompokkan per Departemen seperti gambar 2) */}
      <div className="border border-gray-200 rounded-2xl overflow-hidden bg-white">
        {groupedByDept.length === 0 && !isLoading ? (
          <div className="p-8 text-center text-gray-400 text-sm italic">
            {t.noMatch}
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {groupedByDept.map(([deptName, deptEmployees]) => {
              const isCollapsed = !!collapsedDepts[deptName];

              return (
                <div key={deptName} className="bg-white">
                  {/* Department Group Header */}
                  <div
                    onClick={() => toggleDeptGroup(deptName)}
                    className="flex items-center gap-2 px-3.5 py-2.5 bg-slate-50/90 hover:bg-slate-100/80 transition cursor-pointer select-none border-b border-gray-100"
                  >
                    <svg
                      className={`w-3.5 h-3.5 text-gray-500 transition-transform duration-150 ${isCollapsed ? '-rotate-90' : ''}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                    </svg>
                    <span className="text-xs sm:text-sm font-bold text-gray-800">{deptName}</span>
                    <span className="bg-slate-200/80 text-slate-700 text-[11px] font-bold px-2 py-0.5 rounded-md">
                      {deptEmployees.length}
                    </span>
                  </div>

                  {/* Rows List */}
                  {!isCollapsed && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-gray-100 text-[11px] font-semibold text-gray-400 uppercase tracking-wider bg-white">
                            <th className="py-2 pl-4 pr-2 w-32">{t.colEmpId}</th>
                            <th className="py-2 px-2 w-12">{t.colPhoto}</th>
                            <th className="py-2 px-3 min-w-[180px]">{t.colName}</th>
                            <th className="py-2 px-3 w-28">{t.colStatus}</th>
                            <th className="py-2 px-3 min-w-[170px]">{t.colJobTitle}</th>
                            <th className="py-2 px-3 w-28">{t.colEmpType}</th>
                            <th className="py-2 px-3 min-w-[190px]">{t.colEmail}</th>
                            <th className="py-2 px-3 min-w-[130px]">{t.colPhone}</th>
                            <th className="py-2 pl-3 pr-4 w-28">{t.colJoinDate}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-xs">
                          {deptEmployees.map((emp, idx) => {
                            const initials = emp.name ? emp.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase() : '?';

                            return (
                              <tr
                                key={`${emp.empId}-${idx}`}
                                onClick={() => handleSelectEmployee(emp)}
                                className="hover:bg-blue-50/50 transition-colors cursor-pointer group"
                              >
                                {/* Employee ID */}
                                <td className="py-2 pl-4 pr-2 font-mono text-[11px] text-gray-600 whitespace-nowrap">
                                  {emp.empId}
                                </td>

                                {/* Avatar Photo */}
                                <td className="py-1.5 px-2">
                                  <img
                                    src={emp.photo}
                                    alt={emp.name}
                                    className="w-8 h-8 rounded object-cover border border-gray-200 bg-gray-50 shrink-0"
                                    onError={(e) => {
                                      e.target.onerror = null;
                                      e.target.src = `https://ui-avatars.com/api/?name=${initials}&background=e0e7ff&color=4f46e5&bold=true`;
                                    }}
                                  />
                                </td>

                                {/* Name */}
                                <td className="py-2 px-3 font-semibold text-gray-800 whitespace-nowrap">
                                  {emp.name}
                                </td>

                                {/* Status */}
                                <td className="py-2 px-3 whitespace-nowrap">
                                  <StatusBadge status={emp.status} />
                                </td>

                                {/* Job Title */}
                                <td className="py-2 px-3 text-gray-700 whitespace-nowrap">
                                  {emp.jobTitle}
                                </td>

                                {/* Employee Type */}
                                <td className="py-2 px-3 whitespace-nowrap">
                                  {emp.empType && emp.empType !== '-' ? (
                                    <span className="text-[11px] font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                                      {emp.empType}
                                    </span>
                                  ) : (
                                    <span className="text-gray-400">-</span>
                                  )}
                                </td>

                                {/* Work Email */}
                                <td className="py-2 px-3 text-gray-600 whitespace-nowrap">
                                  {emp.workEmail}
                                </td>

                                {/* Phone / WhatsApp */}
                                <td className="py-2 px-3 whitespace-nowrap">
                                  {emp.phone && emp.phone !== '-' ? (
                                    <a
                                      href={formatWhatsappUrl(emp.phone)}
                                      target="_blank"
                                      rel="noreferrer"
                                      onClick={(e) => e.stopPropagation()}
                                      className="inline-flex items-center gap-1.5 text-gray-600 hover:text-green-600 font-medium transition-colors"
                                      title={t.chatWa}
                                    >
                                      <span>{emp.phone}</span>
                                    </a>
                                  ) : (
                                    <span className="text-gray-400">-</span>
                                  )}
                                </td>

                                {/* Join Date */}
                                <td className="py-2 pl-3 pr-4 text-gray-600 whitespace-nowrap">
                                  {formatDisplayDate(emp.joinDate)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Detail & Edit Lengkap Karyawan (Muncul saat baris diklik, tertutup saat klik luar / backdrop) */}
      {selectedEmployee && (() => {
        const currentEmpStatusLower = (selectedEmployee.status || '').trim().toLowerCase();
        const isCurrentlyActive = currentEmpStatusLower === 'active';
        const isCurrentlyOffBoarding = currentEmpStatusLower === 'off-boarding' || currentEmpStatusLower === 'off boarding';

        return (
          <div
            onClick={handleCloseDetailModal}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-3xl overflow-hidden"
            >
              {/* Modal Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-gray-100 bg-slate-50/70">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={selectedEmployee.photo}
                    alt={selectedEmployee.name}
                    className="w-12 h-12 rounded-full object-cover border-2 border-white shadow-xs bg-gray-100 shrink-0"
                    onError={(e) => {
                      e.target.src = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png';
                    }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-base font-bold text-gray-900 truncate">
                        {selectedEmployee.name}
                      </h4>
                      <StatusBadge status={selectedEmployee.status} />
                    </div>
                    <p className="text-xs text-gray-500 truncate mt-0.5">
                      {selectedEmployee.jobTitle} • {selectedEmployee.dept} ({selectedEmployee.empId})
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!isEditingDetail && !statusModalMode && (
                    <>
                      {/* Tombol Off-Boarding muncul jika status Active */}
                      {isCurrentlyActive && (
                        <button
                          type="button"
                          onClick={() => handleOpenStatusWorkflow('Off-Boarding')}
                          className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-semibold transition inline-flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                          </svg>
                          <span>{t.btnOffBoarding}</span>
                        </button>
                      )}

                      {/* Tombol Inactive muncul jika status Off-Boarding */}
                      {isCurrentlyOffBoarding && (
                        <button
                          type="button"
                          onClick={() => handleOpenStatusWorkflow('Inactive')}
                          className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold transition inline-flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                          </svg>
                          <span>{t.btnInactive}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleStartEditDetail}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition inline-flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                        <span>{t.btnEdit}</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={handleCloseDetailModal}
                    disabled={isUpdating}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition cursor-pointer disabled:opacity-50"
                    title={t.btnClose}
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              {statusModalMode ? (
                /* Form Edit Off-Boarding / Inactive sesuai gambar referensi */
                <form onSubmit={handleSaveStatusWorkflow}>
                  <div className="p-6 max-h-[68vh] overflow-y-auto space-y-5">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                      {statusModalMode === 'Off-Boarding' ? t.offBoardingTitle : t.inactiveTitle}
                    </p>

                    {editError && (
                      <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                        {editError}
                      </div>
                    )}

                    {/* Row 1: Personal Email* */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 items-start sm:items-center">
                      <label className="sm:col-span-4 text-xs sm:text-sm font-medium text-gray-600">
                        {t.labelPersonalEmail}<span className="text-blue-500 ml-0.5">*</span>
                      </label>
                      <div className="sm:col-span-8">
                        <input
                          type="email"
                          value={statusForm.personalEmail}
                          onChange={(e) => setStatusForm({ ...statusForm, personalEmail: e.target.value })}
                          placeholder="name@gmail.com"
                          className={`w-full px-3.5 py-2.5 border rounded-lg text-xs sm:text-sm outline-none transition ${
                            statusTouched && !statusForm.personalEmail.trim()
                              ? 'border-red-400 focus:ring-2 focus:ring-red-200'
                              : 'border-gray-300 focus:ring-2 focus:ring-blue-500 text-gray-800'
                          }`}
                        />
                        {statusTouched && !statusForm.personalEmail.trim() && (
                          <p className="mt-1.5 text-xs text-red-500 flex items-center gap-1.5">
                            <span className="w-4 h-4 rounded-full border border-red-500 inline-flex items-center justify-center text-[10px] font-bold">!</span>
                            <span>{t.reqEntry}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Row 2: Have you off-boarded them for BPJS Ketenagakerjaan Status* */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 items-start">
                      <label className="sm:col-span-4 text-xs sm:text-sm font-medium text-gray-600 leading-snug pt-1">
                        {t.labelBpjsTk}<span className="text-blue-500 ml-0.5">*</span>
                      </label>
                      <div className="sm:col-span-8">
                        <div className="grid grid-cols-2 gap-2.5">
                          {['No', 'Yes'].map((opt) => {
                            const isSelected = statusForm.bpjsTk === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => setStatusForm({ ...statusForm, bpjsTk: opt })}
                                className={`py-2.5 px-4 rounded-lg border text-xs sm:text-sm font-medium transition cursor-pointer ${
                                  isSelected
                                    ? 'bg-blue-50 border-blue-600 text-blue-700 font-semibold shadow-2xs'
                                    : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {statusTouched && !statusForm.bpjsTk && (
                          <p className="mt-1.5 text-xs text-red-500 flex items-center gap-1.5">
                            <span className="w-4 h-4 rounded-full border border-red-500 inline-flex items-center justify-center text-[10px] font-bold">!</span>
                            <span>{t.reqEntry}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Row 3: Have you off-boarded them for BPJS Kesehatan Status* */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 items-start">
                      <label className="sm:col-span-4 text-xs sm:text-sm font-medium text-gray-600 leading-snug pt-1">
                        {t.labelBpjsKes}<span className="text-blue-500 ml-0.5">*</span>
                      </label>
                      <div className="sm:col-span-8">
                        <div className="grid grid-cols-2 gap-2.5">
                          {['No', 'Yes'].map((opt) => {
                            const isSelected = statusForm.bpjsKes === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => setStatusForm({ ...statusForm, bpjsKes: opt })}
                                className={`py-2.5 px-4 rounded-lg border text-xs sm:text-sm font-medium transition cursor-pointer ${
                                  isSelected
                                    ? 'bg-blue-50 border-blue-600 text-blue-700 font-semibold shadow-2xs'
                                    : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {statusTouched && !statusForm.bpjsKes && (
                          <p className="mt-1.5 text-xs text-red-500 flex items-center gap-1.5">
                            <span className="w-4 h-4 rounded-full border border-red-500 inline-flex items-center justify-center text-[10px] font-bold">!</span>
                            <span>{t.reqEntry}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Row 4: Have you paid the last Service charge?* */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 items-start">
                      <label className="sm:col-span-4 text-xs sm:text-sm font-medium text-gray-600 leading-snug pt-1">
                        {t.labelServiceCharge}<span className="text-blue-500 ml-0.5">*</span>
                      </label>
                      <div className="sm:col-span-8">
                        <div className="grid grid-cols-2 gap-2.5">
                          {['No', 'Yes'].map((opt) => {
                            const isSelected = statusForm.serviceCharge === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => setStatusForm({ ...statusForm, serviceCharge: opt })}
                                className={`py-2.5 px-4 rounded-lg border text-xs sm:text-sm font-medium transition cursor-pointer ${
                                  isSelected
                                    ? 'bg-blue-50 border-blue-600 text-blue-700 font-semibold shadow-2xs'
                                    : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {statusTouched && !statusForm.serviceCharge && (
                          <p className="mt-1.5 text-xs text-red-500 flex items-center gap-1.5">
                            <span className="w-4 h-4 rounded-full border border-red-500 inline-flex items-center justify-center text-[10px] font-bold">!</span>
                            <span>{t.reqEntry}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Row 5: Status* */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 items-start sm:items-center">
                      <label className="sm:col-span-4 text-xs sm:text-sm font-medium text-gray-600">
                        {t.labelStatus}<span className="text-blue-500 ml-0.5">*</span>
                      </label>
                      <div className="sm:col-span-8 relative">
                        <div className="relative flex items-center">
                          <span className="absolute left-3.5 text-gray-700 pointer-events-none">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                            </svg>
                          </span>
                          <select
                            value={statusForm.status}
                            onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })}
                            className="w-full pl-10 pr-8 py-2.5 bg-white border border-gray-300 rounded-lg text-xs sm:text-sm font-semibold text-sky-600 focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                          >
                            <option value="Off-Boarding">Off-Boarding</option>
                            <option value="Inactive">Inactive</option>
                            <option value="Active">Active</option>
                            <option value="Resign">Resign</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Footer Form Off-Boarding / Inactive */}
                  <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-gray-100 bg-gray-50/50">
                    <button
                      type="button"
                      onClick={() => {
                        setStatusModalMode(null);
                        setStatusTouched(false);
                        setEditError('');
                      }}
                      disabled={isUpdating}
                      className="px-4 py-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                    >
                      {t.btnCancel}
                    </button>
                    <button
                      type="submit"
                      disabled={isUpdating}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer disabled:opacity-50"
                    >
                      {isUpdating ? t.btnSaving : t.btnSave}
                    </button>
                  </div>
                </form>
              ) : isEditingDetail ? (
                <form onSubmit={handleUpdateEmployee}>
                  <div className="p-5 max-h-[68vh] overflow-y-auto space-y-3.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
                        {t.editModalTitle}
                      </p>
                    </div>

                    {editError && (
                      <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                        {editError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {editableColumns.map((col) => {
                        const norm = col.toLowerCase().replace(/[\s_-]/g, '');
                        const labelText = formatColumnLabel(col);
                        const inputType = getFieldInputType(col);

                        if (norm.includes('employeetype') || norm === 'type' || norm.includes('employmenttype')) {
                          return (
                            <div key={col}>
                              <label className="block text-[11px] font-semibold text-gray-600 mb-1" title={col}>
                                {labelText}
                              </label>
                              <select
                                value={editForm[col] ?? ''}
                                onChange={(e) => setEditForm({ ...editForm, [col]: e.target.value })}
                                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                              >
                                <option value="">-- Pilih --</option>
                                {EMPLOYEE_TYPES.map(type => (
                                  <option key={type} value={type}>{type}</option>
                                ))}
                              </select>
                            </div>
                          );
                        }

                        if (norm === 'status') {
                          return (
                            <div key={col}>
                              <label className="block text-[11px] font-semibold text-gray-600 mb-1" title={col}>
                                {labelText}
                              </label>
                              <select
                                value={editForm[col] ?? 'Active'}
                                onChange={(e) => setEditForm({ ...editForm, [col]: e.target.value })}
                                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                              >
                                <option value="Active">Active</option>
                                <option value="Inactive">Inactive</option>
                                <option value="Resign">Resign</option>
                                <option value="Off-Boarding">Off-Boarding</option>
                              </select>
                            </div>
                          );
                        }

                        if (norm === 'department' || norm === 'dept') {
                          return (
                            <div key={col}>
                              <label className="block text-[11px] font-semibold text-gray-600 mb-1" title={col}>
                                {labelText}
                              </label>
                              <input
                                type="text"
                                list="dept-suggestions-edit"
                                value={editForm[col] ?? ''}
                                onChange={(e) => setEditForm({ ...editForm, [col]: e.target.value })}
                                className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                              />
                              <datalist id="dept-suggestions-edit">
                                {departments.map(d => <option key={d} value={d} />)}
                              </datalist>
                            </div>
                          );
                        }

                        return (
                          <div key={col}>
                            <label className="block text-[11px] font-semibold text-gray-600 mb-1 truncate" title={col}>
                              {labelText}
                            </label>
                            <input
                              type={inputType}
                              value={editForm[col] ?? ''}
                              onChange={(e) => setEditForm({ ...editForm, [col]: e.target.value })}
                              placeholder={col}
                              className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Edit Footer */}
                  <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-gray-100 bg-gray-50/50">
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingDetail(false);
                        setEditError('');
                      }}
                      disabled={isUpdating}
                      className="px-4 py-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                    >
                      {t.btnCancel}
                    </button>
                    <button
                      type="submit"
                      disabled={isUpdating}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer disabled:opacity-50"
                    >
                      {isUpdating ? t.btnSaving : t.btnSaveChanges}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  {/* Semua Kolom Detail dari Database */}
                  <div className="p-5 max-h-[68vh] overflow-y-auto">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">
                      {t.detailModalTitle}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {Object.entries(selectedEmployee.raw || {}).map(([colKey, colVal]) => {
                        const displayVal = colVal !== null && colVal !== undefined && String(colVal).trim() !== ''
                          ? String(colVal)
                          : '-';

                        return (
                          <div
                            key={colKey}
                            className="p-3 rounded-xl bg-gray-50/80 border border-gray-100 flex flex-col justify-between"
                          >
                            <span className="text-[11px] font-semibold text-gray-500 mb-1" title={colKey}>
                              {formatColumnLabel(colKey)}
                            </span>
                            <span className="text-xs font-bold text-gray-800 break-words">
                              {displayVal}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Modal Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-gray-100 bg-gray-50/50">
                    {selectedEmployee.phone && selectedEmployee.phone !== '-' ? (
                      <a
                        href={formatWhatsappUrl(selectedEmployee.phone)}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition inline-flex items-center gap-1.5 shadow-xs"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                        </svg>
                        <span>{t.chatWa} ({selectedEmployee.phone})</span>
                      </a>
                    ) : <div />}

                    <div className="flex items-center gap-2">
                      {isCurrentlyActive && (
                        <button
                          type="button"
                          onClick={() => handleOpenStatusWorkflow('Off-Boarding')}
                          className="px-3.5 py-2 bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-700 rounded-xl text-xs font-semibold transition inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>{t.btnOffBoarding}</span>
                        </button>
                      )}

                      {isCurrentlyOffBoarding && (
                        <button
                          type="button"
                          onClick={() => handleOpenStatusWorkflow('Inactive')}
                          className="px-3.5 py-2 bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 rounded-xl text-xs font-semibold transition inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>{t.btnInactive}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleStartEditDetail}
                        className="px-4 py-2 bg-blue-50 border border-blue-200 hover:bg-blue-100 text-blue-700 rounded-xl text-xs font-semibold transition inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                        <span>{t.btnEdit}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleCloseDetailModal}
                        className="px-4 py-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold transition cursor-pointer"
                      >
                        {t.btnClose}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })()}

      {/* Modal Add Employee - Menampilkan Semua Kolom dari employee_directory */}
      {isAddModalOpen && (
        <div 
          onClick={() => !isSaving && setIsAddModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-3xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div>
                <h4 className="text-base font-bold text-gray-900">{t.modalTitle}</h4>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  {t.modalSubtitle} <span className="font-mono font-semibold text-gray-700">{activeTableName}</span> ({editableColumns.length} kolom)
                </p>
              </div>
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

            <form onSubmit={handleSaveEmployee} className="p-5 space-y-4">
              {formError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 max-h-[65vh] overflow-y-auto pr-1">
                {editableColumns.map((col) => {
                  const norm = col.toLowerCase().replace(/[\s_-]/g, '');
                  const labelText = formatColumnLabel(col);
                  const inputType = getFieldInputType(col);

                  if (norm.includes('employeetype') || norm === 'type' || norm.includes('employmenttype')) {
                    return (
                      <div key={col}>
                        <label className="block text-xs font-semibold text-gray-700 mb-1" title={col}>
                          {labelText}
                        </label>
                        <select
                          value={dynamicForm[col] ?? ''}
                          onChange={(e) => setDynamicForm({ ...dynamicForm, [col]: e.target.value })}
                          className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                        >
                          <option value="">-- Pilih --</option>
                          {EMPLOYEE_TYPES.map(type => (
                            <option key={type} value={type}>{type}</option>
                          ))}
                        </select>
                      </div>
                    );
                  }

                  if (norm === 'status') {
                    return (
                      <div key={col}>
                        <label className="block text-xs font-semibold text-gray-700 mb-1" title={col}>
                          {labelText}
                        </label>
                        <select
                          value={dynamicForm[col] ?? 'Active'}
                          onChange={(e) => setDynamicForm({ ...dynamicForm, [col]: e.target.value })}
                          className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                        >
                          <option value="Active">Active</option>
                          <option value="Inactive">Inactive</option>
                          <option value="Resign">Resign</option>
                          <option value="Off-Boarding">Off-Boarding</option>
                        </select>
                      </div>
                    );
                  }

                  if (norm === 'department' || norm === 'dept') {
                    return (
                      <div key={col}>
                        <label className="block text-xs font-semibold text-gray-700 mb-1" title={col}>
                          {labelText}
                        </label>
                        <input
                          type="text"
                          list="dept-suggestions-all"
                          value={dynamicForm[col] ?? ''}
                          onChange={(e) => setDynamicForm({ ...dynamicForm, [col]: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                        <datalist id="dept-suggestions-all">
                          {departments.map(d => <option key={d} value={d} />)}
                        </datalist>
                      </div>
                    );
                  }

                  return (
                    <div key={col}>
                      <label className="block text-xs font-semibold text-gray-700 mb-1 truncate" title={col}>
                        {labelText}
                      </label>
                      <input
                        type={inputType}
                        value={dynamicForm[col] ?? ''}
                        onChange={(e) => setDynamicForm({ ...dynamicForm, [col]: e.target.value })}
                        placeholder={col}
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                  );
                })}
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
