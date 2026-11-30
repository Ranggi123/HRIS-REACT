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
  Menu,
  X,
  RefreshCw
} from 'lucide-react';
import { supabase } from '../../lib/supabase';

export default function HRDashboardLayout() {
  const parentContext = useOutletContext() || {};
  const [currentUser, setCurrentUser] = useState(parentContext.currentUser || null);
  const [currentLang, setCurrentLang] = useState(parentContext.currentLang || localStorage.getItem('hris_lang') || 'en');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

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
  const deptName = getCleanProp(currentUser, ['department', 'dept'], 'Human Resources');
  const photo = getCleanProp(currentUser, ['link', 'Link', 'photo', 'avatar'], 'https://cdn-icons-png.flaticon.com/128/1077/1077063.png');

  const sidebarMenus = [
    {
      label: currentLang === 'id' ? 'Dasbor HR' : 'Dashboard',
      subtitle: currentLang === 'id' ? 'Ringkasan analitik & jadwal SDM' : 'Overview of HR analytics & schedules',
      to: '/humanresources',
      icon: LayoutDashboard
    },
    {
      label: currentLang === 'id' ? 'Direktori Karyawan' : 'Employee Directory',
      subtitle: currentLang === 'id' ? 'Lihat daftar karyawan' : 'View list of employees',
      to: '/hr-employee',
      icon: Users
    },
    {
      label: currentLang === 'id' ? 'Penggajian' : 'Payroll',
      subtitle: currentLang === 'id' ? 'Kelola gaji & slip karyawan' : 'Manage employee salaries & payslips',
      to: '/payroll',
      icon: DollarSign
    },
    {
      label: currentLang === 'id' ? 'Struktur Organisasi' : 'Organisation Structure',
      subtitle: currentLang === 'id' ? 'Bagan hierarki & departemen perusahaan' : 'Company hierarchy & department chart',
      to: '/organisation',
      icon: Network
    },
    {
      label: currentLang === 'id' ? 'Hari Libur Nasional' : 'Public Holiday',
      subtitle: currentLang === 'id' ? 'Kalender libur & cuti bersama' : 'National holidays & company calendar',
      to: '/public-holiday',
      icon: CalendarDays
    }
  ];

  // Deteksi judul halaman aktif untuk Header Top Bar
  const activeMenu = sidebarMenus.find(m => m.to.toLowerCase() === currentPath) || sidebarMenus[0];

  const handleLogout = async () => {
    await supabase.auth.signOut();
    localStorage.removeItem('hris_session_data');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gray-50 flex font-sans text-gray-800">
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

      {/* MAIN AREA (Gaya Header bersih & seragam seperti EmployeeDirectory.jsx) */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Bar */}
        <header className="bg-white border-b border-gray-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 sticky top-0 z-30 shadow-2xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setIsMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-gray-900 leading-tight truncate">
                {activeMenu.label}
              </h1>
              <p className="text-xs text-gray-500 truncate hidden sm:block">
                {activeMenu.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {/* Tombol Refresh ala EmployeeDirectory.jsx */}
            <button
              type="button"
              onClick={() => setRefreshTrigger(prev => prev + 1)}
              className="px-3 py-1.5 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 shadow-2xs cursor-pointer active:scale-95"
              title={currentLang === 'id' ? 'Muat Ulang Halaman' : 'Refresh Data'}
            >
              <RefreshCw className="w-3.5 h-3.5 text-gray-500" />
              <span className="hidden md:inline">{currentLang === 'id' ? 'Muat Ulang' : 'Refresh'}</span>
            </button>

            {/* Toggle Bahasa ala Tab EmployeeDirectory.jsx */}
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

            {/* Info User Profile */}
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
                <p className="text-xs font-bold text-gray-800 leading-tight truncate max-w-[140px]">
                  {displayName}
                </p>
                <p className="text-[10px] text-gray-500 uppercase tracking-wider truncate max-w-[140px]">
                  {jobTitle} • {deptName}
                </p>
              </div>
            </Link>
          </div>
        </header>

        {/* Konten Halaman Aktif (Full Width, langsung merender card putih seperti EmployeeDirectory.jsx) */}
        <main className="flex-1 p-3.5 sm:p-6 w-full min-w-0">
          <Outlet key={refreshTrigger} context={{ currentUser, currentLang }} />
        </main>
      </div>
    </div>
  );
}