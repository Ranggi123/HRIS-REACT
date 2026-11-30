import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  UserCheck,
  UserX,
  UserPlus,
  RefreshCw,
  Calendar,
  BarChart3,
  PieChart,
  Filter,
  ChevronDown,
  Phone,
  AlertTriangle,
  Clock
} from 'lucide-react';
import { supabase } from '../lib/supabase';

const TABLE_EMPLOYEES = ['employee_directory', 'employee directory', 'Employee Directory', 'employees'];

const formatWhatsappUrl = (phone) => {
  if (!phone || phone === '-') return '#';
  let clean = String(phone).replace(/[^0-9]/g, '');
  if (clean.startsWith('0')) clean = '62' + clean.slice(1);
  return `https://wa.me/${clean}`;
};

export default function HumanResourcesDashboard() {
  const context = useOutletContext() || {};
  const currentUser = context.currentUser;
  const currentLang = context.currentLang || 'id';

  const t = currentLang === 'id' ? {
    title: 'Analitik & Statistik Karyawan',
    subtitle: 'Ringkasan data SDM aktif, off-boarding/resign, komposisi gender, departemen, dan pengajuan cuti',
    btnRefresh: 'Muat Ulang',
    btnLoading: 'Memuat...',
    loadingData: 'Memuat data analitik SDM...',
    activeEmp: 'Karyawan Aktif',
    resignEmp: 'Off-Boarding / Resign',
    newEmpCard: 'Karyawan Baru (Bulan Ini)',
    newEmpTitle: 'Karyawan Baru (Bulan Ini)',
    joinDateLabel: 'Tgl Bergabung',
    clickToView: 'Klik untuk lihat daftar',
    offBoardingTitle: 'Resign / Off-Boarding',
    lastWorkingDay: 'Hari Kerja Terakhir',
    chatWa: 'Chat via WhatsApp',
    genderTitle: 'Komposisi Gender (Karyawan Aktif)',
    maleLabel: 'Laki-laki (Male)',
    femaleLabel: 'Perempuan (Female)',
    deptChartTitle: 'Total Karyawan Aktif per Departemen',
    deptChartSub: 'Distribusi jumlah karyawan berstatus aktif pada setiap departemen',
    noDeptData: 'Tidak ada data departemen aktif.',
    leaveListTitle: 'Daftar Pengajuan Cuti (Leave Requests)',
    leaveListSub: 'Karyawan di perusahaan yang sama yang mengajukan cuti pada bulan terpilih',
    filterMonthLabel: 'Pilih Bulan & Tahun:',
    colEmployee: 'Karyawan',
    colDept: 'Departemen',
    colLeaveType: 'Jenis Cuti',
    colDate: 'Tanggal Cuti',
    colStatus: 'Status',
    noLeaveData: 'Tidak ada pengajuan cuti pada bulan yang dipilih.',
    empUnit: 'Karyawan'
  } : {
    title: 'HR Employee Analytics',
    subtitle: 'Overview of active headcount, off-boarding/resignations, gender ratio, department bars, and leave requests',
    btnRefresh: 'Refresh',
    btnLoading: 'Loading...',
    loadingData: 'Loading HR analytics data...',
    activeEmp: 'Active Employees',
    resignEmp: 'Off-Boarding / Resign',
    newEmpCard: 'New Employees (This Month)',
    newEmpTitle: 'New Employees (This Month)',
    joinDateLabel: 'Join Date',
    clickToView: 'Click to view list',
    offBoardingTitle: 'Resign / Off-Boarding',
    lastWorkingDay: 'Last Working Day',
    chatWa: 'Chat via WhatsApp',
    genderTitle: 'Gender Composition (Active)',
    maleLabel: 'Male',
    femaleLabel: 'Female',
    deptChartTitle: 'Active Employees by Department',
    deptChartSub: 'Distribution of active headcount across departments',
    noDeptData: 'No active department data available.',
    leaveListTitle: 'Leave Requests List',
    leaveListSub: 'Employees in the same company requesting leave in the selected month',
    filterMonthLabel: 'Filter Month:',
    colEmployee: 'Employee',
    colDept: 'Department',
    colLeaveType: 'Leave Type',
    colDate: 'Leave Date',
    colStatus: 'Status',
    noLeaveData: 'No leave requests found for the selected month.',
    empUnit: 'Employees'
  };

  const [employees, setEmployees] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showOffBoardingList, setShowOffBoardingList] = useState(false);
  const [showNewEmpList, setShowNewEmpList] = useState(false);

  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  });

  const getCleanProp = (obj, candidateNames, fallback = '') => {
    if (!obj) return fallback;
    const keys = Object.keys(obj);
    for (const cand of candidateNames) {
      const normalizedCand = cand.toLowerCase().replace(/[^a-z0-9]/g, '');
      const found = keys.find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === normalizedCand);
      if (found && obj[found] !== null && obj[found] !== undefined && String(obj[found]).trim() !== '') {
        return String(obj[found]).trim();
      }
    }
    return fallback;
  };

  const normalizeText = (val) => String(val || '').replace(/\s+/g, ' ').trim().toLowerCase();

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
      return new Date(parseInt(mSlash[3], 10), parseInt(mSlash[2], 10) - 1, parseInt(mSlash[1], 10));
    }
    return null;
  };

  const fetchAnalyticsData = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);

    const userCompany = normalizeText(
      getCleanProp(currentUser, ['company', 'Company Name', 'companyuid', 'company_uid', 'company_id'])
    );

    try {
      let rawEmp = [];
      for (const tbl of TABLE_EMPLOYEES) {
        const { data: resData, error } = await supabase.from(tbl).select('*').limit(5000);
        if (!error && resData && resData.length > 0) {
          rawEmp = resData;
          break;
        }
      }

      const defaultAvatar = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png';

      const formattedEmp = rawEmp
        .map(emp => ({
          name: getCleanProp(emp, ['name', 'nama', 'fullname', 'full_name'], 'Employee'),
          dept: getCleanProp(emp, ['department', 'Department', 'dept'], 'General'),
          jobTitle: getCleanProp(emp, ['job title', 'job_title', 'position'], '-'),
          empId: getCleanProp(emp, ['employee id', 'employee_id', 'barcode', 'id'], '-'),
          email: getCleanProp(emp, ['email', 'Email', 'user_uid'], '').toLowerCase(),
          workEmail: getCleanProp(emp, ['Employee work email', 'work_email', 'work email'], '').toLowerCase(),
          phone: getCleanProp(emp, ['phone number', 'phone_number', 'phone', 'telepon', 'no hp'], '-'),
          status: getCleanProp(emp, ['status', 'Status', 'STATUS'], 'Active'),
          gender: getCleanProp(emp, ['gender', 'Gender', 'jenis kelamin', 'sex'], ''),
          joinDate: getCleanProp(emp, [
            'join date', 'join_date', 'Join Date', 'date_of_joining', 'date of joining', 'tanggal masuk'
          ], ''),
          lastWorkingDay: getCleanProp(emp, [
            'last working day', 'last_working_day', 'Last Working Day',
            'last work day', 'last_work_day', 'resign date', 'resign_date',
            'end date', 'end_date', 'tanggal keluar', 'termination date'
          ], '-'),
          photo: getCleanProp(emp, ['link', 'Link', 'photo', 'avatar'], defaultAvatar),
          comp: normalizeText(getCleanProp(emp, ['company', 'Company Name', 'companyuid', 'company_uid', 'company_id']))
        }))
        .filter(emp => userCompany !== '' && emp.comp === userCompany);

      setEmployees(formattedEmp);

      const { data: rawLeaves, error: leaveErr } = await supabase
        .from('leave_requests')
        .select('*')
        .limit(5000);

      if (!leaveErr && Array.isArray(rawLeaves)) {
        const empLookup = new Map();
        formattedEmp.forEach(e => {
          if (e.email) empLookup.set(e.email, e);
          if (e.workEmail) empLookup.set(e.workEmail, e);
          if (e.empId && e.empId !== '-') empLookup.set(normalizeText(e.empId), e);
          if (e.name) empLookup.set(normalizeText(e.name), e);
        });

        const companyLeaves = rawLeaves
          .map(row => {
            const rowComp = normalizeText(
              getCleanProp(row, ['company', 'Company Name', 'companyuid', 'company_uid', 'company_id'])
            );
            const rowEmpIdentifier = normalizeText(
              getCleanProp(row, [
                'employee', 'Employee', 'employee_email', 'Employee Email',
                'email', 'Email', 'work_email', 'Employee work email',
                'user_uid', 'employee_id', 'Barcode', 'Name', 'name'
              ])
            );
            const rowEmpName = normalizeText(
              getCleanProp(row, ['Name', 'name', 'nama', 'fullname', 'employee_name'])
            );

            const matchedEmp = empLookup.get(rowEmpIdentifier) || empLookup.get(rowEmpName) || null;
            const isSameCompany = rowComp ? rowComp === userCompany : Boolean(matchedEmp);
            if (!isSameCompany) return null;

            const startDateRaw = getCleanProp(row, [
              'start date', 'start_date', 'Start Date', 'from_date', 'From Date',
              'date', 'Date', 'leave_date', 'tanggal', 'created_at'
            ]);
            const endDateRaw = getCleanProp(row, [
              'end date', 'end_date', 'End Date', 'to_date', 'To Date'
            ]);
            const leaveType = getCleanProp(row, [
              'leave type', 'leave_type', 'Leave Type', 'type', 'Type', 'category', 'jenis_cuti', 'reason'
            ], 'Leave');
            const status = getCleanProp(row, [
              'status', 'Status', 'approval_status', 'Approval Status'
            ], 'Pending');

            return {
              id: row.id || `${rowEmpIdentifier}-${startDateRaw}`,
              name: matchedEmp?.name || getCleanProp(row, ['Name', 'name', 'employee_name', 'Employee'], 'Employee'),
              dept: matchedEmp?.dept || getCleanProp(row, ['department', 'Department', 'dept'], '-'),
              jobTitle: matchedEmp?.jobTitle || '-',
              photo: matchedEmp?.photo || defaultAvatar,
              leaveType,
              startDateRaw,
              endDateRaw,
              parsedDate: parseFlexibleDate(startDateRaw),
              status
            };
          })
          .filter(Boolean);

        setLeaveRequests(companyLeaves);
      }
    } catch (err) {
      console.warn('Gagal mengambil data analitik HR:', err);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchAnalyticsData();
  }, [fetchAnalyticsData]);

  // Daftar Karyawan Off-Boarding (status === "Off-Boarding" / offboarding) di company yang sama
  const offBoardingEmployees = useMemo(() => {
    return employees.filter(emp => {
      const s = emp.status.toLowerCase().replace(/[\s_-]/g, '');
      return s === 'offboarding';
    });
  }, [employees]);

  // Daftar Karyawan Baru: month(Join Date) === month(today) pada company yang sama
  const newEmployees = useMemo(() => {
    const today = new Date();
    const curMonth = today.getMonth();
    return employees.filter(emp => {
      if (!emp.joinDate || emp.joinDate === '-') return false;
      const pDate = parseFlexibleDate(emp.joinDate);
      return pDate && pDate.getMonth() === curMonth;
    });
  }, [employees]);

  // Kalkulasi KPI Utama: Active, Off-Boarding, Male, Female
  const summaryStats = useMemo(() => {
    let activeCount = 0;
    let maleCount = 0;
    let femaleCount = 0;

    employees.forEach(emp => {
      const s = emp.status.toLowerCase().replace(/[\s_-]/g, '');
      if (s === 'active') {
        activeCount++;
        const g = emp.gender.toLowerCase().trim();
        if (g === 'male' || g === 'm' || g === 'laki-laki' || g === 'lakilaki' || g === 'pria') {
          maleCount++;
        } else if (g === 'female' || g === 'f' || g === 'perempuan' || g === 'wanita') {
          femaleCount++;
        }
      }
    });

    const totalGender = maleCount + femaleCount;
    const malePct = totalGender > 0 ? Math.round((maleCount / totalGender) * 100) : 0;
    const femalePct = totalGender > 0 ? 100 - malePct : 0;

    return {
      activeCount,
      offBoardingCount: offBoardingEmployees.length,
      maleCount,
      femaleCount,
      malePct,
      femalePct
    };
  }, [employees, offBoardingEmployees]);

  // Bar Chart Department (Employee Active di company yang sama)
  const departmentBars = useMemo(() => {
    const deptMap = {};
    employees.forEach(emp => {
      const s = emp.status.toLowerCase().replace(/[\s_-]/g, '');
      if (s === 'active') {
        const dName = emp.dept && emp.dept !== '-' ? emp.dept : 'General';
        deptMap[dName] = (deptMap[dName] || 0) + 1;
      }
    });

    const sorted = Object.entries(deptMap)
      .map(([dept, count]) => ({ dept, count }))
      .sort((a, b) => b.count - a.count);

    const maxCount = sorted.length > 0 ? sorted[0].count : 1;
    return sorted.map(item => ({
      ...item,
      percentage: Math.max(6, Math.round((item.count / maxCount) * 100))
    }));
  }, [employees]);

  // Filter Leave Requests berdasarkan bulan yang dipilih
  const filteredLeaves = useMemo(() => {
    if (!selectedMonth) return leaveRequests;
    const [selYearStr, selMonthStr] = selectedMonth.split('-');
    const targetYear = parseInt(selYearStr, 10);
    const targetMonth = parseInt(selMonthStr, 10);

    return leaveRequests
      .filter(item => {
        if (!item.parsedDate) return false;
        return (
          item.parsedDate.getFullYear() === targetYear &&
          item.parsedDate.getMonth() + 1 === targetMonth
        );
      })
      .sort((a, b) => (b.parsedDate?.getTime() || 0) - (a.parsedDate?.getTime() || 0));
  }, [leaveRequests, selectedMonth]);

  const getStatusBadgeStyle = (status) => {
    const s = String(status || '').toLowerCase();
    if (s.includes('approv') || s.includes('disetujui')) {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (s.includes('reject') || s.includes('tolak') || s.includes('cancel')) {
      return 'bg-red-50 text-red-700 border-red-200';
    }
    return 'bg-amber-50 text-amber-700 border-amber-200';
  };

  return (
    <div className="space-y-5 relative">
      {/* Loading Overlay */}
      {isLoading && (
        <div className="fixed inset-0 bg-white/60 z-30 flex items-center justify-center backdrop-blur-xs">
          <div className="bg-white px-5 py-4 rounded-2xl shadow-lg border border-gray-100 flex items-center gap-3">
            <RefreshCw className="w-5 h-5 text-[#5558E3] animate-spin" />
            <span className="text-xs font-bold text-gray-700">{t.loadingData}</span>
          </div>
        </div>
      )}

      {/* Header Section */}
      <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-gray-900">{t.title}</h2>
          <p className="text-xs text-gray-500 mt-0.5">{t.subtitle}</p>
        </div>

        <button
          onClick={fetchAnalyticsData}
          disabled={isLoading}
          className="self-start sm:self-center px-3.5 py-2 bg-[#F5F6FA] hover:bg-indigo-50 text-gray-700 hover:text-[#5558E3] rounded-xl text-xs font-semibold transition flex items-center gap-2 cursor-pointer border border-gray-200/70"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#5558E3]' : ''}`} />
          <span>{isLoading ? t.btnLoading : t.btnRefresh}</span>
        </button>
      </div>

      {/* ROW 1: Kartu Grafik Metrik Utama (Active, New Employee, Off-Boarding, Gender) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4">
        {/* Card 1: Total Employee Active */}
        <div className="lg:col-span-4 bg-white rounded-3xl p-5 border border-gray-100 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500">{t.activeEmp}</span>
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-extrabold text-gray-900">{summaryStats.activeCount}</p>
            <span className="inline-block mt-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
              Active Status
            </span>
          </div>
        </div>

        {/* Card 2: New Employee (month(Join Date) === month(today)) */}
        <div
          onClick={() => setShowNewEmpList(!showNewEmpList)}
          className={`lg:col-span-4 bg-white rounded-3xl p-5 border transition-all duration-200 flex flex-col justify-between cursor-pointer select-none ${
            showNewEmpList
              ? 'border-indigo-300 ring-2 ring-indigo-100 shadow-md'
              : 'border-gray-100 shadow-xs hover:border-indigo-200 hover:shadow-sm'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500">{t.newEmpCard}</span>
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-[#5558E3] flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="flex items-baseline justify-between">
              <p className="text-3xl font-extrabold text-gray-900">{newEmployees.length}</p>
              <ChevronDown
                className={`w-4 h-4 text-[#5558E3] transition-transform duration-200 ${
                  showNewEmpList ? 'rotate-180' : ''
                }`}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-1">
              <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-[#5558E3]">
                New Hire
              </span>
              <span className="text-[10px] text-gray-400 font-medium">{t.clickToView}</span>
            </div>
          </div>
        </div>

        {/* Card 3: Total Off-Boarding (Klik untuk expand list) */}
        <div
          onClick={() => setShowOffBoardingList(!showOffBoardingList)}
          className={`lg:col-span-4 bg-white rounded-3xl p-5 border transition-all duration-200 flex flex-col justify-between cursor-pointer select-none ${
            showOffBoardingList
              ? 'border-rose-300 ring-2 ring-rose-100 shadow-md'
              : 'border-gray-100 shadow-xs hover:border-rose-200 hover:shadow-sm'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500">{t.resignEmp}</span>
            <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <UserX className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="flex items-baseline justify-between">
              <p className="text-3xl font-extrabold text-gray-900">{summaryStats.offBoardingCount}</p>
              <ChevronDown
                className={`w-4 h-4 text-rose-500 transition-transform duration-200 ${
                  showOffBoardingList ? 'rotate-180' : ''
                }`}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-1">
              <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700">
                Off-Boarding
              </span>
              <span className="text-[10px] text-gray-400 font-medium">{t.clickToView}</span>
            </div>
          </div>
        </div>

        {/* Card 4: Grafik Donut Male & Female */}
        <div className="sm:col-span-2 lg:col-span-12 bg-white rounded-3xl p-5 border border-gray-100 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
              <PieChart className="w-4 h-4 text-[#5558E3]" />
              <span>{t.genderTitle}</span>
            </h3>
            <span className="text-[11px] font-bold text-gray-400">
              Total: {summaryStats.maleCount + summaryStats.femaleCount}
            </span>
          </div>

          <div className="flex items-center gap-6">
            <div
              className="w-24 h-24 rounded-full shrink-0 flex items-center justify-center relative shadow-inner"
              style={{
                background:
                  summaryStats.maleCount + summaryStats.femaleCount > 0
                    ? `conic-gradient(#5558E3 0% ${summaryStats.malePct}%, #EC4899 ${summaryStats.malePct}% 100%)`
                    : '#E5E7EB'
              }}
            >
              <div className="w-14 h-14 bg-white rounded-full flex flex-col items-center justify-center shadow-xs">
                <span className="text-[11px] font-extrabold text-gray-800">
                  {summaryStats.malePct}%
                </span>
                <span className="text-[8px] text-gray-400 uppercase font-bold">Male</span>
              </div>
            </div>

            <div className="flex-1 space-y-2.5">
              <div className="flex items-center justify-between p-2 rounded-xl bg-[#F8F9FC]">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#5558E3]" />
                  <span className="text-xs font-semibold text-gray-700">{t.maleLabel}</span>
                </div>
                <div className="text-right">
                  <span className="text-sm font-extrabold text-gray-900">{summaryStats.maleCount}</span>
                  <span className="text-[10px] text-gray-400 ml-1">({summaryStats.malePct}%)</span>
                </div>
              </div>

              <div className="flex items-center justify-between p-2 rounded-xl bg-[#F8F9FC]">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#EC4899]" />
                  <span className="text-xs font-semibold text-gray-700">{t.femaleLabel}</span>
                </div>
                <div className="text-right">
                  <span className="text-sm font-extrabold text-gray-900">{summaryStats.femaleCount}</span>
                  <span className="text-[10px] text-gray-400 ml-1">({summaryStats.femalePct}%)</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* PANEL EXPAND: Daftar Karyawan Baru Bulan Ini (Muncul saat Card New Employee diklik) */}
      {showNewEmpList && (
        <div className="border-l-4 border-[#5558E3] bg-indigo-50/50 rounded-r-2xl rounded-l-md p-4 sm:p-5 shadow-xs transition-all">
          <div className="flex items-center justify-between mb-3.5">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#5558E3]" />
              <h4 className="font-bold text-indigo-950 text-sm">{t.newEmpTitle}</h4>
              <span className="bg-indigo-200 text-indigo-900 text-[10px] font-black px-2 py-0.5 rounded-full">
                {newEmployees.length}
              </span>
            </div>
            <button
              onClick={() => setShowNewEmpList(false)}
              className="text-xs font-semibold text-[#5558E3] hover:underline cursor-pointer"
            >
              {currentLang === 'id' ? 'Tutup' : 'Close'}
            </button>
          </div>

          {newEmployees.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {newEmployees.map((emp, idx) => (
                <div
                  key={idx}
                  className="bg-white border border-indigo-100 rounded-xl p-3 flex items-center justify-between shadow-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={emp.photo}
                      alt={emp.name}
                      className="w-10 h-10 rounded-full object-cover border border-gray-200 bg-gray-50 shrink-0"
                      onError={(e) => {
                        e.target.src = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png';
                      }}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 truncate">{emp.name}</p>
                      <p className="text-[11px] text-gray-500 truncate">{emp.jobTitle}</p>
                      <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-[#5558E3] text-[10px] font-semibold">
                        <Calendar className="w-3 h-3 shrink-0" />
                        <span>
                          {t.joinDateLabel}: <strong>{emp.joinDate}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <a
                    href={formatWhatsappUrl(emp.phone)}
                    target="_blank"
                    rel="noreferrer"
                    className="w-8 h-8 rounded-full bg-green-50 flex items-center justify-center text-green-600 hover:bg-green-100 transition shrink-0 ml-2"
                    title={t.chatWa}
                  >
                    <Phone className="w-4 h-4" />
                  </a>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-indigo-900/70 italic py-2">
              {currentLang === 'id'
                ? 'Tidak ada karyawan baru pada bulan ini.'
                : 'No new employees joined this month.'}
            </p>
          )}
        </div>
      )}

      {/* PANEL EXPAND: Daftar Karyawan Resign / Off-Boarding (Muncul saat Card Off-Boarding diklik) */}
      {showOffBoardingList && (
        <div className="border-l-4 border-red-500 bg-red-50/50 rounded-r-2xl rounded-l-md p-4 sm:p-5 shadow-xs transition-all">
          <div className="flex items-center justify-between mb-3.5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              <h4 className="font-bold text-red-900 text-sm">{t.offBoardingTitle}</h4>
              <span className="bg-red-200 text-red-800 text-[10px] font-black px-2 py-0.5 rounded-full">
                {offBoardingEmployees.length}
              </span>
            </div>
            <button
              onClick={() => setShowOffBoardingList(false)}
              className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
            >
              {currentLang === 'id' ? 'Tutup' : 'Close'}
            </button>
          </div>

          {offBoardingEmployees.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {offBoardingEmployees.map((emp, idx) => (
                <div
                  key={idx}
                  className="bg-white border border-red-100 rounded-xl p-3 flex items-center justify-between shadow-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={emp.photo}
                      alt={emp.name}
                      className="w-10 h-10 rounded-full object-cover border border-gray-200 bg-gray-50 shrink-0"
                      onError={(e) => {
                        e.target.src = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png';
                      }}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 truncate">{emp.name}</p>
                      <p className="text-[11px] text-gray-500 truncate">{emp.jobTitle}</p>
                      <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[10px] font-semibold">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>
                          {t.lastWorkingDay}: <strong>{emp.lastWorkingDay}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <a
                    href={formatWhatsappUrl(emp.phone)}
                    target="_blank"
                    rel="noreferrer"
                    className="w-8 h-8 rounded-full bg-green-50 flex items-center justify-center text-green-600 hover:bg-green-100 transition shrink-0 ml-2"
                    title={t.chatWa}
                  >
                    <Phone className="w-4 h-4" />
                  </a>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-red-800/70 italic py-2">
              {currentLang === 'id'
                ? 'Tidak ada karyawan berstatus Off-Boarding saat ini.'
                : 'No employees with Off-Boarding status.'}
            </p>
          )}
        </div>
      )}

      {/* ROW 2: Bar Chart Total Employee Active per Department */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-100 shadow-xs">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-gray-900 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#5558E3]" />
              <span>{t.deptChartTitle}</span>
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">{t.deptChartSub}</p>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-indigo-50 text-[#5558E3]">
            {departmentBars.length} Dept
          </span>
        </div>

        {departmentBars.length > 0 ? (
          <div className="space-y-3.5">
            {departmentBars.map((item, idx) => (
              <div key={idx} className="group">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-gray-700 group-hover:text-[#5558E3] transition">
                    {item.dept}
                  </span>
                  <span className="font-extrabold text-gray-900">
                    {item.count} <span className="text-[10px] font-medium text-gray-400">{t.empUnit}</span>
                  </span>
                </div>
                <div className="w-full h-3 bg-[#F3F4F8] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#5558E3] to-[#7D7FF6] rounded-full transition-all duration-500"
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-gray-400 italic border border-dashed border-gray-200 rounded-2xl">
            {t.noDeptData}
          </div>
        )}
      </div>

    </div>
  );
}
