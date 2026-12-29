import React, { useState, useMemo, useEffect } from 'react';
import {
  Menu,
  Search,
  Filter,
  Download,
  BarChart3,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import SidebarDosen from '../../components/sidebar/SidebarDosen';
import FooterDosen from '../../components/common/FooterDosen';
import VerticalBarChart from '../../components/dosen/registrasi_TATUP/VerticalBarChart';
import useRegistrasiTA from '../../components/dosen/registrasi_TATUP/useRegistrasiTA';
import {
  getStatusStyle,
  buildFacultyChartData,
  buildPageNumbers,
  buildStatusOptions,
  exportToCsv,
} from '../../components/dosen/registrasi_TATUP/registrasiTAHelpers';
import '../../components/dosen/registrasi_TATUP/registrasiTATUP.css';

const PAGE_SIZE = 20;
const MOBILE_MEDIA_QUERY = '(max-width: 991.98px)';

const getIsMobileViewport = () =>
  typeof window !== 'undefined' ? window.matchMedia(MOBILE_MEDIA_QUERY).matches : false;

const SkeletonRow = () => (
  <tr className="rta-skeleton-row">
    <td className="rta-skeleton-cell rta-skeleton-cell--center">
      <div className="rta-skeleton-block rta-skeleton-block--no" />
    </td>
    <td className="rta-skeleton-cell">
      <div className="rta-skeleton-block rta-skeleton-block--title" />
      <div className="rta-skeleton-block rta-skeleton-block--sub-short" />
    </td>
    <td className="rta-skeleton-cell">
      <div className="rta-skeleton-block rta-skeleton-block--fac" />
      <div className="rta-skeleton-block rta-skeleton-block--sub-mid" />
    </td>
    <td className="rta-skeleton-cell rta-skeleton-cell--center">
      <div className="rta-skeleton-block rta-skeleton-block--badge" />
    </td>
    <td className="rta-skeleton-cell rta-skeleton-cell--center">
      <div className="rta-skeleton-block rta-skeleton-block--year" />
    </td>
  </tr>
);

const RegistrasiTATUP = () => {
  const [isMobile, setIsMobile] = useState(getIsMobileViewport);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarHidden, setIsDesktopSidebarHidden] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProdi, setSelectedProdi] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const {
    registrations,
    faculties,
    studyPrograms,
    isLoadingData,
    isLoadingProdi,
    errorData,
    errorProdi,
    errorFaculties,
    refetchRegistrations,
    refetchMasterData,
  } = useRegistrasiTA();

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
    if (!(isMobile && isMobileSidebarOpen)) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsMobileSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobile, isMobileSidebarOpen]);

  const handleToggleSidebar = () => {
    if (isMobile) {
      setIsMobileSidebarOpen((prev) => !prev);
    } else {
      setIsDesktopSidebarHidden((prev) => !prev);
    }
  };

  const chartData = useMemo(
    () => buildFacultyChartData(registrations, faculties),
    [registrations, faculties],
  );

  const statusOptions = useMemo(
    () => buildStatusOptions(registrations),
    [registrations],
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    return registrations.filter((student) => {
      const matchSearch =
        !q ||
        student.name.toLowerCase().includes(q) ||
        student.nim.toLowerCase().includes(q);

      const matchProdi =
        !selectedProdi || String(student.studyProgramId) === String(selectedProdi);

      const matchStatus = !selectedStatus || student.status === selectedStatus;

      return matchSearch && matchProdi && matchStatus;
    });
  }, [registrations, searchQuery, selectedProdi, selectedStatus]);

  const totalEntries = filteredStudents.length;
  const totalPages = Math.ceil(totalEntries / PAGE_SIZE) || 1;
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, totalEntries);
  const paginatedStudents = filteredStudents.slice(startIndex, endIndex);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
    setCurrentPage(1);
  };

  const handleProdiChange = (e) => {
    setSelectedProdi(e.target.value);
    setCurrentPage(1);
  };

  const handleStatusChange = (e) => {
    setSelectedStatus(e.target.value);
    setCurrentPage(1);
  };

  const handleResetFilter = () => {
    setSelectedProdi('');
    setSelectedStatus('');
    setSearchQuery('');
    setCurrentPage(1);
  };

  const handleExportData = () => exportToCsv(filteredStudents);
  const isSidebarExpanded = isMobile ? isMobileSidebarOpen : !isDesktopSidebarHidden;

  return (
    <div
      className={`rta-layout ${
        !isMobile && isDesktopSidebarHidden ? 'rta-sidebar-hidden' : ''
      }`}
    >
      <SidebarDosen
        isOpen={isMobile ? isMobileSidebarOpen : false}
        onClose={() => setIsMobileSidebarOpen(false)}
      />

      <div className="rta-main">
        <header className="rta-topbar">
          <button
            type="button"
            className="rta-burger-btn"
            onClick={handleToggleSidebar}
            aria-label={isSidebarExpanded ? 'Sembunyikan menu navigasi' : 'Tampilkan menu navigasi'}
            aria-expanded={isSidebarExpanded}
          >
            <Menu size={18} strokeWidth={2.4} />
          </button>
          <h1 className="rta-topbar-title">Registrasi Tugas Akhir TUP</h1>
        </header>

        <main className="rta-content">
          <div className="rta-container">
            <div className="rta-page-header">
              <div>
                <h2 className="rta-page-title">Rekapitulasi Registrasi Sidang Kampus</h2>
                <p className="rta-page-subtitle">
                  Data pendaftaran sidang mahasiswa di Telkom University.
                </p>
              </div>

              <div className="rta-header-actions">
                <button
                  type="button"
                  className="rta-btn-reset"
                  onClick={handleResetFilter}
                  title="Reset semua filter pencarian"
                  aria-label="Reset Filter"
                >
                  <Filter size={13} />
                  <span>Reset Filter</span>
                </button>

                <button
                  type="button"
                  className="rta-btn-export"
                  onClick={handleExportData}
                  disabled={isLoadingData || filteredStudents.length === 0}
                  title="Unduh data yang sedang ditampilkan ke format CSV"
                  aria-label="Unduh Data CSV"
                >
                  <Download size={14} />
                  <span>Unduh Data</span>
                </button>
              </div>
            </div>

            <div className="rta-card">
              <div className="rta-chart-header">
                <div className="rta-chart-title-group">
                  <div className="rta-chart-icon">
                    <BarChart3 size={17} />
                  </div>
                  <h3 className="rta-chart-title">Distribusi Registrasi Sidang Per Fakultas</h3>
                </div>
                <span className="rta-chart-total">
                  Total: {isLoadingData ? '...' : registrations.length} Registrasi
                </span>
              </div>

              {isLoadingData || isLoadingProdi ? (
                <div className="rta-chart-placeholder">Memuat data diagram...</div>
              ) : errorFaculties ? (
                <div className="rta-chart-placeholder rta-chart-placeholder--error">
                  <span className="rta-chart-error-text">{errorFaculties}</span>
                  <button
                    type="button"
                    className="rta-btn-retry-inline"
                    onClick={refetchMasterData}
                  >
                    Coba Lagi
                  </button>
                </div>
              ) : chartData.length === 0 ? (
                <div className="rta-chart-placeholder">Tidak ada data diagram tersedia.</div>
              ) : (
                <VerticalBarChart dataList={chartData} />
              )}
            </div>

            <div className="rta-toolbar">
              <div className="rta-search-wrap">
                <Search size={14} className="rta-search-icon" />
                <input
                  id="rta-search-input"
                  type="text"
                  placeholder="Search by student name or ID..."
                  value={searchQuery}
                  onChange={handleSearchChange}
                  className="rta-search-input"
                  aria-label="Cari mahasiswa berdasarkan nama atau NIM"
                />
              </div>

              <div className="rta-select-wrap">
                <select
                  id="rta-prodi-select"
                  value={selectedProdi}
                  onChange={handleProdiChange}
                  disabled={isLoadingProdi || !!errorProdi}
                  className={`rta-select${
                    errorProdi ? ' rta-select-error' : isLoadingProdi ? ' rta-select-loading' : ''
                  }`}
                  aria-label="Filter berdasarkan program studi"
                >
                  {isLoadingProdi ? (
                    <option value="">Memuat program studi...</option>
                  ) : errorProdi ? (
                    <option value="">Gagal memuat program studi</option>
                  ) : (
                    <>
                      <option value="">All Majors</option>
                      {studyPrograms.map((prodi) => (
                        <option key={prodi.id} value={prodi.id}>
                          {prodi.name}
                        </option>
                      ))}
                    </>
                  )}
                </select>
                {errorProdi && (
                  <div className="rta-error-hint">
                    <span>{errorProdi}</span>{' '}
                    <button
                      type="button"
                      className="rta-error-retry-link"
                      onClick={refetchMasterData}
                    >
                      Muat ulang
                    </button>
                  </div>
                )}
              </div>

              <div className="rta-select-wrap rta-select-wrap-sm">
                <select
                  id="rta-status-select"
                  value={selectedStatus}
                  onChange={handleStatusChange}
                  className="rta-select"
                  aria-label="Filter berdasarkan status registrasi"
                >
                  {statusOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rta-table-wrap">
              <div className="rta-table-scroll">
                <table className="rta-table">
                  <thead>
                    <tr>
                      <th className="col-no">NO</th>
                      <th className="col-nama">NAMA & NIM</th>
                      <th className="col-fakultas">FAKULTAS & PRODI</th>
                      <th className="col-status">STATUS</th>
                      <th className="col-angkatan">ANGKATAN</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoadingData ? (
                      Array.from({ length: 5 }, (_, i) => <SkeletonRow key={i} />)
                    ) : errorData ? (
                      <tr className="rta-state-row">
                        <td colSpan={5}>
                          <div className="rta-error-state">
                            <div className="rta-error-title">Gagal memuat data</div>
                            <div className="rta-error-desc">{errorData}</div>
                            <button
                              type="button"
                              className="rta-btn-retry"
                              onClick={refetchRegistrations}
                            >
                              Coba Lagi
                            </button>
                          </div>
                        </td>
                      </tr>
                    ) : paginatedStudents.length === 0 ? (
                      <tr className="rta-state-row">
                        <td colSpan={5}>
                          <div className="rta-empty-state">
                            <div className="rta-empty-title">
                              Tidak ada data registrasi sidang ditemukan
                            </div>
                            <div className="rta-empty-desc">
                              Coba sesuaikan kata kunci pencarian atau filter yang digunakan.
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      paginatedStudents.map((student, idx) => {
                        const statusCfg = getStatusStyle(student.status);

                        return (
                          <tr key={student.id}>
                            <td className="cell-no" data-label="No">
                              {startIndex + idx + 1}
                            </td>

                            <td className="cell-nama" data-label="Nama & NIM">
                              <div className="rta-cell-stack">
                                <div className="rta-nama-text">{student.name}</div>
                                <div className="rta-nim-text">{student.nim}</div>
                              </div>
                            </td>

                            <td className="cell-fakultas" data-label="Fakultas & Prodi">
                              <div className="rta-cell-stack">
                                <div className="rta-faculty-text">
                                  {student.facultyCode
                                    ? `${student.facultyCode} — ${student.facultyName}`
                                    : student.facultyName || '-'}
                                </div>
                                <div className="rta-prodi-text">{student.studyProgram}</div>
                              </div>
                            </td>

                            <td className="cell-status" data-label="Status">
                              <span className={`rta-badge rta-badge--${statusCfg.variant}`}>
                                {statusCfg.label}
                              </span>
                            </td>

                            <td className="cell-angkatan" data-label="Angkatan">
                              {student.angkatan}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {!isLoadingData && !errorData && (
                <div className="rta-pagination">
                  <div className="rta-pagination-info">
                    Menampilkan <strong>{totalEntries > 0 ? startIndex + 1 : 0}</strong> -{' '}
                    <strong>{endIndex}</strong> dari <strong>{totalEntries}</strong> data
                  </div>

                  <div className="rta-pagination-controls">
                    <button
                      type="button"
                      className="rta-page-btn"
                      disabled={safePage === 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      title="Halaman Sebelumnya"
                      aria-label="Halaman Sebelumnya"
                    >
                      <ChevronLeft size={14} />
                    </button>

                    {buildPageNumbers(safePage, totalPages).map((item, idx) =>
                      item === '...' ? (
                        <span key={`ellipsis-${idx}`} className="rta-page-ellipsis">
                          ...
                        </span>
                      ) : (
                        <button
                          type="button"
                          key={item}
                          className={`rta-page-btn${item === safePage ? ' active' : ''}`}
                          onClick={() => setCurrentPage(item)}
                          aria-label={`Halaman ${item}`}
                          aria-current={item === safePage ? 'page' : undefined}
                        >
                          {item}
                        </button>
                      ),
                    )}

                    <button
                      type="button"
                      className="rta-page-btn"
                      disabled={safePage === totalPages || totalEntries === 0}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      title="Halaman Berikutnya"
                      aria-label="Halaman Berikutnya"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </main>

        <FooterDosen />
      </div>
    </div>
  );
};

export default RegistrasiTATUP;