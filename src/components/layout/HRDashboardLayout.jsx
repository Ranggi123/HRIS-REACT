import React, { useState, useEffect, useRef } from 'react';
import { Outlet, Link, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  DollarSign,
  Coins,
  Network,
  CalendarDays,
  User,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Zap,
  ArrowLeftRight,
  Clock,
  Wallet,
  FileText
} from 'lucide-react';
import { supabase } from '../../lib/supabase';

export default function HRDashboardLayout() {
  const parentContext = useOutletContext() || {};
  const [currentUser, setCurrentUser] = useState(parentContext.currentUser || null);
  const [currentLang, setCurrentLang] = useState(parentContext.currentLang || localStorage.getItem('hris_lang') || 'id');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isSuperAdminMode, setIsSuperAdminMode] = useState(() => {
    if (typeof parentContext.isSuperAdminMode === 'boolean') return parentContext.isSuperAdminMode;
    return localStorage.getItem('hris_super_admin_active') === 'true';
  });
  const [isSuperAdminEligible, setIsSuperAdminEligible] = useState(false);
  const [companies, setCompanies] = useState([]);
  const [allEmployees, setAllEmployees] = useState([]);
  const [filteredEmployees, setFilteredEmployees] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState('');
  const [selectedSwitchEmp, setSelectedSwitchEmp] = useState('');
  const [empDropdownOpen, setEmpDropdownOpen] = useState(false);
  const [empSearchQuery, setEmpSearchQuery] = useState('');
  const dropdownRef = useRef(null);

  const location = useLocation();
  const navigate = useNavigate();
  const currentPath = location.pathname.toLowerCase();

  const checkSuperAdmin = (user) => {
    if (!user) return false;
    const saRawVal = getCleanProp(user, [
      'Super Admin?', 'super_admin?', 'Super_Admin?',
      'Super Admin', 'super_admin', 'Super_Admin',
      'is_super_admin', 'is_superadmin'
    ]);
    return saRawVal === true || ['TRUE', '1', 'T', 'YES'].includes(String(saRawVal).trim().toUpperCase());
  };

  useEffect(() => {
    let active = parentContext.currentUser || null;
    if (!active) {
      const saved = localStorage.getItem('hris_session_data');
      if (saved) {
        try {
          active = JSON.parse(saved);
        } catch (e) {}
      }
    }
    setCurrentUser(active);
    setIsSuperAdminEligible(checkSuperAdmin(active));
  }, [parentContext.currentUser]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
        setEmpDropdownOpen(false);
      }
    };
    if (dropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [dropdownOpen]);

  useEffect(() => {
    if (isSuperAdminMode && dropdownOpen && allEmployees.length === 0) {
      const fetchSuperAdminData = async () => {
        try {
          const { data: compData } = await supabase.from('company').select('*').limit(100);
          if (compData) setCompanies(compData);

          const { data: empData, error } = await supabase.from('employee_directory').select('*').limit(3000);
          if (!error && empData && empData.length > 0) {
            const hrOnly = empData.filter(emp => {
              const dept = getCleanProp(emp, ['Department', 'department', 'dept'], '')
                .replace(/\s+/g, ' ')
                .trim()
                .toLowerCase();
              const jobLevel = getCleanProp(emp, ['Job Level', 'job_level', 'job level', 'joblevel', 'level'], '')
                .replace(/\s+/g, ' ')
                .trim()
                .toLowerCase();
              const isHrDept = dept === 'human resources' || dept === 'human resource';
              const isManagerLevel = jobLevel === 'manager';
              return isHrDept && isManagerLevel;
            });
            const sorted = hrOnly.sort((a, b) => {
              const nameA = getCleanProp(a, ['Name', 'name', 'nama', 'fullname', 'full_name'], '');
              const nameB = getCleanProp(b, ['Name', 'name', 'nama', 'fullname', 'full_name'], '');
              return nameA.localeCompare(nameB);
            });
            setAllEmployees(sorted);
            setFilteredEmployees(sorted);
          }
        } catch (e) {
          console.warn('Error fetching super admin dropdown data', e);
        }
      };
      fetchSuperAdminData();
    }
  }, [isSuperAdminMode, dropdownOpen, allEmployees.length]);

  const handleCompanyChange = (e) => {
    const comp = e.target.value;
    setSelectedCompany(comp);
    if (!comp) {
      setFilteredEmployees(allEmployees);
    } else {
      setFilteredEmployees(allEmployees.filter(emp => {
        const empComp = getCleanProp(emp, ['Company', 'company', 'companyuid', 'company_uid', 'company_id'], '').toLowerCase().trim();
        const compObj = companies.find(c => getCleanProp(c, ['CompanyUID', 'companyuid', 'id', 'uid']) === comp);
        const compName = compObj ? getCleanProp(compObj, ['Company Name', 'company_name', 'name'], '').toLowerCase().trim() : '';
        return empComp === comp.toLowerCase() || empComp === compName;
      }));
    }
    setSelectedSwitchEmp('');
  };

  const handleToggleSuperAdmin = async (active) => {
    if (active) {
      setIsSuperAdminMode(true);
      localStorage.setItem('hris_super_admin_active', 'true');
      if (currentUser) {
        localStorage.setItem('hris_original_super_admin', JSON.stringify(currentUser));
      }
      alert(currentLang === 'id' ? 'Mode Super Admin diaktifkan.' : 'Super Admin Mode enabled.');
    } else {
      setIsSuperAdminMode(false);
      localStorage.removeItem('hris_super_admin_active');

      let targetUser = null;
      const savedOriginal = localStorage.getItem('hris_original_super_admin');
      if (savedOriginal) {
        try { targetUser = JSON.parse(savedOriginal); } catch (e) {}
      }

      if (!targetUser) {
        try {
          const { data } = await supabase.from('employee_directory').select('*').limit(100);
          if (data && data.length > 0) {
            targetUser = data.find(row =>
              Object.values(row).some(val => typeof val === 'string' && val.trim().toLowerCase() === 'ranggiit@gmail.com')
            );
          }
        } catch (e) {}
      }

      localStorage.removeItem('hris_original_super_admin');

      if (targetUser) {
        localStorage.setItem('hris_session_data', JSON.stringify(targetUser));
        setCurrentUser(targetUser);
        const nameOrEmail = targetUser.Name || targetUser.name || targetUser.fullname || 'ranggiit@gmail.com';
        alert(currentLang === 'id'
          ? `Super Admin Mode dinonaktifkan. Kembali ke akun asli (${nameOrEmail}).`
          : `Super Admin Mode disabled. Reverted to original account (${nameOrEmail}).`);
        window.location.reload();
      } else {
        alert(currentLang === 'id'
          ? 'Mode Super Admin telah dinonaktifkan. Silakan login kembali.'
          : 'Super Admin Mode disabled. Please log in again.');
        window.location.reload();
      }
    }
  };

  const handleSwitchAccount = async () => {
    if (currentUser) {
      const existingOriginal = localStorage.getItem('hris_original_super_admin');
      if (!existingOriginal) {
        localStorage.setItem('hris_original_super_admin', JSON.stringify(currentUser));
      }
    }
    await supabase.auth.signOut();
    localStorage.removeItem('hris_session_data');
    localStorage.setItem('hris_super_admin_active', 'true');
    setIsSuperAdminMode(true);
    navigate('/login');
  };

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

  const displayName = getCleanProp(currentUser, ['name', 'nama', 'fullname', 'full_name'], 'HR Admin');
  const userEmail = getCleanProp(currentUser, ['email', 'Email', 'user_uid', 'Employee work email'], 'No email');
  const jobTitle = getCleanProp(currentUser, ['job title', 'job_title', 'position'], 'HR Manager');
  const photo = getCleanProp(currentUser, ['link', 'Link', 'photo', 'avatar'], 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png');
  const showSuperAdminToggle = isSuperAdminEligible || isSuperAdminMode;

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
      label: 'Organisation Structure',
      subLabel: 'Organisation.jsx',
      to: '/organisation',
      icon: Network
    },
    {
      label: 'Salary Structure',
      subLabel: 'salarystructure.jsx',
      to: '/salarystructure',
      icon: Wallet
    },
    {
      label: 'Service Charge',
      subLabel: 'Servicecharge.jsx',
      to: '/servicecharge',
      icon: Coins
    },
    {
      label: 'Payroll',
      subLabel: 'Payroll.jsx',
      to: '/payroll',
      icon: DollarSign
    },
    {
      label: 'Public Holiday',
      subLabel: 'PublicHoliday.jsx',
      to: '/public-holiday',
      icon: CalendarDays
    },
    {
      label: 'Report',
      subLabel: 'report.jsx',
      to: '/report',
      icon: FileText
    }
  ];

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch (err) {
      console.error('Gagal sign out Supabase:', err);
    } finally {
      localStorage.removeItem('hris_session_data');
      localStorage.removeItem('hris_super_admin_active');
      localStorage.removeItem('hris_original_super_admin');

      Object.keys(localStorage).forEach((key) => {
        if (key.startsWith('sb-') || key.includes('supabase')) {
          localStorage.removeItem(key);
        }
      });
      Object.keys(sessionStorage).forEach((key) => {
        if (key.startsWith('sb-') || key.includes('supabase')) {
          sessionStorage.removeItem(key);
        }
      });

      window.location.replace('/login');
    }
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
              <Link to="/" className="flex-shrink-0 group" title="HRIS Portal">
                <img
                  src="/geminilogo.jpg"
                  alt="HRIS Logo"
                  className="w-10 h-10 rounded-xl object-contain shadow-md group-hover:scale-105 transition-transform bg-white border-2 border-white"
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.src = "https://cdn-icons-png.flaticon.com/128/1946/1946488.png";
                  }}
                />
              </Link>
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


      </aside>

      {/* MAIN AREA (FULL WIDTH TANPA SIDEBAR KANAN) */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-gray-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 sticky top-0 z-30 shadow-2xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setIsMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-gray-900 leading-tight truncate">
                {(sidebarMenus.find(m => m.to.toLowerCase() === currentPath) || sidebarMenus[0]).label}
              </h2>
              <p className="text-xs text-gray-500 truncate hidden sm:block">
                {currentLang === 'id' ? 'Sistem Manajemen Sumber Daya Manusia' : 'Human Resources Management System'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="flex bg-slate-100 rounded-xl p-1 gap-1">
              <button
                type="button"
                onClick={() => { setCurrentLang('en'); localStorage.setItem('hris_lang', 'en'); }}
                className={`px-2.5 py-1 rounded-lg text-xs transition cursor-pointer ${
                  currentLang === 'en'
                    ? 'bg-white text-slate-900 font-bold shadow-xs'
                    : 'text-blue-700 font-semibold hover:bg-slate-200/60'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => { setCurrentLang('id'); localStorage.setItem('hris_lang', 'id'); }}
                className={`px-2.5 py-1 rounded-lg text-xs transition cursor-pointer ${
                  currentLang === 'id'
                    ? 'bg-white text-slate-900 font-bold shadow-xs'
                    : 'text-blue-700 font-semibold hover:bg-slate-200/60'
                }`}
              >
                ID
              </button>
            </div>

            <div className="relative pl-2.5 border-l border-gray-200" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center gap-2.5 py-1 px-2 rounded-xl hover:bg-gray-50 transition cursor-pointer focus:outline-none"
              >
                <div className="relative shrink-0">
                  <img
                    src={photo}
                    alt={displayName}
                    className="w-9 h-9 rounded-full object-cover border-2 border-gray-100 bg-gray-50"
                    onError={(e) => { e.target.src = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png'; }}
                  />
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 border-2 border-white rounded-full bg-green-500"></span>
                </div>
                <div className="hidden md:block text-left">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-bold text-gray-800 leading-tight truncate max-w-[140px]">{displayName}</p>
                    {isSuperAdminMode && (
                      <span className="px-1.5 py-0.2 rounded-full text-[8px] font-black bg-indigo-100 text-indigo-700 border border-indigo-200 uppercase tracking-wider shrink-0">
                        SUPER ADMIN
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-gray-500 uppercase tracking-wider truncate max-w-[140px]">{jobTitle}</p>
                </div>
                <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {dropdownOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-2xl border border-gray-100 py-2 text-gray-700 z-50 animate-fadeIn">
                  <div className="px-4 py-2 border-b border-gray-100">
                    <p className="text-xs text-gray-400 font-medium">{currentLang === 'id' ? 'Masuk sebagai' : 'Logged in as'}</p>
                    <p className="text-xs font-bold text-gray-800 truncate mt-0.5">{userEmail}</p>
                  </div>

                  {showSuperAdminToggle && (
                    <div
                      className="px-4 py-2.5 border-b border-gray-100 bg-indigo-50/40"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-indigo-700 flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5 text-indigo-600" />
                          Super Admin
                        </span>

                        <label className="relative inline-flex items-center cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={isSuperAdminMode}
                            onChange={(e) => handleToggleSuperAdmin(e.target.checked)}
                            className="sr-only"
                          />
                          <div className={`w-10 h-5 rounded-full transition-colors duration-200 ease-in-out ${isSuperAdminMode ? 'bg-indigo-600' : 'bg-gray-300'}`}></div>
                          <div className={`absolute left-0.5 top-0.5 bg-white w-4 h-4 rounded-full transition-transform duration-200 ease-in-out shadow-sm pointer-events-none ${isSuperAdminMode ? 'transform translate-x-5' : ''}`}></div>
                        </label>
                      </div>

                      {isSuperAdminMode && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setDropdownOpen(false);
                              handleSwitchAccount();
                            }}
                            className="mt-2.5 w-full text-center py-1.5 px-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                            {currentLang === 'id' ? 'Ganti Akun (Login)' : 'Switch Account (Login)'}
                          </button>

                          <div className="mt-2 flex flex-col gap-1.5 border-t border-indigo-100 pt-2">
                            <span className="text-[10px] font-bold text-indigo-500 uppercase px-1">
                              {currentLang === 'id' ? 'Ganti Akun Cepat' : 'Quick Switch'}
                            </span>
                            <select
                              value={selectedCompany}
                              onChange={handleCompanyChange}
                              className="w-full px-2 py-1.5 text-xs text-gray-700 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer shadow-xs"
                            >
                              <option value="">{currentLang === 'id' ? '-- Semua Perusahaan --' : '-- All Companies --'}</option>
                              {companies.map(c => {
                                const uid = getCleanProp(c, ['CompanyUID', 'companyuid', 'id', 'uid']);
                                const name = getCleanProp(c, ['Company Name', 'company_name', 'name'], 'Company');
                                return <option key={uid} value={uid}>{name}</option>;
                              })}
                            </select>

                            <div className="relative">
                              <button
                                type="button"
                                onClick={() => setEmpDropdownOpen(!empDropdownOpen)}
                                className="w-full text-left bg-white border border-gray-200 rounded-lg text-xs text-gray-700 px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-500 shadow-xs hover:bg-gray-50 transition flex items-center justify-between"
                              >
                                {(() => {
                                  if (!selectedSwitchEmp) {
                                    return <span className="text-gray-500">{currentLang === 'id' ? '-- Pilih Karyawan --' : '-- Select Employee --'}</span>;
                                  }
                                  const emp = filteredEmployees.find(e => getCleanProp(e, ['email', 'email address', 'user_uid'], '') === selectedSwitchEmp);
                                  if (!emp) return <span>{selectedSwitchEmp}</span>;

                                  const name = getCleanProp(emp, ['Name', 'name', 'nama', 'fullname', 'full_name'], 'Unknown');
                                  const empPhoto = getCleanProp(emp, ['link', 'Link', 'photo', 'avatar'], 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png');
                                  const status = getCleanProp(emp, ['Status', 'status', 'STATUS', 'Account Status', 'account_status'], '');
                                  const isInactive = status.toLowerCase() !== 'active';

                                  return (
                                    <div className="flex items-center gap-1.5 overflow-hidden">
                                      <img
                                        src={empPhoto}
                                        alt=""
                                        className={`w-5 h-5 rounded-full object-cover shrink-0 bg-gray-100 border ${isInactive ? 'border-red-300' : 'border-gray-200'}`}
                                        onError={(e) => { e.target.src = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png'; }}
                                      />
                                      <span className={`truncate font-semibold ${isInactive ? 'text-red-600' : 'text-gray-800'}`}>{name}</span>
                                    </div>
                                  );
                                })()}
                                <ChevronDown className="w-3.5 h-3.5 text-gray-400 ml-auto shrink-0" />
                              </button>

                              {empDropdownOpen && (
                                <div className="absolute right-0 mt-1 max-h-60 overflow-y-auto bg-white border border-gray-200 rounded-xl shadow-xl z-[60] py-1 divide-y divide-gray-50 w-64">
                                  <div className="p-2 sticky top-0 bg-white border-b border-gray-100 z-10" onClick={(e) => e.stopPropagation()}>
                                    <input
                                      type="text"
                                      value={empSearchQuery}
                                      onChange={(e) => setEmpSearchQuery(e.target.value)}
                                      placeholder={currentLang === 'id' ? 'Cari karyawan...' : 'Search employee...'}
                                      className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-gray-50"
                                    />
                                  </div>
                                  <div className="py-1">
                                    {(() => {
                                      const searched = filteredEmployees.filter(emp => {
                                        const email = getCleanProp(emp, ['email', 'email address', 'user_uid'], '');
                                        const name = getCleanProp(emp, ['Name', 'name', 'nama', 'fullname', 'full_name'], 'Unknown');
                                        if (!email) return false;
                                        if (!empSearchQuery) return true;
                                        const q = empSearchQuery.toLowerCase();
                                        return name.toLowerCase().includes(q) || email.toLowerCase().includes(q);
                                      });

                                      if (searched.length === 0) {
                                        return <div className="px-3 py-2 text-xs text-gray-400 text-center">{currentLang === 'id' ? 'Tidak ditemukan' : 'Not found'}</div>;
                                      }

                                      return searched.map((emp) => {
                                        const email = getCleanProp(emp, ['email', 'email address', 'user_uid'], '');
                                        const name = getCleanProp(emp, ['Name', 'name', 'nama', 'fullname', 'full_name'], 'Unknown');
                                        const empPhoto = getCleanProp(emp, ['link', 'Link', 'photo', 'avatar'], 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png');
                                        const empJob = getCleanProp(emp, ['job title', 'Job Title', 'job_title', 'position'], '');
                                        const status = getCleanProp(emp, ['Status', 'status', 'STATUS', 'Account Status', 'account_status'], '');
                                        const isInactive = status.toLowerCase() !== 'active';

                                        return (
                                          <button
                                            key={email}
                                            type="button"
                                            onClick={() => {
                                              setSelectedSwitchEmp(email);
                                              setEmpDropdownOpen(false);

                                              const existingOriginal = localStorage.getItem('hris_original_super_admin');
                                              if (!existingOriginal && currentUser) {
                                                localStorage.setItem('hris_original_super_admin', JSON.stringify(currentUser));
                                              }
                                              localStorage.setItem('hris_session_data', JSON.stringify(emp));
                                              window.location.reload();
                                            }}
                                            className={`w-full px-3 py-2 flex items-center space-x-2.5 text-left transition group border-b border-gray-50 last:border-b-0 ${
                                              isInactive ? 'bg-red-50/70 hover:bg-red-100/80' : 'hover:bg-indigo-50'
                                            }`}
                                          >
                                            <img
                                              src={empPhoto}
                                              alt={name}
                                              className={`w-7 h-7 rounded-full object-cover border shrink-0 bg-gray-100 ${
                                                isInactive ? 'border-red-300' : 'border-gray-200'
                                              }`}
                                              onError={(e) => { e.target.src = 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png'; }}
                                            />
                                            <div className="flex-1 min-w-0">
                                              <p className={`text-xs font-semibold truncate ${
                                                isInactive ? 'text-red-600 group-hover:text-red-700' : 'text-gray-800 group-hover:text-indigo-600'
                                              }`}>
                                                {name}
                                              </p>
                                              <p className={`text-[10px] truncate ${isInactive ? 'text-red-400' : 'text-gray-400'}`}>
                                                {empJob ? empJob + ' • ' : ''}{email}
                                              </p>
                                            </div>
                                          </button>
                                        );
                                      });
                                    })()}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  <Link
                    to="/"
                    onClick={() => setDropdownOpen(false)}
                    className="w-full text-left px-4 py-2.5 text-sm hover:bg-blue-50 hover:text-blue-600 flex items-center space-x-2.5 transition border-b border-gray-50"
                  >
                    <Clock className="w-4 h-4 text-gray-500" />
                    <span className="font-medium text-gray-700">Attendance System</span>
                  </Link>

                  <Link
                    to="/account"
                    onClick={() => setDropdownOpen(false)}
                    className="w-full text-left px-4 py-2.5 text-sm hover:bg-blue-50 hover:text-blue-600 flex items-center space-x-2.5 transition"
                  >
                    <User className="w-4 h-4 text-gray-500" />
                    <span className="font-medium text-gray-700">{currentLang === 'id' ? 'Profil Saya' : 'My Profile'}</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      handleLogout();
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 flex items-center space-x-2.5 transition border-t border-gray-100 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 text-red-500" />
                    <span className="font-semibold">{currentLang === 'id' ? 'Keluar' : 'Log Out'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 space-y-5">
          {/* FULL-WIDTH WELCOME BANNER */}
          <div className="bg-gradient-to-r from-[#5B5CE6] via-[#6869F0] to-[#7D7FF6] rounded-3xl p-5 sm:p-6 text-white shadow-md relative overflow-hidden flex items-center justify-between">
            <div className="relative z-10 max-w-2xl">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-lg sm:text-xl font-bold">
                  {currentLang === 'id' ? 'Selamat Datang,' : 'Welcome,'}{' '}
                  <span className="font-extrabold">{displayName}!</span>
                </h1>
                {isSuperAdminMode && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-white/95 text-[#4D50D8] border border-white shadow-xs uppercase tracking-wider">
                    SUPER ADMIN
                  </span>
                )}
              </div>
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

          {/* KONTEN HALAMAN FULL WIDTH */}
          <div className="w-full min-w-0">
            <Outlet context={{ currentUser, currentLang, isSuperAdminMode, globalSearch: searchQuery }} />
          </div>
        </div>
      </div>
    </div>
  );
}
