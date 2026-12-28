import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Menu,
  Search,
  Download,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Loader,
  X,
} from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import SidebarDosen from '../../components/sidebar/SidebarDosen';
import SKTAModal from '../../components/dosen/mahasiswabimbingan/SKTAModal';
import { STATUS_CONFIG } from '../../components/dosen/mahasiswabimbingan/StatusConfig';
import FooterDosen from '../../components/common/FooterDosen';
import { getStudyPrograms, getMahasiswaBimbingan } from '../../service/api';
import '../../components/dosen/mahasiswabimbingan/mahasiswabimbingan.css';

const DEFAULT_SORT_BY = 'newest';
const PAGE_LIMIT = 10;
const MOBILE_MEDIA_QUERY = '(max-width: 991.98px)';

const STEP_DEFINITIONS = [
  { label: 'SKTA', field: 'statusSk', emptyValue: 'SK Belum Terbit' },
  { label: 'Sidang', field: 'statusRegistrasi', emptyValue: 'Menunggu Pendaftaran' },
  { label: 'Yudisium', field: 'statusYudisium', emptyValue: 'Belum Daftar' },
];

const getIsMobileViewport = () =>
  typeof window !== 'undefined' ? window.matchMedia(MOBILE_MEDIA_QUERY).matches : false;

const getCurrentStatus = (item) => {
  for (let i = STEP_DEFINITIONS.length - 1; i >= 0; i -= 1) {
    const step = STEP_DEFINITIONS[i];
    const value = item[step.field];
    if (value && value !== step.emptyValue) {
      return { label: step.label, value };
    }
  }
  const firstStep = STEP_DEFINITIONS[0];
  return { label: firstStep.label, value: item[firstStep.field] || firstStep.emptyValue };
};

const getInitials = (name = '') => {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return 'M';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

const escapeCsvValue = (val) => {
  if (val === null || val === undefined) return '';
  const str = String(val);
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

const MahasiswaBimbingan = () => {
  const [isMobile, setIsMobile] = useState(getIsMobileViewport);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarHidden, setIsDesktopSidebarHidden] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedProdi, setSelectedProdi] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [students, setStudents] = useState([]);
  const [paginationMeta, setPaginationMeta] = useState({
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    totalPages: 1,
  });
  const [isLoadingStudents, setIsLoadingStudents] = useState(true);
  const [studentsError, setStudentsError] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const [studyPrograms, setStudyPrograms] = useState([]);
  const [prodiFetchError, setProdiFetchError] = useState(false);
  const [isLoadingProdi, setIsLoadingProdi] = useState(true);
  const [skModalStudent, setSkModalStudent] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const mountedRef = useRef(true);
  const prodiReqIdRef = useRef(0);
  const studentReqIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia(MOBILE_MEDIA_QUERY);
    const handleViewportChange = (event) => {
      setIsMobile(event.matches);
      if (!event.matches) {
        setIsMobileSidebarOpen(false);
      }
    };
    mediaQuery.addEventListener('change', handleViewportChange);
    return () => mediaQuery.removeEventListener('change', handleViewportChange);
  }, []);

  useEffect(() => {
    if (!skModalStudent && !(isMobile && isMobileSidebarOpen)) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (skModalStudent) {
        setSkModalStudent(null);
      } else if (isMobile && isMobileSidebarOpen) {
        setIsMobileSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [skModalStudent, isMobile, isMobileSidebarOpen]);

  const handleToggleSidebar = () => {
    if (isMobile) {
      setIsMobileSidebarOpen((prev) => !prev);
    } else {
      setIsDesktopSidebarHidden((prev) => !prev);
    }
  };

  const fetchStudyPrograms = useCallback(async () => {
    const reqId = ++prodiReqIdRef.current;
    setIsLoadingProdi(true);
    setProdiFetchError(false);

    try {
      const data = await getStudyPrograms();
      if (!mountedRef.current || reqId !== prodiReqIdRef.current) return;
      const prodiList = Array.isArray(data) ? data : data?.data || [];
      setStudyPrograms(prodiList);
      setProdiFetchError(false);
    } catch {
      if (!mountedRef.current || reqId !== prodiReqIdRef.current) return;
      setStudyPrograms([]);
      setProdiFetchError(true);
    } finally {
      if (mountedRef.current && reqId === prodiReqIdRef.current) {
        setIsLoadingProdi(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchStudyPrograms();
  }, [fetchStudyPrograms]);

  useEffect(() => {
    if (searchQuery === debouncedSearch) return undefined;
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setCurrentPage(1);
    }, 300);

    return () => clearTimeout(handler);
  }, [searchQuery, debouncedSearch]);

  const fetchMahasiswaBimbingan = useCallback(async () => {
    const reqId = ++studentReqIdRef.current;
    setIsLoadingStudents(true);
    setStudentsError(null);

    try {
      const response = await getMahasiswaBimbingan({
        search: debouncedSearch,
        studyProgramId: selectedProdi,
        sortBy: DEFAULT_SORT_BY,
        page: currentPage,
        limit: PAGE_LIMIT,
      });

      if (!mountedRef.current || reqId !== studentReqIdRef.current) return;

      const dataList = Array.isArray(response?.data) ? response.data : [];
      setStudents(dataList);

      if (response?.pagination) {
        setPaginationMeta(response.pagination);
      } else {
        setPaginationMeta({
          page: currentPage,
          limit: PAGE_LIMIT,
          total: dataList.length,
          totalPages: Math.max(1, Math.ceil(dataList.length / PAGE_LIMIT)),
        });
      }
    } catch (err) {
      if (!mountedRef.current || reqId !== studentReqIdRef.current) return;
      setStudents([]);
      setStudentsError(
        err.response?.data?.message || 'Gagal memuat data mahasiswa bimbingan. Silakan coba lagi.',
      );
    } finally {
      if (mountedRef.current && reqId === studentReqIdRef.current) {
        setIsLoadingStudents(false);
      }
    }
  }, [debouncedSearch, selectedProdi, currentPage]);

  useEffect(() => {
    fetchMahasiswaBimbingan();
  }, [fetchMahasiswaBimbingan]);

  const handleProdiChange = (e) => {
    setSelectedProdi(e.target.value);
    setCurrentPage(1);
  };

  const handleExportData = async () => {
    setIsExporting(true);
    setFeedback(null);

    try {
      const response = await getMahasiswaBimbingan({
        search: debouncedSearch,
        studyProgramId: selectedProdi,
        sortBy: DEFAULT_SORT_BY,
        limit: 'all',
      });

      const allData = Array.isArray(response?.data) ? response.data : students;

      if (allData.length === 0) {
        setFeedback({
          type: 'warning',
          message: 'Tidak ada data mahasiswa bimbingan untuk diunduh.',
        });
        return;
      }

      const headers = ['No', 'NIM', 'Nama Mahasiswa', 'Program Studi', 'Judul Tugas Akhir', 'Status SK'];
      const rows = allData.map((item, idx) => {
        const mhs = item.mahasiswa || {};
        return [
          idx + 1,
          mhs.nim || '-',
          mhs.name || '-',
          mhs.studyProgram?.name || '-',
          item.judulTugasAkhirIndonesia || item.judulTugasAkhirInggris || '-',
          item.status || 'SK Belum Terbit',
        ]
          .map(escapeCsvValue)
          .join(',');
      });

      const csvContent = [headers.join(','), ...rows].join('\n');
      const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;

      let dosenName = 'Dosen';
      try {
        const userObj = JSON.parse(localStorage.getItem('simta_user') || '{}');
        if (userObj.name) dosenName = userObj.name.replace(/[^a-zA-Z0-9]/g, '_');
      } catch {
        dosenName = 'Dosen';
      }

      const dateStr = new Date().toISOString().slice(0, 10);
      link.download = `Mahasiswa_Bimbingan_${dosenName}_${dateStr}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      if (mountedRef.current) {
        setFeedback({
          type: 'error',
          message: 'Gagal mengunduh data mahasiswa bimbingan. Silakan coba lagi.',
        });
      }
    } finally {
      if (mountedRef.current) setIsExporting(false);
    }
  };

  const numericLimit = Number(paginationMeta.limit) || PAGE_LIMIT;
  const startIndex = paginationMeta.total > 0 ? (paginationMeta.page - 1) * numericLimit + 1 : 0;
  const endIndex = Math.min(paginationMeta.page * numericLimit, paginationMeta.total);

  const getPageNumbers = () => {
    const totalPages = Math.max(1, Number(paginationMeta.totalPages) || 1);
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);

    const pages = [];
    if (currentPage <= 4) {
      for (let i = 1; i <= 5; i += 1) pages.push(i);
      pages.push('...');
      pages.push(totalPages);
    } else if (currentPage >= totalPages - 3) {
      pages.push(1);
      pages.push('...');
      for (let i = totalPages - 4; i <= totalPages; i += 1) pages.push(i);
    } else {
      pages.push(1);
      pages.push('...');
      pages.push(currentPage - 1);
      pages.push(currentPage);
      pages.push(currentPage + 1);
      pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  };

  const isSidebarExpanded = isMobile ? isMobileSidebarOpen : !isDesktopSidebarHidden;

  return (
    <div
      className={`mb-layout ${
        !isMobile && isDesktopSidebarHidden ? 'mb-sidebar-hidden' : ''
      }`}
    >
      <SidebarDosen
        isOpen={isMobile ? isMobileSidebarOpen : false}
        onClose={() => setIsMobileSidebarOpen(false)}
      />

      <div className="mb-main">
        <header className="mb-topbar">
          <button
            type="button"
            className="mb-burger-btn"
            onClick={handleToggleSidebar}
            aria-label={isSidebarExpanded ? 'Sembunyikan menu navigasi' : 'Tampilkan menu navigasi'}
            aria-expanded={isSidebarExpanded}
          >
            <Menu size={18} strokeWidth={2.4} />
          </button>
          <h1 className="mb-topbar-title">Mahasiswa Bimbingan</h1>
        </header>

        <main className="mb-content">
          <div className="mb-container">
            <div className="mb-page-header">
              <div className="mb-page-header-text">
                <h2 className="mb-page-title">Progres Mahasiswa Bimbingan</h2>
                <p className="mb-page-desc">
                  Pantau pendaftaran tugas akhir mahasiswa bimbingan, status SK TA, dan kelengkapan berkas.
                </p>
              </div>

              <div className="mb-page-header-actions">
                <button
                  type="button"
                  onClick={handleExportData}
                  disabled={isExporting}
                  className="mb-btn-export"
                >
                  <Download size={14} />
                  <span>{isExporting ? 'Mengunduh...' : 'Unduh Data'}</span>
                </button>
              </div>
            </div>

            {feedback && (
              <div className={`mb-alert-banner mb-alert-banner--${feedback.type}`} role="alert">
                <div className="mb-alert-content">
                  <AlertCircle size={15} />
                  <span>{feedback.message}</span>
                </div>
                <button
                  type="button"
                  className="mb-alert-close"
                  onClick={() => setFeedback(null)}
                  aria-label="Tutup pemberitahuan"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            <div className="mb-filter-container">
              <div className="mb-filter-search-wrap">
                <Search size={14} className="mb-filter-search-icon" />
                <input
                  type="text"
                  placeholder="Cari nama atau NIM mahasiswa..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="mb-filter-search-input"
                  aria-label="Cari nama atau NIM mahasiswa"
                />
              </div>

              <div className="mb-filter-select-wrap">
                <select
                  value={selectedProdi}
                  onChange={handleProdiChange}
                  disabled={isLoadingProdi || prodiFetchError}
                  className={`mb-filter-select ${prodiFetchError ? 'has-error' : ''}`}
                  aria-label="Filter berdasarkan program studi"
                >
                  {isLoadingProdi ? (
                    <option value="">Memuat prodi...</option>
                  ) : prodiFetchError ? (
                    <option value="">Gagal memuat program studi</option>
                  ) : (
                    <>
                      <option value="">Semua Prodi</option>
                      {studyPrograms.map((prodi) => (
                        <option key={prodi.id} value={prodi.id}>
                          {prodi.name}
                        </option>
                      ))}
                    </>
                  )}
                </select>

                {prodiFetchError && (
                  <div className="mb-filter-error-text">
                    <span>Gagal memuat data program studi.</span>{' '}
                    <button
                      type="button"
                      className="mb-filter-retry-link"
                      onClick={fetchStudyPrograms}
                    >
                      Muat ulang
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="mb-table-card">
              <div className="mb-table-wrap">
                <table className="mb-table">
                  <thead>
                    <tr>
                      <th className="mb-table-th col-num">NO</th>
                      <th className="mb-table-th col-student">MAHASISWA</th>
                      <th className="mb-table-th col-thesis">JUDUL TUGAS AKHIR</th>
                      <th className="mb-table-th col-prodi">PRODI</th>
                      <th className="mb-table-th col-status">STATUS</th>
                      <th className="mb-table-th col-actions">ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoadingStudents ? (
                      <tr className="mb-state-row">
                        <td colSpan={6}>
                          <div className="mb-loading-state">
                            <Loader size={18} className="mb-spinner" />
                            <span className="mb-loading-text">Memuat data mahasiswa bimbingan...</span>
                          </div>
                        </td>
                      </tr>
                    ) : studentsError ? (
                      <tr className="mb-state-row">
                        <td colSpan={6}>
                          <div className="mb-empty-state">
                            <AlertCircle size={20} className="mb-empty-icon mb-empty-icon--error" />
                            <div className="mb-empty-title mb-empty-title-error">
                              Gagal Memuat Data
                            </div>
                            <div className="mb-empty-desc mb-empty-desc-error">
                              {typeof studentsError === 'string'
                                ? studentsError
                                : 'Terjadi kesalahan saat memuat data mahasiswa bimbingan.'}
                            </div>
                            <button
                              type="button"
                              onClick={fetchMahasiswaBimbingan}
                              className="mb-btn-action mb-btn-retry"
                            >
                              Coba Lagi
                            </button>
                          </div>
                        </td>
                      </tr>
                    ) : students.length === 0 ? (
                      <tr className="mb-state-row">
                        <td colSpan={6}>
                          <div className="mb-empty-state">
                            <div className="mb-empty-title">
                              Tidak ada mahasiswa bimbingan ditemukan
                            </div>
                            <div className="mb-empty-desc">
                              Coba sesuaikan kata kunci pencarian atau filter yang Anda gunakan.
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      students.map((item, idx) => {
                        const mhs = item.mahasiswa || {};
                        const studentName = mhs.name || 'Mahasiswa';
                        const studentNim = mhs.nim || '-';
                        const prodiName = mhs.studyProgram?.name || '-';
                        const thesisTitle =
                          item.judulTugasAkhirIndonesia || item.judulTugasAkhirInggris || '-';
                        const rowNum = (paginationMeta.page - 1) * numericLimit + idx + 1;

                        const currentStatus = getCurrentStatus(item);
                        const currentStatusCfg =
                          STATUS_CONFIG[currentStatus.value] || STATUS_CONFIG['SK Belum Terbit'];
                        const badgeVariant = currentStatusCfg.variant || 'neutral';

                        return (
                          <tr
                            key={item.id || idx}
                            className={`mb-table-tr ${idx < students.length - 1 ? 'has-border' : ''}`}
                          >
                            <td className="mb-table-td col-num" data-label="No">
                              {rowNum}
                            </td>
                            <td className="mb-table-td col-student" data-label="Mahasiswa">
                              <div className="mb-student-flex">
                                <div className="mb-avatar-initials">
                                  {getInitials(studentName)}
                                </div>
                                <div className="mb-student-info">
                                  <div className="mb-student-name">{studentName}</div>
                                  <div className="mb-student-nim">{studentNim}</div>
                                </div>
                              </div>
                            </td>
                            <td className="mb-table-td col-thesis" data-label="Judul Tugas Akhir">
                              <span className="mb-thesis-title">{thesisTitle}</span>
                            </td>
                            <td className="mb-table-td col-prodi" data-label="Prodi">
                              <span className="mb-prodi-text">{prodiName}</span>
                            </td>
                            <td className="mb-table-td mb-table-td-center" data-label="Status">
                              <div className="mb-status-current">
                                <span className="mb-status-current-label">{currentStatus.label}</span>
                                <span className={`mb-status-badge mb-status-badge--${badgeVariant}`}>
                                  {currentStatusCfg.label}
                                </span>
                              </div>
                            </td>
                            <td className="mb-table-td mb-table-td-center" data-label="Actions">
                              <div className="mb-actions-flex">
                                <button
                                  type="button"
                                  onClick={() => setSkModalStudent(item)}
                                  className="mb-btn-action mb-btn-skta"
                                >
                                  Lihat SK TA
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mb-pagination-container">
                <div className="mb-pagination-info">
                  Menampilkan <strong>{startIndex}</strong> - <strong>{endIndex}</strong> dari{' '}
                  <strong>{paginationMeta.total}</strong> data
                </div>

                <div className="mb-pagination-right">
                  <div className="mb-pagination-controls">
                    <button
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="mb-page-btn nav-btn"
                      title="Halaman Sebelumnya"
                      aria-label="Halaman Sebelumnya"
                    >
                      <ChevronLeft size={14} />
                    </button>

                    {getPageNumbers().map((item, idx) => {
                      if (item === '...') {
                        return (
                          <span key={`ellipsis-${idx}`} className="mb-page-ellipsis">
                            ...
                          </span>
                        );
                      }
                      const pageNum = Number(item);
                      const isActive = pageNum === currentPage;
                      return (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => setCurrentPage(pageNum)}
                          className={`mb-page-btn num-btn ${isActive ? 'active' : ''}`}
                          aria-label={`Halaman ${pageNum}`}
                          aria-current={isActive ? 'page' : undefined}
                        >
                          {pageNum}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      disabled={
                        currentPage >= paginationMeta.totalPages || paginationMeta.total === 0
                      }
                      onClick={() =>
                        setCurrentPage((p) => Math.min(paginationMeta.totalPages, p + 1))
                      }
                      className="mb-page-btn nav-btn"
                      title="Halaman Berikutnya"
                      aria-label="Halaman Berikutnya"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>

        <FooterDosen />
      </div>

      <AnimatePresence>
        {skModalStudent && (
          <SKTAModal student={skModalStudent} onClose={() => setSkModalStudent(null)} />
        )}
      </AnimatePresence>
    </div>
  );
};

export default MahasiswaBimbingan;