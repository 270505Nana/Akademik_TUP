import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, UploadCloud, FileText, Copy, Check, AlertTriangle, Info, Loader } from 'lucide-react';
import { getMahasiswaList, getPrimaryMahasiswa } from '../../../utils/penjadwalanMahasiswa';

const NOTA_SUFFIX = 'Nota Dinas Penguji';

/** Format nama file: kodepenguji1_kodepenguji2_nim_Nota Dinas Penguji.pdf */
const buildNotaDinasFileName = (item) => {
  const kode1 = item?.dosenPenguji1?.kodeDosen?.trim() || 'KODEPENGUJI1';
  const kode2 = item?.dosenPenguji2?.kodeDosen?.trim() || 'KODEPENGUJI2';
  // NIM anggota target
  const nim = getPrimaryMahasiswa(item)?.nim?.trim() || 'NIM';
  return `${kode1}_${kode2}_${nim}_${NOTA_SUFFIX}.pdf`;
};

const formatSize = (bytes) => `${(bytes / (1024 * 1024)).toFixed(2)} MB`;

const MAX_NOTA_SIZE = 1 * 1024 * 1024; // 1 MB (sama dengan BE)

const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
};

const UploadNotaDinasModal = ({ item, isUploading, isReplace = false, onClose, onSubmit }) => {
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef(null);

  const expectedName = buildNotaDinasFileName(item);
  const primary = getPrimaryMahasiswa(item);
  const members = getMahasiswaList(item);
  const kodeLengkap = Boolean(item?.dosenPenguji1?.kodeDosen && item?.dosenPenguji2?.kodeDosen && primary?.nim);
  const nameMismatch = file && file.name.trim().toLowerCase() !== expectedName.toLowerCase();
  const isTooLarge = Boolean(file) && file.size > MAX_NOTA_SIZE;

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !isUploading) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isUploading, onClose]);

  const handleCopy = async () => {
    const ok = await copyText(expectedName);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const pickFile = (f) => { if (f) setFile(f); };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (isUploading) return;
    pickFile(e.dataTransfer.files?.[0]);
  };

  return createPortal(
    <div
      onClick={() => { if (!isUploading) onClose(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: '#fff', borderRadius: 14, width: '100%', maxWidth: 560, maxHeight: '92vh', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}
      >
        {/* Header */}
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: '#0F172A' }}>
              {isReplace ? 'Ganti Nota Dinas Penguji' : 'Unggah Nota Dinas Penguji'}
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: 12, color: '#64748B' }}>
              {primary?.name || '-'} · {primary?.nim || '-'}
              {item?.groupSize > 1
                ? ` (Capstone · anggota ${(item.memberIndex ?? 0) + 1} dari ${item.groupSize})`
                : members.length > 1 && ` (Capstone · ${members.length} mahasiswa)`}
            </p>
          </div>
          <button onClick={onClose} disabled={isUploading} style={{ background: 'none', border: 'none', cursor: isUploading ? 'not-allowed' : 'pointer', color: '#94A3B8', display: 'flex', padding: 4 }} aria-label="Tutup">
            <X size={20} />
          </button>
        </div>

        <div style={{ padding: 20 }}>
          {/* Info penamaan file */}
          <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: 10, padding: '12px 14px', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
              <Info size={16} color="#1D4ED8" style={{ flexShrink: 0, marginTop: 1 }} />
              <span style={{ fontSize: 13, color: '#1E3A8A', fontWeight: 600, lineHeight: 1.4 }}>
                Silahkan upload Nota Dinas Penguji dengan nama file :
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#fff', border: '1px solid #BFDBFE', borderRadius: 8, padding: '8px 10px' }}>
              <code style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 700, color: '#0F172A', wordBreak: 'break-all', fontFamily: 'monospace' }}>
                {expectedName}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                title="Salin nama file"
                style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0, padding: '5px 10px', borderRadius: 6, fontSize: 11, fontWeight: 700, border: `1px solid ${copied ? '#BBF7D0' : '#CBD5E1'}`, background: copied ? '#F0FDF4' : '#fff', color: copied ? '#166534' : '#334155', cursor: 'pointer' }}
              >
                {copied ? <><Check size={12} /> Tersalin</> : <><Copy size={12} /> Salin</>}
              </button>
            </div>
            {!kodeLengkap && (
              <p style={{ margin: '6px 0 0', fontSize: 11, color: '#B45309', fontWeight: 600 }}>
                Kode dosen penguji atau NIM belum lengkap, periksa data penguji terlebih dahulu.
              </p>
            )}
          </div>

          {/* Dropzone */}
          <div
            onClick={() => { if (!isUploading) fileInputRef.current?.click(); }}
            onDragOver={(e) => { e.preventDefault(); if (!isUploading) setIsDragging(true); }}
            onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
            onDrop={handleDrop}
            style={{ padding: '1.75rem 1rem', border: isDragging ? '2px dashed #C0182A' : '2px dashed #CBD5E1', borderRadius: 10, textAlign: 'center', cursor: isUploading ? 'not-allowed' : 'pointer', background: isDragging ? '#FFF1F2' : '#F8FAFC', transition: '0.2s' }}
          >
            <UploadCloud size={34} color={isDragging ? '#C0182A' : '#94A3B8'} style={{ margin: '0 auto 8px', display: 'block' }} />
            <p style={{ fontSize: 13, fontWeight: 600, color: '#334155', margin: '0 0 10px' }}>
              <span style={{ color: '#3182CE' }}>Pilih File</span> atau Tarik dan Lepaskan di sini
            </p>
            <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
              <span style={{ fontSize: 10, padding: '3px 6px', background: '#E2E8F0', borderRadius: 4, color: '#475569', fontWeight: 600 }}>PDF</span>
              <span style={{ fontSize: 10, padding: '3px 6px', background: '#E2E8F0', borderRadius: 4, color: '#475569', fontWeight: 600 }}>Max 1MB</span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              hidden
              onChange={(e) => { pickFile(e.target.files?.[0]); e.target.value = ''; }}
            />
          </div>

          {/* File terpilih */}
          {file && (
            <div style={{ marginTop: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', border: `1px solid ${isTooLarge ? '#FECACA' : '#E2E8F0'}`, borderRadius: 10, background: isTooLarge ? '#FEF2F2' : '#fff' }}>
                <div style={{ width: 36, height: 36, borderRadius: 8, background: '#F8FAFC', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <FileText size={18} color="#64748B" />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#1E293B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{file.name}</div>
                  <div style={{ fontSize: 11, color: '#64748B' }}>{formatSize(file.size)}</div>
                </div>
                {!isUploading && (
                  <button type="button" onClick={() => setFile(null)} title="Hapus pilihan" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8', display: 'flex', padding: 4 }}>
                    <X size={16} />
                  </button>
                )}
              </div>
              {isTooLarge && (
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, marginTop: 8, padding: '8px 10px', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 8, fontSize: 12, color: '#B91C1C' }}>
                  <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>
                    Ukuran file <strong>{formatSize(file.size)}</strong> melebihi batas maksimal <strong>1 MB</strong>. Silakan kompres file terlebih dahulu lalu pilih ulang.
                  </span>
                </div>
              )}
              {nameMismatch && (
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, marginTop: 8, padding: '8px 10px', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 8, fontSize: 12, color: '#92400E' }}>
                  <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>Nama file belum sesuai format. Disarankan rename menjadi <strong>{expectedName}</strong> sebelum diunggah.</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: '14px 20px', borderTop: '1px solid #E2E8F0', background: '#FAFAFA', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button
            onClick={() => file && !isTooLarge && onSubmit(file)}
            disabled={!file || isTooLarge || isUploading}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 20px', borderRadius: 8, fontSize: 13, fontWeight: 700, border: 'none', background: !file || isTooLarge || isUploading ? '#E2E8F0' : '#C0182A', color: !file || isTooLarge || isUploading ? '#94A3B8' : '#fff', cursor: !file || isTooLarge || isUploading ? 'not-allowed' : 'pointer' }}
          >
            {isUploading ? <><Loader size={14} style={{ animation: 'nd-spin 1s linear infinite' }} /> Mengunggah...</> : 'Unggah'}
          </button>
        </div>
      </div>
      <style>{`@keyframes nd-spin { to { transform: rotate(360deg); } }`}</style>
    </div>,
    document.body
  );
};

export default UploadNotaDinasModal;
