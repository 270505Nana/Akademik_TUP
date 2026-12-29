import React, { useState, useMemo, useEffect } from 'react';
import {
  Users,
  ClipboardCheck,
  Calendar,
  Clock,
  MapPin,
  Video,
  Eye,
  Search,
  Menu,
  X,
} from 'lucide-react';
import SidebarDosen from '../../components/sidebar/SidebarDosen';
import FooterDosen from '../../components/common/FooterDosen';
import '../../style/css/dosen/dashboard.css';

const DUMMY_PROFIL = {
  periodeAktif: 'PERIODE AKTIF · SEMESTER GANJIL 2024',
  nama: 'Dr. Ahmad Fauzi',
  kk: 'Cyber Security',
};

const DUMMY_JADWAL_TERDEKAT = [
  {
    id: 1,
    bulan: 'DES',
    tanggal: '22',
    hari: 'Selasa',
    jam: '09:00-11:00',
    nama: 'Rifky Pratama',
    nim: '1202180005',
    prodi: 'S1 Informatika',
    judul: 'Deteksi Intrusi Jaringan IoT Menggunakan Federated Learning Berbasis Autoencoder',
    peran: 'Ketua Penguji',
    mode: 'Luring',
    lokasi: 'Luring — FIF-205 · Gd. TULT Lt. 2',
    status: 'Terjadwal',
  },
  {
    id: 2,
    bulan: 'DES',
    tanggal: '22',
    hari: 'Selasa',
    jam: '10:00-12:00',
    nama: 'Reza Fahlevi',
    nim: '1305220077',
    prodi: 'S1 Sains Data',
    judul: 'Prediksi Risiko Keterlambatan Pengiriman Logistik Menggunakan CatBoost dan Analisis Survival',
    peran: 'Penguji 2',
    mode: 'Hybrid',
    lokasi: 'Hybrid — FIF-302 · Gd. TULT Lt. 3',
    status: 'Terjadwal',
  },
  {
    id: 3,
    bulan: 'DES',
    tanggal: '23',
    hari: 'Rabu',
    jam: '09:00-11:00',
    nama: 'Dina Mardiana',
    nim: '1305220083',
    prodi: 'S1 Sains Data',
    judul: 'Optimasi Deteksi Berita Palsu Bahasa Indonesia Menggunakan Ensemble RoBERTa dan Fitur Linguistik',
    peran: 'Pembimbing 1',
    mode: 'Daring',
    lokasi: 'Daring — Zoom Meeting Room 1',
    status: 'Terjadwal',
  },
];

const INITIAL_MAHASISWA_DIUJI = [
  {
    id: 101,
    nama: 'Rifky Pratama',
    nim: '1202180005',
    prodi: 'S1 Informatika',
    peranUji: 'Ketua Penguji',
    judul: 'Deteksi Intrusi Jaringan IoT Menggunakan Federated Learning Berbasis Autoencoder',
    jadwal: '22 Des 2026 · 09:00',
    ruang: 'FIF-205 · Gd. TULT Lt. 2',
    status: 'Terjadwal',
  },
  {
    id: 102,
    nama: 'Reza Fahlevi',
    nim: '1305220077',
    prodi: 'S1 Sains Data',
    peranUji: 'Penguji 2',
    judul: 'Prediksi Risiko Keterlambatan Pengiriman Logistik Menggunakan CatBoost dan Analisis Survival',
    jadwal: '22 Des 2026 · 10:00',
    ruang: 'FIF-302 · Gd. TULT Lt. 3',
    status: 'Terjadwal',
  },
  {
    id: 103,
    nama: 'Fikri Ramadhan',
    nim: '1305220091',
    prodi: 'S1 Sains Data',
    peranUji: 'Ketua Penguji',
    judul: 'Pemodelan Spasio-Temporal Kualitas Udara Perkotaan Menggunakan Graph Neural Network',
    jadwal: '23 Des 2026 · 13:30',
    ruang: 'FIF-304 · Gd. TULT Lt. 3',
    status: 'Terjadwal',
  },
  {
    id: 104,
    nama: 'Nadia Kusuma',
    nim: '1305220014',
    prodi: 'S1 Informatika',
    peranUji: 'Penguji 1',
    judul: 'Penerapan Zero-Knowledge Proof untuk Otentikasi Data Medis Terdistribusi',
    jadwal: '10 Des 2026 · 10:00',
    ruang: 'FIF-201 · Gd. TULT Lt. 2',
    status: 'Selesai',
  },
];

const DUMMY_BIMBINGAN = [
  {
    id: 201,
    nama: 'Kayla Saniyya Wardhany',
    nim: '100987926',
    prodi: 'S1 Sains Data',
    peran: 'Pembimbing 1',
    judul: 'Implementasi Gradient Boosting dan SHAP untuk Prediksi Churn Pelanggan pada Platform E-Commerce',
    jadwal: '8 Des 2026 · 09:00',
    status: 'Selesai',
  },
  {
    id: 202,
    nama: 'Raka Mahendra',
    nim: '1305220018',
    prodi: 'S1 Sains Data',
    peran: 'Pembimbing 1',
    judul: 'Analisis Sentimen Ulasan Aplikasi Perbankan Digital Menggunakan IndoBERT Fine-Tuned',
    jadwal: '15 Des 2026 · 08:30',
    status: 'Selesai',
  },
  {
    id: 203,
    nama: 'Bagas Prakoso',
    nim: '1305220052',
    prodi: 'S1 Sains Data',
    peran: 'Pembimbing 1',
    judul: 'Klasifikasi Citra Penyakit Daun Kopi Berbasis Vision Transformer Ringan untuk Perangkat Edge',
    jadwal: '21 Des 2026 · 09:00',
    status: 'Terjadwal',
  },
  {
    id: 204,
    nama: 'Dina Mardiana',
    nim: '1305220083',
    prodi: 'S1 Sains Data',
    peran: 'Pembimbing 1',
    judul: 'Optimasi Deteksi Berita Palsu Bahasa Indonesia Menggunakan Ensemble RoBERTa dan Fitur Linguistik',
    jadwal: '23 Des 2026 · 09:00',
    status: 'Terjadwal',
  },
  {
    id: 205,
    nama: 'Intan Permata',
    nim: '1301220112',
    prodi: 'S1 Informatika',
    peran: 'Pembimbing 1',
    judul: 'Optimasi Kompresi Video Adaptif untuk Streaming Pendidikan Berbandwidth Rendah',
    jadwal: '24 Des 2026 · 10:00',
    status: 'Terjadwal',
  },
];

const MOBILE_MEDIA_QUERY = '(max-width: 991.98px)';

const getIsMobileViewport = () =>
  typeof window !== 'undefined' ? window.matchMedia(MOBILE_MEDIA_QUERY).matches : false;

const DashboardDosen = () => {
  const [isMobile, setIsMobile] = useState(getIsMobileViewport);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarHidden, setIsDesktopSidebarHidden] = useState(false);
  const [mahasiswaDiuji, setMahasiswaDiuji] = useState(INITIAL_MAHASISWA_DIUJI);
  const [filterUji, setFilterUji] = useState('Perlu Diuji');
  const [searchBimbingan, setSearchBimbingan] = useState('');
  const [detailModal, setDetailModal] = useState(null);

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
    if (!detailModal && !(isMobile && isMobileSidebarOpen)) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (detailModal) {
        setDetailModal(null);
      } else if (isMobile && isMobileSidebarOpen) {
        setIsMobileSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [detailModal, isMobile, isMobileSidebarOpen]);

  const handleToggleSidebar = () => {
    if (isMobile) {
      setIsMobileSidebarOpen((prev) => !prev);
    } else {
      setIsDesktopSidebarHidden((prev) => !prev);
    }
  };

  const countPerluDiuji = useMemo(
    () => mahasiswaDiuji.filter((item) => item.status !== 'Selesai').length,
    [mahasiswaDiuji]
  );

  const countSelesaiUji = useMemo(
    () => mahasiswaDiuji.filter((item) => item.status === 'Selesai').length,
    [mahasiswaDiuji]
  );

  const filteredUji = useMemo(() => {
    if (filterUji === 'Perlu Diuji') {
      return mahasiswaDiuji.filter((item) => item.status !== 'Selesai');
    }
    if (filterUji === 'Selesai') {
      return mahasiswaDiuji.filter((item) => item.status === 'Selesai');
    }
    return mahasiswaDiuji;
  }, [mahasiswaDiuji, filterUji]);

  const filteredBimbingan = useMemo(() => {
    const keyword = searchBimbingan.trim().toLowerCase();
    if (!keyword) return DUMMY_BIMBINGAN;
    return DUMMY_BIMBINGAN.filter(
      (item) =>
        item.nama.toLowerCase().includes(keyword) ||
        item.nim.toLowerCase().includes(keyword) ||
        item.judul.toLowerCase().includes(keyword)
    );
  }, [searchBimbingan]);

  const handleTandaiSelesai = (id) => {
    setMahasiswaDiuji((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'Selesai' } : item))
    );
  };

  const countP1 = DUMMY_BIMBINGAN.filter((m) => m.peran === 'Pembimbing 1').length;
  const countP2 = DUMMY_BIMBINGAN.filter((m) => m.peran === 'Pembimbing 2').length;
  const isSidebarExpanded = isMobile ? isMobileSidebarOpen : !isDesktopSidebarHidden;

  return (
    <div
      className={`dd-layout ${
        !isMobile && isDesktopSidebarHidden ? 'dd-sidebar-hidden' : ''
      }`}
    >
      <SidebarDosen
        isOpen={isMobile ? isMobileSidebarOpen : false}
        onClose={() => setIsMobileSidebarOpen(false)}
      />

      <div className="dd-main">
        <header className="dd-topbar">
          <button
            type="button"
            className="dd-burger-btn"
            onClick={handleToggleSidebar}
            aria-label={isSidebarExpanded ? 'Sembunyikan menu navigasi' : 'Tampilkan menu navigasi'}
            aria-expanded={isSidebarExpanded}
          >
            <Menu size={18} strokeWidth={2.4} />
          </button>
          <h1 className="dd-topbar-title">Beranda</h1>
        </header>

        <main className="dd-content">
          <div className="dd-container">
            <section className="dd-hero-card">
              <span className="dd-hero-period">{DUMMY_PROFIL.periodeAktif}</span>
              <h2 className="dd-hero-name">{DUMMY_PROFIL.nama}</h2>
              <p className="dd-hero-meta">Kelompok Keahlian: {DUMMY_PROFIL.kk}</p>
            </section>

            <section className="dd-stat-card-group">
              <div className="dd-stat-item">
                <div className="dd-stat-top">
                  <span className="dd-stat-label">Total Mahasiswa Bimbingan</span>
                  <Users size={16} className="dd-stat-icon" />
                </div>
                <div className="dd-stat-value">{DUMMY_BIMBINGAN.length}</div>
                <div className="dd-stat-sub">
                  Pembimbing 1: <strong>{countP1}</strong> &middot; Pembimbing 2:{' '}
                  <strong>{countP2}</strong>
                </div>
              </div>

              <div className="dd-stat-item">
                <div className="dd-stat-top">
                  <span className="dd-stat-label">Mahasiswa Perlu Diuji</span>
                  <ClipboardCheck size={16} className="dd-stat-icon dd-stat-icon--danger" />
                </div>
                <div className="dd-stat-value dd-stat-value--danger">{countPerluDiuji}</div>
                <div className="dd-stat-sub">
                  Total penugasan uji: <strong>{mahasiswaDiuji.length}</strong> &middot; Selesai:{' '}
                  <strong className="dd-text-success">{countSelesaiUji}</strong>
                </div>
              </div>

              <div className="dd-stat-item">
                <div className="dd-stat-top">
                  <span className="dd-stat-label">Jadwal Terdekat</span>
                  <Calendar size={16} className="dd-stat-icon" />
                </div>
                <div className="dd-stat-value dd-stat-value--date">22 Des 2026 &middot; 09:00</div>
              </div>
            </section>

            <section className="dd-panel">
              <div className="dd-panel-head">
                <div>
                  <h3 className="dd-panel-title">3 Jadwal Sidang Terdekat</h3>
                  <p className="dd-panel-subtitle">
                    Urutan pelaksanaan sidang terdekat baik sebagai penguji maupun pembimbing.
                  </p>
                </div>
                <span className="dd-panel-meta">Menampilkan {DUMMY_JADWAL_TERDEKAT.length} jadwal</span>
              </div>

              <div className="dd-schedule-list">
                {DUMMY_JADWAL_TERDEKAT.map((item) => (
                  <div key={item.id} className="dd-schedule-row">
                    <div className="dd-date-box">
                      <span className="dd-date-month">{item.bulan}</span>
                      <span className="dd-date-day">{item.tanggal}</span>
                    </div>

                    <div className="dd-schedule-time">
                      <div className="dd-schedule-day">{item.hari}</div>
                      <div className="dd-schedule-hour">
                        <Clock size={11} />
                        <span>{item.jam}</span>
                      </div>
                    </div>

                    <div className="dd-schedule-info">
                      <div className="dd-student-line">
                        <span className="dd-student-name">{item.nama}</span>
                        <span className="dd-student-nim">{item.nim}</span>
                        <span className="dd-student-dot">&middot;</span>
                        <span className="dd-student-prodi">{item.prodi}</span>
                      </div>
                      <div className="dd-student-title" title={item.judul}>{item.judul}</div>
                      <div className="dd-student-meta">
                        <span className="dd-role-text">{item.peran}</span>
                        <span className="dd-student-dot">&middot;</span>
                        <span className="dd-location-text">
                          {item.mode === 'Daring' ? <Video size={11} /> : <MapPin size={11} />}
                          <span>{item.lokasi}</span>
                        </span>
                      </div>
                    </div>

                    <div className="dd-schedule-actions">
                      <span className="dd-status-text dd-status--warning">{item.status}</span>
                      <button
                        type="button"
                        className="dd-btn-outline"
                        onClick={() => setDetailModal(item)}
                      >
                        <Eye size={13} />
                        <span>Detail</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="dd-panel">
              <div className="dd-panel-head dd-panel-head--wrap">
                <div>
                  <h3 className="dd-panel-title">Mahasiswa yang Perlu Diuji</h3>
                  <p className="dd-panel-subtitle">
                    Daftar mahasiswa pada periode aktif yang dijadwalkan untuk Anda uji.
                  </p>
                </div>

                <div className="dd-tab-group">
                  <button
                    type="button"
                    className={`dd-tab-btn ${filterUji === 'Perlu Diuji' ? 'is-active' : ''}`}
                    onClick={() => setFilterUji('Perlu Diuji')}
                  >
                    Perlu Diuji ({countPerluDiuji})
                  </button>
                  <button
                    type="button"
                    className={`dd-tab-btn ${filterUji === 'Selesai' ? 'is-active' : ''}`}
                    onClick={() => setFilterUji('Selesai')}
                  >
                    Selesai ({countSelesaiUji})
                  </button>
                  <button
                    type="button"
                    className={`dd-tab-btn ${filterUji === 'Semua' ? 'is-active' : ''}`}
                    onClick={() => setFilterUji('Semua')}
                  >
                    Semua ({mahasiswaDiuji.length})
                  </button>
                </div>
              </div>

              <div className="dd-table-wrap">
                <table className="dd-table">
                  <thead>
                    <tr>
                      <th>Mahasiswa &amp; NIM</th>
                      <th>Peran Uji</th>
                      <th>Judul Tugas Akhir</th>
                      <th>Jadwal &amp; Ruang</th>
                      <th>Status</th>
                      <th className="dd-th-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUji.length === 0 ? (
                      <tr className="dd-empty-row">
                        <td colSpan={6} className="dd-empty-cell">
                          Tidak ada data mahasiswa untuk filter ini.
                        </td>
                      </tr>
                    ) : (
                      filteredUji.map((item) => (
                        <tr key={item.id}>
                          <td data-label="Mahasiswa & NIM">
                            <div className="dd-cell-stack">
                              <div className="dd-cell-name">{item.nama}</div>
                              <div className="dd-cell-sub">
                                {item.nim} &middot; {item.prodi}
                              </div>
                            </div>
                          </td>
                          <td data-label="Peran Uji">
                            <span className="dd-role-text">{item.peranUji}</span>
                          </td>
                          <td data-label="Judul Tugas Akhir" className="dd-td-title">
                            <div className="dd-cell-title" title={item.judul}>
                              {item.judul}
                            </div>
                          </td>
                          <td data-label="Jadwal & Ruang">
                            <div className="dd-cell-stack">
                              <div className="dd-cell-date">{item.jadwal}</div>
                              <div className="dd-cell-sub">{item.ruang}</div>
                            </div>
                          </td>
                          <td data-label="Status">
                            <span
                              className={`dd-status-text ${
                                item.status === 'Selesai'
                                  ? 'dd-status--success'
                                  : 'dd-status--warning'
                              }`}
                            >
                              {item.status}
                            </span>
                          </td>
                          <td data-label="Aksi">
                            <div className="dd-td-actions">
                              {item.status !== 'Selesai' && (
                                <button
                                  type="button"
                                  className="dd-btn-done"
                                  onClick={() => handleTandaiSelesai(item.id)}
                                >
                                  Selesai
                                </button>
                              )}
                              <button
                                type="button"
                                className="dd-icon-btn"
                                title="Lihat Detail"
                                aria-label={`Lihat detail ${item.nama}`}
                                onClick={() => setDetailModal(item)}
                              >
                                <Eye size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="dd-panel">
              <div className="dd-panel-head dd-panel-head--wrap">
                <div>
                  <h3 className="dd-panel-title">Daftar Mahasiswa Bimbingan</h3>
                  <p className="dd-panel-subtitle">
                    Seluruh mahasiswa bimbingan aktif dan selesai pada periode berjalan.
                  </p>
                </div>

                <div className="dd-search-box">
                  <Search size={13} className="dd-search-icon" />
                  <input
                    type="text"
                    className="dd-search-input"
                    placeholder="Cari nama, NIM, atau judul..."
                    value={searchBimbingan}
                    onChange={(e) => setSearchBimbingan(e.target.value)}
                  />
                </div>
              </div>

              <div className="dd-table-wrap">
                <table className="dd-table">
                  <thead>
                    <tr>
                      <th>Mahasiswa &amp; NIM</th>
                      <th>Peran</th>
                      <th>Judul Tugas Akhir</th>
                      <th>Jadwal Sidang</th>
                      <th>Status Sidang</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBimbingan.length === 0 ? (
                      <tr className="dd-empty-row">
                        <td colSpan={5} className="dd-empty-cell">
                          Mahasiswa tidak ditemukan.
                        </td>
                      </tr>
                    ) : (
                      filteredBimbingan.map((item) => (
                        <tr key={item.id}>
                          <td data-label="Mahasiswa & NIM">
                            <div className="dd-cell-stack">
                              <div className="dd-cell-name">{item.nama}</div>
                              <div className="dd-cell-sub">
                                {item.nim} &middot; {item.prodi}
                              </div>
                            </div>
                          </td>
                          <td data-label="Peran">
                            <span className="dd-cell-role-dark">{item.peran}</span>
                          </td>
                          <td data-label="Judul Tugas Akhir" className="dd-td-title">
                            <div className="dd-cell-title" title={item.judul}>
                              {item.judul}
                            </div>
                          </td>
                          <td data-label="Jadwal Sidang">
                            <div className="dd-cell-date">{item.jadwal}</div>
                          </td>
                          <td data-label="Status Sidang">
                            <span
                              className={`dd-status-text ${
                                item.status === 'Selesai'
                                  ? 'dd-status--success'
                                  : 'dd-status--neutral'
                              }`}
                            >
                              {item.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </main>

        <FooterDosen />
      </div>

      {detailModal && (
        <div className="dd-modal-backdrop" onClick={() => setDetailModal(null)}>
          <div
            className="dd-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Detail Jadwal Sidang"
          >
            <div className="dd-modal-head">
              <h3>Detail Jadwal Sidang</h3>
              <button
                type="button"
                className="dd-icon-btn"
                onClick={() => setDetailModal(null)}
                aria-label="Tutup detail"
              >
                <X size={16} />
              </button>
            </div>
            <div className="dd-modal-body">
              <div className="dd-modal-row">
                <span>Mahasiswa</span>
                <strong>
                  {detailModal.nama} ({detailModal.nim})
                </strong>
              </div>
              <div className="dd-modal-row">
                <span>Program Studi</span>
                <strong>{detailModal.prodi}</strong>
              </div>
              <div className="dd-modal-row">
                <span>Peran</span>
                <strong>{detailModal.peran || detailModal.peranUji}</strong>
              </div>
              <div className="dd-modal-row">
                <span>Jadwal</span>
                <strong>
                  {detailModal.jadwal ||
                    `${detailModal.hari}, ${detailModal.tanggal} ${detailModal.bulan} · ${detailModal.jam}`}
                </strong>
              </div>
              <div className="dd-modal-row">
                <span>Lokasi / Ruang</span>
                <strong>{detailModal.lokasi || detailModal.ruang}</strong>
              </div>
              <div className="dd-modal-row dd-modal-row--col">
                <span>Judul Tugas Akhir</span>
                <p>{detailModal.judul}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardDosen;