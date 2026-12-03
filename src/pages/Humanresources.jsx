import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useOutletContext, Link } from 'react-router-dom';
import {
  UserCheck,
  UserX,
  UserPlus,
  RefreshCw,
  Calendar,
  CalendarDays,
  BarChart3,
  PieChart,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Phone,
  AlertTriangle,
  Clock,
  Gift,
  X
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useRequireHumanResources } from '../hooks/useRequireHumanResources';
import HRAccessDenied from '../components/HRAccessDenied';

const TABLE_EMPLOYEES = ['employee_directory', 'employee directory', 'Employee Directory', 'employees'];
const TABLE_CONTRACTS = ['contracts', 'Contracts', 'contract', 'Contract', 'employee_contracts', 'employee_contract'];

const formatWhatsappUrl = (phone) => {
  if (!phone || phone === '-') return '#';
  let clean = String(phone).replace(/[^0-9]/g, '');
  if (clean.startsWith('0')) clean = '62' + clean.slice(1);
  return `https://wa.me/${clean}`;
};

export default function HumanResourcesDashboard() {
  const { isAuthorized: isHRAuthorized, isUserLoaded: isHRUserLoaded, department: userDeptName, currentLang: guardLang } = useRequireHumanResources();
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
  if (!isHRUserLoaded) {
    return null;
  }
  if (!isHRAuthorized) {
    return <HRAccessDenied department={userDeptName} currentLang={guardLang} />;
  }


  const context = useOutletContext() || {};
  const currentUser = context.currentUser;
  const currentLang = context.currentLang || 'id';

  const t = currentLang === 'id' ? {
    title: 'Analitik & Statistik Karyawan',
    subtitle: 'Ringkasan data SDM aktif, off-boarding/resign, komposisi gender, departemen, dan jadwal HR',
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
    expContractTitle: 'Kontrak Berakhir (< 3 Bulan)',
    contractBadge: 'Kontrak < 3 Bln',
    contractEndDate: 'Tanggal Berakhir',
    noExpContract: 'Tidak ada kontrak yang berakhir dalam kurang dari 3 bulan.',
    closeListStr: 'Tutup',
    chatWa: 'Chat via WhatsApp',
    genderTitle: 'Komposisi Gender (Karyawan Aktif)',
    maleLabel: 'Laki-laki (Male)',
    femaleLabel: 'Perempuan (Female)',
    deptChartTitle: 'Total Karyawan Aktif per Departemen',
    deptChartSub: 'Distribusi jumlah karyawan berstatus aktif pada setiap departemen',
    noDeptData: 'Tidak ada data departemen aktif.',
    empUnit: 'Karyawan'
  } : {
    title: 'HR Employee Analytics',
    subtitle: 'Overview of active headcount, off-boarding/resignations, gender ratio, department bars, and HR schedules',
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
    expContractTitle: 'Expiring Contracts (< 3 Months)',
    contractBadge: 'Contract < 3 Mo',
    contractEndDate: 'End Date',
    noExpContract: 'No contracts expiring in less than 3 months.',
    closeListStr: 'Close',
    chatWa: 'Chat via WhatsApp',
    genderTitle: 'Gender Composition (Active)',
    maleLabel: 'Male',
    femaleLabel: 'Female',
    deptChartTitle: 'Active Employees by Department',
    deptChartSub: 'Distribution of active headcount across departments',
    noDeptData: 'No active department data available.',
    empUnit: 'Employees'
  };

  const [employees, setEmployees] = useState([]);
  const [contractsList, setContractsList] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [publicHolidays, setPublicHolidays] = useState([]);
  const [calDate, setCalDate] = useState(new Date());

  const [isLoading, setIsLoading] = useState(false);
  const [showOffBoardingList, setShowOffBoardingList] = useState(false);
  const [showExpContractList, setShowExpContractList] = useState(false);
  const [showNewEmpList, setShowNewEmpList] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [showBirthdayModal, setShowBirthdayModal] = useState(false);
  const [showHolidayModal, setShowHolidayModal] = useState(false);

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
      // 1. Ambil data karyawan dari employee_directory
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
          empId: getCleanProp(emp, ['employee id', 'employee_id', 'emp_id', 'barcode', 'id'], '-'),
          barcode: getCleanProp(emp, ['barcode', 'Barcode'], ''),
          recordId: getCleanProp(emp, ['id', 'uid', 'employee_uid', 'user_uid'], ''),
          email: getCleanProp(emp, ['email', 'Email', 'user_uid'], '').toLowerCase(),
          workEmail: getCleanProp(emp, ['Employee work email', 'work_email', 'work email'], '').toLowerCase(),
          phone: getCleanProp(emp, ['phone number', 'phone_number', 'phone', 'telepon', 'no hp'], '-'),
          status: getCleanProp(emp, ['status', 'Status', 'STATUS'], 'Active'),
          rawStatus: getCleanProp(
            emp,
            ['status', 'Status', 'STATUS', 'employee status', 'employee_status', 'employment status', 'employment_status', 'emp_status', 'status karyawan', 'status_karyawan'],
            ''
          ),
          gender: getCleanProp(emp, ['gender', 'Gender', 'jenis kelamin', 'sex'], ''),
          dob: getCleanProp(emp, ['date of birth', 'dob', 'birthday', 'tanggal lahir', 'tgl lahir', 'birth_date'], ''),
          joinDate: getCleanProp(emp, [
            'join date', 'join_date', 'Join Date', 'date_of_joining', 'date of joining', 'tanggal masuk'
          ], ''),
          lastWorkingDay: getCleanProp(emp, [
            'Last Working Date', 'last working date', 'last_working_date',
            'last working day', 'last_working_day', 'Last Working Day',
            'last work day', 'last_work_day', 'resign date', 'resign_date',
            'end date', 'end_date', 'tanggal keluar', 'termination date'
          ], '-'),
          photo: getCleanProp(emp, ['link', 'Link', 'photo', 'avatar'], defaultAvatar),
          comp: normalizeText(getCleanProp(emp, ['company', 'Company Name', 'companyuid', 'company_uid', 'company_id']))
        }))
        .filter(emp => userCompany !== '' && emp.comp === userCompany);

      setEmployees(formattedEmp);

      // 2. Ambil data public_holidays
      const { data: holData, error: holErr } = await supabase
        .from('public_holidays')
        .select('*')
        .limit(500);

      if (!holErr && Array.isArray(holData)) {
        const filteredHol = holData.filter(h => {
          const holComp = normalizeText(
            getCleanProp(h, ['company', 'Company Name', 'companyuid', 'company_uid', 'company_id'])
          );
          return !holComp || holComp === userCompany;
        });
        setPublicHolidays(filteredHol);
      } else {
        setPublicHolidays([]);
      }

      // 3. Ambil data pengajuan cuti dari leave_requests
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

      // 4. Ambil data kontrak dari tabel contracts (sesuai company user login)
      let rawContracts = [];
      for (const cTbl of TABLE_CONTRACTS) {
        const { data: cData, error: cErr } = await supabase.from(cTbl).select('*').limit(5000);
        if (!cErr && Array.isArray(cData)) {
          rawContracts = cData;
          break;
        }
      }

      const filteredContracts = rawContracts.filter(item => {
        const cComp = normalizeText(
          getCleanProp(item, ['company', 'Company', 'Company Name', 'company_name', 'companyuid', 'company_uid', 'company_id'])
        );
        return userCompany !== '' && (!cComp || cComp === userCompany);
      });
      setContractsList(filteredContracts);
    } catch (err) {
      console.warn('Gagal mengambil data analitik HR:', err);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchAnalyticsData();
  }, [fetchAnalyticsData]);

  // Daftar Karyawan Off-Boarding (status === "Off-Boarding") di company yang sama
  const offBoardingEmployees = useMemo(() => {
    return employees.filter(emp => {
      const s = emp.status.toLowerCase().replace(/[\s_-]/g, '');
      return s === 'offboarding';
    });
  }, [employees]);

  // Daftar Karyawan Baru: month(Join Date) === month(today) && year(Join Date) === year(today) pada company yang sama
  const newEmployees = useMemo(() => {
    const today = new Date();
    const curMonth = today.getMonth();
    const curYear = today.getFullYear();
    return employees.filter(emp => {
      if (!emp.joinDate || emp.joinDate === '-') return false;
      const pDate = parseFlexibleDate(emp.joinDate);
      return pDate && pDate.getMonth() === curMonth && pDate.getFullYear() === curYear;
    });
  }, [employees]);

  // Daftar Kontrak yang status di employee_directory = active & [End Date] < 3 bulan lagi (company sama dengan user login)
  const expiringContracts = useMemo(() => {
    if (!contractsList || contractsList.length === 0 || !employees || employees.length === 0) return [];

    const parseContractDate = (val) => {
      if (!val || val === '-') return null;
      const str = String(val).trim();
      if (!str) return null;

      const mIso = str.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
      if (mIso) {
        return new Date(parseInt(mIso[1], 10), parseInt(mIso[2], 10) - 1, parseInt(mIso[3], 10));
      }

      const mMon = str.match(/^(\d{1,2})[-\/\s]([A-Za-z]{3,})[-\/\s](\d{4})/);
      if (mMon) {
        const monthMap = {
          jan: 0, feb: 1, mar: 2, apr: 3, may: 4, mei: 4, jun: 5,
          jul: 6, aug: 7, agu: 7, agt: 7, sep: 8, oct: 9, okt: 9, nov: 10, dec: 11, des: 11
        };
        const mKey = mMon[2].slice(0, 3).toLowerCase();
        if (Object.prototype.hasOwnProperty.call(monthMap, mKey)) {
          return new Date(parseInt(mMon[3], 10), monthMap[mKey], parseInt(mMon[1], 10));
        }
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

    const formatContractDate = (dateVal) => {
      if (!dateVal || dateVal === '-') return '-';
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const dObj = parseContractDate(dateVal);
      if (dObj && !isNaN(dObj.getTime())) {
        const day = String(dObj.getDate()).padStart(2, '0');
        const month = months[dObj.getMonth()];
        const year = dObj.getFullYear();
        return `${day}/${month}/${year}`;
      }
      return String(dateVal).trim();
    };

    const userCompany = normalizeText(
      getCleanProp(currentUser, ['company', 'Company Name', 'companyuid', 'company_uid', 'company_id'])
    );
    if (!userCompany) return [];

    // Hanya ambil karyawan di employee_directory yang berstatus Active
    const activeEmployees = employees.filter(emp => {
      const empStatusClean = normalizeText(emp.rawStatus).replace(/[\s_-]/g, '');
      return empStatusClean === 'active';
    });
    if (activeEmployees.length === 0) return [];

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const targetMonth = todayStart.getMonth() + 3;
    const targetYear = todayStart.getFullYear() + Math.floor(targetMonth / 12);
    const normMonth = ((targetMonth % 12) + 12) % 12;
    const maxDayInTargetMonth = new Date(targetYear, normMonth + 1, 0).getDate();
    const threeMonthsFromNow = new Date(
      targetYear,
      normMonth,
      Math.min(todayStart.getDate(), maxDayInTargetMonth)
    );

    const defaultAvatar = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png';
    const ignoredStatuses = ['cancelled', 'canceled', 'batal', 'dibatalkan', 'terminated', 'inactive', 'tidak aktif'];
    const closedStatuses = ['expired', 'end contract', 'inactive', 'renewed', 'completed', 'terminated', 'cancelled', 'canceled', 'tidak aktif', 'selesai'];
    const permanentTypes = ['permanent', 'pkwtt', 'tetap', 'karyawan tetap'];

    const latestByEmpKey = new Map();

    contractsList.forEach((contract) => {
      const cComp = normalizeText(
        getCleanProp(contract, ['company', 'Company', 'Company Name', 'company_name', 'companyuid', 'company_uid', 'company_id'])
      );
      if (cComp && cComp !== userCompany) return;

      const cStatus = normalizeText(
        getCleanProp(contract, ['Status', 'status', 'Contract Status', 'contract_status'], '')
      );
      if (cStatus && ignoredStatuses.includes(cStatus)) return;

      const cEmpId = getCleanProp(contract, ['Employee ID', 'employee_id', 'employeeid', 'emp_id', 'employee_uid', 'Barcode', 'barcode', 'Employee', 'employee', 'user_uid'], '');
      const cEmail = getCleanProp(contract, ['Email', 'email', 'Personal Email', 'personal_email', 'Employee work email', 'work_email', 'work email', 'employee_email'], '');
      const cName = getCleanProp(contract, ['Employee Name', 'employee_name', 'Full Name', 'fullname', 'full_name', 'Name', 'name', 'nama'], '');

      const matchedEmp = activeEmployees.find(emp => {
        const eId = normalizeText(emp.empId);
        const eBarcode = normalizeText(emp.barcode);
        const eRecordId = normalizeText(emp.recordId);
        const eMail = normalizeText(emp.email);
        const eWorkMail = normalizeText(emp.workEmail);
        const eName = normalizeText(emp.name);

        const tId = normalizeText(cEmpId);
        const tEmail = normalizeText(cEmail);
        const tName = normalizeText(cName);

        if (
          tId &&
          tId !== '-' &&
          (eId === tId || eBarcode === tId || eRecordId === tId || eMail === tId || eWorkMail === tId || eName === tId)
        ) {
          return true;
        }
        if (tEmail && (eMail === tEmail || eWorkMail === tEmail)) {
          return true;
        }
        if (tName && eName === tName) {
          return true;
        }
        return false;
      });

      // Wajib terdaftar dan berstatus active di employee_directory
      if (!matchedEmp) return;

      const endDateRaw = getCleanProp(
        contract,
        ['End Date', 'end_date', 'enddate', 'Contract End Date', 'contract_end_date', 'end date', 'tanggal_berakhir', 'tgl_berakhir'],
        ''
      );
      const startDateRaw = getCleanProp(
        contract,
        ['Start Date', 'start_date', 'startdate', 'Contract Start Date', 'contract_start_date', 'start date'],
        ''
      );
      const contractType = normalizeText(
        getCleanProp(contract, ['Contract Type', 'contract_type', 'type', 'Type', 'employment_status', 'jenis_kontrak'], '')
      );
      const isPermanent = permanentTypes.includes(contractType);

      const parsedEnd = parseContractDate(endDateRaw);
      const parsedStart = parseContractDate(startDateRaw);

      const groupKey = `emp_${matchedEmp.recordId || (matchedEmp.empId !== '-' ? matchedEmp.empId : matchedEmp.email || matchedEmp.name)}`;

      const getSortWeight = (pEnd, pStart, perm) => {
        if (perm && !pEnd) return Number.MAX_SAFE_INTEGER;
        if (pEnd && !isNaN(pEnd.getTime())) return pEnd.getTime();
        if (pStart && !isNaN(pStart.getTime())) return pStart.getTime() + 315360000000;
        return 0;
      };

      const candidate = {
        contract,
        matchedEmp,
        cStatus,
        isPermanent,
        endDateFormatted: formatContractDate(endDateRaw),
        parsedEnd,
        parsedStart,
        sortWeight: getSortWeight(parsedEnd, parsedStart, isPermanent)
      };

      const existing = latestByEmpKey.get(groupKey);
      if (!existing || candidate.sortWeight >= existing.sortWeight) {
        latestByEmpKey.set(groupKey, candidate);
      }
    });

    const results = [];
    latestByEmpKey.forEach(({ contract, matchedEmp, cStatus, isPermanent, endDateFormatted, parsedEnd }) => {
      if (isPermanent) return;
      if (cStatus && closedStatuses.includes(cStatus)) return;
      if (!parsedEnd || isNaN(parsedEnd.getTime())) return;

      // End Date harus mulai hari ini s/d kurang dari 3 bulan ke depan
      if (parsedEnd >= todayStart && parsedEnd < threeMonthsFromNow) {
        const name = matchedEmp.name;
        const jobTitle = matchedEmp.jobTitle && matchedEmp.jobTitle !== '-'
          ? matchedEmp.jobTitle
          : getCleanProp(contract, ['Job Title', 'job_title', 'position', 'jabatan'], '-');
        const photo = matchedEmp.photo || getCleanProp(contract, ['link', 'Link', 'photo', 'avatar'], defaultAvatar);
        const phone = matchedEmp.phone && matchedEmp.phone !== '-'
          ? matchedEmp.phone
          : getCleanProp(contract, ['Phone Number', 'phone_number', 'phone', 'telepon', 'no hp'], '-');

        results.push({
          name,
          jobTitle,
          photo,
          phone,
          endDate: endDateFormatted,
          endDateObj: parsedEnd
        });
      }
    });

    return results.sort((a, b) => a.endDateObj - b.endDateObj);
  }, [contractsList, employees, currentUser]);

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

  // Hari libur bulan kalender terpilih (mengambil kolom Remarks untuk judul bold)
  const monthHolidays = useMemo(() => {
    const targetYear = calDate.getFullYear();
    const targetMonth = calDate.getMonth();
    return publicHolidays
      .map(hol => {
        const rawDate = getCleanProp(hol, ['date', 'holiday_date', 'Date', 'Holiday Date', 'tanggal', 'start_date'], '');
        const title = getCleanProp(hol, ['Remarks', 'remarks', 'remark', 'Remark', 'name', 'holiday_name', 'Name', 'Holiday Name', 'title', 'Title', 'keterangan', 'event', 'description'], 'Public Holiday');
        const parsed = parseFlexibleDate(rawDate);
        return { raw: hol, title, rawDate, parsed };
      })
      .filter(item => item.parsed && item.parsed.getFullYear() === targetYear && item.parsed.getMonth() === targetMonth)
      .sort((a, b) => a.parsed.getDate() - b.parsed.getDate());
  }, [publicHolidays, calDate]);

  const holidayDaySet = useMemo(() => {
    return new Set(monthHolidays.map(h => h.parsed.getDate()));
  }, [monthHolidays]);

  // Kalender Mini
  const calendarDays = useMemo(() => {
    const year = calDate.getFullYear();
    const month = calDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [calDate]);

  // Leave Requests mengikuti bulan pada kalender
  const filteredCalendarLeaves = useMemo(() => {
    const targetYear = calDate.getFullYear();
    const targetMonth = calDate.getMonth() + 1;
    return leaveRequests
      .filter(item => item.parsedDate && item.parsedDate.getFullYear() === targetYear && item.parsedDate.getMonth() + 1 === targetMonth)
      .sort((a, b) => (b.parsedDate?.getTime() || 0) - (a.parsedDate?.getTime() || 0));
  }, [leaveRequests, calDate]);

  // Birthdays (hanya status Active atau Off-Boarding di employee_directory, company sama, mengikuti bulan kalender)
  const birthdayEmployees = useMemo(() => {
    const targetMonth = calDate.getMonth() + 1;
    const monthMap = {
      jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6,
      jul: 7, aug: 8, agu: 8, agt: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12
    };

    return employees
      .map(emp => {
        const statusClean = normalizeText(emp.rawStatus).replace(/[^a-z0-9]/g, '');
        if (statusClean !== 'active' && statusClean !== 'offboarding') return null;

        const dobStr = String(emp.dob || '').trim();
        if (!dobStr || dobStr === '-') return null;

        let bMonth = null;
        let bDay = null;

        const mIso = dobStr.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
        const mMon = dobStr.match(/^(\d{1,2})[-\/\s]([A-Za-z]{3,})[-\/\s](\d{4})/);

        if (mIso) {
          bMonth = parseInt(mIso[2], 10);
          bDay = parseInt(mIso[3], 10);
        } else if (mMon) {
          const mKey = mMon[2].slice(0, 3).toLowerCase();
          if (Object.prototype.hasOwnProperty.call(monthMap, mKey)) {
            bDay = parseInt(mMon[1], 10);
            bMonth = monthMap[mKey];
          }
        } else {
          const parsed = new Date(dobStr);
          if (!isNaN(parsed.getTime())) {
            bMonth = parsed.getMonth() + 1;
            bDay = parsed.getDate();
          } else {
            const mSlash = dobStr.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
            if (mSlash) {
              bDay = parseInt(mSlash[1], 10);
              bMonth = parseInt(mSlash[2], 10);
            }
          }
        }

        if (bMonth !== targetMonth || !bDay) return null;

        const displayDate = new Date(calDate.getFullYear(), targetMonth - 1, bDay).toLocaleDateString(
          currentLang === 'id' ? 'id-ID' : 'en-GB',
          { day: '2-digit', month: 'short' }
        );

        return { emp, bDay, displayDate };
      })
      .filter(Boolean)
      .sort((a, b) => a.bDay - b.bDay);
  }, [employees, calDate, currentLang]);

  const getLeaveStatusStyle = (status) => {
    const s = String(status || '').toLowerCase();
    if (s.includes('approv') || s.includes('disetujui')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (s.includes('reject') || s.includes('tolak') || s.includes('cancel')) return 'bg-red-50 text-red-700 border-red-200';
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

      {/* Full-Width Header Section */}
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

      {/* 2-COLUMN DASHBOARD SPLIT (Khusus di halaman Dashboard Humanresources.jsx) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* KOLOM KIRI (8 Kolom): KPI Cards, Expandable Lists, Gender Composition, Department Bars */}
        <div className="xl:col-span-8 space-y-5 min-w-0">
          {/* ROW 1: 3 Kartu Metrik Utama */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Card 1: Total Employee Active */}
            <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs flex flex-col justify-between">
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
              className={`bg-white rounded-3xl p-5 border transition-all duration-200 flex flex-col justify-between cursor-pointer select-none ${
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

            {/* Card 3: Total Off-Boarding */}
            <div
              onClick={() => setShowOffBoardingList(!showOffBoardingList)}
              className={`bg-white rounded-3xl p-5 border transition-all duration-200 flex flex-col justify-between cursor-pointer select-none ${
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
          </div>

          {/* PANEL EXPAND: Daftar Karyawan Baru Bulan Ini */}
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

          {/* PANEL EXPAND: Daftar Karyawan Off-Boarding */}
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

          {/* ROW 2: Gender Composition & Expiring Contracts (< 3 Months) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            {/* Grafik Donut Male & Female */}
            <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs flex flex-col justify-between min-w-0">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                  <PieChart className="w-4 h-4 text-[#5558E3]" />
                  <span>{t.genderTitle}</span>
                </h3>
                <span className="text-[11px] font-bold text-gray-400">
                  Total: {summaryStats.maleCount + summaryStats.femaleCount}
                </span>
              </div>

              <div className="flex items-center gap-5">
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

                <div className="flex-1 space-y-2.5 min-w-0">
                  <div className="flex items-center justify-between p-2 rounded-xl bg-[#F8F9FC]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-3 h-3 rounded-full bg-[#5558E3] shrink-0" />
                      <span className="text-xs font-semibold text-gray-700 truncate">{t.maleLabel}</span>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <span className="text-sm font-extrabold text-gray-900">{summaryStats.maleCount}</span>
                      <span className="text-[10px] text-gray-400 ml-1">({summaryStats.malePct}%)</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-2 rounded-xl bg-[#F8F9FC]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-3 h-3 rounded-full bg-[#EC4899] shrink-0" />
                      <span className="text-xs font-semibold text-gray-700 truncate">{t.femaleLabel}</span>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <span className="text-sm font-extrabold text-gray-900">{summaryStats.femaleCount}</span>
                      <span className="text-[10px] text-gray-400 ml-1">({summaryStats.femalePct}%)</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Card Contract Expired / Ending < 3 Months (Default tertutup, terbuka saat diklik) */}
            <div
              onClick={() => setShowExpContractList(!showExpContractList)}
              className={`bg-white rounded-3xl p-5 border transition-all duration-200 flex flex-col justify-between cursor-pointer select-none min-w-0 ${
                showExpContractList
                  ? 'border-amber-300 ring-2 ring-amber-100 shadow-md'
                  : 'border-gray-100 shadow-xs hover:border-amber-200 hover:shadow-sm'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-gray-500 truncate">{t.expContractTitle}</span>
                <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-baseline justify-between">
                  <p className="text-3xl font-extrabold text-gray-900">{expiringContracts.length}</p>
                  <ChevronDown
                    className={`w-4 h-4 text-amber-500 transition-transform duration-200 ${
                      showExpContractList ? 'rotate-180' : ''
                    }`}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 truncate">
                    {t.contractBadge}
                  </span>
                  <span className="text-[10px] text-gray-400 font-medium shrink-0">{t.clickToView}</span>
                </div>
              </div>
            </div>
          </div>

          {/* PANEL EXPAND: Daftar Contract Expired / Ending < 3 Months (Muncul saat card diklik) */}
          {showExpContractList && (
            <div className="border-l-4 border-amber-500 bg-amber-50/50 rounded-r-2xl rounded-l-md p-4 sm:p-5 shadow-xs transition-all">
              <div className="flex items-center justify-between mb-3.5">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <h4 className="font-bold text-amber-950 text-sm">{t.expContractTitle}</h4>
                  <span className="bg-amber-200 text-amber-900 text-[10px] font-black px-2 py-0.5 rounded-full">
                    {expiringContracts.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowExpContractList(false)}
                  className="text-xs font-semibold text-amber-800 hover:underline cursor-pointer"
                >
                  {t.closeListStr}
                </button>
              </div>

              {expiringContracts.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {expiringContracts.map((item, idx) => (
                    <div
                      key={idx}
                      className="bg-white border border-amber-100 rounded-xl p-3 flex items-center justify-between shadow-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={item.photo}
                          alt={item.name}
                          className="w-10 h-10 rounded-full object-cover border border-gray-200 bg-gray-50 shrink-0"
                          onError={(e) => {
                            e.target.src = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png';
                          }}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-gray-900 truncate">{item.name}</p>
                          <p className="text-[11px] text-gray-500 truncate">{item.jobTitle}</p>
                          <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[10px] font-semibold">
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>
                              {t.contractEndDate}: <strong>{item.endDate}</strong>
                            </span>
                          </div>
                        </div>
                      </div>

                      <a
                        href={formatWhatsappUrl(item.phone)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="w-8 h-8 rounded-full bg-green-50 flex items-center justify-center text-green-600 hover:bg-green-100 transition shrink-0 ml-2"
                        title={t.chatWa}
                      >
                        <Phone className="w-4 h-4" />
                      </a>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-amber-900/70 italic py-2">
                  {t.noExpContract}
                </p>
              )}
            </div>
          )}

          {/* ROW 3: Bar Chart Total Employee Active per Department */}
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

        {/* KOLOM KANAN (4 Kolom): Calendar + Schedule & Holidays, Leave Requests List, Birthdays (Hanya tampil di halaman Dashboard ini!) */}
        <aside className="xl:col-span-4 space-y-5">
          {/* Card 1: Calendar + Schedule & Holidays */}
          <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <button
                onClick={() => setCalDate(new Date(calDate.getFullYear(), calDate.getMonth() - 1, 1))}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <h3 className="text-xs font-bold text-gray-800">
                {calDate.toLocaleDateString(currentLang === 'id' ? 'id-ID' : 'en-US', {
                  month: 'long',
                  year: 'numeric'
                })}
              </h3>
              <button
                onClick={() => setCalDate(new Date(calDate.getFullYear(), calDate.getMonth() + 1, 1))}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 text-center text-[10px] font-bold text-gray-400 mb-2">
              <span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span>
            </div>
            <div className="grid grid-cols-7 gap-y-1.5 text-center text-xs">
              {calendarDays.map((day, idx) => {
                const today = new Date();
                const isToday =
                  day &&
                  day === today.getDate() &&
                  calDate.getMonth() === today.getMonth() &&
                  calDate.getFullYear() === today.getFullYear();
                const isHoliday = day && holidayDaySet.has(day);

                return (
                  <div key={idx} className="flex items-center justify-center">
                    {day ? (
                      <span
                        className={`w-7 h-7 flex items-center justify-center rounded-full text-[11px] font-semibold ${
                          isToday
                            ? 'bg-[#5558E3] text-white font-bold shadow-xs'
                            : isHoliday
                            ? 'bg-red-100 text-red-600 font-bold'
                            : idx % 7 === 0
                            ? 'text-red-500'
                            : 'text-gray-700 hover:bg-indigo-50'
                        }`}
                      >
                        {day}
                      </span>
                    ) : (
                      <span className="w-7 h-7" />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-5 pt-4 border-t border-gray-100">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-1.5 min-w-0">
                  <h4 className="text-xs font-bold text-gray-800 truncate">
                    {currentLang === 'id' ? 'Jadwal & Hari Libur' : 'Schedule & Holidays'}
                  </h4>
                  <span className="bg-red-100 text-red-600 text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0">
                    {monthHolidays.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHolidayModal(true)}
                  className="text-[11px] font-semibold text-[#5558E3] hover:underline cursor-pointer shrink-0"
                >
                  {currentLang === 'id' ? 'Lihat Semua' : 'See All'}
                </button>
              </div>

              <div className="space-y-2.5">
                {monthHolidays.length > 0 ? (
                  monthHolidays.map((hol, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2.5 rounded-2xl bg-[#F8F9FC] border border-gray-100">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-red-50 text-red-500 flex items-center justify-center shrink-0">
                          <CalendarDays className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-gray-800 truncate">{hol.title}</p>
                          <p className="text-[10px] text-gray-400">Public Holiday</p>
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold text-gray-500 shrink-0 ml-2">
                        {hol.parsed.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="p-3 rounded-2xl bg-[#F8F9FC] text-center">
                    <p className="text-[11px] text-gray-400">
                      {currentLang === 'id' ? 'Tidak ada hari libur di bulan ini.' : 'No public holidays in this month.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Card 2: Leave Requests List (mengikuti bulan kalender di atas) */}
          <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-1.5 min-w-0">
                <CalendarDays className="w-4 h-4 text-[#5558E3] shrink-0" />
                <h4 className="text-xs font-bold text-gray-800 truncate">
                  {currentLang === 'id' ? 'Pengajuan Cuti' : 'Leave Requests List'}
                </h4>
                <span className="bg-indigo-100 text-[#5558E3] text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0">
                  {filteredCalendarLeaves.length}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowLeaveModal(true)}
                className="text-[11px] font-semibold text-[#5558E3] hover:underline cursor-pointer shrink-0"
              >
                {currentLang === 'id' ? 'Lihat Semua' : 'See All'}
              </button>
            </div>

            <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-0.5">
              {filteredCalendarLeaves.length > 0 ? (
                filteredCalendarLeaves.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="p-2.5 rounded-2xl bg-[#F8F9FC] border border-gray-100 flex items-start justify-between gap-2"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <img
                        src={item.photo}
                        alt={item.name}
                        className="w-8 h-8 rounded-full object-cover border border-gray-200 shrink-0 mt-0.5"
                        onError={(e) => { e.target.src = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png'; }}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-800 truncate">{item.name}</p>
                        <p className="text-[10px] text-gray-400 truncate">{item.dept}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-[#5558E3] font-semibold text-[10px]">
                            {item.leaveType}
                          </span>
                          <span className="text-[10px] font-mono text-gray-500">
                            {item.startDateRaw}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border shrink-0 ${getLeaveStatusStyle(item.status)}`}>
                      {item.status}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-[11px] text-gray-400 italic text-center py-3">
                  {currentLang === 'id' ? 'Tidak ada pengajuan cuti bulan ini.' : 'No leave requests in this month.'}
                </p>
              )}
            </div>
          </div>

          {/* Card 3: Birthdays (mengikuti bulan kalender di atas + tanggal lahir, tanpa tombol View) */}
          <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs">
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <Gift className="w-4 h-4 text-[#5558E3] shrink-0" />
                <h4 className="text-xs font-bold text-gray-800 truncate">
                  {currentLang === 'id' ? 'Ulang Tahun' : 'Birthdays'}
                </h4>
                <span className="bg-indigo-100 text-[#5558E3] text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0">
                  {birthdayEmployees.length}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowBirthdayModal(true)}
                className="text-[11px] font-semibold text-[#5558E3] hover:underline cursor-pointer shrink-0"
              >
                {currentLang === 'id' ? 'Lihat Semua' : 'See All'}
              </button>
            </div>

            <div className="space-y-3 max-h-[260px] overflow-y-auto pr-0.5">
              {birthdayEmployees.length > 0 ? (
                birthdayEmployees.map((item, idx) => {
                  const emp = item.emp;
                  return (
                    <div key={idx} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={emp.photo}
                          alt={emp.name}
                          className="w-9 h-9 rounded-full object-cover border border-gray-200 shrink-0"
                          onError={(e) => { e.target.src = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png'; }}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-gray-800 truncate">{emp.name}</p>
                          <p className="text-[10px] text-gray-400 truncate">{emp.jobTitle}</p>
                        </div>
                      </div>

                      <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/80 text-[10px] font-bold shrink-0">
                        {item.displayDate}
                      </span>
                    </div>
                  );
                })
              ) : (
                <p className="text-[11px] text-gray-400 italic text-center py-3">
                  {currentLang === 'id' ? 'Tidak ada data ulang tahun bulan ini.' : 'No birthdays recorded this month.'}
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* MODAL TENGAH: See All Schedule & Holidays */}
      {showHolidayModal && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowHolidayModal(false)}
        >
          <div
            className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-gray-100 p-5 sm:p-6 max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3.5 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-red-50 text-red-500 flex items-center justify-center">
                  <CalendarDays className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-gray-900 flex items-center gap-2">
                    <span>{currentLang === 'id' ? 'Jadwal & Hari Libur' : 'Schedule & Holidays'}</span>
                    <span className="bg-red-100 text-red-600 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full">
                      {monthHolidays.length}
                    </span>
                  </h3>
                  <p className="text-[11px] text-gray-400">
                    {calDate.toLocaleDateString(currentLang === 'id' ? 'id-ID' : 'en-US', {
                      month: 'long',
                      year: 'numeric'
                    })}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowHolidayModal(false)}
                className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 overflow-y-auto space-y-2.5 pr-1 flex-1">
              {monthHolidays.length > 0 ? (
                monthHolidays.map((hol, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-2xl bg-[#F8F9FC] border border-gray-100 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-red-50 text-red-500 flex items-center justify-center shrink-0">
                        <CalendarDays className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-900 truncate">{hol.title}</p>
                        <p className="text-[11px] text-gray-500">Public Holiday</p>
                      </div>
                    </div>

                    <span className="px-3 py-1 rounded-full bg-red-50 text-red-600 border border-red-200/80 text-xs font-bold shrink-0">
                      {hol.parsed.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-gray-400 italic text-center py-8">
                  {currentLang === 'id' ? 'Tidak ada hari libur pada bulan ini.' : 'No public holidays recorded for this month.'}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL TENGAH: See All Leave Requests List */}
      {showLeaveModal && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowLeaveModal(false)}
        >
          <div
            className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-gray-100 p-5 sm:p-6 max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3.5 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-[#5558E3] flex items-center justify-center">
                  <CalendarDays className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-gray-900 flex items-center gap-2">
                    <span>{currentLang === 'id' ? 'Daftar Pengajuan Cuti' : 'Leave Requests List'}</span>
                    <span className="bg-indigo-100 text-[#5558E3] text-[11px] font-extrabold px-2.5 py-0.5 rounded-full">
                      {filteredCalendarLeaves.length}
                    </span>
                  </h3>
                  <p className="text-[11px] text-gray-400">
                    {calDate.toLocaleDateString(currentLang === 'id' ? 'id-ID' : 'en-US', {
                      month: 'long',
                      year: 'numeric'
                    })}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowLeaveModal(false)}
                className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 overflow-y-auto space-y-2.5 pr-1 flex-1">
              {filteredCalendarLeaves.length > 0 ? (
                filteredCalendarLeaves.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="p-3 rounded-2xl bg-[#F8F9FC] border border-gray-100 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={item.photo}
                        alt={item.name}
                        className="w-10 h-10 rounded-full object-cover border border-gray-200 shrink-0"
                        onError={(e) => { e.target.src = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png'; }}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-900 truncate">{item.name}</p>
                        <p className="text-[11px] text-gray-500 truncate">{item.dept} • {item.jobTitle}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-md bg-indigo-50 text-[#5558E3] font-semibold text-[10px]">
                            {item.leaveType}
                          </span>
                          <span className="text-[11px] font-mono text-gray-600">
                            {item.startDateRaw}
                            {item.endDateRaw && item.endDateRaw !== item.startDateRaw ? ` → ${item.endDateRaw}` : ''}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border shrink-0 ${getLeaveStatusStyle(item.status)}`}>
                      {item.status}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-gray-400 italic text-center py-8">
                  {currentLang === 'id' ? 'Tidak ada pengajuan cuti pada bulan ini.' : 'No leave requests found for this month.'}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL TENGAH: See All Birthdays */}
      {showBirthdayModal && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowBirthdayModal(false)}
        >
          <div
            className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-gray-100 p-5 sm:p-6 max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3.5 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-[#5558E3] flex items-center justify-center">
                  <Gift className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-gray-900 flex items-center gap-2">
                    <span>{currentLang === 'id' ? 'Daftar Ulang Tahun Karyawan' : 'Employee Birthdays'}</span>
                    <span className="bg-indigo-100 text-[#5558E3] text-[11px] font-extrabold px-2.5 py-0.5 rounded-full">
                      {birthdayEmployees.length}
                    </span>
                  </h3>
                  <p className="text-[11px] text-gray-400">
                    {calDate.toLocaleDateString(currentLang === 'id' ? 'id-ID' : 'en-US', {
                      month: 'long',
                      year: 'numeric'
                    })}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowBirthdayModal(false)}
                className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 overflow-y-auto space-y-2.5 pr-1 flex-1">
              {birthdayEmployees.length > 0 ? (
                birthdayEmployees.map((item, idx) => {
                  const emp = item.emp;
                  return (
                    <div
                      key={idx}
                      className="p-3 rounded-2xl bg-[#F8F9FC] border border-gray-100 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={emp.photo}
                          alt={emp.name}
                          className="w-10 h-10 rounded-full object-cover border border-gray-200 shrink-0"
                          onError={(e) => { e.target.src = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png'; }}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-gray-900 truncate">{emp.name}</p>
                          <p className="text-[11px] text-gray-500 truncate">{emp.jobTitle} • {emp.dept}</p>
                        </div>
                      </div>

                      <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200/80 text-xs font-bold shrink-0">
                        {item.displayDate}
                      </span>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-gray-400 italic text-center py-8">
                  {currentLang === 'id' ? 'Tidak ada data ulang tahun pada bulan ini.' : 'No birthdays recorded this month.'}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}