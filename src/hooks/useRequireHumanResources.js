import { useState, useEffect, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';

function readSessionUserFallback() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('hris_session_data');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed.user || parsed.currentUser || parsed;
    }
  } catch (_) {
    // Abaikan error parse localStorage
  }
  return null;
}

export function extractUserDepartment(context = {}, fallbackUser = null) {
  const user = context?.currentUser || context?.user || fallbackUser || {};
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

export function isHumanResourcesDepartment(deptValue) {
  if (!deptValue) return false;
  const normalized = String(deptValue)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return false;
  if (
    normalized === 'hr' ||
    normalized === 'hrd' ||
    normalized === 'human resources' ||
    normalized === 'human resource'
  ) {
    return true;
  }
  if (normalized.includes('human resources') || normalized.includes('human resource')) {
    return true;
  }
  return false;
}

export function useRequireHumanResources() {
  const context = useOutletContext() || {};
  const [sessionUser, setSessionUser] = useState(() => context.currentUser || readSessionUserFallback());

  useEffect(() => {
    if (context.currentUser) {
      setSessionUser(context.currentUser);
      return;
    }
    const fallback = readSessionUserFallback();
    if (fallback) {
      setSessionUser(fallback);
    }
  }, [context.currentUser]);

  const activeUser = context.currentUser || sessionUser;
  const isUserLoaded = Boolean(activeUser);
  const currentLang = context.currentLang || (typeof window !== 'undefined' && localStorage.getItem('hris_lang')) || 'id';
  const department = useMemo(() => extractUserDepartment(context, activeUser), [context, activeUser]);
  const isAuthorized = useMemo(() => isHumanResourcesDepartment(department), [department]);

  return {
    isAuthorized,
    isUserLoaded,
    department,
    currentLang,
    context,
  };
}
