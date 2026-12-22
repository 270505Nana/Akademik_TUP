import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Select from 'react-select';
import {
  Info,
  MessageCircle,
  User,
  Phone,
  GraduationCap,
  UploadCloud,
  FileText,
  AlertTriangle,
  FileBadge,
  CheckCircle,
  Loader,
  Clock,
  RefreshCw,
  AlertCircle,
  Menu,
  Eye,
  Download,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useStudent } from '../../context/StudentContext';
import api, {
  getLecturers,
  getSKTARequest,
  getAllSktaRequests,
  submitSKTARequest,
  submitFinalSKTARequest,
  downloadTemplate,
  downloadSK,
  downloadEvidence,
  downloadFileFromUrl,
} from '../../service/api';
import {
  determineSkStatus,
  getSubmissionMode,
  isMainPageCategory,
  STATUS_SK,
  SKTA_CATEGORY,
  isSkEditable,
} from '../../components/common/Skstatushelper';
import CustomAlert from '../../components/common/CustomAlert';
import SidebarMahasiswa from '../../components/sidebar/SidebarMahasiswa';
import '../../style/css/mahasiswa/pengajuansk.css';

const ALLOWED_FILE_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];
const MAX_FILE_SIZE_BYTES = 3 * 1024 * 1024;
const TEMPLATE_EVIDENCE_CODE = 'permohonan-skta-pengajuan-skta-evidence-approve-dospem-kk';

const KELOMPOK_KEILMUAN = [
  { id: 'kk1', researchGroupId: 1, label: 'ELECTRONICS AND TELECOMMUNICATIONS SCIENCE' },
  { id: 'kk2', researchGroupId: 2, label: 'INDUSTRIAL SYSTEMS ENGINEERING' },
  { id: 'kk3', researchGroupId: 3, label: 'MEDIA, DESIGN AND CREATIVE INNOVATION' },
  { id: 'kk4', researchGroupId: 4, label: 'APPLIED ARTIFICIAL INTELLIGENCE' },
  { id: 'kk5', researchGroupId: 5, label: 'CYBER SECURITY, IOT, AND CLOUD SYSTEM' },
  { id: 'kk6', researchGroupId: 6, label: 'DATA SCIENCE AND OPTIMIZATION' },
  { id: 'kk7', researchGroupId: 7, label: 'BIOENGINEERING, FOOD TECHNOLOGY AND ADVANCE MATERIAL' },
  { id: 'kk8', researchGroupId: 8, label: 'SOFTWARE ENGINEERING AND MULTIMEDIA' },
];

const SELECT_STYLES = {
  control: (base, state) => ({
    ...base,
    paddingLeft: '32px',
    backgroundColor: state.isDisabled ? '#F3F4F6' : '#F9FAFB',
    border: `1.5px solid ${state.isFocused ? '#C0182A' : '#E5E7EB'}`,
    borderRadius: '6px',
    fontSize: '12.5px',
    minHeight: '40px',
    boxShadow: state.isFocused ? '0 0 0 3px rgba(192,24,42,0.1)' : 'none',
    '&:hover': { borderColor: state.isDisabled ? '#E5E7EB' : '#C0182A' },
    cursor: state.isDisabled ? 'not-allowed' : 'default',
  }),
  valueContainer: (base) => ({ ...base, padding: '0 6px' }),
  option: (base, state) => ({
    ...base,
    fontSize: '11.5px',
    backgroundColor: state.isSelected ? '#C0182A' : state.isFocused ? '#FEF2F2' : '#fff',
    color: state.isSelected ? '#fff' : '#374151',
  }),
};

const extractExtension = (filepath, fallback = '.pdf') => {
  if (!filepath || typeof filepath !== 'string') return fallback;
  const match = filepath.match(/\.[a-zA-Z0-9]+$/);
  return match ? match[0].toLowerCase() : fallback;
};

const isOwnedByStudent = (record, mahasiswaId) => {
  if (!record || !mahasiswaId) return false;
  const targetId = String(mahasiswaId);
  return (
    String(record.mahasiswaId) === targetId ||
    String(record.studentId) === targetId ||
    String(record.mahasiswa?.id) === targetId ||
    String(record.student?.id) === targetId
  );
};

const matchLecturerOption = (lecturerObj, lecturerId, options) => {
  if (lecturerObj) {
    return {
      value: String(lecturerObj.id),
      label: `${lecturerObj.kodeDosen || ''} — ${lecturerObj.name || ''}`,
      nama: lecturerObj.name || '',
      researchGroupId: lecturerObj.researchGroupId ?? null,
    };
  }
  return options.find((opt) => String(opt.value) === String(lecturerId)) ?? null;
};

const resolveKelompokKeilmuan = (researchGroupObj, researchGroupId) => {
  if (researchGroupObj?.name) return researchGroupObj.name.toUpperCase();
  if (researchGroupId == null) return '';
  return (
    KELOMPOK_KEILMUAN.find(
      (kk) => String(kk.researchGroupId) === String(researchGroupId)
    )?.label || ''
  );
};

const validateSubmissionForm = ({ judulIndo, judulInggris, kode1, kode2, actualFile, submissionMode }) => {
  if (!judulIndo?.trim()) return 'Judul Tugas Akhir (Bahasa Indonesia) wajib diisi.';
  if (!judulInggris?.trim()) return 'Judul Tugas Akhir (Bahasa Inggris) wajib diisi.';
  if (!kode1?.value) return 'Dosen Pembimbing 1 wajib dipilih.';
  if (!kode2?.value) return 'Dosen Pembimbing 2 wajib dipilih.';
  if (String(kode1.value) === String(kode2.value)) {
    return 'Dosen Pembimbing 1 dan 2 tidak boleh sama.';
  }
  if (submissionMode === 'create-baru' && !actualFile) {
    return 'Dokumen evidence wajib diunggah.';
  }
  return null;
};

const parseBackendError = (err) => {
  const data = err.response?.data;
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    return {
      title: data.message || 'Periksa kembali formulirmu',
      message: data.errors.map((e) => `• ${e.message}`).join('\n'),
    };
  }
  if (data?.message) {
    return { title: 'Gagal mengirim pengajuan', message: data.message };
  }
  return {
    title: 'Gagal mengirim pengajuan',
    message: err.message || 'Terjadi kesalahan pada sistem. Silakan coba lagi.',
  };
};

const buildFinalFormData = ({
  requestId,
  mahasiswaId,
  category,
  judulIndo,
  judulInggris,
  dosen1Id,
  dosen2Id,
  evidenceFile,
}) => {
  const payload = new FormData();
  if (requestId) payload.append('id', String(requestId));
  payload.append('mahasiswaId', String(mahasiswaId));
  payload.append('category', String(category));
  payload.append('judulProposalIndonesia', judulIndo.trim());
  payload.append('judulProposalInggris', judulInggris.trim());
  if (dosen1Id) payload.append('dosenPembimbing1Id', String(dosen1Id));
  if (dosen2Id) payload.append('dosenPembimbing2Id', String(dosen2Id));
  if (evidenceFile) payload.append('evidence', evidenceFile);
  return payload;
};

const OngoingPembaruanBanner = ({ pembaruan, navigate }) => {
  if (!pembaruan) return null;
  return (
    <div className="sk-banner-ongoing">
      <Info size={20} color="#0284C7" className="sk-banner-icon" />
      <div className="sk-banner-content">
        <div className="sk-banner-header">
          <h4 className="sk-banner-title">Pengajuan Pembaruan SK Sedang Berjalan</h4>
          <span className="sk-banner-badge">
            {determineSkStatus(pembaruan).replace('-', ' ')}
          </span>
        </div>
        <p className="sk-banner-desc">
          Kamu memiliki pengajuan <strong>{pembaruan.category}</strong> yang sedang aktif.
          Silakan pantau atau lanjutkan permohonan tersebut melalui menu{' '}
          <strong>Pembaruan SK Tugas Akhir</strong>.
        </p>
        <button
          type="button"
          onClick={() => navigate('/mahasiswa/pembaruan-sk')}
          className="sk-btn-ongoing"
        >
          Cek Pembaruan SK
        </button>
      </div>
    </div>
  );
};

const PreviewModal = ({ code, onClose }) => {
  const [blobUrl, setBlobUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    let generatedUrl = null;

    const fetchPreview = async () => {
      try {
        const res = await api.get(`/api/templates/preview/${code}`, { responseType: 'blob' });
        if (active) {
          generatedUrl = URL.createObjectURL(res.data);
          setBlobUrl(generatedUrl);
        }
      } catch (err) {
        console.error('Preview error:', err);
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchPreview();
    return () => {
      active = false;
      if (generatedUrl) URL.revokeObjectURL(generatedUrl);
    };
  }, [code]);

  return (
    <div className="sk-modal-overlay" onClick={onClose}>
      <div className="sk-modal-container" onClick={(e) => e.stopPropagation()}>
        <div className="sk-modal-header">
          <h3 className="sk-modal-title">Preview Dokumen Template</h3>
          <button type="button" onClick={onClose} className="sk-modal-close">
            <span>✕</span>
          </button>
        </div>
        <div className="sk-modal-body">
          {loading && (
            <div className="sk-modal-state">
              <Loader size={32} color="#C0182A" className="sk-spinner" />
              <p className="sk-modal-loading-text">Memuat preview dokumen...</p>
            </div>
          )}
          {error && !loading && (
            <div className="sk-modal-state error">
              <AlertTriangle size={32} color="#B91C1C" />
              <p>Gagal memuat preview dokumen.</p>
              <span>Pastikan koneksi stabil atau coba unduh secara langsung.</span>
            </div>
          )}
          {blobUrl && !loading && (
            <iframe src={blobUrl} className="sk-modal-iframe" title="Preview PDF Template" />
          )}
        </div>
      </div>
    </div>
  );
};

const ExistingEvidencePreviewModal = ({ evidenceRecord, filename, onClose }) => {
  const [previewData, setPreviewData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    let generatedUrl = null;

    const fetchEvidencePreview = async () => {
      try {
        const blob = evidenceRecord?.evidenceDownloadUrl
          ? await downloadFileFromUrl(evidenceRecord.evidenceDownloadUrl)
          : await downloadEvidence(evidenceRecord.id);

        if (active) {
          generatedUrl = URL.createObjectURL(blob);
          const mimeType = blob.type || '';
          const isPdf =
            mimeType.includes('pdf') || filename.toLowerCase().endsWith('.pdf');
          setPreviewData({
            url: generatedUrl,
            type: isPdf ? 'pdf' : 'image',
          });
        }
      } catch (err) {
        console.error('Preview evidence error:', err);
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    };

    if (evidenceRecord?.id || evidenceRecord?.evidenceDownloadUrl) {
      fetchEvidencePreview();
    } else {
      setLoading(false);
      setError(true);
    }

    return () => {
      active = false;
      if (generatedUrl) URL.revokeObjectURL(generatedUrl);
    };
  }, [evidenceRecord, filename]);

  return (
    <div className="sk-modal-overlay" onClick={onClose}>
      <div className="sk-modal-container" onClick={(e) => e.stopPropagation()}>
        <div className="sk-modal-header">
          <h3 className="sk-modal-title">Preview Dokumen Evidence — {filename}</h3>
          <button type="button" onClick={onClose} className="sk-modal-close">
            <span>✕</span>
          </button>
        </div>
        <div className="sk-modal-body">
          {loading && (
            <div className="sk-modal-state">
              <Loader size={32} color="#C0182A" className="sk-spinner" />
              <p className="sk-modal-loading-text">Memuat preview dokumen evidence...</p>
            </div>
          )}
          {error && !loading && (
            <div className="sk-modal-state error">
              <AlertTriangle size={32} color="#B91C1C" />
              <p>Gagal memuat preview dokumen evidence.</p>
              <span>Pastikan koneksi stabil atau coba unduh berkas secara langsung.</span>
            </div>
          )}
          {previewData && !loading && (
            previewData.type === 'pdf' ? (
              <iframe
                src={previewData.url}
                className="sk-modal-iframe"
                title={`Preview ${filename}`}
              />
            ) : (
              <div className="sk-modal-image-wrap">
                <img
                  src={previewData.url}
                  alt={filename}
                  className="sk-modal-image"
                />
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};

const ExistingEvidenceSection = ({ evidenceRecord, nimDisplay }) => {
  const [showPreview, setShowPreview] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const hasEvidence = Boolean(
    evidenceRecord?.evidenceUploadPath || evidenceRecord?.evidenceDownloadUrl
  );

  const ext = extractExtension(evidenceRecord?.evidenceUploadPath, '.pdf');
  const displayFilename = `Evidence_SKTA_${nimDisplay || 'Mahasiswa'}${ext}`;

  const handleDownload = async () => {
    if (!hasEvidence) return;
    setIsDownloading(true);
    try {
      const blob = evidenceRecord?.evidenceDownloadUrl
        ? await downloadFileFromUrl(evidenceRecord.evidenceDownloadUrl)
        : await downloadEvidence(evidenceRecord.id);

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = displayFilename;
      document.body.appendChild(link);
      link.click();
      URL.revokeObjectURL(url);
      document.body.removeChild(link);
    } catch (err) {
      console.error('Gagal mengunduh evidence:', err);
      alert('Gagal mengunduh berkas evidence. Silakan coba lagi.');
    } finally {
      setIsDownloading(false);
    }
  };

  if (!hasEvidence) {
    return (
      <div className="sk-empty-state">
        Berkas evidence dari pengajuan sebelumnya tidak ditemukan. Silakan hubungi admin akademik.
      </div>
    );
  }

  return (
    <>
      <div className="sk-existing-evidence-card">
        <p className="sk-existing-evidence-note">
          Perpanjangan SK otomatis menggunakan kembali berkas <strong>evidence</strong> dari
          pengajuan SKTA sebelumnya. Kamu tidak perlu mengunggah ulang dokumen.
        </p>
        <div className="sk-existing-evidence-file-row">
          <div className="sk-existing-evidence-info">
            <div className="sk-existing-evidence-icon">
              <FileText size={18} />
            </div>
            <div className="sk-existing-evidence-text">
              <div className="sk-existing-evidence-name">{displayFilename}</div>
              <div className="sk-existing-evidence-sub">
                Berkas Evidence SKTA Sebelumnya • Siap Digunakan
              </div>
            </div>
          </div>

          <div className="sk-existing-evidence-actions">
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              className="sk-btn-preview"
            >
              <Eye size={13} /> Preview
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={isDownloading}
              className="sk-btn-download-template"
            >
              <Download size={13} /> {isDownloading ? 'Mengunduh...' : 'Unduh'}
            </button>
          </div>
        </div>
      </div>

      {showPreview && (
        <ExistingEvidencePreviewModal
          evidenceRecord={evidenceRecord}
          filename={displayFilename}
          onClose={() => setShowPreview(false)}
        />
      )}
    </>
  );
};

const TemplateActionButtons = ({ code }) => {
  const [isDownloading, setIsDownloading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const { blob, name } = await downloadTemplate(code);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = name.endsWith('.pdf') ? name : `${name}.pdf`;
      document.body.appendChild(link);
      link.click();
      URL.revokeObjectURL(url);
      document.body.removeChild(link);
    } catch (err) {
      console.error('[DownloadTemplateButton] error:', err);
      alert('Gagal mengunduh template. Silakan coba lagi.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <>
      <div className="sk-template-actions">
        <button type="button" onClick={() => setShowPreview(true)} className="sk-btn-preview">
          <Eye size={13} /> Preview
        </button>
        <button
          type="button"
          onClick={handleDownload}
          disabled={isDownloading}
          className="sk-btn-download-template"
        >
          {isDownloading ? 'Mengunduh...' : '⬇ Download Template'}
        </button>
      </div>
      {showPreview && <PreviewModal code={code} onClose={() => setShowPreview(false)} />}
    </>
  );
};

const PageLoader = () => (
  <div className="sk-page-loader">
    <Loader size={32} color="#C0182A" className="sk-spinner" />
    <p>Memuat data...</p>
  </div>
);

const SkStatusBanner = ({ status, permohonan }) => {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (!permohonan?.id) return;
    setDownloading(true);
    try {
      const blob = await downloadSK(permohonan.id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const fallbackName = `SKTA_${permohonan?.mahasiswa?.nim || permohonan.id}.pdf`;
      link.download = blob.filename || fallbackName;
      document.body.appendChild(link);
      link.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(link);
    } catch (err) {
      console.error('Gagal unduh SK:', err);
      alert('Gagal mengunduh SK. Silakan coba lagi.');
    } finally {
      setDownloading(false);
    }
  };

  const isPerpanjangan =
    permohonan?.category === SKTA_CATEGORY.PERPANJANGAN_SK ||
    permohonan?.category === 'Perpanjangan SK';

  const configs = {
    [STATUS_SK.DALAM_PROSES]: {
      styleClass: 'proses',
      icon: <Clock size={16} color="#2563EB" />,
      title: isPerpanjangan ? 'Perpanjangan SK Sedang Diproses' : 'Pengajuan SK Sedang Diproses',
      desc: isPerpanjangan
        ? 'Permohonan perpanjangan SK Tugas Akhir kamu sudah terkirim dan sedang dalam antrian verifikasi admin. Proses maksimal 3×24 jam kerja.'
        : 'Permohonan Penerbitan SK Tugas Akhir kamu sedang dalam antrian verifikasi oleh tim akademik. Proses maksimal 3×24 jam kerja. Mohon ditunggu dan pantau status di dashboard.',
      badgeText: 'Dalam Proses',
    },
    [STATUS_SK.BELUM_TERBIT]: {
      styleClass: 'revisi',
      icon: <AlertCircle size={16} color="#D97706" />,
      title: 'Pengajuan SK Memerlukan Perbaikan Dokumen',
      desc: permohonan?.message
        ? `Tim akademik memberikan catatan: "${permohonan.message}". Silakan perbaiki pengajuan kamu melalui formulir di bawah ini dan kirim ulang.`
        : 'Pengajuan SK kamu perlu diperbaiki. Tim akademik telah meninjau dokumenmu dan meminta perbaikan. Silakan perbarui data pengajuan melalui formulir di bawah ini, lalu kirim ulang.',
      badgeText: 'Perlu Perbaikan',
    },
    [STATUS_SK.SUDAH_TERBIT]: {
      styleClass: 'terbit',
      icon: <CheckCircle size={16} color="#16A34A" />,
      title: 'SK Pembimbing TA Sudah Terbit',
      desc: 'Selamat! SK Pembimbing Tugas Akhir kamu sudah diterbitkan. Kamu dapat mengunduh SK melalui tombol di bawah atau melalui menu dashboard.',
      badgeText: 'Sudah Terbit',
    },
    [STATUS_SK.EXPIRED]: {
      styleClass: 'expired',
      icon: <RefreshCw size={16} color="#7C3AED" />,
      title: 'SK Pembimbing TA Sudah Kadaluarsa',
      desc: 'SK Pembimbing Tugas Akhir kamu telah melewati batas masa berlaku. Kamu perlu mengajukan permohonan perpanjangan SK melalui formulir di bawah ini. Data pengajuan telah di-lock untuk mencegah perubahan.',
      badgeText: 'Kadaluarsa',
    },
  };

  const cfg = configs[status];
  if (!cfg) return null;

  return (
    <div className={`sk-status-banner ${cfg.styleClass}`}>
      <div className="sk-status-banner-inner">
        <div className="sk-banner-icon">{cfg.icon}</div>
        <div className="sk-banner-content">
          <div className="sk-status-header">
            <span className="sk-status-title">{cfg.title}</span>
            <span className="sk-status-badge">{cfg.badgeText}</span>
          </div>
          <p className="sk-status-desc">{cfg.desc}</p>
          {permohonan && (
            <div className="sk-status-meta">
              <div>
                <strong>Judul (ID):</strong>{' '}
                {permohonan.judulProposalIndonesia ?? permohonan.proposalTitleId}
              </div>
              <div className="sk-status-meta-row">
                <strong>Judul (EN):</strong>{' '}
                {permohonan.judulProposalInggris ?? permohonan.proposalTitleEn}
              </div>
              {permohonan?.expDate && (
                <div className="sk-status-meta-row">
                  <strong>Expired:</strong>{' '}
                  {new Date(permohonan.expDate).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </div>
              )}
            </div>
          )}
          {status === STATUS_SK.SUDAH_TERBIT && (
            <button
              type="button"
              className="sk-btn-download-sk"
              disabled={downloading}
              onClick={handleDownload}
            >
              {downloading ? 'Membuka SK...' : 'Buka / Unduh SK'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

const PengajuanSK = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const errorRef = useRef(null);
  const { user } = useAuth();
  const { student, isStudentLoading, sktaRequestId, updateSktaRequestId } = useStudent();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(false);

  const [pageStatus, setPageStatus] = useState('loading');
  const [permohonan, setPermohonan] = useState(null);
  const [previousEvidenceRecord, setPreviousEvidenceRecord] = useState(null);
  const [ongoingPembaruan, setOngoingPembaruan] = useState(null);
  const [skStatus, setSkStatus] = useState(null);
  const [submissionMode, setSubmissionMode] = useState('create-baru');
  const [draftRequestId, setDraftRequestId] = useState(null);

  const [lecturerOptions, setLecturerOptions] = useState([]);
  const [loadingDosen, setLoadingDosen] = useState(true);
  const [formData, setFormData] = useState({
    judulIndo: '',
    judulInggris: '',
    kode1: null,
    dosen1: '',
    kode2: null,
    dosen2: '',
    kelompok: '',
  });

  const [selectedFile, setSelectedFile] = useState(null);
  const [actualFile, setActualFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const handleToggleSidebar = () => {
    if (window.innerWidth < 992) setSidebarOpen((prev) => !prev);
    else setIsDesktopCollapsed((prev) => !prev);
  };

  useEffect(() => {
    const fetchDosen = async () => {
      try {
        setLoadingDosen(true);
        const rawData = await getLecturers();
        const safeData = Array.isArray(rawData) ? rawData : [];

        const options = safeData.map((d) => ({
          value: String(d.id),
          label: `${d.kodeDosen ?? d.lecturerCode ?? d.kode ?? ''} — ${d.user?.name ?? d.name ?? d.nama ?? ''}`,
          nama: d.user?.name ?? d.name ?? d.nama ?? '',
          researchGroupId: d.researchGroupId ?? null,
        }));
        setLecturerOptions(options);
      } catch (err) {
        console.error('Gagal fetch dosen:', err);
      } finally {
        setLoadingDosen(false);
      }
    };
    fetchDosen();
  }, []);

  useEffect(() => {
    const checkSKTAStatus = async () => {
      const mahasiswaId = student?.mahasiswaId || student?.studentId;
      if (!mahasiswaId) {
        navigate('/lengkapi-data', { replace: true });
        return;
      }

      try {
        const latestSk = await getSKTARequest(mahasiswaId);
        const rawAllReq = await getAllSktaRequests({
          mahasiswaId,
          studentId: mahasiswaId,
          limit: 100,
        });

        const allReq = (Array.isArray(rawAllReq) ? rawAllReq : []).filter((req) =>
          isOwnedByStudent(req, mahasiswaId)
        );
        const safeLatestSk = isOwnedByStudent(latestSk, mahasiswaId) ? latestSk : null;

        if (!safeLatestSk && allReq.length === 0) {
          setPermohonan(null);
          setPreviousEvidenceRecord(null);
          setSubmissionMode('create-baru');
          setSkStatus(null);
          setPageStatus('form');
          return;
        }

        const sortedReq = [...allReq].sort(
          (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
        );

        const activePembaruan = sortedReq.find(
          (req) =>
            !isMainPageCategory(req) &&
            [STATUS_SK.DRAFT, STATUS_SK.DALAM_PROSES, STATUS_SK.BELUM_TERBIT].includes(
              determineSkStatus(req)
            )
        );
        setOngoingPembaruan(activePembaruan || null);

        let displaySk = safeLatestSk || sortedReq[0];
        if (displaySk && activePembaruan && displaySk.id === activePembaruan.id) {
          const fallbackMainSk = sortedReq.find((req) =>
            [STATUS_SK.SUDAH_TERBIT, STATUS_SK.EXPIRED].includes(determineSkStatus(req))
          );
          if (fallbackMainSk) displaySk = fallbackMainSk;
        }

        const evidenceSource =
          displaySk?.evidenceUploadPath || displaySk?.evidenceDownloadUrl
            ? displaySk
            : sortedReq.find((req) => req.evidenceUploadPath || req.evidenceDownloadUrl) || null;

        setPermohonan(displaySk);
        setPreviousEvidenceRecord(evidenceSource);
        updateSktaRequestId(displaySk?.id);

        const status = determineSkStatus(displaySk);
        const mode = getSubmissionMode(displaySk);

        setSkStatus(status);
        setSubmissionMode(mode);

        if (mode === 'create-perpanjangan' || mode === 'patch-revisi') {
          const matchedKode1 = matchLecturerOption(
            displaySk.dosenPembimbing1,
            displaySk.dosenPembimbing1Id,
            lecturerOptions
          );
          const matchedKode2 = matchLecturerOption(
            displaySk.dosenPembimbing2,
            displaySk.dosenPembimbing2Id,
            lecturerOptions
          );
          const matchedKK = resolveKelompokKeilmuan(
            displaySk.researchGroup,
            matchedKode1?.researchGroupId
          );

          setFormData({
            judulIndo: displaySk.judulProposalIndonesia ?? displaySk.proposalTitleId ?? '',
            judulInggris: displaySk.judulProposalInggris ?? displaySk.proposalTitleEn ?? '',
            kode1: matchedKode1,
            dosen1: matchedKode1?.nama ?? '',
            kode2: matchedKode2,
            dosen2: matchedKode2?.nama ?? '',
            kelompok: matchedKK,
          });
          setPageStatus('form');
        } else {
          setPageStatus('status_only');
        }
      } catch (err) {
        console.error('Gagal cek status SKTA:', err);
        setSubmitError({
          title: 'Gagal memuat data',
          message: 'Terjadi kesalahan saat memuat status pengajuan SK kamu. Silakan refresh halaman.',
        });
        setPageStatus('form');
      }
    };

    if (!loadingDosen && !isStudentLoading) {
      checkSKTAStatus();
    }
  }, [loadingDosen, isStudentLoading, student, navigate, lecturerOptions, updateSktaRequestId]);

  const namaDisplay = student?.namaLengkap || user?.username || '';
  const nimDisplay = student?.nim || '';
  const noHpDisplay = user?.phone || '';
  const prodiDisplay = student?.studyProgramNama || '';

  const isExpired = submissionMode === 'create-perpanjangan';
  const isBelumTerbit = submissionMode === 'patch-revisi';
  const isEditableForm = isSkEditable(skStatus, permohonan);
  const isReadOnlyForm = isBelumTerbit && !isEditableForm;

  const isPerpanjanganRequest =
    permohonan?.category === SKTA_CATEGORY.PERPANJANGAN_SK ||
    permohonan?.category === 'Perpanjangan SK';
  const isLockedFields = isExpired || isReadOnlyForm || (isBelumTerbit && isPerpanjanganRequest);

  let dynamicTitle = 'Permohonan Penerbitan SK Pembimbing Tugas Akhir';
  if (isExpired || isPerpanjanganRequest) {
    dynamicTitle = 'Perpanjangan SK Pembimbing Tugas Akhir';
  } else if (isBelumTerbit) {
    dynamicTitle = 'Perbaikan Revisi SK Pembimbing Tugas Akhir';
  }

  const handleDosenChange = useCallback(
    (field, val) => {
      if (isLockedFields) return;
      const namaField = field === 'kode1' ? 'dosen1' : 'dosen2';
      setFormData((prev) => {
        const updated = { ...prev, [field]: val, [namaField]: val?.nama || '' };
        if (field === 'kode1') {
          updated.kelompok = resolveKelompokKeilmuan(null, val?.researchGroupId);
        }
        return updated;
      });
      setSubmitError(null);
    },
    [isLockedFields]
  );

  const processFile = (file) => {
    if (!file) return;
    if (!ALLOWED_FILE_TYPES.includes(file.type)) {
      setFileError('Format file tidak didukung. Gunakan PDF, PNG, atau JPG');
      setSelectedFile(null);
      setActualFile(null);
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFileError(
        `Ukuran file melebihi batas 3MB. Ukuran saat ini: ${(file.size / (1024 * 1024)).toFixed(1)}MB`
      );
      setSelectedFile(null);
      setActualFile(null);
      return;
    }

    setFileError(null);
    const safeName = (student?.namaLengkap || user?.username || 'mahasiswa')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const safeNim = student?.nim || '0000000000';
    const extension = file.name.split('.').pop();
    const renamedFile = new File([file], `${safeNim}-${safeName}-evidence-pembimbing.${extension}`, {
      type: file.type,
    });

    setActualFile(renamedFile);
    setSelectedFile({
      name: renamedFile.name,
      size: (renamedFile.size / (1024 * 1024)).toFixed(1),
      type: renamedFile.type.split('/')[1]?.toUpperCase() || 'FILE',
    });
  };

  const handleFileChange = (e) => {
    processFile(e.target.files[0]);
    e.target.value = '';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!isReadOnlyForm) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    if (isReadOnlyForm) return;
    setIsDragging(false);
    if (e.dataTransfer.files?.length > 0) {
      processFile(e.dataTransfer.files[0]);
      e.dataTransfer.clearData();
    }
  };

  const executeRevisionSubmit = async (mahasiswaId, dosen1Id, dosen2Id) => {
    const activeRequestId = sktaRequestId ?? permohonan?.id;
    const categoryString = permohonan?.category || SKTA_CATEGORY.PERMOHONAN_BARU;

    const finalPayload = buildFinalFormData({
      requestId: activeRequestId,
      mahasiswaId,
      category: categoryString,
      judulIndo: formData.judulIndo,
      judulInggris: formData.judulInggris,
      dosen1Id,
      dosen2Id,
      evidenceFile: actualFile,
    });

    await submitFinalSKTARequest(finalPayload);
    setPageStatus('revision_sent');
  };

  const executeNewOrExtensionSubmit = async (mahasiswaId, dosen1Id, dosen2Id, categoryString) => {
    let activeNewId = draftRequestId;

    if (!activeNewId) {
      const initResult = await submitSKTARequest({
        proposalTitleId: formData.judulIndo.trim(),
        proposalTitleEn: formData.judulInggris.trim(),
        mahasiswaId,
        dosenPembimbing1Id: dosen1Id,
        dosenPembimbing2Id: dosen2Id,
        category: categoryString,
      });

      activeNewId = initResult?.data?.id || initResult?.id;
      if (!activeNewId) {
        throw new Error('Gagal mendapatkan ID Permohonan dari server.');
      }
      setDraftRequestId(activeNewId);
    }

    const finalPayload = buildFinalFormData({
      requestId: activeNewId,
      mahasiswaId,
      category: categoryString,
      judulIndo: formData.judulIndo,
      judulInggris: formData.judulInggris,
      dosen1Id,
      dosen2Id,
      evidenceFile: actualFile,
    });

    await submitFinalSKTARequest(finalPayload);
    updateSktaRequestId(activeNewId);

    if (permohonan && categoryString === SKTA_CATEGORY.PERMOHONAN_BARU) {
      setPermohonan({ ...permohonan, category: categoryString });
    }

    setPageStatus('success');
  };

  const handleSubmit = async () => {
    setSubmitError(null);
    if (submissionMode === 'blocked' || isReadOnlyForm) return;

    const validationError = validateSubmissionForm({
      judulIndo: formData.judulIndo,
      judulInggris: formData.judulInggris,
      kode1: formData.kode1,
      kode2: formData.kode2,
      actualFile,
      submissionMode,
    });

    if (validationError) {
      setSubmitError({ title: 'Periksa kembali formulirmu', message: validationError });
      setTimeout(() => errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
      return;
    }

    const mahasiswaId = student?.mahasiswaId || student?.studentId;
    if (!mahasiswaId) {
      setSubmitError({
        title: 'Data tidak ditemukan',
        message: 'Data mahasiswa tidak ditemukan. Silakan lengkapi profil terlebih dahulu.',
      });
      return;
    }

    setPageStatus('submitting');
    const dosen1Id = formData.kode1?.value ? String(formData.kode1.value) : null;
    const dosen2Id = formData.kode2?.value ? String(formData.kode2.value) : null;

    try {
      if (submissionMode === 'patch-revisi') {
        await executeRevisionSubmit(mahasiswaId, dosen1Id, dosen2Id);
      } else if (submissionMode === 'create-perpanjangan') {
        await executeNewOrExtensionSubmit(
          mahasiswaId,
          dosen1Id,
          dosen2Id,
          SKTA_CATEGORY.PERPANJANGAN_SK
        );
      } else {
        await executeNewOrExtensionSubmit(
          mahasiswaId,
          dosen1Id,
          dosen2Id,
          SKTA_CATEGORY.PERMOHONAN_BARU
        );
      }
    } catch (err) {
      setSubmitError(parseBackendError(err));
      setPageStatus('form');
      setTimeout(() => errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
    }
  };

  const renderContent = () => {
    if (pageStatus === 'loading') return <PageLoader />;

    if (pageStatus === 'revision_sent') {
      return (
        <div className="sk-result-container">
          <div className="sk-result-icon-wrap revisi">
            <Clock size={32} color="#2563EB" />
          </div>
          <h2 className="sk-result-title">Revisi Pengajuan SK Berhasil Dikirim!</h2>
          <div className="sk-status-banner proses sk-result-banner">
            <div className="sk-status-banner-inner">
              <CheckCircle size={18} color="#2563EB" className="sk-banner-icon" />
              <div>
                <p className="sk-result-banner-title">Revisi dokumen sudah kami terima</p>
                <p className="sk-status-desc sk-result-banner-desc">
                  Tim akademik akan memverifikasi kembali pengajuan SK Pembimbing Tugas Akhir kamu.
                  Proses verifikasi membutuhkan waktu maksimal <strong>3×24 jam kerja</strong>.
                  Pantau status terbaru melalui dashboard.
                </p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/mahasiswa/dashboard')}
            className="sk-btn-action blue"
          >
            Kembali ke Dashboard
          </button>
        </div>
      );
    }

    if (pageStatus === 'success') {
      return (
        <div className="sk-result-container">
          <div className="sk-result-icon-wrap success">
            <CheckCircle size={32} color="#10B981" />
          </div>
          <h2 className="sk-result-title">
            {isExpired ? 'Perpanjangan SK Berhasil Dikirim!' : 'Pengajuan SK Berhasil Dikirim!'}
          </h2>
          <p className="sk-result-desc">
            {isExpired
              ? 'Permohonan perpanjangan SK Tugas Akhir kamu sudah kami terima. Proses verifikasi membutuhkan waktu maksimal 3×24 jam kerja.'
              : 'Permohonan Penerbitan SK Tugas Akhir kamu sudah kami terima. Proses verifikasi membutuhkan waktu maksimal 3×24 jam kerja. Pantau status pengajuan di dashboard.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/mahasiswa/dashboard')}
            className="sk-btn-action primary"
          >
            Kembali ke Dashboard
          </button>
        </div>
      );
    }

    if (pageStatus === 'status_only') {
      return (
        <div className="sk-status-only-wrap">
          <OngoingPembaruanBanner pembaruan={ongoingPembaruan} navigate={navigate} />
          <SkStatusBanner status={skStatus} permohonan={permohonan} />
          <div className="sk-status-only-actions">
            <button
              type="button"
              onClick={() => navigate('/mahasiswa/dashboard')}
              className="sk-btn-action primary"
            >
              Kembali ke Dashboard
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="sk-content-wrapper">
        <OngoingPembaruanBanner pembaruan={ongoingPembaruan} navigate={navigate} />

        {isExpired && <SkStatusBanner status={STATUS_SK.EXPIRED} permohonan={permohonan} />}
        {isBelumTerbit && <SkStatusBanner status={STATUS_SK.BELUM_TERBIT} permohonan={permohonan} />}

        {isBelumTerbit && permohonan?.isEdit && (
          <div className={`sk-deadline-alert ${isReadOnlyForm ? 'expired' : 'active'}`}>
            <span>
              {isReadOnlyForm ? '❌ Masa perbaikan dokumen telah habis:' : '⏰ Batas perbaikan dokumen:'}
            </span>
            <span>
              {new Date(permohonan.isEdit).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </span>
          </div>
        )}

        <div className="sk-info-box">
          <div className="sk-info-content">
            <div className="sk-info-icon-circle">
              <Info size={20} />
            </div>
            <div className="sk-info-text">
              <h4>
                {isExpired
                  ? 'Perpanjangan SK Tugas Akhir'
                  : isBelumTerbit
                    ? 'Perbaikan Dokumen SK Tugas Akhir'
                    : 'Permohonan Penerbitan SK Tugas Akhir'}
              </h4>
              <p>
                <strong>
                  Formulir ini ditujukan bagi mahasiswa yang belum memiliki SK TA pada menu TA/PA iGracias
                </strong>
              </p>
              <p>
                <strong>Harap Baca Secara Teliti</strong>
              </p>
              <p>
                Formulir ini diajukan setelah mahasiswa mengajukan pembimbing di igracias dan sudah di approve oleh ketua KK.
              </p>
              <p>
                Apabila belum diapprove, silahkan dapat meminta Approval Dosen Pembimbing kepada ketua KK. Pemilihan KK berdasarkan Dosen Pembimbing I, cek KK dosen di:{' '}
                <a
                  href="http://tel-u.ac.id/dosentatup"
                  target="_blank"
                  rel="noreferrer"
                  className="sk-info-link"
                >
                  tel-u.ac.id/dosentatup
                </a>
              </p>
              <ul>
                <li>KK Electronics and Telecommunications Science — Bu Solichah Larasati: 085726234838</li>
                <li>KK Industrial Systems Engineering — Pak Alza Yudha: 085200330027</li>
                <li>KK Applied Artificial Intelligence — Bu Paradise: 082243368605</li>
                <li>KK Media, Design and Creative Innovation — Bu Agatha: 081331379241</li>
                <li>KK Cyber Security, IOT, and Cloud System — Pak Eko Fajar Cahyadi: 085132323346</li>
                <li>KK Data Science and Optimization — Pak Andi Prademon Yunus: 08114091048</li>
                <li>KK Bioengineering, Food Technology and Advance Material — Bu Nur Afifah Zen: 081227684018</li>
                <li>KK Information System, Digital Business & Data Driven Solution — Bu Rona Nisa Sofia Amriza: 085878447414</li>
                <li>KK Software Engineering and Multimedia — Pak Arif Amrulloh: 08567424313</li>
              </ul>
              <p>Pengajuan penerbitan SK diproses dalam waktu maksimal 3×24 jam sesuai antrian</p>
            </div>
          </div>
          <div className="sk-contact-badge-wrap">
            <div
              className="sk-contact-badge"
              onClick={() => window.open('https://wa.me/6285117001281', '_blank')}
            >
              <MessageCircle size={12} /> Contact Person : Helpdesk Layanan Sidang-Yudisium TUP
            </div>
          </div>
        </div>

        {submitError && (
          <div ref={errorRef} className="sk-error-alert-wrap">
            <CustomAlert
              type="error"
              title={submitError.title}
              message={<span className="sk-pre-line">{submitError.message}</span>}
            />
          </div>
        )}

        <section className="sk-form-section">
          <h2 className="sk-section-title">Identitas & Program Studi</h2>
          <div className="sk-form-grid">
            <div className="sk-form-group sk-mb-0">
              <label className="sk-form-label">Nama</label>
              <div className="sk-input-wrap">
                <User className="sk-input-icon" size={16} />
                <input type="text" value={namaDisplay} readOnly className="sk-input with-icon" disabled />
              </div>
            </div>
            <div className="sk-form-group sk-mb-0">
              <label className="sk-form-label">NIM (Nomor Induk Mahasiswa) *</label>
              <div className="sk-input-wrap">
                <input type="text" value={nimDisplay} readOnly className="sk-input" disabled />
              </div>
            </div>
            <div className="sk-form-group sk-mb-0">
              <label className="sk-form-label">Nomor HP / WhatsApp Aktif *</label>
              <div className="sk-input-wrap">
                <Phone className="sk-input-icon" size={16} />
                <input type="text" value={noHpDisplay} readOnly className="sk-input with-icon" disabled />
              </div>
            </div>
            <div className="sk-form-group sk-mb-0">
              <label className="sk-form-label">Program Studi</label>
              <div className="sk-input-wrap">
                <GraduationCap className="sk-input-icon" size={16} />
                <input type="text" value={prodiDisplay} readOnly className="sk-input with-icon" disabled />
              </div>
            </div>
          </div>
        </section>

        <section className="sk-form-section">
          <h2 className="sk-section-title">Informasi Tugas Akhir</h2>

          <div className="sk-form-group">
            <label className="sk-form-label">Judul Tugas Akhir (Bahasa Indonesia) *</label>
            <div className="sk-input-wrap">
              <textarea
                placeholder="Masukkan judul tugas akhir dalam Bahasa Indonesia"
                value={formData.judulIndo}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, judulIndo: e.target.value }));
                  setSubmitError(null);
                }}
                readOnly={isLockedFields}
                disabled={isLockedFields}
                className="sk-input sk-textarea"
              />
            </div>
          </div>

          <div className="sk-form-group sk-mb-20">
            <label className="sk-form-label">Judul Tugas Akhir (Bahasa Inggris) *</label>
            <div className="sk-input-wrap">
              <textarea
                placeholder="Enter your thesis/final project title in English"
                value={formData.judulInggris}
                onChange={(e) => {
                  setFormData((prev) => ({ ...prev, judulInggris: e.target.value }));
                  setSubmitError(null);
                }}
                readOnly={isLockedFields}
                disabled={isLockedFields}
                className="sk-input sk-textarea"
              />
            </div>
          </div>

          <div className="sk-form-grid sk-mb-20">
            <div className="sk-form-group sk-mb-0">
              <label className="sk-form-label">Nama Dosen Pembimbing 1 *</label>
              <div className="sk-input-wrap">
                <User className="sk-input-icon" size={16} />
                <input
                  type="text"
                  placeholder="Auto-terisi setelah pilih kode dosen"
                  value={formData.dosen1}
                  readOnly
                  className="sk-input with-icon"
                  disabled
                />
              </div>
            </div>
            <div className="sk-form-group sk-mb-0">
              <label className="sk-form-label">Kode Dosen Pembimbing 1 *</label>
              <div className="sk-input-wrap block-select">
                <FileBadge className="sk-input-icon" size={16} />
                <Select
                  placeholder={loadingDosen ? 'Memuat data dosen...' : 'Pilih Kode Dosen 1'}
                  options={lecturerOptions}
                  styles={SELECT_STYLES}
                  value={formData.kode1}
                  onChange={(val) => handleDosenChange('kode1', val)}
                  isLoading={loadingDosen}
                  isDisabled={loadingDosen || isLockedFields}
                  isClearable
                  noOptionsMessage={() => 'Dosen tidak ditemukan'}
                  className="w-full"
                />
              </div>
            </div>
            <div className="sk-form-group sk-mb-0">
              <label className="sk-form-label">Nama Dosen Pembimbing 2 *</label>
              <div className="sk-input-wrap">
                <User className="sk-input-icon" size={16} />
                <input
                  type="text"
                  placeholder="Auto-terisi setelah pilih kode dosen"
                  value={formData.dosen2}
                  readOnly
                  className="sk-input with-icon"
                  disabled
                />
              </div>
            </div>
            <div className="sk-form-group sk-mb-0">
              <label className="sk-form-label">Kode Dosen Pembimbing 2 *</label>
              <div className="sk-input-wrap block-select">
                <FileBadge className="sk-input-icon" size={16} />
                <Select
                  placeholder={loadingDosen ? 'Memuat data dosen...' : 'Pilih Kode Dosen 2'}
                  options={lecturerOptions}
                  styles={SELECT_STYLES}
                  value={formData.kode2}
                  onChange={(val) => handleDosenChange('kode2', val)}
                  isLoading={loadingDosen}
                  isDisabled={loadingDosen || isLockedFields}
                  isClearable
                  noOptionsMessage={() => 'Dosen tidak ditemukan'}
                  className="w-full"
                />
              </div>
            </div>
          </div>

          <div className="sk-form-group sk-mb-0">
            <div className="sk-kk-header">
              <label>Kelompok Keilmuan</label>
              <span>Otomatis diambil dari KK Dosen Pembimbing 1</span>
            </div>
            <div className="sk-kk-grid">
              {KELOMPOK_KEILMUAN.map((item) => {
                const isSelected = formData.kelompok === item.label;
                return (
                  <div
                    key={item.id}
                    className={`sk-kk-item ${isSelected ? 'selected' : ''} ${
                      isLockedFields && !isSelected ? 'locked' : ''
                    }`}
                  >
                    <div className="sk-kk-radio">
                      {isSelected && <div className="sk-kk-radio-inner" />}
                    </div>
                    <span className="sk-kk-label">{item.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="sk-form-section">
          <h2 className="sk-section-title">
            Dokumen Evidence Sudah Di Approve Pengajuan Pembimbing Oleh Ketua KK Di iGracias
          </h2>

          {isExpired ? (
            <ExistingEvidenceSection
              evidenceRecord={previousEvidenceRecord || permohonan}
              nimDisplay={nimDisplay}
            />
          ) : (
            <>
              <div className="sk-template-header">
                <span className="sk-template-label">
                  Berkas Lampiran Bukti Dosbing Sudah Diacc KK :
                </span>
                <TemplateActionButtons code={TEMPLATE_EVIDENCE_CODE} />
              </div>

              {isBelumTerbit && (
                <p className="sk-upload-hint revisi">
                  * Dokumen evidence bersifat opsional untuk revisi. Kosongkan jika evidence lama masih berlaku.
                </p>
              )}

              <div className="sk-form-grid">
                <div className="sk-form-group sk-mb-0">
                  <label className="sk-form-label">
                    Unggah Dokumen Prasyarat {!isBelumTerbit ? '*' : ''}
                  </label>
                  <div
                    className={`sk-upload-area ${isDragging ? 'dragging' : ''} ${
                      isReadOnlyForm ? 'disabled' : ''
                    }`}
                    onClick={() => !isReadOnlyForm && fileInputRef.current.click()}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                  >
                    <input
                      type="file"
                      ref={fileInputRef}
                      hidden
                      onChange={handleFileChange}
                      accept=".pdf, .png, .jpg, .jpeg"
                    />
                    <div className="sk-upload-icon-circle">
                      <UploadCloud size={32} color={isDragging ? '#c0182a' : '#6B7280'} />
                    </div>
                    <div className="sk-upload-text">
                      <p>
                        <strong>Pilih File</strong> atau Tarik dan Lepaskan di sini
                      </p>
                      <div className="sk-file-type-badges">
                        <span>PDF / PNG / JPG</span>
                        <span>MAX 3MB</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="sk-form-group sk-mb-0">
                  <label className="sk-form-label">File Terpilih</label>
                  <div className="sk-file-status-list">
                    {selectedFile && (
                      <div className="sk-status-card success">
                        <div className="sk-status-icon-wrap">
                          <FileText size={16} />
                        </div>
                        <div className="sk-status-info">
                          <div className="sk-status-filename">
                            {selectedFile.name} <span className="sk-label-siap">Siap</span>
                          </div>
                          <div className="sk-status-meta">
                            {selectedFile.size} MB • {selectedFile.type}
                          </div>
                        </div>
                      </div>
                    )}
                    {fileError && (
                      <div className="sk-status-card error">
                        <div className="sk-status-icon-wrap">
                          <AlertTriangle size={16} />
                        </div>
                        <div className="sk-status-info">
                          <div className="sk-error-title">File Tidak Valid</div>
                          <div className="sk-error-desc">{fileError}</div>
                        </div>
                      </div>
                    )}
                    {!selectedFile && !fileError && (
                      <div className="sk-empty-state">
                        {isBelumTerbit
                          ? 'Opsional: kosongkan jika evidence lama masih berlaku'
                          : 'Belum ada file yang dipilih'}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </section>

        <div className="sk-bottom-actions">
          <button
            type="button"
            className={`sk-btn-submit ${isReadOnlyForm ? 'disabled-gray' : ''}`}
            onClick={handleSubmit}
            disabled={pageStatus === 'submitting' || isReadOnlyForm}
          >
            {pageStatus === 'submitting' ? (
              <>
                <Loader size={14} className="sk-spinner-inline" /> Mengirim...
              </>
            ) : isReadOnlyForm ? (
              'Batas Waktu Habis'
            ) : isExpired ? (
              'Kirim Perpanjangan SK'
            ) : isBelumTerbit ? (
              'Kirim Revisi Dokumen'
            ) : (
              'Simpan Pengajuan'
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className={`sk-layout ${isDesktopCollapsed ? 'desktop-collapsed' : ''}`}>
      <SidebarMahasiswa isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div id="main-content">
        <header className="topbar">
          <button type="button" className="topbar-toggle" onClick={handleToggleSidebar}>
            <Menu size={20} color="#fff" />
          </button>
          <div className="topbar-brand text-white sk-topbar-brand">
            {dynamicTitle}
          </div>
        </header>
        <main className="sk-page-body">{renderContent()}</main>
      </div>
    </div>
  );
};

export default PengajuanSK;