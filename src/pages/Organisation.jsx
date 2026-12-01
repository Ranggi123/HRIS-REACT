import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../lib/supabase';

const TABLE_ORG = ['organisation_structure', 'organisation structure', 'Organisation Structure', 'organization_structure'];
const TABLE_SALARY = ['salary_structure', 'salary structure', 'Salary Structure', 'salary_structures'];

// Daftar standar Job Level sesuai urutan hirarki (Executive -> Manager -> Assistant Manager -> Supervisor -> Staff Rank & File paling bawah)
const STANDARD_JOB_LEVELS = [
  'Executive',
  'Manager',
  'Assistant Manager',
  'Supervisor',
  'Staff Rank & File'
];

// Level jabatan yang berhak tampil di dropdown Line Manager
const LINE_MANAGER_ELIGIBLE_LEVELS = new Set([
  'executive',
  'manager',
  'assistant manager'
]);

// Daftar kata salah ketik (typo) yang harus dihapus / dinormalisasi
const TYPO_SUPERVISOR_SET = new Set(['suoervisor', 'suovisor', 'supervisior', 'suprevisor']);

// Helper menormalisasi Job Level & membersihkan typo seperti "Suoervisor"
const normalizeJobLevel = (rawLevel) => {
  if (!rawLevel) return '-';
  const trimmed = String(rawLevel).trim();
  if (!trimmed || trimmed === '-') return '-';

  const lower = trimmed.toLowerCase();
  if (TYPO_SUPERVISOR_SET.has(lower)) {
    return 'Supervisor';
  }

  const matchedStandard = STANDARD_JOB_LEVELS.find(lvl => lvl.toLowerCase() === lower);
  return matchedStandard || trimmed;
};

// Bobot urutan Job Level agar Assistant Manager di bawah Manager dan Staff Rank & File selalu paling bawah
const getJobLevelRank = (level) => {
  const lower = String(level || '').trim().toLowerCase();
  if (lower === 'executive') return 1;
  if (lower === 'manager') return 2;
  if (lower === 'assistant manager') return 3;
  if (lower === 'supervisor') return 4;
  if (lower === 'staff rank & file' || lower.includes('rank & file') || lower.includes('rank and file')) return 999;
  return 50;
};

const sortJobLevelsHierarchy = (levels) => {
  return [...levels].sort((a, b) => {
    const rankDiff = getJobLevelRank(a) - getJobLevelRank(b);
    if (rankDiff !== 0) return rankDiff;
    return a.localeCompare(b);
  });
};

// Helper untuk mengambil properti object secara case-insensitive & mengabaikan spasi/underscore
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

// Helper untuk mencocokkan nama kolom asli di tabel database saat insert
const resolveDbColumnName = (sampleRow, defaultName, candidateNames) => {
  if (!sampleRow) return defaultName;
  const keys = Object.keys(sampleRow);
  for (const cand of [defaultName, ...candidateNames]) {
    const normalizedCand = cand.toLowerCase().replace(/[\s_-]/g, '');
    const found = keys.find(k => k.toLowerCase().replace(/[\s_-]/g, '') === normalizedCand);
    if (found) return found;
  }
  return defaultName;
};

// Generator Unique ID otomatis untuk structureID (mendukung UUID atau 8-char UNIQUEID unik)
const generateUniqueStructureId = (existingList = []) => {
  const existingIds = new Set(existingList.map(s => String(s.structureID || '').trim().toLowerCase()));
  const sampleId = existingList.find(s => s.structureID && s.structureID !== '-')?.structureID || '';
  const isUuidFormat = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sampleId);
  const isUpperHex = sampleId && sampleId === sampleId.toUpperCase() && /[A-Z]/.test(sampleId) && !isUuidFormat;

  let candidate = '';
  do {
    if (isUuidFormat && typeof crypto !== 'undefined' && crypto.randomUUID) {
      candidate = crypto.randomUUID();
    } else {
      const bytes = new Uint8Array(4);
      if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        crypto.getRandomValues(bytes);
        candidate = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
      } else {
        candidate = Math.random().toString(16).substring(2, 10).padEnd(8, '0');
      }
      if (isUpperHex) candidate = candidate.toUpperCase();
    }
  } while (existingIds.has(candidate.toLowerCase()));

  return candidate;
};

// Warna aksen badge berdasarkan job_level
const getLevelBadgeStyle = (level) => {
  const l = (level || '').toLowerCase();
  if (l === 'executive' || l.includes('c-level') || l.includes('director') || l.includes('ceo') || l.includes('vp')) {
    return 'bg-purple-100 text-purple-800 border-purple-200';
  }
  if (l === 'manager' || (!l.includes('assistant') && (l.includes('head') || l.includes('manager') || l.includes('gm')))) {
    return 'bg-blue-100 text-blue-800 border-blue-200';
  }
  if (l === 'assistant manager' || l.includes('assistant manager')) {
    return 'bg-sky-100 text-sky-800 border-sky-200';
  }
  if (l === 'supervisor' || l.includes('supervisor') || l.includes('coordinator') || l.includes('senior')) {
    return 'bg-teal-100 text-teal-800 border-teal-200';
  }
  return 'bg-slate-100 text-slate-700 border-slate-200';
};

// Menghitung total seluruh bawahan (langsung + tidak langsung) pada suatu node
const countAllSubordinates = (node) => {
  if (!node.children || node.children.length === 0) return 0;
  return node.children.reduce((acc, child) => acc + 1 + countAllSubordinates(child), 0);
};

// Komponen Node Rekursif untuk Bagan Struktur Organisasi (Bisa Buka-Tutup / Expand-Collapse)
const OrgTreeNode = ({
  node,
  depth = 0,
  expandedIds,
  onToggleNode,
  onSelectNode,
  selectedId,
  resolvePositionLabel,
  t
}) => {
  const hasChildren = node.children && node.children.length > 0;
  const isExpanded = expandedIds.has(node.structureID);
  const isSelected = selectedId === node.structureID;
  const totalSubordinates = useMemo(() => countAllSubordinates(node), [node]);
  const managerDisplay = resolvePositionLabel(node.line_manager);

  return (
    <div className="flex flex-col items-center">
      {/* Kartu Posisi / Jabatan */}
      <div
        onClick={() => onSelectNode(node)}
        className={`relative w-64 sm:w-72 bg-white rounded-2xl p-4 border-2 transition-all duration-200 cursor-pointer shadow-xs hover:shadow-md text-left group ${
          isSelected
            ? 'border-blue-600 ring-4 ring-blue-50'
            : 'border-gray-200 hover:border-blue-300'
        }`}
      >
        {/* Top Accent Bar berdasarkan baris/depth */}
        <div
          className={`absolute top-0 left-0 right-0 h-1.5 rounded-t-xl ${
            depth === 0
              ? 'bg-indigo-600'
              : depth === 1
              ? 'bg-blue-500'
              : hasChildren
              ? 'bg-teal-500'
              : 'bg-slate-300'
          }`}
        />

        {/* Header: Structure ID & Job Level */}
        <div className="flex items-center justify-between gap-2 mb-2 mt-0.5">
          <span className="text-[10px] font-mono font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded border border-gray-200">
            {node.structureID || '-'}
          </span>
          {node.job_level && node.job_level !== '-' && (
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getLevelBadgeStyle(node.job_level)}`}>
              {node.job_level}
            </span>
          )}
        </div>

        {/* Job Title & Department */}
        <h4 className="text-sm font-bold text-gray-900 leading-snug mb-1 group-hover:text-blue-700 transition-colors">
          {node.job_title}
        </h4>
        <p className="text-xs font-medium text-blue-600 uppercase tracking-wider mb-3">
          {node.department}
        </p>

        {/* Metadata Badges: Grade & Contract */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-gray-100 text-[11px] text-gray-600">
          {node.job_grade && node.job_grade !== '-' && (
            <span className="bg-amber-50 text-amber-800 border border-amber-200/70 px-2 py-0.5 rounded-md font-medium">
              {t.grade}: {node.job_grade}
            </span>
          )}
          {node.contract_type && node.contract_type !== '-' && (
            <span className="bg-emerald-50 text-emerald-800 border border-emerald-200/70 px-2 py-0.5 rounded-md font-medium">
              {node.contract_type}
            </span>
          )}
        </div>

        {/* Line Manager Info */}
        {managerDisplay && managerDisplay !== '-' && (
          <div className="mt-2.5 pt-2 border-t border-dashed border-gray-100 flex items-center gap-1.5 text-[11px] text-gray-500">
            <svg className="w-3.5 h-3.5 text-gray-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 10l7-7m0 0l7 7m-7-7v18" />
            </svg>
            <span className="truncate">
              {t.reportsTo}: <strong className="text-gray-700">{managerDisplay}</strong>
            </span>
          </div>
        )}

        {/* Tombol Buka / Tutup Bawahan */}
        {hasChildren && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleNode(node.structureID);
            }}
            className={`mt-3 w-full py-1.5 px-2.5 rounded-xl border text-[11px] font-semibold flex items-center justify-between transition cursor-pointer ${
              isExpanded
                ? 'bg-blue-50/80 hover:bg-blue-100/80 text-blue-700 border-blue-200'
                : 'bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border-slate-200'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <span
                className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                  isExpanded ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {isExpanded ? '−' : '+'}
              </span>
              <span>
                {isExpanded ? t.hideSub : t.showSub}
              </span>
            </span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/90 border border-current/15">
              {node.children.length}
              {totalSubordinates > node.children.length ? ` / ${totalSubordinates}` : ''}
            </span>
          </button>
        )}
      </div>

      {/* Indikator Titik Sambung saat Tertutup (Collapsed) */}
      {hasChildren && !isExpanded && (
        <button
          type="button"
          onClick={() => onToggleNode(node.structureID)}
          title={t.showSub}
          className="group flex flex-col items-center cursor-pointer focus:outline-none"
        >
          <div className="w-0.5 h-3 bg-slate-300 group-hover:bg-blue-400 transition-colors" />
          <div className="px-2 py-0.5 rounded-full bg-slate-200/80 group-hover:bg-blue-600 text-slate-600 group-hover:text-white text-[10px] font-bold border border-slate-300 group-hover:border-blue-600 shadow-2xs transition-all">
            +{node.children.length}
          </div>
        </button>
      )}

      {/* Garis Penghubung Presisi & Anak-anak (Subordinates) saat Terbuka (Expanded) */}
      {hasChildren && isExpanded && (
        <div className="flex flex-col items-center">
          <div className="w-0.5 h-6 bg-slate-300" />

          <div className="flex items-start justify-center">
            {node.children.map((child, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === node.children.length - 1;
              const isOnly = node.children.length === 1;

              return (
                <div
                  key={child.structureID || idx}
                  className="relative flex flex-col items-center px-3 pt-6"
                >
                  {!isOnly && !isFirst && (
                    <div className="absolute top-0 left-0 w-1/2 h-0.5 bg-slate-300" />
                  )}
                  {!isOnly && !isLast && (
                    <div className="absolute top-0 right-0 w-1/2 h-0.5 bg-slate-300" />
                  )}

                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-0.5 h-6 bg-slate-300" />

                  <OrgTreeNode
                    node={child}
                    depth={depth + 1}
                    expandedIds={expandedIds}
                    onToggleNode={onToggleNode}
                    onSelectNode={onSelectNode}
                    selectedId={selectedId}
                    resolvePositionLabel={resolvePositionLabel}
                    t={t}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default function OrganisationStructure() {
  // Proteksi klik kanan & inspect element sesuai komponen asli
  useEffect(() => {
    const handleContextMenu = (e) => e.preventDefault();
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
  const currentLang = context.currentLang || 'id';

  const t = currentLang === 'id' ? {
    loadingRec: 'Memuat struktur organisasi...',
    title: 'Struktur Organisasi',
    subtitle: 'Hirarki jabatan, lini pelaporan, tanggung jawab, dan kualifikasi posisi',
    btnAdd: 'Tambah Posisi',
    btnExport: 'Export',
    exportCsv: 'Export ke CSV (.csv)',
    exportExcel: 'Export ke Excel (.xls)',
    btnRefresh: 'Muat Ulang',
    btnLoading: 'Memuat...',
    allDepts: 'Semua Departemen',
    allLevels: 'Semua Level Jabatan',
    searchPh: 'Cari jabatan, ID struktur, atau line manager...',
    viewChart: 'Bagan Hirarki',
    viewDept: 'Per Departemen',
    noMatch: 'Tidak ada data struktur organisasi yang cocok.',
    grade: 'Grade',
    reportsTo: 'Melapor ke',
    showSub: 'Buka Bawahan',
    hideSub: 'Tutup Bawahan',
    top2Lines: '2 Line Teratas',
    expandAll: 'Buka Semua',
    collapseAll: 'Tutup Semua',
    detailTitle: 'Detail Posisi & Kualifikasi',
    addModalTitle: 'Tambah Posisi Struktur Organisasi',
    addModalDesc: 'Masukkan informasi posisi baru ke dalam database struktur organisasi',
    structureId: 'Structure ID (Unique ID)',
    company: 'Perusahaan',
    jobTitle: 'Nama Jabatan (Job Title)',
    department: 'Departemen',
    jobLevel: 'Job Level',
    selectJobLevel: '— Pilih Job Level —',
    jobGrade: 'Job Grade',
    selectJobGrade: '— Pilih Job Grade —',
    noJobGradeOption: '— Belum ada data Job Grade di Salary Structure —',
    contractType: 'Tipe Kontrak',
    directReportingLine: 'Direct Reporting Line',
    lineManager: 'Line Manager (Executive, Manager & Asst. Manager)',
    keyResponsibilities: 'Tanggung Jawab Utama (Key Responsibilities)',
    qualifications: 'Kualifikasi & Pengalaman (Qualifications & Experience)',
    topLevelOption: '— Posisi Puncak (Tanpa Atasan Langsung) —',
    topLineManagerOption: '— Tanpa Line Manager / Posisi Puncak —',
    saveBtn: 'Simpan Posisi',
    savingBtn: 'Menyimpan...',
    cancelBtn: 'Batal',
    close: 'Tutup',
    addChildHere: 'Tambah Bawahan di Posisi Ini',
    totalPositions: 'Total Posisi',
    totalDepts: 'Departemen',
    zoomIn: 'Perbesar',
    zoomOut: 'Perkecil',
    resetZoom: 'Reset Zoom',
    saveSuccess: 'Posisi berhasil ditambahkan ke struktur organisasi.',
    saveError: 'Gagal menyimpan data: ',
    reqWarning: 'Job Title dan Job Level wajib diisi.'
  } : {
    loadingRec: 'Loading organisation structure...',
    title: 'Organisation Structure',
    subtitle: 'Position hierarchy, reporting lines, responsibilities, and qualifications',
    btnAdd: 'Add Position',
    btnExport: 'Export',
    exportCsv: 'Export to CSV (.csv)',
    exportExcel: 'Export to Excel (.xls)',
    btnRefresh: 'Refresh',
    btnLoading: 'Loading...',
    allDepts: 'All Departments',
    allLevels: 'All Job Levels',
    searchPh: 'Search job title, structure ID, or line manager...',
    viewChart: 'Hierarchy Chart',
    viewDept: 'By Department',
    noMatch: 'No organisation structure records matched.',
    grade: 'Grade',
    reportsTo: 'Reports to',
    showSub: 'Expand Subordinates',
    hideSub: 'Collapse Subordinates',
    top2Lines: 'Top 2 Lines',
    expandAll: 'Expand All',
    collapseAll: 'Collapse All',
    detailTitle: 'Position Details & Qualifications',
    addModalTitle: 'Add Organisation Structure Position',
    addModalDesc: 'Insert a new position record into the organisation structure database',
    structureId: 'Structure ID (Unique ID)',
    company: 'Company',
    jobTitle: 'Job Title',
    department: 'Department',
    jobLevel: 'Job Level',
    selectJobLevel: '— Select Job Level —',
    jobGrade: 'Job Grade',
    selectJobGrade: '— Select Job Grade —',
    noJobGradeOption: '— No Job Grade found in Salary Structure —',
    contractType: 'Contract Type',
    directReportingLine: 'Direct Reporting Line',
    lineManager: 'Line Manager (Executive, Manager & Asst. Manager)',
    keyResponsibilities: 'Key Responsibilities',
    qualifications: 'Qualifications & Experience',
    topLevelOption: '— Top-Level Position (No Direct Superior) —',
    topLineManagerOption: '— No Line Manager / Top-Level —',
    saveBtn: 'Save Position',
    savingBtn: 'Saving...',
    cancelBtn: 'Cancel',
    close: 'Close',
    addChildHere: 'Add Subordinate Under This Position',
    totalPositions: 'Total Positions',
    totalDepts: 'Departments',
    zoomIn: 'Zoom In',
    zoomOut: 'Zoom Out',
    resetZoom: 'Reset Zoom',
    saveSuccess: 'New position added successfully.',
    saveError: 'Failed to save position: ',
    reqWarning: 'Job Title and Job Level are required.'
  };

  // Company dikunci sesuai user yang sedang login
  const userLoginCompany = useMemo(
    () => getPropCaseInsensitive(currentUser, ['company', 'Company Name', 'company_name', 'companyuid', 'company_uid'], ''),
    [currentUser]
  );

  const [structures, setStructures] = useState([]);
  const [salaryGrades, setSalaryGrades] = useState([]);
  const [activeTable, setActiveTable] = useState('organisation_structure');
  const [sampleDbRow, setSampleDbRow] = useState(null);

  const [isLoading, setIsLoading] = useState(false);
  const [deptFilter, setDeptFilter] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('chart'); // 'chart' | 'department'
  const [selectedNode, setSelectedNode] = useState(null);
  const [zoomLevel, setZoomLevel] = useState(1);

  // State Export Dropdown
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportMenuRef = useRef(null);

  // State Modal Add Position
  const [showAddModal, setShowAddModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [formData, setFormData] = useState({
    structureID: '',
    company: '',
    job_title: '',
    department: '',
    job_level: '',
    job_grade: '',
    contract_type: 'Permanent',
    direct_reporting_line: '',
    line_manager: '',
    key_responsibilities: '',
    qualifications_experience: ''
  });

  // State ID node yang sedang dibuka (expanded)
  const [expandedIds, setExpandedIds] = useState(() => new Set());

  // Tutup dropdown export ketika klik di luar
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch data struktur organisasi dari tabel organisation_structure
  const fetchStructures = useCallback(async () => {
    setIsLoading(true);
    const userCompanyLower = userLoginCompany.trim().toLowerCase();

    try {
      let rawData = [];
      let detectedTable = 'organisation_structure';

      for (const tbl of TABLE_ORG) {
        const { data: resData, error } = await supabase.from(tbl).select('*').limit(3000);
        if (!error && resData) {
          detectedTable = tbl;
          if (resData.length > 0) {
            rawData = resData;
            break;
          }
        }
      }

      setActiveTable(detectedTable);

      if (rawData.length > 0) {
        setSampleDbRow(rawData[0]);

        let formatted = rawData.map((row) => {
          const structureID = getPropCaseInsensitive(row, ['structureID', 'structure_id', 'id'], generateUniqueStructureId());
          const company = getPropCaseInsensitive(row, ['company', 'Company', 'company_name'], '-');
          const job_title = getPropCaseInsensitive(row, ['job_title', 'job title', 'Job Title', 'position'], '-');
          const department = getPropCaseInsensitive(row, ['department', 'Department', 'dept'], 'General');
          const rawLevel = getPropCaseInsensitive(row, ['job_level', 'job level', 'Job Level', 'level'], '-');
          const job_level = normalizeJobLevel(rawLevel);
          const job_grade = getPropCaseInsensitive(row, ['job_grade', 'job grade', 'Job Grade', 'grade'], '-');
          const contract_type = getPropCaseInsensitive(row, ['contract_type', 'contract type', 'Contract Type'], '-');
          const key_responsibilities = getPropCaseInsensitive(row, ['Key Responsibilities', 'key_responsibilities', 'key responsibilities', 'responsibilities'], '-');
          const qualifications_experience = getPropCaseInsensitive(row, ['Qualifications & Experience', 'qualifications_experience', 'qualifications & experience', 'qualifications'], '-');
          const direct_reporting_line = getPropCaseInsensitive(row, ['Direct Reporting Line', 'direct_reporting_line', 'direct reporting line', 'reporting_line', 'parent_id'], '');
          const line_manager = getPropCaseInsensitive(row, ['Line Manager', 'line_manager', 'line manager', 'manager'], '-');

          return {
            structureID,
            company,
            job_title,
            department,
            job_level,
            job_grade,
            contract_type,
            key_responsibilities,
            qualifications_experience,
            direct_reporting_line,
            line_manager,
            raw: row
          };
        });

        if (userCompanyLower) {
          const companyFiltered = formatted.filter(item => {
            const c = item.company.toLowerCase();
            return c === userCompanyLower || c.includes(userCompanyLower) || userCompanyLower.includes(c);
          });
          if (companyFiltered.length > 0) {
            formatted = companyFiltered;
          }
        }

        setStructures(formatted);
      } else {
        setStructures([]);
      }
    } catch (err) {
      console.warn('Gagal mengambil data organisation_structure:', err);
    } finally {
      setIsLoading(false);
    }
  }, [userLoginCompany]);

  // Company terkunci sesuai user login (fallback ke company dari data jika objek user tidak menyimpan field company)
  const lockedCompanyValue = useMemo(() => {
    if (userLoginCompany) return userLoginCompany;
    if (structures.length > 0 && structures[0].company && structures[0].company !== '-') {
      return structures[0].company;
    }
    return '';
  }, [userLoginCompany, structures]);

  // Fetch daftar JOB GRADE dari database salary_structure khusus Company = user company
  const fetchSalaryJobGrades = useCallback(async () => {
    const targetCompany = (userLoginCompany || lockedCompanyValue || '').trim().toLowerCase();

    try {
      let salaryRows = [];
      for (const tbl of TABLE_SALARY) {
        const { data: resData, error } = await supabase.from(tbl).select('*').limit(3000);
        if (!error && resData && resData.length > 0) {
          salaryRows = resData;
          break;
        }
      }

      if (salaryRows.length > 0) {
        const filteredByCompany = targetCompany
          ? salaryRows.filter(row => {
              const rowComp = getPropCaseInsensitive(
                row,
                ['Company', 'company', 'Company Name', 'company_name', 'companyuid', 'company_uid'],
                ''
              ).trim().toLowerCase();
              return rowComp === targetCompany;
            })
          : salaryRows;

        const gradeSet = new Set();
        filteredByCompany.forEach(row => {
          const gradeVal = getPropCaseInsensitive(
            row,
            ['JOB GRADE', 'Job Grade', 'job_grade', 'job grade', 'grade'],
            ''
          );
          if (gradeVal && gradeVal !== '-') {
            gradeSet.add(gradeVal);
          }
        });

        const sortedGrades = [...gradeSet].sort((a, b) =>
          a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
        );
        setSalaryGrades(sortedGrades);
      } else {
        setSalaryGrades([]);
      }
    } catch (err) {
      console.warn('Gagal mengambil JOB GRADE dari salary_structure:', err);
    }
  }, [userLoginCompany, lockedCompanyValue]);

  useEffect(() => {
    fetchStructures();
  }, [fetchStructures]);

  useEffect(() => {
    fetchSalaryJobGrades();
  }, [fetchSalaryJobGrades]);

  const handleRefreshAll = useCallback(() => {
    fetchStructures();
    fetchSalaryJobGrades();
  }, [fetchStructures, fetchSalaryJobGrades]);

  const departments = useMemo(() => {
    return [...new Set(structures.map(s => s.department))].filter(d => d && d !== '-').sort();
  }, [structures]);

  // Daftar Job Level terurut hirarki (tanpa typo "Suoervisor", Assistant Manager di bawah Manager, Staff Rank & File paling bawah)
  const jobLevels = useMemo(() => {
    const combined = new Set(STANDARD_JOB_LEVELS);
    structures.forEach(s => {
      const normalized = normalizeJobLevel(s.job_level);
      if (normalized && normalized !== '-' && !TYPO_SUPERVISOR_SET.has(normalized.toLowerCase())) {
        combined.add(normalized);
      }
    });
    return sortJobLevelsHierarchy([...combined]);
  }, [structures]);

  // Deteksi apakah kolom Direct Reporting Line / Line Manager di DB menyimpan structureID atau job_title
  const usesIdReference = useMemo(() => {
    const idSet = new Set(structures.map(s => s.structureID.toLowerCase()));
    const titleSet = new Set(structures.map(s => s.job_title.toLowerCase()));
    let idMatches = 0;
    let titleMatches = 0;

    structures.forEach(s => {
      const drl = (s.direct_reporting_line || '').trim().toLowerCase();
      const lm = (s.line_manager || '').trim().toLowerCase();
      if (drl && drl !== '-') {
        if (idSet.has(drl)) idMatches++;
        else if (titleSet.has(drl)) titleMatches++;
      }
      if (lm && lm !== '-') {
        if (idSet.has(lm)) idMatches++;
        else if (titleSet.has(lm)) titleMatches++;
      }
    });

    return idMatches > titleMatches;
  }, [structures]);

  // Helper meresolusi ID menjadi nama jabatan agar tampilan kartu & modal selalu terbaca jelas
  const resolvePositionLabel = useCallback((refVal) => {
    if (!refVal || refVal === '-') return '-';
    const clean = String(refVal).trim();
    const foundById = structures.find(s => s.structureID.toLowerCase() === clean.toLowerCase());
    if (foundById) return foundById.job_title;
    return clean;
  }, [structures]);

  // Opsi dropdown Direct Reporting Line (diurutkan berdasarkan level hirarki lalu nama jabatan)
  const reportingLineOptions = useMemo(() => {
    return [...structures].sort((a, b) => {
      const rankDiff = getJobLevelRank(a.job_level) - getJobLevelRank(b.job_level);
      if (rankDiff !== 0) return rankDiff;
      return a.job_title.localeCompare(b.job_title);
    });
  }, [structures]);

  // Opsi dropdown Line Manager: isinya sama seperti Direct Reporting Line, menampilkan level Executive, Manager, dan Assistant Manager
  const lineManagerOptions = useMemo(() => {
    return reportingLineOptions.filter(item => {
      const lvl = normalizeJobLevel(item.job_level).toLowerCase();
      return LINE_MANAGER_ELIGIBLE_LEVELS.has(lvl);
    });
  }, [reportingLineOptions]);

  // Nilai referensi yang disimpan saat memilih opsi pada Direct Reporting Line / Line Manager
  const getOptionRefValue = useCallback((item) => {
    if (!item) return '';
    return usesIdReference ? item.structureID : item.job_title;
  }, [usesIdReference]);

  // Filter data berdasarkan pencarian, departemen, dan level
  const filteredStructures = useMemo(() => {
    return structures.filter(item => {
      if (deptFilter && item.department !== deptFilter) return false;
      if (levelFilter && item.job_level !== levelFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const managerLabel = resolvePositionLabel(item.line_manager).toLowerCase();
        const matchTitle = item.job_title.toLowerCase().includes(q);
        const matchId = item.structureID.toLowerCase().includes(q);
        const matchManager = item.line_manager.toLowerCase().includes(q) || managerLabel.includes(q);
        const matchDept = item.department.toLowerCase().includes(q);
        if (!matchTitle && !matchId && !matchManager && !matchDept) return false;
      }
      return true;
    });
  }, [structures, deptFilter, levelFilter, searchQuery, resolvePositionLabel]);

  // Membangun struktur pohon (Tree Hierarchy) dari Direct Reporting Line / Line Manager / structureID
  const orgTreeRoots = useMemo(() => {
    if (filteredStructures.length === 0) return [];

    const nodeMap = new Map();
    filteredStructures.forEach(item => {
      nodeMap.set(item.structureID.toLowerCase(), { ...item, children: [] });
    });

    const roots = [];

    filteredStructures.forEach(item => {
      const currentNode = nodeMap.get(item.structureID.toLowerCase());
      const parentRef = (item.direct_reporting_line || '').trim().toLowerCase();
      const managerRef = (item.line_manager || '').trim().toLowerCase();

      let parentNode = null;

      // 1. Cocokkan Direct Reporting Line dengan structureID
      if (parentRef && parentRef !== '-' && nodeMap.has(parentRef) && parentRef !== item.structureID.toLowerCase()) {
        parentNode = nodeMap.get(parentRef);
      }

      // 2. Jika tidak cocok ID, cocokkan Direct Reporting Line atau Line Manager dengan job_title / ID
      if (!parentNode) {
        for (const candidate of nodeMap.values()) {
          if (candidate.structureID === item.structureID) continue;
          const candTitle = candidate.job_title.toLowerCase();
          const candId = candidate.structureID.toLowerCase();
          if (
            (parentRef && parentRef !== '-' && candTitle === parentRef) ||
            (managerRef && managerRef !== '-' && (candTitle === managerRef || candId === managerRef))
          ) {
            parentNode = candidate;
            break;
          }
        }
      }

      if (parentNode) {
        parentNode.children.push(currentNode);
      } else {
        roots.push(currentNode);
      }
    });

    return roots;
  }, [filteredStructures]);

  // Helper: Set agar hanya 2 line teratas yang tampil
  const applyTopTwoLines = useCallback((roots) => {
    const initialExpanded = new Set();
    roots.forEach(root => {
      if (root.children && root.children.length > 0) {
        initialExpanded.add(root.structureID);
      }
    });
    setExpandedIds(initialExpanded);
  }, []);

  // Helper: Buka semua level pada bagan
  const handleExpandAll = useCallback(() => {
    const allIds = new Set();
    const traverse = (nodes) => {
      nodes.forEach(n => {
        if (n.children && n.children.length > 0) {
          allIds.add(n.structureID);
          traverse(n.children);
        }
      });
    };
    traverse(orgTreeRoots);
    setExpandedIds(allIds);
  }, [orgTreeRoots]);

  // Helper: Tutup semua level (hanya tampil Line 1 / Root paling atas)
  const handleCollapseAll = useCallback(() => {
    setExpandedIds(new Set());
  }, []);

  // Toggle buka/tutup satu kartu posisi tertentu
  const handleToggleNode = useCallback((structureID) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(structureID)) {
        next.delete(structureID);
      } else {
        next.add(structureID);
      }
      return next;
    });
  }, []);

  // Saat data / filter berubah: otomatis tampilkan hanya 2 line teratas (kecuali sedang mencari)
  useEffect(() => {
    if (searchQuery.trim() !== '') {
      handleExpandAll();
    } else {
      applyTopTwoLines(orgTreeRoots);
    }
  }, [orgTreeRoots, searchQuery, applyTopTwoLines, handleExpandAll]);

  // Pengelompokan per Departemen untuk mode tampilan "Per Departemen"
  const groupedByDepartment = useMemo(() => {
    const groups = {};
    filteredStructures.forEach(item => {
      const dept = item.department || 'General';
      if (!groups[dept]) groups[dept] = [];
      groups[dept].push(item);
    });
    return groups;
  }, [filteredStructures]);

  // Buka Modal Tambah Posisi (otomatis generate Unique ID & kunci Company sesuai user login)
  const handleOpenAddModal = (parentNode = null) => {
    let defaultLineManager = '';
    if (parentNode) {
      const parentLvl = normalizeJobLevel(parentNode.job_level).toLowerCase();
      if (LINE_MANAGER_ELIGIBLE_LEVELS.has(parentLvl)) {
        defaultLineManager = getOptionRefValue(parentNode);
      } else if (parentNode.line_manager && parentNode.line_manager !== '-') {
        const matchedLm = lineManagerOptions.find(
          m =>
            m.structureID.toLowerCase() === parentNode.line_manager.toLowerCase() ||
            m.job_title.toLowerCase() === parentNode.line_manager.toLowerCase()
        );
        if (matchedLm) {
          defaultLineManager = getOptionRefValue(matchedLm);
        }
      }
    }

    setFormError('');
    setFormData({
      structureID: generateUniqueStructureId(structures),
      company: lockedCompanyValue,
      job_title: '',
      department: parentNode && parentNode.department !== '-' ? parentNode.department : '',
      job_level: '',
      job_grade: '',
      contract_type: 'Permanent',
      direct_reporting_line: parentNode ? getOptionRefValue(parentNode) : '',
      line_manager: defaultLineManager,
      key_responsibilities: '',
      qualifications_experience: ''
    });
    setShowAddModal(true);
  };

  // Saat memilih Direct Reporting Line, jika atasan berlevel Executive / Manager / Assistant Manager maka otomatis sesuaikan Line Manager
  const handleReportingLineChange = (val) => {
    const matchedSuperior = structures.find(
      s => getOptionRefValue(s) === val || s.structureID === val || s.job_title === val
    );

    let nextLineManager = formData.line_manager;
    if (!val) {
      nextLineManager = '';
    } else if (matchedSuperior) {
      const supLevel = normalizeJobLevel(matchedSuperior.job_level).toLowerCase();
      if (LINE_MANAGER_ELIGIBLE_LEVELS.has(supLevel)) {
        nextLineManager = getOptionRefValue(matchedSuperior);
      } else if (matchedSuperior.line_manager && matchedSuperior.line_manager !== '-') {
        const inheritedLm = lineManagerOptions.find(
          m =>
            m.structureID.toLowerCase() === matchedSuperior.line_manager.toLowerCase() ||
            m.job_title.toLowerCase() === matchedSuperior.line_manager.toLowerCase()
        );
        if (inheritedLm) {
          nextLineManager = getOptionRefValue(inheritedLm);
        }
      }
    }

    setFormData(prev => ({
      ...prev,
      direct_reporting_line: val,
      line_manager: nextLineManager
    }));
  };

  // Simpan Posisi Baru ke Supabase
  const handleSavePosition = async (e) => {
    e.preventDefault();
    if (!formData.job_title.trim() || !formData.job_level.trim()) {
      setFormError(t.reqWarning);
      return;
    }

    setIsSaving(true);
    setFormError('');

    const finalUniqueId = formData.structureID.trim() || generateUniqueStructureId(structures);
    const finalCompany = (lockedCompanyValue || formData.company || '-').trim();
    const cleanedJobLevel = normalizeJobLevel(formData.job_level);

    try {
      const payload = {
        [resolveDbColumnName(sampleDbRow, 'structureID', ['structure_id', 'id'])]: finalUniqueId,
        [resolveDbColumnName(sampleDbRow, 'company', ['Company', 'company_name'])]: finalCompany,
        [resolveDbColumnName(sampleDbRow, 'job_title', ['job title', 'Job Title', 'position'])]: formData.job_title.trim(),
        [resolveDbColumnName(sampleDbRow, 'department', ['Department', 'dept'])]: formData.department.trim() || 'General',
        [resolveDbColumnName(sampleDbRow, 'job_level', ['job level', 'Job Level', 'level'])]: cleanedJobLevel,
        [resolveDbColumnName(sampleDbRow, 'job_grade', ['job grade', 'Job Grade', 'grade'])]: formData.job_grade.trim() || '-',
        [resolveDbColumnName(sampleDbRow, 'contract_type', ['contract type', 'Contract Type'])]: formData.contract_type.trim() || '-',
        [resolveDbColumnName(sampleDbRow, 'Key Responsibilities', ['key_responsibilities', 'key responsibilities', 'responsibilities'])]: formData.key_responsibilities.trim() || '-',
        [resolveDbColumnName(sampleDbRow, 'Qualifications & Experience', ['qualifications_experience', 'qualifications & experience', 'qualifications'])]: formData.qualifications_experience.trim() || '-',
        [resolveDbColumnName(sampleDbRow, 'Direct Reporting Line', ['direct_reporting_line', 'direct reporting line', 'reporting_line', 'parent_id'])]: formData.direct_reporting_line.trim() || '',
        [resolveDbColumnName(sampleDbRow, 'Line Manager', ['line_manager', 'line manager', 'manager'])]: formData.line_manager.trim() || '-'
      };

      const { error } = await supabase.from(activeTable).insert([payload]);
      if (error) throw error;

      setShowAddModal(false);
      setToastMsg(t.saveSuccess);
      setTimeout(() => setToastMsg(''), 3500);
      await fetchStructures();
    } catch (err) {
      setFormError(t.saveError + (err?.message || String(err)));
    } finally {
      setIsSaving(false);
    }
  };

  // Fungsi Export ke CSV (.csv)
  const handleExportCSV = () => {
    setShowExportMenu(false);
    if (filteredStructures.length === 0) return;

    const headers = [
      'structureID',
      'company',
      'job_title',
      'department',
      'job_level',
      'job_grade',
      'contract_type',
      'Key Responsibilities',
      'Qualifications & Experience',
      'Direct Reporting Line',
      'Line Manager'
    ];

    const escapeCsv = (val) => {
      const str = val === null || val === undefined ? '' : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };

    const rows = filteredStructures.map(item => [
      escapeCsv(item.structureID),
      escapeCsv(item.company),
      escapeCsv(item.job_title),
      escapeCsv(item.department),
      escapeCsv(item.job_level),
      escapeCsv(item.job_grade),
      escapeCsv(item.contract_type),
      escapeCsv(item.key_responsibilities),
      escapeCsv(item.qualifications_experience),
      escapeCsv(item.direct_reporting_line),
      escapeCsv(item.line_manager)
    ].join(','));

    const csvContent = '\uFEFF' + [headers.map(escapeCsv).join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `organisation_structure_${dateStr}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Fungsi Export ke Excel (.xls) dengan tabel terformat rapi
  const handleExportExcel = () => {
    setShowExportMenu(false);
    if (filteredStructures.length === 0) return;

    const escapeHtml = (val) => {
      return String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/\r?\n/g, '<br/>');
    };

    const tableRows = filteredStructures
      .map(
        (item, idx) => `
        <tr style="background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
          <td style="border:1px solid #cbd5e1; padding:6px 10px; font-family:monospace;">${escapeHtml(item.structureID)}</td>
          <td style="border:1px solid #cbd5e1; padding:6px 10px;">${escapeHtml(item.company)}</td>
          <td style="border:1px solid #cbd5e1; padding:6px 10px; font-weight:bold;">${escapeHtml(item.job_title)}</td>
          <td style="border:1px solid #cbd5e1; padding:6px 10px;">${escapeHtml(item.department)}</td>
          <td style="border:1px solid #cbd5e1; padding:6px 10px;">${escapeHtml(item.job_level)}</td>
          <td style="border:1px solid #cbd5e1; padding:6px 10px;">${escapeHtml(item.job_grade)}</td>
          <td style="border:1px solid #cbd5e1; padding:6px 10px;">${escapeHtml(item.contract_type)}</td>
          <td style="border:1px solid #cbd5e1; padding:6px 10px;">${escapeHtml(item.key_responsibilities)}</td>
          <td style="border:1px solid #cbd5e1; padding:6px 10px;">${escapeHtml(item.qualifications_experience)}</td>
          <td style="border:1px solid #cbd5e1; padding:6px 10px;">${escapeHtml(item.direct_reporting_line)}</td>
          <td style="border:1px solid #cbd5e1; padding:6px 10px;">${escapeHtml(item.line_manager)}</td>
        </tr>`
      )
      .join('');

    const htmlTemplate = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="UTF-8" />
      </head>
      <body>
        <table style="border-collapse:collapse; font-family:Calibri, Arial, sans-serif; font-size:11pt;">
          <thead>
            <tr style="background-color:#1e3a8a; color:#ffffff; font-weight:bold;">
              <th style="border:1px solid #1e3a8a; padding:8px 12px;">structureID</th>
              <th style="border:1px solid #1e3a8a; padding:8px 12px;">company</th>
              <th style="border:1px solid #1e3a8a; padding:8px 12px;">job_title</th>
              <th style="border:1px solid #1e3a8a; padding:8px 12px;">department</th>
              <th style="border:1px solid #1e3a8a; padding:8px 12px;">job_level</th>
              <th style="border:1px solid #1e3a8a; padding:8px 12px;">job_grade</th>
              <th style="border:1px solid #1e3a8a; padding:8px 12px;">contract_type</th>
              <th style="border:1px solid #1e3a8a; padding:8px 12px;">Key Responsibilities</th>
              <th style="border:1px solid #1e3a8a; padding:8px 12px;">Qualifications &amp; Experience</th>
              <th style="border:1px solid #1e3a8a; padding:8px 12px;">Direct Reporting Line</th>
              <th style="border:1px solid #1e3a8a; padding:8px 12px;">Line Manager</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows}
          </tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob(['\uFEFF', htmlTemplate], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `organisation_structure_${dateStr}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Helper untuk memformat teks multiline (misal poin-poin responsibilities)
  const renderMultilineText = (text) => {
    if (!text || text === '-') return <p className="text-xs text-gray-400 italic">-</p>;
    const lines = text.split(/\r?\n|•/).map(l => l.trim()).filter(Boolean);
    if (lines.length <= 1) {
      return <p className="text-xs sm:text-sm text-gray-700 leading-relaxed whitespace-pre-line">{text}</p>;
    }
    return (
      <ul className="list-disc list-inside space-y-1.5 text-xs sm:text-sm text-gray-700 leading-relaxed">
        {lines.map((line, i) => (
          <li key={i}>{line.replace(/^[-*]\s*/, '')}</li>
        ))}
      </ul>
    );
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-3.5 sm:p-6 relative">
      {/* Toast Notifikasi Sukses */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 bg-emerald-600 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs sm:text-sm font-semibold flex items-center gap-2">
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
          </svg>
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Loading Overlay */}
      {isLoading && (
        <div className="absolute inset-0 bg-white bg-opacity-75 z-30 flex flex-col items-center justify-center rounded-2xl backdrop-blur-sm">
          <svg className="animate-spin h-8 w-8 text-blue-600 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span className="text-xs font-semibold text-blue-600">{t.loadingRec}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-gray-100 mb-4 sm:mb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="text-base sm:text-lg font-bold text-gray-900 leading-tight">
              {t.title}
            </h3>
            <span className="bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
              {filteredStructures.length} {t.totalPositions}
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            {t.subtitle}
          </p>
        </div>

        {/* Action Buttons: View Switcher + Add + Export + Refresh */}
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          {/* Switch Mode Tampilan */}
          <div className="flex bg-slate-100 rounded-xl p-1 border border-slate-200/60">
            <button
              type="button"
              onClick={() => setViewMode('chart')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === 'chart'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.viewChart}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('department')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === 'department'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.viewDept}
            </button>
          </div>

          {/* Tombol Add Posisi */}
          <button
            type="button"
            onClick={() => handleOpenAddModal(null)}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
            </svg>
            <span>{t.btnAdd}</span>
          </button>

          {/* Tombol Export dengan Dropdown (.csv & .xls) */}
          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setShowExportMenu(prev => !prev)}
              disabled={filteredStructures.length === 0}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>{t.btnExport}</span>
              <svg className={`w-3.5 h-3.5 transition-transform ${showExportMenu ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {showExportMenu && (
              <div className="absolute right-0 mt-1.5 w-48 bg-white rounded-xl shadow-lg border border-gray-200 py-1.5 z-30">
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 flex items-center gap-2 transition cursor-pointer"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>{t.exportExcel}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCSV}
                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-gray-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2 transition cursor-pointer"
                >
                  <span className="w-2 h-2 rounded-full bg-blue-500" />
                  <span>{t.exportCsv}</span>
                </button>
              </div>
            )}
          </div>

          {/* Tombol Refresh */}
          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={isLoading}
            className="px-3 py-2 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95 disabled:opacity-50"
            title={t.btnRefresh}
          >
            <svg className={`w-4 h-4 ${isLoading ? 'animate-spin text-blue-600' : 'text-gray-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span className="hidden sm:inline">{isLoading ? t.btnLoading : t.btnRefresh}</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 mb-5">
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none text-gray-700 shadow-xs cursor-pointer"
        >
          <option value="">{t.allDepts}</option>
          {departments.map(d => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>

        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none text-gray-700 shadow-xs cursor-pointer"
        >
          <option value="">{t.allLevels}</option>
          {jobLevels.map(l => (
            <option key={l} value={l}>{l}</option>
          ))}
        </select>

        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t.searchPh}
          className="w-full px-3.5 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none shadow-xs"
        />
      </div>

      {/* Empty State */}
      {filteredStructures.length === 0 && !isLoading ? (
        <div className="p-10 text-center text-gray-400 text-sm border border-dashed border-gray-200 rounded-2xl italic">
          {t.noMatch}
        </div>
      ) : viewMode === 'chart' ? (
        /* VIEW MODE 1: HIERARCHY ORG CHART */
        <div className="relative border border-gray-200/80 rounded-2xl bg-slate-50/60 overflow-hidden">
          {/* Top Toolbar: Kontrol Buka/Tutup Level & Zoom */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-white/90 backdrop-blur-xs border-b border-gray-200/80">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyTopTwoLines(orgTreeRoots)}
                className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-semibold transition cursor-pointer"
              >
                {t.top2Lines}
              </button>
              <button
                type="button"
                onClick={handleExpandAll}
                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 text-xs font-semibold transition cursor-pointer"
              >
                {t.expandAll}
              </button>
              <button
                type="button"
                onClick={handleCollapseAll}
                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 text-xs font-semibold transition cursor-pointer"
              >
                {t.collapseAll}
              </button>
            </div>

            {/* Zoom Controls */}
            <div className="flex items-center gap-1 bg-slate-50 border border-gray-200 rounded-xl p-0.5">
              <button
                type="button"
                onClick={() => setZoomLevel(z => Math.max(0.5, +(z - 0.1).toFixed(1)))}
                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-white text-gray-700 text-sm font-bold cursor-pointer"
                title={t.zoomOut}
              >
                −
              </button>
              <span className="text-[11px] font-mono font-semibold text-gray-600 px-1.5">
                {Math.round(zoomLevel * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoomLevel(z => Math.min(1.3, +(z + 0.1).toFixed(1)))}
                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-white text-gray-700 text-sm font-bold cursor-pointer"
                title={t.zoomIn}
              >
                +
              </button>
              {zoomLevel !== 1 && (
                <button
                  type="button"
                  onClick={() => setZoomLevel(1)}
                  className="px-2 h-7 flex items-center justify-center rounded-lg hover:bg-white text-[10px] font-semibold text-blue-600 cursor-pointer"
                  title={t.resetZoom}
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Scrollable Org Chart Canvas */}
          <div className="overflow-x-auto p-6 sm:p-10 min-h-[420px]">
            <div
              style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top center' }}
              className="transition-transform duration-200 inline-flex flex-col items-center min-w-full gap-10"
            >
              <div className="flex flex-wrap justify-center gap-8">
                {orgTreeRoots.map((rootNode, idx) => (
                  <OrgTreeNode
                    key={rootNode.structureID || idx}
                    node={rootNode}
                    depth={0}
                    expandedIds={expandedIds}
                    onToggleNode={handleToggleNode}
                    onSelectNode={setSelectedNode}
                    selectedId={selectedNode?.structureID}
                    resolvePositionLabel={resolvePositionLabel}
                    t={t}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* VIEW MODE 2: GROUPED BY DEPARTMENT */
        <div className="space-y-6">
          {Object.entries(groupedByDepartment).sort(([a], [b]) => a.localeCompare(b)).map(([dept, items]) => {
            const sortedDeptItems = [...items].sort((a, b) => getJobLevelRank(a.job_level) - getJobLevelRank(b.job_level));
            return (
              <div key={dept} className="border border-gray-200 rounded-2xl overflow-hidden bg-slate-50/40">
                <div className="bg-slate-100/80 px-4 py-3 border-b border-gray-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                    <h4 className="font-bold text-gray-900 text-sm">{dept}</h4>
                  </div>
                  <span className="text-xs font-bold text-gray-600 bg-white px-2.5 py-0.5 rounded-full border border-gray-200">
                    {sortedDeptItems.length} {t.totalPositions}
                  </span>
                </div>

                <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {sortedDeptItems.map((item, idx) => {
                    const managerDisplay = resolvePositionLabel(item.line_manager);
                    return (
                      <div
                        key={item.structureID || idx}
                        onClick={() => setSelectedNode(item)}
                        className={`bg-white rounded-xl p-4 border transition cursor-pointer hover:shadow-md ${
                          selectedNode?.structureID === item.structureID
                            ? 'border-blue-600 ring-2 ring-blue-100'
                            : 'border-gray-200 hover:border-blue-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-[10px] font-mono font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                            {item.structureID}
                          </span>
                          {item.job_level !== '-' && (
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getLevelBadgeStyle(item.job_level)}`}>
                              {item.job_level}
                            </span>
                          )}
                        </div>

                        <h5 className="text-sm font-bold text-gray-900 mb-1">{item.job_title}</h5>

                        <div className="flex flex-wrap gap-1.5 mt-2 text-[11px]">
                          {item.job_grade !== '-' && (
                            <span className="bg-amber-50 text-amber-800 px-2 py-0.5 rounded font-medium">
                              {t.grade}: {item.job_grade}
                            </span>
                          )}
                          {item.contract_type !== '-' && (
                            <span className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded font-medium">
                              {item.contract_type}
                            </span>
                          )}
                        </div>

                        {managerDisplay !== '-' && (
                          <p className="mt-3 pt-2 border-t border-gray-100 text-[11px] text-gray-500 truncate">
                            {t.reportsTo}: <strong className="text-gray-700">{managerDisplay}</strong>
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tambah Posisi Baru (Add Position) */}
      {showAddModal && (
        <div
          onClick={() => !isSaving && setShowAddModal(false)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-xl border border-gray-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden"
          >
            {/* Header Modal Add */}
            <div className="px-5 py-4 border-b border-gray-100 flex items-start justify-between gap-4 bg-slate-50/70">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-gray-900">{t.addModalTitle}</h3>
                <p className="text-xs text-gray-500 mt-0.5">{t.addModalDesc}</p>
              </div>
              <button
                type="button"
                onClick={() => !isSaving && setShowAddModal(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-200/60 transition cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleSavePosition} className="p-5 overflow-y-auto space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* structureID: Otomatis Unique ID & Read-Only */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    {t.structureId}
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={formData.structureID}
                      className="w-full px-3 py-2 bg-slate-100 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-500 font-mono cursor-not-allowed select-none"
                    />
                  </div>
                </div>

                {/* company: Terkunci sesuai User Login & Read-Only */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    {t.company}
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      readOnly
                      disabled
                      value={lockedCompanyValue || formData.company}
                      className="w-full px-3 py-2 pr-8 bg-slate-100 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-600 font-semibold cursor-not-allowed select-none"
                    />
                    <svg
                      className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                </div>

                {/* job_title */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    {t.jobTitle} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.job_title}
                    onChange={(e) => setFormData(prev => ({ ...prev, job_title: e.target.value }))}
                    placeholder="Contoh: HR Manager"
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>

                {/* department */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    {t.department}
                  </label>
                  <input
                    type="text"
                    list="org-dept-list"
                    value={formData.department}
                    onChange={(e) => setFormData(prev => ({ ...prev, department: e.target.value }))}
                    placeholder="Contoh: Human Resources"
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                  <datalist id="org-dept-list">
                    {departments.map(d => (
                      <option key={d} value={d} />
                    ))}
                  </datalist>
                </div>

                {/* job_level: Dropdown terurut (Executive -> Manager -> Assistant Manager -> Supervisor -> Staff Rank & File paling bawah) */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    {t.jobLevel} <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={formData.job_level}
                    onChange={(e) => setFormData(prev => ({ ...prev, job_level: e.target.value }))}
                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                  >
                    <option value="">{t.selectJobLevel}</option>
                    {jobLevels.map(lvl => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                {/* job_grade: Enum Dropdown dari database salary_structure (JOB GRADE di mana Company = user company) */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    {t.jobGrade}
                  </label>
                  <select
                    value={formData.job_grade}
                    onChange={(e) => setFormData(prev => ({ ...prev, job_grade: e.target.value }))}
                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                  >
                    <option value="">
                      {salaryGrades.length > 0 ? t.selectJobGrade : t.noJobGradeOption}
                    </option>
                    {salaryGrades.map(grade => (
                      <option key={grade} value={grade}>
                        {grade}
                      </option>
                    ))}
                  </select>
                </div>

                {/* contract_type: Probation diganti dengan Outsource */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    {t.contractType}
                  </label>
                  <select
                    value={formData.contract_type}
                    onChange={(e) => setFormData(prev => ({ ...prev, contract_type: e.target.value }))}
                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                  >
                    <option value="Permanent">Permanent</option>
                    <option value="Contract">Contract</option>
                    <option value="Outsource">Outsource</option>
                    <option value="Internship">Internship</option>
                    <option value="Freelance">Freelance</option>
                  </select>
                </div>

                {/* Direct Reporting Line */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    {t.directReportingLine}
                  </label>
                  <select
                    value={formData.direct_reporting_line}
                    onChange={(e) => handleReportingLineChange(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                  >
                    <option value="">{t.topLevelOption}</option>
                    {reportingLineOptions.map(item => {
                      const optVal = getOptionRefValue(item);
                      return (
                        <option key={item.structureID} value={optVal}>
                          {item.job_title} ({item.department})
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Line Manager: Sama seperti Direct Reporting Line namun menampilkan Executive, Manager, dan Assistant Manager */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    {t.lineManager}
                  </label>
                  <select
                    value={formData.line_manager}
                    onChange={(e) => setFormData(prev => ({ ...prev, line_manager: e.target.value }))}
                    className="w-full px-3 py-2 bg-white border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
                  >
                    <option value="">{t.topLineManagerOption}</option>
                    {lineManagerOptions.map(item => {
                      const optVal = getOptionRefValue(item);
                      return (
                        <option key={item.structureID} value={optVal}>
                          {item.job_title} ({item.department})
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* Key Responsibilities */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    {t.keyResponsibilities}
                  </label>
                  <textarea
                    rows={3}
                    value={formData.key_responsibilities}
                    onChange={(e) => setFormData(prev => ({ ...prev, key_responsibilities: e.target.value }))}
                    placeholder="Tuliskan tanggung jawab utama (pisahkan dengan baris baru untuk poin-poin)..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>

                {/* Qualifications & Experience */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    {t.qualifications}
                  </label>
                  <textarea
                    rows={3}
                    value={formData.qualifications_experience}
                    onChange={(e) => setFormData(prev => ({ ...prev, qualifications_experience: e.target.value }))}
                    placeholder="Tuliskan kualifikasi & pengalaman yang dibutuhkan..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
              </div>

              {/* Footer Modal Add */}
              <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-gray-300 hover:bg-gray-50 text-gray-700 text-xs font-semibold rounded-xl transition cursor-pointer"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSaving && (
                    <svg className="animate-spin h-3.5 w-3.5 text-white" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  )}
                  <span>{isSaving ? t.savingBtn : t.saveBtn}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Posisi (Key Responsibilities, Qualifications & Experience, dll.) */}
      {selectedNode && (
        <div
          onClick={() => setSelectedNode(null)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-xl border border-gray-200 max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-gray-100 flex items-start justify-between gap-4 bg-slate-50/70">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="text-xs font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">
                    {selectedNode.structureID}
                  </span>
                  {selectedNode.job_level !== '-' && (
                    <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${getLevelBadgeStyle(selectedNode.job_level)}`}>
                      {selectedNode.job_level}
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-bold text-gray-900">{selectedNode.job_title}</h3>
                <p className="text-xs font-medium text-gray-500">
                  {selectedNode.department} • {selectedNode.company}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedNode(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-200/60 transition cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-5">
              {/* Grid Metadata */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl border border-gray-100 text-xs">
                <div>
                  <span className="text-gray-400 block mb-0.5">{t.jobGrade}</span>
                  <span className="font-bold text-gray-800">{selectedNode.job_grade}</span>
                </div>
                <div>
                  <span className="text-gray-400 block mb-0.5">{t.contractType}</span>
                  <span className="font-bold text-gray-800">{selectedNode.contract_type}</span>
                </div>
                <div>
                  <span className="text-gray-400 block mb-0.5">{t.company}</span>
                  <span className="font-bold text-gray-800">{selectedNode.company}</span>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-gray-400 block mb-0.5">{t.directReportingLine}</span>
                  <span className="font-bold text-gray-800">
                    {resolvePositionLabel(selectedNode.direct_reporting_line)}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-gray-400 block mb-0.5">{t.lineManager}</span>
                  <span className="font-bold text-gray-800">
                    {resolvePositionLabel(selectedNode.line_manager)}
                  </span>
                </div>
              </div>

              {/* Key Responsibilities */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700 mb-2 flex items-center gap-1.5">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                  </svg>
                  <span>{t.keyResponsibilities}</span>
                </h4>
                <div className="bg-white border border-gray-200 rounded-xl p-3.5">
                  {renderMultilineText(selectedNode.key_responsibilities)}
                </div>
              </div>

              {/* Qualifications & Experience */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-700 mb-2 flex items-center gap-1.5">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                  </svg>
                  <span>{t.qualifications}</span>
                </h4>
                <div className="bg-white border border-gray-200 rounded-xl p-3.5">
                  {renderMultilineText(selectedNode.qualifications_experience)}
                </div>
              </div>
            </div>

            {/* Modal Footer: Pintasan Tambah Bawahan + Tutup */}
            <div className="px-5 py-3 border-t border-gray-100 bg-gray-50 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const parent = selectedNode;
                  setSelectedNode(null);
                  handleOpenAddModal(parent);
                }}
                className="px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-semibold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
                </svg>
                <span>{t.addChildHere}</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedNode(null)}
                className="px-4 py-2 bg-gray-800 hover:bg-gray-900 text-white text-xs font-semibold rounded-xl transition cursor-pointer"
              >
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
