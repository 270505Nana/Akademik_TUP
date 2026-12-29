import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Menu,
  Plus,
  Building2,
  CheckCircle2,
  KeyRound,
  Pencil,
  Trash2,
  X,
  AlertTriangle,
  Info,
  Loader2,
  RefreshCw,
  Copy,
  Check,
  Eye,
  ShieldAlert,
  Mail,
  Phone,
  Calendar,
  User,
} from 'lucide-react';
import SidebarDosen from '../../components/sidebar/SidebarDosen';
import { useAuth } from '../../context/AuthContext';
import {
  getLecturerData,
  getAllAdminProdi,
  getAdminProdiById,
  createAdminProdi,
  updateAdminProdi,
  getFaculties,
  getStudyPrograms,
} from '../../service/api';
import '../../style/css/dosen/kelolaAdminProdiKaprodi.css';

const TELKOM_EMAIL_REGEX = /^[^\s@]+@telkomuniversity\.ac\.id$/i;
const PHONE_REGEX = /^[0-9+\-\s()]{8,20}$/;

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
};

const getIsMobileViewport = () =>
  typeof window !== 'undefined' ? window.matchMedia('(max-width: 768px)').matches : false;

const isRequestCanceled = (error) =>
  error?.name === 'AbortError' ||
  error?.name === 'CanceledError' ||
  error?.code === 'ERR_CANCELED';

const extractArray = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
};

const extractErrorMessage = (error, fallbackMessage) => {
  if (error?.response?.status === 403) {
    return 'Akses endpoint /api/admin-prodi ditolak server (403 Forbidden) untuk role DOSEN/Kaprodi. Koordinasikan dengan tim backend agar izin Kaprodi diaktifkan.';
  }
  const payload = error?.response?.data;
  if (payload?.message && typeof payload.message === 'string') return payload.message;
  if (payload?.error && typeof payload.error === 'string') return payload.error;
  if (payload?.errors && typeof payload.errors === 'object') {
    const firstKey = Object.keys(payload.errors)[0];
    const firstValue = payload.errors[firstKey];
    if (Array.isArray(firstValue) && firstValue.length > 0) return firstValue[0];
    if (typeof firstValue === 'string') return firstValue;
  }
  return error?.message || fallbackMessage;
};

const checkIsKaprodi = (prof) => {
  if (!prof) return false;
  const flag = prof.isKetuaProdi;
  return flag === true || flag === 1 || String(flag).toLowerCase() === 'true';
};

const resolveKaprodiStudyProgram = (profile, user) => {
  const id =
    profile?.studyProgramId ??
    profile?.studyProgram?.id ??
    profile?.prodiId ??
    profile?.prodi?.id ??
    profile?.homebaseId ??
    user?.studyProgramId ??
    user?.studyProgram?.id ??
    '';

  const name =
    profile?.studyProgram?.name ??
    profile?.prodi?.name ??
    profile?.studyProgramName ??
    '';

  const facultyId =
    profile?.studyProgram?.facultyId ??
    profile?.studyProgram?.faculty?.id ??
    profile?.facultyId ??
    '';

  const facultyName =
    profile?.studyProgram?.faculty?.name ??
    profile?.faculty?.name ??
    '';

  return {
    id: id ? String(id) : '',
    name,
    facultyId: facultyId ? String(facultyId) : '',
    facultyName,
  };
};

const normalizeAdminProdi = (raw, studyProgramMap, facultyMap) => {
  const studyProgramId = raw?.studyProgramId ?? raw?.studyProgram?.id ?? '';
  const mappedProdi = studyProgramId ? studyProgramMap.get(String(studyProgramId)) : null;
  const facultyId =
    raw?.studyProgram?.facultyId ??
    mappedProdi?.facultyId ??
    mappedProdi?.faculty?.id ??
    '';
  const facultyName =
    raw?.studyProgram?.faculty?.name ??
    mappedProdi?.faculty?.name ??
    (facultyId ? facultyMap.get(String(facultyId)) : '') ??
    '';

  const derivedUsername =
    raw?.username ??
    (typeof raw?.email === 'string' && raw.email.includes('@')
      ? raw.email.split('@')[0]
      : '');

  return {
    id: raw?.id,
    userId: raw?.userId ?? '',
    name: raw?.name ?? '-',
    email: raw?.email ?? '',
    username: String(derivedUsername).replace(/^@/, ''),
    phone: raw?.phone ?? '',
    studyProgramId: studyProgramId ? String(studyProgramId) : '',
    prodiName: raw?.studyProgram?.name ?? mappedProdi?.name ?? '-',
    facultyId: facultyId ? String(facultyId) : '',
    facultyName,
    studyProgramIsActive:
      typeof raw?.studyProgram?.isActive === 'boolean' ? raw.studyProgram.isActive : null,
    status: typeof raw?.isActive === 'boolean' ? (raw.isActive ? 'aktif' : 'nonaktif') : 'aktif',
    createdAt: raw?.createdAt ?? null,
    updatedAt: raw?.updatedAt ?? null,
  };
};

const formatDateTime = (isoValue) => {
  if (!isoValue) return '-';
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

const copyTextFallback = (text) => {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.className = 'kapd-hidden-copy-input';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
};

const copyTextToClipboard = async (text) => {
  if (navigator?.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return copyTextFallback(text);
    }
  }
  return copyTextFallback(text);
};

const KelolaAdminProdiKaprodi = () => {
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const [fallbackProfile, setFallbackProfile] = useState(null);
  const [isProfileLoading, setIsProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');

  const activeProfile = profile || fallbackProfile;
  const hasProfile = Boolean(activeProfile);
  const isKaprodi = checkIsKaprodi(activeProfile);
  const kaprodiProdi = useMemo(() => resolveKaprodiStudyProgram(activeProfile, user), [activeProfile, user]);
  const kaprodiStudyProgramId = kaprodiProdi.id;

  const [rawAdminList, setRawAdminList] = useState([]);
  const [studyPrograms, setStudyPrograms] = useState([]);
  const [faculties, setFaculties] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isMobile, setIsMobile] = useState(getIsMobileViewport);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarHidden, setIsDesktopSidebarHidden] = useState(false);

  const [formModal, setFormModal] = useState({ open: false, mode: 'create', targetId: null });
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');

  const [detailModal, setDetailModal] = useState({
    open: false,
    loading: false,
    error: '',
    data: null,
    targetId: null,
  });

  const [credentialsModal, setCredentialsModal] = useState({
    open: false,
    name: '',
    email: '',
    username: '',
    generatedPassword: '',
  });
  const [isPasswordCopied, setIsPasswordCopied] = useState(false);

  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const copyTimerRef = useRef(null);
  const activeAbortRef = useRef(null);
  const detailAbortRef = useRef(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3400);
  }, []);

  const loadFallbackProfile = useCallback(async () => {
    if (!user?.id || String(user?.role || '').toUpperCase() !== 'DOSEN') {
      setProfileError('Sesi pengguna dosen tidak valid. Silakan login kembali.');
      return;
    }

    setIsProfileLoading(true);
    setProfileError('');
    try {
      const response = await getLecturerData(user.id);
      const data = response?.data ?? response;
      if (!isMountedRef.current) return;
      if (data && typeof data === 'object') {
        setFallbackProfile(data);
        localStorage.setItem('simta_profile', JSON.stringify(data));
      } else {
        setProfileError('Data profil dosen tidak ditemukan pada respons server.');
      }
    } catch (error) {
      if (!isMountedRef.current || error?.response?.status === 401) return;
      setProfileError(extractErrorMessage(error, 'Gagal memuat profil Kaprodi dari server.'));
    } finally {
      if (isMountedRef.current) {
        setIsProfileLoading(false);
      }
    }
  }, [user?.id, user?.role]);

  useEffect(() => {
    if (profile || fallbackProfile) return;
    loadFallbackProfile();
  }, [profile, fallbackProfile, loadFallbackProfile]);

  const loadPageData = useCallback(async () => {
    if (!isKaprodi || !kaprodiStudyProgramId) {
      setIsLoading(false);
      return;
    }

    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
    }
    const controller = new AbortController();
    activeAbortRef.current = controller;

    setIsLoading(true);
    setFetchError('');

    try {
      const [adminResult, prodiResult, facultyResult] = await Promise.allSettled([
        getAllAdminProdi({}, controller.signal),
        getStudyPrograms({ limit: 100 }),
        getFaculties(),
      ]);

      if (controller.signal.aborted) return;

      if (adminResult.status === 'fulfilled') {
        setRawAdminList(adminResult.value);
      } else {
        const err = adminResult.reason;
        if (!isRequestCanceled(err) && err?.response?.status !== 401) {
          setFetchError(extractErrorMessage(err, 'Gagal memuat data akun admin prodi.'));
        }
      }

      if (prodiResult.status === 'fulfilled') {
        setStudyPrograms(extractArray(prodiResult.value));
      }

      if (facultyResult.status === 'fulfilled') {
        setFaculties(extractArray(facultyResult.value));
      }
    } finally {
      if (activeAbortRef.current === controller && !controller.signal.aborted) {
        setIsLoading(false);
        activeAbortRef.current = null;
      }
    }
  }, [isKaprodi, kaprodiStudyProgramId]);

  useEffect(() => {
    if (!hasProfile) return undefined;
    if (!isKaprodi || !kaprodiStudyProgramId) {
      setIsLoading(false);
      return undefined;
    }
    loadPageData();
    return () => {
      if (activeAbortRef.current) {
        activeAbortRef.current.abort();
      }
    };
  }, [hasProfile, isKaprodi, kaprodiStudyProgramId, loadPageData]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 768px)');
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
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      if (detailAbortRef.current) detailAbortRef.current.abort();
    };
  }, []);

  const handleToggleSidebar = () => {
    if (isMobile) {
      setIsMobileSidebarOpen((prev) => !prev);
    } else {
      setIsDesktopSidebarHidden((prev) => !prev);
    }
  };

  const closeDetailModal = useCallback(() => {
    if (detailAbortRef.current) {
      detailAbortRef.current.abort();
      detailAbortRef.current = null;
    }
    setDetailModal({ open: false, loading: false, error: '', data: null, targetId: null });
  }, []);

  useEffect(() => {
    const anyModalOpen = formModal.open || detailModal.open || credentialsModal.open;
    if (!anyModalOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key !== 'Escape' || isSubmitting) return;
      if (formModal.open) {
        setFormModal({ open: false, mode: 'create', targetId: null });
        setFormError('');
      }
      if (detailModal.open) {
        closeDetailModal();
      }
      if (credentialsModal.open) {
        setCredentialsModal({
          open: false,
          name: '',
          email: '',
          username: '',
          generatedPassword: '',
        });
        setIsPasswordCopied(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [formModal.open, detailModal.open, credentialsModal.open, isSubmitting, closeDetailModal]);

  const facultyMap = useMemo(() => {
    const map = new Map();
    faculties.forEach((item) => {
      if (item?.id) {
        map.set(String(item.id), item?.name ?? '');
      }
    });
    return map;
  }, [faculties]);

  const studyProgramMap = useMemo(() => {
    const map = new Map();
    studyPrograms.forEach((item) => {
      if (item?.id) {
        map.set(String(item.id), item);
      }
    });
    return map;
  }, [studyPrograms]);

  const resolvedProdiInfo = useMemo(() => {
    const mapped = kaprodiStudyProgramId ? studyProgramMap.get(kaprodiStudyProgramId) : null;
    const name = kaprodiProdi.name || mapped?.name || '-';
    const facultyId = kaprodiProdi.facultyId || mapped?.facultyId || mapped?.faculty?.id || '';
    const facultyName =
      kaprodiProdi.facultyName ||
      mapped?.faculty?.name ||
      (facultyId ? facultyMap.get(String(facultyId)) : '') ||
      '';

    return {
      id: kaprodiStudyProgramId,
      name,
      facultyName,
      label: facultyName ? `${name} - ${facultyName}` : name,
    };
  }, [kaprodiStudyProgramId, kaprodiProdi, studyProgramMap, facultyMap]);

  const adminList = useMemo(() => {
    if (!kaprodiStudyProgramId) return [];
    return rawAdminList
      .filter((raw) => {
        const recordProdiId = raw?.studyProgramId ?? raw?.studyProgram?.id ?? '';
        return String(recordProdiId) === String(kaprodiStudyProgramId);
      })
      .map((raw) => normalizeAdminProdi(raw, studyProgramMap, facultyMap));
  }, [rawAdminList, kaprodiStudyProgramId, studyProgramMap, facultyMap]);

  const stats = useMemo(() => {
    const total = adminList.length;
    const aktif = adminList.filter((item) => item.status === 'aktif').length;
    return { total, aktif };
  }, [adminList]);

  const openDetailModal = async (akun) => {
    if (!akun?.id) return;
    if (detailAbortRef.current) {
      detailAbortRef.current.abort();
    }
    const controller = new AbortController();
    detailAbortRef.current = controller;

    setDetailModal({
      open: true,
      loading: true,
      error: '',
      data: akun,
      targetId: akun.id,
    });

    try {
      const response = await getAdminProdiById(akun.id, controller.signal);
      if (controller.signal.aborted) return;

      const detailRaw = response?.data ?? response;
      const normalized = normalizeAdminProdi(detailRaw, studyProgramMap, facultyMap);
      setDetailModal({
        open: true,
        loading: false,
        error: '',
        data: normalized,
        targetId: akun.id,
      });
    } catch (error) {
      if (isRequestCanceled(error) || error?.response?.status === 401) return;
      setDetailModal((prev) => ({
        ...prev,
        loading: false,
        error: extractErrorMessage(error, 'Gagal memuat detail akun admin prodi.'),
      }));
    } finally {
      if (detailAbortRef.current === controller) {
        detailAbortRef.current = null;
      }
    }
  };

  const openCreateModal = () => {
    if (!kaprodiStudyProgramId) return;
    setFormData(EMPTY_FORM);
    setFormError('');
    setFormModal({ open: true, mode: 'create', targetId: null });
  };

  const openEditModal = (akun) => {
    setFormData({
      name: akun.name === '-' ? '' : akun.name,
      email: akun.email,
      phone: akun.phone,
    });
    setFormError('');
    setFormModal({ open: true, mode: 'edit', targetId: akun.id });
  };

  const closeFormModal = () => {
    if (isSubmitting) return;
    setFormModal({ open: false, mode: 'create', targetId: null });
    setFormError('');
  };

  const closeCredentialsModal = () => {
    setCredentialsModal({
      open: false,
      name: '',
      email: '',
      username: '',
      generatedPassword: '',
    });
    setIsPasswordCopied(false);
  };

  const handleCopyPassword = async () => {
    if (!credentialsModal.generatedPassword) return;
    const ok = await copyTextToClipboard(credentialsModal.generatedPassword);
    if (ok) {
      setIsPasswordCopied(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        setIsPasswordCopied(false);
      }, 2200);
    } else {
      showToast('Gagal menyalin otomatis. Silakan salin teks kata sandi secara manual.', 'info');
    }
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formError) setFormError('');
  };

  const handleSubmitForm = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (!kaprodiStudyProgramId) {
      setFormError('ID Program Studi akun Kaprodi tidak ditemukan.');
      return;
    }

    const cleanedName = formData.name.trim();
    const cleanedEmail = formData.email.trim().toLowerCase();
    const cleanedPhone = formData.phone.trim();

    if (!cleanedName || !cleanedEmail || !cleanedPhone) {
      setFormError('Nama lengkap, email, dan nomor telepon wajib diisi.');
      return;
    }

    if (!TELKOM_EMAIL_REGEX.test(cleanedEmail)) {
      setFormError('Email wajib menggunakan domain @telkomuniversity.ac.id.');
      return;
    }

    if (!PHONE_REGEX.test(cleanedPhone)) {
      setFormError('Format nomor telepon belum valid.');
      return;
    }

    const payload = {
      email: cleanedEmail,
      name: cleanedName,
      phone: cleanedPhone,
      studyProgramId: kaprodiStudyProgramId,
    };

    setIsSubmitting(true);
    setFormError('');

    try {
      if (formModal.mode === 'create') {
        const response = await createAdminProdi(payload);
        const createdRecord = response?.data ?? null;
        const generatedPassword = response?.generatedPassword ?? '';
        const successMessage = response?.message || 'Admin Prodi berhasil dibuat.';

        if (createdRecord?.id) {
          setRawAdminList((prev) => [createdRecord, ...prev]);
        } else {
          await loadPageData();
        }

        setFormModal({ open: false, mode: 'create', targetId: null });
        showToast(successMessage, 'success');

        if (generatedPassword) {
          setIsPasswordCopied(false);
          setCredentialsModal({
            open: true,
            name: createdRecord?.name ?? cleanedName,
            email: createdRecord?.email ?? cleanedEmail,
            username: createdRecord?.username ?? cleanedEmail.split('@')[0],
            generatedPassword,
          });
        }
      } else {
        const response = await updateAdminProdi(formModal.targetId, payload);
        const updatedRecord = response?.data ?? (response?.id ? response : null);
        const successMessage = response?.message || 'Data Admin Prodi berhasil diperbarui.';

        if (updatedRecord?.id) {
          setRawAdminList((prev) =>
            prev.map((item) =>
              String(item.id) === String(formModal.targetId) ? updatedRecord : item
            )
          );
        } else {
          await loadPageData();
        }

        setFormModal({ open: false, mode: 'create', targetId: null });
        showToast(successMessage, 'success');
      }
    } catch (error) {
      if (error?.response?.status === 401) return;
      setFormError(extractErrorMessage(error, 'Gagal menyimpan data akun admin prodi.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderMainBody = () => {
    if (!hasProfile) {
      if (profileError && !isProfileLoading) {
        return (
          <div className="kapd-access-card" role="alert">
            <AlertTriangle size={28} className="kapd-access-icon" />
            <h2 className="kapd-access-title">Profil Kaprodi Belum Termuat</h2>
            <p className="kapd-access-desc">{profileError}</p>
            <div className="kapd-access-actions">
              <button type="button" className="kapd-btn-primary" onClick={loadFallbackProfile}>
                <RefreshCw size={13} />
                <span>Coba Lagi</span>
              </button>
              <button
                type="button"
                className="kapd-btn-secondary"
                onClick={() => navigate('/dosen/dashboard', { replace: true })}
              >
                <span>Kembali ke Beranda</span>
              </button>
            </div>
          </div>
        );
      }

      return (
        <div className="kapd-access-card">
          <Loader2 size={22} className="kapd-spinner" />
          <p className="kapd-access-desc">Memverifikasi profil Kaprodi...</p>
        </div>
      );
    }

    if (!isKaprodi) {
      const currentName = activeProfile?.name || user?.username || 'Akun Dosen';
      const currentRole = activeProfile?.isKetuaKK ? 'Ketua KK' : 'Dosen';

      return (
        <div className="kapd-access-card" role="alert">
          <ShieldAlert size={28} className="kapd-access-icon" />
          <h2 className="kapd-access-title">Akses Khusus Ketua Program Studi</h2>
          <p className="kapd-access-desc">
            Akun <strong>{currentName}</strong> saat ini tercatat sebagai <strong>{currentRole}</strong> (isKetuaProdi bernilai false). Halaman ini hanya dapat diakses oleh dosen yang menjabat sebagai Kaprodi.
          </p>
          <button
            type="button"
            className="kapd-btn-primary"
            onClick={() => navigate('/dosen/dashboard', { replace: true })}
          >
            <span>Kembali ke Beranda</span>
          </button>
        </div>
      );
    }

    const showPlaceholderStat = isLoading && adminList.length === 0;

    return (
      <div className="kapd-container">
        <section className="kapd-header-row">
          <div className="kapd-header-text">
            <h2 className="kapd-title">Kelola Admin Prodi</h2>
            <p className="kapd-subtitle">
              Kelola daftar akun admin program studi Anda dan lihat detail akun.
            </p>
            {kaprodiStudyProgramId && (
              <div className="kapd-prodi-pill">
                <Building2 size={12} />
                <span>{resolvedProdiInfo.label}</span>
              </div>
            )}
          </div>
          <div className="kapd-header-actions">
            <button
              type="button"
              className="kapd-btn-primary"
              onClick={openCreateModal}
              disabled={isLoading || isSubmitting || !kaprodiStudyProgramId}
            >
              <Plus size={14} strokeWidth={2.4} />
              <span>Daftarkan Akun Baru</span>
            </button>
          </div>
        </section>

        {!kaprodiStudyProgramId && (
          <div className="kapd-warning-banner" role="alert">
            <AlertTriangle size={15} />
            <span>
              ID Program Studi tidak ditemukan pada data profil Kaprodi Anda. Pastikan endpoint profil dosen mengembalikan field studyProgramId.
            </span>
          </div>
        )}

        {fetchError && (
          <div className="kapd-error-banner" role="alert">
            <div className="kapd-error-banner-content">
              <AlertTriangle size={15} />
              <span>{fetchError}</span>
            </div>
            <button type="button" className="kapd-btn-retry" onClick={loadPageData}>
              <RefreshCw size={12} />
              <span>Coba Lagi</span>
            </button>
          </div>
        )}

        <section className="kapd-stats-card" aria-label="Ringkasan Akun Admin Prodi">
          <div className="kapd-stat-item">
            <span className="kapd-stat-label">Total Akun Admin Prodi</span>
            <span className="kapd-stat-value">{showPlaceholderStat ? '-' : stats.total}</span>
          </div>
          <div className="kapd-stat-item">
            <span className="kapd-stat-label">Akun Aktif</span>
            <span className="kapd-stat-value kapd-stat-value-active">
              {showPlaceholderStat ? '-' : stats.aktif}
            </span>
          </div>
          <div className="kapd-stat-item">
            <span className="kapd-stat-label">Program Studi</span>
            <span className="kapd-stat-value kapd-stat-value-text">
              {kaprodiStudyProgramId ? resolvedProdiInfo.name : '-'}
            </span>
          </div>
        </section>

        <section className="kapd-table-card">
          <div className="kapd-table-wrapper">
            <table className="kapd-table">
              <thead>
                <tr>
                  <th className="kapd-col-akun">Akun & Nama</th>
                  <th className="kapd-col-kontak">Kontak</th>
                  <th className="kapd-col-status">Status Akun</th>
                  <th className="kapd-col-aksi">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr className="kapd-empty-row">
                    <td colSpan={4} className="kapd-state-cell">
                      <div className="kapd-state-box">
                        <Loader2 size={18} className="kapd-spinner" />
                        <span>Memuat data akun admin prodi...</span>
                      </div>
                    </td>
                  </tr>
                ) : adminList.length === 0 ? (
                  <tr className="kapd-empty-row">
                    <td colSpan={4} className="kapd-empty-cell">
                      {!kaprodiStudyProgramId
                        ? 'Data belum dapat disaring karena ID program studi belum tersedia.'
                        : fetchError
                          ? 'Data belum dapat ditampilkan.'
                          : 'Belum ada akun admin prodi terdaftar untuk program studi ini.'}
                    </td>
                  </tr>
                ) : (
                  adminList.map((akun) => (
                    <tr key={akun.id}>
                      <td className="kapd-col-akun" data-label="Akun & Nama">
                        <div className="kapd-account-name">{akun.name}</div>
                        <div className="kapd-account-username">@{akun.username}</div>
                      </td>
                      <td className="kapd-col-kontak" data-label="Kontak">
                        <div className="kapd-contact-email">{akun.email || '-'}</div>
                        <div className="kapd-contact-phone">{akun.phone || '-'}</div>
                      </td>
                      <td className="kapd-col-status" data-label="Status Akun">
                        <span
                          className={`kapd-status-badge ${
                            akun.status === 'aktif' ? 'kapd-status-active' : 'kapd-status-inactive'
                          }`}
                        >
                          <CheckCircle2 size={13} />
                          <span>{akun.status === 'aktif' ? 'Aktif' : 'Nonaktif'}</span>
                        </span>
                      </td>
                      <td className="kapd-col-aksi" data-label="Aksi">
                        <div className="kapd-actions">
                          <button
                            type="button"
                            className="kapd-icon-btn kapd-icon-detail"
                            title="Lihat Detail Akun"
                            aria-label={`Lihat detail akun ${akun.name}`}
                            onClick={() => openDetailModal(akun)}
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            className="kapd-icon-btn kapd-icon-reset"
                            disabled
                            title="Endpoint Reset Kata Sandi belum tersedia di API backend"
                            aria-label={`Reset kata sandi ${akun.name} belum tersedia`}
                          >
                            <KeyRound size={14} />
                          </button>
                          <button
                            type="button"
                            className="kapd-icon-btn kapd-icon-edit"
                            title="Edit Akun"
                            aria-label={`Edit akun ${akun.name}`}
                            onClick={() => openEditModal(akun)}
                            disabled={isSubmitting}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="kapd-icon-btn kapd-icon-delete"
                            disabled
                            title="Endpoint Hapus Akun belum tersedia di API backend"
                            aria-label={`Hapus akun ${akun.name} belum tersedia`}
                          >
                            <Trash2 size={14} />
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
      </div>
    );
  };

  const isSidebarExpanded = isMobile ? isMobileSidebarOpen : !isDesktopSidebarHidden;

  return (
    <div
      className={`kapd-layout ${
        !isMobile && isDesktopSidebarHidden ? 'kapd-sidebar-hidden' : ''
      }`}
    >
      <SidebarDosen
        isOpen={isMobile ? isMobileSidebarOpen : false}
        onClose={() => setIsMobileSidebarOpen(false)}
      />

      <div className="kapd-main">
        <header className="kapd-topbar">
          <button
            type="button"
            className="kapd-burger-btn"
            onClick={handleToggleSidebar}
            aria-label={isSidebarExpanded ? 'Sembunyikan menu navigasi' : 'Tampilkan menu navigasi'}
            aria-expanded={isSidebarExpanded}
          >
            <Menu size={18} strokeWidth={2.4} />
          </button>
          <h1 className="kapd-topbar-title">Kelola Admin Prodi</h1>
        </header>

        <main className="kapd-content">
          {renderMainBody()}
        </main>
      </div>

      {detailModal.open && (
        <div className="kapd-modal-overlay" onClick={closeDetailModal}>
          <div className="kapd-modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
            <div className="kapd-modal-header">
              <h3 className="kapd-modal-title">Detail Akun Admin Prodi</h3>
              <button
                type="button"
                className="kapd-modal-close"
                onClick={closeDetailModal}
                aria-label="Tutup"
              >
                <X size={16} />
              </button>
            </div>
            <div className="kapd-modal-body">
              {detailModal.error && (
                <div className="kapd-form-error">{detailModal.error}</div>
              )}

              {detailModal.loading && (
                <div className="kapd-detail-loading">
                  <Loader2 size={14} className="kapd-spinner" />
                  <span>Mengambil detail terbaru dari server...</span>
                </div>
              )}

              {detailModal.data && (
                <div className="kapd-detail-grid">
                  <div className="kapd-detail-item">
                    <span className="kapd-detail-label">
                      <User size={12} /> Nama Lengkap
                    </span>
                    <span className="kapd-detail-value">{detailModal.data.name || '-'}</span>
                  </div>
                  <div className="kapd-detail-item">
                    <span className="kapd-detail-label">Username</span>
                    <span className="kapd-detail-value">
                      {detailModal.data.username ? `@${detailModal.data.username}` : '-'}
                    </span>
                  </div>
                  <div className="kapd-detail-item">
                    <span className="kapd-detail-label">
                      <Mail size={12} /> Email
                    </span>
                    <span className="kapd-detail-value">{detailModal.data.email || '-'}</span>
                  </div>
                  <div className="kapd-detail-item">
                    <span className="kapd-detail-label">
                      <Phone size={12} /> Nomor Telepon
                    </span>
                    <span className="kapd-detail-value">{detailModal.data.phone || '-'}</span>
                  </div>
                  <div className="kapd-detail-item">
                    <span className="kapd-detail-label">
                      <Building2 size={12} /> Program Studi
                    </span>
                    <span className="kapd-detail-value">{detailModal.data.prodiName || '-'}</span>
                  </div>
                  <div className="kapd-detail-item">
                    <span className="kapd-detail-label">Status Program Studi</span>
                    <span className="kapd-detail-value">
                      {detailModal.data.studyProgramIsActive === null
                        ? '-'
                        : detailModal.data.studyProgramIsActive
                          ? 'Aktif'
                          : 'Nonaktif'}
                    </span>
                  </div>
                  {detailModal.data.facultyName && (
                    <div className="kapd-detail-item kapd-detail-full">
                      <span className="kapd-detail-label">Fakultas</span>
                      <span className="kapd-detail-value">{detailModal.data.facultyName}</span>
                    </div>
                  )}
                  <div className="kapd-detail-item">
                    <span className="kapd-detail-label">
                      <Calendar size={12} /> Dibuat Pada
                    </span>
                    <span className="kapd-detail-value">{formatDateTime(detailModal.data.createdAt)}</span>
                  </div>
                  <div className="kapd-detail-item">
                    <span className="kapd-detail-label">
                      <Calendar size={12} /> Terakhir Diperbarui
                    </span>
                    <span className="kapd-detail-value">{formatDateTime(detailModal.data.updatedAt)}</span>
                  </div>
                </div>
              )}

              <div className="kapd-modal-footer">
                <button
                  type="button"
                  className="kapd-btn-secondary"
                  onClick={closeDetailModal}
                >
                  Tutup
                </button>
                {detailModal.data && (
                  <button
                    type="button"
                    className="kapd-btn-primary"
                    onClick={() => {
                      const target = detailModal.data;
                      closeDetailModal();
                      openEditModal(target);
                    }}
                  >
                    <Pencil size={13} />
                    <span>Edit Akun</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {formModal.open && (
        <div className="kapd-modal-overlay" onClick={closeFormModal}>
          <div className="kapd-modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
            <div className="kapd-modal-header">
              <h3 className="kapd-modal-title">
                {formModal.mode === 'create' ? 'Daftarkan Akun Admin Prodi' : 'Edit Akun Admin Prodi'}
              </h3>
              <button
                type="button"
                className="kapd-modal-close"
                onClick={closeFormModal}
                aria-label="Tutup"
                disabled={isSubmitting}
              >
                <X size={16} />
              </button>
            </div>
            <form className="kapd-modal-body" onSubmit={handleSubmitForm}>
              {formError && <div className="kapd-form-error">{formError}</div>}

              <div className="kapd-field">
                <span className="kapd-label">Program Studi</span>
                <div className="kapd-readonly-box">
                  <Building2 size={13} />
                  <span>{resolvedProdiInfo.label}</span>
                </div>
                <span className="kapd-helper-text">
                  Otomatis terkunci pada program studi yang Anda pimpin.
                </span>
              </div>

              <div className="kapd-field">
                <label className="kapd-label" htmlFor="kapd-name">Nama Lengkap</label>
                <input
                  id="kapd-name"
                  name="name"
                  type="text"
                  className="kapd-input"
                  placeholder="Contoh: Budi Santoso"
                  value={formData.name}
                  onChange={handleFormChange}
                  disabled={isSubmitting}
                />
              </div>

              <div className="kapd-field">
                <label className="kapd-label" htmlFor="kapd-email">Email Telkom University</label>
                <input
                  id="kapd-email"
                  name="email"
                  type="email"
                  className="kapd-input"
                  placeholder="Contoh: admin.if@telkomuniversity.ac.id"
                  value={formData.email}
                  onChange={handleFormChange}
                  disabled={isSubmitting}
                />
                {formModal.mode === 'create' && (
                  <span className="kapd-helper-text">
                    Wajib domain @telkomuniversity.ac.id. Kata sandi awal dibuat otomatis dengan pola {'password_<username_email>'}.
                  </span>
                )}
              </div>

              <div className="kapd-field">
                <label className="kapd-label" htmlFor="kapd-phone">Nomor Telepon</label>
                <input
                  id="kapd-phone"
                  name="phone"
                  type="tel"
                  className="kapd-input"
                  placeholder="Contoh: 081234567890"
                  value={formData.phone}
                  onChange={handleFormChange}
                  disabled={isSubmitting}
                />
              </div>

              <div className="kapd-modal-footer">
                <button
                  type="button"
                  className="kapd-btn-secondary"
                  onClick={closeFormModal}
                  disabled={isSubmitting}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="kapd-btn-primary"
                  disabled={isSubmitting}
                >
                  {isSubmitting && <Loader2 size={13} className="kapd-spinner" />}
                  <span>
                    {isSubmitting
                      ? 'Menyimpan...'
                      : formModal.mode === 'create'
                        ? 'Simpan Akun'
                        : 'Simpan Perubahan'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {credentialsModal.open && (
        <div className="kapd-modal-overlay">
          <div className="kapd-modal kapd-modal-sm" role="dialog" aria-modal="true">
            <div className="kapd-modal-header">
              <div className="kapd-modal-header-left">
                <CheckCircle2 size={17} className="kapd-modal-success-icon" />
                <h3 className="kapd-modal-title">Akun Berhasil Dibuat</h3>
              </div>
              <button
                type="button"
                className="kapd-modal-close"
                onClick={closeCredentialsModal}
                aria-label="Tutup"
              >
                <X size={16} />
              </button>
            </div>
            <div className="kapd-modal-body">
              <div className="kapd-credentials-box">
                <div className="kapd-credentials-row">
                  <span className="kapd-credentials-label">Nama</span>
                  <span className="kapd-credentials-value">{credentialsModal.name}</span>
                </div>
                <div className="kapd-credentials-row">
                  <span className="kapd-credentials-label">Email</span>
                  <span className="kapd-credentials-value">{credentialsModal.email}</span>
                </div>
                <div className="kapd-credentials-row">
                  <span className="kapd-credentials-label">Username</span>
                  <span className="kapd-credentials-value">@{credentialsModal.username}</span>
                </div>
              </div>

              <div className="kapd-field">
                <span className="kapd-label">Kata Sandi Otomatis</span>
                <div className="kapd-password-box">
                  <span className="kapd-password-text">{credentialsModal.generatedPassword}</span>
                  <button
                    type="button"
                    className={`kapd-copy-btn ${isPasswordCopied ? 'is-copied' : ''}`}
                    onClick={handleCopyPassword}
                  >
                    {isPasswordCopied ? <Check size={13} /> : <Copy size={13} />}
                    <span>{isPasswordCopied ? 'Tersalin' : 'Salin'}</span>
                  </button>
                </div>
                <span className="kapd-credentials-note">
                  Simpan atau kirimkan kata sandi ini ke Admin Prodi terkait. Kata sandi awal tidak ditampilkan kembali setelah jendela ini ditutup.
                </span>
              </div>

              <div className="kapd-modal-footer">
                <button type="button" className="kapd-btn-primary" onClick={closeCredentialsModal}>
                  Selesai
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`kapd-toast kapd-toast-${toast.type}`} role="status" aria-live="polite">
          {toast.type === 'info' ? (
            <Info size={15} />
          ) : toast.type === 'error' ? (
            <AlertTriangle size={15} />
          ) : (
            <CheckCircle2 size={15} />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
};

export default KelolaAdminProdiKaprodi;