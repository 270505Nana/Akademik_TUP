import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Menu,
  Plus,
  Building2,
  CheckCircle2,
  ArrowRight,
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
} from 'lucide-react';
import SidebarAdmin from '../../components/sidebar/SidebarAdmin';
import {
  getAllAdminProdi,
  createAdminProdi,
  updateAdminProdi,
  getFaculties,
  getStudyPrograms,
} from '../../service/api';
import '../../style/css/admin/kelolaAdminProdi.css';

const TELKOM_EMAIL_REGEX = /^[^\s@]+@telkomuniversity\.ac\.id$/i;
const PHONE_REGEX = /^[0-9+\-\s()]{8,20}$/;

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  studyProgramId: '',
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
    facultyName,
    status: typeof raw?.isActive === 'boolean' ? (raw.isActive ? 'aktif' : 'nonaktif') : 'aktif',
  };
};

const copyTextFallback = (text) => {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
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

const KelolaAdminProdi = () => {
  const [rawAdminList, setRawAdminList] = useState([]);
  const [studyPrograms, setStudyPrograms] = useState([]);
  const [faculties, setFaculties] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [prodiLoadError, setProdiLoadError] = useState('');
  const [isLoadingProdi, setIsLoadingProdi] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isMobile, setIsMobile] = useState(getIsMobileViewport);
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => !getIsMobileViewport());

  const [formModal, setFormModal] = useState({ open: false, mode: 'create', targetId: null });
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');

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

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3400);
  }, []);

  const loadStudyProgramRefs = useCallback(async () => {
    setIsLoadingProdi(true);
    setProdiLoadError('');
    try {
      const [prodiResult, facultyResult] = await Promise.allSettled([
        getStudyPrograms({ limit: 100 }),
        getFaculties(),
      ]);

      if (prodiResult.status === 'fulfilled') {
        setStudyPrograms(extractArray(prodiResult.value));
      } else if (prodiResult.reason?.response?.status !== 401) {
        setProdiLoadError(
          extractErrorMessage(prodiResult.reason, 'Gagal memuat daftar program studi.')
        );
      }

      if (facultyResult.status === 'fulfilled') {
        setFaculties(extractArray(facultyResult.value));
      }
    } finally {
      setIsLoadingProdi(false);
    }
  }, []);

  const loadPageData = useCallback(async () => {
    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
    }
    const controller = new AbortController();
    activeAbortRef.current = controller;

    setIsLoading(true);
    setFetchError('');
    setProdiLoadError('');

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
      } else if (prodiResult.reason?.response?.status !== 401) {
        setProdiLoadError(
          extractErrorMessage(prodiResult.reason, 'Gagal memuat daftar program studi.')
        );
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
  }, []);

  useEffect(() => {
    loadPageData();
    return () => {
      if (activeAbortRef.current) {
        activeAbortRef.current.abort();
      }
    };
  }, [loadPageData]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 768px)');
    const handleViewportChange = (event) => {
      setIsMobile(event.matches);
      setIsSidebarOpen(!event.matches);
    };
    mediaQuery.addEventListener('change', handleViewportChange);
    return () => mediaQuery.removeEventListener('change', handleViewportChange);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const anyModalOpen = formModal.open || credentialsModal.open;
    if (!anyModalOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key !== 'Escape' || isSubmitting) return;
      if (formModal.open) {
        setFormModal({ open: false, mode: 'create', targetId: null });
        setFormError('');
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
  }, [formModal.open, credentialsModal.open, isSubmitting]);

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

  const prodiOptions = useMemo(() => {
    return [...studyPrograms]
      .filter((item) => item?.id && item?.name)
      .sort((a, b) => String(a.name).localeCompare(String(b.name), 'id'))
      .map((item) => {
        const facultyId = item?.facultyId ?? item?.faculty?.id ?? '';
        const facultyName =
          item?.faculty?.name ?? (facultyId ? facultyMap.get(String(facultyId)) : '') ?? '';
        return {
          id: String(item.id),
          name: item.name,
          label: facultyName ? `${item.name} — ${facultyName}` : item.name,
        };
      });
  }, [studyPrograms, facultyMap]);

  const adminList = useMemo(
    () => rawAdminList.map((raw) => normalizeAdminProdi(raw, studyProgramMap, facultyMap)),
    [rawAdminList, studyProgramMap, facultyMap]
  );

  const stats = useMemo(() => {
    const total = adminList.length;
    const aktif = adminList.filter((item) => item.status === 'aktif').length;
    const prodiKeys = new Set(
      adminList
        .map((item) => item.studyProgramId || (item.prodiName !== '-' ? item.prodiName : ''))
        .filter(Boolean)
    );
    return { total, aktif, prodiCount: prodiKeys.size };
  }, [adminList]);

  const handleToggleSidebar = () => {
    setIsSidebarOpen((prev) => !prev);
  };

  const handleCloseSidebar = () => {
    if (isMobile) {
      setIsSidebarOpen(false);
    }
  };

  const openCreateModal = () => {
    setFormData(EMPTY_FORM);
    setFormError('');
    setFormModal({ open: true, mode: 'create', targetId: null });
    if (studyPrograms.length === 0 && !isLoadingProdi) {
      loadStudyProgramRefs();
    }
  };

  const openEditModal = (akun) => {
    setFormData({
      name: akun.name === '-' ? '' : akun.name,
      email: akun.email,
      phone: akun.phone,
      studyProgramId: akun.studyProgramId,
    });
    setFormError('');
    setFormModal({ open: true, mode: 'edit', targetId: akun.id });
    if (studyPrograms.length === 0 && !isLoadingProdi) {
      loadStudyProgramRefs();
    }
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

    const cleanedName = formData.name.trim();
    const cleanedEmail = formData.email.trim().toLowerCase();
    const cleanedPhone = formData.phone.trim();
    const selectedStudyProgramId = formData.studyProgramId.trim();

    if (!cleanedName || !cleanedEmail || !cleanedPhone || !selectedStudyProgramId) {
      setFormError('Nama lengkap, email, nomor telepon, dan program studi wajib diisi.');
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
      studyProgramId: selectedStudyProgramId,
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

  const showPlaceholderStat = isLoading && adminList.length === 0;

  return (
    <div className={`kap-layout ${isSidebarOpen ? 'kap-sidebar-open' : 'kap-sidebar-collapsed'}`}>
      <SidebarAdmin
        isOpen={isMobile ? isSidebarOpen : false}
        onClose={handleCloseSidebar}
      />

      <div className="kap-main">
        <header className="kap-topbar">
          <button
            type="button"
            className="kap-burger-btn"
            onClick={handleToggleSidebar}
            aria-label={isSidebarOpen ? 'Sembunyikan menu navigasi' : 'Tampilkan menu navigasi'}
            aria-expanded={isSidebarOpen}
          >
            <Menu size={19} strokeWidth={2.5} />
          </button>
          <h1 className="kap-topbar-title">Kelola Akun Admin Prodi</h1>
        </header>

        <main className="kap-content">
          <div className="kap-container">
            <section className="kap-header-row">
              <div className="kap-header-text">
                <h2 className="kap-title">Kelola Akun Admin Prodi</h2>
                <p className="kap-subtitle">
                  Kelola daftar akun admin program studi, daftarkan akun baru, dan perbarui data admin.
                </p>
              </div>
              <button
                type="button"
                className="kap-btn-primary"
                onClick={openCreateModal}
                disabled={isLoading || isSubmitting}
              >
                <Plus size={14} strokeWidth={2.4} />
                <span>Daftarkan Akun Baru</span>
              </button>
            </section>

            {fetchError && (
              <div className="kap-error-banner" role="alert">
                <div className="kap-error-banner-content">
                  <AlertTriangle size={15} />
                  <span>{fetchError}</span>
                </div>
                <button type="button" className="kap-btn-retry" onClick={loadPageData}>
                  <RefreshCw size={12} />
                  <span>Coba Lagi</span>
                </button>
              </div>
            )}

            <section className="kap-stats-card" aria-label="Ringkasan Akun Admin Prodi">
              <div className="kap-stat-item">
                <span className="kap-stat-label">Total Akun Terdaftar</span>
                <span className="kap-stat-value">{showPlaceholderStat ? '-' : stats.total}</span>
              </div>
              <div className="kap-stat-item">
                <span className="kap-stat-label">Akun Aktif</span>
                <span className="kap-stat-value kap-stat-value-active">
                  {showPlaceholderStat ? '-' : stats.aktif}
                </span>
              </div>
              <div className="kap-stat-item">
                <span className="kap-stat-label">Program Studi Tercakup</span>
                <span className="kap-stat-value">{showPlaceholderStat ? '-' : stats.prodiCount}</span>
              </div>
            </section>

            <section className="kap-table-card">
              <div className="kap-table-wrapper">
                <table className="kap-table">
                  <thead>
                    <tr>
                      <th className="kap-col-akun">Akun & Nama</th>
                      <th className="kap-col-prodi">Program Studi</th>
                      <th className="kap-col-status">Status Akun</th>
                      <th className="kap-col-aksi">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoading ? (
                      <tr className="kap-empty-row">
                        <td colSpan={4} className="kap-state-cell">
                          <div className="kap-state-box">
                            <Loader2 size={18} className="kap-spinner" />
                            <span>Memuat data akun admin prodi...</span>
                          </div>
                        </td>
                      </tr>
                    ) : adminList.length === 0 ? (
                      <tr className="kap-empty-row">
                        <td colSpan={4} className="kap-empty-cell">
                          {fetchError
                            ? 'Data belum dapat ditampilkan.'
                            : 'Belum ada akun admin prodi yang terdaftar.'}
                        </td>
                      </tr>
                    ) : (
                      adminList.map((akun) => (
                        <tr key={akun.id}>
                          <td className="kap-col-akun" data-label="Akun & Nama">
                            <div className="kap-account-name">{akun.name}</div>
                            <div className="kap-account-username">@{akun.username}</div>
                          </td>
                          <td className="kap-col-prodi" data-label="Program Studi">
                            <div className="kap-prodi-name">{akun.prodiName}</div>
                            {akun.facultyName && (
                              <div className="kap-prodi-faculty">
                                <Building2 size={11} />
                                <span>{akun.facultyName}</span>
                              </div>
                            )}
                          </td>
                          <td className="kap-col-status" data-label="Status Akun">
                            <span className="kap-status-badge kap-status-active">
                              <CheckCircle2 size={13} />
                              <span>Aktif</span>
                            </span>
                          </td>
                          <td className="kap-col-aksi" data-label="Aksi">
                            <div className="kap-actions">
                              <button
                                type="button"
                                className="kap-btn-portal"
                                disabled
                                title="Endpoint Buka Portal belum tersedia di API backend"
                              >
                                <span>Buka Portal</span>
                                <ArrowRight size={12} />
                              </button>
                              <button
                                type="button"
                                className="kap-icon-btn kap-icon-reset"
                                disabled
                                title="Endpoint Reset Kata Sandi belum tersedia di API backend"
                                aria-label={`Reset kata sandi ${akun.name} belum tersedia`}
                              >
                                <KeyRound size={14} />
                              </button>
                              <button
                                type="button"
                                className="kap-icon-btn kap-icon-edit"
                                title="Edit Akun"
                                aria-label={`Edit akun ${akun.name}`}
                                onClick={() => openEditModal(akun)}
                                disabled={isSubmitting}
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                type="button"
                                className="kap-icon-btn kap-icon-delete"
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
        </main>
      </div>

      {formModal.open && (
        <div className="kap-modal-overlay" onClick={closeFormModal}>
          <div className="kap-modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
            <div className="kap-modal-header">
              <h3 className="kap-modal-title">
                {formModal.mode === 'create' ? 'Daftarkan Akun Admin Prodi' : 'Edit Akun Admin Prodi'}
              </h3>
              <button
                type="button"
                className="kap-modal-close"
                onClick={closeFormModal}
                aria-label="Tutup"
                disabled={isSubmitting}
              >
                <X size={16} />
              </button>
            </div>
            <form className="kap-modal-body" onSubmit={handleSubmitForm}>
              {formError && <div className="kap-form-error">{formError}</div>}

              <div className="kap-field">
                <label className="kap-label" htmlFor="kap-name">Nama Lengkap</label>
                <input
                  id="kap-name"
                  name="name"
                  type="text"
                  className="kap-input"
                  placeholder="Contoh: Budi Santoso"
                  value={formData.name}
                  onChange={handleFormChange}
                  disabled={isSubmitting}
                />
              </div>

              <div className="kap-field">
                <label className="kap-label" htmlFor="kap-email">Email Telkom University</label>
                <input
                  id="kap-email"
                  name="email"
                  type="email"
                  className="kap-input"
                  placeholder="Contoh: admin.if@telkomuniversity.ac.id"
                  value={formData.email}
                  onChange={handleFormChange}
                  disabled={isSubmitting}
                />
                {formModal.mode === 'create' && (
                  <span className="kap-helper-text">
                    Wajib domain @telkomuniversity.ac.id. Kata sandi awal dibuat otomatis dengan pola {'password_<username_email>'}.
                  </span>
                )}
              </div>

              <div className="kap-field">
                <label className="kap-label" htmlFor="kap-phone">Nomor Telepon</label>
                <input
                  id="kap-phone"
                  name="phone"
                  type="tel"
                  className="kap-input"
                  placeholder="Contoh: 081234567890"
                  value={formData.phone}
                  onChange={handleFormChange}
                  disabled={isSubmitting}
                />
              </div>

              <div className="kap-field">
                <label className="kap-label" htmlFor="kap-prodi">Program Studi</label>
                <select
                  id="kap-prodi"
                  name="studyProgramId"
                  className="kap-input kap-select"
                  value={formData.studyProgramId}
                  onChange={handleFormChange}
                  disabled={isSubmitting || isLoadingProdi}
                >
                  <option value="">
                    {isLoadingProdi ? 'Memuat daftar program studi...' : 'Pilih Program Studi'}
                  </option>
                  {prodiOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {prodiLoadError && (
                  <div className="kap-inline-warning">
                    <span>{prodiLoadError}</span>
                    <button
                      type="button"
                      className="kap-inline-retry"
                      onClick={loadStudyProgramRefs}
                      disabled={isLoadingProdi}
                    >
                      Muat Ulang
                    </button>
                  </div>
                )}
              </div>

              <div className="kap-modal-footer">
                <button
                  type="button"
                  className="kap-btn-secondary"
                  onClick={closeFormModal}
                  disabled={isSubmitting}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="kap-btn-primary"
                  disabled={isSubmitting || isLoadingProdi}
                >
                  {isSubmitting && <Loader2 size={13} className="kap-spinner" />}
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
        <div className="kap-modal-overlay">
          <div className="kap-modal kap-modal-sm" role="dialog" aria-modal="true">
            <div className="kap-modal-header">
              <div className="kap-modal-header-left">
                <CheckCircle2 size={17} className="kap-modal-success-icon" />
                <h3 className="kap-modal-title">Akun Berhasil Dibuat</h3>
              </div>
              <button
                type="button"
                className="kap-modal-close"
                onClick={closeCredentialsModal}
                aria-label="Tutup"
              >
                <X size={16} />
              </button>
            </div>
            <div className="kap-modal-body">
              <div className="kap-credentials-box">
                <div className="kap-credentials-row">
                  <span className="kap-credentials-label">Nama</span>
                  <span className="kap-credentials-value">{credentialsModal.name}</span>
                </div>
                <div className="kap-credentials-row">
                  <span className="kap-credentials-label">Email</span>
                  <span className="kap-credentials-value">{credentialsModal.email}</span>
                </div>
                <div className="kap-credentials-row">
                  <span className="kap-credentials-label">Username</span>
                  <span className="kap-credentials-value">@{credentialsModal.username}</span>
                </div>
              </div>

              <div className="kap-field">
                <span className="kap-label">Kata Sandi Otomatis</span>
                <div className="kap-password-box">
                  <span className="kap-password-text">{credentialsModal.generatedPassword}</span>
                  <button
                    type="button"
                    className={`kap-copy-btn ${isPasswordCopied ? 'is-copied' : ''}`}
                    onClick={handleCopyPassword}
                  >
                    {isPasswordCopied ? <Check size={13} /> : <Copy size={13} />}
                    <span>{isPasswordCopied ? 'Tersalin' : 'Salin'}</span>
                  </button>
                </div>
                <span className="kap-credentials-note">
                  Simpan atau kirimkan kata sandi ini ke Admin Prodi terkait. Kata sandi awal tidak ditampilkan kembali setelah jendela ini ditutup.
                </span>
              </div>

              <div className="kap-modal-footer">
                <button type="button" className="kap-btn-primary" onClick={closeCredentialsModal}>
                  Selesai
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`kap-toast kap-toast-${toast.type}`} role="status" aria-live="polite">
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

export default KelolaAdminProdi;