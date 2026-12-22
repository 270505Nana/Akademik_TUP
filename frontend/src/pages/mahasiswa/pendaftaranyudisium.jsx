import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Check, Menu, AlertTriangle, CheckCircle2, Clock, Mail, Loader, ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import "../../components/mahasiswa/yudisium/yudisium.css";

import { useYudisiumContext, YudisiumFormProvider } from "../../context/YudisiumFormContext";
import { useAuth } from "../../context/AuthContext";
import { useStudent } from "../../context/StudentContext";
import Step1Yudisium from "../../components/mahasiswa/yudisium/Step1Yudisium";
import Step2Yudisium from "../../components/mahasiswa/yudisium/Step2Yudisium";
import CustomAlert from "../../components/common/CustomAlert";
import SidebarMahasiswa from "../../components/sidebar/SidebarMahasiswa";
import { SECTIONS } from "../../components/mahasiswa/yudisium/yudisiumDocument";

import {
  getLecturers,
  getAllLecturers,
  saveYudisiumRegistration,
  submitYudisiumRegistration,
  getActiveYudisiumPeriod,
  getYudisiumTemplates,
  getMyYudisiumRegistrations,
  getSidangRegistrationByStudentId,
} from "../../service/api";
import { getLatestCompletedDocName } from "../../utils/documentHelper";

const STEP1_REQUIRED = [
  { key: "program", label: "Program" },
  { key: "ipk", label: "IPK" },
  { key: "tak", label: "TAK" },
  { key: "judulTugasAkhirIndonesia", label: "Judul Tugas Akhir (Indonesia)" },
  { key: "judulTugasAkhirInggris", label: "Judul Tugas Akhir (Inggris)" },
  { key: "skemaSidang", label: "Skema Sidang" },
  { key: "tglSidang", label: "Tanggal Sidang" },
  { key: "dosenPembimbing1Id", label: "Dosen Pembimbing 1" }
];

const YUDISIUM_SKEMA_OPTIONS = ["Sidang Reguler", "Non Sidang", "Capstone", "Sidang Khusus Prodi"];

// Tanggal disimpan BE dalam UTC (00:00Z / 23:59:59Z); tampilkan dalam UTC agar tidak maju 1 hari di WIB
const formatPeriodDate = (value) => {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
};

const HELPDESK_URL = "https://wa.me/6285117001281";

// Tombol helpdesk (sama dengan banner Step 1)
const HelpdeskBadge = () => (
  <a
    className="contact-person-badge"
    href={HELPDESK_URL}
    target="_blank"
    rel="noopener noreferrer"
    style={{
      background: "#C0182A",
      color: "#fff",
      padding: "10px 16px",
      borderRadius: "8px",
      display: "inline-flex",
      alignItems: "center",
      gap: "8px",
      fontSize: "12px",
      fontWeight: 700,
      textDecoration: "none",
      flexShrink: 0,
      marginTop: 0,
    }}
  >
    <Mail size={15} style={{ flexShrink: 0 }} />
    <span>Contact Person : Helpdesk Layanan Sidang-Yudisium TUP</span>
  </a>
);

const BANNER_TONES = {
  info: { bg: "#EFF6FF", border: "#BFDBFE", iconBg: "#DBEAFE", icon: "#2563EB", title: "#1E3A8A", text: "#1D4ED8", badgeColor: "#1E40AF" },
  success: { bg: "#F0FDF4", border: "#BBF7D0", iconBg: "#DCFCE7", icon: "#16A34A", title: "#166534", text: "#15803D", badgeColor: "#166534" },
  warning: { bg: "#FFFBEB", border: "#FDE68A", iconBg: "#FEF3C7", icon: "#D97706", title: "#92400E", text: "#B45309", badgeColor: "#92400E" },
};

// Banner status: ikon, judul, label, deskripsi, detail (opsional), helpdesk
const StatusBanner = ({ tone = "info", icon, title, badge, description, children }) => {
  const BannerIcon = icon;
  const c = BANNER_TONES[tone] || BANNER_TONES.info;
  const hasDetail = Boolean(children);

  return (
    <div
      className="info-banner"
      style={{
        background: c.bg,
        border: `1px solid ${c.border}`,
        borderRadius: "12px",
        padding: "16px 20px",
        marginBottom: "24px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: "16px",
      }}
    >
      <div style={{ display: "flex", alignItems: hasDetail ? "flex-start" : "center", gap: "12px", flex: "1 1 320px", minWidth: 0 }}>
        <div
          className="banner-icon-container"
          style={{ width: "40px", height: "40px", background: c.iconBg, borderRadius: "50%", flexShrink: 0 }}
        >
          <BannerIcon color={c.icon} size={20} />
        </div>
        <div className="banner-content">
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px", flexWrap: "wrap" }}>
            <h4 style={{ margin: 0, color: c.title, fontWeight: 800, fontSize: "15px" }}>{title}</h4>
            {badge && (
              <span style={{ background: c.iconBg, color: c.badgeColor, fontSize: "10px", fontWeight: 800, padding: "2px 8px", borderRadius: "4px" }}>
                {badge}
              </span>
            )}
          </div>
          <p style={{ margin: 0, fontSize: "13px", color: c.text, lineHeight: 1.5 }}>{description}</p>
          {hasDetail && (
            <div
              style={{
                marginTop: "10px",
                background: "#fff",
                padding: "10px 14px",
                borderRadius: "8px",
                border: `1px solid ${c.border}`,
                display: "flex",
                flexDirection: "column",
                gap: "4px",
                fontSize: "12.5px",
                color: c.title,
              }}
            >
              {children}
            </div>
          )}
        </div>
      </div>
      <HelpdeskBadge />
    </div>
  );
};

/** Isi tanggal & skema dari data sidang. keepStoredSkema: pertahankan skema tersimpan (sudah submit). */
const applySidangScheduleFields = (sidangRegistration, dispatch, { keepStoredSkema = false } = {}) => {
  if (!sidangRegistration) return;

  if (sidangRegistration.tglSidang) {
    const tglIso = new Date(sidangRegistration.tglSidang).toISOString();
    dispatch({ type: "UPDATE_FIELD", field: "tglSidang", value: tglIso });
  }

  // Utamakan skema final admin, lalu skema pengajuan
  const rawSkema = (sidangRegistration.skemaSidangFinal || sidangRegistration.skemaSidang || "").trim();
  // Data lama: "Reguler" -> "Sidang Reguler"
  const skema = rawSkema === "Reguler" ? "Sidang Reguler" : rawSkema;
  if (!keepStoredSkema && skema && YUDISIUM_SKEMA_OPTIONS.includes(skema)) {
    dispatch({ type: "UPDATE_FIELD", field: "skemaSidang", value: skema });
  }
};

/** Pulihkan pendaftaran terbaru lalu terapkan data sidang (saat load & setelah submit). */
const restoreLatestYudisium = (registrations, sidangRegistration, dispatch) => {
  let latest = null;
  if (Array.isArray(registrations) && registrations.length > 0) {
    latest = [...registrations].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))[0];
    if (latest) dispatch({ type: "RESTORE_FROM_API", payload: latest });
  }
  const isSubmitted = Boolean(latest) && latest.isDraft === false;
  applySidangScheduleFields(sidangRegistration, dispatch, {
    keepStoredSkema: isSubmitted && Boolean(latest.skemaSidang),
  });
};

function validateStep1(data) {
  for (const field of STEP1_REQUIRED) {
    const val = data[field.key];
    if (val === undefined || val === null || val === "") return `Kolom "${field.label}" wajib diisi.`;
  }

  const ipk = Number(data.ipk);
  if (Number.isNaN(ipk) || ipk < 0 || ipk > 4) return "IPK harus berupa angka antara 0.00 sampai 4.00.";

  if (data.program === "Reguler" && Number(data.tak) < 60) return "Nilai TAK untuk program Reguler minimal 60.";
  if (data.program === "Alih Jenjang" && Number(data.tak) < 25) return "Nilai TAK untuk program Alih Jenjang minimal 25.";

  if (data.pengajuanCumlaude !== "Non Cumlaude" && data.skemaCumlaude.length === 0) {
    return "Skema Cumlaude wajib dipilih minimal satu opsi.";
  }
  if (data.pengajuanCumlaude !== "Non Cumlaude" && !data.evidenCumlaude.trim()) {
    return "Detail Publikasi / Prestasi wajib diisi jika mengajukan Cumlaude.";
  }
  if (data.dosenPembimbing1Id && data.dosenPembimbing2Id && String(data.dosenPembimbing1Id) === String(data.dosenPembimbing2Id)) {
    return "Dosen Pembimbing 1 dan Dosen Pembimbing 2 tidak boleh sama.";
  }
  return null;
}

const Stepper = ({ step }) => {
  const items = [
    { no: 1, label: "Data Diri Mahasiswa" },
    { no: 2, label: "Persyaratan Berkas" },
  ];
  return (
    <div className="sidang-stepper">
      {items.map((it, i) => {
        const isActive = step === it.no;
        const isDone = step > it.no;
        return (
          <React.Fragment key={it.no}>
            <div className={`sidang-step-item ${isActive ? "active" : ""} ${isDone ? "done" : ""}`}>
              <span className="sidang-step-circle">
                {isDone ? <Check size={12} strokeWidth={3} /> : it.no}
              </span>
              <span className="sidang-step-label">{it.label}</span>
            </div>
            {i < items.length - 1 && (
              <div className={`sidang-step-line ${isDone ? "done" : ""}`} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

function PendaftaranYudisiumContent() {
  const navigate = useNavigate();
  const { state, dispatch } = useYudisiumContext();
  const { user, profile } = useAuth();
  const { student } = useStudent();
  const { step, data, documents } = state;

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const handleToggleSidebar = () => {
    if (window.innerWidth < 992) {
      setSidebarOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  };
  const [isSavingStep1, setIsSavingStep1] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const isDirty = Boolean(state.isDirty);
  const [draftSavedBanner, setDraftSavedBanner] = useState(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lecturers, setLecturers] = useState([]);
  const [formAlert, setFormAlert] = useState(null);
  const [isSidangScheduleChecking, setIsSidangScheduleChecking] = useState(true);
  const [hasSidangSchedule, setHasSidangSchedule] = useState(false);
  // Data sidang terakhir, dipakai ulang setelah submit
  const sidangRegistrationRef = useRef(null);

  const registrationId = data.registrationId;
  const mahasiswaId = student?.mahasiswaId || profile?.id || user?.id;

  const isLocked = !data.isDraft && !data.isEdit;

  const studentInfo = {
    nama: student?.namaLengkap || profile?.name || user?.username || "-",
    nim: student?.nim || profile?.nim || "-",
    prodi: student?.studyProgramNama || profile?.studyProgram?.name || "-",
    phone: user?.phone || profile?.phone || user?.no_telp || "-",
  };

  useEffect(() => {
    getAllLecturers({ sortBy: "name" })
      .then((data) => {
        const list = Array.isArray(data) ? data : (data?.data || []);
        setLecturers(list);
      })
      .catch((err) => console.error("Gagal memuat data dosen:", err));

    const initData = async () => {
      setIsSidangScheduleChecking(true);
      try {
        if (!mahasiswaId) {
          setHasSidangSchedule(false);
          return;
        }

        const sidangRegistration = await getSidangRegistrationByStudentId(mahasiswaId);
        sidangRegistrationRef.current = sidangRegistration;
        const scheduled = Boolean(sidangRegistration?.tglSidang);
        setHasSidangSchedule(scheduled);

        if (!scheduled) return;

        const templates = await getYudisiumTemplates();
        dispatch({ type: "SET_DYNAMIC_DOCUMENTS", payload: templates });

        const drafts = await getMyYudisiumRegistrations(mahasiswaId);
        restoreLatestYudisium(drafts, sidangRegistration, dispatch);
      } catch (err) {
        console.error("Gagal inisialisasi data Yudisium:", err);
        setHasSidangSchedule(false);
      } finally {
        dispatch({ type: "SET_IS_DIRTY", value: false });
        setIsSidangScheduleChecking(false);
      }
    };

    initData();
  }, [dispatch, mahasiswaId]);

  useEffect(() => {
    const fetchPeriod = async () => {
      try {
        const activePeriod = await getActiveYudisiumPeriod();
        if (activePeriod) {
          dispatch({ type: "UPDATE_FIELD", field: "yudisiumRegistrationPeriodId", value: activePeriod.id });
        } else {
          dispatch({ type: "UPDATE_FIELD", field: "yudisiumRegistrationPeriodId", value: "" });
        }
      } catch (error) {
        console.error("Failed to fetch yudisium periods", error);
      }
    };
    fetchPeriod();
  }, [dispatch]);

  const setStep = (val) => {
    setFormAlert(null);
    dispatch({ type: "SET_STEP", value: val });
  };

  const buildSavePayload = () => ({
    ...(registrationId ? { id: registrationId } : {}),
    program: data.program,
    ipk: data.ipk === "" || data.ipk === undefined || data.ipk === null ? null : Number(data.ipk),
    tak: Number(data.tak),
    judulTugasAkhirIndonesia: data.judulTugasAkhirIndonesia,
    judulTugasAkhirInggris: data.judulTugasAkhirInggris,
    isDraft: true,
    tglSidang: data.tglSidang,
    skemaSidang: data.skemaSidang,
    pengajuanCumlaude: data.pengajuanCumlaude,
    skemaCumlaude: data.pengajuanCumlaude !== "Non Cumlaude" ? (Array.isArray(data.skemaCumlaude) ? data.skemaCumlaude.join(", ") : data.skemaCumlaude) : "",
    evidenCumlaude: data.pengajuanCumlaude !== "Non Cumlaude" ? data.evidenCumlaude : null,
    mahasiswaId: String(mahasiswaId),
    dosenWaliId: data.dosenWaliId && data.dosenWaliId !== "-" ? data.dosenWaliId : null,
    dosenPembimbing1Id: data.dosenPembimbing1Id ? String(data.dosenPembimbing1Id) : null,
    dosenPembimbing2Id: data.dosenPembimbing2Id ? String(data.dosenPembimbing2Id) : null,
    yudisiumRegistrationPeriodId: data.yudisiumRegistrationPeriodId || null
  });

  const handleSaveStep1 = async () => {
    setFormAlert(null);
    const error = validateStep1(data);
    if (error) {
      setFormAlert({ type: "error", title: "Validasi Gagal", msg: error });
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    try {
      setIsSavingStep1(true);
      const result = await saveYudisiumRegistration(buildSavePayload());
      const savedId = result?.id ?? result?.data?.id ?? null;

      if (savedId) {
        dispatch({ type: "UPDATE_FIELD", field: "registrationId", value: savedId });
      }

      setStep(2);
    } catch (e) {
      setFormAlert({ type: "error", title: "Gagal Menyimpan", msg: e.response?.data?.message || "Gagal menyimpan draft yudisium." });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setIsSavingStep1(false);
    }
  };

  const isStep2Complete = () => {
    let requiredSections = [SECTIONS.WAJIB];

    if (data.pengajuanCumlaude !== "Non Cumlaude") {
      if (data.skemaCumlaude.includes("Publikasi Jurnal")) requiredSections.push(SECTIONS.JURNAL);
      if (data.skemaCumlaude.includes("Pameran")) requiredSections.push(SECTIONS.PAMERAN);
      if (data.skemaCumlaude.includes("Prestasi Lomba")) requiredSections.push(SECTIONS.LOMBA);
      if (data.skemaCumlaude.includes("HKI/Paten")) requiredSections.push(SECTIONS.HKI);
    }

    const missingDocs = documents.filter(doc => {
      const isRequiredSection = requiredSections.includes(doc.section);
      const isOptional = doc.name.toLowerCase().includes("opsional");

      return isRequiredSection && !isOptional && doc.status !== "completed";
    });

    return missingDocs.length === 0;
  };

  const handleSaveDraft = async () => {
    setFormAlert(null);
    try {
      setIsSavingDraft(true);
      const result = await saveYudisiumRegistration(buildSavePayload());
      const savedId = result?.id ?? result?.data?.id ?? null;
      if (savedId && !registrationId) {
        dispatch({ type: "UPDATE_FIELD", field: "registrationId", value: savedId });
      }

      const latestName = getLatestCompletedDocName(documents, state.lastUploadedDocName);

      setDraftSavedBanner({ lastDocName: latestName });
      setFormAlert(null);
      dispatch({ type: "SET_IS_DIRTY", value: false });
      dispatch({ type: "SET_STEP", value: 1 });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      const errData = e.response?.data;
      const errMsg = Array.isArray(errData?.errors)
        ? errData.errors.join(", ")
        : errData?.message || "Gagal menyimpan draft yudisium. Silakan coba lagi.";
      setFormAlert({
        type: "error",
        title: "Gagal Menyimpan",
        msg: errMsg,
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleSubmit = async () => {
    setFormAlert(null);
    if (!registrationId) {
      setFormAlert({
        type: "error",
        title: "Gagal Submit",
        msg: "ID pendaftaran tidak ditemukan. Silakan kembali ke Step 1 dan klik 'Lanjutkan' terlebih dahulu.",
      });
      return;
    }

    try {
      setIsSubmitting(true);
      await submitYudisiumRegistration({
        ...buildSavePayload(),
        id: registrationId,
        isDraft: false
      });

      setDraftSavedBanner(null);
      dispatch({ type: "SET_IS_DIRTY", value: false });
      dispatch({ type: "SET_STEP", value: 1 });
      setFormAlert({
        type: "success",
        title: "Pendaftaran Berhasil!",
        msg: "Pendaftaran berhasil dikirim. Tim akademik akan memverifikasi berkas yang telah dilampirkan"
      });
      window.scrollTo({ top: 0, behavior: "smooth" });

      if (mahasiswaId) {
        const drafts = await getMyYudisiumRegistrations(mahasiswaId);
        restoreLatestYudisium(drafts, sidangRegistrationRef.current, dispatch);
      }
    } catch (e) {
      setFormAlert({ type: "error", title: "Gagal Submit", msg: e.response?.data?.message || "Gagal mengirim pendaftaran." });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStatusBanner = () => {
    if (!data.registrationId) return null;

    // Approve -> Menunggu Sidang Yudisium (periode bisa dipindah); finalize -> Hasil Sidang Ditetapkan
    const beStatus = (data.status || '').trim().toLowerCase();
    const isApprovedByStatus = beStatus === 'menunggu sidang yudisium' || beStatus === 'hasil sidang ditetapkan';

    if (data.yudisiumPeriodId || isApprovedByStatus) {
      const isFinalized = beStatus === 'hasil sidang ditetapkan' || Boolean(data.predikatYudisium || data.pengajuanCumlaudeFinal);
      const periodInfo = data.yudisiumPeriod;
      const hasDetail = Boolean(periodInfo || data.predikatYudisium || data.pengajuanCumlaudeFinal || data.message);

      return (
        <StatusBanner
          tone={isFinalized ? 'success' : 'info'}
          icon={isFinalized ? CheckCircle2 : Clock}
          title={isFinalized ? 'Hasil Sidang Yudisium Ditetapkan' : 'Pendaftaran Yudisium Disetujui'}
          badge={isFinalized ? 'FINAL' : 'MENUNGGU SIDANG YUDISIUM'}
          description={isFinalized
            ? 'Selamat! Hasil sidang yudisium Anda telah ditetapkan oleh admin akademik.'
            : 'Selamat! Berkas pendaftaran yudisium telah diverifikasi dan disetujui. Status Anda saat ini Menunggu Sidang Yudisium.'}
        >
          {hasDetail && (
            <>
              {periodInfo && (
                <div>
                  {/* Sebelum final, periode masih bisa berubah */}
                  <strong>{isFinalized ? 'Periode Pelaksanaan:' : 'Rencana Periode Pelaksanaan:'}</strong>{' '}
                  {periodInfo.name || '-'} ({formatPeriodDate(periodInfo.startDate)} — {formatPeriodDate(periodInfo.endDate)})
                  {!isFinalized && (
                    <div style={{ marginTop: '2px', fontSize: '11.5px', color: '#64748B', fontStyle: 'italic' }}>
                      Periode dapat berubah sesuai keputusan admin akademik. Setiap perubahan akan disertai catatan akademik di halaman ini.
                    </div>
                  )}
                </div>
              )}
              {data.pengajuanCumlaudeFinal && (
                <div>
                  <strong>Skema Final:</strong> {data.pengajuanCumlaudeFinal}
                  {data.skemaCumlaudeFinal && data.skemaCumlaudeFinal !== '-' && data.skemaCumlaudeFinal !== data.pengajuanCumlaudeFinal ? ` (${data.skemaCumlaudeFinal})` : ''}
                </div>
              )}
              {data.predikatYudisium && (
                <div><strong>Predikat Yudisium:</strong> {data.predikatYudisium}</div>
              )}
              {data.message && (
                <div><strong>Catatan Akademik:</strong> {data.message}</div>
              )}
            </>
          )}
        </StatusBanner>
      );
    }

    if (data.isEdit) {
      return (
        <StatusBanner
          tone="warning"
          icon={AlertTriangle}
          title="Dokumen Pendaftaran Perlu Diperbaiki"
          badge="PERLU PERBAIKAN"
          description={
            <>
              Tim akademik memberikan catatan: <strong>"{data.message}"</strong>. Silakan perbaiki pengajuan melalui formulir di bawah ini, kemudian kirim ulang.
            </>
          }
        >
          <div><strong>Batas Waktu Perbaikan:</strong> {formatPeriodDate(data.isEdit)}</div>
        </StatusBanner>
      );
    }

    if (!data.isDraft) {
      return (
        <StatusBanner
          tone="info"
          icon={Clock}
          title="Pendaftaran Sedang Diproses"
          badge="MENUNGGU VERIFIKASI"
          description="Pendaftaran yudisium telah berhasil dikirim dan sedang menunggu proses verifikasi oleh tim akademik. Mohon pantau halaman ini secara berkala."
        />
      );
    }

    return null;
  };

  return (
    <div className={`flex min-h-screen ${sidebarCollapsed ? 'sidebar-hidden' : ''}`} style={{ background: "#F4F6FB" }}>
      <SidebarMahasiswa isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div id="yudisium-main" className="flex-1 relative">
        <header className="sidang-topbar">
          <button className="sidang-topbar-toggle" onClick={handleToggleSidebar} aria-label="Toggle Menu">
            <Menu size={20} color="#fff" />
          </button>
          <div className="sidang-topbar-brand">Registrasi Yudisium</div>
        </header>

        <div className="page-wrapper sidang-wrapper">
          {!isSidangScheduleChecking && hasSidangSchedule && <Stepper step={step} />}
          <div className={`simta-container${isSidangScheduleChecking || !hasSidangSchedule ? " sidang-loading-wrap" : ""}`}>
            {isSidangScheduleChecking ? (
              <div className="skta-warning sidang-loading-card">
                <Loader
                  size={40}
                  color="#C0182A"
                  style={{ animation: "spin 1s linear infinite", marginBottom: "20px" }}
                />
                <h2 className="skta-warning-title" style={{ fontSize: "22px", fontWeight: 800, color: "#1E293B", margin: "0 0 10px" }}>
                  Memuat Data Pendaftaran
                </h2>
                <p className="skta-warning-text" style={{ fontSize: "15px", color: "#64748B", margin: 0, lineHeight: 1.6 }}>
                  Sistem sedang memeriksa jadwal sidang dan data pendaftaran yudisium.
                </p>
              </div>
            ) : !hasSidangSchedule ? (
              <div className="skta-warning sidang-warning-card">
                <div className="sidang-icon-circle-warning">
                  <AlertTriangle size={28} color="#D97706" />
                </div>
                <h2 className="skta-warning-title" style={{ fontSize: "18px", fontWeight: 800, color: "#92400E", margin: "0 0 8px" }}>
                  Pendaftaran Yudisium Belum Tersedia
                </h2>
                <p className="skta-warning-text" style={{ fontSize: "14px", color: "#B45309", margin: "0 0 24px", lineHeight: 1.6, maxWidth: "460px" }}>
                  Jadwal sidang kamu belum ditetapkan. Yudisium hanya bisa didaftarkan setelah sidang dijadwalkan.
                </p>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => navigate("/mahasiswa/dashboard")}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "10px 24px",
                    fontSize: "13px",
                    fontWeight: 700,
                    borderRadius: "8px",
                    background: "#C0182A",
                    color: "#fff",
                    border: "none",
                    cursor: "pointer",
                    transition: "background 0.2s",
                  }}
                >
                  <ArrowLeft size={16} />
                  <span>Kembali ke Dashboard</span>
                </button>
              </div>
            ) : (
              <>
                {formAlert && (
                  <div style={{ marginBottom: "1.25rem" }}>
                    <CustomAlert type={formAlert.type} title={formAlert.title} message={formAlert.msg} />
                  </div>
                )}

                <main>
                  {renderStatusBanner()}
                  {step === 1 ? (
                    <Step1Yudisium
                      studentInfo={studentInfo}
                      lecturers={lecturers}
                      readOnly={isLocked}
                      draftBanner={draftSavedBanner}
                      onCloseDraftBanner={() => setDraftSavedBanner(null)}
                      isRevisionActive={!!data.isEdit}
                    />
                  ) : (
                    <Step2Yudisium registrationId={registrationId} studentInfo={studentInfo} setFormAlert={setFormAlert} readOnly={isLocked} />
                  )}
                </main>

                <footer className="footer-nav">
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <button className="btn-pagination" onClick={() => setStep(1)} disabled={step === 1 || isSubmitting}>
                      <ChevronLeft size={16} color="#334155" strokeWidth={2.5} />
                    </button>
                    <div className={`page-num ${step === 1 ? "active" : ""}`} onClick={() => setStep(1)}>1</div>
                    <div className={`page-num ${step === 2 ? "active" : ""}`} onClick={() => setStep(2)}>2</div>
                    <button className="btn-pagination" onClick={() => setStep(2)} disabled={step === 2 || isSubmitting}>
                      <ChevronRight size={16} strokeWidth={2.5} />
                    </button>
                  </div>

                  {step === 1 ? (
                    isLocked ? (
                      <button className="btn-primary" onClick={() => setStep(2)} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        Lanjut ke Dokumen <ChevronRight size={16} />
                      </button>
                    ) : (
                      <button className="btn-primary" onClick={handleSaveStep1} disabled={isSavingStep1}>
                        {isSavingStep1 ? "Menyimpan..." : "Lanjutkan"}
                      </button>
                    )
                  ) : (
                    !isLocked && (
                      isStep2Complete() ? (
                        <button className="btn-primary" onClick={handleSubmit} disabled={isSubmitting || !registrationId}>
                          {isSubmitting ? "Mengirim..." : "Submit Pendaftaran"}
                        </button>
                      ) : (
                        <button
                          className="btn-primary"
                          onClick={handleSaveDraft}
                          disabled={isSavingDraft || !registrationId || !isDirty}
                          style={{
                            background: '#F59E0B',
                            color: '#fff',
                            border: 'none',
                            opacity: (isSavingDraft || !registrationId || !isDirty) ? 0.5 : 1,
                            cursor: (isSavingDraft || !registrationId || !isDirty) ? 'not-allowed' : 'pointer',
                          }}
                        >
                          {isSavingDraft ? "Menyimpan..." : "Simpan Draft"}
                        </button>
                      )
                    )
                  )}
                </footer>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PendaftaranYudisium() {
  return (
    <YudisiumFormProvider>
      <PendaftaranYudisiumContent />
    </YudisiumFormProvider>
  );
}