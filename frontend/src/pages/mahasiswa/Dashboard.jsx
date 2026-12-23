import React, { useEffect, useState } from 'react';
import {
  Menu,
  GraduationCap,
  BookOpen,
  MapPin,
  CheckCircle2,
  Clock,
  AlertCircle,
  Lock,
  UserCheck,
  Calendar,
  FileText,
  ArrowRight,
  BellRing,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import SidebarMahasiswa from '../../components/sidebar/SidebarMahasiswa';
import '../../style/css/mahasiswa/dashboard.css';
import { useAuth } from '../../context/AuthContext';
import { useStudent } from '../../context/StudentContext';
import { getSidangRegistrationByStudentId, markInfoPenjadwalanRead } from '../../service/api';

const formatDateShort = (d) => {
  if (!d) return '—';
  const parsed = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const addBusinessDays = (dateStr, daysToAdd) => {
  if (!dateStr) return null;
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return null;
  let added = 0;
  while (added < daysToAdd) {
    date.setDate(date.getDate() + 1);
    const day = date.getDay();
    if (day !== 0 && day !== 6) {
      added += 1;
    }
  }
  return date;
};

const calculateCountdownLabel = (dateStr) => {
  if (!dateStr) return null;
  const target = new Date(dateStr);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  target.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'Hari Ini';
  if (diffDays > 0) return `H-${diffDays}`;
  return null;
};

// Format jadwal sidang (WIB)
const formatTanggalWib = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
};

const formatWaktuSidang = (reg) => {
  if (reg?.waktuMulai && reg?.waktuSelesai) return `${reg.waktuMulai} – ${reg.waktuSelesai} WIB`;
  if (!reg?.tglSidang) return '—';
  const d = new Date(reg.tglSidang);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })} WIB`;
};

const formatLokasi = (ruang) => {
  if (!ruang?.name) return null;
  return ruang.gedung ? `${ruang.name} - ${ruang.gedung}` : ruang.name;
};

const DUMMY_DASHBOARD_DATA = {
  student: {
    namaLengkap: 'Kayla Saniyya Wardhany',
    nim: '100987926',
    studyProgramNama: 'S1 Sains Data (Data Science)',
    kelas: 'SD-01-08',
    angkatan: '2022',
    dosenWaliNama: 'Agatha Dinarah Sri Rumestri',
  },
  sidang: {
    berkasSidang: '3/3 (Lolos)',
    catatanKehadiran: 'Hadir 15 menit lebih awal · Jas almamater',
    skema: 'Sidang Reguler',
  },
  tugasAkhir: {
    statusVariant: 'success',
    statusLabel: 'SK Aktif',
    judul:
      'Implementasi Gradient Boosting dan SHAP untuk Prediksi Churn Pelanggan pada Platform E-Commerce',
    pembimbing1: 'Dr. Ahmad Fauzi',
    pembimbing2: 'Agatha Dinarah Sri Rumestri, M.T.',
    nomorSk: '042/SK-TA/FIF/2026',
    masaBerlaku: 'Berlaku s.d. 30 Des 2026',
    kelompokKeahlian: 'Data Science & Intelligent Systems',
  },
  timeline: {
    periodeNama: 'Semester Ganjil 2026/2027',
    statusVariant: 'success',
    statusLabel: 'Sedang Berlangsung',
    items: [
      {
        id: 'pendaftaran-sidang',
        label: 'Pendaftaran Sidang',
        value: '1 Okt – 30 Nov 2026',
        icon: 'calendar',
        isActive: false,
      },
      {
        id: 'pelaksanaan-sidang',
        label: 'Pelaksanaan Sidang',
        value: '7 Des – 19 Des 2026',
        icon: 'graduation',
        isActive: true,
      },
      {
        id: 'pendaftaran-yudisium',
        label: 'Pendaftaran Yudisium',
        value: '21 Des – 30 Des 2026',
        icon: 'clock',
        isActive: false,
      },
      {
        id: 'batas-revisi',
        label: 'Batas Akhir Revisi',
        value: '28 Des 2026',
        icon: 'file',
        isActive: false,
      },
    ],
  },
  progressList: [
    {
      id: 'sk-ta',
      tahapan: 'Pengajuan SK Tugas Akhir',
      statusVariant: 'success',
      statusLabel: 'Aktif',
      iconType: 'default',
      ringkasan: 'SK 042/SK-TA/FIF/2026 · Berlaku s.d. 30 Des 2026',
      aksiLabel: 'Lihat SK TA',
      aksiPath: '/mahasiswa/pengajuan-sk',
    },
    {
      id: 'sidang',
      tahapan: 'Pendaftaran & Pelaksanaan Sidang',
      statusVariant: 'success',
      statusLabel: 'Terjadwal',
      iconType: 'default',
      ringkasan: 'Berkas 3/3 lolos · Sidang 8 Des 2026 (09:00 WIB)',
      aksiLabel: 'Detail Sidang',
      aksiPath: '/mahasiswa/pendaftaran-sidang',
    },
    {
      id: 'yudisium',
      tahapan: 'Pendaftaran Yudisium',
      statusVariant: 'locked',
      statusLabel: 'Menunggu Sidang',
      iconType: 'lock',
      ringkasan: 'Dibuka setelah pelaksanaan sidang dan revisi disetujui penguji',
      aksiLabel: 'Persyaratan Yudisium',
      aksiPath: '/mahasiswa/pendaftaran-yudisium',
    },
    {
      id: 'skl',
      tahapan: 'Penerbitan SKL & Transkrip',
      statusVariant: 'locked',
      statusLabel: 'Belum Terbit',
      iconType: 'skl',
      ringkasan: 'Tersedia untuk diunduh setelah kelulusan yudisium disahkan',
      aksiLabel: 'Lihat Status SKL',
      aksiPath: '/mahasiswa/pendaftaran-yudisium',
    },
  ],
};

const StatusIcon = ({ variant, type = 'default' }) => {
  if (type === 'lock') return <Lock size={14} />;
  if (type === 'skl') return <UserCheck size={14} />;
  if (variant === 'success') return <CheckCircle2 size={14} />;
  if (variant === 'warning' || variant === 'danger') return <AlertCircle size={14} />;
  if (variant === 'info') return <Clock size={14} />;
  return <Lock size={14} />;
};

const StatusIndicator = ({ variant, label, iconType = 'default', extraText = null }) => (
  <span className={`dash-status-inline is-${variant}`}>
    <StatusIcon variant={variant} type={iconType} />
    <span>{label}</span>
    {extraText && (
      <>
        <span className="dash-status-dot">·</span>
        <span className="dash-status-countdown">{extraText}</span>
      </>
    )}
  </span>
);

const TimelineIcon = ({ type }) => {
  if (type === 'graduation') return <GraduationCap size={13} />;
  if (type === 'clock') return <Clock size={13} />;
  if (type === 'file') return <FileText size={13} />;
  return <Calendar size={13} />;
};

const DashboardMahasiswa = () => {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const { user, profile } = useAuth();
  const { student } = useStudent();
  const mahasiswaId = student?.mahasiswaId || profile?.id || user?.id;

  // Jadwal sidang yang dipublikasikan ke mahasiswa (bagian lain dashboard masih data contoh)
  const [jadwal, setJadwal] = useState({ loading: true, error: false, reg: null });
  const [isMarkingRead, setIsMarkingRead] = useState(false);

  useEffect(() => {
    if (!mahasiswaId) return undefined;
    let active = true;
    getSidangRegistrationByStudentId(mahasiswaId)
      .then((res) => {
        if (active) setJadwal({ loading: false, error: false, reg: res?.data ?? res ?? null });
      })
      .catch((err) => {
        console.error('Gagal memuat jadwal sidang:', err);
        if (active) setJadwal({ loading: false, error: true, reg: null });
      });
    return () => { active = false; };
  }, [mahasiswaId]);

  const reg = jadwal.reg;
  // tglSidang null sampai periode dipublikasikan
  const isJadwalTerbit = Boolean(reg?.isPublished && reg?.tglSidang);
  const isInfoBaru = isJadwalTerbit && reg?.isInfoPenjadwalanReaded === false;

  const handleTandaiDibaca = async () => {
    if (!reg?.id || isMarkingRead) return;
    setIsMarkingRead(true);
    try {
      await markInfoPenjadwalanRead(reg.id);
      setJadwal((prev) => ({ ...prev, reg: { ...prev.reg, isInfoPenjadwalanReaded: true } }));
    } catch (err) {
      console.error('Gagal menandai info jadwal:', err);
    } finally {
      setIsMarkingRead(false);
    }
  };

  const dummy = DUMMY_DASHBOARD_DATA;
  const namaDisplay = student?.namaLengkap || user?.username || dummy.student.namaLengkap;
  const nimDisplay = student?.nim || dummy.student.nim;
  const prodiDisplay = student?.studyProgramNama || dummy.student.studyProgramNama;
  const kelasDisplay = student?.kelas || dummy.student.kelas;
  const angkatanDisplay = student?.angkatan || dummy.student.angkatan;
  const dosenWaliDisplay = student?.dosenWaliNama || dummy.student.dosenWaliNama;

  const tglSidang = isJadwalTerbit ? reg.tglSidang : null;
  const tanggalSidangFormatted = jadwal.loading ? 'Memuat…' : formatTanggalWib(tglSidang);
  const waktuFormatted = jadwal.loading ? 'Memuat…' : (isJadwalTerbit ? formatWaktuSidang(reg) : '—');
  const batasRevisiFormatted = tglSidang ? formatDateShort(addBusinessDays(tglSidang, 5)) : '—';
  const countdownText = tglSidang ? calculateCountdownLabel(tglSidang) : null;
  const lokasiText = isJadwalTerbit ? (formatLokasi(reg.ruanganSidang) || 'Ruangan belum ditentukan') : null;
  const sidangStatus = jadwal.loading
    ? { variant: 'neutral', label: 'Memuat' }
    : jadwal.error
      ? { variant: 'danger', label: 'Gagal Dimuat' }
      : isJadwalTerbit
        ? { variant: 'success', label: countdownText ? 'Terjadwal' : 'Telah Dilaksanakan' }
        : { variant: 'info', label: 'Belum Dipublikasikan' };
  const pembimbing1Text = reg?.dosenPembimbing1?.name || '—';
  const pembimbing2Text = reg?.dosenPembimbing2?.name || '—';
  const penguji1Text = isJadwalTerbit ? (reg.dosenPenguji1?.name || 'Belum ditentukan') : '—';
  const penguji2Text = isJadwalTerbit ? (reg.dosenPenguji2?.name || 'Belum ditentukan') : '—';

  const studentMetaItems = [
    nimDisplay ? `NIM ${nimDisplay}` : null,
    prodiDisplay,
    kelasDisplay ? `Kelas ${kelasDisplay}` : null,
    angkatanDisplay ? `Angkatan ${angkatanDisplay}` : null,
    dosenWaliDisplay ? `Dosen Wali: ${dosenWaliDisplay}` : null,
  ].filter(Boolean);

  return (
    <div className="dash-layout">
      <SidebarMahasiswa isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div id="main-content" className="dash-main-wrapper">
        <header className="topbar">
          <button
            type="button"
            className="topbar-toggle"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label="Toggle menu navigasi"
          >
            <Menu size={20} />
          </button>
          <div className="topbar-brand">Beranda</div>
        </header>

        <main className="page-body dash-container">
          <section className="dash-card dash-hero-card">
            <div className="dash-hero-info">
              <h1 className="dash-hero-title">Halo, {namaDisplay}</h1>
              <div className="dash-hero-meta">
                {studentMetaItems.map((item, idx) => (
                  <React.Fragment key={item}>
                    {idx > 0 && <span className="dash-meta-sep">·</span>}
                    <span>{item}</span>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </section>

          <section className="dash-two-col-grid">
            <article className="dash-card dash-panel-card">
              <div className="dash-panel-header">
                <div className="dash-panel-title-wrap">
                  <GraduationCap size={18} className="dash-panel-icon" />
                  <h2 className="dash-panel-title">Pelaksanaan Sidang</h2>
                </div>
                <StatusIndicator
                  variant={sidangStatus.variant}
                  label={sidangStatus.label}
                  extraText={countdownText}
                />
              </div>

              <div className="dash-panel-body">
                {isInfoBaru && (
                  <div className="dash-info-banner" role="status">
                    <BellRing size={15} className="dash-info-banner-icon" />
                    <span className="dash-info-banner-text">
                      Jadwal sidang Anda sudah dipublikasikan atau baru diperbarui. Periksa tanggal, waktu, ruangan, dan dosen penguji.
                    </span>
                    <button type="button" className="dash-info-banner-btn" onClick={handleTandaiDibaca} disabled={isMarkingRead}>
                      {isMarkingRead ? 'Menyimpan…' : 'Tandai sudah dibaca'}
                    </button>
                  </div>
                )}

                {!jadwal.loading && !isJadwalTerbit && (
                  <p className="dash-schedule-empty">
                    {jadwal.error
                      ? 'Jadwal sidang tidak dapat dimuat. Silakan muat ulang halaman.'
                      : 'Jadwal sidang akan tampil di sini setelah dipublikasikan oleh admin akademik.'}
                  </p>
                )}

                <div className="dash-schedule-strip">
                  <div className="dash-schedule-cell">
                    <span className="dash-field-label">Tanggal Sidang</span>
                    <span className="dash-field-value">{tanggalSidangFormatted}</span>
                  </div>
                  <div className="dash-schedule-cell">
                    <span className="dash-field-label">Waktu</span>
                    <span className="dash-field-value">{waktuFormatted}</span>
                  </div>
                  <div className="dash-schedule-cell">
                    <span className="dash-field-label">Batas Revisi</span>
                    <span className="dash-field-value">{batasRevisiFormatted}</span>
                  </div>
                </div>

                {lokasiText && (
                  <div className="dash-location-row">
                    <MapPin size={14} className="dash-location-icon" />
                    <span>{lokasiText}</span>
                  </div>
                )}

                <div className="dash-divider" />

                <div className="dash-examiner-section">
                  <div className="dash-sub-heading">Dosen Penguji & Pembimbing</div>
                  <div className="dash-examiner-grid">
                    <div className="dash-examiner-item">
                      <span className="dash-field-label">Pembimbing 1</span>
                      <span className="dash-field-value-sm">{pembimbing1Text}</span>
                    </div>
                    <div className="dash-examiner-item">
                      <span className="dash-field-label">Pembimbing 2</span>
                      <span className="dash-field-value-sm">{pembimbing2Text}</span>
                    </div>
                    <div className="dash-examiner-item">
                      <span className="dash-field-label">Penguji 1</span>
                      <span className="dash-field-value-sm">{penguji1Text}</span>
                    </div>
                    <div className="dash-examiner-item">
                      <span className="dash-field-label">Penguji 2</span>
                      <span className="dash-field-value-sm">{penguji2Text}</span>
                    </div>
                  </div>
                </div>

                <div className="dash-divider" />

                <div className="dash-checklist-row">
                  <div className="dash-checklist-items">
                    <span className="dash-check-badge">
                      <CheckCircle2 size={14} className="dash-check-icon" />
                      <span>
                        Berkas Sidang: <strong>{dummy.sidang.berkasSidang}</strong>
                      </span>
                    </span>
                  </div>
                  <span className="dash-attendance-note">{dummy.sidang.catatanKehadiran}</span>
                </div>
              </div>

              <div className="dash-panel-footer">
                <span className="dash-footer-meta">
                  Skema: <strong>{dummy.sidang.skema}</strong>
                </span>
                <button
                  type="button"
                  className="dash-link-btn"
                  onClick={() => navigate('/mahasiswa/pendaftaran-sidang')}
                >
                  <span>Lihat Detail & Tata Tertib</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </article>

            <article className="dash-card dash-panel-card">
              <div className="dash-panel-header">
                <div className="dash-panel-title-wrap">
                  <BookOpen size={18} className="dash-panel-icon" />
                  <h2 className="dash-panel-title">Informasi Tugas Akhir</h2>
                </div>
                <StatusIndicator
                  variant={dummy.tugasAkhir.statusVariant}
                  label={dummy.tugasAkhir.statusLabel}
                />
              </div>

              <div className="dash-panel-body dash-ta-body">
                <div className="dash-ta-title-block">
                  <span className="dash-field-label">Judul Tugas Akhir</span>
                  <h3 className="dash-ta-heading">{dummy.tugasAkhir.judul}</h3>
                </div>

                <div className="dash-ta-meta-grid">
                  <div className="dash-ta-meta-item">
                    <span className="dash-field-label">Pembimbing 1</span>
                    <span className="dash-field-value-sm">{dummy.tugasAkhir.pembimbing1}</span>
                  </div>
                  <div className="dash-ta-meta-item">
                    <span className="dash-field-label">Pembimbing 2</span>
                    <span className="dash-field-value-sm">{dummy.tugasAkhir.pembimbing2}</span>
                  </div>
                  <div className="dash-ta-meta-item">
                    <span className="dash-field-label">Nomor & Masa Berlaku SK</span>
                    <span className="dash-field-value-sm">{dummy.tugasAkhir.nomorSk}</span>
                    <span className="dash-field-sub">{dummy.tugasAkhir.masaBerlaku}</span>
                  </div>
                  <div className="dash-ta-meta-item">
                    <span className="dash-field-label">Kelompok Keahlian</span>
                    <span className="dash-field-value-sm">
                      {dummy.tugasAkhir.kelompokKeahlian}
                    </span>
                  </div>
                </div>
              </div>

              <div className="dash-panel-footer">
                <span className="dash-footer-meta">Perubahan judul atau pembimbing?</span>
                <button
                  type="button"
                  className="dash-link-btn"
                  onClick={() => navigate('/mahasiswa/pembaruan-sk')}
                >
                  <span>Pembaruan SK</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </article>
          </section>

          <section className="dash-card dash-timeline-card">
            <div className="dash-timeline-header">
              <div>
                <span className="dash-timeline-overline">Timeline Periode Aktif</span>
                <h2 className="dash-timeline-title">{dummy.timeline.periodeNama}</h2>
              </div>
              <StatusIndicator
                variant={dummy.timeline.statusVariant}
                label={dummy.timeline.statusLabel}
              />
            </div>

            <div className="dash-timeline-grid">
              {dummy.timeline.items.map((item) => (
                <div
                  key={item.id}
                  className={`dash-timeline-cell ${item.isActive ? 'is-active' : ''}`}
                >
                  <div className="dash-timeline-cell-label">
                    <TimelineIcon type={item.icon} />
                    <span>{item.label}</span>
                  </div>
                  <div className="dash-timeline-cell-value">{item.value}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="dash-card dash-progress-card">
            <div className="dash-progress-header">
              <h2 className="dash-progress-title">Detail Progres Registrasi</h2>
              <span className="dash-progress-period">Periode {dummy.timeline.periodeNama}</span>
            </div>

            <div className="dash-table-wrapper">
              <table className="dash-progress-table">
                <thead>
                  <tr>
                    <th className="col-tahapan">Tahapan</th>
                    <th className="col-status">Status</th>
                    <th className="col-ringkasan">Ringkasan</th>
                    <th className="col-aksi">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {dummy.progressList.map((row) => (
                    <tr key={row.id}>
                      <td className="dash-stage-name">{row.tahapan}</td>
                      <td>
                        <StatusIndicator
                          variant={row.statusVariant}
                          label={row.statusLabel}
                          iconType={row.iconType}
                        />
                      </td>
                      <td className="dash-stage-summary">{row.ringkasan}</td>
                      <td className="col-aksi">
                        <div className="dash-row-actions">
                          <button
                            type="button"
                            className="dash-link-btn"
                            onClick={() => navigate(row.aksiPath)}
                          >
                            {row.aksiLabel}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </main>

        <footer className="dash-footer">
          <p>Telkom University Purwokerto — Divisi Akademik dan Sistem Informasi</p>
        </footer>
      </div>
    </div>
  );
};

export default DashboardMahasiswa;