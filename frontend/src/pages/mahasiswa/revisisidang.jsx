import React, { useState } from 'react';
import {
  Menu,
  ArrowLeft,
  Printer,
  Calendar,
  Clock,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import SidebarMahasiswa from '../../components/sidebar/SidebarMahasiswa';
import '../../style/css/mahasiswa/revisisidang.css';
import { useAuth } from '../../context/AuthContext';
import { useStudent } from '../../context/StudentContext';

const formatDateShort = (dateStr) => {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const calculateDeadlineStatus = (dateStr) => {
  if (!dateStr) return { text: '—', variant: 'neutral' };
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return { text: '—', variant: 'neutral' };
  const today = new Date();
  target.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));
  if (diffDays > 0) return { text: `Sisa ${diffDays} hari`, variant: 'warning' };
  if (diffDays === 0) return { text: 'Batas hari ini', variant: 'danger' };
  return { text: `Lewat ${Math.abs(diffDays)} hari`, variant: 'danger' };
};

const DUMMY_REVISI_DATA = {
  student: {
    namaLengkap: 'Kayla Saniyya Wardhany',
    nim: '100987926',
    statusKelulusan: 'Lulus dengan Revisi',
  },
  deadline: '2026-12-30',
  judulSkripsi:
    'Implementasi Gradient Boosting dan SHAP untuk Prediksi Churn Pelanggan pada Platform E-Commerce',
  daftarDosen: [
    {
      id: 'penguji-1',
      nama: 'Dr. Rina Kusumawati, S.T., M.T.',
      peran: 'Penguji 1',
      catatan:
        '1. Tambahkan justifikasi pemilihan hyperparameter XGBoost dan skema stratified k-fold untuk penanganan data churn yang tidak seimbang.\n2. Sertakan confusion matrix dan metrik PR-AUC selain ROC-AUC pada tabel perbandingan performa model.',
    },
    {
      id: 'penguji-2',
      nama: 'Siti Aminah, M.T.',
      peran: 'Penguji 2',
      catatan:
        '1. Perjelas interpretasi bisnis dari 5 fitur teratas pada beeswarm plot agar dapat ditindaklanjuti oleh tim retensi pelanggan.\n2. Tambahkan minimal 3 referensi jurnal terindeks tahun 2023–2026 terkait explainable AI pada platform e-commerce.',
    },
    {
      id: 'pembimbing-1',
      nama: 'Dr. Ahmad Fauzi',
      peran: 'Pembimbing 1',
      catatan:
        'Selaraskan poin kesimpulan dengan rumusan masalah dan rapikan format daftar pustaka sesuai pedoman penulisan fakultas.',
    },
  ],
};

const RevisiSidang = () => {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const { user } = useAuth();
  const { student } = useStudent();

  const data = DUMMY_REVISI_DATA;
  const namaDisplay = student?.namaLengkap || user?.username || data.student.namaLengkap;
  const nimDisplay = student?.nim || data.student.nim;
  const statusKelulusanDisplay = data.student.statusKelulusan;

  const deadlineFormatted = formatDateShort(data.deadline);
  const deadlineStatus = calculateDeadlineStatus(data.deadline);

  const handleToggleSidebar = () => {
    if (window.innerWidth <= 991) {
      setSidebarOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className={`rev-layout ${sidebarCollapsed ? 'is-sidebar-collapsed' : ''}`}>
      <SidebarMahasiswa isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div id="main-content" className="rev-main-wrapper">
        <header className="rev-topbar rev-no-print">
          <button
            type="button"
            className="rev-topbar-toggle"
            onClick={handleToggleSidebar}
            aria-label="Toggle menu navigasi"
          >
            <Menu size={20} />
          </button>
          <div className="rev-topbar-brand">Catatan Revisi Pasca-Sidang</div>
        </header>

        <main className="rev-container">
          <section className="rev-page-header">
            <div className="rev-page-header-left">
              <button
                type="button"
                className="rev-outline-btn rev-no-print"
                onClick={() => navigate('/mahasiswa/dashboard')}
              >
                <ArrowLeft size={15} />
                <span>Beranda</span>
              </button>
              <div className="rev-title-group">
                <h1 className="rev-page-title">Catatan Revisi Pasca-Sidang</h1>
                <p className="rev-page-subtitle">
                  {namaDisplay} · NIM {nimDisplay} · {statusKelulusanDisplay}
                </p>
              </div>
            </div>

            <button
              type="button"
              className="rev-outline-btn rev-no-print"
              onClick={handlePrint}
            >
              <Printer size={15} />
              <span>Cetak Lembar Revisi</span>
            </button>
          </section>

          <section className="rev-card rev-deadline-card">
            <div className="rev-deadline-left">
              <div className="rev-deadline-icon-wrap">
                <Calendar size={20} />
              </div>
              <div className="rev-deadline-info">
                <span className="rev-deadline-label">Deadline Perbaikan Skripsi</span>
                <span className="rev-deadline-date">{deadlineFormatted}</span>
              </div>
            </div>

            <div className={`rev-deadline-status is-${deadlineStatus.variant}`}>
              <Clock size={16} />
              <span>{deadlineStatus.text}</span>
            </div>
          </section>

          <section className="rev-card rev-thesis-card">
            <p className="rev-thesis-text">
              <span className="rev-thesis-label">Judul Skripsi: </span>
              <strong className="rev-thesis-title">{data.judulSkripsi}</strong>
            </p>
          </section>

          <section className="rev-examiner-list">
            {data.daftarDosen.map((dosen) => (
              <article key={dosen.id} className="rev-card rev-examiner-card">
                <div className="rev-examiner-header">
                  <h2 className="rev-examiner-name">{dosen.nama}</h2>
                  <p className="rev-examiner-meta">{dosen.peran}</p>
                </div>

                <div className="rev-examiner-body">
                  <textarea
                    className="rev-note-textarea"
                    aria-label={`Catatan revisi dari ${dosen.nama}`}
                    value={dosen.catatan || ''}
                    placeholder="Belum ada catatan revisi."
                    rows={4}
                    readOnly
                  />
                  <div className="rev-note-print-text">
                    {dosen.catatan || 'Belum ada catatan revisi.'}
                  </div>
                </div>
              </article>
            ))}
          </section>
        </main>

        <footer className="rev-footer rev-no-print">
          <p>Telkom University Purwokerto — Divisi Akademik dan Sistem Informasi</p>
        </footer>
      </div>
    </div>
  );
};

export default RevisiSidang;