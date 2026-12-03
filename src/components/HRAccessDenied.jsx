import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Lock } from 'lucide-react';

/**
 * Komponen blokir akses jika departemen user bukan Human Resources.
 */
export default function HRAccessDenied({ department = '', currentLang = 'id' }) {
  const navigate = useNavigate();
  const isId = currentLang === 'id';

  const displayDept = department && department.trim() !== '' ? department : (isId ? 'Tidak Terdeteksi' : 'Unspecified');

  return (
    <div className="min-h-[65vh] flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white rounded-3xl border border-rose-100 shadow-lg p-6 sm:p-8 text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200/80 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold uppercase tracking-wider">
            <Lock className="w-3.5 h-3.5" />
            <span>{isId ? 'Akses Dibatasi' : 'Access Restricted'}</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900">
            {isId ? 'Halaman Khusus Human Resources' : 'Human Resources Only'}
          </h2>

          <p className="text-xs sm:text-sm text-gray-500 leading-relaxed">
            {isId
              ? 'Halaman ini tidak dapat diakses oleh departemen selain Human Resources. Hubungi administrator atau tim HR jika Anda memerlukan akses.'
              : 'This page cannot be accessed by departments other than Human Resources. Please contact your administrator or HR team if you need access.'}
          </p>
        </div>

        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 text-xs flex items-center justify-between gap-2">
          <span className="text-gray-500 font-semibold">
            {isId ? 'Departemen Akun Anda:' : 'Your Account Department:'}
          </span>
          <span className="font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg">
            {displayDept}
          </span>
        </div>

        <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="px-4 py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isId ? 'Kembali' : 'Go Back'}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold shadow-xs transition cursor-pointer"
          >
            {isId ? 'Ke Beranda' : 'Back to Home'}
          </button>
        </div>
      </div>
    </div>
  );
}
