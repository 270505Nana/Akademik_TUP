import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  UtensilsCrossed,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Search,
  Menu,
  Loader,
  AlertCircle,
  Calendar,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getKebutuhanSnackSidang } from '../../service/api';
import SidebarDosen from '../../components/sidebar/SidebarDosen';
import FooterDosen from '../../components/common/FooterDosen';
import '../../style/css/dosen/dashboardadminprodi.css';

const getStartOfWeek = (date) => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
};

const getEndOfWeek = (startOfWeek) => {
  const d = new Date(startOfWeek);
  d.setDate(d.getDate() + 6);
  d.setHours(23, 59, 59, 999);
  return d;
};

const formatDateShort = (date) =>
  date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

const formatDateFull = (date) =>
  date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

const formatDayHeader = (isoString) => {
  const d = new Date(isoString);
  return d.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

const formatJamWib = (isoString) => {
  if (!isoString) return '-';
  const d = new Date(isoString);
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${hours}:${mins} WIB`;
};

const countDosenPenilai = (item) => {
  let pembimbing = 0;
  let penguji = 0;
  if (item.dosenPembimbing1) pembimbing += 1;
  if (item.dosenPembimbing2) pembimbing += 1;
  if (item.dosenPenguji1) penguji += 1;
  if (item.dosenPenguji2) penguji += 1;
  return { pembimbing, penguji, total: pembimbing + penguji };
};

const DashboardAdminProdi = () => {
  const { user, profile } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [rawList, setRawList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [weekStart, setWeekStart] = useState(() => getStartOfWeek(new Date()));

  const prodiName =
    profile?.studyProgram?.name ||
    user?.studyProgram?.name ||
    rawList[0]?.mahasiswa?.[0]?.studyProgram?.name ||
    'Program Studi';

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getKebutuhanSnackSidang({
        search: searchTerm,
        sort: 'oldest',
        limit: 'all',
      });
      const items = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setRawList(items);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Gagal memuat data jadwal sidang dan kebutuhan snack.'
      );
    } finally {
      setLoading(false);
    }
  }, [searchTerm]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData();
    }, 300);
    return () => clearTimeout(timer);
  }, [fetchData]);

  const weekEnd = useMemo(() => getEndOfWeek(weekStart), [weekStart]);

  const handlePrevWeek = () => {
    const prev = new Date(weekStart);
    prev.setDate(prev.getDate() - 7);
    setWeekStart(prev);
  };

  const handleNextWeek = () => {
    const next = new Date(weekStart);
    next.setDate(next.getDate() + 7);
    setWeekStart(next);
  };

  const weeklyList = useMemo(() => {
    return rawList.filter((item) => {
      if (!item.tglSidang) return false;
      const d = new Date(item.tglSidang);
      return d >= weekStart && d <= weekEnd;
    });
  }, [rawList, weekStart, weekEnd]);

  const summary = useMemo(() => {
    return weeklyList.reduce(
      (acc, item) => {
        const dosen = countDosenPenilai(item);
        acc.totalSnack += Number(item.totalSnack ?? dosen.total);
        acc.totalJadwal += 1;
        acc.totalPembimbing += dosen.pembimbing;
        acc.totalPenguji += dosen.penguji;
        return acc;
      },
      { totalSnack: 0, totalJadwal: 0, totalPembimbing: 0, totalPenguji: 0 }
    );
  }, [weeklyList]);

  const groupedByDate = useMemo(() => {
    const groups = {};
    weeklyList.forEach((item) => {
      const dateKey = new Date(item.tglSidang).toISOString().split('T')[0];
      if (!groups[dateKey]) {
        groups[dateKey] = {
          dateKey,
          label: formatDayHeader(item.tglSidang),
          subtotalSnack: 0,
          items: [],
        };
      }
      groups[dateKey].items.push(item);
      groups[dateKey].subtotalSnack += Number(item.totalSnack ?? 0);
    });
    return Object.values(groups).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  }, [weeklyList]);

  return (
    <>
      <SidebarDosen isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div id="main-content">
        <header className="ap-topbar">
          <button
            type="button"
            className="ap-topbar-toggle"
            onClick={() => setSidebarOpen(true)}
            aria-label="Buka Menu"
          >
            <Menu size={20} />
          </button>
          <div className="ap-topbar-title">Pelaksanaan Sidang & Kalkulasi Snack</div>
          <div className="ap-topbar-right">Semester Ganjil 2026</div>
        </header>

        <main className="ap-container">
          <section className="ap-header-card">
            <div className="ap-header-info">
              <h1 className="ap-header-title">Pelaksanaan Sidang · {prodiName}</h1>
              <p className="ap-header-sub">Fakultas Informatika</p>
            </div>
            <div className="ap-search-box">
              <Search size={15} className="ap-search-icon" />
              <input
                type="text"
                className="ap-search-input"
                placeholder="Cari nama, NIM, atau ruangan..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </section>

          <section className="ap-summary-card">
            <div className="ap-summary-head">
              <div className="ap-summary-title-wrap">
                <UtensilsCrossed size={18} className="ap-summary-icon" />
                <div>
                  <h2 className="ap-summary-title">Kalkulasi Snack Mingguan</h2>
                  <p className="ap-summary-sub">
                    Total otomatis dihitung oleh sistem berdasarkan jumlah dosen penilai pada minggu
                    terpilih.
                  </p>
                </div>
              </div>

              <div className="ap-week-nav">
                <button
                  type="button"
                  className="ap-week-btn"
                  onClick={handlePrevWeek}
                  aria-label="Minggu sebelumnya"
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="ap-week-label">
                  {formatDateShort(weekStart)} – {formatDateFull(weekEnd)}
                </span>
                <button
                  type="button"
                  className="ap-week-btn"
                  onClick={handleNextWeek}
                  aria-label="Minggu berikutnya"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            <div className="ap-stat-grid">
              <div className="ap-stat-item">
                <span className="ap-stat-label">Total Snack Minggu Ini</span>
                <span className="ap-stat-value ap-stat-value--accent">
                  {summary.totalSnack} box
                </span>
                <span className="ap-stat-foot">{summary.totalJadwal} sesi sidang terjadwal</span>
              </div>

              <div className="ap-stat-item">
                <span className="ap-stat-label">Dosen Penguji</span>
                <span className="ap-stat-value">{summary.totalPenguji} box</span>
                <span className="ap-stat-foot">Dari penugasan Penguji 1 & 2</span>
              </div>

              <div className="ap-stat-item">
                <span className="ap-stat-label">Dosen Pembimbing</span>
                <span className="ap-stat-value">{summary.totalPembimbing} box</span>
                <span className="ap-stat-foot">Dari penugasan Pembimbing 1 & 2</span>
              </div>
            </div>
          </section>

          {loading ? (
            <div className="ap-state-card">
              <Loader size={24} className="ap-spin ap-state-icon" />
              <span>Memuat jadwal sidang...</span>
            </div>
          ) : error ? (
            <div className="ap-state-card ap-state-card--error">
              <AlertCircle size={22} />
              <span>{error}</span>
              <button type="button" className="ap-retry-btn" onClick={fetchData}>
                Coba Lagi
              </button>
            </div>
          ) : groupedByDate.length === 0 ? (
            <div className="ap-state-card">
              <Calendar size={24} className="ap-state-icon" />
              <span>Tidak ada jadwal sidang terjadwal pada rentang minggu ini.</span>
            </div>
          ) : (
            groupedByDate.map((group) => (
              <section key={group.dateKey} className="ap-day-card">
                <div className="ap-day-head">
                  <h3 className="ap-day-title">{group.label}</h3>
                  <div className="ap-day-meta">
                    <span>{group.items.length} jadwal</span>
                    <span>·</span>
                    <span>
                      Subtotal hari ini: <strong>{group.subtotalSnack} box</strong>
                    </span>
                  </div>
                </div>

                <div className="ap-day-body">
                  {group.items.map((item, idx) => {
                    const dosen = countDosenPenilai(item);
                    const mhsList = Array.isArray(item.mahasiswa) ? item.mahasiswa : [];
                    const mhsUtama = mhsList[0];
                    const ruanganText = item.ruanganSidang
                      ? `${item.ruanganSidang.name}${
                          item.ruanganSidang.gedung ? ` · Gd. ${item.ruanganSidang.gedung}` : ''
                        }`
                      : '-';

                    return (
                      <article key={item.id || idx} className="ap-schedule-item">
                        <div className="ap-schedule-top">
                          <div className="ap-schedule-meta">
                            <span className="ap-schedule-num">Jadwal {idx + 1}</span>
                            <span className="ap-meta-chip">
                              <Clock size={13} />
                              <span>{formatJamWib(item.tglSidang)}</span>
                            </span>
                            <span className="ap-meta-chip">
                              <MapPin size={13} />
                              <span>{ruanganText}</span>
                            </span>
                          </div>
                          <span className="ap-status-text">Terjadwal</span>
                        </div>

                        <div className="ap-mhs-block">
                          {mhsList.length > 1 ? (
                            mhsList.map((m) => (
                              <div key={m.sidangRegistrationId || m.nim} className="ap-mhs-line">
                                <strong>{m.name}</strong>
                                <span className="ap-mhs-nim">(NIM {m.nim})</span>
                              </div>
                            ))
                          ) : mhsUtama ? (
                            <div className="ap-mhs-line">
                              <strong>{mhsUtama.name}</strong>
                              <span className="ap-mhs-nim">(NIM {mhsUtama.nim})</span>
                            </div>
                          ) : (
                            <div className="ap-mhs-line">
                              <strong>Mahasiswa tidak tersedia</strong>
                            </div>
                          )}
                        </div>

                        <div className="ap-dosen-grid">
                          <div className="ap-dosen-col">
                            <span className="ap-dosen-role">Penguji 1</span>
                            <span className="ap-dosen-name">
                              {item.dosenPenguji1?.name || '-'}
                            </span>
                          </div>
                          <div className="ap-dosen-col">
                            <span className="ap-dosen-role">Penguji 2</span>
                            <span className="ap-dosen-name">
                              {item.dosenPenguji2?.name || '-'}
                            </span>
                          </div>
                          <div className="ap-dosen-col">
                            <span className="ap-dosen-role">Pembimbing 1</span>
                            <span className="ap-dosen-name">
                              {item.dosenPembimbing1?.name || '-'}
                            </span>
                          </div>
                          <div className="ap-dosen-col">
                            <span className="ap-dosen-role">Pembimbing 2</span>
                            <span className="ap-dosen-name">
                              {item.dosenPembimbing2?.name || '-'}
                            </span>
                          </div>
                        </div>

                        <div className="ap-snack-bar">
                          <div className="ap-snack-left">
                            <UtensilsCrossed size={14} className="ap-summary-icon" />
                            <span className="ap-snack-label">Rincian Snack Jadwal:</span>
                            <span className="ap-snack-chip">Penguji: {dosen.penguji}</span>
                            <span className="ap-snack-chip">Pembimbing: {dosen.pembimbing}</span>
                          </div>
                          <div className="ap-snack-total">
                            Total jadwal ini: <strong>{item.totalSnack ?? dosen.total} box</strong>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </main>

        <FooterDosen />
      </div>
    </>
  );
};

export default DashboardAdminProdi;