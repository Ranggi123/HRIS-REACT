import { useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';

/**
 * Mengambil departemen user dari berbagai kemungkinan properti pada objek currentUser / context.
 */
export function extractUserDepartment(context = {}) {
  const user = context?.currentUser || context?.user || {};
  const candidates = [
    user?.department,
    user?.Department,
    user?.DEPARTMENT,
    user?.dept,
    user?.Dept,
    user?.department_name,
    user?.departmentName,
    user?.divisi,
    user?.division,
    context?.department,
    context?.userDepartment,
  ];

  for (const val of candidates) {
    if (val !== null && val !== undefined && String(val).trim() !== '') {
      return String(val).trim();
    }
  }
  return '';
}

/**
 * Memeriksa apakah departemen adalah Human Resources (mendukung variasi penulisan umum).
 */
export function isHumanResourcesDepartment(deptValue) {
  if (!deptValue) return false;
  const normalized = String(deptValue)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return false;
  if (normalized === 'hr' || normalized === 'hrd' || normalized === 'human resources' || normalized === 'human resource') {
    return true;
  }
  if (normalized.includes('human resources') || normalized.includes('human resource')) {
    return true;
  }
  return false;
}

/**
 * Hook guard untuk membatasi akses halaman hanya untuk departemen Human Resources.
 */
export function useRequireHumanResources() {
  const context = useOutletContext() || {};
  const currentLang = context.currentLang || 'id';
  const department = useMemo(() => extractUserDepartment(context), [context]);
  const isAuthorized = useMemo(() => isHumanResourcesDepartment(department), [department]);

  return {
    isAuthorized,
    department,
    currentLang,
    context,
  };
}
