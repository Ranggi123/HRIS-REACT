import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../lib/supabase';

const TABLE_EMPLOYEES = ['employee_directory', 'employee-directory', 'employee directory', 'Employee Directory', 'employees'];
const TABLE_PAYSLIPS = ['payroll'];
const TABLE_ORG_STRUCTURES = ['organisation_structure', 'organization_structure', 'organisation structures', 'organization structures'];
const TABLE_BANKS = ['banks', 'bank', 'bank_list'];
const TABLE_CONTRACTS = ['contracts', 'Contracts', 'contract', 'Contract', 'employee_contracts', 'employee_contract'];

const EMPLOYEE_TYPES = ['Permanent', 'Contract', 'Daily Worker', 'Intern', 'Outsource'];
const ENUM_GENDER = ['Male', 'Female'];
const ENUM_RELIGION = ['Buddist', 'Christian', 'Hindu', 'Muslim'];
const ENUM_BLOOD_TYPE = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const ENUM_MARITAL_STATUS = ['Married', 'Single'];
const ENUM_EMERGENCY_RELATIONSHIP = ['Father', 'Mother', 'Husband', 'Wife', 'Brother', 'Sister', 'Other Family Member', 'Friend'];
const ENUM_TER = ['TER A', 'TER B', 'TER C'];
const ENUM_DESCRIPTION_CODE = ['TK/0', 'TK/1', 'TK/2', 'TK/3', 'K/0', 'K/1', 'K/2', 'K/3'];
const ENUM_STATUS = ['Active', 'Off-Boarding', 'Inactive'];
const ENUM_BPJS_STATUS = ['Active', 'Inactive'];
const ENUM_YES_NO = ['Yes', 'No'];
const ENUM_TRUE_FALSE = ['True', 'False'];
const ENUM_EDUCATION_LEVEL = ['SD', 'SMP', 'SMA', 'D1', 'D2', 'D3', 'D4', 'S1', 'S2', 'S3'];
const ENUM_NATIONALITY = ['Indonesian', 'Foreigner'];
const ENUM_STANDART_WORKING_DAY = ['OPERATIONAL61', 'OPERATIONAL52', 'BACKOFFICE52'];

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
  // Disable klik kanan, F12, dan shortcut Inspect Element / View Source
  useEffect(() => {
    const handleContextMenu = (e) => {
      e.preventDefault();
    };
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
  const currentLang = context.currentLang || 'en';
  const isSuperAdminActive = Boolean(
    context.isSuperAdminMode ||
    context.superAdminMode ||
    context.isSuperAdmin ||
    localStorage.getItem('hris_super_admin_active') === 'true' ||
    (currentUser && ['true', '1', 'yes', 'active'].includes(String(currentUser['Super Admin?'] ?? currentUser.super_admin ?? currentUser.is_super_admin ?? '').trim().toLowerCase()))
  );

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
    expContractTitle: 'Kontrak Berakhir (< 3 Bulan)',
    contractEndDate: 'Tanggal Berakhir:',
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
    tabPersonalInfo: 'Personal Information',
    tabEmpDetails: 'Employee Details',
    tabBankBenefit: 'Bank & Benefit',
    tabPayslip: 'Payslip',
    tabContract: 'Contract',
    secIdCard: 'ID Card',
    secEmergencyContact: 'Emergency Contact',
    secLeaveBalance: 'Leave Balance',
    secBankInfo: 'Bank Information',
    secBpjs: 'Bpjs',
    secSalary: 'Salary',
    secIncomeTax: 'Income Tax',
    secPayslipList: 'Payslip List',
    secContractList: 'Daftar Kontrak Karyawan',
    btnAddContract: 'Add Contract',
    addContractTitle: 'Tambah Kontrak Baru',
    addContractSub: 'Tambahkan data kontrak untuk',
    editContractTitle: 'Edit Kontrak Karyawan',
    editContractSub: 'Perbarui data kontrak untuk',
    noContract: 'Belum ada data kontrak untuk karyawan ini.',
    contractDetailTitle: 'Detail Kontrak',
    errContractRequired: 'Mohon isi minimal Tanggal Mulai (Start Date) atau Tipe Kontrak.',
    errSaveContract: 'Gagal menyimpan data kontrak: ',
    errUpdateContract: 'Gagal memperbarui data kontrak: ',
    barcodeTitle: 'Employee Barcode',
    barcodeSub: 'Click barcode image to enlarge',
    enlargeStr: 'Enlarge',
    noPayslip: 'Belum ada data payslip untuk karyawan ini.',
    viewDetail: 'View Detail',
    editModalTitle: 'Edit Data Karyawan',
    btnEdit: 'Edit',
    btnOffBoarding: 'Off-Boarding',
    btnInactive: 'Inactive',
    offBoardingTitle: 'Proses Off-Boarding Karyawan',
    inactiveTitle: 'Proses Nonaktifkan Karyawan (Inactive)',
    labelPersonalEmail: 'Personal Email',
    labelLastWorkingDate: 'Last Working Date',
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
    expContractTitle: 'Expiring Contracts (< 3 Months)',
    contractEndDate: 'End Date:',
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
    tabPersonalInfo: 'Personal Information',
    tabEmpDetails: 'Employee Details',
    tabBankBenefit: 'Bank & Benefit',
    tabPayslip: 'Payslip',
    tabContract: 'Contract',
    secIdCard: 'ID Card',
    secEmergencyContact: 'Emergency Contact',
    secLeaveBalance: 'Leave Balance',
    secBankInfo: 'Bank Information',
    secBpjs: 'Bpjs',
    secSalary: 'Salary',
    secIncomeTax: 'Income Tax',
    secPayslipList: 'Payslip List',
    secContractList: 'Employee Contract List',
    btnAddContract: 'Add Contract',
    addContractTitle: 'Add New Contract',
    addContractSub: 'Create contract record for',
    editContractTitle: 'Edit Contract',
    editContractSub: 'Update contract record for',
    noContract: 'No contract records found for this employee.',
    contractDetailTitle: 'Contract Detail',
    errContractRequired: 'Please fill in at least Start Date or Contract Type.',
    errSaveContract: 'Failed to save contract: ',
    errUpdateContract: 'Failed to update contract: ',
    barcodeTitle: 'Employee Barcode',
    barcodeSub: 'Click barcode image to enlarge',
    enlargeStr: 'Enlarge',
    noPayslip: 'No payslip records found for this employee.',
    viewDetail: 'View Detail',
    editModalTitle: 'Edit Employee Details',
    btnEdit: 'Edit',
    btnOffBoarding: 'Off-Boarding',
    btnInactive: 'Inactive',
    offBoardingTitle: 'Employee Off-Boarding Process',
    inactiveTitle: 'Set Employee to Inactive',
    labelPersonalEmail: 'Personal Email',
    labelLastWorkingDate: 'Last Working Date',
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
  const [orgStructures, setOrgStructures] = useState([]);
  const [banksList, setBanksList] = useState([]);
  const [contractsList, setContractsList] = useState([]);
  const [activeContractTableName, setActiveContractTableName] = useState('contracts');
  const [contractColumns, setContractColumns] = useState([]);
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
  const [showExpContract, setShowExpContract] = useState(true);

  // State untuk Modal Detail & Edit Karyawan (muncul saat baris diklik, tertutup saat klik luar)
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [activeDetailTab, setActiveDetailTab] = useState('personal'); // 'personal' | 'details' | 'bank' | 'payslip'
  const [isBarcodeEnlarged, setIsBarcodeEnlarged] = useState(false);
  const [payslipList, setPayslipList] = useState([]);
  const [isLoadingPayslip, setIsLoadingPayslip] = useState(false);
  const [selectedPayslipDetail, setSelectedPayslipDetail] = useState(null);
  const [employeeContractList, setEmployeeContractList] = useState([]);
  const [isLoadingContract, setIsLoadingContract] = useState(false);
  const [selectedContractDetail, setSelectedContractDetail] = useState(null);
  const [editingContractTarget, setEditingContractTarget] = useState(null);
  const [isAddContractOpen, setIsAddContractOpen] = useState(false);
  const [contractForm, setContractForm] = useState({});
  const [isSavingContract, setIsSavingContract] = useState(false);
  const [contractFormError, setContractFormError] = useState('');
  const [isEditingDetail, setIsEditingDetail] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [isUpdating, setIsUpdating] = useState(false);
  const [editError, setEditError] = useState('');

  // State untuk form transisi status (Off-Boarding / Inactive)
  const [statusModalMode, setStatusModalMode] = useState(null); // 'Off-Boarding' | 'Inactive' | null
  const [statusForm, setStatusForm] = useState({
    personalEmail: '',
    lastWorkingDate: '',
    isLastWorkingDateLocked: false,
    bpjsTk: '',
    bpjsKes: '',
    serviceCharge: '',
    status: 'Off-Boarding'
  });
  const [statusTouched, setStatusTouched] = useState(false);

  // State untuk Modal Add Employee
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [activeAddTab, setActiveAddTab] = useState('personal'); // 'personal' | 'details' | 'bank'
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [dynamicForm, setDynamicForm] = useState({});

  const fetchEmployeePayslips = useCallback(async (emp) => {
    if (!emp) return;
    setIsLoadingPayslip(true);
    setPayslipList([]);
    try {
      const userCompany = getLoggedInCompanyRaw().toLowerCase();
      for (const tbl of TABLE_PAYSLIPS) {
        const { data: resData, error } = await supabase.from(tbl).select('*').limit(1000);
        if (!error && resData && resData.length > 0) {
          const targetId = (emp.empId || '').trim().toLowerCase();
          const targetEmail = (emp.workEmail || emp.email || '').trim().toLowerCase();
          const targetName = (emp.name || '').trim().toLowerCase();

          const matched = resData.filter(row => {
            if (userCompany) {
              const hasCompCol = Object.keys(row).some(k => ['company', 'companyname', 'companyuid'].includes(k.toLowerCase().replace(/[\s_-]/g, '')));
              if (hasCompCol) {
                const rComp = getPropCaseInsensitive(row, ['company', 'Company', 'Company Name', 'company_name', 'companyuid', 'company_uid'], '').trim().toLowerCase();
                if (rComp !== userCompany) return false;
              }
            }
            const rId = getPropCaseInsensitive(row, ['employee_id', 'employee id', 'employeeid', 'emp_id'], '').toLowerCase();
            const rEmail = getPropCaseInsensitive(row, ['email', 'work_email', 'work email', 'employee_email'], '').toLowerCase();
            const rName = getPropCaseInsensitive(row, ['name', 'employee_name', 'employee name', 'nama'], '').toLowerCase();
            return (targetId && targetId !== '-' && rId === targetId) ||
                   (targetEmail && targetEmail !== '-' && rEmail === targetEmail) ||
                   (targetName && rName === targetName);
          });
          setPayslipList(matched);
          break;
        }
      }
    } catch (e) {
      console.warn('Gagal mengambil data payslip:', e);
    } finally {
      setIsLoadingPayslip(false);
    }
  }, [getLoggedInCompanyRaw]);

  const doesContractMatchEmp = useCallback((row, emp) => {
    if (!row || !emp) return false;
    const targetId = (emp.empId || '').trim().toLowerCase();
    const rawId = emp.raw?.id !== undefined && emp.raw?.id !== null ? String(emp.raw.id).trim().toLowerCase() : '';
    const targetEmail = (emp.email || '').trim().toLowerCase();
    const targetWorkEmail = (emp.workEmail || '').trim().toLowerCase();
    const targetName = (emp.name || '').trim().toLowerCase();

    const rId = getPropCaseInsensitive(
      row,
      ['Employee ID', 'employee_id', 'employeeid', 'emp_id', 'employee_uid', 'Employee', 'employee', 'user_uid'],
      ''
    ).toLowerCase();
    const rEmail = getPropCaseInsensitive(
      row,
      ['Email', 'email', 'Personal Email', 'personal_email', 'Employee work email', 'work_email', 'work email', 'employee_email'],
      ''
    ).toLowerCase();
    const rName = getPropCaseInsensitive(
      row,
      ['Employee Name', 'employee_name', 'Full Name', 'fullname', 'full_name', 'Name', 'name', 'nama'],
      ''
    ).toLowerCase();

    if (rId && rId !== '-') {
      if (
        (targetId && targetId !== '-' && rId === targetId) ||
        (rawId && rId === rawId) ||
        (targetEmail && targetEmail !== '-' && rId === targetEmail) ||
        (targetWorkEmail && targetWorkEmail !== '-' && rId === targetWorkEmail) ||
        (targetName && rId === targetName)
      ) {
        return true;
      }
    }
    if (rEmail && rEmail !== '-') {
      if (
        (targetEmail && targetEmail !== '-' && rEmail === targetEmail) ||
        (targetWorkEmail && targetWorkEmail !== '-' && rEmail === targetWorkEmail)
      ) {
        return true;
      }
    }
    if (rName && rName !== '-' && targetName && rName === targetName) {
      return true;
    }
    return false;
  }, []);

  const fetchEmployeeContracts = useCallback(async (emp) => {
    if (!emp) return;
    setIsLoadingContract(true);
    setEmployeeContractList([]);
    try {
      const userCompany = getLoggedInCompanyRaw().toLowerCase();
      const candidateTables = [
        activeContractTableName,
        ...TABLE_CONTRACTS.filter(tbl => tbl !== activeContractTableName)
      ].filter(Boolean);

      for (const tbl of candidateTables) {
        const { data: resData, error } = await supabase.from(tbl).select('*').limit(3000);
        if (!error && resData) {
          setActiveContractTableName(tbl);
          if (resData.length > 0) {
            const colSet = new Set();
            resData.forEach(r => Object.keys(r).forEach(k => colSet.add(k)));
            setContractColumns(Array.from(colSet));
          }

          let filteredAll = resData;
          if (userCompany) {
            filteredAll = resData.filter(item => {
              const c = getPropCaseInsensitive(item, ['company', 'Company', 'Company Name', 'company_name', 'companyuid', 'company_uid'], '');
              return isSameCompany(c, userCompany);
            });
          }
          setContractsList(filteredAll);

          const matched = filteredAll.filter(row => doesContractMatchEmp(row, emp));
          matched.sort((a, b) => {
            const dA = parseFlexibleDate(getPropCaseInsensitive(a, ['Start Date', 'start_date', 'startdate', 'Contract Start Date', 'End Date', 'end_date'], ''));
            const dB = parseFlexibleDate(getPropCaseInsensitive(b, ['Start Date', 'start_date', 'startdate', 'Contract Start Date', 'End Date', 'end_date'], ''));
            const tA = dA ? dA.getTime() : 0;
            const tB = dB ? dB.getTime() : 0;
            return tB - tA;
          });
          setEmployeeContractList(matched);
          return matched;
        }
      }
      return [];
    } catch (e) {
      console.warn('Gagal mengambil data kontrak karyawan:', e);
      return [];
    } finally {
      setIsLoadingContract(false);
    }
  }, [activeContractTableName, doesContractMatchEmp, getLoggedInCompanyRaw, isSameCompany]);

  const handleSelectEmployee = (emp, initialTab = 'personal') => {
    setSelectedEmployee(emp);
    setActiveDetailTab(initialTab);
    setIsBarcodeEnlarged(false);
    setSelectedPayslipDetail(null);
    setSelectedContractDetail(null);
    setEditingContractTarget(null);
    setIsAddContractOpen(false);
    setContractFormError('');
    setIsEditingDetail(false);
    setStatusModalMode(null);
    setStatusTouched(false);
    setEditError('');
    setEditForm(emp?.raw ? { ...emp.raw } : {});
    fetchEmployeePayslips(emp);
    fetchEmployeeContracts(emp);
  };

  const handleCloseDetailModal = () => {
    if (isUpdating || isSavingContract) return;
    setSelectedEmployee(null);
    setIsBarcodeEnlarged(false);
    setSelectedPayslipDetail(null);
    setSelectedContractDetail(null);
    setEditingContractTarget(null);
    setIsAddContractOpen(false);
    setContractFormError('');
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
      ['Personal Email', 'personal_email', 'personalemail', 'email', 'nationality', 'kewarganegaraan', 'Email'],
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

    const existingLastWorkingRaw = getPropCaseInsensitive(
      rawObj,
      ['Last Working Date', 'last_working_date', 'last working date', 'lastworkingdate', 'Last Working Day', 'last_working_day'],
      ''
    );
    const parsedExistingLwd = parseFlexibleDate(existingLastWorkingRaw);
    const hasExistingLwd = Boolean(parsedExistingLwd && !isNaN(parsedExistingLwd.getTime()));
    const todayLocal = new Date();
    const formatYMD = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const defaultLastWorkingDate = hasExistingLwd
      ? formatYMD(parsedExistingLwd)
      : (targetMode === 'Off-Boarding' ? formatYMD(todayLocal) : '');

    setStatusForm({
      personalEmail: existingPersonalEmail,
      lastWorkingDate: defaultLastWorkingDate,
      isLastWorkingDateLocked: hasExistingLwd,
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
      (statusModalMode === 'Off-Boarding' && !statusForm.lastWorkingDate) ||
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

      if (statusForm.lastWorkingDate && !statusForm.isLastWorkingDateLocked) {
        const lastWorkingDateKey = resolveExistingKey([
          'Last Working Date',
          'last_working_date',
          'last working date',
          'lastworkingdate',
          'Last Working Day',
          'last_working_day'
        ]) || 'Last Working Date';
        if (lastWorkingDateKey) payload[lastWorkingDateKey] = statusForm.lastWorkingDate;
      }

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

    const loggedInUserName = getCurrentUserName();
    const nowStr = getNowTimestamp();
    const rawUserCompany = getLoggedInCompanyRaw();

    colsToUse.forEach((col) => {
      const norm = col.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (norm === 'lasteditby') initialEdit[col] = loggedInUserName;
      if (norm === 'lasteditdate' || norm === 'refresh') initialEdit[col] = nowStr;
      if ((norm === 'company' || norm === 'companyname' || norm === 'companyuid') && rawUserCompany) {
        initialEdit[col] = rawUserCompany;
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

      const loggedInUserName = getCurrentUserName();
      const nowStr = getNowTimestamp();
      const rawUserCompany = getLoggedInCompanyRaw();

      editableColumns.forEach((col) => {
        const norm = col.toLowerCase().replace(/[^a-z0-9]/g, '');
        // CreatedBy & CreatedDate hanya diisi saat pertama created (tidak ditimpa saat edit)
        if (norm === 'createdby' || norm === 'createddate') return;
        // Personal Email hanya bisa diubah saat edit jika Super Admin Mode aktif
        if (!isSuperAdminActive && (norm === 'personalemail' || norm === 'email')) return;

        if (norm === 'lasteditby') {
          payload[col] = loggedInUserName;
          return;
        }
        if (norm === 'lasteditdate' || norm === 'refresh') {
          payload[col] = nowStr;
          return;
        }
        if ((norm === 'company' || norm === 'companyname' || norm === 'companyuid') && rawUserCompany) {
          payload[col] = rawUserCompany;
          return;
        }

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
        if (isAddContractOpen && !isSavingContract) {
          setIsAddContractOpen(false);
          setEditingContractTarget(null);
          return;
        }
        if (isBarcodeEnlarged) {
          setIsBarcodeEnlarged(false);
          return;
        }
        if (selectedEmployee && !isUpdating && !isSavingContract) handleCloseDetailModal();
        if (isAddModalOpen && !isSaving) setIsAddModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedEmployee, isAddModalOpen, isSaving, isUpdating, isAddContractOpen, isSavingContract, isBarcodeEnlarged]);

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

  const getLoggedInCompanyRaw = useCallback(() => {
    const fromCurrent = getPropCaseInsensitive(currentUser, ['company', 'Company', 'Company Name', 'company_name', 'companyuid', 'company_uid'], '');
    if (fromCurrent && fromCurrent !== '-') return fromCurrent.trim();
    try {
      const saved = localStorage.getItem('hris_session_data');
      if (saved) {
        const parsed = JSON.parse(saved);
        const fromSession = getPropCaseInsensitive(parsed, ['company', 'Company', 'Company Name', 'company_name', 'companyuid', 'company_uid'], '');
        if (fromSession && fromSession !== '-') return fromSession.trim();
      }
    } catch (e) {}
    return '';
  }, [currentUser]);

  const isSameCompany = useCallback((recordComp, targetComp) => {
    const t = String(targetComp || '').trim().toLowerCase();
    if (!t) return true;
    const r = String(recordComp || '').trim().toLowerCase();
    if (!r || r === '-') return false;
    return r === t;
  }, []);

  const parseFlexibleDate = (dateVal) => {
    if (!dateVal) return null;
    const str = String(dateVal).trim();
    if (!str || str === '-') return null;

    const mIso = str.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (mIso) {
      return new Date(parseInt(mIso[1], 10), parseInt(mIso[2], 10) - 1, parseInt(mIso[3], 10));
    }

    const mMon = str.match(/^(\d{1,2})[-\/\s]([A-Za-z]{3,})[-\/\s](\d{4})/);
    if (mMon) {
      const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
      const mIdx = monthNames.indexOf(mMon[2].slice(0, 3).toLowerCase());
      if (mIdx !== -1) {
        return new Date(parseInt(mMon[3], 10), mIdx, parseInt(mMon[1], 10));
      }
    }

    const mSlash = str.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
    if (mSlash) {
      const n1 = parseInt(mSlash[1], 10);
      const n2 = parseInt(mSlash[2], 10);
      const y = parseInt(mSlash[3], 10);
      if (n2 > 12 && n1 <= 12) {
        return new Date(y, n1 - 1, n2);
      }
      return new Date(y, n2 - 1, n1);
    }

    const parsed = new Date(str);
    if (!isNaN(parsed.getTime())) return parsed;
    return null;
  };

  const fetchDirectory = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);

    const userCompany = getLoggedInCompanyRaw().toLowerCase();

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
          formattedData = formattedData.filter(emp => isSameCompany(emp.comp, userCompany));
        }

        const depts = [...new Set(formattedData.map(e => e.dept))].filter(d => d && d !== '-').sort();
        setDepartments(depts);
        setEmployees(formattedData);
      }

      // Fetch organisation_structure filtered strictly by user login company
      for (const orgTbl of TABLE_ORG_STRUCTURES) {
        const { data: orgData, error: orgErr } = await supabase.from(orgTbl).select('*').limit(3000);
        if (!orgErr && orgData) {
          let filteredOrg = orgData;
          if (userCompany) {
            filteredOrg = orgData.filter(item => {
              const c = getPropCaseInsensitive(item, ['company', 'Company', 'Company Name', 'company_name', 'companyuid', 'company_uid'], '');
              return isSameCompany(c, userCompany);
            });
          }
          setOrgStructures(filteredOrg);
          break;
        }
      }

      // Fetch banks reference table (filter by company if bank table has company column)
      for (const bankTbl of TABLE_BANKS) {
        const { data: bankData, error: bankErr } = await supabase.from(bankTbl).select('*').limit(1000);
        if (!bankErr && bankData) {
          let filteredBanks = bankData;
          if (userCompany && bankData.length > 0) {
            const hasBankCompCol = Object.keys(bankData[0]).some(k => ['company', 'companyname', 'companyuid'].includes(k.toLowerCase().replace(/[\s_-]/g, '')));
            if (hasBankCompCol) {
              filteredBanks = bankData.filter(item => {
                const c = getPropCaseInsensitive(item, ['company', 'Company', 'Company Name', 'company_name', 'companyuid', 'company_uid'], '');
                return isSameCompany(c, userCompany);
              });
            }
          }
          setBanksList(filteredBanks);
          break;
        }
      }

      // Fetch contracts table filtered strictly by user login company
      for (const contractTbl of TABLE_CONTRACTS) {
        const { data: contractData, error: contractErr } = await supabase.from(contractTbl).select('*').limit(3000);
        if (!contractErr && contractData) {
          setActiveContractTableName(contractTbl);
          if (contractData.length > 0) {
            const cColSet = new Set();
            contractData.forEach(row => Object.keys(row).forEach(k => cColSet.add(k)));
            setContractColumns(Array.from(cColSet));
          }
          let filteredContracts = contractData;
          if (userCompany) {
            filteredContracts = contractData.filter(item => {
              const c = getPropCaseInsensitive(item, ['company', 'Company', 'Company Name', 'company_name', 'companyuid', 'company_uid'], '');
              return isSameCompany(c, userCompany);
            });
          }
          setContractsList(filteredContracts);
          break;
        }
      }
    } catch (e) {
      console.warn("Gagal mengambil data direktori:", e);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser, getLoggedInCompanyRaw, isSameCompany]);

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
      if (
        norm === 'createdat' ||
        norm === 'updatedat' ||
        norm === 'uuid' ||
        norm === 'barcodeurl' ||
        norm === 'image' ||
        norm === 'link' ||
        norm === 'lastworkingdate' ||
        norm === 'lastworkingday' ||
        norm === 'monthssincejoindate' ||
        norm === 'monthsincejoindate' ||
        norm === 'noofdaysworkedon1stmonth' ||
        norm === 'noofdaysworkedonfirstmonth'
      ) return false;
      if (norm === 'id') {
        const sampleVal = employees[0]?.raw?.[col];
        if (typeof sampleVal === 'number') return false;
      }
      return true;
    });
  }, [tableColumns, employees]);

  const generateAutoEmployeeId = () => {
    const now = new Date();
    const yyyy = String(now.getFullYear());
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const randBetween3 = String(Math.floor(100 + Math.random() * 900));
    return `${yyyy}${mm}${dd}${randBetween3}`;
  };

  const handleOpenAddModal = () => {
    setFormError('');
    setActiveAddTab('personal');
    const rawUserCompany = getLoggedInCompanyRaw();
    const loggedInUserName = getCurrentUserName();
    const nowStr = getNowTimestamp();
    const initialValues = {};

    const autoEmpId = generateAutoEmployeeId();

    editableColumns.forEach(col => {
      const norm = col.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (norm === 'employeeid' || norm === 'id') {
        initialValues[col] = autoEmpId;
      } else if (norm === 'status') {
        initialValues[col] = 'Active';
      } else if (norm.includes('employeetype') || norm === 'type' || norm.includes('employmenttype')) {
        initialValues[col] = 'Permanent';
      } else if (norm === 'company' || norm === 'companyname' || norm === 'companyuid') {
        initialValues[col] = rawUserCompany;
      } else if (norm === 'lasteditby' || norm === 'createdby') {
        initialValues[col] = loggedInUserName;
      } else if (norm === 'lasteditdate' || norm === 'createddate' || norm === 'refresh') {
        initialValues[col] = nowStr;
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

      const loggedInUserName = getCurrentUserName();
      const nowStr = getNowTimestamp();
      const rawUserCompany = getLoggedInCompanyRaw();

      Object.entries(dynamicForm).forEach(([key, val]) => {
        const norm = key.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (norm === 'lasteditby' || norm === 'createdby') {
          payload[key] = loggedInUserName;
        } else if (norm === 'lasteditdate' || norm === 'createddate' || norm === 'refresh') {
          payload[key] = nowStr;
        } else if ((norm === 'company' || norm === 'companyname' || norm === 'companyuid') && rawUserCompany) {
          payload[key] = rawUserCompany;
        } else if (val !== '' && val !== null && val !== undefined) {
          payload[key] = typeof val === 'string' ? val.trim() : val;
          if (!['status', 'employeetype', 'joindate', 'employeeid', 'id'].includes(norm)) {
            hasAnyValue = true;
          }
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

  const editableContractColumns = useMemo(() => {
    const fallbackContractCols = [
      'Employee ID',
      'Employee Name',
      'Department',
      'Job Title',
      'Contract Number',
      'Contract Type',
      'Start Date',
      'End Date',
      'Status',
      'Company'
    ];
    const sourceCols = contractColumns.length > 0 ? contractColumns : fallbackContractCols;
    return sourceCols.filter(col => {
      const norm = col.toLowerCase().replace(/[\s_-]/g, '');
      if (norm === 'createdat' || norm === 'updatedat' || norm === 'uuid') return false;
      if (norm === 'id') {
        const sampleVal = contractsList[0]?.[col];
        if (sampleVal === undefined || typeof sampleVal === 'number') return false;
      }
      return true;
    });
  }, [contractColumns, contractsList]);

  const generateAutoContractId = () => {
    return Array.from({ length: 8 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  };

  const getContractActor = () => {
    const sampleActor = contractsList.length > 0
      ? getPropCaseInsensitive(contractsList[0], ['Last Edit By', 'last_edit_by', 'Created By', 'created_by'], '')
      : '';
    if (sampleActor.includes('@')) {
      const uEmail = getPropCaseInsensitive(currentUser, ['Employee work email', 'work_email', 'email', 'Email', 'Personal Email'], '');
      if (uEmail && uEmail !== '-') return uEmail;
    }
    return getPropCaseInsensitive(
      currentUser,
      ['Employee work email', 'work_email', 'email', 'Email', 'name', 'nama', 'fullname', 'full_name'],
      getCurrentUserName()
    );
  };

  const isContractAuditTimestampNorm = (norm) => (
    norm === 'createddate' ||
    norm === 'createdon' ||
    norm === 'lasteditdate' ||
    norm === 'lastedediton' ||
    norm === 'lastediton' ||
    norm === 'refresh'
  );

  const handleOpenAddContract = () => {
    if (!selectedEmployee) return;
    setEditingContractTarget(null);
    setContractFormError('');
    const empRaw = selectedEmployee.raw || {};
    const empCompany = getLoggedInCompanyRaw() ||
      getPropCaseInsensitive(empRaw, ['company', 'Company Name', 'companyuid', 'company_uid'], '');
    const actorStr = getContractActor();
    const nowStr = getNowTimestamp();
    const todayIso = new Date().toISOString().split('T')[0];
    const autoCtrId = generateAutoContractId();

    // Cek apakah kolom 'Employee' di tabel contracts menyimpan email atau Employee ID
    const sampleEmpRef = contractsList.length > 0
      ? getPropCaseInsensitive(contractsList[0], ['Employee', 'employee'], '')
      : '';
    const defaultEmpRef = sampleEmpRef.includes('@') || selectedEmployee.empId === '-'
      ? (selectedEmployee.email !== '-' ? selectedEmployee.email : (selectedEmployee.workEmail !== '-' ? selectedEmployee.workEmail : selectedEmployee.empId))
      : selectedEmployee.empId;

    const initialContract = {};
    editableContractColumns.forEach(col => {
      const norm = col.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (norm === 'contractid' || norm === 'contractuid' || norm === 'uid' || norm === 'id') {
        initialContract[col] = autoCtrId;
      } else if (norm === 'employee') {
        initialContract[col] = defaultEmpRef !== '-' ? defaultEmpRef : '';
      } else if (
        norm === 'employeeid' ||
        norm === 'empid' ||
        norm === 'employeeuid' ||
        norm === 'useruid'
      ) {
        initialContract[col] = selectedEmployee.empId !== '-' ? selectedEmployee.empId : '';
      } else if (
        norm === 'employeename' ||
        norm === 'fullname' ||
        norm === 'name' ||
        norm === 'nama'
      ) {
        initialContract[col] = selectedEmployee.name || '';
      } else if (norm === 'department' || norm === 'dept') {
        initialContract[col] = selectedEmployee.dept !== '-' ? selectedEmployee.dept : '';
      } else if (norm === 'jobtitle' || norm === 'position' || norm === 'jabatan') {
        initialContract[col] = selectedEmployee.jobTitle !== '-' ? selectedEmployee.jobTitle : '';
      } else if (norm === 'email' || norm === 'personalemail' || norm === 'employeeemail') {
        initialContract[col] = selectedEmployee.email !== '-' ? selectedEmployee.email : '';
      } else if (norm === 'workemail' || norm === 'employeeworkemail') {
        initialContract[col] = selectedEmployee.workEmail !== '-' ? selectedEmployee.workEmail : '';
      } else if (norm === 'phonenumber' || norm === 'phone' || norm === 'telepon') {
        initialContract[col] = selectedEmployee.phone !== '-' ? selectedEmployee.phone : '';
      } else if (
        norm === 'contracttype' ||
        norm === 'employeetype' ||
        norm === 'employmenttype' ||
        norm === 'type'
      ) {
        initialContract[col] = selectedEmployee.empType && selectedEmployee.empType !== '-' ? selectedEmployee.empType : '';
      } else if (norm === 'startdate' || norm === 'contractstartdate' || norm === 'tanggalmulai' || norm === 'tglmulai') {
        initialContract[col] = todayIso;
      } else if (norm === 'enddate' || norm === 'contractenddate' || norm === 'tanggalberakhir' || norm === 'tglberakhir') {
        initialContract[col] = '';
      } else if (norm === 'status' || norm === 'contractstatus') {
        initialContract[col] = 'Active';
      } else if (norm === 'company' || norm === 'companyname' || norm === 'companyuid') {
        initialContract[col] = empCompany;
      } else if (norm === 'createdby' || norm === 'lasteditby') {
        initialContract[col] = actorStr;
      } else if (isContractAuditTimestampNorm(norm)) {
        initialContract[col] = nowStr;
      } else if (!norm.includes('date') && !norm.includes('file') && !norm.includes('doc') && !norm.includes('note') && !norm.includes('remark')) {
        const fromEmp = getPropCaseInsensitive(empRaw, [col], '');
        initialContract[col] = fromEmp;
      } else {
        initialContract[col] = '';
      }
    });

    setContractForm(initialContract);
    setIsAddContractOpen(true);
  };

  const handleOpenEditContract = (contractRow) => {
    if (!selectedEmployee || !contractRow) return;
    setEditingContractTarget(contractRow);
    setContractFormError('');

    const empRaw = selectedEmployee.raw || {};
    const empCompany = getLoggedInCompanyRaw() ||
      getPropCaseInsensitive(empRaw, ['company', 'Company Name', 'companyuid', 'company_uid'], '');
    const actorStr = getContractActor();
    const nowStr = getNowTimestamp();

    const colsToUse = Array.from(new Set([
      ...editableContractColumns,
      ...Object.keys(contractRow).filter(col => {
        const norm = col.toLowerCase().replace(/[\s_-]/g, '');
        if (norm === 'createdat' || norm === 'updatedat' || norm === 'uuid') return false;
        if (norm === 'id' && typeof contractRow[col] === 'number') return false;
        return true;
      })
    ]));

    const editValues = {};
    colsToUse.forEach(col => {
      const norm = col.toLowerCase().replace(/[^a-z0-9]/g, '');
      const rawVal = contractRow[col];

      if (norm === 'lasteditby') {
        editValues[col] = actorStr;
        return;
      }
      if (norm === 'lasteditdate' || norm === 'lastedediton' || norm === 'lastediton' || norm === 'refresh') {
        editValues[col] = nowStr;
        return;
      }
      if (norm === 'company' || norm === 'companyname' || norm === 'companyuid') {
        editValues[col] = empCompany || (rawVal !== null && rawVal !== undefined && String(rawVal).trim() !== '-' ? String(rawVal).trim() : '');
        return;
      }

      const isDateField = !isContractAuditTimestampNorm(norm) && (norm.includes('date') || norm.includes('tanggal') || norm.includes('tgl'));
      if (isDateField && rawVal !== null && rawVal !== undefined && String(rawVal).trim() !== '' && String(rawVal).trim() !== '-') {
        const parsed = parseFlexibleDate(rawVal);
        if (parsed && !isNaN(parsed.getTime())) {
          const y = parsed.getFullYear();
          const m = String(parsed.getMonth() + 1).padStart(2, '0');
          const d = String(parsed.getDate()).padStart(2, '0');
          editValues[col] = `${y}-${m}-${d}`;
          return;
        }
      }

      editValues[col] = rawVal !== null && rawVal !== undefined ? String(rawVal) : '';
    });

    setContractForm(editValues);
    setIsAddContractOpen(true);
  };

  const handleSaveContract = async (e) => {
    e.preventDefault();
    if (!selectedEmployee) return;
    setIsSavingContract(true);
    setContractFormError('');

    const isEditMode = Boolean(editingContractTarget);

    try {
      const payload = {};
      let hasMeaningfulField = false;
      const actorStr = getContractActor();
      const nowStr = getNowTimestamp();
      const empCompany = getLoggedInCompanyRaw() ||
        getPropCaseInsensitive(selectedEmployee.raw || {}, ['company', 'Company Name', 'companyuid', 'company_uid'], '');

      Object.entries(contractForm).forEach(([key, val]) => {
        const norm = key.toLowerCase().replace(/[^a-z0-9]/g, '');

        // Saat Edit, jangan timpa Created By / Created On asli
        if (isEditMode && (norm === 'createdby' || norm === 'createddate' || norm === 'createdon')) {
          return;
        }

        if (!isEditMode && norm === 'createdby') {
          payload[key] = actorStr;
        } else if (!isEditMode && (norm === 'createddate' || norm === 'createdon')) {
          payload[key] = nowStr;
        } else if (norm === 'lasteditby') {
          payload[key] = actorStr;
        } else if (norm === 'lasteditdate' || norm === 'lastedediton' || norm === 'lastediton' || norm === 'refresh') {
          payload[key] = nowStr;
        } else if ((norm === 'company' || norm === 'companyname' || norm === 'companyuid') && empCompany) {
          payload[key] = empCompany;
        } else if (isEditMode) {
          payload[key] = typeof val === 'string' ? (val.trim() === '' ? null : val.trim()) : val;
          if (
            val !== '' &&
            val !== null &&
            val !== undefined &&
            (norm.includes('startdate') || norm.includes('enddate') || norm.includes('contracttype') || norm === 'type' || norm.includes('contractnumber') || norm.includes('contractid'))
          ) {
            hasMeaningfulField = true;
          }
        } else if (val !== '' && val !== null && val !== undefined) {
          payload[key] = typeof val === 'string' ? val.trim() : val;
          if (
            norm.includes('startdate') ||
            norm.includes('enddate') ||
            norm.includes('contracttype') ||
            norm === 'type' ||
            norm.includes('contractnumber') ||
            norm.includes('nokontrak')
          ) {
            hasMeaningfulField = true;
          }
        }
      });

      if (!hasMeaningfulField) {
        setContractFormError(t.errContractRequired);
        setIsSavingContract(false);
        return;
      }

      if (isEditMode) {
        const rawTarget = editingContractTarget;
        const allKeys = Object.keys(rawTarget);
        const idKey = allKeys.find(k => k.toLowerCase() === 'id');
        const ctrIdKey = allKeys.find(k => ['contractid', 'contractuid', 'contractnumber', 'nokontrak', 'uid'].includes(k.toLowerCase().replace(/[^a-z0-9]/g, '')));

        let query = supabase.from(activeContractTableName).update(payload);

        if (idKey && rawTarget[idKey] !== null && rawTarget[idKey] !== undefined && String(rawTarget[idKey]).trim() !== '') {
          query = query.eq(idKey, rawTarget[idKey]);
        } else if (ctrIdKey && rawTarget[ctrIdKey] !== null && rawTarget[ctrIdKey] !== undefined && String(rawTarget[ctrIdKey]).trim() !== '') {
          query = query.eq(ctrIdKey, rawTarget[ctrIdKey]);
        } else {
          const matchEntries = Object.entries(rawTarget)
            .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
            .slice(0, 4);
          matchEntries.forEach(([k, v]) => {
            query = query.eq(k, v);
          });
        }

        const { error } = await query;
        if (error) throw error;

        const targetKeyName = idKey || ctrIdKey;
        const targetKeyVal = targetKeyName ? rawTarget[targetKeyName] : null;

        setIsAddContractOpen(false);
        setEditingContractTarget(null);

        const refreshed = await fetchEmployeeContracts(selectedEmployee);
        if (targetKeyName && targetKeyVal !== null && Array.isArray(refreshed)) {
          const updatedRow = refreshed.find(r => String(r[targetKeyName]) === String(targetKeyVal));
          setSelectedContractDetail(updatedRow || { ...rawTarget, ...payload });
        } else {
          setSelectedContractDetail({ ...rawTarget, ...payload });
        }
      } else {
        const { error } = await supabase.from(activeContractTableName).insert([payload]);
        if (error) throw error;

        setIsAddContractOpen(false);
        setEditingContractTarget(null);
        setSelectedContractDetail(null);
        await fetchEmployeeContracts(selectedEmployee);
      }
    } catch (err) {
      const errPrefix = isEditMode ? t.errUpdateContract : t.errSaveContract;
      setContractFormError(errPrefix + (err.message || 'Unknown error'));
    } finally {
      setIsSavingContract(false);
    }
  };

  const getCurrentUserName = useCallback(() => {
    return getPropCaseInsensitive(
      currentUser,
      ['name', 'nama', 'fullname', 'full_name', 'username', 'user_name', 'email', 'Email'],
      'System'
    );
  }, [currentUser]);

  const getNowTimestamp = () => {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    return `${dd}/${mm}/${yyyy} ${hh}:${min}:${ss}`;
  };

  const getFieldInputType = (colName) => {
    const norm = colName.toLowerCase().replace(/[\s_-]/g, '');
    if (norm.includes('date') || norm.includes('dob') || norm.includes('birth')) return 'date';
    if (norm.includes('email')) return 'email';
    return 'text';
  };

  // Helper terpadu untuk merender input/select sesuai Enum & Reference table (untuk form Add & Edit)
  const renderStructuredFormField = ({
    colKey,
    fallbackLabel = null,
    formState,
    setFormState,
    allCols,
    isEditMode = false
  }) => {
    if (!colKey) return null;
    const norm = colKey.toLowerCase().replace(/[^a-z0-9]/g, '');
    const labelText = fallbackLabel || formatColumnLabel(colKey);
    const inputType = getFieldInputType(colKey);
    const currentVal = formState[colKey] ?? '';

    const findSiblingKey = (candidates) => {
      for (const cand of candidates) {
        const normCand = cand.toLowerCase().replace(/[^a-z0-9]/g, '');
        const found = allCols.find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === normCand);
        if (found) return found;
      }
      return null;
    };

    const renderSelect = (options, includeEmpty = true, emptyLabel = '-- Pilih --', isDisabled = false) => (
      <div key={colKey}>
        <label className="block text-[11px] font-semibold text-gray-600 mb-1 truncate" title={colKey}>
          {labelText}
        </label>
        <select
          value={currentVal}
          disabled={isDisabled}
          onChange={(e) => setFormState({ ...formState, [colKey]: e.target.value })}
          className={`w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm outline-none ${
            isDisabled
              ? 'bg-gray-100 text-gray-500 cursor-not-allowed'
              : 'bg-white focus:ring-2 focus:ring-blue-500 cursor-pointer'
          }`}
        >
          {includeEmpty && <option value="">{emptyLabel}</option>}
          {options.map(opt => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      </div>
    );

    const renderLockedInput = (displayValue = currentVal) => (
      <div key={colKey}>
        <label className="block text-[11px] font-semibold text-gray-600 mb-1 truncate" title={colKey}>
          {labelText}
        </label>
        <input
          type="text"
          value={displayValue}
          readOnly
          disabled
          className="w-full px-3 py-2 bg-gray-100 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-600 cursor-not-allowed outline-none"
        />
      </div>
    );

    // 1. Job Title -> Ambil dari database organisation_structure dimana company = user login company & filter berdasarkan Department yang dipilih
    // Saat Job Title dipilih, otomatis mengisi & mengunci field terkait dari organisation_structure
    if (norm === 'jobtitle' || norm === 'position') {
      const deptKeyForFilter = findSiblingKey(['Department', 'department', 'dept']);
      const selectedDeptVal = deptKeyForFilter ? String(formState[deptKeyForFilter] ?? '').trim().toLowerCase() : '';

      const filteredOrgByDept = selectedDeptVal
        ? orgStructures.filter(o => {
            const oDept = getPropCaseInsensitive(o, ['Department', 'department', 'dept'], '').trim().toLowerCase();
            return oDept === selectedDeptVal;
          })
        : orgStructures;

      const jobTitleOptions = [...new Set(
        filteredOrgByDept
          .map(o => getPropCaseInsensitive(o, ['Job Title', 'job_title', 'position'], ''))
          .filter(Boolean)
      )];
      if (currentVal && !jobTitleOptions.includes(currentVal)) {
        jobTitleOptions.unshift(currentVal);
      }

      const handleJobTitleChange = (selectedTitle) => {
        const updates = { [colKey]: selectedTitle };
        const matchedOrg = filteredOrgByDept.find(item => {
          const tVal = getPropCaseInsensitive(item, ['Job Title', 'job_title', 'position'], '');
          return tVal === selectedTitle;
        }) || orgStructures.find(item => {
          const tVal = getPropCaseInsensitive(item, ['Job Title', 'job_title', 'position'], '');
          return tVal === selectedTitle;
        });

        if (matchedOrg) {
          const structIdKey = findSiblingKey(['Job Structure ID', 'job_structure_id', 'jobstructureid', 'structure_id', 'structureID']);
          const levelKey = findSiblingKey(['Job Level', 'job_level', 'level']);
          const gradeKey = findSiblingKey(['Job Grade', 'job_grade', 'grade']);
          const empTypeKey = findSiblingKey(['Employee Type', 'employee_type', 'employeetype', 'type', 'employment_type']);
          const descKey = findSiblingKey(['Job Description', 'job_description', 'job_desc']);
          const qualKey = findSiblingKey(['Qualification', 'qualification']);
          const reportLineKey = findSiblingKey(['Direct Reporting Line', 'direct_reporting_line', 'reporting_line']);
          const lineMgrKey = findSiblingKey(['Line Manager', 'line_manager', 'manager']);
          const deptKey = findSiblingKey(['Department', 'department', 'dept']);
          const workingDayKey = findSiblingKey(['Standart Working Day', 'Standard Working Day', 'standart_working_day', 'standard_working_day', 'standartworkingday', 'standardworkingday']);

          const orgStructId = getPropCaseInsensitive(matchedOrg, ['structureID', 'structure_id', 'Job Structure ID', 'job_structure_id', 'jobstructureid', 'id'], '');
          const orgLevel = getPropCaseInsensitive(matchedOrg, ['job_level', 'Job Level', 'level'], '');
          const orgGrade = getPropCaseInsensitive(matchedOrg, ['job_grade', 'Job Grade', 'grade'], '');
          const orgContractType = getPropCaseInsensitive(matchedOrg, ['contract_type', 'Contract Type', 'employee_type', 'Employee Type'], '');
          const orgKeyResp = getPropCaseInsensitive(matchedOrg, ['Key Responsibilities', 'key_responsibilities', 'Job Description', 'job_description'], '');
          const orgQualExp = getPropCaseInsensitive(matchedOrg, ['Qualifications & Experience', 'qualifications_and_experience', 'qualifications_experience', 'Qualification', 'qualification'], '');
          const orgReportLine = getPropCaseInsensitive(matchedOrg, ['Direct Reporting Line', 'direct_reporting_line', 'reporting_line'], '');
          const orgLineMgr = getPropCaseInsensitive(matchedOrg, ['Line Manager', 'line_manager', 'manager'], '');
          const orgDept = getPropCaseInsensitive(matchedOrg, ['Department', 'department', 'dept'], '');
          const orgWorkingDay = getPropCaseInsensitive(matchedOrg, ['Standart Working Day', 'Standard Working Day', 'standart_working_day', 'standard_working_day', 'standartworkingday', 'standardworkingday', 'working_day'], '');

          if (structIdKey) updates[structIdKey] = orgStructId;
          if (levelKey) updates[levelKey] = orgLevel;
          if (gradeKey) updates[gradeKey] = orgGrade;
          if (empTypeKey && orgContractType) updates[empTypeKey] = orgContractType;
          if (descKey) updates[descKey] = orgKeyResp;
          if (qualKey) updates[qualKey] = orgQualExp;
          if (reportLineKey) updates[reportLineKey] = orgReportLine;
          if (lineMgrKey) updates[lineMgrKey] = orgLineMgr;
          if (deptKey && orgDept) updates[deptKey] = orgDept;
          if (workingDayKey && orgWorkingDay) updates[workingDayKey] = orgWorkingDay;
        }

        setFormState({ ...formState, ...updates });
      };

      return (
        <div key={colKey}>
          <label className="block text-[11px] font-semibold text-gray-600 mb-1 truncate" title={colKey}>
            {labelText}
          </label>
          <select
            value={currentVal}
            onChange={(e) => handleJobTitleChange(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
          >
            <option value="">-- Pilih Job Title --</option>
            {jobTitleOptions.map((titleOpt, idx) => (
              <option key={`${titleOpt}-${idx}`} value={titleOpt}>
                {titleOpt}
              </option>
            ))}
          </select>
        </div>
      );
    }

    // 2. Field yang di-lock dari [Job Title] (organisation_structure)
    if (
      norm === 'jobstructureid' ||
      norm === 'structureid' ||
      norm === 'joblevel' ||
      norm === 'level' ||
      norm === 'jobgrade' ||
      norm === 'grade' ||
      norm === 'jobdescription' ||
      norm === 'jobdesc' ||
      norm === 'qualification' ||
      norm === 'directreportingline' ||
      norm === 'reportingline' ||
      norm === 'linemanager' ||
      norm === 'manager'
    ) {
      return renderLockedInput(currentVal);
    }

    // 3. Department -> Mengambil dari database organisation_structure yang sesuai
    if (norm === 'department' || norm === 'dept') {
      const orgDepts = orgStructures
        .map(o => getPropCaseInsensitive(o, ['Department', 'department', 'dept'], ''))
        .filter(Boolean);
      const options = [...new Set(orgDepts.length > 0 ? orgDepts : departments)].sort();
      if (currentVal && !options.includes(currentVal)) options.unshift(currentVal);
      return renderSelect(options, true, '-- Pilih Department --');
    }

    // 4. Company -> Di-lock isinya = User login Company
    if (norm === 'company' || norm === 'companyname' || norm === 'companyuid') {
      const userCompDisplay = currentVal || getPropCaseInsensitive(currentUser, ['company', 'Company Name', 'companyuid'], '');
      return renderLockedInput(userCompDisplay);
    }

    // 5. Employee ID & Audit Fields yang di-lock (Employee ID, LastEditBy, LastEditDate, CreatedBy, CreatedDate, Refresh)
    if (
      norm === 'employeeid' ||
      norm === 'id' ||
      norm === 'lasteditby' ||
      norm === 'lasteditdate' ||
      norm === 'createdby' ||
      norm === 'createddate' ||
      norm === 'refresh'
    ) {
      return renderLockedInput(currentVal);
    }

    // 5b. Personal Email hanya bisa diisi saat create, dan saat edit hanya bisa diubah jika Super Admin Mode aktif
    if (isEditMode && !isSuperAdminActive && (norm === 'personalemail' || norm === 'email')) {
      return renderLockedInput(currentVal);
    }

    // 6. Super Admin? -> Hanya bisa dirubah saat super admin mode active, isi enum = True, False
    if (norm === 'superadmin' || norm === 'issuperadmin') {
      return renderSelect(ENUM_TRUE_FALSE, true, '-- Pilih --', !isSuperAdminActive);
    }

    // 7. Authorised To Edit Schedule & Department Head? -> Enum = True, False
    if (
      norm === 'authorisedtoeditschedule' ||
      norm === 'authorizedtoeditschedule' ||
      norm === 'departmenthead' ||
      norm === 'isdepartmenthead'
    ) {
      return renderSelect(ENUM_TRUE_FALSE);
    }

    // 8. BANK_UID -> Reference ke table banks
    if (norm === 'bankuid' || norm === 'bankid') {
      const handleBankChange = (selectedBankUid) => {
        const updates = { [colKey]: selectedBankUid };
        const matchedBank = banksList.find(b => {
          const bUid = getPropCaseInsensitive(b, ['BANK_UID', 'bank_uid', 'bankuid', 'id', 'code', 'bank_code'], '');
          return bUid === selectedBankUid;
        });
        if (matchedBank) {
          const bankNameKey = findSiblingKey(['Bank Name', 'bank_name', 'bank']);
          const bankCodeKey = findSiblingKey(['Bank Code', 'bank_code']);
          const bName = getPropCaseInsensitive(matchedBank, ['bank_name', 'Bank Name', 'name', 'nama_bank'], '');
          const bCode = getPropCaseInsensitive(matchedBank, ['bank_code', 'Bank Code', 'code', 'kode_bank'], '');
          if (bankNameKey && bName) updates[bankNameKey] = bName;
          if (bankCodeKey && bCode) updates[bankCodeKey] = bCode;
        }
        setFormState({ ...formState, ...updates });
      };

      return (
        <div key={colKey}>
          <label className="block text-[11px] font-semibold text-gray-600 mb-1 truncate" title={colKey}>
            {labelText}
          </label>
          <select
            value={currentVal}
            onChange={(e) => handleBankChange(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
          >
            <option value="">-- Pilih Bank --</option>
            {banksList.map((b, idx) => {
              const bUid = getPropCaseInsensitive(b, ['BANK_UID', 'bank_uid', 'bankuid', 'id', 'code', 'bank_code'], '');
              const bName = getPropCaseInsensitive(b, ['bank_name', 'Bank Name', 'name', 'nama_bank'], '');
              const bCode = getPropCaseInsensitive(b, ['bank_code', 'Bank Code', 'code', 'kode_bank'], '');
              if (!bUid) return null;
              const optLabel = [bUid, bName, bCode ? `(${bCode})` : ''].filter(Boolean).join(' - ');
              return (
                <option key={`${bUid}-${idx}`} value={bUid}>
                  {optLabel}
                </option>
              );
            })}
            {currentVal && !banksList.some(b => getPropCaseInsensitive(b, ['BANK_UID', 'bank_uid', 'bankuid', 'id', 'code', 'bank_code'], '') === currentVal) && (
              <option value={currentVal}>{currentVal}</option>
            )}
          </select>
        </div>
      );
    }

    // 9. Enum Fields lainnya
    if (norm.includes('employeetype') || norm === 'type' || norm.includes('employmenttype')) {
      return renderSelect(EMPLOYEE_TYPES);
    }
    if (norm === 'educationlevel' || norm === 'education') {
      return renderSelect(ENUM_EDUCATION_LEVEL);
    }
    if (norm === 'nationality' || norm === 'kewarganegaraan') {
      return renderSelect(ENUM_NATIONALITY);
    }
    if (norm === 'standartworkingday' || norm === 'standardworkingday') {
      const options = [...ENUM_STANDART_WORKING_DAY];
      if (currentVal && !options.includes(currentVal)) {
        options.unshift(currentVal);
      }
      return renderSelect(options);
    }
    if (norm === 'gender' || norm === 'jeniskelamin') {
      return renderSelect(ENUM_GENDER);
    }
    if (norm === 'religion' || norm === 'agama') {
      return renderSelect(ENUM_RELIGION);
    }
    if (norm === 'bloodtype' || norm === 'golongandarah') {
      return renderSelect(ENUM_BLOOD_TYPE);
    }
    if (norm === 'maritalstatus') {
      return renderSelect(ENUM_MARITAL_STATUS);
    }
    if (norm === 'emergencyrelationship' || norm === 'emergencycontactrelationship' || norm === 'relationship') {
      return renderSelect(ENUM_EMERGENCY_RELATIONSHIP);
    }
    if (norm === 'ter' || norm === 'tercategory') {
      return renderSelect(ENUM_TER);
    }
    if (norm === 'descriptioncode' || norm === 'ptkp' || norm === 'taxcode') {
      return renderSelect(ENUM_DESCRIPTION_CODE);
    }
    if (norm === 'status') {
      return renderSelect(ENUM_STATUS, false);
    }
    if (
      norm === 'bpjskesehatanstatus' ||
      norm === 'bpjshealthstatus' ||
      norm === 'bpjsketenagakerjaanstatus' ||
      norm === 'bpjstkstatus'
    ) {
      return renderSelect(ENUM_BPJS_STATUS);
    }
    if (
      norm === 'eligibleforservicecharge' ||
      norm === 'servicechargeeligible' ||
      norm === 'eligibleforthr'
    ) {
      return renderSelect(ENUM_YES_NO);
    }

    // Default Input
    return (
      <div key={colKey}>
        <label className="block text-[11px] font-semibold text-gray-600 mb-1 truncate" title={colKey}>
          {labelText}
        </label>
        <input
          type={inputType}
          value={currentVal}
          onChange={(e) => setFormState({ ...formState, [colKey]: e.target.value })}
          placeholder={colKey}
          className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
        />
      </div>
    );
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

  const expiringContracts = useMemo(() => {
    if (!contractsList || contractsList.length === 0) return [];

    const parseContractDate = (val) => {
      if (!val || val === '-') return null;
      const str = String(val).trim();
      if (!str) return null;

      const mIso = str.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
      if (mIso) {
        return new Date(parseInt(mIso[1], 10), parseInt(mIso[2], 10) - 1, parseInt(mIso[3], 10));
      }

      const mSlash = str.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
      if (mSlash) {
        const p1 = parseInt(mSlash[1], 10);
        const p2 = parseInt(mSlash[2], 10);
        const y = parseInt(mSlash[3], 10);
        if (p2 > 12 && p1 <= 12) {
          return new Date(y, p1 - 1, p2);
        }
        return new Date(y, p2 - 1, p1);
      }

      const parsed = new Date(str);
      if (!isNaN(parsed.getTime())) {
        return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
      }
      return null;
    };

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const threeMonthsFromNow = new Date(now.getFullYear(), now.getMonth() + 3, now.getDate());
    const userCompany = getLoggedInCompanyRaw().toLowerCase();
    const defaultAvatar = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png';

    const closedStatuses = ['expired', 'end contract', 'inactive', 'renewed', 'completed', 'terminated', 'cancelled', 'canceled', 'tidak aktif', 'selesai'];
    const latestByEmpKey = new Map();

    contractsList.forEach((contract, idx) => {
      const cStatus = getPropCaseInsensitive(contract, ['Status', 'status', 'Contract Status', 'contract_status'], '').toLowerCase();
      if (cStatus && closedStatuses.includes(cStatus)) return;

      const contractComp = getPropCaseInsensitive(contract, ['company', 'Company', 'Company Name', 'company_name', 'companyuid', 'company_uid'], '');
      if (userCompany && !isSameCompany(contractComp, userCompany)) return;

      const cEmpId = getPropCaseInsensitive(contract, ['Employee ID', 'employee_id', 'employeeid', 'emp_id', 'employee_uid', 'Employee', 'employee', 'user_uid'], '');
      const cEmail = getPropCaseInsensitive(contract, ['Email', 'email', 'Personal Email', 'personal_email', 'Employee work email', 'work_email', 'work email', 'employee_email'], '');
      const cName = getPropCaseInsensitive(contract, ['Employee Name', 'employee_name', 'Full Name', 'fullname', 'full_name', 'Name', 'name', 'nama'], '');

      const matchedEmp = employees.find(emp => {
        const eId = (emp.empId || '').trim().toLowerCase();
        const rawId = emp.raw?.id !== undefined && emp.raw?.id !== null ? String(emp.raw.id).trim().toLowerCase() : '';
        const eMail = (emp.email || '').trim().toLowerCase();
        const eWorkMail = (emp.workEmail || '').trim().toLowerCase();
        const eName = (emp.name || '').trim().toLowerCase();

        const targetId = cEmpId.toLowerCase();
        const targetEmail = cEmail.toLowerCase();
        const targetName = cName.toLowerCase();

        if (targetId && targetId !== '-') {
          if (eId === targetId || rawId === targetId || eMail === targetId || eWorkMail === targetId || eName === targetId) {
            return true;
          }
        }
        if (targetEmail && targetEmail !== '-') {
          if (eMail === targetEmail || eWorkMail === targetEmail) {
            return true;
          }
        }
        if (targetName && targetName !== '-') {
          if (eName === targetName) {
            return true;
          }
        }
        return false;
      });

      // Jika user punya filter company tapi baris contract tidak menyimpan kolom company, pastikan cocok dengan karyawan company tersebut
      if (userCompany && !contractComp && employees.length > 0 && !matchedEmp) {
        return;
      }

      // Lewati jika karyawan sudah Inactive / Resign / Off-Boarding di direktori
      if (matchedEmp) {
        const empStatusLower = (matchedEmp.status || '').toLowerCase();
        if (empStatusLower.includes('inactive') || empStatusLower.includes('resign') || empStatusLower.includes('off')) {
          return;
        }
      }

      const endDateRaw = getPropCaseInsensitive(
        contract,
        ['End Date', 'end_date', 'enddate', 'Contract End Date', 'contract_end_date', 'end date', 'tanggal_berakhir', 'tgl_berakhir'],
        ''
      );
      const startDateRaw = getPropCaseInsensitive(
        contract,
        ['Start Date', 'start_date', 'startdate', 'Contract Start Date', 'contract_start_date', 'start date'],
        ''
      );
      const parsedEnd = parseContractDate(endDateRaw);
      const parsedStart = parseContractDate(startDateRaw);

      const groupKey = matchedEmp
        ? `emp_${matchedEmp.empId !== '-' ? matchedEmp.empId : matchedEmp.name}`
        : `raw_${(cEmpId || cEmail || cName || idx).toString().toLowerCase()}`;

      const candidate = {
        contract,
        matchedEmp,
        endDateRaw,
        parsedEnd,
        parsedStart,
        cName,
        cEmpId
      };

      const existing = latestByEmpKey.get(groupKey);
      if (!existing) {
        latestByEmpKey.set(groupKey, candidate);
      } else {
        // Pilih kontrak terbaru untuk karyawan yang sama
        const candEndTime = parsedEnd ? parsedEnd.getTime() : (parsedStart ? parsedStart.getTime() + 315360000000 : 0);
        const existEndTime = existing.parsedEnd ? existing.parsedEnd.getTime() : (existing.parsedStart ? existing.parsedStart.getTime() + 315360000000 : 0);
        if (candEndTime >= existEndTime) {
          latestByEmpKey.set(groupKey, candidate);
        }
      }
    });

    const results = [];
    latestByEmpKey.forEach(({ contract, matchedEmp, endDateRaw, parsedEnd, cName }) => {
      if (!parsedEnd || isNaN(parsedEnd.getTime())) return;

      // Jika karyawan sudah Permanent di direktori dan kontrak lama sudah lewat hari ini, lewati kontrak historis tersebut
      if (matchedEmp && (matchedEmp.empType || '').toLowerCase() === 'permanent' && parsedEnd < todayStart) {
        return;
      }

      // Filter utama: [End Date] < 3 bulan dari sekarang
      if (parsedEnd < threeMonthsFromNow) {
        const name = matchedEmp?.name || cName || getPropCaseInsensitive(contract, ['Employee ID', 'employee_id'], 'Employee');
        const jobTitle = matchedEmp?.jobTitle && matchedEmp.jobTitle !== '-'
          ? matchedEmp.jobTitle
          : getPropCaseInsensitive(contract, ['Job Title', 'job_title', 'position', 'jabatan'], '-');
        const photo = matchedEmp?.photo || getPropCaseInsensitive(contract, ['link', 'Link', 'photo', 'picture', 'avatar'], defaultAvatar);
        const phone = matchedEmp?.phone || getPropCaseInsensitive(contract, ['Phone Number', 'phone_number', 'phone', 'telepon'], '-');

        results.push({
          name,
          jobTitle,
          photo,
          phone,
          endDate: endDateRaw,
          endDateObj: parsedEnd,
          employee: matchedEmp || null,
          rawContract: contract
        });
      }
    });

    return results.sort((a, b) => a.endDateObj - b.endDateObj);
  }, [contractsList, employees, getLoggedInCompanyRaw, isSameCompany]);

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

      {/* Accordion 3: Contracts Ending (< 3 Months) */}
      {expiringContracts.length > 0 && (
        <div className="mb-4 sm:mb-5 border-l-4 border-amber-500 bg-amber-50/40 rounded-r-xl overflow-hidden shadow-xs">
          <div 
            onClick={() => setShowExpContract(!showExpContract)}
            className="w-full flex items-center justify-between p-3 sm:p-4 hover:bg-amber-100/60 transition cursor-pointer select-none"
          >
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
              </svg>
              <h4 className="font-bold text-amber-900 text-sm">{t.expContractTitle}</h4>
              <span className="bg-amber-200 text-amber-800 text-[10px] font-black px-2 py-0.5 rounded-full ml-1">
                {expiringContracts.length}
              </span>
            </div>
            <span className="text-xs font-semibold text-amber-600 hover:text-amber-700">
              {showExpContract ? t.closeStr : t.openStr}
            </span>
          </div>

          {showExpContract && (
            <div className="p-3 sm:p-4 pt-0 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {expiringContracts.map((item, i) => (
                <div 
                  key={i} 
                  onClick={() => item.employee && handleSelectEmployee(item.employee, 'contract')}
                  className={`bg-white border border-amber-100/80 rounded-2xl p-3.5 flex items-center justify-between shadow-xs hover:border-amber-300 transition ${item.employee ? 'cursor-pointer' : ''}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img 
                      src={item.photo} 
                      alt={item.name} 
                      className="w-12 h-12 rounded-full object-cover border border-gray-200 bg-gray-50 shrink-0" 
                      onError={(e) => { e.target.src = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png'; }} 
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-gray-900 truncate" title={item.name}>
                        {item.name}
                      </p>
                      <p className="text-xs text-gray-500 truncate mb-2" title={item.jobTitle}>
                        {item.jobTitle}
                      </p>

                      {/* Badge Contract End Date */}
                      <div className="bg-amber-50/90 border border-amber-100 rounded-xl px-2.5 py-1.5 flex items-center gap-2 w-fit">
                        <svg className="w-4 h-4 text-amber-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                        </svg>
                        <div className="text-[11px] leading-tight">
                          <p className="text-amber-600 font-medium">{t.contractEndDate}</p>
                          <p className="text-amber-700 font-bold mt-0.5">
                            {formatDisplayDate(item.endDate)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <a 
                    href={formatWhatsappUrl(item.phone)} 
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
        const raw = selectedEmployee.raw || {};

        const getField = (candidates, fallback = '-') => getPropCaseInsensitive(raw, candidates, fallback);

        // Helper baris label kiri - nilai kanan bold sesuai desain referensi
        const DetailRow = ({ label, value, valueClassName = 'text-gray-900 font-bold' }) => (
          <div className="flex items-start justify-between gap-4 py-2.5 border-b border-gray-100 text-xs">
            <span className="text-gray-500 font-medium shrink-0 max-w-[42%] leading-snug">{label}</span>
            <span className={`text-right break-words leading-snug ${valueClassName}`}>
              {value && String(value).trim() !== '' ? value : '-'}
            </span>
          </div>
        );

        const rawBarcodeUrl = getField(['Barcode URL', 'barcode_url', 'barcodeurl', 'qr_code', 'qrcode'], '');
        const qrSrc = rawBarcodeUrl && rawBarcodeUrl !== '-'
          ? rawBarcodeUrl
          : `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(selectedEmployee.empId || selectedEmployee.name)}`;

        return (
          <div
            onClick={handleCloseDetailModal}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              {/* Modal Top Bar (Action Buttons & Close) */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-gray-100 bg-slate-50/70 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-sm font-bold text-gray-800 truncate">{selectedEmployee.name}</span>
                  <span className="text-xs font-mono text-gray-500 bg-white px-2 py-0.5 rounded border border-gray-200">
                    {selectedEmployee.empId}
                  </span>
                  <StatusBadge status={selectedEmployee.status} />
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
                /* Form Edit Off-Boarding / Inactive */
                <form onSubmit={handleSaveStatusWorkflow} className="flex flex-col overflow-hidden">
                  <div className="p-6 overflow-y-auto space-y-5">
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

                    {/* Row 1.5: Last Working Date* (khusus form Off-Boarding) */}
                    {statusModalMode === 'Off-Boarding' && (
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 items-start sm:items-center">
                        <label className="sm:col-span-4 text-xs sm:text-sm font-medium text-gray-600">
                          {t.labelLastWorkingDate}<span className="text-blue-500 ml-0.5">*</span>
                        </label>
                        <div className="sm:col-span-8">
                          <input
                            type="date"
                            value={statusForm.lastWorkingDate}
                            disabled={statusForm.isLastWorkingDateLocked}
                            readOnly={statusForm.isLastWorkingDateLocked}
                            onChange={(e) => setStatusForm({ ...statusForm, lastWorkingDate: e.target.value })}
                            className={`w-full px-3.5 py-2.5 border rounded-lg text-xs sm:text-sm outline-none transition ${
                              statusForm.isLastWorkingDateLocked
                                ? 'bg-gray-100 border-gray-200 text-gray-500 cursor-not-allowed'
                                : statusTouched && !statusForm.lastWorkingDate
                                  ? 'border-red-400 focus:ring-2 focus:ring-red-200 bg-white'
                                  : 'border-gray-300 focus:ring-2 focus:ring-blue-500 text-gray-800 bg-white'
                            }`}
                          />
                          {statusTouched && !statusForm.lastWorkingDate && (
                            <p className="mt-1.5 text-xs text-red-500 flex items-center gap-1.5">
                              <span className="w-4 h-4 rounded-full border border-red-500 inline-flex items-center justify-center text-[10px] font-bold">!</span>
                              <span>{t.reqEntry}</span>
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Row 2: BPJS Ketenagakerjaan */}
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

                    {/* Row 3: BPJS Kesehatan */}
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

                    {/* Row 4: Service Charge */}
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
                            {ENUM_STATUS.map(st => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Footer Form Off-Boarding / Inactive */}
                  <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-gray-100 bg-gray-50/50 shrink-0">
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
              ) : isEditingDetail ? (() => {
                // Helper untuk mencari key kolom asli di tabel database berdasarkan daftar kandidat nama
                const rawKeys = Object.keys(selectedEmployee.raw || {});
                const allAvailableCols = editableColumns.length > 0 ? editableColumns : rawKeys;

                const findColKey = (candidates) => {
                  for (const cand of candidates) {
                    const normCand = cand.toLowerCase().replace(/[^a-z0-9]/g, '');
                    const found = allAvailableCols.find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === normCand);
                    if (found) return found;
                  }
                  return null;
                };

                const renderEditFieldByKey = (colKey, fallbackLabel = null) =>
                  renderStructuredFormField({
                    colKey,
                    fallbackLabel,
                    formState: editForm,
                    setFormState: setEditForm,
                    allCols: allAvailableCols,
                    isEditMode: true
                  });

                                // Definisi field per grup sesuai susunan tab Detail
                const personalMainDefs = [
                  { label: 'Full Name', cands: ['name', 'nama', 'fullname', 'full_name'] },
                  { label: 'Known As', cands: ['Known As', 'known_as', 'knownas', 'nickname'] },
                  { label: 'Personal Email', cands: ['Personal Email', 'personal_email', 'email', 'Email'] },
                  { label: 'Nationality', cands: ['Nationality', 'nationality', 'kewarganegaraan'] },
                  { label: 'Phone Number', cands: ['Phone Number', 'phone_number', 'phone', 'telepon'] },
                  { label: 'Gender', cands: ['Gender', 'gender', 'jenis_kelamin'] },
                  { label: 'Date of Birth', cands: ['Date of Birth', 'date_of_birth', 'dob', 'birth_date'] },
                  { label: 'Place of Birth', cands: ['Place of Birth', 'place_of_birth', 'birth_place'] },
                  { label: 'Religion', cands: ['Religion', 'religion', 'agama'] },
                  { label: 'Blood Type', cands: ['Blood Type', 'blood_type', 'golongan_darah'] },
                  { label: 'Marital Status', cands: ['Marital Status', 'marital_status', 'maritalstatus'] },
                  { label: 'Residential Address', cands: ['Residential Address', 'residential_address', 'address'] },
                  { label: 'Size T-Shirt', cands: ['Size T-Shirt', 'size_t_shirt', 'tshirt_size', 'size_tshirt'] },
                  { label: 'Size Shoes', cands: ['Size Shoes', 'size_shoes', 'shoe_size'] },
                  { label: 'Education Level', cands: ['Education Level', 'education_level', 'education'] },
                ];

                const personalIdCardDefs = [
                  { label: 'KTP Number', cands: ['KTP Number', 'ktp_number', 'nik', 'id_card_number'] },
                  { label: 'KK Number', cands: ['KK Number', 'kk_number', 'family_card_number'] },
                  { label: 'Citizen ID Address', cands: ['Citizen ID Address', 'citizen_id_address', 'ktp_address'] },
                  { label: 'NPWP Number', cands: ['NPWP Number', 'npwp_number', 'npwp'] },
                  { label: 'NPWP Address', cands: ['NPWP Address', 'npwp_address'] },
                ];

                const personalEmergencyDefs = [
                  { label: 'Emergency Contact Name', cands: ['Emergency Contact Name', 'emergency_contact_name', 'emergency_name'] },
                  { label: 'Emergency Relationship', cands: ['Emergency Relationship', 'emergency_relationship', 'relationship'] },
                  { label: 'Emergency Contact Number', cands: ['Emergency Contact Number', 'emergency_contact_number', 'emergency_phone'] },
                ];

                const detailsMainDefs = [
                  { label: 'Employee ID', cands: ['Employee ID', 'employee_id', 'employeeid', 'id'] },
                  { label: 'Standart Working Day', cands: ['Standart Working Day', 'Standard Working Day', 'standart_working_day', 'standard_working_day', 'standartworkingday', 'standardworkingday'] },
                  { label: 'Job Structure ID', cands: ['Job Structure ID', 'job_structure_id', 'jobstructureid', 'structure_id'] },
                  { label: 'Department', cands: ['Department', 'department', 'dept'] },
                  { label: 'Job Title', cands: ['Job Title', 'job_title', 'position'] },
                  { label: 'Job Level', cands: ['Job Level', 'job_level', 'level'] },
                  { label: 'Job Grade', cands: ['Job Grade', 'job_grade', 'grade'] },
                  { label: 'Join Date', cands: ['Join Date', 'join_date', 'joindate', 'date_of_joining'] },
                  { label: 'Employee Type', cands: ['Employee Type', 'employee_type', 'employeetype', 'type', 'employment_type'] },
                  { label: 'Job Description', cands: ['Job Description', 'job_description', 'job_desc'] },
                  { label: 'Qualification', cands: ['Qualification', 'qualification'] },
                  { label: 'Status', cands: ['Status', 'status', 'STATUS'] },
                  { label: 'Employee Work Email', cands: ['Employee work email', 'work_email', 'work email'] },
                  { label: 'Direct Reporting Line', cands: ['Direct Reporting Line', 'direct_reporting_line', 'reporting_line'] },
                  { label: 'Line Manager', cands: ['Line Manager', 'line_manager', 'manager'] },
                  { label: 'Company', cands: ['Company', 'Company Name', 'companyuid', 'company_uid'] },
                ];

                const detailsLeaveDefs = [
                  { label: 'Annual Leave Balance', cands: ['Annual Leave Balance', 'annual_leave_balance', 'Annual Leave', 'annual_leave', 'cuti_tahunan'] },
                  { label: 'Day Off Payment Balance', cands: ['Day Off Payment Balance', 'day_off_payment_balance', 'Day Off Payment', 'day_off_payment', 'dp'] },
                  { label: 'Extra Off Balance', cands: ['Extra Off Balance', 'extra_off_balance', 'Extra Off', 'extra_off'] },
                ];

                const bankInfoDefs = [
                  { label: 'BANK_UID', cands: ['BANK_UID', 'bank_uid', 'bankuid'] },
                  { label: 'Bank Name', cands: ['Bank Name', 'bank_name', 'bank'] },
                  { label: 'Bank Code', cands: ['Bank Code', 'bank_code'] },
                  { label: 'Bank Account Name', cands: ['Bank Account Name', 'bank_account_name', 'account_name'] },
                  { label: 'Bank Account Number', cands: ['Bank Account Number', 'bank_account_number', 'account_number'] },
                ];

                const bankBpjsDefs = [
                  { label: 'Bpjs Ketenagakerjaan Number', cands: ['Bpjs Ketenagakerjaan Number', 'bpjs_ketenagakerjaan_number', 'bpjs_tk'] },
                  { label: 'BPJS Ketenagakerjaan Status', cands: ['BPJS Ketenagakerjaan Status', 'bpjs_ketenagakerjaan_status', 'bpjs_tk_status'] },
                  { label: 'Bpjs Health Number', cands: ['Bpjs Health Number', 'bpjs_health_number', 'bpjs_kesehatan_number', 'bpjs_kesehatan'] },
                  { label: 'BPJS Kesehatan Status', cands: ['BPJS Kesehatan Status', 'bpjs_kesehatan_status', 'bpjs_kes_status'] },
                ];

                const bankSalaryDefs = [
                  { label: 'Basic Salary', cands: ['Basic Salary', 'basic_salary', 'gaji_pokok'] },
                  { label: 'Position Allowance', cands: ['Position Allowance', 'position_allowance', 'tunjangan_jabatan'] },
                  { label: 'Travel & Communication Allowance', cands: ['Travel & Communication Allowance', 'travel_communication_allowance', 'travel_allowance'] },
                  { label: 'Meal Allowance', cands: ['Meal Allowance', 'meal_allowance', 'tunjangan_makan'] },
                  { label: 'Other Allowance', cands: ['Other Allowance', 'other_allowance'] },
                  { label: 'Eligible for Service Charge?', cands: ['Eligible for Service Charge?', 'Eligible for Service Charge', 'eligible_for_service_charge', 'service_charge_eligible'] },
                ];

                const bankTaxDefs = [
                  { label: 'Ter', cands: ['Ter', 'TER', 'ter_category'] },
                  { label: 'Description Code', cands: ['Description Code', 'description_code', 'ptkp', 'tax_code'] },
                ];

                const usedEditKeys = new Set();
                const mapDefsToKeys = (defs) => {
                  const mapped = [];
                  defs.forEach(d => {
                    const key = findColKey(d.cands);
                    if (key && !usedEditKeys.has(key)) {
                      usedEditKeys.add(key);
                      mapped.push({ key, label: d.label });
                    }
                  });
                  return mapped;
                };

                const editPersonalMain = mapDefsToKeys(personalMainDefs);
                const editPersonalIdCard = mapDefsToKeys(personalIdCardDefs);
                const editPersonalEmergency = mapDefsToKeys(personalEmergencyDefs);
                const editDetailsMain = mapDefsToKeys(detailsMainDefs);
                const editDetailsLeave = mapDefsToKeys(detailsLeaveDefs);
                const editBankInfo = mapDefsToKeys(bankInfoDefs);
                const editBankBpjs = mapDefsToKeys(bankBpjsDefs);
                const editBankSalary = mapDefsToKeys(bankSalaryDefs);
                const editBankTax = mapDefsToKeys(bankTaxDefs);

                const extraEditPersonal = [];
                const extraEditBank = [];
                const extraEditDetails = [];

                allAvailableCols.forEach(col => {
                  if (usedEditKeys.has(col)) return;
                  const norm = col.toLowerCase().replace(/[^a-z0-9]/g, '');
                  if (
                    norm.includes('bank') || norm.includes('salary') || norm.includes('allowance') ||
                    norm.includes('bpjs') || norm.includes('tax') || norm.includes('ter') ||
                    norm.includes('benefit') || norm.includes('ptkp') || norm.includes('npwp') ||
                    norm.includes('servicecharge') || norm.includes('payroll') || norm.includes('wage') ||
                    norm.includes('incentive') || norm.includes('bonus')
                  ) {
                    extraEditBank.push(col);
                  } else if (
                    norm.includes('ktp') || norm.includes('kk') || norm.includes('birth') ||
                    norm.includes('address') || norm.includes('emergency') || norm.includes('religion') ||
                    norm.includes('marital') || norm.includes('gender') || norm.includes('blood') ||
                    norm.includes('education') || norm.includes('shirt') || norm.includes('shoe') ||
                    norm.includes('personal') || norm.includes('phone') || norm.includes('family') ||
                    norm.includes('spouse') || norm.includes('child') || norm.includes('nationality') ||
                    norm.includes('citizen')
                  ) {
                    extraEditPersonal.push(col);
                  } else {
                    extraEditDetails.push(col);
                  }
                });

                const reorderEditExtra = (arr, targetNorms, anchorNorms) => {
                  const targetIdx = arr.findIndex(k => targetNorms.includes(k.toLowerCase().replace(/[^a-z0-9]/g, '')));
                  if (targetIdx === -1) return;
                  const [targetCol] = arr.splice(targetIdx, 1);
                  const anchorIdx = arr.findIndex(k => anchorNorms.includes(k.toLowerCase().replace(/[^a-z0-9]/g, '')));
                  if (anchorIdx !== -1) {
                    arr.splice(anchorIdx + 1, 0, targetCol);
                  } else {
                    arr.push(targetCol);
                  }
                };
                reorderEditExtra(extraEditDetails, ['refresh'], ['createddate', 'createdat']);
                reorderEditExtra(extraEditDetails, ['eligibleforthr', 'eligiblethr'], ['superadmin', 'issuperadmin']);

                const currentEditTab = ['personal', 'details', 'bank'].includes(activeDetailTab) ? activeDetailTab : 'personal';

                return (
                  <form onSubmit={handleUpdateEmployee} className="flex flex-col overflow-hidden flex-1">
                    {/* Edit Mode Navigation Tabs (Personal Information | Employee Details | Bank & Benefit) */}
                    <div className="flex items-center justify-between border-b border-gray-200 px-5 overflow-x-auto bg-white shrink-0">
                      <div className="flex items-center">
                        {[
                          { id: 'personal', label: t.tabPersonalInfo },
                          { id: 'details', label: t.tabEmpDetails },
                          { id: 'bank', label: t.tabBankBenefit },
                        ].map(tab => {
                          const active = currentEditTab === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setActiveDetailTab(tab.id)}
                              className={`px-4 py-3 text-xs sm:text-sm whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                                active
                                  ? 'border-blue-600 text-blue-600 font-bold'
                                  : 'border-transparent text-gray-600 font-semibold hover:text-gray-900'
                              }`}
                            >
                              {tab.label}
                            </button>
                          );
                        })}
                      </div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 hidden sm:inline">
                        {t.editModalTitle}
                      </span>
                    </div>

                    {/* Edit Tab Content */}
                    <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-6">
                      {editError && (
                        <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                          {editError}
                        </div>
                      )}

                      {currentEditTab === 'personal' && (
                        <div className="space-y-6">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {editPersonalMain.map(item => renderEditFieldByKey(item.key, item.label))}
                          </div>

                          {editPersonalIdCard.length > 0 && (
                            <div>
                              <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-3">
                                {t.secIdCard}
                              </h5>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                {editPersonalIdCard.map(item => renderEditFieldByKey(item.key, item.label))}
                              </div>
                            </div>
                          )}

                          {editPersonalEmergency.length > 0 && (
                            <div>
                              <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-3">
                                {t.secEmergencyContact}
                              </h5>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                {editPersonalEmergency.map(item => renderEditFieldByKey(item.key, item.label))}
                              </div>
                            </div>
                          )}

                          {extraEditPersonal.length > 0 && (
                            <div>
                              <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-3">
                                Additional Personal Data
                              </h5>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                {extraEditPersonal.map(col => renderEditFieldByKey(col))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {currentEditTab === 'details' && (
                        <div className="space-y-6">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {editDetailsMain.map(item => renderEditFieldByKey(item.key, item.label))}
                          </div>

                          {editDetailsLeave.length > 0 && (
                            <div>
                              <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-3">
                                {t.secLeaveBalance}
                              </h5>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                                {editDetailsLeave.map(item => renderEditFieldByKey(item.key, item.label))}
                              </div>
                            </div>
                          )}

                          {extraEditDetails.length > 0 && (
                            <div>
                              <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-3">
                                Other Employee Records
                              </h5>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                {extraEditDetails.map(col => renderEditFieldByKey(col))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {currentEditTab === 'bank' && (
                        <div className="space-y-6">
                          {editBankInfo.length > 0 && (
                            <div>
                              <div className="bg-blue-50/90 border border-blue-100 rounded-lg px-3.5 py-2 mb-3">
                                <h5 className="text-xs sm:text-sm font-bold text-gray-800">
                                  {t.secBankInfo}
                                </h5>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                {editBankInfo.map(item => renderEditFieldByKey(item.key, item.label))}
                              </div>
                            </div>
                          )}

                          {editBankBpjs.length > 0 && (
                            <div>
                              <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-3">
                                {t.secBpjs}
                              </h5>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                {editBankBpjs.map(item => renderEditFieldByKey(item.key, item.label))}
                              </div>
                            </div>
                          )}

                          {editBankSalary.length > 0 && (
                            <div>
                              <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-3">
                                {t.secSalary}
                              </h5>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                {editBankSalary.map(item => renderEditFieldByKey(item.key, item.label))}
                              </div>
                            </div>
                          )}

                          {editBankTax.length > 0 && (
                            <div>
                              <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-3">
                                {t.secIncomeTax}
                              </h5>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                {editBankTax.map(item => renderEditFieldByKey(item.key, item.label))}
                              </div>
                            </div>
                          )}

                          {extraEditBank.length > 0 && (
                            <div>
                              <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-3">
                                Additional Benefit & Payroll Data
                              </h5>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                {extraEditBank.map(col => renderEditFieldByKey(col))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Edit Footer */}
                    <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-gray-100 bg-gray-50/50 shrink-0">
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
                );
              })() : (
                <>
                  {/* Navigation Tabs (Personal Information | Employee Details | Bank & Benefit | Payslip | Contract) */}
                  <div className="flex items-center border-b border-gray-200 px-5 overflow-x-auto bg-white shrink-0">
                    {[
                      { id: 'personal', label: t.tabPersonalInfo },
                      { id: 'details', label: t.tabEmpDetails },
                      { id: 'bank', label: t.tabBankBenefit },
                      { id: 'payslip', label: t.tabPayslip },
                      { id: 'contract', label: t.tabContract || 'Contract' },
                    ].map(tab => {
                      const active = activeDetailTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveDetailTab(tab.id)}
                          className={`px-4 py-3 text-xs sm:text-sm whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                            active
                              ? 'border-blue-600 text-blue-600 font-bold'
                              : 'border-transparent text-gray-600 font-semibold hover:text-gray-900'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Tab Content Body */}
                  <div className="p-5 sm:p-6 overflow-y-auto flex-1">
                    {/* TAB 1, 2, 3: DYNAMIC + CATEGORIZED ALL COLUMNS FROM employee_directory */}
                    {(['personal', 'details', 'bank'].includes(activeDetailTab)) && (() => {
                      // Daftar kunci yang sudah di-mapping secara eksplisit agar tidak duplikat
                      const explicitPersonalKeys = new Set([
                        'name', 'nama', 'fullname', 'full_name',
                        'knownas', 'nickname',
                        'phonenumber', 'phone', 'telepon',
                        'dateofbirth', 'dob', 'birthdate',
                        'religion', 'agama',
                        'maritalstatus',
                        'sizetshirt', 'tshirtsize',
                        'educationlevel', 'education',
                        'personalemail', 'email',
                        'gender', 'jeniskelamin',
                        'placeofbirth', 'birthplace',
                        'bloodtype', 'golongandarah',
                        'residentialaddress', 'address',
                        'sizeshoes', 'shoesize',
                        'ktpnumber', 'nik', 'idcardnumber',
                        'citizenidaddress', 'ktpaddress',
                        'npwpaddress',
                        'kknumber', 'familycardnumber',
                        'npwpnumber', 'npwp',
                        'emergencycontactname', 'emergencyname',
                        'emergencycontactnumber', 'emergencyphone',
                        'emergencyrelationship', 'relationship'
                      ]);

                      const explicitDetailsKeys = new Set([
                        'employeeid', 'id',
                        'jobstructureid', 'structureid',
                        'jobtitle', 'position',
                        'jobgrade', 'grade',
                        'jobdescription', 'jobdesc',
                        'qualification',
                        'standartworkingday', 'standardworkingday',
                        'directreportingline', 'reportingline',
                        'department', 'dept',
                        'joblevel', 'level',
                        'joindate', 'dateofjoining',
                        'monthssincejoindate',
                        'noofdaysworkedon1stmonth', 'noofdaysworkedonfirstmonth',
                        'employeeworkemail', 'workemail',
                        'linemanager', 'manager',
                        'employeetype', 'type', 'employmenttype',
                        'status',
                        'company', 'companyname', 'companyuid',
                        'lastworkingdate', 'lastworkingday',
                        'annualleave', 'annualleavebalance', 'cutitahunan',
                        'extraoff', 'extraoffbalance',
                        'dayoffpayment', 'dayoffpaymentbalance', 'dp'
                      ]);

                      const explicitBankKeys = new Set([
                        'bankname', 'bank',
                        'bankaccountname', 'accountname',
                        'bankcode',
                        'bankaccountnumber', 'accountnumber',
                        'bpjsketenagakerjaannumber', 'bpjstk', 'bpjsketenagakerjaanstatus', 'haveyouoffboardedthemforbpjsketenagakerjaanstatus',
                        'bpjshealthnumber', 'bpjskesehatannumber', 'bpjskesehatan', 'bpjskesehatanstatus', 'haveyouoffboardedthemforbpjskesehatanstatus',
                        'haveyoupaidthelastservicecharge', 'paidlastservicecharge', 'servicechargepaid', 'lastservicecharge',
                        'basicsalary', 'gajipokok',
                        'travelcommunicationallowance', 'travelallowance',
                        'otherallowance',
                        'positionalowance', 'positionallowance', 'tunjanganjabatan',
                        'mealallowance', 'tunjanganmakan',
                        'ter', 'tercategory',
                        'descriptioncode', 'ptkp', 'taxcode'
                      ]);

                      const ignoredSystemKeys = new Set([
                        'barcodeurl', 'qrcode', 'qr_code', 'image', 'link', 'photo', 'picture', 'avatar', 'uuid'
                      ]);

                      const allExplicitAndIgnored = new Set([
                        ...explicitPersonalKeys,
                        ...explicitDetailsKeys,
                        ...explicitBankKeys,
                        ...ignoredSystemKeys
                      ]);

                      // Kelompokkan semua kolom tambahan/lainnya dari database agar 100% data muncul tanpa terlewat
                      const unmappedPersonal = [];
                      const unmappedBank = [];
                      const unmappedDetails = [];

                      Object.entries(raw).forEach(([k, v]) => {
                        const norm = k.toLowerCase().replace(/[^a-z0-9]/g, '');
                        if (allExplicitAndIgnored.has(norm)) return;

                        const displayVal = v !== null && v !== undefined && String(v).trim() !== '' ? String(v).trim() : '-';
                        const item = { key: k, label: formatColumnLabel(k), value: displayVal };

                        if (
                          norm.includes('bank') || norm.includes('salary') || norm.includes('allowance') ||
                          norm.includes('bpjs') || norm.includes('tax') || norm.includes('ter') ||
                          norm.includes('benefit') || norm.includes('ptkp') || norm.includes('npwp') ||
                          norm.includes('servicecharge') || norm.includes('payroll') || norm.includes('wage') ||
                          norm.includes('incentive') || norm.includes('bonus')
                        ) {
                          unmappedBank.push(item);
                        } else if (
                          norm.includes('ktp') || norm.includes('kk') || norm.includes('birth') ||
                          norm.includes('address') || norm.includes('emergency') || norm.includes('religion') ||
                          norm.includes('marital') || norm.includes('gender') || norm.includes('blood') ||
                          norm.includes('education') || norm.includes('shirt') || norm.includes('shoe') ||
                          norm.includes('personal') || norm.includes('phone') || norm.includes('family') ||
                          norm.includes('spouse') || norm.includes('child') || norm.includes('nationality') ||
                          norm.includes('citizen')
                        ) {
                          unmappedPersonal.push(item);
                        } else {
                          unmappedDetails.push(item);
                        }
                      });

                      // Urutkan unmappedDetails agar Refresh di bawah CreatedDate dan Eligible For THR? di bawah Super Admin?
                      if (unmappedDetails.length > 0) {
                        const extractAndInsertAfter = (arr, targetNorms, anchorNorms) => {
                          const targetIdx = arr.findIndex(it => targetNorms.includes(it.key.toLowerCase().replace(/[^a-z0-9]/g, '')));
                          if (targetIdx === -1) return arr;
                          const [targetItem] = arr.splice(targetIdx, 1);
                          const anchorIdx = arr.findIndex(it => anchorNorms.includes(it.key.toLowerCase().replace(/[^a-z0-9]/g, '')));
                          if (anchorIdx !== -1) {
                            arr.splice(anchorIdx + 1, 0, targetItem);
                          } else {
                            arr.push(targetItem);
                          }
                          return arr;
                        };
                        extractAndInsertAfter(unmappedDetails, ['refresh'], ['createddate', 'createdat']);
                        extractAndInsertAfter(unmappedDetails, ['eligibleforthr', 'eligiblethr'], ['superadmin', 'issuperadmin']);
                      }

                      const renderTwoColItems = (items) => {
                        if (!items || items.length === 0) return null;
                        const half = Math.ceil(items.length / 2);
                        const left = items.slice(0, half);
                        const right = items.slice(half);
                        return (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
                            <div>
                              {left.map(it => (
                                <DetailRow key={it.key} label={it.label} value={it.value} />
                              ))}
                            </div>
                            <div>
                              {right.map(it => (
                                <DetailRow key={it.key} label={it.label} value={it.value} />
                              ))}
                            </div>
                          </div>
                        );
                      };

                      if (activeDetailTab === 'personal') {
                        return (
                          <div className="space-y-6">
                            {/* Centered Avatar with Blue Ring + Name */}
                            <div className="flex flex-col items-center text-center pt-1 pb-2">
                              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full p-1 border-[3px] border-blue-500 shadow-xs bg-white">
                                <img
                                  src={selectedEmployee.photo}
                                  alt={selectedEmployee.name}
                                  className="w-full h-full rounded-full object-cover bg-gray-50"
                                  onError={(e) => {
                                    e.target.src = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png';
                                  }}
                                />
                              </div>
                              <h3 className="text-base sm:text-lg font-bold text-gray-900 mt-3">
                                {selectedEmployee.name}
                              </h3>
                            </div>

                            {/* Personal Info 2-Column Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
                              <div>
                                <DetailRow label="Known As" value={getField(['Known As', 'known_as', 'knownas', 'nickname'])} />
                                <DetailRow label="Phone" value={getField(['Phone Number', 'phone_number', 'phone', 'telepon'])} />
                                <DetailRow label="Date of Birth" value={getField(['Date of Birth', 'date_of_birth', 'dob', 'birth_date'])} />
                                <DetailRow label="Religion" value={getField(['Religion', 'religion', 'agama'])} />
                                <DetailRow label="Marital Status" value={getField(['Marital Status', 'marital_status', 'maritalstatus'])} />
                                <DetailRow label="Size T-Shirt" value={getField(['Size T-Shirt', 'size_t_shirt', 'tshirt_size', 'size_tshirt'])} />
                                <DetailRow label="Education Level" value={getField(['Education Level', 'education_level', 'education'])} />
                              </div>

                              <div>
                                <DetailRow label="Personal Email" value={getField(['Personal Email', 'personal_email', 'email', 'Email'])} />
                                <DetailRow label="Nationality" value={getField(['Nationality', 'nationality', 'kewarganegaraan'])} />
                                <DetailRow label="Gender" value={getField(['Gender', 'gender', 'jenis_kelamin'])} />
                                <DetailRow label="Place of Birth" value={getField(['Place of Birth', 'place_of_birth', 'birth_place'])} />
                                <DetailRow label="Blood Type" value={getField(['Blood Type', 'blood_type', 'golongan_darah'])} />
                                <DetailRow label="Residential Address" value={getField(['Residential Address', 'residential_address', 'address'])} />
                                <DetailRow label="Size Shoes" value={getField(['Size Shoes', 'size_shoes', 'shoe_size'])} />
                              </div>
                            </div>

                            {/* Section: ID Card */}
                            <div>
                              <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-2">
                                {t.secIdCard}
                              </h5>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
                                <div>
                                  <DetailRow label="KTP Number" value={getField(['KTP Number', 'ktp_number', 'nik', 'id_card_number'])} />
                                  <DetailRow label="Citizen ID Address" value={getField(['Citizen ID Address', 'citizen_id_address', 'ktp_address'])} />
                                  <DetailRow label="NPWP Address" value={getField(['NPWP Address', 'npwp_address'])} />
                                </div>
                                <div>
                                  <DetailRow label="KK Number" value={getField(['KK Number', 'kk_number', 'family_card_number'])} />
                                  <DetailRow label="NPWP Number" value={getField(['NPWP Number', 'npwp_number', 'npwp'])} />
                                </div>
                              </div>
                            </div>

                            {/* Section: Emergency Contact */}
                            <div>
                              <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-2">
                                {t.secEmergencyContact}
                              </h5>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
                                <div>
                                  <DetailRow label="Emergency Contact Name" value={getField(['Emergency Contact Name', 'emergency_contact_name', 'emergency_name'])} />
                                  <DetailRow label="Emergency Contact Number" value={getField(['Emergency Contact Number', 'emergency_contact_number', 'emergency_phone'])} />
                                </div>
                                <div>
                                  <DetailRow label="Emergency Relationship" value={getField(['Emergency Relationship', 'emergency_relationship', 'relationship'])} />
                                </div>
                              </div>
                            </div>

                            {/* Kolom Personal Tambahan dari employee_directory */}
                            {unmappedPersonal.length > 0 && (
                              <div>
                                <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-2">
                                  Additional Personal Data
                                </h5>
                                {renderTwoColItems(unmappedPersonal)}
                              </div>
                            )}
                          </div>
                        );
                      }

                      if (activeDetailTab === 'details') {
                        return (
                          <div className="space-y-6">
                            {/* Employee Barcode Box */}
                            <div className="border border-gray-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 bg-white">
                              <div>
                                <h5 className="text-sm font-bold text-gray-900">{t.barcodeTitle}</h5>
                                <p className="text-xs text-gray-500 mt-0.5">{t.barcodeSub}</p>
                              </div>

                              <div
                                onClick={() => setIsBarcodeEnlarged(true)}
                                className="border border-gray-200 rounded-xl p-3 flex flex-col items-center justify-center cursor-pointer hover:border-blue-400 hover:shadow-xs transition bg-white shrink-0"
                              >
                                <img
                                  src={qrSrc}
                                  alt="Employee Barcode"
                                  className="w-24 h-24 object-contain"
                                />
                                <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600">
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
                                  </svg>
                                  <span>{t.enlargeStr}</span>
                                </span>
                              </div>
                            </div>

                            {/* Employment Fields 2-Column Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
                              <div>
                                <DetailRow label="Employee ID" value={selectedEmployee.empId} />
                                <DetailRow label="Job Structure ID" value={getField(['Job Structure ID', 'job_structure_id', 'jobstructureid', 'structure_id'])} />
                                <DetailRow label="Job Title" value={selectedEmployee.jobTitle} />
                                <DetailRow label="Job Grade" value={getField(['Job Grade', 'job_grade', 'grade'])} />
                                <DetailRow label="Employee Type" value={selectedEmployee.empType} />
                                <DetailRow label="Job Description" value={getField(['Job Description', 'job_description', 'job_desc'])} />
                                <DetailRow label="Qualification" value={getField(['Qualification', 'qualification'])} />
                              </div>

                              <div>
                                <DetailRow label="Standart Working Day" value={getField(['Standart Working Day', 'Standard Working Day', 'standart_working_day', 'standard_working_day', 'standartworkingday', 'standardworkingday'])} />
                                <DetailRow label="Department" value={selectedEmployee.dept} />
                                <DetailRow label="Job Level" value={getField(['Job Level', 'job_level', 'level'])} />
                                <DetailRow label="Join Date" value={getField(['Join Date', 'join_date', 'joindate', 'date_of_joining'])} />
                                <DetailRow label="Months Since Join Date" value={getField(['Months Since Join Date', 'months_since_join_date', 'monthssincejoindate'])} />
                                <DetailRow label="No Of Days Worked On 1st Month" value={getField(['No Of Days Worked On 1st Month', 'no_of_days_worked_on_1st_month', 'noofdaysworkedon1stmonth'])} />
                                <DetailRow label="Status" value={selectedEmployee.status} />
                                <DetailRow label="Employee Work Email" value={selectedEmployee.workEmail} />
                                <DetailRow label="Direct Reporting Line" value={getField(['Direct Reporting Line', 'direct_reporting_line', 'reporting_line'])} />
                                <DetailRow label="Line Manager" value={getField(['Line Manager', 'line_manager', 'manager'])} />
                                <DetailRow label="Company" value={getField(['Company', 'Company Name', 'companyuid', 'company_uid'])} />
                                <DetailRow label="Last Working Date" value={formatDisplayDate(selectedEmployee.lastWorkingDate)} />
                              </div>
                            </div>

                            {/* Section: Leave Balance */}
                            <div>
                              <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-2">
                                {t.secLeaveBalance}
                              </h5>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
                                <div>
                                  <DetailRow label="Annual Leave Balance" value={getField(['Annual Leave Balance', 'annual_leave_balance', 'Annual Leave', 'annual_leave', 'cuti_tahunan'])} />
                                  <DetailRow label="Extra Off Balance" value={getField(['Extra Off Balance', 'extra_off_balance', 'Extra Off', 'extra_off'])} />
                                </div>
                                <div>
                                  <DetailRow label="Day Off Payment Balance" value={getField(['Day Off Payment Balance', 'day_off_payment_balance', 'Day Off Payment', 'day_off_payment', 'dp'])} />
                                </div>
                              </div>
                            </div>

                            {/* Seluruh Kolom Lainnya dari employee_directory */}
                            {unmappedDetails.length > 0 && (
                              <div>
                                <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-2">
                                  Other Employee Records
                                </h5>
                                {renderTwoColItems(unmappedDetails)}
                              </div>
                            )}
                          </div>
                        );
                      }

                      if (activeDetailTab === 'bank') {
                        return (
                          <div className="space-y-6">
                            {/* Bank Information Banner + Grid */}
                            <div>
                              <div className="bg-blue-50/90 border border-blue-100 rounded-lg px-3.5 py-2 mb-2">
                                <h5 className="text-xs sm:text-sm font-bold text-gray-800">
                                  {t.secBankInfo}
                                </h5>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
                                <div>
                                  <DetailRow label="Bank Name" value={getField(['Bank Name', 'bank_name', 'bank'])} />
                                  <DetailRow label="Bank Account Name" value={getField(['Bank Account Name', 'bank_account_name', 'account_name'])} />
                                </div>
                                <div>
                                  <DetailRow label="Bank Code" value={getField(['Bank Code', 'bank_code'])} />
                                  <DetailRow label="Bank Account Number" value={getField(['Bank Account Number', 'bank_account_number', 'account_number'])} />
                                </div>
                              </div>
                            </div>

                            {/* Section: Bpjs & Off-Boarding Checklist */}
                            <div>
                              <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-2">
                                {t.secBpjs}
                              </h5>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
                                <div>
                                  <DetailRow label="Bpjs Ketenagakerjaan Number" value={getField(['Bpjs Ketenagakerjaan Number', 'bpjs_ketenagakerjaan_number', 'bpjs_tk'])} />
                                  <DetailRow label="BPJS Ketenagakerjaan Off-Boarded" value={getField(['Have you off-boarded them for BPJS Ketenagakerjaan Status', 'bpjs_ketenagakerjaan_status', 'bpjs_tk_status'])} />
                                </div>
                                <div>
                                  <DetailRow label="Bpjs Health Number" value={getField(['Bpjs Health Number', 'bpjs_health_number', 'bpjs_kesehatan_number', 'bpjs_kesehatan'])} />
                                  <DetailRow label="BPJS Kesehatan Off-Boarded" value={getField(['Have you off-boarded them for BPJS Kesehatan Status', 'bpjs_kesehatan_status', 'bpjs_kes_status'])} />
                                </div>
                              </div>
                            </div>

                            {/* Section: Salary */}
                            <div>
                              <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-2">
                                {t.secSalary}
                              </h5>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
                                <div>
                                  <DetailRow label="Basic Salary" value={formatRupiah(getField(['Basic Salary', 'basic_salary', 'gaji_pokok']))} />
                                  <DetailRow label="Travel & Communication Allowance" value={formatRupiah(getField(['Travel & Communication Allowance', 'travel_communication_allowance', 'travel_allowance']))} />
                                  <DetailRow label="Other Allowance" value={formatRupiah(getField(['Other Allowance', 'other_allowance']))} />
                                </div>
                                <div>
                                  <DetailRow label="Position Allowance" value={formatRupiah(getField(['Position Allowance', 'position_allowance', 'tunjangan_jabatan']))} />
                                  <DetailRow label="Meal Allowance" value={formatRupiah(getField(['Meal Allowance', 'meal_allowance', 'tunjangan_makan']))} />
                                  <DetailRow label="Last Service Charge Paid" value={getField(['Have you paid the last Service charge?', 'Have you paid the last Service charge', 'paid_last_service_charge', 'service_charge_paid'])} />
                                </div>
                              </div>
                            </div>

                            {/* Section: Income Tax */}
                            <div>
                              <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-2">
                                {t.secIncomeTax}
                              </h5>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
                                <div>
                                  <DetailRow label="Ter" value={getField(['Ter', 'TER', 'ter_category'])} />
                                </div>
                                <div>
                                  <DetailRow label="Description Code" value={getField(['Description Code', 'description_code', 'ptkp', 'tax_code'])} />
                                </div>
                              </div>
                            </div>

                            {/* Kolom Benefit / Payroll Tambahan dari employee_directory */}
                            {unmappedBank.length > 0 && (
                              <div>
                                <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-2">
                                  Additional Benefit & Payroll Data
                                </h5>
                                {renderTwoColItems(unmappedBank)}
                              </div>
                            )}
                          </div>
                        );
                      }

                      return null;
                    })()}

                    {/* TAB 4: PAYSLIP */}
                    {activeDetailTab === 'payslip' && (
                      <div className="space-y-4">
                        <h5 className="text-sm font-bold text-gray-900">
                          {t.secPayslipList}
                        </h5>

                        {isLoadingPayslip ? (
                          <div className="py-10 text-center text-xs text-gray-500">
                            {t.loadingRec}
                          </div>
                        ) : payslipList.length === 0 ? (
                          <div className="py-10 text-center text-xs text-gray-400 border border-dashed border-gray-200 rounded-xl italic">
                            {t.noPayslip}
                          </div>
                        ) : (
                          <div className="border border-gray-200 rounded-xl overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="bg-slate-50 border-b border-gray-200 text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                                  <th className="py-3 px-4">NO</th>
                                  <th className="py-3 px-4">PERIOD</th>
                                  <th className="py-3 px-4">PAYROLL CUT OFF</th>
                                  <th className="py-3 px-4">BASIC SALARY</th>
                                  <th className="py-3 px-4">TOTAL EARNINGS</th>
                                  <th className="py-3 px-4">TOTAL DEDUCTIONS</th>
                                  <th className="py-3 px-4">TAKE HOME PAY</th>
                                  <th className="py-3 px-4 text-center">ACTION</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100 text-xs">
                                {payslipList.map((ps, idx) => {
                                  const period = getPropCaseInsensitive(ps, ['period', 'Period', 'payroll_period'], '-');
                                  const cutOff = getPropCaseInsensitive(ps, ['payroll_cut_off', 'Payroll Cut Off', 'cut_off', 'cutoff_date'], '-');
                                  const basic = formatRupiah(getPropCaseInsensitive(ps, ['basic_salary', 'Basic Salary'], '-'));
                                  const earnings = formatRupiah(getPropCaseInsensitive(ps, ['total_earnings', 'Total Earnings', 'gross_salary'], '-'));
                                  const deductions = formatRupiah(getPropCaseInsensitive(ps, ['total_deductions', 'Total Deductions', 'deductions'], '-'));
                                  const thp = formatRupiah(getPropCaseInsensitive(ps, ['take_home_pay', 'Take Home Pay', 'net_salary'], '-'));

                                  return (
                                    <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                                      <td className="py-3 px-4 text-gray-600">{idx + 1}</td>
                                      <td className="py-3 px-4 font-bold text-gray-900 whitespace-nowrap">{period}</td>
                                      <td className="py-3 px-4 text-gray-600 whitespace-nowrap">{cutOff}</td>
                                      <td className="py-3 px-4 text-gray-800 whitespace-nowrap">{basic}</td>
                                      <td className="py-3 px-4 font-semibold text-emerald-600 whitespace-nowrap">{earnings}</td>
                                      <td className="py-3 px-4 font-semibold text-rose-600 whitespace-nowrap">{deductions}</td>
                                      <td className="py-3 px-4 font-bold text-blue-600 whitespace-nowrap">{thp}</td>
                                      <td className="py-3 px-4 text-center whitespace-nowrap">
                                        <button
                                          type="button"
                                          onClick={() => setSelectedPayslipDetail(ps)}
                                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-semibold transition cursor-pointer shadow-2xs"
                                        >
                                          {t.viewDetail}
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {/* Sub-card rincian payslip jika tombol View Detail diklik */}
                        {selectedPayslipDetail && (
                          <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-blue-200 space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-blue-700">
                                Payslip Detail — {getPropCaseInsensitive(selectedPayslipDetail, ['period', 'Period'], '')}
                              </span>
                              <button
                                type="button"
                                onClick={() => setSelectedPayslipDetail(null)}
                                className="text-xs font-semibold text-gray-500 hover:text-gray-800 cursor-pointer"
                              >
                                {t.btnClose}
                              </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                              {Object.entries(selectedPayslipDetail).map(([k, v]) => (
                                <div key={k} className="bg-white p-2.5 rounded-lg border border-gray-100">
                                  <p className="text-[10px] font-semibold text-gray-400">{formatColumnLabel(k)}</p>
                                  <p className="text-xs font-bold text-gray-800 mt-0.5 break-words">
                                    {v !== null && v !== undefined && String(v).trim() !== '' ? String(v) : '-'}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB 5: CONTRACT */}
                    {activeDetailTab === 'contract' && (
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <h5 className="text-sm font-bold text-gray-900">
                              {t.secContractList}
                            </h5>
                            {employeeContractList.length > 0 && (
                              <span className="bg-blue-100 text-blue-700 text-[11px] font-bold px-2 py-0.5 rounded-full">
                                {employeeContractList.length}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={handleOpenAddContract}
                            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition inline-flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M12 4v16m8-8H4" />
                            </svg>
                            <span>{t.btnAddContract}</span>
                          </button>
                        </div>

                        {isLoadingContract ? (
                          <div className="py-10 text-center text-xs text-gray-500">
                            {t.loadingRec}
                          </div>
                        ) : employeeContractList.length === 0 ? (
                          <div className="py-10 text-center text-xs text-gray-400 border border-dashed border-gray-200 rounded-xl italic">
                            {t.noContract}
                          </div>
                        ) : (
                          <div className="border border-gray-200 rounded-xl overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="bg-slate-50 border-b border-gray-200 text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                                  <th className="py-3 px-4">NO</th>
                                  <th className="py-3 px-4">CONTRACT NO / ID</th>
                                  <th className="py-3 px-4">TYPE</th>
                                  <th className="py-3 px-4">JOB TITLE</th>
                                  <th className="py-3 px-4">START DATE</th>
                                  <th className="py-3 px-4">END DATE</th>
                                  <th className="py-3 px-4">STATUS</th>
                                  <th className="py-3 px-4 text-center">ACTION</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100 text-xs">
                                {employeeContractList.map((ctr, idx) => {
                                  const ctrNo = getPropCaseInsensitive(
                                    ctr,
                                    ['Contract Number', 'contract_number', 'contract_no', 'No Kontrak', 'no_kontrak', 'Contract ID', 'contract_id', 'contract_uid', 'uid', 'id'],
                                    '-'
                                  );
                                  const ctrType = getPropCaseInsensitive(
                                    ctr,
                                    ['Contract Type', 'contract_type', 'Employee Type', 'employee_type', 'employment_type', 'Type', 'type'],
                                    '-'
                                  );
                                  const ctrJob = getPropCaseInsensitive(
                                    ctr,
                                    ['Job Title', 'job_title', 'Position', 'position', 'Jabatan', 'jabatan'],
                                    selectedEmployee.jobTitle || '-'
                                  );
                                  const startRaw = getPropCaseInsensitive(
                                    ctr,
                                    ['Start Date', 'start_date', 'startdate', 'Contract Start Date', 'contract_start_date', 'tanggal_mulai', 'tgl_mulai'],
                                    '-'
                                  );
                                  const endRaw = getPropCaseInsensitive(
                                    ctr,
                                    ['End Date', 'end_date', 'enddate', 'Contract End Date', 'contract_end_date', 'tanggal_berakhir', 'tgl_berakhir'],
                                    '-'
                                  );
                                  const rawStatus = getPropCaseInsensitive(
                                    ctr,
                                    ['Status', 'status', 'Contract Status', 'contract_status'],
                                    ''
                                  );

                                  // Hitung status otomatis jika kosong atau untuk highlight berakhir < 3 bulan
                                  const parsedEnd = parseFlexibleDate(endRaw);
                                  const now = new Date();
                                  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                                  const threeMonths = new Date(now.getFullYear(), now.getMonth() + 3, now.getDate());

                                  let displayStatus = rawStatus || 'Active';
                                  let badgeStyle = 'bg-emerald-50 text-emerald-700 border-emerald-200';

                                  const stLower = displayStatus.toLowerCase();
                                  if (stLower.includes('expired') || stLower.includes('end contract') || stLower.includes('inactive') || stLower.includes('terminated') || stLower.includes('berakhir')) {
                                    badgeStyle = 'bg-rose-50 text-rose-700 border-rose-200';
                                  } else if (parsedEnd && parsedEnd < todayStart && (!rawStatus || stLower === 'active')) {
                                    displayStatus = 'Expired';
                                    badgeStyle = 'bg-rose-50 text-rose-700 border-rose-200';
                                  } else if (parsedEnd && parsedEnd >= todayStart && parsedEnd < threeMonths) {
                                    badgeStyle = 'bg-amber-50 text-amber-700 border-amber-200';
                                  } else if (stLower.includes('renew')) {
                                    badgeStyle = 'bg-blue-50 text-blue-700 border-blue-200';
                                  }

                                  return (
                                    <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                                      <td className="py-3 px-4 text-gray-600">{idx + 1}</td>
                                      <td className="py-3 px-4 font-mono font-semibold text-gray-900 whitespace-nowrap">{ctrNo}</td>
                                      <td className="py-3 px-4 whitespace-nowrap">
                                        {ctrType !== '-' ? (
                                          <span className="text-[11px] font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                                            {ctrType}
                                          </span>
                                        ) : '-'}
                                      </td>
                                      <td className="py-3 px-4 text-gray-800 whitespace-nowrap">{ctrJob}</td>
                                      <td className="py-3 px-4 text-gray-700 whitespace-nowrap">{formatDisplayDate(startRaw)}</td>
                                      <td className="py-3 px-4 font-semibold text-gray-900 whitespace-nowrap">{formatDisplayDate(endRaw)}</td>
                                      <td className="py-3 px-4 whitespace-nowrap">
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badgeStyle}`}>
                                          {displayStatus}
                                        </span>
                                      </td>
                                      <td className="py-3 px-4 text-center whitespace-nowrap">
                                        <button
                                          type="button"
                                          onClick={() => setSelectedContractDetail(ctr)}
                                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-semibold transition cursor-pointer shadow-2xs"
                                        >
                                          {t.viewDetail}
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {/* Sub-card rincian kontrak jika tombol View Detail diklik */}
                        {selectedContractDetail && (
                          <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-blue-200 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-bold text-blue-700">
                                {t.contractDetailTitle} — {getPropCaseInsensitive(
                                  selectedContractDetail,
                                  ['Contract Number', 'contract_number', 'Contract ID', 'contract_id', 'Contract Type', 'contract_type'],
                                  selectedEmployee.name
                                )}
                              </span>
                              <div className="flex items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditContract(selectedContractDetail)}
                                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition inline-flex items-center gap-1.5 shadow-2xs cursor-pointer active:scale-95"
                                >
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                  </svg>
                                  <span>{t.btnEdit}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectedContractDetail(null)}
                                  className="px-2.5 py-1.5 bg-white border border-gray-200 hover:bg-gray-100 rounded-lg text-xs font-semibold text-gray-600 hover:text-gray-800 transition cursor-pointer"
                                >
                                  {t.btnClose}
                                </button>
                              </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                              {Object.entries(selectedContractDetail).map(([k, v]) => {
                                const strVal = v !== null && v !== undefined && String(v).trim() !== '' ? String(v).trim() : '-';
                                const isUrl = /^https?:\/\//i.test(strVal);
                                const normK = k.toLowerCase().replace(/[^a-z0-9]/g, '');
                                const isDateCol = normK.includes('startdate') || normK.includes('enddate') || normK.includes('signeddate');
                                const isMoneyCol = normK.includes('salary') || normK.includes('allowance') || normK.includes('wage');

                                let renderedVal = strVal;
                                if (strVal !== '-' && isDateCol) {
                                  renderedVal = formatDisplayDate(strVal);
                                } else if (strVal !== '-' && isMoneyCol) {
                                  renderedVal = formatRupiah(strVal);
                                }

                                return (
                                  <div key={k} className="bg-white p-2.5 rounded-lg border border-gray-100">
                                    <p className="text-[10px] font-semibold text-gray-400">{formatColumnLabel(k)}</p>
                                    {isUrl ? (
                                      <a
                                        href={strVal}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-xs font-bold text-blue-600 hover:underline mt-0.5 inline-block break-all"
                                      >
                                        Buka Dokumen / Link
                                      </a>
                                    ) : (
                                      <p className="text-xs font-bold text-gray-800 mt-0.5 break-words">
                                        {renderedVal}
                                      </p>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Modal Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-gray-100 bg-gray-50/50 shrink-0">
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

            {/* Lightbox Enlarge Barcode */}
            {isBarcodeEnlarged && (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setIsBarcodeEnlarged(false);
                }}
                className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="bg-white rounded-2xl p-6 max-w-sm w-full flex flex-col items-center shadow-2xl"
                >
                  <img src={qrSrc} alt="Enlarged Barcode" className="w-64 h-64 object-contain" />
                  <p className="text-sm font-bold text-gray-900 mt-3">{selectedEmployee.name}</p>
                  <p className="text-xs font-mono text-gray-500 mt-0.5">{selectedEmployee.empId}</p>
                  <button
                    type="button"
                    onClick={() => setIsBarcodeEnlarged(false)}
                    className="mt-4 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    {t.btnClose}
                  </button>
                </div>
              </div>
            )}

            {/* Sub-Modal Add & Edit Contract untuk Karyawan Terpilih */}
            {isAddContractOpen && (() => {
              const isEditContractMode = Boolean(editingContractTarget);
              const formFieldCols = Array.from(new Set([
                ...editableContractColumns,
                ...Object.keys(contractForm)
              ]));

              const existingContractTypes = contractsList
                .map(c => getPropCaseInsensitive(c, ['Contract Type', 'contract_type', 'Employee Type', 'employee_type', 'Type', 'type'], ''))
                .filter(Boolean);
              const contractTypeOptions = [...new Set([
                ...existingContractTypes,
                '3 Months',
                '6 Months',
                '1 Year',
                '2 Years',
                ...EMPLOYEE_TYPES,
                'PKWT',
                'PKWTT',
                'Probation',
                'Other'
              ])];

              const contractStatusOptions = [
                'Active',
                'Expired',
                'End Contract'
              ];

              const renderContractFormField = (colKey) => {
                const norm = colKey.toLowerCase().replace(/[^a-z0-9]/g, '');
                const labelText = formatColumnLabel(colKey);
                const currentVal = contractForm[colKey] ?? '';

                const isLocked =
                  norm === 'contractid' ||
                  norm === 'contractuid' ||
                  norm === 'uid' ||
                  norm === 'id' ||
                  norm === 'company' ||
                  norm === 'companyname' ||
                  norm === 'companyuid' ||
                  norm === 'createdby' ||
                  norm === 'createddate' ||
                  norm === 'createdon' ||
                  norm === 'lasteditby' ||
                  norm === 'lasteditdate' ||
                  norm === 'lastedediton' ||
                  norm === 'lastediton' ||
                  norm === 'refresh' ||
                  norm === 'employee' ||
                  ((norm === 'employeeid' || norm === 'empid' || norm === 'employeeuid' || norm === 'useruid') && (selectedEmployee.empId !== '-' || Boolean(currentVal))) ||
                  norm === 'employeename' ||
                  norm === 'fullname' ||
                  norm === 'name' ||
                  norm === 'nama';

                if (isLocked) {
                  return (
                    <div key={colKey}>
                      <label className="block text-[11px] font-semibold text-gray-600 mb-1 truncate" title={colKey}>
                        {labelText}
                      </label>
                      <input
                        type="text"
                        value={currentVal}
                        readOnly
                        disabled
                        className="w-full px-3 py-2 bg-gray-100 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-600 cursor-not-allowed outline-none"
                      />
                    </div>
                  );
                }

                if (
                  norm === 'contracttype' ||
                  norm === 'employeetype' ||
                  norm === 'employmenttype' ||
                  norm === 'type'
                ) {
                  return (
                    <div key={colKey}>
                      <label className="block text-[11px] font-semibold text-gray-600 mb-1 truncate" title={colKey}>
                        {labelText}
                      </label>
                      <select
                        value={currentVal}
                        onChange={(e) => setContractForm({ ...contractForm, [colKey]: e.target.value })}
                        className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                      >
                        <option value="">-- Pilih Tipe Kontrak --</option>
                        {contractTypeOptions.map(opt => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>
                  );
                }

                if (norm === 'status' || norm === 'contractstatus') {
                  return (
                    <div key={colKey}>
                      <label className="block text-[11px] font-semibold text-gray-600 mb-1 truncate" title={colKey}>
                        {labelText}
                      </label>
                      <select
                        value={currentVal}
                        onChange={(e) => setContractForm({ ...contractForm, [colKey]: e.target.value })}
                        className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                      >
                        {contractStatusOptions.map(opt => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>
                  );
                }

                // Gunakan helper terstruktur jika kolom adalah Department / Job Title agar terhubung dengan organisation_structure
                if (norm === 'department' || norm === 'dept' || norm === 'jobtitle' || norm === 'position') {
                  return renderStructuredFormField({
                    colKey,
                    formState: contractForm,
                    setFormState: setContractForm,
                    allCols: editableContractColumns
                  });
                }

                const isDateInput = norm.includes('date') || norm.includes('tanggal') || norm.includes('tgl');
                const isEmailInput = norm.includes('email');

                return (
                  <div key={colKey}>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-1 truncate" title={colKey}>
                      {labelText}
                    </label>
                    <input
                      type={isDateInput ? 'date' : isEmailInput ? 'email' : 'text'}
                      value={currentVal}
                      onChange={(e) => setContractForm({ ...contractForm, [colKey]: e.target.value })}
                      placeholder={colKey}
                      className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>
                );
              };

              return (
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isSavingContract) {
                      setIsAddContractOpen(false);
                      setEditingContractTarget(null);
                    }
                  }}
                  className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4"
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[88vh]"
                  >
                    {/* Header Modal Add / Edit Contract */}
                    <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 bg-slate-50/80 shrink-0">
                      <div>
                        <h4 className="text-sm sm:text-base font-bold text-gray-900">
                          {isEditContractMode ? t.editContractTitle : t.addContractTitle}
                        </h4>
                        <p className="text-[11px] text-gray-500 mt-0.5">
                          {isEditContractMode ? t.editContractSub : t.addContractSub}{' '}
                          <span className="font-semibold text-gray-800">{selectedEmployee.name}</span> ({selectedEmployee.empId}) — <span className="font-mono text-gray-600">{activeContractTableName}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddContractOpen(false);
                          setEditingContractTarget(null);
                        }}
                        disabled={isSavingContract}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition cursor-pointer disabled:opacity-50"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>

                    {/* Body Form Add / Edit Contract */}
                    <form onSubmit={handleSaveContract} className="flex flex-col overflow-hidden flex-1">
                      <div className="p-5 overflow-y-auto flex-1 space-y-4">
                        {contractFormError && (
                          <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                            {contractFormError}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          {formFieldCols.map(col => renderContractFormField(col))}
                        </div>
                      </div>

                      {/* Footer Modal Add / Edit Contract */}
                      <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-gray-100 bg-gray-50/60 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setIsAddContractOpen(false);
                            setEditingContractTarget(null);
                          }}
                          disabled={isSavingContract}
                          className="px-4 py-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                        >
                          {t.btnCancel}
                        </button>
                        <button
                          type="submit"
                          disabled={isSavingContract}
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer disabled:opacity-50"
                        >
                          {isSavingContract ? t.btnSaving : (isEditContractMode ? t.btnSaveChanges : t.btnSave)}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              );
            })()}
          </div>
        );
      })()}

      {/* Modal Add Employee - Menampilkan Semua Kolom dari employee_directory dalam 3 Tab */}
      {isAddModalOpen && (() => {
        const allAvailableCols = editableColumns;

        const findAddColKey = (candidates) => {
          for (const cand of candidates) {
            const normCand = cand.toLowerCase().replace(/[^a-z0-9]/g, '');
            const found = allAvailableCols.find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === normCand);
            if (found) return found;
          }
          return null;
        };

        const renderAddFieldByKey = (colKey, fallbackLabel = null) =>
          renderStructuredFormField({
            colKey,
            fallbackLabel,
            formState: dynamicForm,
            setFormState: setDynamicForm,
            allCols: allAvailableCols
          });

                const personalMainDefs = [
          { label: 'Full Name', cands: ['name', 'nama', 'fullname', 'full_name'] },
          { label: 'Known As', cands: ['Known As', 'known_as', 'knownas', 'nickname'] },
          { label: 'Personal Email', cands: ['Personal Email', 'personal_email', 'email', 'Email'] },
                  { label: 'Nationality', cands: ['Nationality', 'nationality', 'kewarganegaraan'] },
          { label: 'Phone Number', cands: ['Phone Number', 'phone_number', 'phone', 'telepon'] },
          { label: 'Gender', cands: ['Gender', 'gender', 'jenis_kelamin'] },
          { label: 'Date of Birth', cands: ['Date of Birth', 'date_of_birth', 'dob', 'birth_date'] },
          { label: 'Place of Birth', cands: ['Place of Birth', 'place_of_birth', 'birth_place'] },
          { label: 'Religion', cands: ['Religion', 'religion', 'agama'] },
          { label: 'Blood Type', cands: ['Blood Type', 'blood_type', 'golongan_darah'] },
          { label: 'Marital Status', cands: ['Marital Status', 'marital_status', 'maritalstatus'] },
          { label: 'Residential Address', cands: ['Residential Address', 'residential_address', 'address'] },
          { label: 'Size T-Shirt', cands: ['Size T-Shirt', 'size_t_shirt', 'tshirt_size', 'size_tshirt'] },
          { label: 'Size Shoes', cands: ['Size Shoes', 'size_shoes', 'shoe_size'] },
          { label: 'Education Level', cands: ['Education Level', 'education_level', 'education'] },
        ];

        const personalIdCardDefs = [
          { label: 'KTP Number', cands: ['KTP Number', 'ktp_number', 'nik', 'id_card_number'] },
          { label: 'KK Number', cands: ['KK Number', 'kk_number', 'family_card_number'] },
          { label: 'Citizen ID Address', cands: ['Citizen ID Address', 'citizen_id_address', 'ktp_address'] },
          { label: 'NPWP Number', cands: ['NPWP Number', 'npwp_number', 'npwp'] },
          { label: 'NPWP Address', cands: ['NPWP Address', 'npwp_address'] },
        ];

        const personalEmergencyDefs = [
          { label: 'Emergency Contact Name', cands: ['Emergency Contact Name', 'emergency_contact_name', 'emergency_name'] },
          { label: 'Emergency Relationship', cands: ['Emergency Relationship', 'emergency_relationship', 'relationship'] },
          { label: 'Emergency Contact Number', cands: ['Emergency Contact Number', 'emergency_contact_number', 'emergency_phone'] },
        ];

        const detailsMainDefs = [
          { label: 'Employee ID', cands: ['Employee ID', 'employee_id', 'employeeid', 'id'] },
          { label: 'Standart Working Day', cands: ['Standart Working Day', 'Standard Working Day', 'standart_working_day', 'standard_working_day', 'standartworkingday', 'standardworkingday'] },
          { label: 'Job Structure ID', cands: ['Job Structure ID', 'job_structure_id', 'jobstructureid', 'structure_id'] },
          { label: 'Department', cands: ['Department', 'department', 'dept'] },
          { label: 'Job Title', cands: ['Job Title', 'job_title', 'position'] },
          { label: 'Job Level', cands: ['Job Level', 'job_level', 'level'] },
          { label: 'Job Grade', cands: ['Job Grade', 'job_grade', 'grade'] },
          { label: 'Join Date', cands: ['Join Date', 'join_date', 'joindate', 'date_of_joining'] },
          { label: 'Employee Type', cands: ['Employee Type', 'employee_type', 'employeetype', 'type', 'employment_type'] },
          { label: 'Months Since Join Date', cands: ['Months Since Join Date', 'months_since_join_date', 'monthssincejoindate'] },
          { label: 'Job Description', cands: ['Job Description', 'job_description', 'job_desc'] },
          { label: 'No Of Days Worked On 1st Month', cands: ['No Of Days Worked On 1st Month', 'no_of_days_worked_on_1st_month', 'noofdaysworkedon1stmonth'] },
          { label: 'Qualification', cands: ['Qualification', 'qualification'] },
          { label: 'Status', cands: ['Status', 'status', 'STATUS'] },
          { label: 'Employee Work Email', cands: ['Employee work email', 'work_email', 'work email'] },
          { label: 'Direct Reporting Line', cands: ['Direct Reporting Line', 'direct_reporting_line', 'reporting_line'] },
          { label: 'Line Manager', cands: ['Line Manager', 'line_manager', 'manager'] },
          { label: 'Company', cands: ['Company', 'Company Name', 'companyuid', 'company_uid'] },
          { label: 'Last Working Date', cands: ['Last Working Date', 'last_working_date', 'last working date', 'lastworkingdate', 'Last Working Day'] },
        ];

        const detailsLeaveDefs = [
          { label: 'Annual Leave Balance', cands: ['Annual Leave Balance', 'annual_leave_balance', 'Annual Leave', 'annual_leave', 'cuti_tahunan'] },
          { label: 'Day Off Payment Balance', cands: ['Day Off Payment Balance', 'day_off_payment_balance', 'Day Off Payment', 'day_off_payment', 'dp'] },
          { label: 'Extra Off Balance', cands: ['Extra Off Balance', 'extra_off_balance', 'Extra Off', 'extra_off'] },
        ];

        const bankInfoDefs = [
          { label: 'Bank Name', cands: ['Bank Name', 'bank_name', 'bank'] },
          { label: 'Bank Code', cands: ['Bank Code', 'bank_code'] },
          { label: 'Bank Account Name', cands: ['Bank Account Name', 'bank_account_name', 'account_name'] },
          { label: 'Bank Account Number', cands: ['Bank Account Number', 'bank_account_number', 'account_number'] },
        ];

        const bankBpjsDefs = [
          { label: 'Bpjs Ketenagakerjaan Number', cands: ['Bpjs Ketenagakerjaan Number', 'bpjs_ketenagakerjaan_number', 'bpjs_tk'] },
          { label: 'Bpjs Health Number', cands: ['Bpjs Health Number', 'bpjs_health_number', 'bpjs_kesehatan_number', 'bpjs_kesehatan'] },
          { label: 'BPJS Ketenagakerjaan Off-Boarded', cands: ['Have you off-boarded them for BPJS Ketenagakerjaan Status', 'bpjs_ketenagakerjaan_status', 'bpjs_tk_status'] },
          { label: 'BPJS Kesehatan Off-Boarded', cands: ['Have you off-boarded them for BPJS Kesehatan Status', 'bpjs_kesehatan_status', 'bpjs_kes_status'] },
        ];

        const bankSalaryDefs = [
          { label: 'Basic Salary', cands: ['Basic Salary', 'basic_salary', 'gaji_pokok'] },
          { label: 'Position Allowance', cands: ['Position Allowance', 'position_allowance', 'tunjangan_jabatan'] },
          { label: 'Travel & Communication Allowance', cands: ['Travel & Communication Allowance', 'travel_communication_allowance', 'travel_allowance'] },
          { label: 'Meal Allowance', cands: ['Meal Allowance', 'meal_allowance', 'tunjangan_makan'] },
          { label: 'Other Allowance', cands: ['Other Allowance', 'other_allowance'] },
          { label: 'Last Service Charge Paid', cands: ['Have you paid the last Service charge?', 'Have you paid the last Service charge', 'paid_last_service_charge', 'service_charge_paid'] },
        ];

        const bankTaxDefs = [
          { label: 'Ter', cands: ['Ter', 'TER', 'ter_category'] },
          { label: 'Description Code', cands: ['Description Code', 'description_code', 'ptkp', 'tax_code'] },
        ];

        const usedAddKeys = new Set();
        const mapAddDefsToKeys = (defs) => {
          const mapped = [];
          defs.forEach(d => {
            const key = findAddColKey(d.cands);
            if (key && !usedAddKeys.has(key)) {
              usedAddKeys.add(key);
              mapped.push({ key, label: d.label });
            }
          });
          return mapped;
        };

        const addPersonalMain = mapAddDefsToKeys(personalMainDefs);
        const addPersonalIdCard = mapAddDefsToKeys(personalIdCardDefs);
        const addPersonalEmergency = mapAddDefsToKeys(personalEmergencyDefs);
        const addDetailsMain = mapAddDefsToKeys(detailsMainDefs);
        const addDetailsLeave = mapAddDefsToKeys(detailsLeaveDefs);
        const addBankInfo = mapAddDefsToKeys(bankInfoDefs);
        const addBankBpjs = mapAddDefsToKeys(bankBpjsDefs);
        const addBankSalary = mapAddDefsToKeys(bankSalaryDefs);
        const addBankTax = mapAddDefsToKeys(bankTaxDefs);

        const extraAddPersonal = [];
        const extraAddBank = [];
        const extraAddDetails = [];

        allAvailableCols.forEach(col => {
          if (usedAddKeys.has(col)) return;
          const norm = col.toLowerCase().replace(/[^a-z0-9]/g, '');
          if (
            norm.includes('bank') || norm.includes('salary') || norm.includes('allowance') ||
            norm.includes('bpjs') || norm.includes('tax') || norm.includes('ter') ||
            norm.includes('benefit') || norm.includes('ptkp') || norm.includes('npwp') ||
            norm.includes('servicecharge') || norm.includes('payroll') || norm.includes('wage') ||
            norm.includes('incentive') || norm.includes('bonus')
          ) {
            extraAddBank.push(col);
          } else if (
            norm.includes('ktp') || norm.includes('kk') || norm.includes('birth') ||
            norm.includes('address') || norm.includes('emergency') || norm.includes('religion') ||
            norm.includes('marital') || norm.includes('gender') || norm.includes('blood') ||
            norm.includes('education') || norm.includes('shirt') || norm.includes('shoe') ||
            norm.includes('personal') || norm.includes('phone') || norm.includes('family') ||
            norm.includes('spouse') || norm.includes('child') || norm.includes('nationality') ||
            norm.includes('citizen')
          ) {
            extraAddPersonal.push(col);
          } else {
            extraAddDetails.push(col);
          }
        });

        const reorderAddExtra = (arr, targetNorms, anchorNorms) => {
          const targetIdx = arr.findIndex(k => targetNorms.includes(k.toLowerCase().replace(/[^a-z0-9]/g, '')));
          if (targetIdx === -1) return;
          const [targetCol] = arr.splice(targetIdx, 1);
          const anchorIdx = arr.findIndex(k => anchorNorms.includes(k.toLowerCase().replace(/[^a-z0-9]/g, '')));
          if (anchorIdx !== -1) {
            arr.splice(anchorIdx + 1, 0, targetCol);
          } else {
            arr.push(targetCol);
          }
        };
        reorderAddExtra(extraAddDetails, ['refresh'], ['createddate', 'createdat']);
        reorderAddExtra(extraAddDetails, ['eligibleforthr', 'eligiblethr'], ['superadmin', 'issuperadmin']);

        return (
          <div 
            onClick={() => !isSaving && setIsAddModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4"
          >
            <div 
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 bg-slate-50/70 shrink-0">
                <div>
                  <h4 className="text-base font-bold text-gray-900">{t.modalTitle}</h4>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    {t.modalSubtitle} <span className="font-mono font-semibold text-gray-700">{activeTableName}</span> ({allAvailableCols.length} kolom)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  disabled={isSaving}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition cursor-pointer disabled:opacity-50"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <form onSubmit={handleSaveEmployee} className="flex flex-col overflow-hidden flex-1">
                {/* Add Mode Navigation Tabs (Personal Information | Employee Details | Bank & Benefit) */}
                <div className="flex items-center border-b border-gray-200 px-5 overflow-x-auto bg-white shrink-0">
                  {[
                    { id: 'personal', label: t.tabPersonalInfo },
                    { id: 'details', label: t.tabEmpDetails },
                    { id: 'bank', label: t.tabBankBenefit },
                  ].map(tab => {
                    const active = activeAddTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveAddTab(tab.id)}
                        className={`px-4 py-3 text-xs sm:text-sm whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                          active
                            ? 'border-blue-600 text-blue-600 font-bold'
                            : 'border-transparent text-gray-600 font-semibold hover:text-gray-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Add Tab Content */}
                <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-6">
                  {formError && (
                    <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                      {formError}
                    </div>
                  )}

                  {activeAddTab === 'personal' && (
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {addPersonalMain.map(item => renderAddFieldByKey(item.key, item.label))}
                      </div>

                      {addPersonalIdCard.length > 0 && (
                        <div>
                          <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-3">
                            {t.secIdCard}
                          </h5>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {addPersonalIdCard.map(item => renderAddFieldByKey(item.key, item.label))}
                          </div>
                        </div>
                      )}

                      {addPersonalEmergency.length > 0 && (
                        <div>
                          <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-3">
                            {t.secEmergencyContact}
                          </h5>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {addPersonalEmergency.map(item => renderAddFieldByKey(item.key, item.label))}
                          </div>
                        </div>
                      )}

                      {extraAddPersonal.length > 0 && (
                        <div>
                          <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-3">
                            Additional Personal Data
                          </h5>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {extraAddPersonal.map(col => renderAddFieldByKey(col))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {activeAddTab === 'details' && (
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        {addDetailsMain.map(item => renderAddFieldByKey(item.key, item.label))}
                      </div>

                      {addDetailsLeave.length > 0 && (
                        <div>
                          <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-3">
                            {t.secLeaveBalance}
                          </h5>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                            {addDetailsLeave.map(item => renderAddFieldByKey(item.key, item.label))}
                          </div>
                        </div>
                      )}

                      {extraAddDetails.length > 0 && (
                        <div>
                          <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-3">
                            Other Employee Records
                          </h5>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {extraAddDetails.map(col => renderAddFieldByKey(col))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {activeAddTab === 'bank' && (
                    <div className="space-y-6">
                      {addBankInfo.length > 0 && (
                        <div>
                          <div className="bg-blue-50/90 border border-blue-100 rounded-lg px-3.5 py-2 mb-3">
                            <h5 className="text-xs sm:text-sm font-bold text-gray-800">
                              {t.secBankInfo}
                            </h5>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {addBankInfo.map(item => renderAddFieldByKey(item.key, item.label))}
                          </div>
                        </div>
                      )}

                      {addBankBpjs.length > 0 && (
                        <div>
                          <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-3">
                            {t.secBpjs}
                          </h5>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {addBankBpjs.map(item => renderAddFieldByKey(item.key, item.label))}
                          </div>
                        </div>
                      )}

                      {addBankSalary.length > 0 && (
                        <div>
                          <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-3">
                            {t.secSalary}
                          </h5>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {addBankSalary.map(item => renderAddFieldByKey(item.key, item.label))}
                          </div>
                        </div>
                      )}

                      {addBankTax.length > 0 && (
                        <div>
                          <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-3">
                            {t.secIncomeTax}
                          </h5>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {addBankTax.map(item => renderAddFieldByKey(item.key, item.label))}
                          </div>
                        </div>
                      )}

                      {extraAddBank.length > 0 && (
                        <div>
                          <h5 className="text-xs sm:text-sm font-bold text-blue-600 mb-3">
                            Additional Benefit & Payroll Data
                          </h5>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {extraAddBank.map(col => renderAddFieldByKey(col))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Add Footer */}
                <div className="flex justify-end gap-2 px-5 py-3.5 border-t border-gray-100 bg-gray-50/50 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    disabled={isSaving}
                    className="px-4 py-2 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    {t.btnCancel}
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? t.btnSaving : t.btnSave}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
