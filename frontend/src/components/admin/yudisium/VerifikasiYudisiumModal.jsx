import React, { useState, useEffect, useCallback } from 'react';
import { X, ChevronRight, ChevronLeft, CheckCircle2, XCircle, User, Hash, BookOpen, GraduationCap, FileText, Calendar, MessageSquare, Clock, Check, Loader, AlertTriangle, Download, Award, Briefcase, Phone, UserCheck, TrendingUp, Pencil, Lock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  downloadYudisiumRegistrationUpload,
  getYudisiumRegistrationById,
  approveYudisiumRegistration,
  finalizeYudisiumRegistration,
  rejectYudisiumRegistration,
  adminEditYudisiumRegistration,
  getLecturerById,
  getAllLecturers,
  getYudisiumPeriods,
} from '../../../service/api';
import {
  hitungPredikatYudisium,
  normalizePengajuanCumlaude,
  isPelaksanaanYudisiumSelesai,
  PENGAJUAN_CUMLAUDE_FINAL,
} from '../../../utils/predikatYudisium';

// Status kelulusan untuk finalisasi (wajib di BE)
const STATUS_KELULUSAN_OPTIONS = ['LULUS', 'TIDAK LULUS'];

// BE wajib isi skemaCumlaudeFinal; Non Cumlaude dikirim "Non Cumlaude"
const SKEMA_FINAL_NON = PENGAJUAN_CUMLAUDE_FINAL.NON;

// Status yang boleh difinalisasi (termasuk finalisasi ulang)
const FINALIZABLE_BE_STATUSES = ['menunggu sidang yudisium', 'hasil sidang ditetapkan'];
const STATUS_HASIL_SIDANG = 'Hasil Sidang Ditetapkan';

// Skema final yang tidak ditampilkan (Non Cumlaude / "-" data lama)
const isEmptySkemaFinal = (v) => !v || v === '-' || normalizePengajuanCumlaude(v) === PENGAJUAN_CUMLAUDE_FINAL.NON;

// Pindah periode hanya untuk status ini (approve ulang + yudisiumPeriodId)
const MOVABLE_BE_STATUS = 'menunggu sidang yudisium';

// Daftar periode pelaksanaan unik dari pasangan { pendaftaran, pelaksanaan }
const extractPelaksanaanPeriods = (list) => {
  const out = [];
  (Array.isArray(list) ? list : []).forEach((item) => {
    const p = item?.pelaksanaan
      || (item?.id && String(item.category || '').toLowerCase().includes('pelaksanaan') ? item : null);
    if (p?.id && !out.some(x => x.id === p.id)) out.push(p);
  });
  return out;
};

const formatDosen = (d) => {
  if (!d) return null;
  const name = d.name || d.nama || '';
  return d.kodeDosen ? `${d.kodeDosen} - ${name}` : name || null;
};

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-');
const fmtIpk = (v) => (v !== null && v !== undefined && v !== '' && !Number.isNaN(Number(v)) ? Number(v).toFixed(2) : '-');

const BERKAS_STATUS = { SESUAI: 'sesuai', BERMASALAH: 'bermasalah', UNCHECKED: 'unchecked' };

const getBerkasName = (upload) => {
  const slugStr = upload.category || upload.slug;
  if (!slugStr || slugStr === 'undefined' || slugStr === 'null') {
    return upload.name || upload.filename || 'Berkas';
  }

  let clean = String(slugStr)
    .replace(/^yudisium-berkas-wajib-contoh-scan-/i, '')
    .replace(/^yudisium-berkas-wajib-contoh-/i, '')
    .replace(/^yudisium-berkas-wajib-/i, '')
    .replace(/^yudisium-evidence-cumlaude-[^-]+-/i, '')
    .replace(/^yudisium-/i, '')
    .replace(/[-_]/g, ' ');

  let finalName = clean.replace(/\b\w/g, l => l.toUpperCase()).trim();
  return finalName.replace(/^[0-9]+[.-]\s*/, '').trim();
};

const CLR = {
  red: '#C0182A', green: '#16A34A', orange: '#D97706', border: '#E2E8F0', muted: '#94A3B8', text: '#1E293B', sub: '#64748B',
};

const STEPS = [
  { n: 1, label: 'Data Akademik' },
  { n: 2, label: 'Periksa Berkas' },
  { n: 3, label: 'Finalisasi' },
];

const StepIndicator = ({ current, step3Locked }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0, margin: '0 0 28px 0' }}>
    {STEPS.map((s, i) => {
      const locked = s.n === 3 && step3Locked;
      const done = s.n < current;
      const active = s.n === current;
      return (
        <React.Fragment key={s.n}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }} title={locked ? 'Terkunci sampai periode pelaksanaan yudisium berakhir' : undefined}>
            <div style={{ width: 32, height: 32, borderRadius: '50%', background: done ? CLR.green : active ? CLR.red : '#E5E7EB', color: done || active ? '#fff' : '#9CA3AF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 13, transition: 'all 0.3s ease' }}>
              {done ? <Check size={16} /> : locked ? <Lock size={14} /> : s.n}
            </div>
            <span style={{ fontSize: 11, fontWeight: active ? 700 : 500, color: done ? CLR.green : active ? CLR.red : '#9CA3AF', whiteSpace: 'nowrap' }}>
              {s.label}{locked ? ' (Terkunci)' : ''}
            </span>
          </div>
          {i < STEPS.length - 1 && <div style={{ height: 2, width: 80, background: done ? CLR.green : CLR.border, margin: '0 8px', marginBottom: 22, transition: 'background 0.3s ease' }} />}
        </React.Fragment>
      );
    })}
  </div>
);

const InfoCard = ({ label, value, icon: Icon, highlight, valueColor }) => (
  <div style={{ background: '#F8FAFC', border: `1px solid ${CLR.border}`, borderRadius: 10, padding: '14px 16px', display: 'flex', alignItems: 'flex-start', gap: 12, minWidth: 0 }}>
    <div style={{ width: 36, height: 36, borderRadius: 8, background: '#FEF2F2', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <Icon size={18} color={CLR.red} />
    </div>
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: CLR.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 13, fontWeight: 600, color: valueColor || (highlight ? CLR.red : CLR.text), lineHeight: 1.4, wordBreak: 'break-word' }}>{value || '-'}</div>
    </div>
  </div>
);

// Kartu input mode edit (style sama dengan modal sidang)
const EditCard = ({ label, children, full }) => (
  <div style={{ gridColumn: full ? '1 / -1' : undefined, background: '#F8FAFC', border: `1px solid ${CLR.red}`, borderRadius: 10, padding: '14px 16px' }}>
    <div style={{ fontSize: 10, fontWeight: 700, color: CLR.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6 }}>{label}</div>
    {children}
  </div>
);

const editInputStyle = { width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid #CBD5E1', fontSize: 13, color: CLR.text, boxSizing: 'border-box', fontFamily: 'inherit', background: '#fff' };

// Alasan admin tidak boleh edit (aturan BE editYudisiumRegistrationByAdmin); null = boleh edit
const getYudisiumAdminEditBlockReason = (r) => {
  if (!r?.id || r.deletedAt) return 'Pendaftaran tidak ditemukan atau sudah dihapus';
  if (r.isEdit != null) return 'Mahasiswa sedang dalam masa izin edit (Perlu Revisi)';
  if (r.isDraft) return 'Pendaftaran masih berstatus draft';
  if (r.status === 'Hasil Sidang Ditetapkan') return 'Pendaftaran sudah difinalisasi';
  return null;
};

const LockedEditBadge = ({ reason }) => (
  <span
    title={`Data tidak dapat diedit: ${reason}`}
    style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 10px', borderRadius: 6, fontSize: 11, fontWeight: 600, border: '1px solid #E2E8F0', background: '#F8FAFC', color: '#64748B' }}
  >
    <Lock size={12} /> Tidak dapat diedit · {reason}
  </span>
);

const Step1 = ({ registration, prodiName, dosenWaliLabel, onEditSaved }) => {
  const s = registration?.mahasiswa || registration?.student || {};
  const r = registration || {};
  const isCumlaude = Boolean(r.pengajuanCumlaude) && r.pengajuanCumlaude !== "Non Cumlaude";

  // --- State edit (PUT /:id/admin-edit) ---
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState({});
  const [lecturers, setLecturers] = useState([]);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState(null);
  const [editSuccess, setEditSuccess] = useState(false);
  const editBlockReason = getYudisiumAdminEditBlockReason(r);

  const initialForm = useCallback(() => ({
    program: r.program || '',
    ipk: r.ipk ?? '',
    tak: r.tak ?? '',
    dosenWaliId: r.dosenWaliId || s.dosenWaliId || '',
    judulTugasAkhirIndonesia: r.judulTugasAkhirIndonesia || '',
    judulTugasAkhirInggris: r.judulTugasAkhirInggris || '',
  }), [r.program, r.ipk, r.tak, r.dosenWaliId, s.dosenWaliId, r.judulTugasAkhirIndonesia, r.judulTugasAkhirInggris]);

  useEffect(() => {
    setForm(initialForm());
    setIsEditing(false);
    setEditError(null);
  }, [registration?.id]);

  useEffect(() => {
    if (!isEditing || lecturers.length > 0) return;
    getAllLecturers({ sortBy: 'name' })
      .then(list => setLecturers(Array.isArray(list) ? list : (list?.data ?? [])))
      .catch(() => setLecturers([]));
  }, [isEditing]);

  const setField = (field, value) => setForm(prev => ({ ...prev, [field]: value }));

  const handleStartEdit = () => {
    setForm(initialForm());
    setEditError(null);
    setIsEditing(true);
  };

  const handleSaveEdit = async () => {
    setEditError(null);
    const original = initialForm();

    if (form.ipk !== '' && (Number.isNaN(Number(form.ipk)) || Number(form.ipk) < 0 || Number(form.ipk) > 4)) {
      setEditError('IPK harus berupa angka antara 0.00 sampai 4.00.');
      return;
    }
    if (form.tak !== '' && (Number.isNaN(Number(form.tak)) || Number(form.tak) < 0 || !Number.isInteger(Number(form.tak)))) {
      setEditError('TAK harus berupa bilangan bulat ≥ 0.');
      return;
    }

    // Kirim field yang berubah saja (schema BE strict)
    const payload = {};
    if (form.program !== original.program) payload.program = form.program || null;
    if (String(form.ipk) !== String(original.ipk)) payload.ipk = form.ipk === '' ? null : Number(form.ipk);
    if (String(form.tak) !== String(original.tak)) payload.tak = form.tak === '' ? null : Number(form.tak);
    if (form.dosenWaliId !== original.dosenWaliId) payload.dosenWaliId = form.dosenWaliId || null;
    if (form.judulTugasAkhirIndonesia !== original.judulTugasAkhirIndonesia) payload.judulTugasAkhirIndonesia = form.judulTugasAkhirIndonesia || null;
    if (form.judulTugasAkhirInggris !== original.judulTugasAkhirInggris) payload.judulTugasAkhirInggris = form.judulTugasAkhirInggris || null;

    if (Object.keys(payload).length === 0) {
      setIsEditing(false);
      return;
    }

    setIsSavingEdit(true);
    try {
      const updated = await adminEditYudisiumRegistration(r.id, payload);
      setIsEditing(false);
      setEditSuccess(true);
      setTimeout(() => setEditSuccess(false), 3000);
      onEditSaved?.(updated);
    } catch (err) {
      setEditError(err.response?.data?.message || 'Gagal menyimpan perubahan. Silakan coba lagi.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 10, marginBottom: 20, justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <User size={16} color={CLR.red} />
          <span style={{ fontSize: 12, fontWeight: 700, color: '#B91C1C', textTransform: 'uppercase', letterSpacing: 0.5 }}>Tahap 1: Data Akademik Yudisium</span>
        </div>
        {!isEditing && editBlockReason && <LockedEditBadge reason={editBlockReason} />}
        {!isEditing && !editBlockReason && (
          <button
            onClick={handleStartEdit}
            style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 12px', borderRadius: 6, fontSize: 11, fontWeight: 700, border: '1.5px solid #FECACA', background: '#fff', color: '#B91C1C', cursor: 'pointer' }}
          >
            <Pencil size={12} /> Edit Data
          </button>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))', gap: 12 }}>
        <InfoCard label="Nama Lengkap" icon={User} value={s.name} />
        <InfoCard label="NIM" icon={Hash} value={s.nim} />
        <InfoCard label="Program Studi" icon={BookOpen} value={prodiName} />
        <InfoCard label="No. HP" icon={Phone} value={s.phone} />

        {isEditing ? (
          <EditCard label="Program">
            <select value={form.program} onChange={e => setField('program', e.target.value)} style={editInputStyle}>
              <option value="">— Pilih Program —</option>
              <option value="Reguler">Reguler</option>
              <option value="Alih Jenjang">Alih Jenjang</option>
            </select>
          </EditCard>
        ) : (
          <InfoCard label="Program" icon={GraduationCap} value={r.program} />
        )}

        {isEditing ? (
          <EditCard label="Dosen Wali">
            <select value={form.dosenWaliId} onChange={e => setField('dosenWaliId', e.target.value)} style={editInputStyle}>
              <option value="">{lecturers.length === 0 ? 'Memuat daftar dosen...' : '— Pilih Dosen Wali —'}</option>
              {lecturers.map(d => (
                <option key={d.id} value={d.id}>{formatDosen(d)}</option>
              ))}
            </select>
          </EditCard>
        ) : (
          <InfoCard label="Dosen Wali" icon={UserCheck} value={dosenWaliLabel} />
        )}

        {isEditing ? (
          <EditCard label="IPK">
            <input type="number" min="0" max="4" step="0.01" value={form.ipk} onChange={e => setField('ipk', e.target.value)} style={editInputStyle} placeholder="Contoh: 3.75" />
          </EditCard>
        ) : (
          <InfoCard label="IPK" icon={TrendingUp} value={fmtIpk(r.ipk)} />
        )}

        {isEditing ? (
          <EditCard label="Nilai TAK">
            <input type="number" min="0" step="1" value={form.tak} onChange={e => setField('tak', e.target.value)} style={editInputStyle} placeholder="Contoh: 60" />
          </EditCard>
        ) : (
          <InfoCard label="Nilai TAK" icon={CheckCircle2} value={r.tak} />
        )}

        <InfoCard label="Skema Sidang" icon={FileText} value={r.skemaSidang} />
        <InfoCard label="Tanggal Sidang" icon={Calendar} value={fmtDate(r.tglSidang)} />

        {isCumlaude && (
          <div style={{ gridColumn: '1 / -1', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 10, padding: '14px 16px', display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: 8, background: '#fff', border: '1px solid #FECACA', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Award size={18} color={CLR.red} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 10, fontWeight: 800, color: '#B91C1C', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 4 }}>Pengajuan Cumlaude</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#7F1D1D', marginBottom: 4 }}>{r.pengajuanCumlaude}</div>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#991B1B', marginBottom: 4 }}>Skema: {r.skemaCumlaude || '-'}</div>
              <div style={{ fontSize: 12, color: '#991B1B', background: '#fff', padding: '8px', borderRadius: '6px', border: '1px solid #FECACA', marginTop: '8px', whiteSpace: 'pre-wrap' }}>
                <strong>Detail Prestasi:</strong><br />{r.evidenCumlaude || '-'}
              </div>
            </div>
          </div>
        )}

        {r.berminatWirausaha && (
          <div style={{ gridColumn: '1 / -1' }}>
            <InfoCard label="Minat Wirausaha" icon={Briefcase} value="Mahasiswa memiliki minat untuk berwirausaha" valueColor="#16A34A" />
          </div>
        )}

        {isEditing ? (
          <EditCard label="Judul Tugas Akhir (Indonesia)" full>
            <textarea rows={3} value={form.judulTugasAkhirIndonesia} onChange={e => setField('judulTugasAkhirIndonesia', e.target.value)} style={{ ...editInputStyle, resize: 'vertical' }} />
          </EditCard>
        ) : (
          <div style={{ gridColumn: '1 / -1' }}>
            <InfoCard label="Judul Tugas Akhir (Indonesia)" icon={FileText} value={r.judulTugasAkhirIndonesia} />
          </div>
        )}

        {isEditing ? (
          <EditCard label="Judul Tugas Akhir (Inggris)" full>
            <textarea rows={3} value={form.judulTugasAkhirInggris} onChange={e => setField('judulTugasAkhirInggris', e.target.value)} style={{ ...editInputStyle, resize: 'vertical' }} />
          </EditCard>
        ) : (
          <div style={{ gridColumn: '1 / -1' }}>
            <InfoCard label="Judul Tugas Akhir (Inggris)" icon={FileText} value={r.judulTugasAkhirInggris} />
          </div>
        )}
      </div>

      {isEditing && (
        <div style={{ marginTop: 16 }}>
          {editError && (
            <div style={{ marginBottom: 10, padding: '10px 14px', background: '#FEE2E2', border: '1px solid #FECACA', borderRadius: 8, fontSize: 13, color: '#DC2626' }}>
              {editError}
            </div>
          )}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button
              onClick={() => { setIsEditing(false); setEditError(null); }}
              disabled={isSavingEdit}
              style={{ padding: '8px 20px', borderRadius: 8, fontSize: 13, fontWeight: 600, border: '1px solid #CBD5E1', background: '#fff', color: '#374151', cursor: 'pointer' }}
            >
              Batal
            </button>
            <button
              onClick={handleSaveEdit}
              disabled={isSavingEdit}
              style={{ padding: '8px 20px', borderRadius: 8, fontSize: 13, fontWeight: 700, border: 'none', background: CLR.red, color: '#fff', cursor: isSavingEdit ? 'not-allowed' : 'pointer', opacity: isSavingEdit ? 0.7 : 1 }}
            >
              {isSavingEdit ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </div>
      )}

      {editSuccess && !isEditing && (
        <div style={{ marginTop: 12, padding: '10px 14px', background: '#DCFCE7', border: '1px solid #BBF7D0', borderRadius: 8, fontSize: 13, color: '#166534', display: 'flex', alignItems: 'center', gap: 8 }}>
          <CheckCircle2 size={15} /> Data berhasil diperbarui.
        </div>
      )}
    </div>
  );
};

const VerifButton = ({ active, onClick, color, label }) => (
  <button onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '4px 10px', borderRadius: 6, fontSize: 11, fontWeight: 700, border: `1.5px solid ${active ? color : '#D1D5DB'}`, background: active ? (color === CLR.green ? '#DCFCE7' : '#FEE2E2') : '#fff', color: active ? color : '#6B7280', cursor: 'pointer', transition: 'all 0.15s' }}>
    <div style={{ width: 13, height: 13, borderRadius: 3, flexShrink: 0, background: active ? color : 'transparent', border: `2px solid ${active ? color : '#D1D5DB'}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {active && <Check size={8} color="#fff" strokeWidth={3} />}
    </div>
    {label}
  </button>
);

const NavBtn = ({ onClick, disabled, children, title }) => (
  <button onClick={onClick} disabled={disabled} title={title} style={{ width: 24, height: 24, borderRadius: 5, border: `1px solid ${CLR.border}`, background: '#fff', cursor: disabled ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: disabled ? '#D1D5DB' : '#374151', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
    {children}
  </button>
);

const Step2 = ({ uploads, berkasStatuses, onToggle, previewFile, onPreview, onDownload, loadingFileId, loadingUploads, fileError, isReadOnly }) => {
  const currentIdx = uploads.findIndex(u => u.id === previewFile?.id);
  const currentStatus = berkasStatuses[previewFile?.id];

  return (
    <div style={{ display: 'flex', gap: 0, flex: 1, minHeight: 0, height: '100%' }}>
      <div style={{ width: 260, flexShrink: 0, borderRight: `1px solid ${CLR.border}`, overflowY: 'auto', padding: '10px 0', height: '100%' }}>
        <div style={{ padding: '0 10px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 10, fontWeight: 700, color: CLR.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>Lampiran Berkas ({uploads.length})</span>
          <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 9999, background: '#DCFCE7', color: CLR.green }}>{Object.values(berkasStatuses).filter(v => v === BERKAS_STATUS.SESUAI).length} Sesuai</span>
        </div>
        {loadingUploads ? (
          <div style={{ padding: '20px 10px', fontSize: 12, color: '#9CA3AF', textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Loader size={14} style={{ animation: 'spin 1s linear infinite' }} /> Memuat...
          </div>
        ) : uploads.length === 0 ? (
          <div style={{ padding: '20px 10px', fontSize: 12, color: '#9CA3AF', textAlign: 'center' }}>Tidak ada berkas diunggah</div>
        ) : null}
        {uploads.map((upload, idx) => {
          const status = berkasStatuses[upload.id] || BERKAS_STATUS.UNCHECKED;
          const isActive = previewFile?.id === upload.id;
          const berkasName = getBerkasName(upload);
          return (
            <div key={upload.id} onClick={() => onPreview(upload)} style={{ padding: '10px', cursor: 'pointer', background: isActive ? '#FEF2F2' : 'transparent', borderLeft: isActive ? `3px solid ${CLR.red}` : '3px solid transparent', transition: 'all 0.15s', borderBottom: '1px solid #F1F5F9' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 7 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#374151', lineHeight: 1.4, marginBottom: 4 }}>{idx + 1}. {berkasName}</div>
                  {status !== BERKAS_STATUS.UNCHECKED && (
                    <div style={{ fontSize: 9, fontWeight: 800, padding: '2px 6px', borderRadius: '4px', display: 'inline-block', background: status === BERKAS_STATUS.SESUAI ? '#DCFCE7' : '#FEE2E2', color: status === BERKAS_STATUS.SESUAI ? CLR.green : '#DC2626' }}>
                      {status === BERKAS_STATUS.SESUAI ? 'SESUAI' : 'BERMASALAH'}
                    </div>
                  )}
                </div>
                <div style={{ flexShrink: 0 }}>
                  {status === BERKAS_STATUS.SESUAI ? <CheckCircle2 size={16} color={CLR.green} /> : status === BERKAS_STATUS.BERMASALAH ? <XCircle size={16} color="#DC2626" /> : <div style={{ width: 14, height: 14, borderRadius: '50%', border: '2px solid #D1D5DB', marginTop: '2px' }} />}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, height: '100%' }}>
        {previewFile ? (
          <>
            <div style={{ padding: '8px 14px', borderBottom: `1px solid ${CLR.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#FAFAFA', flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                <FileText size={14} color={CLR.red} style={{ flexShrink: 0 }} />
                <span style={{ fontSize: 12, fontWeight: 700, color: '#374151', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{getBerkasName(previewFile)}</span>
              </div>
              <button onClick={() => onDownload(previewFile)} disabled={loadingFileId === previewFile.id} style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, padding: '4px 10px', borderRadius: 6, fontSize: 11, fontWeight: 700, background: '#fff', border: `1px solid ${CLR.border}`, cursor: 'pointer', color: '#374151' }}>
                {loadingFileId === previewFile.id ? <Loader size={12} style={{ animation: 'spin 1s linear infinite' }} /> : <Download size={12} />} Unduh
              </button>
            </div>
            <div style={{ flex: 1, minHeight: 0, background: '#F8FAFC', overflow: 'auto', position: 'relative' }}>
              {fileError ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#DC2626' }}>File Tidak Ditemukan.</span>
                </div>
              ) : previewFile.blobUrl ? (
                previewFile.type === 'pdf' ? <iframe src={previewFile.blobUrl} style={{ width: '100%', height: '100%', border: 'none', display: 'block' }} title="Preview" /> : <img src={previewFile.blobUrl} alt="Preview" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', margin: 'auto', display: 'block', padding: 12 }} />
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 8, color: '#9CA3AF' }}><Loader size={18} style={{ animation: 'spin 1s linear infinite' }} /><span style={{ fontSize: 12 }}>Memuat berkas...</span></div>
              )}
            </div>
            <div style={{ flexShrink: 0, padding: '8px 14px', borderTop: `1px solid ${CLR.border}`, background: '#fff', display: 'flex', alignItems: 'center', gap: 8, boxShadow: '0 -2px 6px rgba(0,0,0,0.04)' }}>
              <NavBtn onClick={() => currentIdx > 0 && onPreview(uploads[currentIdx - 1])} disabled={currentIdx <= 0} title="Berkas sebelumnya">←</NavBtn>
              <NavBtn onClick={() => currentIdx < uploads.length - 1 && onPreview(uploads[currentIdx + 1])} disabled={currentIdx >= uploads.length - 1} title="Berkas selanjutnya">→</NavBtn>
              <div style={{ width: 1, height: 20, background: CLR.border, margin: '0 4px' }} />

              {!isReadOnly && (
                <>
                  <span style={{ fontSize: 12, fontWeight: 700, color: '#374151' }}>Verifikasi:</span>
                  <VerifButton active={currentStatus === BERKAS_STATUS.SESUAI} onClick={() => onToggle(previewFile.id, BERKAS_STATUS.SESUAI)} color={CLR.green} label="Sesuai / Valid" />
                  <VerifButton active={currentStatus === BERKAS_STATUS.BERMASALAH} onClick={() => onToggle(previewFile.id, BERKAS_STATUS.BERMASALAH)} color="#DC2626" label="Bermasalah" />
                </>
              )}
              <span style={{ marginLeft: 'auto', fontSize: 11, fontWeight: 600, color: '#9CA3AF', whiteSpace: 'nowrap' }}>{currentIdx + 1} / {uploads.length}</span>
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 10, color: '#9CA3AF' }}><FileText size={40} strokeWidth={1.5} /><span style={{ fontSize: 14 }}>Pilih berkas dari daftar kiri untuk memeriksa</span></div>
        )}
      </div>
    </div>
  );
};

// Tahap 2 — revisi (ada berkas bermasalah)
const RevisiPanel = ({ berkasStatuses, uploads, dueDate, setDueDate, message, setMessage }) => {
  const bermasalah = uploads.filter(u => berkasStatuses[u.id] === BERKAS_STATUS.BERMASALAH);
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', background: '#FFF7ED', border: '1px solid #FED7AA', borderRadius: 10, marginBottom: 20 }}>
        <AlertTriangle size={16} color={CLR.orange} />
        <span style={{ fontSize: 12, fontWeight: 700, color: '#92400E' }}>Ditemukan {bermasalah.length} berkas bermasalah — mahasiswa perlu melakukan perbaikan</span>
      </div>
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: CLR.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10 }}>Berkas Perlu Diperbaiki</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {bermasalah.map((u, i) => (
            <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: '#FEE2E2', border: '1px solid #FECACA', borderRadius: 8 }}>
              <XCircle size={16} color="#DC2626" />
              <span style={{ fontSize: 13, fontWeight: 600, color: '#991B1B' }}>{i + 1}. {getBerkasName(u)}</span>
            </div>
          ))}
        </div>
      </div>
      <div style={{ marginBottom: 16 }}>
        <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>
          <Clock size={13} style={{ marginRight: 6, verticalAlign: 'middle' }} />
          Batas Waktu Perbaikan *
        </label>
        <input
          type="date" value={dueDate} onChange={e => setDueDate(e.target.value)}
          style={{ width: '100%', padding: '10px 14px', border: '1.5px solid #CBD5E1', borderRadius: 8, fontSize: 14, color: CLR.text, outline: 'none', boxSizing: 'border-box' }}
          onFocus={e => e.target.style.borderColor = CLR.red}
          onBlur={e => e.target.style.borderColor = '#CBD5E1'}
        />
      </div>
      <div>
        <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>
          <MessageSquare size={13} style={{ marginRight: 6, verticalAlign: 'middle' }} />
          Catatan / Instruksi Perbaikan untuk Mahasiswa *
        </label>
        <textarea
          value={message} onChange={e => setMessage(e.target.value)} rows={5}
          placeholder="Contoh: Bukti similarity tidak valid, harap upload ulang..."
          style={{ width: '100%', padding: '12px 14px', border: '1.5px solid #CBD5E1', borderRadius: 8, fontSize: 13, color: CLR.text, resize: 'vertical', outline: 'none', lineHeight: 1.6, boxSizing: 'border-box', fontFamily: 'inherit' }}
          onFocus={e => e.target.style.borderColor = CLR.red}
          onBlur={e => e.target.style.borderColor = '#CBD5E1'}
        />
      </div>
    </div>
  );
};

// Tahap 2 — verifikasi (semua berkas sesuai); periode ikut pasangan periode pendaftaran
const KonfirmasiVerifikasiPanel = ({ uploads, period }) => (
  <div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 10, marginBottom: 12 }}>
      <CheckCircle2 size={16} color={CLR.green} />
      <span style={{ fontSize: 12, fontWeight: 700, color: '#166534' }}>
        Semua {uploads.length} berkas sesuai — siap diverifikasi
      </span>
    </div>
    <div style={{ fontSize: 12, color: CLR.sub, marginBottom: 20, lineHeight: 1.5 }}>
      Setelah disetujui, status menjadi <strong>Menunggu Sidang Yudisium</strong> dan mahasiswa ditetapkan ke periode pelaksanaan di bawah ini. Tahap 3 (Finalisasi) baru terbuka setelah tanggal pelaksanaan yudisium terlewati.
    </div>
    <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 }}><Calendar size={13} style={{ marginRight: 6, verticalAlign: 'middle' }} /> Periode Pelaksanaan Yudisium</label>

    {period ? (
      <div style={{ padding: '14px 16px', borderRadius: 10, border: `1px solid ${CLR.border}`, background: '#F8FAFC' }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: CLR.text }}>{period.name || '-'}</div>
        <div style={{ fontSize: 11, color: CLR.sub, marginTop: 2 }}>{fmtDate(period.startDate)} — {fmtDate(period.endDate)}</div>
      </div>
    ) : (
      <div style={{ padding: '16px', background: '#FFF7ED', border: '1px solid #FED7AA', borderRadius: 8, fontSize: 13, color: '#92400E', display: 'flex', alignItems: 'center', gap: 8 }}>
        <AlertTriangle size={16} /> Periode pelaksanaan yudisium untuk periode pendaftaran ini belum ditemukan. Verifikasi tetap dapat disimpan, tetapi finalisasi baru bisa dilakukan setelah periode pelaksanaan tersedia.
      </div>
    )}
  </div>
);

// Tata letak tahap 3
const Step3Section = ({ n, title, subtitle, children, tone }) => (
  <div style={{ background: '#fff', border: `1px solid ${tone === 'orange' ? '#FED7AA' : CLR.border}`, borderRadius: 12, padding: '16px 18px' }}>
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 14 }}>
      <div style={{ width: 24, height: 24, borderRadius: '50%', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 800, background: tone === 'orange' ? '#FFF7ED' : '#FEF2F2', color: tone === 'orange' ? CLR.orange : CLR.red }}>
        {n}
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A', lineHeight: 1.3 }}>{title}</div>
        {subtitle && <div style={{ fontSize: 11.5, color: CLR.sub, marginTop: 2, lineHeight: 1.4 }}>{subtitle}</div>}
      </div>
    </div>
    {children}
  </div>
);

const Step3Field = ({ label, required, hint, children, full }) => (
  <div style={{ gridColumn: full ? '1 / -1' : undefined, minWidth: 0 }}>
    <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>
      {label}{required && <span style={{ color: CLR.red }}> *</span>}
    </label>
    {children}
    {hint && <div style={{ fontSize: 11, color: CLR.sub, marginTop: 6, lineHeight: 1.4 }}>{hint}</div>}
  </div>
);

// Tahap 3 — finalisasi (terbuka setelah periode pelaksanaan berakhir, bisa diulang)
const Step3Finalisasi = ({
  registration,
  period,
  finalPengajuan,
  setFinalPengajuan,
  finalSkema,
  setFinalSkema,
  finalStatusKelulusan,
  setFinalStatusKelulusan,
  finalMessage,
  setFinalMessage,
  isFinalized,
  periodOptions = [],
  targetPeriodId,
  setTargetPeriodId,
  targetPeriod,
  canMove,
  isMoveMode,
  moveMessage,
  setMoveMessage,
}) => {
  const r = registration || {};
  const effectiveIpk = r.ipk ?? r.mahasiswa?.ipk ?? r.student?.ipk ?? null;
  const pengajuanAwal = normalizePengajuanCumlaude(r.pengajuanCumlaude) || PENGAJUAN_CUMLAUDE_FINAL.NON;
  const skemaAwalList = (r.skemaCumlaude || '').split(',').map(s => s.trim()).filter(Boolean);

  // Skema final tidak boleh melebihi pengajuan mahasiswa
  const pengajuanOptions = [PENGAJUAN_CUMLAUDE_FINAL.NON];
  if (pengajuanAwal === PENGAJUAN_CUMLAUDE_FINAL.CUMLAUDE || pengajuanAwal === PENGAJUAN_CUMLAUDE_FINAL.SUMMA) pengajuanOptions.push(PENGAJUAN_CUMLAUDE_FINAL.CUMLAUDE);
  if (pengajuanAwal === PENGAJUAN_CUMLAUDE_FINAL.SUMMA) pengajuanOptions.push(PENGAJUAN_CUMLAUDE_FINAL.SUMMA);

  const needSkema = finalPengajuan && finalPengajuan !== PENGAJUAN_CUMLAUDE_FINAL.NON;
  const predikatPreview = finalPengajuan ? hitungPredikatYudisium({ ipk: effectiveIpk, pengajuanCumlaudeFinal: finalPengajuan }) : '';
  const predikatTersimpan = r.predikatYudisium || r.predikat || '';

  const skemaAwalLabel = pengajuanAwal === PENGAJUAN_CUMLAUDE_FINAL.NON
    ? 'Non Cumlaude'
    : `${pengajuanAwal}${skemaAwalList.length ? ` — ${skemaAwalList.join(', ')}` : ''}`;
  // Tanggal pelaksanaan mengikuti periode terpilih
  const shownPeriod = targetPeriod || period;
  const tanggalPelaksanaan = shownPeriod ? `${fmtDate(shownPeriod.startDate)} — ${fmtDate(shownPeriod.endDate)}` : '-';
  const hasOtherPeriod = periodOptions.some(p => p.id !== period?.id);
  const periodHint = isFinalized
    ? 'Periode tidak bisa diganti karena hasil sidang sudah ditetapkan.'
    : !canMove
      ? 'Periode hanya bisa diganti saat status Menunggu Sidang Yudisium.'
      : hasOtherPeriod
        ? 'Pilih periode berikutnya apabila mahasiswa belum dapat mengikuti yudisium pada periode ini.'
        : 'Belum ada periode berikutnya.';

  return (
    <div>
      {isMoveMode ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', background: '#FFF7ED', border: '1px solid #FED7AA', borderRadius: 10, marginBottom: 20 }}>
          <Clock size={16} color={CLR.orange} />
          <span style={{ fontSize: 12, fontWeight: 700, color: '#92400E', lineHeight: 1.5 }}>
            Mahasiswa akan dipindahkan ke {targetPeriod?.name || 'periode terpilih'}. Status tetap <strong>Menunggu Sidang Yudisium</strong> dan finalisasi terbuka kembali setelah periode tersebut berakhir.
          </span>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 10, marginBottom: 20 }}>
          <Award size={16} color={CLR.green} />
          <span style={{ fontSize: 12, fontWeight: 700, color: '#166534' }}>
            {isFinalized
              ? 'Hasil sidang yudisium sudah ditetapkan. Anda dapat memperbaruinya (finalisasi ulang).'
              : 'Tetapkan hasil sidang yudisium untuk mahasiswa ini'}
          </span>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Ringkasan data mahasiswa */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: 12 }}>
          <InfoCard label="IPK" icon={TrendingUp} value={fmtIpk(effectiveIpk)} />
          <InfoCard label="Skema Awal (Pengajuan Mahasiswa)" icon={FileText} value={skemaAwalLabel} />
        </div>

        {/* 1. Periode pelaksanaan */}
        <Step3Section n={1} title="Periode Pelaksanaan Yudisium" subtitle="Periode pelaksanaan sidang yudisium yang diikuti mahasiswa.">
          <Step3Field label="Periode" required hint={periodHint}>
            <select
              value={targetPeriodId || ''}
              onChange={e => setTargetPeriodId(e.target.value)}
              disabled={!canMove || !hasOtherPeriod}
              style={{ ...editInputStyle, ...(!canMove || !hasOtherPeriod ? { background: '#F1F5F9', color: CLR.sub, cursor: 'not-allowed' } : {}) }}
            >
              {periodOptions.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name || '-'}{p.id === period?.id ? ' (periode saat ini)' : ''}
                </option>
              ))}
            </select>
          </Step3Field>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, padding: '10px 12px', background: '#F8FAFC', border: `1px solid ${CLR.border}`, borderRadius: 8 }}>
            <Calendar size={15} color={CLR.red} style={{ flexShrink: 0 }} />
            <span style={{ fontSize: 12, color: CLR.sub }}>Tanggal pelaksanaan yudisium:</span>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: CLR.text }}>{tanggalPelaksanaan}</span>
          </div>
        </Step3Section>

        {isMoveMode ? (
          /* 2. Catatan pemindahan periode */
          <Step3Section n={2} tone="orange" title="Catatan Pemindahan Periode" subtitle="Jelaskan alasan mahasiswa dipindahkan. Catatan ini akan terlihat oleh mahasiswa.">
            <Step3Field label="Catatan" required>
              <textarea
                rows={3}
                value={moveMessage}
                onChange={e => setMoveMessage(e.target.value)}
                placeholder="Contoh: Mahasiswa belum dapat diyudisiumkan pada periode ini karena ... sehingga dijadwalkan pada periode berikutnya."
                style={{ ...editInputStyle, resize: 'vertical', lineHeight: 1.5 }}
              />
            </Step3Field>
          </Step3Section>
        ) : (
        <>
        {/* 2. Keputusan sidang yudisium */}
        <Step3Section n={2} title="Keputusan Sidang Yudisium" subtitle="Isi sesuai hasil sidang yudisium.">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: 14 }}>
            <Step3Field label="Skema Final" required>
              <select value={finalPengajuan} onChange={e => { setFinalPengajuan(e.target.value); if (e.target.value === PENGAJUAN_CUMLAUDE_FINAL.NON) setFinalSkema(''); }} style={editInputStyle}>
                <option value="">— Pilih Keputusan —</option>
                {pengajuanOptions.map(o => (
                  <option key={o} value={o}>{o === PENGAJUAN_CUMLAUDE_FINAL.NON ? 'Non Cumlaude (tidak diterima / tidak mengajukan)' : `${o} (diterima)`}</option>
                ))}
              </select>
            </Step3Field>

            <Step3Field label="Status Kelulusan" required>
              <select value={finalStatusKelulusan} onChange={e => setFinalStatusKelulusan(e.target.value)} style={editInputStyle}>
                <option value="">— Pilih Status Kelulusan —</option>
                {STATUS_KELULUSAN_OPTIONS.map(o => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </Step3Field>

            {needSkema && (
              <Step3Field label="Skema Cumlaude yang Diterima" required full>
                <select value={finalSkema} onChange={e => setFinalSkema(e.target.value)} style={editInputStyle}>
                  <option value="">— Pilih Skema Cumlaude yang Diterima —</option>
                  {(skemaAwalList.length ? skemaAwalList : ['Publikasi Jurnal', 'Prestasi Lomba', 'HKI/Paten', 'Pameran']).map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </Step3Field>
            )}
          </div>
        </Step3Section>

        {/* 3. Predikat (otomatis) */}
        <Step3Section n={3} title="Predikat Yudisium" subtitle="Dihitung otomatis dari IPK dan skema final.">
          <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 10, padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: 8, background: '#fff', border: '1px solid #FECACA', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Award size={18} color={CLR.red} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: finalPengajuan ? '#7F1D1D' : CLR.muted }}>
                {finalPengajuan ? (predikatPreview || '-') : 'Pilih skema final terlebih dahulu'}
              </div>
              {isFinalized && predikatTersimpan && (
                <div style={{ fontSize: 11, color: '#991B1B', marginTop: 4 }}>
                  Predikat tersimpan di sistem: <strong>{predikatTersimpan}</strong>
                  {finalPengajuan && predikatPreview !== predikatTersimpan && ' (akan diperbarui saat disimpan)'}
                </div>
              )}
            </div>
          </div>
        </Step3Section>

        {/* 4. Catatan (opsional) */}
        <Step3Section n={4} title="Catatan untuk Mahasiswa" subtitle="Bersifat opsional dan isinya akan ditampilkan kepada mahasiswa pada halaman Registrasi Yudisium.">
          <textarea
            rows={3}
            value={finalMessage}
            onChange={e => setFinalMessage(e.target.value)}
            placeholder="Tambahkan catatan atau pesan hasil sidang yudisium untuk mahasiswa (opsional)..."
            style={{ ...editInputStyle, resize: 'vertical', lineHeight: 1.5 }}
          />
        </Step3Section>
        </>
        )}
      </div>
    </div>
  );
};

const VerifikasiYudisiumModal = ({ registration, pelaksanaanPeriod, onClose, onSaved, onDataChanged, isReadOnly, initialStep = 1 }) => {
  const [localRegistration, setLocalRegistration] = useState(registration);
  const [step, setStep] = useState(initialStep);
  const [decisionView, setDecisionView] = useState(null); // null | 'revisi' | 'periode' (tahap 2)
  const [berkasStatuses, setBerkasStatuses] = useState({});
  const [previewFile, setPreviewFile] = useState(null);
  const [loadingFileId, setLoadingFileId] = useState(null);
  const [dueDate, setDueDate] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [uploads, setUploads] = useState([]);
  const [loadingUploads, setLoadingUploads] = useState(false);
  const [fileError, setFileError] = useState(null);
  const [finalPengajuan, setFinalPengajuan] = useState('');
  const [finalSkema, setFinalSkema] = useState('');
  const [finalStatusKelulusan, setFinalStatusKelulusan] = useState('');
  const [finalMessage, setFinalMessage] = useState('');

  useEffect(() => { setLocalRegistration(registration); }, [registration]);

  const reg = localRegistration;
  const m = reg?.mahasiswa || reg?.student;
  const prodiName = m?.studyProgram?.name ?? '-';

  // Dosen wali dari registrasi, jika kosong dari data mahasiswa
  const [dosenWaliLabel, setDosenWaliLabel] = useState(formatDosen(reg?.dosenWali));
  useEffect(() => {
    const fromReg = formatDosen(reg?.dosenWali);
    if (fromReg) { setDosenWaliLabel(fromReg); return; }
    const doswalId = reg?.dosenWaliId || m?.dosenWaliId;
    if (!doswalId) { setDosenWaliLabel(null); return; }
    let cancelled = false;
    getLecturerById(doswalId)
      .then(d => { if (!cancelled) setDosenWaliLabel(formatDosen(d)); })
      .catch(() => { if (!cancelled) setDosenWaliLabel(null); });
    return () => { cancelled = true; };
  }, [reg?.dosenWali, reg?.dosenWaliId, m?.dosenWaliId]);

  // Periode pelaksanaan registrasi ini
  const assignedPeriod = pelaksanaanPeriod || reg?.yudisiumPeriod || null;

  // Tahap 3 terbuka jika sudah terverifikasi & periode pelaksanaan berakhir
  const step3Unlocked = Boolean(isReadOnly && assignedPeriod && isPelaksanaanYudisiumSelesai(assignedPeriod));
  const isFinalized = (reg?.status || '').trim().toLowerCase() === 'hasil sidang ditetapkan'
    || Boolean(reg?.pengajuanCumlaudeFinal && (reg?.predikatYudisium || reg?.predikat));

  useEffect(() => {
    if (step === 3 && !step3Unlocked) setStep(isReadOnly ? 2 : 1);
  }, [step3Unlocked]);

  // Pilihan periode tahap 3: periode saat ini + periode berikutnya yang belum berakhir
  const [pelaksanaanPeriods, setPelaksanaanPeriods] = useState([]);
  const [targetPeriodId, setTargetPeriodId] = useState(assignedPeriod?.id || '');
  const [moveMessage, setMoveMessage] = useState('');
  const canMove = (reg?.status || '').trim().toLowerCase() === MOVABLE_BE_STATUS;

  useEffect(() => {
    if (!step3Unlocked) return;
    let cancelled = false;
    getYudisiumPeriods()
      .then(list => { if (!cancelled) setPelaksanaanPeriods(extractPelaksanaanPeriods(list)); })
      .catch(() => { if (!cancelled) setPelaksanaanPeriods([]); });
    return () => { cancelled = true; };
  }, [step3Unlocked]);

  useEffect(() => {
    setTargetPeriodId(assignedPeriod?.id || '');
    setMoveMessage('');
  }, [reg?.id, assignedPeriod?.id]);

  const periodOptions = (() => {
    if (!assignedPeriod) return [];
    const startOf = (p) => (p?.startDate ? new Date(p.startDate).getTime() : 0);
    const nextPeriods = canMove
      ? pelaksanaanPeriods
        .filter(p => p.id !== assignedPeriod.id && startOf(p) > startOf(assignedPeriod) && !isPelaksanaanYudisiumSelesai(p))
        .sort((a, b) => startOf(a) - startOf(b))
      : [];
    return [assignedPeriod, ...nextPeriods];
  })();
  const targetPeriod = periodOptions.find(p => p.id === targetPeriodId) || assignedPeriod;
  const isMoveMode = Boolean(canMove && targetPeriod && assignedPeriod && targetPeriod.id !== assignedPeriod.id);

  useEffect(() => {
    setFinalPengajuan(normalizePengajuanCumlaude(reg?.pengajuanCumlaudeFinal) || '');
    setFinalSkema(isEmptySkemaFinal(reg?.skemaCumlaudeFinal) ? '' : reg.skemaCumlaudeFinal);
    setFinalStatusKelulusan(reg?.statusKelulusan || '');
    setFinalMessage(reg?.message || '');
  }, [reg?.id, reg?.pengajuanCumlaudeFinal, reg?.skemaCumlaudeFinal, reg?.statusKelulusan, reg?.message]);

  useEffect(() => {
    const initial = registration?.yudisiumRegistrationUploads;
    if (initial && initial.length > 0) {
      const sorted = [...initial].sort((a, b) => (a.category || a.slug || '').localeCompare(b.category || b.slug || ''));
      setUploads(sorted);
      return;
    }

    if (!registration?.id) return;
    setLoadingUploads(true);
    getYudisiumRegistrationById(registration.id)
      .then(detail => {
        const sorted = (detail?.yudisiumRegistrationUploads ?? []).sort((a, b) => (a.category || a.slug || '').localeCompare(b.category || b.slug || ''));
        setUploads(sorted);
      })
      .catch(() => setUploads([]))
      .finally(() => setLoadingUploads(false));
  }, [registration?.id]);

  useEffect(() => {
    if (!registration) return;
    if (registration.isEdit) setDueDate(registration.isEdit.split('T')[0]);
    if (registration.message) setMessage(registration.message);

    const existingUploads = registration.yudisiumRegistrationUploads ?? [];
    if (existingUploads.length > 0) {
      const restored = {};
      existingUploads.forEach(u => {
        if (u.isValid === true) restored[u.id] = BERKAS_STATUS.SESUAI;
        else if (u.isValid === false) restored[u.id] = BERKAS_STATUS.BERMASALAH;
        else restored[u.id] = BERKAS_STATUS.UNCHECKED;
      });
      setBerkasStatuses(restored);
    }
  }, [registration]);

  const hasBermasalah = Object.values(berkasStatuses).some(v => v === BERKAS_STATUS.BERMASALAH);
  const allChecked = uploads.length > 0 && uploads.every(u =>
    berkasStatuses[u.id] === BERKAS_STATUS.SESUAI || berkasStatuses[u.id] === BERKAS_STATUS.BERMASALAH
  );
  const uncheckedCount = uploads.filter(u =>
    !berkasStatuses[u.id] || berkasStatuses[u.id] === BERKAS_STATUS.UNCHECKED
  ).length;

  const handleToggle = (uploadId, status) => {
    if (isReadOnly) return;
    setBerkasStatuses(prev => ({
      ...prev,
      [uploadId]: prev[uploadId] === status ? BERKAS_STATUS.UNCHECKED : status,
    }));
  };

  const handlePreview = useCallback(async (upload) => {
    setPreviewFile(prev => prev?.id === upload.id ? prev : upload);
    setFileError(null);
    if (upload.blobUrl) return;

    setLoadingFileId(upload.id);
    try {
      const blob = await downloadYudisiumRegistrationUpload(upload.id);
      const isPdf = blob.type.includes('pdf') || (upload.filename || upload.name || '').toLowerCase().endsWith('.pdf');
      const blobUrl = URL.createObjectURL(blob);
      const enriched = { ...upload, blobUrl, type: isPdf ? 'pdf' : 'image' };
      setPreviewFile(enriched);
      setUploads(prev => prev.map(u => u.id === upload.id ? enriched : u));
    } catch (err) {
      console.error('Preview error:', err);
      setFileError('File Tidak Ditemukan.');
    } finally {
      setLoadingFileId(null);
    }
  }, []);

  useEffect(() => {
    if (uploads.length > 0 && !previewFile) {
      handlePreview(uploads[0]);
    }
  }, [uploads]);

  const handleDownload = useCallback(async (upload) => {
    setLoadingFileId(upload.id);
    try {
      const blob = await downloadYudisiumRegistrationUpload(upload.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = upload.filename || upload.name || `berkas_${upload.id}`;
      document.body.appendChild(a);
      a.click();
      URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error('Download error:', err);
    } finally {
      setLoadingFileId(null);
    }
  }, []);

  const handleEditSaved = (updated) => {
    if (updated) setLocalRegistration(prev => ({ ...prev, ...updated }));
    onDataChanged?.();
  };

  // Akhir tahap 2: kirim revisi atau verifikasi
  const handleSubmitVerifikasi = async () => {
    if (isReadOnly) return;
    setSubmitError(null);

    if (decisionView === 'revisi') {
      if (!dueDate) { setSubmitError('Batas waktu perbaikan wajib diisi.'); return; }
      if (!message.trim()) { setSubmitError('Catatan perbaikan untuk mahasiswa wajib diisi.'); return; }
    }

    const validUploadIds = uploads
      .filter(u => berkasStatuses[u.id] === BERKAS_STATUS.SESUAI)
      .map(u => u.id);

    setIsSubmitting(true);
    try {
      if (decisionView === 'revisi') {
        await rejectYudisiumRegistration(reg.id, {
          message: message.trim(),
          isEdit: `${dueDate}T23:59:59.000Z`,
          yudisiumRegistrationUploadIds: validUploadIds,
        });
        onSaved?.('Permintaan revisi berhasil dikirim ke mahasiswa.');
      } else {
        // Approve -> Menunggu Sidang Yudisium. yudisiumPeriodId dikirim hanya bila ada (null mengosongkan periode)
        await approveYudisiumRegistration(reg.id, {
          yudisiumRegistrationUploadIds: validUploadIds,
          ...(assignedPeriod?.id ? { yudisiumPeriodId: assignedPeriod.id } : {}),
        });
        onSaved?.('Berkas terverifikasi. Status menjadi Menunggu Sidang Yudisium.');
      }
    } catch (err) {
      setSubmitError(err.response?.data?.message || 'Gagal menyimpan. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Tahap 3: finalisasi skema & status kelulusan (predikat dihitung BE)
  const handleSubmitFinalisasi = async () => {
    setSubmitError(null);
    // Hanya untuk Menunggu Sidang Yudisium / Hasil Sidang Ditetapkan
    if (!FINALIZABLE_BE_STATUSES.includes((reg?.status || '').trim().toLowerCase())) {
      setSubmitError('Finalisasi hanya dapat dilakukan untuk pendaftaran berstatus Menunggu Sidang Yudisium atau Hasil Sidang Ditetapkan.');
      return;
    }
    if (!assignedPeriod?.id) { setSubmitError('Periode pelaksanaan yudisium untuk mahasiswa ini tidak ditemukan.'); return; }
    if (!finalPengajuan) { setSubmitError('Pilih skema final (keputusan sidang yudisium) terlebih dahulu.'); return; }
    if (finalPengajuan !== PENGAJUAN_CUMLAUDE_FINAL.NON && !finalSkema) { setSubmitError('Pilih skema cumlaude yang diterima.'); return; }
    if (!finalStatusKelulusan) { setSubmitError('Pilih status kelulusan terlebih dahulu.'); return; }

    setIsSubmitting(true);
    try {
      const updated = await finalizeYudisiumRegistration(reg.id, {
        yudisiumPeriodId: assignedPeriod.id,
        pengajuanCumlaudeFinal: finalPengajuan,
        skemaCumlaudeFinal: finalPengajuan === PENGAJUAN_CUMLAUDE_FINAL.NON ? SKEMA_FINAL_NON : finalSkema,
        statusKelulusan: finalStatusKelulusan,
        message: finalMessage.trim() || null,
      });

      // Pastikan status dari BE sudah Hasil Sidang Ditetapkan
      if ((updated?.status || '').trim().toLowerCase() !== STATUS_HASIL_SIDANG.toLowerCase()) {
        if (updated) setLocalRegistration(prev => ({ ...prev, ...updated }));
        setSubmitError(`Finalisasi terkirim, tetapi status dari server adalah "${updated?.status || '-'}", bukan "${STATUS_HASIL_SIDANG}". Silakan cek kembali.`);
        onDataChanged?.();
        return;
      }

      onSaved?.(isFinalized
        ? 'Finalisasi ulang berhasil. Status: Hasil Sidang Ditetapkan.'
        : 'Finalisasi berhasil. Status: Hasil Sidang Ditetapkan.');
    } catch (err) {
      setSubmitError(err.response?.data?.message || 'Gagal menyimpan finalisasi. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Tahap 3 pindah periode: approve ulang dengan periode baru (status tetap, catatan ke message)
  const handleSubmitPindahPeriode = async () => {
    setSubmitError(null);
    if (!canMove) {
      setSubmitError('Periode hanya dapat dipindahkan untuk pendaftaran berstatus Menunggu Sidang Yudisium.');
      return;
    }
    if (!isMoveMode || !targetPeriod?.id) { setSubmitError('Pilih periode pelaksanaan tujuan terlebih dahulu.'); return; }
    if (!moveMessage.trim()) { setSubmitError('Catatan pemindahan periode wajib diisi.'); return; }

    setIsSubmitting(true);
    try {
      await approveYudisiumRegistration(reg.id, {
        yudisiumPeriodId: targetPeriod.id,
        message: moveMessage.trim(),
      });
      onSaved?.(`Periode yudisium dipindahkan ke ${targetPeriod.name || 'periode terpilih'}. Status tetap Menunggu Sidang Yudisium.`);
    } catch (err) {
      setSubmitError(err.response?.data?.message || 'Gagal memindahkan periode. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const goBack = () => {
    setSubmitError(null);
    if (step === 2 && decisionView) { setDecisionView(null); return; }
    setStep(s => s - 1);
  };

  const studentName = m?.name || 'Mahasiswa';
  const nim = m?.nim || '';
  const isFileView = step === 2 && !decisionView;
  const lockText = assignedPeriod
    ? `Finalisasi terbuka setelah ${fmtDate(assignedPeriod.endDate)}`
    : 'Periode pelaksanaan yudisium belum ditemukan';

  const primaryBtn = (disabled, bg) => ({
    display: 'flex', alignItems: 'center', gap: 6, padding: '10px 24px', borderRadius: 8, fontSize: 13, fontWeight: 700, border: 'none', transition: 'all 0.2s',
    background: disabled ? '#E2E8F0' : bg, color: disabled ? '#94A3B8' : '#fff', cursor: disabled ? 'not-allowed' : 'pointer',
  });

  const renderPrimaryAction = () => {
    if (step === 1) {
      return <button onClick={() => setStep(2)} style={primaryBtn(false, CLR.red)}>Lanjut Periksa Berkas <ChevronRight size={16} /></button>;
    }
    if (step === 2 && decisionView) {
      return (
        <button onClick={handleSubmitVerifikasi} disabled={isSubmitting} style={primaryBtn(isSubmitting, decisionView === 'revisi' ? CLR.orange : CLR.green)}>
          {isSubmitting ? <><Loader size={16} style={{ animation: 'spin 1s linear infinite' }} /> Menyimpan...</> : decisionView === 'revisi' ? <><MessageSquare size={16} /> Kirim Revisi</> : <><CheckCircle2 size={16} /> Verifikasi & Setujui</>}
        </button>
      );
    }
    if (step === 2 && !isReadOnly) {
      const disabled = !allChecked;
      return (
        <button onClick={() => !disabled && setDecisionView(hasBermasalah ? 'revisi' : 'periode')} disabled={disabled} style={primaryBtn(disabled, hasBermasalah ? CLR.orange : CLR.red)}>
          {hasBermasalah ? 'Lanjut Set Revisi' : 'Lanjut Konfirmasi'} <ChevronRight size={16} />
        </button>
      );
    }
    if (step === 2 && isReadOnly) {
      return (
        <button onClick={() => step3Unlocked && setStep(3)} disabled={!step3Unlocked} title={step3Unlocked ? undefined : lockText} style={primaryBtn(!step3Unlocked, CLR.red)}>
          {step3Unlocked ? <>{isFinalized ? 'Lihat / Perbarui Finalisasi' : 'Lanjut Finalisasi'} <ChevronRight size={16} /></> : <><Lock size={14} /> Finalisasi Terkunci</>}
        </button>
      );
    }
    if (isMoveMode) {
      return (
        <button onClick={handleSubmitPindahPeriode} disabled={isSubmitting} style={primaryBtn(isSubmitting, CLR.orange)}>
          {isSubmitting ? <><Loader size={16} style={{ animation: 'spin 1s linear infinite' }} /> Menyimpan...</> : <><Calendar size={16} /> Simpan Periode</>}
        </button>
      );
    }
    return (
      <button onClick={handleSubmitFinalisasi} disabled={isSubmitting} style={primaryBtn(isSubmitting, CLR.green)}>
        {isSubmitting ? <><Loader size={16} style={{ animation: 'spin 1s linear infinite' }} /> Menyimpan...</> : <><Award size={16} /> {isFinalized ? 'Perbarui Finalisasi' : 'Simpan Finalisasi'}</>}
      </button>
    );
  };

  return (
    <div
      style={{
        position: 'fixed', top: 0, right: 0, bottom: 0,
        left: 0, zIndex: 99999,
        background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
      }}
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.94, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.94, opacity: 0, y: 20 }}
        transition={{ type: 'spring', damping: 20, stiffness: 300 }} onClick={e => e.stopPropagation()}
        style={{
          background: '#fff', borderRadius: 16, width: '100%', maxWidth: isFileView ? 1150 : 760, height: '92vh', maxHeight: '92vh',
          display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
        }}
      >
        <div style={{ padding: '20px 24px 16px', borderBottom: `1px solid ${CLR.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0, gap: 12 }}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#0F172A', minWidth: 0 }}>Verifikasi Yudisium - {studentName}</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexShrink: 0 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: CLR.sub, background: '#F1F5F9', padding: '4px 12px', borderRadius: 9999 }}>NIM {nim}</span>
            <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: CLR.sub }}><X size={20} /></button>
          </div>
        </div>
        <div style={{ padding: '20px 24px 0', flexShrink: 0 }}>
          <StepIndicator current={step} step3Locked={!step3Unlocked} />
        </div>
        <div style={{ flex: 1, overflow: isFileView ? 'hidden' : 'auto', padding: isFileView ? 0 : '0 24px 24px', display: 'flex', flexDirection: 'column' }}>
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} style={{ padding: '0 24px 24px' }}>
                <Step1 registration={reg} prodiName={prodiName} dosenWaliLabel={dosenWaliLabel} onEditSaved={handleEditSaved} />
              </motion.div>
            )}
            {isFileView && (
              <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%' }}>
                <Step2 uploads={uploads} loadingUploads={loadingUploads} berkasStatuses={berkasStatuses} onToggle={handleToggle} previewFile={previewFile} onPreview={handlePreview} onDownload={handleDownload} loadingFileId={loadingFileId} fileError={fileError} isReadOnly={isReadOnly} />
              </motion.div>
            )}
            {step === 2 && decisionView && (
              <motion.div key={`step2-${decisionView}`} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} style={{ padding: '0 24px 24px' }}>
                {decisionView === 'revisi' ? (
                  <RevisiPanel berkasStatuses={berkasStatuses} uploads={uploads} dueDate={dueDate} setDueDate={setDueDate} message={message} setMessage={setMessage} />
                ) : (
                  <KonfirmasiVerifikasiPanel uploads={uploads} period={assignedPeriod} />
                )}
                {submitError && <div style={{ marginTop: 16, padding: '10px 14px', background: '#FEE2E2', border: '1px solid #FECACA', borderRadius: 8, fontSize: 13, color: '#DC2626', display: 'flex', alignItems: 'center', gap: 8 }}><AlertTriangle size={15} />{submitError}</div>}
              </motion.div>
            )}
            {step === 3 && (
              <motion.div key="step3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} style={{ padding: '0 24px 24px' }}>
                <Step3Finalisasi
                  registration={reg}
                  period={assignedPeriod}
                  finalPengajuan={finalPengajuan}
                  setFinalPengajuan={setFinalPengajuan}
                  finalSkema={finalSkema}
                  setFinalSkema={setFinalSkema}
                  finalStatusKelulusan={finalStatusKelulusan}
                  setFinalStatusKelulusan={setFinalStatusKelulusan}
                  finalMessage={finalMessage}
                  setFinalMessage={setFinalMessage}
                  isFinalized={isFinalized}
                  periodOptions={periodOptions}
                  targetPeriodId={targetPeriodId}
                  setTargetPeriodId={setTargetPeriodId}
                  targetPeriod={targetPeriod}
                  canMove={canMove}
                  isMoveMode={isMoveMode}
                  moveMessage={moveMessage}
                  setMoveMessage={setMoveMessage}
                />
                {submitError && <div style={{ marginTop: 16, padding: '10px 14px', background: '#FEE2E2', border: '1px solid #FECACA', borderRadius: 8, fontSize: 13, color: '#DC2626', display: 'flex', alignItems: 'center', gap: 8 }}><AlertTriangle size={15} />{submitError}</div>}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div style={{ padding: '16px 24px', borderTop: `1px solid ${CLR.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0, background: '#FAFAFA', gap: 10, flexWrap: 'wrap' }}>
          <div>
            {(step > 1 || decisionView) && <button onClick={goBack} disabled={isSubmitting} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '10px 20px', borderRadius: 8, fontSize: 13, fontWeight: 700, border: `1px solid ${CLR.border}`, background: '#fff', color: '#374151', cursor: 'pointer' }}><ChevronLeft size={16} /> Kembali</button>}
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {isFileView && uncheckedCount > 0 && !isReadOnly && <span style={{ fontSize: 11, color: CLR.orange, fontWeight: 600 }}>{uncheckedCount} berkas belum diverifikasi</span>}
            {isFileView && isReadOnly && !step3Unlocked && <span style={{ fontSize: 11, color: CLR.sub, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}><Lock size={12} /> {lockText}</span>}
            {renderPrimaryAction()}
          </div>
        </div>
      </motion.div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
};

export { BERKAS_STATUS };
export default VerifikasiYudisiumModal;
  