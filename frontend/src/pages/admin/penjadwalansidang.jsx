import '../../style/css/admin/penjadwalansidang.css';
import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, Filter, Lock, Unlock,
  ChevronLeft, ChevronRight, Save, AlertTriangle, RotateCcw, Settings,
  Upload, FileText, Paperclip, Eye, Edit, Download, Send, EyeOff, Calendar
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import AdminPageLayout from '../../components/admin/layout/AdminPageLayout';
import CustomAlert from '../../components/common/CustomAlert';
import KelolaRuanganModal from '../../components/admin/sidang/KelolaRuanganModal'; 

import { 
  getStudyPrograms, 
  getPenjadwalanSidang, 
  getAllRuangan, 
  setJadwalSidangAdmin, 
  setJadwalSidangBatchAdmin,
  setPengujiJadwalSidangAdmin,
  getPengujiOptions,
  toggleLockJadwalAdmin,
  uploadNotaDinas,
  exportJadwalSidangAdmin,
  getSidangPeriods,
  togglePublishJadwalPeriode
} from '../../service/api';
import NotaDinasModal from '../../components/common/NotaDinasModal';
import UploadNotaDinasModal from '../../components/admin/sidang/UploadNotaDinasModal';
import { getMahasiswaList, getNotaDinasEntries, buildNotaDinasTarget } from '../../utils/penjadwalanMahasiswa';

const MAX_NOTA_SIZE = 1 * 1024 * 1024; // 1 MB (sama dengan BE)

// Periode yang ditampilkan list (sama dengan BE): aktif -> mendatang terdekat -> belum berakhir
const pickPelaksanaanPeriod = (raw) => {
  const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []);
  const pelaksanaan = list.map(p => p?.pelaksanaan).filter(Boolean);
  if (pelaksanaan.length === 0) return null;
  const now = new Date();
  const time = (v) => (v ? new Date(v).getTime() : 0);

  const active = pelaksanaan
    .filter(p => p.isOpen === true)
    .sort((a, b) => time(b.updatedAt) - time(a.updatedAt))[0];
  if (active) return active;

  const byStartAsc = (a, b) => time(a.startDate) - time(b.startDate);
  const upcoming = pelaksanaan.filter(p => p.startDate && new Date(p.startDate) >= now).sort(byStartAsc)[0];
  if (upcoming) return upcoming;

  return pelaksanaan.filter(p => p.endDate && new Date(p.endDate) >= now).sort(byStartAsc)[0] || null;
};

// Periode untuk simpan jadwal (sama dengan BE): pelaksanaan isOpen terbaru
const pickJadwalPeriod = (raw) => {
  const list = Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []);
  const time = (v) => (v ? new Date(v).getTime() : 0);
  return list
    .map(p => p?.pelaksanaan)
    .filter(p => p && p.isOpen === true)
    .sort((a, b) => time(b.updatedAt) - time(a.updatedAt))[0] || null;
};

// Rentang periode (sama dengan BE): endDate 00:00Z berlaku sampai akhir hari
const getPeriodRange = (period) => {
  if (!period?.startDate || !period?.endDate) return null;
  const start = new Date(period.startDate);
  const end = new Date(period.endDate);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return null;
  if (end.getUTCHours() === 0 && end.getUTCMinutes() === 0 && end.getUTCSeconds() === 0 && end.getUTCMilliseconds() === 0) {
    end.setUTCHours(23, 59, 59, 999);
  }
  return { start, end };
};

const isTglInPeriod = (isoString, period) => {
  const range = getPeriodRange(period);
  if (!range || !isoString) return true; // tidak bisa dicek di FE -> serahkan ke BE
  const tgl = new Date(isoString);
  return tgl >= range.start && tgl <= range.end;
};

// Format YYYY-MM-DD untuk min/max input date
const toDateInputValue = (d) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const fmtTglPeriode = (d) => d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

const buildPeriodRangeMessage = (period) => {
  const range = getPeriodRange(period);
  if (!range) return null;
  const name = [period.name, period.period].filter(Boolean).join(' ');
  return `Tanggal sidang harus berada dalam rentang periode pelaksanaan "${name}": ${fmtTglPeriode(range.start)} – ${fmtTglPeriode(range.end)}.`;
};

// 1 anggota = 1 nota dinas (Capstone: aksi per anggota)
const NotaDinasCell = ({ item, uploadingId, onOpenUpload, onView }) => {
  if (!item.isLocked) {
    return <span className="nd-hint">Kunci jadwal terlebih dahulu</span>;
  }

  const entries = getNotaDinasEntries(item);
  if (entries.length === 0) {
    return <span className="nd-hint">Data mahasiswa tidak tersedia</span>;
  }
  const isGroup = entries.length > 1;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: isGroup ? 6 : 0 }}>
      {entries.map((entry) => {
        const target = buildNotaDinasTarget(item, entry, entries.length);
        const isUploading = Boolean(entry.registrationId) && uploadingId === entry.registrationId;

        let content;
        if (!entry.registrationId) {
          content = <span className="nd-hint">ID pendaftaran tidak tersedia</span>;
        } else if (entry.notaDinasUrl) {
          content = (
            <>
              <button
                className="nd-btn-link-pdf"
                onClick={() => onView(target)}
                title="Lihat PDF Nota Dinas"
              >
                <Eye size={13} /> Lihat PDF
              </button>
              {isGroup && (
                <button
                  className="nd-btn-link-pdf"
                  onClick={() => onOpenUpload(target, true)}
                  disabled={isUploading}
                  title="Ganti Nota Dinas anggota ini"
                  style={{ color: '#475569' }}
                >
                  <Edit size={13} /> {isUploading ? 'Mengunggah...' : 'Ganti'}
                </button>
              )}
            </>
          );
        } else {
          content = (
            <button
              className="nd-btn nd-btn--primary"
              onClick={() => onOpenUpload(target, false)}
              disabled={isUploading}
              title="Unggah Nota Dinas"
            >
              {isUploading ? 'Mengunggah...' : <><Upload size={13} /> Unggah</>}
            </button>
          );
        }

        return (
          <div
            key={entry.registrationId || `idx-${entry.index}`}
            style={isGroup ? { paddingBottom: 6, borderBottom: entry.index < entries.length - 1 ? '1px dashed #E2E8F0' : 'none' } : undefined}
          >
            {isGroup && (
              <span style={{ display: 'block', fontSize: 10, fontWeight: 600, color: '#64748B', marginBottom: 2 }}>
                {entry.member?.nim || `Anggota ${entry.index + 1}`}
              </span>
            )}
            <div className="nd-cell">{content}</div>
          </div>
        );
      })}
    </div>
  );
};

const AksiCell = ({ item, isEdited, isLocked, isUploading, onSave, onCancel, onToggleLock, onOpenUpload }) => {
  // Capstone: ganti nota dinas per anggota
  const notaEntries = getNotaDinasEntries(item);
  const isGroup = notaEntries.length > 1;
  const singleEntry = !isGroup ? notaEntries[0] : null;
  const canEditNota = item.isLocked && !!singleEntry?.registrationId && !!singleEntry?.notaDinasUrl;

  if (isEdited) {
    return (
      <div className="ps-action-buttons">
        <button onClick={() => onCancel(item.id)} className="ps-btn-cancel" title="Batal">
          <RotateCcw size={14} />
        </button>
        <button onClick={() => onSave(item.id)} className="ps-btn-save-sm" title="Simpan">
          Simpan
        </button>
      </div>
    );
  }

  return (
    <div className="ps-action-buttons">
      <button
        onClick={() => canEditNota && onOpenUpload(buildNotaDinasTarget(item, singleEntry), true)}
        disabled={!canEditNota || isUploading}
        className={`ps-btn-edit ${canEditNota ? 'active' : 'disabled'}`}
        title={
          isGroup
            ? "Capstone: ganti nota dinas per anggota di kolom Nota Dinas"
            : canEditNota ? "Ganti Nota Dinas" : "Kunci jadwal dan unggah nota dinas terlebih dahulu untuk mengganti"
        }
      >
        <Edit size={14} />
      </button>
      <button
        onClick={() => onToggleLock(item)}
        // Periode dipublikasikan: semua baris terkunci
        disabled={item.isPublished || (!item.isLocked && item.statusPenjadwalan !== 'Siap Sidang')}
        className={`ps-btn-lock ${item.isPublished ? 'published' : isLocked ? 'locked' : 'unlocked'}`}
        title={
          item.isPublished
            ? 'Terkunci karena jadwal periode ini sudah dipublikasikan. Batalkan publikasi untuk mengubah.'
            : isLocked
              ? 'Terkunci. Klik untuk membuka kunci'
              : item.statusPenjadwalan !== 'Siap Sidang'
                ? 'Lengkapi penguji, tanggal, dan ruangan sebelum mengunci'
                : 'Terbuka. Klik untuk mengunci jadwal'
        }
        aria-label={isLocked ? 'Jadwal terkunci' : 'Jadwal terbuka'}
        aria-pressed={isLocked}
      >
        {/* key berganti agar animasi ikon diputar ulang */}
        <span key={isLocked ? 'lock' : 'unlock'} className="ps-lock-icon">
          {isLocked ? <Lock size={14} /> : <Unlock size={14} />}
        </span>
      </button>
    </div>
  );
};

export default function PenjadwalanSidang() {

  const [alert, setAlert] = useState({ show: false, type: '', title: '', message: '' });
  
  const [data, setData] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(false);
  
  const [ruanganList, setRuanganList] = useState([]);
  const [dosenList, setDosenList] = useState([]);
  const [prodiList, setProdiList] = useState([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [selectedProgramStudi, setSelectedProgramStudi] = useState('');
  
  const [drafts, setDrafts] = useState({}); 

  // STATE UNTUK MODAL KELOLA RUANGAN
  const [isRuanganModalOpen, setIsRuanganModalOpen] = useState(false);
  const [uploadingId, setUploadingId] = useState(null);
  const [notaDinasPreview, setNotaDinasPreview] = useState(null);
  const [notaUploadTarget, setNotaUploadTarget] = useState(null); // { item, isReplace }
  const [isExporting, setIsExporting] = useState(false);
  const [activePeriod, setActivePeriod] = useState(null);
  // Periode untuk validasi tanggal saat simpan jadwal
  const [jadwalPeriod, setJadwalPeriod] = useState(null);
  const [isPublishing, setIsPublishing] = useState(false);

  const showAlert = (type, title, message) => {
    setAlert({ show: true, type, title, message });
    setTimeout(() => setAlert(p => ({ ...p, show: false })), 4000);
  };

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (Object.keys(drafts).length > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [drafts]);

  useEffect(() => {
    const timer = setTimeout(() => setSearchDebounced(searchQuery.trim()), 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchDropdownData = async () => {
    getStudyPrograms().then(res => setProdiList(Array.isArray(res) ? res : []));
    getAllRuangan().then(res => setRuanganList(Array.isArray(res) ? res : (res?.data || [])));
    getPengujiOptions()
      .then(list => setDosenList([...list].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'id'))))
      .catch(() => setDosenList([]));
  };

  useEffect(() => {
    fetchDropdownData();
  }, []);

  const fetchActivePeriod = async () => {
    try {
      const res = await getSidangPeriods({ category: 'pelaksanaan' });
      setActivePeriod(pickPelaksanaanPeriod(res));
      setJadwalPeriod(pickJadwalPeriod(res));
    } catch (error) {
      console.error(error);
      setActivePeriod(null);
      setJadwalPeriod(null);
    }
  };

  // Batas kalender input tanggal
  const jadwalRange = getPeriodRange(jadwalPeriod);
  const minTanggal = jadwalRange ? toDateInputValue(jadwalRange.start) : undefined;
  const maxTanggal = jadwalRange ? toDateInputValue(jadwalRange.end) : undefined;

  // Pesan error BE, atau fallback
  const getSaveErrorMessage = (error, fallback) =>
    error?.response?.data?.message || fallback;

  useEffect(() => {
    fetchActivePeriod();
  }, []);

  const fetchData = async (page = 1) => {
    setLoading(true);
    try {
      const params = { page, limit: 10 };
      if (searchDebounced) params.search = searchDebounced;
      if (selectedProgramStudi) params.studyProgramId = selectedProgramStudi;

      const res = await getPenjadwalanSidang(params); 
      setData(Array.isArray(res?.data?.data ?? res?.data) ? (res?.data?.data ?? res?.data) : []);
      setPagination(res?.data?.pagination ?? res?.pagination ?? { page: 1, limit: 10, total: 0, totalPages: 1 });
      setDrafts({}); 
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(1); }, []);

  // Muat ulang saat filter berubah (render pertama dilewati, data awal sudah dimuat)
  const isFirstFilterRun = useRef(true);
  useEffect(() => {
    if (isFirstFilterRun.current) {
      isFirstFilterRun.current = false;
      return;
    }
    if (Object.keys(drafts).length > 0) {
      showAlert('warning', 'Aksi Dicegah', 'Data penjadwalan sidang belum tersimpan, silakan simpan terlebih dahulu!');
      return;
    }
    fetchData(1);
  }, [searchDebounced, selectedProgramStudi]);

  const handleCloseRuanganModal = () => {
    setIsRuanganModalOpen(false);
    fetchDropdownData(); 
  };

  const formatLocal = (isoString) => {
    if (!isoString) return { date: '', time: '' };
    const d = new Date(isoString);
    const tzOffset = d.getTimezoneOffset() * 60000;
    const localISOTime = (new Date(d - tzOffset)).toISOString().slice(0, 16);
    return { date: localISOTime.split('T')[0], time: localISOTime.split('T')[1] };
  };

  const getISO = (dateStr, timeStr) => {
    if (!dateStr || !timeStr) return null;
    return new Date(`${dateStr}T${timeStr}:00`).toISOString();
  };

  const handleDraftChange = (id, field, value) => {
    setDrafts(prev => ({ ...prev, [id]: { ...prev[id], [field]: value } }));
  };

  const handleCancelRow = (id) => {
    setDrafts(prev => {
      const newDrafts = { ...prev };
      delete newDrafts[id];
      return newDrafts;
    });
  };

  const resolveRow = (id) => {
    const draft = drafts[id] || {};
    const original = data.find(d => d.id === id);
    const origDT = formatLocal(original.tglSidang);
    const pick = (key, fallback) => (draft[key] !== undefined ? draft[key] : fallback);
    const penguji1Id = pick('dosenPenguji1Id', original.dosenPenguji1?.id || '');
    const penguji2Id = pick('dosenPenguji2Id', original.dosenPenguji2?.id || '');
    return {
      id,
      tglSidang: getISO(pick('tanggal', origDT.date), pick('waktu', origDT.time)),
      ruanganSidangId: pick('ruanganSidangId', original.ruanganSidang?.id),
      dosenPenguji1Id: penguji1Id,
      dosenPenguji2Id: penguji2Id,
      // Penguji diubah admin -> simpan lewat set-penguji-jadwal
      pengujiChanged: penguji1Id !== (original.dosenPenguji1?.id || '') || penguji2Id !== (original.dosenPenguji2?.id || ''),
    };
  };

  const validateRow = (row) => {
    if (!row.tglSidang || !row.ruanganSidangId) return 'Tanggal, Waktu, dan Ruangan harus diisi lengkap!';
    if (!row.dosenPenguji1Id || !row.dosenPenguji2Id) return 'Dosen Penguji 1 dan Penguji 2 harus diisi.';
    if (row.dosenPenguji1Id === row.dosenPenguji2Id) return 'Dosen Penguji 1 dan Penguji 2 tidak boleh sama.';
    if (!isTglInPeriod(row.tglSidang, jadwalPeriod)) return buildPeriodRangeMessage(jadwalPeriod);
    return null;
  };

  const saveRowRequest = (row) => (row.pengujiChanged
    ? setPengujiJadwalSidangAdmin(row.id, {
        dosenPenguji1Id: row.dosenPenguji1Id,
        dosenPenguji2Id: row.dosenPenguji2Id,
        tglSidang: row.tglSidang,
        ruanganSidangId: row.ruanganSidangId,
      })
    : setJadwalSidangAdmin(row.id, { tglSidang: row.tglSidang, ruanganSidangId: row.ruanganSidangId }));

  const handleSaveRow = async (id) => {
    const row = resolveRow(id);
    const invalid = validateRow(row);
    if (invalid) {
      showAlert('error', 'Validasi Gagal', invalid);
      return;
    }

    try {
      await saveRowRequest(row);
      showAlert('success', 'Tersimpan', row.pengujiChanged ? 'Dosen penguji dan jadwal sidang berhasil disimpan.' : 'Jadwal sidang berhasil disimpan.');
      handleCancelRow(id);
      fetchData(pagination.page);
    } catch (error) {
      showAlert('error', 'Gagal', getSaveErrorMessage(error, 'Terjadi kesalahan saat menyimpan jadwal.'));
    }
  };

  const handleBatchSave = async () => {
    const rows = Object.keys(drafts).map(resolveRow);

    const invalidCount = rows.filter(r => validateRow(r)).length;
    if (invalidCount > 0) {
      const firstMessage = validateRow(rows.find(r => validateRow(r)));
      showAlert('error', 'Validasi Gagal', `${invalidCount} baris belum valid. ${firstMessage}`);
      return;
    }

    // Penguji tidak punya endpoint batch, jadi disimpan satu per satu
    const withPenguji = rows.filter(r => r.pengujiChanged);
    const jadwalOnly = rows.filter(r => !r.pengujiChanged);
    const failed = [];

    for (const row of withPenguji) {
      try {
        await saveRowRequest(row);
      } catch (error) {
        failed.push({ id: row.id, message: getSaveErrorMessage(error, 'Gagal menyimpan penguji dan jadwal.') });
      }
    }
    if (jadwalOnly.length > 0) {
      try {
        await setJadwalSidangBatchAdmin(jadwalOnly.map(({ id, tglSidang, ruanganSidangId }) => ({ id, tglSidang, ruanganSidangId })));
      } catch (error) {
        const message = getSaveErrorMessage(error, 'Terjadi kesalahan saat menyimpan data massal.');
        jadwalOnly.forEach(r => failed.push({ id: r.id, message }));
      }
    }

    const savedCount = rows.length - failed.length;
    if (failed.length === 0) {
      showAlert('success', 'Berhasil', `${savedCount} data penjadwalan berhasil disimpan.`);
      setDrafts({});
      fetchData(pagination.page);
      return;
    }
    // Draf yang gagal dipertahankan
    const failedIds = new Set(failed.map(f => f.id));
    const keptDrafts = Object.fromEntries(Object.entries(drafts).filter(([id]) => failedIds.has(id)));
    showAlert('error', 'Sebagian Gagal', `${savedCount} tersimpan, ${failed.length} gagal. ${failed[0].message}`);
    if (savedCount > 0) {
      await fetchData(pagination.page);
      setDrafts(keptDrafts);
    }
  };

  const handlePageChange = (newPage) => {
    if (Object.keys(drafts).length > 0) {
      showAlert('warning', 'Aksi Dicegah', 'Data penjadwalan sidang belum tersimpan, silakan simpan terlebih dahulu!');
      return;
    }
    fetchData(newPage);
  };

  const patchRow = (updated) => {
    setData(prev => prev.map(item => item.id === updated.id ? { ...item, ...updated } : item));
  };

  const handleToggleLockNota = async (item) => {
    const adaNota = item.notaDinasUrl || getNotaDinasEntries(item).some(e => e.notaDinasUrl);
    if (item.isLocked && adaNota) {
      const ok = window.confirm('Membuka kunci akan menghapus nota dinas yang sudah diunggah (seluruh anggota kelompok). Lanjutkan?');
      if (!ok) return;
    }
    try {
      const res = await toggleLockJadwalAdmin(item.id);
      patchRow(res.data);
      showAlert('success', 'Berhasil', res.message || 'Status kunci berhasil diubah.');
    } catch (error) {
      showAlert('error', 'Gagal', error.response?.data?.message || 'Gagal mengubah status kunci.');
    }
  };

  // Perbarui nota dinas satu anggota saja (respons upload hanya berisi anggota tsb)
  const patchNotaAnggota = (rowId, registrationId, notaDinasUrl) => {
    setData(prev => prev.map(row => {
      if (row.id !== rowId) return row;
      const mahasiswa = getMahasiswaList(row).map(m =>
        m.sidangRegistrationId === registrationId ? { ...m, notaDinasUrl } : m
      );
      return {
        ...row,
        mahasiswa,
        ...(row.id === registrationId ? { notaDinasUrl } : {}),
      };
    }));
  };

  const handleUploadNota = async (target, file) => {
    const isValidType = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isValidType) {
      showAlert('error', 'Format Tidak Valid', 'Hanya file PDF yang diizinkan.');
      return false;
    }
    if (file.size > MAX_NOTA_SIZE) {
      showAlert('error', 'File Terlalu Besar', 'Ukuran file maksimal 1 MB. Silakan kompres file terlebih dahulu.');
      return false;
    }
    if (!target?.id) {
      showAlert('error', 'Gagal', 'ID pendaftaran mahasiswa tidak ditemukan.');
      return false;
    }
    setUploadingId(target.id);
    try {
      const res = await uploadNotaDinas(target.id, file);
      const newUrl = res?.data?.notaDinasUrl ?? null;
      if (newUrl) {
        patchNotaAnggota(target.rowId ?? target.id, target.id, newUrl);
      } else {
        fetchData(pagination.page);
      }
      showAlert('success', 'Berhasil', 'Nota dinas berhasil diunggah.');
      return true;
    } catch (error) {
      showAlert('error', 'Gagal', error.response?.data?.message || 'Gagal mengunggah nota dinas.');
      return false;
    } finally {
      setUploadingId(null);
    }
  };

  const handleOpenUploadNota = (item, isReplace = false) => {
    setNotaUploadTarget({ item, isReplace });
  };

  const handleSubmitUploadNota = async (file) => {
    if (!notaUploadTarget) return;
    const ok = await handleUploadNota(notaUploadTarget.item, file);
    if (ok) setNotaUploadTarget(null);
  };

  const handleViewNota = (item) => {
    setNotaDinasPreview(item);
  };

  const handleExportJadwal = async () => {
    setIsExporting(true);
    try {
      const { blob, filename } = await exportJadwalSidangAdmin();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showAlert('success', 'Berhasil', 'Data penjadwalan sidang berhasil diexport.');
    } catch (error) {
      showAlert('error', 'Gagal Export', error.response?.data?.message || 'Terjadi kesalahan saat export data.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleTogglePublish = async () => {
    if (!activePeriod?.id) return;
    if (Object.keys(drafts).length > 0) {
      showAlert('warning', 'Aksi Dicegah', 'Data penjadwalan sidang belum tersimpan, silakan simpan terlebih dahulu!');
      return;
    }
    const periodLabel = [activePeriod.name, activePeriod.period].filter(Boolean).join(' ');
    const ok = window.confirm(
      activePeriod.isPublished
        ? `Batalkan publikasi jadwal sidang periode ${periodLabel}? Jadwal tidak lagi dipublikasikan ke mahasiswa dan kunci jadwal kembali mengikuti status per baris.`
        : `Publikasikan jadwal sidang periode ${periodLabel} ke mahasiswa? Seluruh jadwal pada periode ini akan terkunci.`
    );
    if (!ok) return;

    setIsPublishing(true);
    try {
      const res = await togglePublishJadwalPeriode(activePeriod.id);
      const updated = res?.data;
      setActivePeriod(prev => ({
        ...prev,
        isPublished: typeof updated?.isPublished === 'boolean' ? updated.isPublished : !prev.isPublished,
      }));
      showAlert('success', 'Berhasil', res?.message || 'Status publikasi jadwal berhasil diubah.');
      fetchData(pagination.page);
    } catch (error) {
      showAlert('error', 'Gagal', error.response?.data?.message || 'Gagal mengubah status publikasi jadwal.');
    } finally {
      setIsPublishing(false);
    }
  };

  const draftCount = Object.keys(drafts).length;

  return (
    <>
      <AdminPageLayout title="Penjadwalan Sidang" width="full">
            {/* BAGIAN HEADER HALAMAN */}
            <div className="apl-header-row">
              <div style={{ flex: '1 1 320px', minWidth: 0 }}>
                <h2 className="apl-title">Penjadwalan Sidang</h2>
                <p className="apl-subtitle">Tentukan dosen penguji, tanggal, dan ruangan sesi sidang mahasiswa secara massal maupun individu.</p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, flexWrap: 'wrap' }}>
                {/* TOMBOL EXPORT (zip: jadwal sidang + data user) */}
                <button
                  onClick={handleExportJadwal}
                  disabled={isExporting}
                  title="Export jadwal sidang beserta data mahasiswa & dosen periode pelaksanaan aktif (ZIP)"
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', background: isExporting ? '#94A3B8' : '#16A34A', border: 'none', borderRadius: '6px', fontSize: '12px', fontWeight: 600, color: '#FFFFFF', cursor: isExporting ? 'not-allowed' : 'pointer' }}
                >
                  <Download size={14} /> {isExporting ? 'Mengexport...' : 'Export Data'}
                </button>

                {/* TOMBOL PANGGIL MODAL KELOLA RUANGAN */}
                <button
                  onClick={() => setIsRuanganModalOpen(true)}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '6px', fontSize: '12px', fontWeight: 600, color: '#334155', cursor: 'pointer' }}
                >
                  <Settings size={14} /> Kelola Ruangan
                </button>
              </div>
            </div>

            {/* PANEL PUBLIKASI JADWAL PER PERIODE PELAKSANAAN */}
            <div
              className="apl-card"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', padding: '14px 16px', overflow: 'visible' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: '1 1 320px' }}>
                <div style={{ width: 36, height: 36, borderRadius: 8, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: activePeriod?.isPublished ? '#F0FDF4' : '#FEF2F2' }}>
                  <Calendar size={18} color={activePeriod?.isPublished ? '#16A34A' : '#C0182A'} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '10.5px', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Periode Pelaksanaan Sidang
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: 2 }}>
                    <span style={{ fontSize: '13.5px', fontWeight: 700, color: '#1E293B' }}>
                      {activePeriod ? [activePeriod.name, activePeriod.period].filter(Boolean).join(' ') : 'Tidak ada periode aktif/mendatang'}
                    </span>
                    {activePeriod && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', padding: '2px 8px', borderRadius: 9999, fontSize: '10.5px', fontWeight: 700, background: activePeriod.isPublished ? '#DCFCE7' : '#F1F5F9', border: `1px solid ${activePeriod.isPublished ? '#BBF7D0' : '#E2E8F0'}`, color: activePeriod.isPublished ? '#166534' : '#475569' }}>
                        {activePeriod.isPublished ? 'Dipublikasikan' : 'Belum Dipublikasikan'}
                      </span>
                    )}
                  </div>
                  <p style={{ fontSize: '11.5px', color: '#64748B', margin: '3px 0 0' }}>
                    {!activePeriod
                      ? 'Publikasi jadwal tersedia setelah ada periode pelaksanaan sidang.'
                      : activePeriod.isPublished
                        ? 'Jadwal sudah dapat dilihat mahasiswa dan seluruh jadwal pada periode ini terkunci.'
                        : 'Jadwal belum dapat dilihat mahasiswa. Publikasikan setelah seluruh jadwal lengkap.'}
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                <button
                  onClick={handleTogglePublish}
                  disabled={!activePeriod || isPublishing}
                  title={
                    !activePeriod
                      ? 'Tidak ada periode pelaksanaan sidang aktif/mendatang'
                      : activePeriod.isPublished
                        ? 'Batalkan publikasi jadwal sidang periode ini'
                        : 'Publikasikan jadwal sidang periode ini ke mahasiswa (seluruh jadwal akan terkunci)'
                  }
                  style={{
                    display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '6px', fontSize: '12px', fontWeight: 600,
                    cursor: !activePeriod || isPublishing ? 'not-allowed' : 'pointer',
                    ...(!activePeriod || isPublishing
                      ? { background: '#94A3B8', border: 'none', color: '#FFFFFF' }
                      : activePeriod.isPublished
                        ? { background: '#FFFFFF', border: '1px solid #C0182A', color: '#C0182A' }
                        : { background: '#C0182A', border: 'none', color: '#FFFFFF' }),
                  }}
                >
                  {activePeriod?.isPublished ? <EyeOff size={14} /> : <Send size={14} />}
                  {isPublishing ? 'Memproses...' : activePeriod?.isPublished ? 'Batalkan Publikasi' : 'Publish Jadwal'}
                </button>
              </div>
            </div>

            <section className="apl-card">
              <div className="ps-card-body">
                
                {/* TOOLBAR */}
                <div className="ps-filter-bar">
                  <div className="ps-filter-left">
                    <div className="ps-search-wrapper">
                      <Search className="ps-search-icon" size={16} />
                      <input 
                        type="text" 
                        placeholder="Cari nama atau NIM..." 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="ps-search-input"
                      />
                    </div>
                    <div className="ps-filter-dropdown-wrapper">
                      <Filter size={14} className="ps-filter-icon" />
                      <select value={selectedProgramStudi} onChange={(e) => setSelectedProgramStudi(e.target.value)} className="ps-dropdown">
                        <option value="">Semua Prodi</option>
                        {prodiList.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                    </div>
                  </div>

                  {draftCount > 0 && (
                    <div className="ps-header-actions">
                      <div className="ps-badge-warning">
                        <AlertTriangle size={14} /> {draftCount} belum disimpan
                      </div>
                      <button onClick={handleBatchSave} className="ps-btn-primary">
                        <Save size={14} /> SIMPAN DATA
                      </button>
                    </div>
                  )}
                </div>

                {activePeriod?.isPublished && (
                  <div className="ps-published-note" role="status">
                    <Lock size={14} />
                    <span>
                      Jadwal periode ini sudah dipublikasikan, sehingga semua baris terkunci. Untuk mengubah penguji, tanggal, atau ruangan,
                      klik <strong>Batalkan Publikasi</strong> terlebih dahulu.
                    </span>
                  </div>
                )}

                <div className="ps-table-divider" />
                
                {/* TABEL */}
                <div className="ps-table-wrap ps-jadwal-admin">
                  <table className="ps-table apl-table apl-table--compact">
                    <thead>
                      <tr>
                        <th className="col-no text-center">No</th>
                        <th className="col-mhs">Mahasiswa</th>
                        <th className="col-pembimbing">Pembimbing</th>
                        <th className="col-penguji">Penguji 1</th>
                        <th className="col-penguji">Penguji 2</th>
                        <th className="col-tanggal">Tanggal</th>
                        <th className="col-waktu">Waktu</th>
                        <th className="col-ruang">Ruangan</th>
                        <th className="col-nota">Nota Dinas</th>
                        <th className="col-aksi text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {loading ? (
                        <tr><td colSpan="10" className="text-center ps-py-6">Memuat data...</td></tr>
                      ) : data.length === 0 ? (
                        <tr><td colSpan="10" className="text-center ps-py-6">Tidak ada data ditemukan.</td></tr>
                      ) : (
                        data.map((item, idx) => {
                          const isLocked = item.isLocked;
                          const rowDraft = drafts[item.id];
                          const isEdited = rowDraft !== undefined;

                          const origDT = formatLocal(item.tglSidang);
                          const valTanggal = rowDraft?.tanggal !== undefined ? rowDraft.tanggal : origDT.date;
                          const valWaktu = rowDraft?.waktu !== undefined ? rowDraft.waktu : origDT.time;
                          const valRuang = rowDraft?.ruanganSidangId !== undefined ? rowDraft.ruanganSidangId : (item.ruanganSidang?.id || '');
                          const valPenguji1 = rowDraft?.dosenPenguji1Id !== undefined ? rowDraft.dosenPenguji1Id : (item.dosenPenguji1?.id || '');
                          const valPenguji2 = rowDraft?.dosenPenguji2Id !== undefined ? rowDraft.dosenPenguji2Id : (item.dosenPenguji2?.id || '');
                          const pembimbingIds = [item.dosenPembimbing1?.id, item.dosenPembimbing2?.id].filter(Boolean);

                          const isInputDisabled = isLocked;

                          return (
                            <tr key={item.id} className={isEdited ? 'is-editing' : ''}>
                              <td className="ps-text-center">{((pagination.page - 1) * pagination.limit) + idx + 1}</td>
                              
                              <td>
                                {(() => {
                                  const members = getMahasiswaList(item);
                                  return (
                                    <>
                                      {members.length > 1 && (
                                        <span style={{ display: 'inline-block', fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 9999, background: '#EFF6FF', border: '1px solid #BFDBFE', color: '#1D4ED8', marginBottom: 4 }}>
                                          Capstone · {members.length} mahasiswa
                                        </span>
                                      )}
                                      {members.map((mhs, i) => (
                                        <div key={mhs.nim || i} style={i > 0 ? { marginTop: 6 } : undefined}>
                                          <p className="ps-mhs-name">{mhs.name}</p>
                                          <p className="ps-mhs-nim">{mhs.nim}</p>
                                        </div>
                                      ))}
                                    </>
                                  );
                                })()}
                              </td>
                              
                              <td>
                                <div className="ps-dosen-list">
                                  <span className="ps-dosen-item">1. {item.dosenPembimbing1?.name || '-'}</span>
                                  <span className="ps-dosen-item">2. {item.dosenPembimbing2?.name || '-'}</span>
                                </div>
                              </td>

                              {[1, 2].map((n) => {
                                const key = `dosenPenguji${n}Id`;
                                const current = item[`dosenPenguji${n}`];
                                const value = rowDraft?.[key] !== undefined ? rowDraft[key] : (current?.id || '');
                                const otherValue = n === 1 ? valPenguji2 : valPenguji1;
                                if (isLocked) {
                                  return (
                                    <td key={key}>
                                      <div className={`ps-badge-dosen ${!current ? 'empty' : ''}`}>{current?.name || 'Belum diplot'}</div>
                                    </td>
                                  );
                                }
                                return (
                                  <td key={key}>
                                    <select
                                      value={value}
                                      onChange={(e) => handleDraftChange(item.id, key, e.target.value)}
                                      className="ps-inline-input"
                                      title="Dosen pembimbing tidak dapat dipilih sebagai penguji"
                                    >
                                      <option value="" disabled>Pilih Penguji {n}</option>
                                      {/* Penguji lama tetap tampil walau tidak ada di daftar */}
                                      {current?.id && !dosenList.some(d => d.id === current.id) && (
                                        <option value={current.id}>{current.name}</option>
                                      )}
                                      {dosenList
                                        .filter(d => !pembimbingIds.includes(d.id) && d.id !== otherValue)
                                        .map(d => (
                                          <option key={d.id} value={d.id}>{d.kodeDosen ? `${d.kodeDosen} - ${d.name}` : d.name}</option>
                                        ))}
                                    </select>
                                  </td>
                                );
                              })}
                              
                              <td>
                                <input 
                                  type="date"
                                  value={valTanggal}
                                  min={minTanggal}
                                  max={maxTanggal}
                                  title={buildPeriodRangeMessage(jadwalPeriod) || undefined}
                                  onChange={(e) => handleDraftChange(item.id, 'tanggal', e.target.value)}
                                  disabled={isInputDisabled}
                                  className="ps-inline-input"
                                />
                              </td>

                              <td>
                                <input 
                                  type="time" 
                                  value={valWaktu}
                                  onChange={(e) => handleDraftChange(item.id, 'waktu', e.target.value)}
                                  disabled={isInputDisabled}
                                  className="ps-inline-input"
                                />
                              </td>

                              <td>
                                <select 
                                  value={valRuang}
                                  onChange={(e) => handleDraftChange(item.id, 'ruanganSidangId', e.target.value)}
                                  disabled={isInputDisabled}
                                  className="ps-inline-input"
                                >
                                  <option value="" disabled>Pilih Ruang</option>
                                  {ruanganList.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                                </select>
                              </td>

                              <td className="col-nota">
                                <NotaDinasCell
                                  item={item}
                                  uploadingId={uploadingId}
                                  onOpenUpload={handleOpenUploadNota}
                                  onView={handleViewNota}
                                />
                              </td>

                              <td className="text-center">
                                <AksiCell
                                  item={item}
                                  isEdited={isEdited}
                                  isLocked={isLocked}
                                  isUploading={uploadingId === item.id}
                                  onSave={handleSaveRow}
                                  onCancel={handleCancelRow}
                                  onToggleLock={handleToggleLockNota}
                                  onOpenUpload={handleOpenUploadNota}
                                />
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {pagination.totalPages > 1 && (
                  <div className="ps-table-footer">
                    <span className="ps-page-info">Halaman <strong>{pagination.page}</strong> dari <strong>{pagination.totalPages}</strong></span>
                    <div className="ps-pagination">
                      <button disabled={pagination.page === 1} onClick={() => handlePageChange(pagination.page - 1)} className="btn-page"><ChevronLeft size={14} /></button>
                      <button disabled={pagination.page === pagination.totalPages} onClick={() => handlePageChange(pagination.page + 1)} className="btn-page"><ChevronRight size={14} /></button>
                    </div>
                  </div>
                )}

              </div>
            </section>
      </AdminPageLayout>

      <KelolaRuanganModal 
        isOpen={isRuanganModalOpen} 
        onClose={handleCloseRuanganModal} 
      />

      {notaUploadTarget && (
        <UploadNotaDinasModal
          item={notaUploadTarget.item}
          isReplace={notaUploadTarget.isReplace}
          isUploading={uploadingId === notaUploadTarget.item.id}
          onClose={() => setNotaUploadTarget(null)}
          onSubmit={handleSubmitUploadNota}
        />
      )}

      {notaDinasPreview && (
        <NotaDinasModal
          item={notaDinasPreview}
          onClose={() => setNotaDinasPreview(null)}
        />
      )}

      <AnimatePresence>
        {alert.show && (
          <motion.div className="alert-overlay" initial={{ x: 300, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 300, opacity: 0 }}>
            <CustomAlert type={alert.type} title={alert.title} message={alert.message} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}