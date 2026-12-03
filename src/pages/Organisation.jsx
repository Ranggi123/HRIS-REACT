import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useRequireHumanResources } from '../hooks/useRequireHumanResources';
import HRAccessDenied from '../components/HRAccessDenied';

const TABLE_ORG = ['organisation_structure', 'organisation structure', 'Organisation Structure', 'organization_structure'];
const TABLE_SALARY = ['salary_structure', 'salary structure', 'Salary Structure', 'salary_structures'];
const TABLE_EMPLOYEES = ['employee_directory', 'employee-directory', 'employee directory', 'Employee Directory'];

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

// Helper pencocokan nama company secara ketat (case-insensitive, trim, normalisasi spasi)
const isSameCompany = (rowCompany, targetCompany) => {
  const target = String(targetCompany || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!target) return false;
  const current = String(rowCompany || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return Boolean(current) && current === target;
};

// Helper mendeteksi jumlah employee langsung pada baris struktur organisasi (jika kolom tersedia)
const extractInlineEmployeeCount = (row) => {
  if (!row) return 0;

  const countVal = getPropCaseInsensitive(
    row,
    [
      'employee_count',
      'employeecount',
      'total_employees',
      'totalemployees',
      'headcount',
      'current_headcount',
      'filled_positions',
      'occupied_count',
      'jumlah_employee',
      'jumlah_karyawan',
      'total_karyawan'
    ],
    ''
  );

  if (countVal !== '') {
    const parsed = Number(String(countVal).replace(/[^0-9.-]/g, ''));
    if (!Number.isNaN(parsed) && parsed > 0) {
      return Math.floor(parsed);
    }
  }

  const assignedEmployees = getPropCaseInsensitive(
    row,
    [
      'employees',
      'employee_names',
      'employeenames',
      'assigned_employees',
      'assignedemployees',
      'incumbents',
      'employee_name',
      'employeename',
      'karyawan'
    ],
    ''
  );

  if (assignedEmployees) {
    const lower = assignedEmployees.toLowerCase();
    if (!['-', 'none', 'vacant', 'kosong', 'null', 'n/a', '[]', '{}'].includes(lower)) {
      if (assignedEmployees.trim().startsWith('[')) {
        try {
          const arr = JSON.parse(assignedEmployees);
          if (Array.isArray(arr)) return arr.filter(Boolean).length;
        } catch (_) {
          // abaikan error parse JSON
        }
      }
      const parts = assignedEmployees
        .split(/[,;\n]+/)
        .map(s => s.trim())
        .filter(Boolean);
      if (parts.length > 0) return parts.length;
    }
  }

  return 0;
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

// Helper menggambar kotak bersudut membulat pada Canvas (untuk Export PDF)
const drawRoundedRect = (ctx, x, y, w, h, r) => {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
};

// Helper memotong teks menjadi beberapa baris sesuai lebar kartu pada Canvas
const wrapCanvasText = (ctx, text, maxWidth, maxLines = 2) => {
  const cleanText = String(text || '-').trim() || '-';
  const words = cleanText.split(/\s+/);
  const lines = [];
  let currentLine = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth) {
      currentLine = testLine;
    } else {
      if (currentLine) {
        lines.push(currentLine);
        if (lines.length === maxLines - 1) {
          const remaining = words.slice(i).join(' ');
          let truncated = remaining;
          while (truncated.length > 0 && ctx.measureText(`${truncated}...`).width > maxWidth) {
            truncated = truncated.slice(0, -1).trim();
          }
          lines.push(truncated.length < remaining.length ? `${truncated}...` : remaining);
          return lines;
        }
        currentLine = word;
      } else {
        let truncated = word;
        while (truncated.length > 0 && ctx.measureText(`${truncated}...`).width > maxWidth) {
          truncated = truncated.slice(0, -1);
        }
        lines.push(`${truncated}...`);
        if (lines.length >= maxLines) return lines;
        currentLine = '';
      }
    }
  }

  if (currentLine && lines.length < maxLines) {
    lines.push(currentLine);
  }
  return lines.length > 0 ? lines : ['-'];
};

// Warna palet Canvas sesuai Job Level
const getCanvasLevelColors = (level) => {
  const l = (level || '').toLowerCase();
  if (l === 'executive' || l.includes('c-level') || l.includes('director') || l.includes('ceo') || l.includes('vp')) {
    return { bg: '#f3e8ff', text: '#6b21a8', border: '#e9d5ff' };
  }
  if (l === 'manager' || (!l.includes('assistant') && (l.includes('head') || l.includes('manager') || l.includes('gm')))) {
    return { bg: '#dbeafe', text: '#1e40af', border: '#bfdbfe' };
  }
  if (l === 'assistant manager' || l.includes('assistant manager')) {
    return { bg: '#e0f2fe', text: '#075985', border: '#bae6fd' };
  }
  if (l === 'supervisor' || l.includes('supervisor') || l.includes('coordinator') || l.includes('senior')) {
    return { bg: '#ccfbf1', text: '#115e59', border: '#99f6e4' };
  }
  return { bg: '#f1f5f9', text: '#334155', border: '#e2e8f0' };
};

// Membungkus gambar JPEG hasil render Canvas menjadi file binary PDF (.pdf) murni tanpa library eksternal
const buildPdfBlobFromJpegDataUrl = (jpegDataUrl, imgWidthPx, imgHeightPx, pdfWidthPt, pdfHeightPt) => {
  const base64Data = jpegDataUrl.split(',')[1];
  const binaryStr = atob(base64Data);
  const jpegBytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    jpegBytes[i] = binaryStr.charCodeAt(i);
  }

  const encoder = new TextEncoder();
  const chunks = [];
  const offsets = {};
  let byteOffset = 0;

  const pushBytes = (uint8) => {
    chunks.push(uint8);
    byteOffset += uint8.byteLength;
  };

  const pushAscii = (str) => {
    pushBytes(encoder.encode(str));
  };

  pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xff, 0xff, 0xff, 0xff, 0x0a]));

  const wStr = pdfWidthPt.toFixed(2);
  const hStr = pdfHeightPt.toFixed(2);

  offsets[1] = byteOffset;
  pushAscii('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets[2] = byteOffset;
  pushAscii('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  offsets[3] = byteOffset;
  pushAscii(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${wStr} ${hStr}] ` +
    `/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  offsets[4] = byteOffset;
  pushAscii(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgWidthPx} /Height ${imgHeightPx} ` +
    `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.byteLength} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushAscii('\nendstream\nendobj\n');

  const contentStreamBytes = encoder.encode(`q\n${wStr} 0 0 ${hStr} 0 0 cm\n/Im0 Do\nQ\n`);
  offsets[5] = byteOffset;
  pushAscii(`5 0 obj\n<< /Length ${contentStreamBytes.byteLength} >>\nstream\n`);
  pushBytes(contentStreamBytes);
  pushAscii('\nendstream\nendobj\n');

  const xrefStart = byteOffset;
  pushAscii('xref\n0 6\n0000000000 65535 f \n');
  for (let id = 1; id <= 5; id++) {
    pushAscii(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }

  pushAscii(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);

  return new Blob(chunks, { type: 'application/pdf' });
};

// Menghitung total seluruh bawahan (langsung + tidak langsung) pada suatu node
const countAllSubordinates = (node) => {
  if (!node.children || node.children.length === 0) return 0;
  return node.children.reduce((acc, child) => acc + 1 + countAllSubordinates(child), 0);
};

// Komponen Node Rekursif Versi Compact untuk Bagan Struktur Organisasi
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
  const reportingDisplay = resolvePositionLabel(node.direct_reporting_line);
  const empCount = node.employee_count || 0;

  return (
    <div className="flex flex-col items-center">
      {/* Kartu Posisi Compact */}
      <div
        onClick={() => onSelectNode(node)}
        title={`${node.job_title} (${node.department})`}
        className={`relative w-44 sm:w-48 bg-white rounded-xl p-2.5 border transition-all duration-150 cursor-pointer shadow-2xs hover:shadow-sm text-left group ${
          isSelected
            ? 'border-blue-600 ring-2 ring-blue-100'
            : 'border-gray-200 hover:border-blue-300'
        }`}
      >
        {/* Top Accent Bar tipis */}
        <div
          className={`absolute top-0 left-0 right-0 h-1 rounded-t-xl ${
            depth === 0
              ? 'bg-indigo-600'
              : depth === 1
              ? 'bg-blue-500'
              : hasChildren
              ? 'bg-teal-500'
              : 'bg-slate-300'
          }`}
        />

        {/* Baris Atas: Structure ID & Job Level */}
        <div className="flex items-center justify-between gap-1 mb-1 mt-0.5">
          <span className="text-[9px] font-mono text-gray-400 truncate max-w-[68px]">
            {node.structureID || '-'}
          </span>
          {node.job_level && node.job_level !== '-' && (
            <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full border leading-tight truncate ${getLevelBadgeStyle(node.job_level)}`}>
              {node.job_level}
            </span>
          )}
        </div>

        {/* Job Title & Department */}
        <h4 className="text-xs font-bold text-gray-900 leading-snug line-clamp-2 group-hover:text-blue-700 transition-colors">
          {node.job_title}
        </h4>
        <p className="text-[10px] font-semibold text-blue-600 uppercase tracking-wide truncate mt-0.5">
          {node.department}
        </p>

        {/* Metadata Badges Compact: Employee Count, Grade & Contract */}
        <div className="flex flex-wrap items-center gap-1 mt-1.5 pt-1.5 border-t border-gray-100 text-[9px]">
          <span
            className={`px-1.5 py-0.2 rounded font-semibold border ${
              empCount > 0
                ? 'bg-indigo-50 text-indigo-800 border-indigo-200/80'
                : 'bg-slate-100 text-slate-500 border-slate-200/80'
            }`}
          >
            {empCount} {t.empLabel}
          </span>
          {node.job_grade && node.job_grade !== '-' && (
            <span className="bg-amber-50 text-amber-800 border border-amber-200/70 px-1.5 py-0.2 rounded font-semibold">
              {node.job_grade}
            </span>
          )}
          {node.contract_type && node.contract_type !== '-' && (
            <span className="bg-emerald-50 text-emerald-800 border border-emerald-200/70 px-1.5 py-0.2 rounded font-medium truncate max-w-[90px]">
              {node.contract_type}
            </span>
          )}
        </div>

        {/* Direct Reporting Line Ringkas (1 baris kecil) */}
        {reportingDisplay && reportingDisplay !== '-' && (
          <div className="mt-1 pt-1 border-t border-dashed border-gray-100 flex items-center gap-1 text-[9px] text-gray-400">
            <span className="truncate">
              {t.reportsTo}: <strong className="text-gray-600 font-semibold">{reportingDisplay}</strong>
            </span>
          </div>
        )}

        {/* Tombol Buka / Tutup Bawahan Compact */}
        {hasChildren && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleNode(node.structureID);
            }}
            className={`mt-1.5 w-full py-1 px-2 rounded-lg border text-[10px] font-semibold flex items-center justify-between transition cursor-pointer ${
              isExpanded
                ? 'bg-blue-50/80 hover:bg-blue-100/80 text-blue-700 border-blue-200'
                : 'bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border-slate-200'
            }`}
          >
            <span className="flex items-center gap-1 truncate">
              <span
                className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 ${
                  isExpanded ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {isExpanded ? '−' : '+'}
              </span>
              <span className="truncate">{isExpanded ? t.hideSubShort : t.showSubShort}</span>
            </span>
            <span className="text-[9px] font-bold px-1.5 rounded-full bg-white/90 border border-current/15 shrink-0">
              {node.children.length}
              {totalSubordinates > node.children.length ? `/${totalSubordinates}` : ''}
            </span>
          </button>
        )}
      </div>

      {/* Garis Penghubung Compact & Anak-anak (Subordinates) saat Terbuka */}
      {hasChildren && isExpanded && (
        <div className="flex flex-col items-center">
          <div className="w-px h-3.5 bg-slate-300" />

          <div className="flex items-start justify-center">
            {node.children.map((child, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === node.children.length - 1;
              const isOnly = node.children.length === 1;

              return (
                <div
                  key={child.structureID || idx}
                  className="relative flex flex-col items-center px-1.5 pt-3.5"
                >
                  {!isOnly && !isFirst && (
                    <div className="absolute top-0 left-0 w-1/2 h-px bg-slate-300" />
                  )}
                  {!isOnly && !isLast && (
                    <div className="absolute top-0 right-0 w-1/2 h-px bg-slate-300" />
                  )}

                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-3.5 bg-slate-300" />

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
  const { isAuthorized: isHRAuthorized, isUserLoaded: isHRUserLoaded, department: userDeptName, currentLang: guardLang } = useRequireHumanResources();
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
    loadingRec: 'Memuat struktur organisasi...',
    title: 'Struktur Organisasi',
    subtitle: 'Hirarki jabatan, lini pelaporan, tanggung jawab, dan kualifikasi posisi',
    btnAdd: 'Tambah Posisi',
    btnExport: 'Export',
    exportPdf: 'Export ke PDF (.pdf)',
    exportCsv: 'Export ke CSV (.csv)',
    exportExcel: 'Export ke Excel (.xls)',
    pdfExportSuccess: 'Bagan struktur organisasi berhasil di-export ke PDF.',
    btnRefresh: 'Muat Ulang',
    btnLoading: 'Memuat...',
    allDepts: 'Semua Departemen',
    allLevels: 'Semua Level Jabatan',
    searchPh: 'Cari jabatan, ID struktur, atau line manager...',
    viewChart: 'Bagan Hirarki',
    viewDept: 'Per Departemen',
    showAllBtn: 'Show All',
    occupiedOnlyBtn: 'Ada Employee',
    empCountBadge: 'Employee',
    empLabel: 'Emp',
    noMatch: 'Tidak ada data struktur organisasi yang cocok.',
    noCompany: 'Company user login belum terdeteksi. Silakan periksa data sesi login Anda.',
    grade: 'Grade',
    reportsTo: 'Atasan',
    showSubShort: 'Bawahan',
    hideSubShort: 'Tutup',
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
    totalPositions: 'Posisi',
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
    exportPdf: 'Export to PDF (.pdf)',
    exportCsv: 'Export to CSV (.csv)',
    exportExcel: 'Export to Excel (.xls)',
    pdfExportSuccess: 'Organisation structure chart exported to PDF.',
    btnRefresh: 'Refresh',
    btnLoading: 'Loading...',
    allDepts: 'All Departments',
    allLevels: 'All Job Levels',
    searchPh: 'Search job title, structure ID, or line manager...',
    viewChart: 'Hierarchy Chart',
    viewDept: 'By Department',
    showAllBtn: 'Show All',
    occupiedOnlyBtn: 'With Employees',
    empCountBadge: 'Employees',
    empLabel: 'Emp',
    noMatch: 'No organisation structure records matched.',
    noCompany: 'Logged-in user company could not be detected. Please check your login session.',
    grade: 'Grade',
    reportsTo: 'Reports to',
    showSubShort: 'Subordinates',
    hideSubShort: 'Collapse',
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
    totalPositions: 'Positions',
    totalDepts: 'Departments',
    zoomIn: 'Zoom In',
    zoomOut: 'Zoom Out',
    resetZoom: 'Reset Zoom',
    saveSuccess: 'New position added successfully.',
    saveError: 'Failed to save position: ',
    reqWarning: 'Job Title and Job Level are required.'
  };

  // Company dikunci ketat sesuai user yang sedang login
  const userLoginCompany = useMemo(
    () =>
      getPropCaseInsensitive(
        currentUser,
        ['company', 'Company', 'Company Name', 'company_name', 'companyName', 'companyuid', 'company_uid', 'org_name', 'organization'],
        ''
      ),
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
  const [showAllStructures, setShowAllStructures] = useState(false); // Default false: sembunyikan struktur kosong tanpa employee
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

  // Fetch data struktur organisasi dari tabel organisation_structure sesuai company user login & hitung employee per posisi
  const fetchStructures = useCallback(async () => {
    setIsLoading(true);
    const targetCompany = userLoginCompany.trim();

    if (!targetCompany) {
      setStructures([]);
      setSampleDbRow(null);
      setIsLoading(false);
      return;
    }

    try {
      let rawData = [];
      let detectedTable = 'organisation_structure';

      for (const tbl of TABLE_ORG) {
        const { data: resData, error } = await supabase.from(tbl).select('*').limit(3000);
        if (!error && Array.isArray(resData) && resData.length > 0) {
          detectedTable = tbl;
          rawData = resData;
          break;
        }
      }

      setActiveTable(detectedTable);

      // Filter ketat hanya baris yang company-nya sama dengan user login
      const companyMatchedRows = rawData.filter((row) => {
        const rowCompany = getPropCaseInsensitive(
          row,
          ['company', 'Company', 'company_name', 'companyName', 'companyuid', 'company_uid'],
          ''
        );
        return isSameCompany(rowCompany, targetCompany);
      });

      setSampleDbRow(companyMatchedRows[0] || rawData[0] || null);

      // Ambil data employee dari tabel employee (jika tersedia) untuk menghitung employee per posisi pada company yang sama
      let employeeRows = [];
      for (const empTbl of TABLE_EMPLOYEES) {
        const { data: empData, error: empError } = await supabase.from(empTbl).select('*').limit(5000);
        if (!empError && Array.isArray(empData) && empData.length > 0) {
          employeeRows = empData.filter((empRow) => {
            const empCompany = getPropCaseInsensitive(
              empRow,
              ['company', 'Company', 'company_name', 'companyName', 'companyuid', 'company_uid'],
              ''
            );
            // Jika kolom company ada pada tabel employee, cocokkan dengan company user login
            if (!empCompany) return true;
            return isSameCompany(empCompany, targetCompany);
          });
          break;
        }
      }

      const formattedBase = companyMatchedRows.map((row) => {
        const structureID = getPropCaseInsensitive(
          row,
          ['structureID', 'structure_id', 'id'],
          generateUniqueStructureId()
        );
        const company = getPropCaseInsensitive(
          row,
          ['company', 'Company', 'company_name', 'companyName'],
          targetCompany
        );
        const job_title = getPropCaseInsensitive(
          row,
          ['job_title', 'job title', 'Job Title', 'position'],
          '-'
        );
        const department = getPropCaseInsensitive(
          row,
          ['department', 'Department', 'dept'],
          'General'
        );
        const rawLevel = getPropCaseInsensitive(
          row,
          ['job_level', 'job level', 'Job Level', 'level'],
          '-'
        );
        const job_level = normalizeJobLevel(rawLevel);
        const job_grade = getPropCaseInsensitive(
          row,
          ['job_grade', 'job grade', 'Job Grade', 'grade'],
          '-'
        );
        const contract_type = getPropCaseInsensitive(
          row,
          ['contract_type', 'contract type', 'Contract Type'],
          '-'
        );
        const key_responsibilities = getPropCaseInsensitive(
          row,
          ['Key Responsibilities', 'key_responsibilities', 'key responsibilities', 'responsibilities'],
          '-'
        );
        const qualifications_experience = getPropCaseInsensitive(
          row,
          ['Qualifications & Experience', 'qualifications_experience', 'qualifications & experience', 'qualifications'],
          '-'
        );
        const direct_reporting_line = getPropCaseInsensitive(
          row,
          ['Direct Reporting Line', 'direct_reporting_line', 'direct reporting line', 'reporting_line', 'parent_id'],
          ''
        );
        const line_manager = getPropCaseInsensitive(
          row,
          ['Line Manager', 'line_manager', 'line manager', 'manager'],
          '-'
        );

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
          inline_emp_count: extractInlineEmployeeCount(row),
          raw: row
        };
      });

      // Hitung jumlah employee per structureID / job_title
      const countById = new Map();
      const countByTitleDept = new Map();
      const countByTitle = new Map();

      employeeRows.forEach((emp) => {
        const statusVal = getPropCaseInsensitive(emp, ['status', 'employment_status', 'employee_status', 'state'], '').toLowerCase();
        if (['inactive', 'resigned', 'terminated', 'nonaktif', 'keluar', 'archived'].includes(statusVal)) {
          return;
        }

        const empStructId = getPropCaseInsensitive(
          emp,
          ['structureID', 'structure_id', 'org_structure_id', 'organisation_structure_id', 'position_id'],
          ''
        ).toLowerCase();

        const empTitle = getPropCaseInsensitive(
          emp,
          ['job_title', 'job title', 'Job Title', 'position', 'role'],
          ''
        ).toLowerCase();

        const empDept = getPropCaseInsensitive(
          emp,
          ['department', 'Department', 'dept'],
          ''
        ).toLowerCase();

        if (empStructId) {
          countById.set(empStructId, (countById.get(empStructId) || 0) + 1);
        } else if (empTitle) {
          if (empDept) {
            const key = `${empTitle}::${empDept}`;
            countByTitleDept.set(key, (countByTitleDept.get(key) || 0) + 1);
          }
          countByTitle.set(empTitle, (countByTitle.get(empTitle) || 0) + 1);
        }
      });

      const formatted = formattedBase.map((item) => {
        const idKey = item.structureID.trim().toLowerCase();
        const titleKey = item.job_title.trim().toLowerCase();
        const deptKey = item.department.trim().toLowerCase();

        let matchedEmpCount = 0;
        if (countById.has(idKey)) {
          matchedEmpCount = countById.get(idKey);
        } else if (countByTitleDept.has(`${titleKey}::${deptKey}`)) {
          matchedEmpCount = countByTitleDept.get(`${titleKey}::${deptKey}`);
        } else if (countByTitle.has(titleKey)) {
          matchedEmpCount = countByTitle.get(titleKey);
        }

        const employee_count = Math.max(matchedEmpCount, item.inline_emp_count || 0);
        return {
          ...item,
          employee_count,
          has_employee: employee_count > 0
        };
      });

      setStructures(formatted);
    } catch (err) {
      console.warn('Gagal mengambil data organisation_structure:', err);
      setStructures([]);
    } finally {
      setIsLoading(false);
    }
  }, [userLoginCompany]);

  // Company terkunci sesuai user login
  const lockedCompanyValue = userLoginCompany;

  // Fetch daftar JOB GRADE dari database salary_structure khusus Company = user login company
  const fetchSalaryJobGrades = useCallback(async () => {
    const targetCompany = userLoginCompany.trim();
    if (!targetCompany) {
      setSalaryGrades([]);
      return;
    }

    try {
      let salaryRows = [];
      for (const tbl of TABLE_SALARY) {
        const { data: resData, error } = await supabase.from(tbl).select('*').limit(3000);
        if (!error && Array.isArray(resData) && resData.length > 0) {
          salaryRows = resData;
          break;
        }
      }

      if (salaryRows.length > 0) {
        const filteredByCompany = salaryRows.filter(row => {
          const rowComp = getPropCaseInsensitive(
            row,
            ['Company', 'company', 'Company Name', 'company_name', 'companyuid', 'company_uid'],
            ''
          );
          return isSameCompany(rowComp, targetCompany);
        });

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
  }, [userLoginCompany]);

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

  // Hitung posisi yang memiliki employee vs total posisi di company user login
  const occupiedStructuresCount = useMemo(
    () => structures.filter(s => s.employee_count > 0).length,
    [structures]
  );

  const visibleByEmployeeRule = useMemo(() => {
    if (showAllStructures) return structures;
    return structures.filter(s => s.employee_count > 0);
  }, [structures, showAllStructures]);

  const departments = useMemo(() => {
    return [...new Set(visibleByEmployeeRule.map(s => s.department))].filter(d => d && d !== '-').sort();
  }, [visibleByEmployeeRule]);

  // Daftar Job Level terurut hirarki
  const jobLevels = useMemo(() => {
    const combined = new Set(STANDARD_JOB_LEVELS);
    visibleByEmployeeRule.forEach(s => {
      const normalized = normalizeJobLevel(s.job_level);
      if (normalized && normalized !== '-' && !TYPO_SUPERVISOR_SET.has(normalized.toLowerCase())) {
        combined.add(normalized);
      }
    });
    return sortJobLevelsHierarchy([...combined]);
  }, [visibleByEmployeeRule]);

  // Deteksi apakah kolom Direct Reporting Line di DB menyimpan structureID atau job_title
  const usesIdReference = useMemo(() => {
    const idSet = new Set(structures.map(s => s.structureID.toLowerCase()));
    const titleSet = new Set(structures.map(s => s.job_title.toLowerCase()));
    let idMatches = 0;
    let titleMatches = 0;

    structures.forEach(s => {
      const drl = (s.direct_reporting_line || '').trim().toLowerCase();
      if (drl && drl !== '-') {
        if (idSet.has(drl)) idMatches++;
        else if (titleSet.has(drl)) titleMatches++;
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

  // Opsi dropdown Direct Reporting Line (mengambil seluruh struktur company user login agar relasi atasan tetap tersedia)
  const reportingLineOptions = useMemo(() => {
    return [...structures].sort((a, b) => {
      const rankDiff = getJobLevelRank(a.job_level) - getJobLevelRank(b.job_level);
      if (rankDiff !== 0) return rankDiff;
      return a.job_title.localeCompare(b.job_title);
    });
  }, [structures]);

  // Opsi dropdown Line Manager: Executive, Manager, dan Assistant Manager
  const lineManagerOptions = useMemo(() => {
    return reportingLineOptions.filter(item => {
      const lvl = normalizeJobLevel(item.job_level).toLowerCase();
      return LINE_MANAGER_ELIGIBLE_LEVELS.has(lvl);
    });
  }, [reportingLineOptions]);

  const getOptionRefValue = useCallback((item) => {
    if (!item) return '';
    return usesIdReference ? item.structureID : item.job_title;
  }, [usesIdReference]);

  // Filter data berdasarkan aturan employee (default hanya yang ada employeenya kecuali Show All aktif), departemen, level, dan pencarian
  const filteredStructures = useMemo(() => {
    return visibleByEmployeeRule.filter(item => {
      if (deptFilter && item.department !== deptFilter) return false;
      if (levelFilter && item.job_level !== levelFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const reportingLabel = resolvePositionLabel(item.direct_reporting_line).toLowerCase();
        const managerLabel = resolvePositionLabel(item.line_manager).toLowerCase();
        const matchTitle = item.job_title.toLowerCase().includes(q);
        const matchId = item.structureID.toLowerCase().includes(q);
        const matchReporting = item.direct_reporting_line.toLowerCase().includes(q) || reportingLabel.includes(q);
        const matchManager = item.line_manager.toLowerCase().includes(q) || managerLabel.includes(q);
        const matchDept = item.department.toLowerCase().includes(q);
        if (!matchTitle && !matchId && !matchReporting && !matchManager && !matchDept) return false;
      }
      return true;
    });
  }, [visibleByEmployeeRule, deptFilter, levelFilter, searchQuery, resolvePositionLabel]);

  // Membangun struktur pohon (Tree Hierarchy) MURNI dari kolom Direct Reporting Line
  const orgTreeRoots = useMemo(() => {
    if (filteredStructures.length === 0) return [];

    const EMPTY_REFS = new Set(['', '-', 'none', 'n/a', 'na', 'null', 'nil', 'top', 'root']);
    const nodeMap = new Map();
    filteredStructures.forEach(item => {
      nodeMap.set(item.structureID.toLowerCase(), { ...item, children: [] });
    });

    const allNodes = [...nodeMap.values()];
    const parentIdTracker = new Map();

    const createsCycle = (childIdLower, candidateParentIdLower) => {
      let cursor = candidateParentIdLower;
      const visited = new Set();
      while (cursor) {
        if (cursor === childIdLower) return true;
        if (visited.has(cursor)) break;
        visited.add(cursor);
        cursor = parentIdTracker.get(cursor);
      }
      return false;
    };

    const roots = [];

    filteredStructures.forEach(item => {
      const selfIdLower = item.structureID.toLowerCase();
      const currentNode = nodeMap.get(selfIdLower);
      const rawParentRef = (item.direct_reporting_line || '').trim();
      const parentRef = rawParentRef.toLowerCase();

      let parentNode = null;

      if (!EMPTY_REFS.has(parentRef) && parentRef !== selfIdLower) {
        if (nodeMap.has(parentRef)) {
          parentNode = nodeMap.get(parentRef);
        }

        if (!parentNode) {
          const strippedRef = parentRef.replace(/\s*\([^)]*\)\s*$/, '').trim();
          const titleMatches = allNodes.filter(cand => {
            if (cand.structureID.toLowerCase() === selfIdLower) return false;
            const candTitle = cand.job_title.trim().toLowerCase();
            const candTitleWithDept = `${candTitle} (${cand.department.trim().toLowerCase()})`;
            return (
              candTitle === parentRef ||
              candTitle === strippedRef ||
              candTitleWithDept === parentRef
            );
          });

          if (titleMatches.length > 0) {
            const sameDeptMatch = titleMatches.find(
              cand => cand.department.trim().toLowerCase() === item.department.trim().toLowerCase()
            );
            parentNode = sameDeptMatch || titleMatches[0];
          }
        }
      }

      if (parentNode && !createsCycle(selfIdLower, parentNode.structureID.toLowerCase())) {
        parentNode.children.push(currentNode);
        parentIdTracker.set(selfIdLower, parentNode.structureID.toLowerCase());
      } else {
        roots.push(currentNode);
      }
    });

    const sortNodesRecursive = (nodes) => {
      nodes.sort((a, b) => {
        const rankDiff = getJobLevelRank(a.job_level) - getJobLevelRank(b.job_level);
        if (rankDiff !== 0) return rankDiff;
        return a.job_title.localeCompare(b.job_title);
      });
      nodes.forEach(n => {
        if (n.children && n.children.length > 0) {
          sortNodesRecursive(n.children);
        }
      });
    };
    sortNodesRecursive(roots);

    return roots;
  }, [filteredStructures]);

  const applyTopTwoLines = useCallback((roots) => {
    const initialExpanded = new Set();
    roots.forEach(root => {
      if (root.children && root.children.length > 0) {
        initialExpanded.add(root.structureID);
      }
    });
    setExpandedIds(initialExpanded);
  }, []);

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

  const handleCollapseAll = useCallback(() => {
    setExpandedIds(new Set());
  }, []);

  const treeMeta = useMemo(() => {
    const ancestorsMap = new Map();
    const descendantsMap = new Map();
    const depthMap = new Map();

    const traverse = (node, depth, ancestors) => {
      const id = node.structureID;
      depthMap.set(id, depth);
      ancestorsMap.set(id, ancestors);

      const desc = [];
      if (node.children && node.children.length > 0) {
        node.children.forEach(child => {
          desc.push(child.structureID);
          const childDesc = traverse(child, depth + 1, [...ancestors, id]);
          desc.push(...childDesc);
        });
      }
      descendantsMap.set(id, desc);
      return desc;
    };

    orgTreeRoots.forEach(root => {
      traverse(root, 0, []);
    });

    return { ancestorsMap, descendantsMap, depthMap };
  }, [orgTreeRoots]);

  const handleToggleNode = useCallback((structureID) => {
    setExpandedIds(prev => {
      const isCurrentlyExpanded = prev.has(structureID);
      const descendants = treeMeta.descendantsMap.get(structureID) || [];

      if (isCurrentlyExpanded) {
        const next = new Set(prev);
        next.delete(structureID);
        descendants.forEach(dId => next.delete(dId));
        return next;
      }

      const nodeDepth = treeMeta.depthMap.get(structureID) ?? 0;
      const ancestors = treeMeta.ancestorsMap.get(structureID) || [];
      const next = new Set();

      if (nodeDepth === 0) {
        next.add(structureID);
      } else {
        prev.forEach(openId => {
          if ((treeMeta.depthMap.get(openId) ?? 0) === 0) {
            next.add(openId);
          }
        });
        ancestors.forEach(aId => next.add(aId));
        next.add(structureID);
      }

      return next;
    });
  }, [treeMeta]);

  useEffect(() => {
    if (searchQuery.trim() !== '') {
      handleExpandAll();
    } else {
      applyTopTwoLines(orgTreeRoots);
    }
  }, [orgTreeRoots, searchQuery, applyTopTwoLines, handleExpandAll]);

  const groupedByDepartment = useMemo(() => {
    const groups = {};
    filteredStructures.forEach(item => {
      const dept = item.department || 'General';
      if (!groups[dept]) groups[dept] = [];
      groups[dept].push(item);
    });
    return groups;
  }, [filteredStructures]);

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

  const handleSavePosition = async (e) => {
    e.preventDefault();
    if (!formData.job_title.trim() || !formData.job_level.trim()) {
      setFormError(t.reqWarning);
      return;
    }

    setIsSaving(true);
    setFormError('');

    const finalUniqueId = formData.structureID.trim() || generateUniqueStructureId(structures);
    const finalCompany = (lockedCompanyValue || '').trim();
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

  const handleExportCSV = () => {
    setShowExportMenu(false);
    if (filteredStructures.length === 0) return;

    const headers = [
      'structureID',
      'company',
      'job_title',
      'department',
      'job_level',
      'employee_count',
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
      escapeCsv(item.employee_count ?? 0),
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
          <td style="border:1px solid #cbd5e1; padding:6px 10px; text-align:center;">${escapeHtml(item.employee_count ?? 0)}</td>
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
              <th style="border:1px solid #1e3a8a; padding:8px 12px;">employee_count</th>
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

  const handleExportPDF = () => {
    setShowExportMenu(false);
    if (orgTreeRoots.length === 0) return;

    const CARD_W = 196;
    const H_GAP = 18;
    const ROOT_GAP = 32;
    const V_CONNECTOR = 32;
    const PAD_X = 40;
    const HEADER_H = 74;
    const PAD_TOP = 28;
    const PAD_BOTTOM = 36;

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');

    const cloneAndMeasure = (node, depth = 0) => {
      mCtx.font = 'bold 11.5px Inter, system-ui, -apple-system, Segoe UI, Arial, sans-serif';
      const titleLines = wrapCanvasText(mCtx, node.job_title, CARD_W - 22, 2);

      const hasBadges = true; // selalu tampilkan badge jumlah employee + grade/contract jika ada
      const managerLabel = resolvePositionLabel(node.direct_reporting_line);
      const hasManager = Boolean(managerLabel && managerLabel !== '-');
      const hasChildren = Boolean(node.children && node.children.length > 0);
      const isOpen = hasChildren && expandedIds.has(node.structureID);
      const totalSub = countAllSubordinates(node);

      let cardH = 12;
      cardH += 18;
      cardH += titleLines.length * 14 + 3;
      cardH += 14;
      if (hasBadges) cardH += 23;
      if (hasManager) cardH += 19;
      if (hasChildren) cardH += 26;
      cardH += 8;

      const measuredChildren = isOpen
        ? node.children.map(ch => cloneAndMeasure(ch, depth + 1))
        : [];

      let subtreeW = CARD_W;
      let subtreeH = cardH;

      if (measuredChildren.length > 0) {
        const childrenTotalW =
          measuredChildren.reduce((acc, c) => acc + c.subtreeW, 0) +
          H_GAP * (measuredChildren.length - 1);
        subtreeW = Math.max(CARD_W, childrenTotalW);
        const maxChildH = Math.max(...measuredChildren.map(c => c.subtreeH));
        subtreeH = cardH + V_CONNECTOR + maxChildH;
      }

      return {
        ...node,
        depth,
        titleLines,
        hasBadges,
        managerLabel,
        hasManager,
        hasChildren,
        isOpen,
        totalSub,
        cardH,
        subtreeW,
        subtreeH,
        measuredChildren,
        cardX: 0,
        cardY: 0,
        centerX: 0
      };
    };

    const measuredRoots = orgTreeRoots.map(r => cloneAndMeasure(r, 0));
    const totalTreesW =
      measuredRoots.reduce((acc, r) => acc + r.subtreeW, 0) +
      ROOT_GAP * Math.max(0, measuredRoots.length - 1);
    const maxTreeH = Math.max(...measuredRoots.map(r => r.subtreeH));

    const logicalW = Math.max(960, Math.ceil(totalTreesW + PAD_X * 2));
    const logicalH = Math.max(540, Math.ceil(HEADER_H + PAD_TOP + maxTreeH + PAD_BOTTOM));

    const assignPositions = (item, leftX, topY) => {
      item.cardX = leftX + (item.subtreeW - CARD_W) / 2;
      item.cardY = topY;
      item.centerX = item.cardX + CARD_W / 2;

      if (item.measuredChildren.length > 0) {
        const childrenTotalW =
          item.measuredChildren.reduce((acc, c) => acc + c.subtreeW, 0) +
          H_GAP * (item.measuredChildren.length - 1);
        let curX = leftX + (item.subtreeW - childrenTotalW) / 2;
        const childY = topY + item.cardH + V_CONNECTOR;

        item.measuredChildren.forEach(ch => {
          assignPositions(ch, curX, childY);
          curX += ch.subtreeW + H_GAP;
        });
      }
    };

    let rootStartX = (logicalW - totalTreesW) / 2;
    const rootStartY = HEADER_H + PAD_TOP;
    measuredRoots.forEach(r => {
      assignPositions(r, rootStartX, rootStartY);
      rootStartX += r.subtreeW + ROOT_GAP;
    });

    const maxCanvasSide = 14000;
    const dpr = Math.max(1, Math.min(2.5, maxCanvasSide / Math.max(logicalW, logicalH)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, logicalW, logicalH);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, logicalW, HEADER_H);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, HEADER_H);
    ctx.lineTo(logicalW, HEADER_H);
    ctx.stroke();

    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 0, logicalW, 4);

    const companyLabel = lockedCompanyValue || '';
    const dateDisplay = new Date().toLocaleDateString(currentLang === 'id' ? 'id-ID' : 'en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 18px Inter, system-ui, -apple-system, Segoe UI, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(
      companyLabel ? `${t.title} — ${companyLabel}` : t.title,
      PAD_X,
      34
    );

    const filterSummaryParts = [`${filteredStructures.length} ${t.totalPositions}`];
    if (deptFilter) filterSummaryParts.push(`${t.department}: ${deptFilter}`);
    if (levelFilter) filterSummaryParts.push(`${t.jobLevel}: ${levelFilter}`);
    filterSummaryParts.push(dateDisplay);

    ctx.fillStyle = '#64748b';
    ctx.font = '500 11px Inter, system-ui, -apple-system, Segoe UI, Arial, sans-serif';
    ctx.fillText(filterSummaryParts.join('  •  '), PAD_X, 54);

    const legendItems = [
      { label: 'Executive', bg: '#f3e8ff', text: '#6b21a8', border: '#e9d5ff' },
      { label: 'Manager', bg: '#dbeafe', text: '#1e40af', border: '#bfdbfe' },
      { label: 'Asst. Manager', bg: '#e0f2fe', text: '#075985', border: '#bae6fd' },
      { label: 'Supervisor', bg: '#ccfbf1', text: '#115e59', border: '#99f6e4' },
      { label: 'Staff', bg: '#f1f5f9', text: '#334155', border: '#e2e8f0' }
    ];
    ctx.font = 'bold 9.5px Inter, system-ui, -apple-system, Segoe UI, Arial, sans-serif';
    let legendRightX = logicalW - PAD_X;
    for (let i = legendItems.length - 1; i >= 0; i--) {
      const lg = legendItems[i];
      const pillW = ctx.measureText(lg.label).width + 16;
      const pillX = legendRightX - pillW;
      const pillY = 28;
      if (pillX > PAD_X + 360) {
        drawRoundedRect(ctx, pillX, pillY, pillW, 18, 9);
        ctx.fillStyle = lg.bg;
        ctx.fill();
        ctx.strokeStyle = lg.border;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = lg.text;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lg.label, pillX + pillW / 2, pillY + 9.5);
        legendRightX = pillX - 6;
      }
    }

    const drawConnectors = (item) => {
      if (item.measuredChildren.length > 0) {
        const startY = item.cardY + item.cardH;
        const midY = startY + V_CONNECTOR / 2;
        const endY = startY + V_CONNECTOR;

        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.4;

        ctx.beginPath();
        ctx.moveTo(item.centerX, startY);
        ctx.lineTo(item.centerX, midY);
        ctx.stroke();

        if (item.measuredChildren.length > 1) {
          const firstX = item.measuredChildren[0].centerX;
          const lastX = item.measuredChildren[item.measuredChildren.length - 1].centerX;
          ctx.beginPath();
          ctx.moveTo(firstX, midY);
          ctx.lineTo(lastX, midY);
          ctx.stroke();
        }

        item.measuredChildren.forEach(ch => {
          ctx.beginPath();
          ctx.moveTo(ch.centerX, midY);
          ctx.lineTo(ch.centerX, endY);
          ctx.stroke();
          drawConnectors(ch);
        });
      }
    };
    measuredRoots.forEach(drawConnectors);

    const truncateSingleLine = (text, maxW) => {
      const raw = String(text || '');
      if (ctx.measureText(raw).width <= maxW) return raw;
      let s = raw;
      while (s.length > 0 && ctx.measureText(`${s}...`).width > maxW) {
        s = s.slice(0, -1);
      }
      return `${s}...`;
    };

    const drawNodeCard = (item) => {
      const x = item.cardX;
      const y = item.cardY;
      const w = CARD_W;
      const h = item.cardH;

      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.06)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;
      drawRoundedRect(ctx, x, y, w, h, 11);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();

      ctx.save();
      drawRoundedRect(ctx, x, y, w, h, 11);
      ctx.clip();
      ctx.fillStyle =
        item.depth === 0
          ? '#4f46e5'
          : item.depth === 1
          ? '#3b82f6'
          : item.hasChildren
          ? '#14b8a6'
          : '#cbd5e1';
      ctx.fillRect(x, y, w, 4);
      ctx.restore();

      drawRoundedRect(ctx, x, y, w, h, 11);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.stroke();

      let curY = y + 12;

      ctx.font = '600 8.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(truncateSingleLine(item.structureID || '-', 68), x + 10, curY + 6);

      if (item.job_level && item.job_level !== '-') {
        const lvlColors = getCanvasLevelColors(item.job_level);
        ctx.font = 'bold 8.5px Inter, system-ui, -apple-system, Segoe UI, Arial, sans-serif';
        const lvlLabel = truncateSingleLine(item.job_level, 96);
        const pillW = ctx.measureText(lvlLabel).width + 12;
        const pillX = x + w - 10 - pillW;
        drawRoundedRect(ctx, pillX, curY - 1, pillW, 14, 7);
        ctx.fillStyle = lvlColors.bg;
        ctx.fill();
        ctx.strokeStyle = lvlColors.border;
        ctx.lineWidth = 0.8;
        ctx.stroke();

        ctx.fillStyle = lvlColors.text;
        ctx.textAlign = 'center';
        ctx.fillText(lvlLabel, pillX + pillW / 2, curY + 6.5);
      }

      curY += 18;

      ctx.font = 'bold 11.5px Inter, system-ui, -apple-system, Segoe UI, Arial, sans-serif';
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      item.titleLines.forEach(line => {
        ctx.fillText(line, x + 10, curY);
        curY += 14;
      });
      curY += 2;

      ctx.font = 'bold 9.5px Inter, system-ui, -apple-system, Segoe UI, Arial, sans-serif';
      ctx.fillStyle = '#2563eb';
      ctx.fillText(
        truncateSingleLine(String(item.department || '').toUpperCase(), w - 20),
        x + 10,
        curY
      );
      curY += 15;

      if (item.hasBadges) {
        ctx.strokeStyle = '#f1f5f9';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 10, curY);
        ctx.lineTo(x + w - 10, curY);
        ctx.stroke();
        curY += 5;

        let badgeX = x + 10;
        ctx.font = 'bold 8.5px Inter, system-ui, -apple-system, Segoe UI, Arial, sans-serif';
        ctx.textBaseline = 'middle';

        const empText = `${item.employee_count ?? 0} ${t.empLabel}`;
        const eW = ctx.measureText(empText).width + 10;
        drawRoundedRect(ctx, badgeX, curY, eW, 14, 4);
        ctx.fillStyle = '#eef2ff';
        ctx.fill();
        ctx.strokeStyle = '#c7d2fe';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.fillStyle = '#3730a3';
        ctx.textAlign = 'center';
        ctx.fillText(empText, badgeX + eW / 2, curY + 7.5);
        badgeX += eW + 5;

        if (item.job_grade && item.job_grade !== '-') {
          const maxGradeW = Math.max(36, x + w - 10 - badgeX - 10);
          const gText = truncateSingleLine(item.job_grade, maxGradeW);
          const gW = ctx.measureText(gText).width + 10;
          if (badgeX + gW <= x + w - 10) {
            drawRoundedRect(ctx, badgeX, curY, gW, 14, 4);
            ctx.fillStyle = '#fffbeb';
            ctx.fill();
            ctx.strokeStyle = '#fde68a';
            ctx.lineWidth = 0.8;
            ctx.stroke();

            ctx.fillStyle = '#92400e';
            ctx.textAlign = 'center';
            ctx.fillText(gText, badgeX + gW / 2, curY + 7.5);
            badgeX += gW + 5;
          }
        }

        if (item.contract_type && item.contract_type !== '-') {
          const maxContractW = Math.max(36, x + w - 10 - badgeX - 10);
          const cText = truncateSingleLine(item.contract_type, maxContractW);
          const cW = ctx.measureText(cText).width + 10;
          if (badgeX + cW <= x + w - 10) {
            drawRoundedRect(ctx, badgeX, curY, cW, 14, 4);
            ctx.fillStyle = '#ecfdf5';
            ctx.fill();
            ctx.strokeStyle = '#a7f3d0';
            ctx.lineWidth = 0.8;
            ctx.stroke();

            ctx.fillStyle = '#065f46';
            ctx.textAlign = 'center';
            ctx.fillText(cText, badgeX + cW / 2, curY + 7.5);
          }
        }

        curY += 18;
      }

      if (item.hasManager) {
        ctx.save();
        ctx.setLineDash([2, 2]);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x + 10, curY);
        ctx.lineTo(x + w - 10, curY);
        ctx.stroke();
        ctx.restore();
        curY += 5;

        ctx.font = '500 8.5px Inter, system-ui, -apple-system, Segoe UI, Arial, sans-serif';
        ctx.fillStyle = '#64748b';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        const mgrLine = truncateSingleLine(`${t.reportsTo}: ${item.managerLabel}`, w - 20);
        ctx.fillText(mgrLine, x + 10, curY);
        curY += 14;
      }

      if (item.hasChildren) {
        curY += 2;
        const barH = 18;
        drawRoundedRect(ctx, x + 10, curY, w - 20, barH, 6);
        ctx.fillStyle = item.isOpen ? '#eff6ff' : '#f8fafc';
        ctx.fill();
        ctx.strokeStyle = item.isOpen ? '#bfdbfe' : '#e2e8f0';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        ctx.font = 'bold 8.5px Inter, system-ui, -apple-system, Segoe UI, Arial, sans-serif';
        ctx.fillStyle = item.isOpen ? '#1d4ed8' : '#475569';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const statusSymbol = item.isOpen ? '−' : '+';
        ctx.fillText(`${statusSymbol} ${t.showSubShort}`, x + 16, curY + barH / 2 + 0.5);

        const countText =
          item.totalSub > item.children.length
            ? `${item.children.length}/${item.totalSub}`
            : `${item.children.length}`;
        ctx.textAlign = 'right';
        ctx.fillText(countText, x + w - 16, curY + barH / 2 + 0.5);
      }

      item.measuredChildren.forEach(drawNodeCard);
    };

    measuredRoots.forEach(drawNodeCard);

    let pdfW = logicalW * 0.75;
    let pdfH = logicalH * 0.75;
    const maxPdfPt = 13800;
    if (pdfW > maxPdfPt || pdfH > maxPdfPt) {
      const ratio = maxPdfPt / Math.max(pdfW, pdfH);
      pdfW *= ratio;
      pdfH *= ratio;
    }

    const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.95);
    const pdfBlob = buildPdfBlobFromJpegDataUrl(
      jpegDataUrl,
      canvas.width,
      canvas.height,
      pdfW,
      pdfH
    );

    const url = URL.createObjectURL(pdfBlob);
    const link = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `organisation_structure_chart_${dateStr}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setToastMsg(t.pdfExportSuccess);
    setTimeout(() => setToastMsg(''), 3000);
  };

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
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-3 sm:p-5 relative">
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
          <svg className="animate-spin h-7 w-7 text-blue-600 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span className="text-xs font-semibold text-blue-600">{t.loadingRec}</span>
        </div>
      )}

      {/* Header Compact */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pb-3 border-b border-gray-100 mb-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-gray-900 leading-tight">
              {t.title}
            </h3>
            <span className="bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold px-2 py-0.5 rounded-full">
              {filteredStructures.length} {t.totalPositions}
            </span>
            {lockedCompanyValue && (
              <span className="bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                {lockedCompanyValue}
              </span>
            )}
          </div>
          <p className="text-[11px] text-gray-500 mt-0.5">
            {t.subtitle}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 self-start lg:self-auto">
          <div className="flex bg-slate-100 rounded-xl p-0.5 border border-slate-200/60">
            <button
              type="button"
              onClick={() => setViewMode('chart')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === 'chart'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.viewChart}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('department')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === 'department'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.viewDept}
            </button>
          </div>

          {/* Tombol Show All / Occupied Only */}
          <button
            type="button"
            onClick={() => setShowAllStructures(prev => !prev)}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition flex items-center gap-1.5 cursor-pointer active:scale-95 ${
              showAllStructures
                ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600 shadow-2xs'
                : 'bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200 shadow-2xs'
            }`}
            title={showAllStructures ? t.occupiedOnlyBtn : t.showAllBtn}
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {showAllStructures ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
            <span>{showAllStructures ? t.occupiedOnlyBtn : t.showAllBtn}</span>
            <span
              className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                showAllStructures
                  ? 'bg-white/20 text-white'
                  : 'bg-indigo-100 text-indigo-800'
              }`}
            >
              {occupiedStructuresCount}/{structures.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenAddModal(null)}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
            </svg>
            <span>{t.btnAdd}</span>
          </button>

          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setShowExportMenu(prev => !prev)}
              disabled={filteredStructures.length === 0}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              <span>{t.btnExport}</span>
              <svg className={`w-3 h-3 transition-transform ${showExportMenu ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {showExportMenu && (
              <div className="absolute right-0 mt-1.5 w-52 bg-white rounded-xl shadow-lg border border-gray-200 py-1.5 z-30">
                <button
                  type="button"
                  onClick={handleExportPDF}
                  className="w-full px-3.5 py-2 text-left text-xs font-semibold text-gray-700 hover:bg-rose-50 hover:text-rose-700 flex items-center gap-2 transition cursor-pointer"
                >
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  <span>{t.exportPdf}</span>
                </button>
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

          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={isLoading}
            className="px-2.5 py-1.5 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-semibold transition flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95 disabled:opacity-50"
            title={t.btnRefresh}
          >
            <svg className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-blue-600' : 'text-gray-500'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span className="hidden sm:inline">{isLoading ? t.btnLoading : t.btnRefresh}</span>
          </button>
        </div>
      </div>

      {/* Filter Bar Compact */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3.5">
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 outline-none text-gray-700 shadow-2xs cursor-pointer"
        >
          <option value="">{t.allDepts}</option>
          {departments.map(d => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>

        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          className="w-full px-3 py-1.5 bg-white border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 outline-none text-gray-700 shadow-2xs cursor-pointer"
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
          className="w-full px-3 py-1.5 border border-gray-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 outline-none shadow-2xs"
        />
      </div>

      {/* Empty State */}
      {filteredStructures.length === 0 && !isLoading ? (
        <div className="p-8 text-center text-gray-400 text-xs border border-dashed border-gray-200 rounded-2xl italic space-y-2">
          <p>{!lockedCompanyValue ? t.noCompany : t.noMatch}</p>
          {!showAllStructures && structures.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAllStructures(true)}
              className="not-italic px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-semibold transition cursor-pointer"
            >
              {t.showAllBtn} ({structures.length})
            </button>
          )}
        </div>
      ) : viewMode === 'chart' ? (
        /* VIEW MODE 1: COMPACT HIERARCHY ORG CHART */
        <div className="relative border border-gray-200/80 rounded-xl bg-slate-50/60 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-white/90 backdrop-blur-xs border-b border-gray-200/80">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => applyTopTwoLines(orgTreeRoots)}
                className="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-semibold transition cursor-pointer"
              >
                {t.top2Lines}
              </button>
              <button
                type="button"
                onClick={handleExpandAll}
                className="px-2 py-1 rounded-lg bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 text-[11px] font-semibold transition cursor-pointer"
              >
                {t.expandAll}
              </button>
              <button
                type="button"
                onClick={handleCollapseAll}
                className="px-2 py-1 rounded-lg bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 text-[11px] font-semibold transition cursor-pointer"
              >
                {t.collapseAll}
              </button>
            </div>

            <div className="flex items-center gap-0.5 bg-slate-50 border border-gray-200 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setZoomLevel(z => Math.max(0.4, +(z - 0.1).toFixed(1)))}
                className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-white text-gray-700 text-xs font-bold cursor-pointer"
                title={t.zoomOut}
              >
                −
              </button>
              <span className="text-[10px] font-mono font-semibold text-gray-600 px-1.5">
                {Math.round(zoomLevel * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoomLevel(z => Math.min(1.3, +(z + 0.1).toFixed(1)))}
                className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-white text-gray-700 text-xs font-bold cursor-pointer"
                title={t.zoomIn}
              >
                +
              </button>
              {zoomLevel !== 1 && (
                <button
                  type="button"
                  onClick={() => setZoomLevel(1)}
                  className="px-1.5 h-6 flex items-center justify-center rounded-md hover:bg-white text-[10px] font-semibold text-blue-600 cursor-pointer"
                  title={t.resetZoom}
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto p-4 sm:p-5 min-h-[280px]">
            <div
              style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'top center' }}
              className="transition-transform duration-200 inline-flex flex-col items-center min-w-full"
            >
              <div className="flex flex-wrap justify-center gap-4">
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
        /* VIEW MODE 2: COMPACT GROUPED BY DEPARTMENT */
        <div className="space-y-4">
          {Object.entries(groupedByDepartment).sort(([a], [b]) => a.localeCompare(b)).map(([dept, items]) => {
            const sortedDeptItems = [...items].sort((a, b) => getJobLevelRank(a.job_level) - getJobLevelRank(b.job_level));
            return (
              <div key={dept} className="border border-gray-200 rounded-xl overflow-hidden bg-slate-50/40">
                <div className="bg-slate-100/80 px-3.5 py-2 border-b border-gray-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-600" />
                    <h4 className="font-bold text-gray-900 text-xs sm:text-sm">{dept}</h4>
                  </div>
                  <span className="text-[10px] font-bold text-gray-600 bg-white px-2 py-0.5 rounded-full border border-gray-200">
                    {sortedDeptItems.length} {t.totalPositions}
                  </span>
                </div>

                <div className="p-3 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                  {sortedDeptItems.map((item, idx) => {
                    const managerDisplay = resolvePositionLabel(item.direct_reporting_line);
                    return (
                      <div
                        key={item.structureID || idx}
                        onClick={() => setSelectedNode(item)}
                        className={`bg-white rounded-xl p-3 border transition cursor-pointer hover:shadow-sm ${
                          selectedNode?.structureID === item.structureID
                            ? 'border-blue-600 ring-2 ring-blue-100'
                            : 'border-gray-200 hover:border-blue-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5 mb-1.5">
                          <span className="text-[9px] font-mono text-gray-400 truncate max-w-[75px]">
                            {item.structureID}
                          </span>
                          {item.job_level !== '-' && (
                            <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full border truncate ${getLevelBadgeStyle(item.job_level)}`}>
                              {item.job_level}
                            </span>
                          )}
                        </div>

                        <h5 className="text-xs font-bold text-gray-900 line-clamp-2 leading-snug">{item.job_title}</h5>

                        <div className="flex flex-wrap gap-1 mt-1.5 text-[9px]">
                          <span
                            className={`px-1.5 py-0.2 rounded font-semibold border ${
                              (item.employee_count || 0) > 0
                                ? 'bg-indigo-50 text-indigo-800 border-indigo-200/80'
                                : 'bg-slate-100 text-slate-500 border-slate-200/80'
                            }`}
                          >
                            {item.employee_count || 0} {t.empLabel}
                          </span>
                          {item.job_grade !== '-' && (
                            <span className="bg-amber-50 text-amber-800 border border-amber-200/70 px-1.5 py-0.2 rounded font-semibold">
                              {item.job_grade}
                            </span>
                          )}
                          {item.contract_type !== '-' && (
                            <span className="bg-emerald-50 text-emerald-800 border border-emerald-200/70 px-1.5 py-0.2 rounded font-medium">
                              {item.contract_type}
                            </span>
                          )}
                        </div>

                        {managerDisplay !== '-' && (
                          <p className="mt-2 pt-1.5 border-t border-gray-100 text-[9px] text-gray-400 truncate">
                            {t.reportsTo}: <strong className="text-gray-600">{managerDisplay}</strong>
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

            <form onSubmit={handleSavePosition} className="p-5 overflow-y-auto space-y-4">
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    {t.structureId}
                  </label>
                  <input
                    type="text"
                    readOnly
                    disabled
                    value={formData.structureID}
                    className="w-full px-3 py-2 bg-slate-100 border border-gray-200 rounded-xl text-xs sm:text-sm text-gray-500 font-mono cursor-not-allowed select-none"
                  />
                </div>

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

      {/* Modal Detail Posisi */}
      {selectedNode && (
        <div
          onClick={() => setSelectedNode(null)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-xl border border-gray-200 max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden"
          >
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

            <div className="p-5 overflow-y-auto space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl border border-gray-100 text-xs">
                <div>
                  <span className="text-gray-400 block mb-0.5">{t.empCountBadge}</span>
                  <span className="font-bold text-gray-800">{selectedNode.employee_count ?? 0}</span>
                </div>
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
                <div>
                  <span className="text-gray-400 block mb-0.5">{t.directReportingLine}</span>
                  <span className="font-bold text-gray-800">
                    {resolvePositionLabel(selectedNode.direct_reporting_line)}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block mb-0.5">{t.lineManager}</span>
                  <span className="font-bold text-gray-800">
                    {resolvePositionLabel(selectedNode.line_manager)}
                  </span>
                </div>
              </div>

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