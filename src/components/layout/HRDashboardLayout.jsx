import React, { useState, useEffect, useMemo } from 'react';
import { Outlet, Link, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Clock,
  DollarSign,
  Network,
  CalendarDays,
  User,
  LogOut,
  Search,
  Bell,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Gift
} from 'lucide-react';
import { supabase } from '../../lib/supabase';

export default function HRDashboardLayout() {
  const parentContext = useOutletContext() || {};
  const [currentUser, setCurrentUser] = useState(parentContext.currentUser || null);
  const [currentLang, setCurrentLang] = useState(parentContext.currentLang || localStorage.getItem('hris_lang') || 'id');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [employees, setEmployees] = useState([]);
  const [publicHolidays, setPublicHolidays] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [calDate, setCalDate] = useState(new Date());

  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = location.pathname.toLowerCase();

  useEffect(() => {
    if (parentContext.currentUser) {
      setCurrentUser(parentContext.currentUser);
      return;
    }
    const saved = localStorage.getItem('hris_session_data');
    if (saved) {
      try {
        setCurrentUser(JSON.parse(saved));
      } catch (e) {}
    }
  }, [parentContext.currentUser]);

  const getCleanProp = (obj, targetNames, fallback = '') => {
    if (!obj) return fallback;
    const keys = Object.keys(obj);
    for (const target of targetNames) {
      const cleanTarget = target.toLowerCase().replace(/[^a-z0-9]/g, '');
      const foundKey = keys.find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === cleanTarget);
      if (foundKey && obj[foundKey] !== null && obj[foundKey] !== undefined && String(obj[foundKey]).trim() !== '') {
        return String(obj[foundKey]).trim();
      }
    }
    return fallback;
  };

  useEffect(() => {
    const fetchSidebarWidgetsData = async () => {
      if (!currentUser) {
        setEmployees([]);
        return;
      }

      const userCompany = getCleanProp(currentUser, ['company', 'Company Name', 'companyuid', 'company_uid', 'company_id'])
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();

      if (!userCompany) {
        setEmployees([]);
        return;
      }

      try {
        const { data: empData } = await supabase.from('employee_directory').select('*').limit(3000);
        if (empData && empData.length > 0) {
          const filtered = empData.filter(e => {
            const empComp = getCleanProp(e, ['company', 'Company Name', 'companyuid', 'company_uid', 'company_id'])
              .replace(/\s+/g, ' ')
              .trim()
              .toLowerCase();
            return empComp !== '' && empComp === userCompany;
          });
          setEmployees(filtered);
        } else {
          setEmployees([]);
        }
      } catch (err) {
        console.warn('Gagal memuat widget karyawan:', err);
        setEmployees([]);
      }

      try {
        const { data: holData, error: holErr } = await supabase
          .from('public_holidays')
          .select('*')
          .limit(500);

        if (!holErr && Array.isArray(holData)) {
          const filteredHol = holData.filter(h => {
            const holComp = getCleanProp(h, ['company', 'Company Name', 'companyuid', 'company_uid', 'company_id'])
              .replace(/\s+/g, ' ')
              .trim()
              .toLowerCase();
            // Jika kolom company kosong (libur nasional global) atau sama dengan userCompany
            return !holComp || holComp === userCompany;
          });
          setPublicHolidays(filteredHol);
        } else {
          setPublicHolidays([]);
        }
      } catch (err) {
        console.warn('Gagal memuat public_holidays:', err);
        setPublicHolidays([]);
      }

      try {
        const [{ data: empList }, { data: rawLeaves, error: leaveErr }] = await Promise.all([
          supabase.from('employee_directory').select('*').limit(3000),
          supabase.from('leave_requests').select('*').limit(5000)
        ]);

        const companyEmps = (empList || []).filter(e => {
          const c = getCleanProp(e, ['company', 'Company Name', 'companyuid', 'company_uid', 'company_id'])
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
          return c !== '' && c === userCompany;
        });

        const defaultAvatar = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png';
        const empLookup = new Map();
        companyEmps.forEach(e => {
          const email = getCleanProp(e, ['email', 'Email', 'user_uid']).toLowerCase();
          const workEmail = getCleanProp(e, ['Employee work email', 'work_email', 'work email']).toLowerCase();
          const empId = getCleanProp(e, ['employee id', 'employee_id', 'barcode', 'id']).toLowerCase();
          const name = getCleanProp(e, ['name', 'nama', 'fullname', 'full_name']).toLowerCase();
          const info = {
            name: getCleanProp(e, ['name', 'nama', 'fullname', 'full_name'], 'Employee'),
            dept: getCleanProp(e, ['department', 'Department', 'dept'], '-'),
            jobTitle: getCleanProp(e, ['job title', 'job_title', 'position'], '-'),
            photo: getCleanProp(e, ['link', 'Link', 'photo', 'avatar'], defaultAvatar)
          };
          if (email) empLookup.set(email, info);
          if (workEmail) empLookup.set(workEmail, info);
          if (empId && empId !== '-') empLookup.set(empId, info);
          if (name) empLookup.set(name, info);
        });

        if (!leaveErr && Array.isArray(rawLeaves)) {
          const parsedLeaves = rawLeaves
            .map(row => {
              const rowComp = getCleanProp(row, ['company', 'Company Name', 'companyuid', 'company_uid', 'company_id'])
                .replace(/\s+/g, ' ')
                .trim()
                .toLowerCase();
              const rowEmpId = getCleanProp(row, [
                'employee', 'Employee', 'employee_email', 'Employee Email',
                'email', 'Email', 'work_email', 'Employee work email',
                'user_uid', 'employee_id', 'Barcode', 'Name', 'name'
              ]).toLowerCase();
              const rowEmpName = getCleanProp(row, ['Name', 'name', 'nama', 'fullname', 'employee_name']).toLowerCase();

              const matched = empLookup.get(rowEmpId) || empLookup.get(rowEmpName) || null;
              const isSameCompany = rowComp ? rowComp === userCompany : Boolean(matched);
              if (!isSameCompany) return null;

              const startDateRaw = getCleanProp(row, [
                'start date', 'start_date', 'Start Date', 'from_date', 'From Date',
                'date', 'Date', 'leave_date', 'tanggal', 'created_at'
              ]);
              const endDateRaw = getCleanProp(row, ['end date', 'end_date', 'End Date', 'to_date', 'To Date']);
              const leaveType = getCleanProp(row, [
                'leave type', 'leave_type', 'Leave Type', 'type', 'Type', 'category', 'jenis_cuti', 'reason'
              ], 'Leave');
              const status = getCleanProp(row, ['status', 'Status', 'approval_status', 'Approval Status'], 'Pending');

              return {
                id: row.id || `${rowEmpId}-${startDateRaw}`,
                name: matched?.name || getCleanProp(row, ['Name', 'name', 'employee_name', 'Employee'], 'Employee'),
                dept: matched?.dept || getCleanProp(row, ['department', 'Department', 'dept'], '-'),
                jobTitle: matched?.jobTitle || '-',
                photo: matched?.photo || defaultAvatar,
                leaveType,
                startDateRaw,
                endDateRaw,
                parsedDate: parseHolidayDate(startDateRaw),
                status
              };
            })
            .filter(Boolean);
          setLeaveRequests(parsedLeaves);
        } else {
          setLeaveRequests([]);
        }
      } catch (err) {
        console.warn('Gagal memuat leave_requests di sidebar:', err);
        setLeaveRequests([]);
      }
    };

    fetchSidebarWidgetsData();
  }, [currentUser]);

  const displayName = getCleanProp(currentUser, ['name', 'nama', 'fullname', 'full_name'], 'HR Admin');
  const jobTitle = getCleanProp(currentUser, ['job title', 'job_title', 'position'], 'HR Manager');
  const photo = getCleanProp(currentUser, ['link', 'Link', 'photo', 'avatar'], 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png');

  const sidebarMenus = [
    {
      label: 'Dashboard',
      subLabel: 'Humanresources.jsx',
      to: '/humanresources',
      icon: LayoutDashboard
    },
    {
      label: 'Employee Directory',
      subLabel: 'HREmployee.jsx',
      to: '/hr-employee',
      icon: Users
    },
    {
      label: 'Payroll',
      subLabel: 'Payroll.jsx',
      to: '/payroll',
      icon: DollarSign
    },
    {
      label: 'Organisation Structure',
      subLabel: 'Organisation.jsx',
      to: '/organisation',
      icon: Network
    },
    {
      label: 'Public Holiday',
      subLabel: 'PublicHoliday.jsx',
      to: '/public-holiday',
      icon: CalendarDays
    }
  ];

  const birthdayEmployees = useMemo(() => {
    const targetMonth = calDate.getMonth() + 1;
    const userCompany = getCleanProp(currentUser, ['company', 'Company Name', 'companyuid', 'company_uid', 'company_id'])
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();

    if (!userCompany) return [];

    return employees
      .map(emp => {
        const empComp = getCleanProp(emp, ['company', 'Company Name', 'companyuid', 'company_uid', 'company_id'])
          .replace(/\s+/g, ' ')
          .trim()
          .toLowerCase();
        if (!empComp || empComp !== userCompany) return null;

        const statusRaw = getCleanProp(emp, ['status', 'Status', 'STATUS', 'account_status', 'Account Status'])
          .toLowerCase()
          .replace(/[\s_-]/g, '');
        const isAllowedStatus = statusRaw === 'active' || statusRaw === 'offboarding';
        if (!isAllowedStatus) return null;

        const dob = getCleanProp(emp, ['date of birth', 'dob', 'birthday', 'tanggal lahir', 'birth_date']);
        if (!dob) return null;

        let bMonth = null;
        let bDay = null;
        const parsed = new Date(dob);
        if (!isNaN(parsed.getTime())) {
          bMonth = parsed.getMonth() + 1;
          bDay = parsed.getDate();
        } else {
          const mSlash = dob.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
          if (mSlash) {
            bDay = parseInt(mSlash[1], 10);
            bMonth = parseInt(mSlash[2], 10);
          }
        }

        if (bMonth !== targetMonth || !bDay) return null;

        const displayDate = new Date(calDate.getFullYear(), targetMonth - 1, bDay).toLocaleDateString(
          currentLang === 'id' ? 'id-ID' : 'en-GB',
          { day: '2-digit', month: 'short' }
        );

        return {
          raw: emp,
          bDay,
          displayDate
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.bDay - b.bDay);
  }, [employees, currentUser, calDate, currentLang]);

  const parseHolidayDate = (dateVal) => {
    if (!dateVal) return null;
    const str = String(dateVal).trim();
    if (!str || str === '-') return null;
    const parsed = new Date(str);
    if (!isNaN(parsed.getTime())) return parsed;
    const mIso = str.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    if (mIso) return new Date(parseInt(mIso[1], 10), parseInt(mIso[2], 10) - 1, parseInt(mIso[3], 10));
    const mSlash = str.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
    if (mSlash) return new Date(parseInt(mSlash[3], 10), parseInt(mSlash[2], 10) - 1, parseInt(mSlash[1], 10));
    return null;
  };

  const monthHolidays = useMemo(() => {
    const targetYear = calDate.getFullYear();
    const targetMonth = calDate.getMonth();
    return publicHolidays
      .map(hol => {
        const rawDate = getCleanProp(hol, ['date', 'holiday_date', 'Date', 'Holiday Date', 'tanggal', 'start_date'], '');
        const title = getCleanProp(hol, ['Remarks', 'remarks', 'remark', 'Remark', 'name', 'holiday_name', 'Name', 'Holiday Name', 'title', 'Title', 'keterangan', 'event', 'description'], 'Public Holiday');
        const parsed = parseHolidayDate(rawDate);
        return { raw: hol, title, rawDate, parsed };
      })
      .filter(item => item.parsed && item.parsed.getFullYear() === targetYear && item.parsed.getMonth() === targetMonth)
      .sort((a, b) => a.parsed.getDate() - b.parsed.getDate());
  }, [publicHolidays, calDate]);

  const holidayDaySet = useMemo(() => {
    return new Set(monthHolidays.map(h => h.parsed.getDate()));
  }, [monthHolidays]);

  const filteredSidebarLeaves = useMemo(() => {
    const targetYear = calDate.getFullYear();
    const targetMonth = calDate.getMonth() + 1;
    return leaveRequests
      .filter(item => item.parsedDate && item.parsedDate.getFullYear() === targetYear && item.parsedDate.getMonth() + 1 === targetMonth)
      .sort((a, b) => (b.parsedDate?.getTime() || 0) - (a.parsedDate?.getTime() || 0));
  }, [leaveRequests, calDate]);

  const getLeaveStatusStyle = (status) => {
    const s = String(status || '').toLowerCase();
    if (s.includes('approv') || s.includes('disetujui')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (s.includes('reject') || s.includes('tolak') || s.includes('cancel')) return 'bg-red-50 text-red-700 border-red-200';
    return 'bg-amber-50 text-amber-700 border-amber-200';
  };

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

  const handleLogout = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem('hris_session_data');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#F5F6FA] flex font-sans text-gray-800">
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden backdrop-blur-xs"
          onClick={() => setIsMobileSidebarOpen(false)}
        />
      )}

      {/* LEFT SIDEBAR */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-gradient-to-b from-[#5558E3] via-[#4D50D8] to-[#3E41C6] text-white flex flex-col justify-between transition-transform duration-300 ease-in-out shadow-xl shrink-0 overflow-hidden ${
          isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full border border-white/15 pointer-events-none" />
        <div className="absolute -bottom-20 -left-16 w-56 h-56 rounded-full border border-white/15 pointer-events-none" />

        <div>
          <div className="flex items-center justify-between px-6 pt-7 pb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center shadow-inner border border-white/25">
                <LayoutDashboard className="w-5 h-5 text-white" />
              </div>
              <div>
                <span className="text-lg font-extrabold tracking-wider block leading-none">HRIS</span>
                <span className="text-[10px] text-indigo-200 font-medium tracking-widest uppercase">HR Portal</span>
              </div>
            </div>
            <button
              onClick={() => setIsMobileSidebarOpen(false)}
              className="lg:hidden p-1.5 rounded-lg bg-white/10 text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-4 mt-2">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-indigo-200/80 mb-2.5">
              {currentLang === 'id' ? 'Menu Utama' : 'Menu'}
            </p>
            <nav className="space-y-1.5">
              {sidebarMenus.map((item) => {
                const Icon = item.icon;
                const isActive = currentPath === item.to.toLowerCase();

                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setIsMobileSidebarOpen(false)}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all duration-200 ${
                      isActive
                        ? 'bg-white text-[#4D50D8] shadow-md font-bold'
                        : 'text-indigo-100 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#4D50D8]' : 'text-indigo-200'}`} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="px-4 pb-6 pt-4 border-t border-white/15 relative z-10">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-indigo-200/80 mb-2">
            {currentLang === 'id' ? 'Akun' : 'Account'}
          </p>
          <div className="space-y-1">
            <Link
              to="/account"
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-indigo-100 hover:bg-white/15 hover:text-white transition"
            >
              <User className="w-4 h-4 text-indigo-200" />
              <span>{currentLang === 'id' ? 'Profil Saya' : 'Profile'}</span>
            </Link>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-indigo-100 hover:bg-red-500/80 hover:text-white transition cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-indigo-200" />
              <span>{currentLang === 'id' ? 'Keluar' : 'Logout'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN AREA + RIGHT PANEL */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white/80 backdrop-blur-md border-b border-gray-100 px-4 sm:px-7 py-3.5 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              onClick={() => setIsMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-gray-100 text-gray-700 hover:bg-gray-200"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative w-full">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={currentLang === 'id' ? 'Cari karyawan, slip gaji, atau jadwal...' : 'Looking for something?'}
                className="w-full pl-10 pr-4 py-2 bg-[#F5F6FA] border border-transparent focus:border-indigo-300 focus:bg-white rounded-full text-xs outline-none transition"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex bg-gray-100 p-0.5 rounded-full text-[11px] font-bold">
              <button
                onClick={() => { setCurrentLang('en'); localStorage.setItem('hris_lang', 'en'); }}
                className={`px-2.5 py-1 rounded-full transition cursor-pointer ${currentLang === 'en' ? 'bg-[#5558E3] text-white shadow-xs' : 'text-gray-500'}`}
              >
                EN
              </button>
              <button
                onClick={() => { setCurrentLang('id'); localStorage.setItem('hris_lang', 'id'); }}
                className={`px-2.5 py-1 rounded-full transition cursor-pointer ${currentLang === 'id' ? 'bg-[#5558E3] text-white shadow-xs' : 'text-gray-500'}`}
              >
                ID
              </button>
            </div>

            <button
              onClick={() => navigate('/public-holiday')}
              className="p-2 rounded-full bg-[#F5F6FA] text-gray-600 hover:text-[#5558E3] transition relative cursor-pointer"
              title="Public Holidays"
            >
              <Bell className="w-4 h-4" />
              <span className="w-2 h-2 rounded-full bg-red-500 absolute top-1.5 right-1.5" />
            </button>

            <div className="flex items-center gap-2.5 pl-2 border-l border-gray-200">
              <img
                src={photo}
                alt={displayName}
                className="w-8 h-8 rounded-full object-cover border border-indigo-200"
                onError={(e) => { e.target.src = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png'; }}
              />
              <div className="hidden md:block text-left">
                <p className="text-xs font-bold text-gray-800 leading-tight truncate max-w-[130px]">{displayName}</p>
                <p className="text-[10px] text-gray-400 truncate max-w-[130px]">{jobTitle}</p>
              </div>
            </div>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 space-y-5">
          {/* FULL-WIDTH WELCOME BANNER (membentang penuh di atas kolom kiri & panel kanan) */}
          <div className="bg-gradient-to-r from-[#5B5CE6] via-[#6869F0] to-[#7D7FF6] rounded-3xl p-5 sm:p-6 text-white shadow-md relative overflow-hidden flex items-center justify-between">
            <div className="relative z-10 max-w-2xl">
              <h1 className="text-lg sm:text-xl font-bold">
                {currentLang === 'id' ? 'Selamat Datang,' : 'Welcome,'}{' '}
                <span className="font-extrabold">{displayName}!</span>
              </h1>
              <p className="text-xs text-indigo-100 mt-1.5 leading-relaxed">
                {currentLang === 'id'
                  ? 'Kelola data karyawan, penggajian, struktur organisasi, dan kalender libur nasional dalam satu portal HR.'
                  : 'Manage employee directory, payroll processing, organization structure, and public holidays in one HR hub.'}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  onClick={() => navigate('/')}
                  className="px-4 py-2 bg-white text-[#5558E3] hover:bg-indigo-50 rounded-xl text-xs font-bold shadow-xs transition cursor-pointer"
                >
                  {currentLang === 'id' ? 'Buka Attendance System' : 'Open Attendance System'}
                </button>
              </div>
            </div>

            <div className="hidden sm:flex items-center justify-center relative z-10 pr-4">
              <div className="w-20 h-20 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/25 flex items-center justify-center rotate-6">
                <Users className="w-10 h-10 text-white" />
              </div>
            </div>
            <div className="absolute -right-8 -bottom-12 w-48 h-48 bg-white/10 rounded-full pointer-events-none" />
          </div>

          {/* 2-COLUMN SPLIT: Konten Utama (8 kolom) + Sidebar Kanan (4 kolom) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-8 space-y-5 min-w-0">
              <Outlet context={{ currentUser, currentLang, globalSearch: searchQuery, calDate }} />
            </div>

          {/* RIGHT PANEL */}
          <aside className="xl:col-span-4 space-y-5">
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
                  <h4 className="text-xs font-bold text-gray-800">
                    {currentLang === 'id' ? 'Jadwal & Hari Libur' : 'Schedule & Holidays'}
                  </h4>
                  <Link to="/public-holiday" className="text-[11px] font-semibold text-[#5558E3] hover:underline">
                    {currentLang === 'id' ? 'Lihat Semua' : 'See All'}
                  </Link>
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

            {/* Widget Leave Requests List (mengikuti bulan kalender di atas) */}
            <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-1.5 min-w-0">
                  <CalendarDays className="w-4 h-4 text-[#5558E3] shrink-0" />
                  <h4 className="text-xs font-bold text-gray-800 truncate">
                    {currentLang === 'id' ? 'Pengajuan Cuti' : 'Leave Requests List'}
                  </h4>
                  <span className="bg-indigo-100 text-[#5558E3] text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0">
                    {filteredSidebarLeaves.length}
                  </span>
                </div>

                <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-[#5558E3] shrink-0">
                  {calDate.toLocaleDateString(currentLang === 'id' ? 'id-ID' : 'en-US', {
                    month: 'short',
                    year: 'numeric'
                  })}
                </span>
              </div>

              <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-0.5">
                {filteredSidebarLeaves.length > 0 ? (
                  filteredSidebarLeaves.map((item, idx) => (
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

            <div className="bg-white rounded-3xl p-5 border border-gray-100 shadow-xs">
              <div className="flex items-center justify-between mb-3.5">
                <h4 className="text-xs font-bold text-gray-800 flex items-center gap-1.5">
                  <Gift className="w-4 h-4 text-[#5558E3]" />
                  <span>{currentLang === 'id' ? 'Ulang Tahun' : 'Birthdays'}</span>
                </h4>
                <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-[#5558E3]">
                  {calDate.toLocaleDateString(currentLang === 'id' ? 'id-ID' : 'en-US', {
                    month: 'short',
                    year: 'numeric'
                  })}
                </span>
              </div>

              <div className="space-y-3 max-h-[260px] overflow-y-auto pr-0.5">
                {birthdayEmployees.length > 0 ? (
                  birthdayEmployees.map((item, idx) => {
                    const emp = item.raw;
                    const name = getCleanProp(emp, ['name', 'nama', 'fullname'], 'Employee');
                    const role = getCleanProp(emp, ['job title', 'job_title', 'department'], '-');
                    const avatar = getCleanProp(emp, ['link', 'photo', 'avatar'], 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png');
                    return (
                      <div key={idx} className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={avatar}
                            alt={name}
                            className="w-9 h-9 rounded-full object-cover border border-gray-200 shrink-0"
                            onError={(e) => { e.target.src = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png'; }}
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-gray-800 truncate">{name}</p>
                            <p className="text-[10px] text-gray-400 truncate">{role}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/80 text-[10px] font-bold">
                            {item.displayDate}
                          </span>
                          <Link
                            to="/hr-employee"
                            className="px-2.5 py-1 rounded-full bg-[#5558E3] hover:bg-[#4346C8] text-white text-[10px] font-semibold transition"
                          >
                            {currentLang === 'id' ? 'Profil' : 'View'}
                          </Link>
                        </div>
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
        </div>
      </div>
    </div>
  );
}
