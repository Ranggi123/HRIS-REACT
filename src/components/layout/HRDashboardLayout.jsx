import React, { useState, useEffect } from 'react';
import { Outlet, Link, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  DollarSign,
  Network,
  CalendarDays,
  User,
  LogOut,
  Search,
  Bell,
  Menu,
  X
} from 'lucide-react';
import { supabase } from '../../lib/supabase';

export default function HRDashboardLayout() {
  const parentContext = useOutletContext() || {};
  const [currentUser, setCurrentUser] = useState(parentContext.currentUser || null);
  const [currentLang, setCurrentLang] = useState(parentContext.currentLang || localStorage.getItem('hris_lang') || 'id');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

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

            <Link
              to="/account"
              className="flex items-center gap-2.5 pl-2.5 border-l border-gray-200 hover:opacity-85 transition"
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
                <p className="text-xs font-bold text-gray-800 leading-tight truncate max-w-[140px]">{displayName}</p>
                <p className="text-[10px] text-gray-500 uppercase tracking-wider truncate max-w-[140px]">{jobTitle}</p>
              </div>
            </Link>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 space-y-5">
          {/* FULL-WIDTH WELCOME BANNER */}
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

          {/* KONTEN HALAMAN FULL WIDTH */}
          <div className="w-full min-w-0">
            <Outlet context={{ currentUser, currentLang, globalSearch: searchQuery }} />
          </div>
        </div>
      </div>
    </div>
  );
}
