import React, { useState, useRef, useEffect } from 'react';
import { X, CheckCircle2, Circle, Upload, FileText, Download, Eye, Loader } from 'lucide-react';
import { motion } from 'motion/react';
import { ALUR_STEPS } from '../../common/Skstatushelper';
import { downloadEvidence, downloadFileFromUrl, getLecturers, downloadSK } from '../../../service/api';
import '../../../style/css/mahasiswa/verifikasimodalsk.css';

const extractExtension = (filepath, fallback = '.pdf') => {
  if (!filepath || typeof filepath !== 'string') return fallback;
  const match = filepath.match(/\.[a-zA-Z0-9]+$/);
  return match ? match[0].toLowerCase() : fallback;
};

const VerifikasiModal = ({
  selectedPermohonan,
  existingResponse,
  isReadOnly = false,
  onClose,
  onSave,
}) => {
  const [step, setStep] = useState(selectedPermohonan.initialStep || 1);
  const [checks, setChecks] = useState({
    proposal: existingResponse?.hasUploadedFinalProposal || false,
    bahasa:   existingResponse?.hasTakenLanguageTest     || false,
  });
  const [catatan,         setCatatan]         = useState(existingResponse?.message || '');
  const [batasPerbaikan,  setBatasPerbaikan]  = useState(
    existingResponse?.expDate ? existingResponse.expDate.split('T')[0] : ''
  );
  const [isEdit,          setIsEdit]          = useState(
    existingResponse?.isEdit ? existingResponse.isEdit.split('T')[0] : ''
  );
  const [uploadedFile,    setUploadedFile]    = useState(null);
  const [isDragging,      setIsDragging]      = useState(false);
  const [validationError, setValidationError] = useState('');
  const fileInputRef = useRef();
  const [activeTab, setActiveTab] = useState('approve');

  const [selectedPreview,  setSelectedPreview]  = useState(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState(null);
  const [errorMsg,         setErrorMsg]         = useState({});
  const [dosen1,           setDosen1]           = useState(null);
  const [dosen2,           setDosen2]           = useState(null);

  const nestedRequest = selectedPermohonan?.sktaRequest || {};
  const sktaRequest = {
    ...nestedRequest,
    ...selectedPermohonan,
  };

  const student =
    selectedPermohonan?.mahasiswa ||
    selectedPermohonan?.student ||
    nestedRequest?.mahasiswa ||
    nestedRequest?.student ||
    {};

  const studentName  = student?.name || 'Mahasiswa';
  const studentNim   = student?.nim || '-';
  const studentPhone = student?.phone || '-';
  const prodiName    = student?.studyProgram?.name || selectedPermohonan?.prodiName || '-';

  const isPerpanjangan =
    selectedPermohonan?.category === 'Perpanjangan SK' ||
    nestedRequest?.category === 'Perpanjangan SK';

  const rawStatus = selectedPermohonan?.status || nestedRequest?.status;
  const isSudahTerbit =
    isReadOnly ||
    rawStatus === 'SUDAH_TERBIT' ||
    rawStatus === 'Sudah Terbit' ||
    Boolean(selectedPermohonan?.sktaUploadPath || existingResponse?.sktaUploadPath);

  // Susun daftar dokumen tanpa duplikasi, memprioritaskan evidence permohonan aktif (termasuk hasil salinan Perpanjangan SK)
  const evidenceUploads = [];
  const primaryEvidenceUrl  = selectedPermohonan?.evidenceDownloadUrl || nestedRequest?.evidenceDownloadUrl || null;
  const primaryEvidencePath = selectedPermohonan?.evidenceUploadPath || nestedRequest?.evidenceUploadPath || '';

  if (primaryEvidenceUrl || primaryEvidencePath) {
    const ext = extractExtension(primaryEvidencePath, '.pdf');
    evidenceUploads.push({
      id: `evidence-${selectedPermohonan?.id || nestedRequest?.id}`,
      permohonanId: selectedPermohonan?.id || nestedRequest?.id,
      name: isPerpanjangan ? `Dokumen_Evidence_Sebelumnya${ext}` : `Dokumen_Evidence${ext}`,
      downloadUrl: primaryEvidenceUrl,
      isPrimaryEvidence: true,
    });
  } else if (selectedPermohonan?.evidenceUploads?.length) {
    evidenceUploads.push(...selectedPermohonan.evidenceUploads);
  } else if (nestedRequest?.sktaRequestUploads?.length) {
    evidenceUploads.push(...nestedRequest.sktaRequestUploads);
  }

  if (isSudahTerbit) {
    const sktaId = selectedPermohonan?.id || nestedRequest?.id;
    evidenceUploads.push({
      id: `skta-final-${sktaId}`,
      permohonanId: sktaId,
      name: 'SKTA_Terbaru.pdf',
      downloadUrl: selectedPermohonan?.sktaDownloadUrl || nestedRequest?.sktaDownloadUrl || nestedRequest?.skFileUrl || null,
      isFinalSK: true,
    });
  } else if (isPerpanjangan) {
    const oldSkUrl = nestedRequest?.sktaDownloadUrl || nestedRequest?.oldSkFileUrl || nestedRequest?.skLamaUrl || nestedRequest?.skFileUrl;
    if (oldSkUrl) {
      evidenceUploads.push({
        id: `sk-lama-${selectedPermohonan?.id || nestedRequest?.id}`,
        name: 'SKTA_Sebelumnya.pdf',
        downloadUrl: oldSkUrl,
      });
    }
  }

  const effectiveExpDate = selectedPermohonan?.expDate || existingResponse?.expDate || nestedRequest?.expDate;
  const isExpired = Boolean(effectiveExpDate && new Date(effectiveExpDate) < new Date());

  useEffect(() => {
    if (!existingResponse) return;
    setChecks({
      proposal: existingResponse.hasUploadedFinalProposal || false,
      bahasa:   existingResponse.hasTakenLanguageTest     || false,
    });
    setCatatan(existingResponse.message || '');
    setBatasPerbaikan(existingResponse.expDate ? existingResponse.expDate.split('T')[0] : '');
    setIsEdit(existingResponse.isEdit ? existingResponse.isEdit.split('T')[0] : '');
    if (existingResponse.message) setActiveTab('reject');
    else setActiveTab('approve');
  }, [existingResponse]);

  useEffect(() => {
    const d1Id = sktaRequest?.dosenPembimbing1Id;
    const d2Id = sktaRequest?.dosenPembimbing2Id;
    if (sktaRequest?.dosenPembimbing1?.name && sktaRequest?.dosenPembimbing2?.name) return;
    if (!d1Id && !d2Id) return;

    getLecturers()
      .then((list) => {
        if (d1Id && !sktaRequest?.dosenPembimbing1) {
          setDosen1(list.find((d) => String(d.id) === String(d1Id)) ?? null);
        }
        if (d2Id && !sktaRequest?.dosenPembimbing2) {
          setDosen2(list.find((d) => String(d.id) === String(d2Id)) ?? null);
        }
      })
      .catch(() => {});
  }, [sktaRequest?.dosenPembimbing1Id, sktaRequest?.dosenPembimbing2Id]);

  const formatDosen = (d) => {
    if (!d) return '-';
    const kode = d.kodeDosen ?? d.lecturerCode ?? d.kode ?? '';
    const nama = d.user?.name ?? d.name ?? d.nama ?? '';
    return kode && nama ? `${kode} - ${nama}` : nama || kode || '-';
  };

  const toggleCheck = (key) => {
    if (isReadOnly) return;
    setChecks((prev) => ({ ...prev, [key]: !prev[key] }));
    setValidationError('');
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files[0]) setUploadedFile(e.dataTransfer.files[0]);
    setValidationError('');
  };

  const handleSubmit = () => {
    setValidationError('');

    if (activeTab === 'reject' && !catatan.trim()) {
      setValidationError('Catatan/Alasan penolakan wajib diisi.');
      return;
    }

    if (activeTab === 'approve') {
      if (!checks.proposal || !checks.bahasa) {
        setValidationError('Untuk menyetujui (Approve), semua kelengkapan dokumen wajib ter-checklist.');
        return;
      }
      if (!batasPerbaikan) {
        setValidationError('Tanggal Kedaluwarsa (Exp Date) wajib diisi.');
        return;
      }
      if (!existingResponse?.sktaUploadPath && !selectedPermohonan?.sktaUploadPath && !uploadedFile) {
        setValidationError('File SK Final wajib diunggah.');
        return;
      }
    }

    onSave({
      selectedPermohonan,
      checks,
      catatan,
      uploadedFile,
      existingResponse,
      batasPerbaikan,
      isEdit,
      actionType: activeTab,
    });
  };

  const fetchBlob = async (upload) => {
    if (upload?.downloadUrl) return await downloadFileFromUrl(upload.downloadUrl);
    if (upload?.isFinalSK) return await downloadSK(upload.permohonanId || upload.id);
    const targetId = upload?.permohonanId || upload?.id;
    if (!targetId) throw new Error('ID dokumen tidak ditemukan');
    return await downloadEvidence(targetId);
  };

  const openPreview = async (upload) => {
    const uploadId = upload?.id;
    setLoadingPreviewId(uploadId);
    setErrorMsg((prev) => ({ ...prev, [uploadId]: null }));
    try {
      const blob     = await fetchBlob(upload);
      const mimeType = blob.type || '';
      const filename = upload.filename || upload.name || 'Dokumen_Evidence.pdf';
      const isPdf    = mimeType.includes('pdf') || filename.toLowerCase().endsWith('.pdf');
      setSelectedPreview({
        url: URL.createObjectURL(blob),
        name: filename,
        type: isPdf ? 'pdf' : 'image',
      });
    } catch (err) {
      setErrorMsg((prev) => ({
        ...prev,
        [uploadId]: `Gagal memuat preview (${err.response?.status ?? err.message})`,
      }));
    } finally {
      setLoadingPreviewId(null);
    }
  };

  const handleDownloadEvidence = async (upload) => {
    const uploadId = upload?.id;
    setLoadingPreviewId(uploadId);
    try {
      const blob    = await fetchBlob(upload);
      const blobUrl = URL.createObjectURL(blob);
      const a       = document.createElement('a');
      a.href        = blobUrl;
      a.download    = upload.name || upload.filename || `evidence_${uploadId}.pdf`;
      document.body.appendChild(a);
      a.click();
      URL.revokeObjectURL(blobUrl);
      document.body.removeChild(a);
    } catch (err) {
      setErrorMsg((prev) => ({
        ...prev,
        [uploadId]: `Gagal mengunduh (${err.response?.status ?? err.message})`,
      }));
    } finally {
      setLoadingPreviewId(null);
    }
  };

  const closePreview = () => {
    if (selectedPreview?.url?.startsWith('blob:')) URL.revokeObjectURL(selectedPreview.url);
    setSelectedPreview(null);
  };

  const InfoRow = ({ label, value }) => (
    <div className="vm-info-row">
      <span className="vm-info-label">{label}</span>
      <span className="vm-info-val">{value || '-'}</span>
    </div>
  );

  return (
    <>
      <div className="vm-overlay">
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 16 }}
          animate={{ scale: 1,    opacity: 1, y: 0  }}
          exit={{    scale: 0.95, opacity: 0, y: 16 }}
          onClick={(e) => e.stopPropagation()}
          className="vm-container"
        >
          {/* HEADER */}
          <div className="vm-header">
            <div className="vm-header-left">
              <h2 className="vm-title">
                Verifikasi Permohonan SKTA - {studentName}
              </h2>
              <span className="vm-badge-nim">NIM {studentNim}</span>
              {isExpired && <span className="vm-badge-expired">Expired</span>}
            </div>
            <button type="button" onClick={onClose} className="vm-close-btn">
              <X size={20} />
            </button>
          </div>

          {/* STEPPER */}
          <div className="vm-stepper">
            <div className="vm-step-item" onClick={() => setStep(1)}>
              <div
                className={`vm-step-circle ${step >= 1 ? 'active-1' : 'inactive-1'} ${
                  step === 1 ? 'current-1' : ''
                }`}
              >
                {step > 1 ? <CheckCircle2 size={18} /> : '1'}
              </div>
              <span className={`vm-step-label ${step >= 1 ? 'active-1' : ''}`}>
                Informasi & Evidence
              </span>
            </div>

            <div className={`vm-step-line ${step > 1 ? 'completed' : ''}`} />

            <div className="vm-step-item" onClick={() => setStep(2)}>
              <div
                className={`vm-step-circle ${step >= 2 ? 'active-2' : 'inactive-1'} ${
                  step === 2 ? 'current-2' : ''
                }`}
              >
                2
              </div>
              <span className={`vm-step-label ${step >= 2 ? 'active-2' : ''}`}>
                Periksa & Verifikasi
              </span>
            </div>
          </div>

          {/* BODY CONTENT */}
          <div className="scrollable vm-body-content">
            {/* TAHAP 1: INFORMASI & EVIDENCE */}
            {step === 1 && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2 }}
              >
                <div className="vm-step1-section">
                  <p className="vm-section-heading">Informasi Tugas Akhir & Akademik</p>
                  <div className="vm-info-grid">
                    <InfoRow label="Nama Lengkap" value={studentName} />
                    <InfoRow label="NIM" value={studentNim} />
                    <InfoRow label="Nomor HP" value={studentPhone} />
                    <InfoRow label="Program Studi" value={prodiName} />
                    <InfoRow
                      label="Judul TA (Bahasa Indonesia)"
                      value={sktaRequest?.judulProposalIndonesia || sktaRequest?.proposalTitleId}
                    />
                    <InfoRow
                      label="Judul TA (Bahasa Inggris)"
                      value={sktaRequest?.judulProposalInggris || sktaRequest?.proposalTitleEn}
                    />
                    <InfoRow
                      label="Dosen Pembimbing 1"
                      value={
                        sktaRequest?.dosenPembimbing1
                          ? formatDosen(sktaRequest.dosenPembimbing1)
                          : dosen1
                          ? formatDosen(dosen1)
                          : sktaRequest?.dosenPembimbing1Id
                          ? 'Memuat...'
                          : '-'
                      }
                    />
                    <InfoRow
                      label="Dosen Pembimbing 2"
                      value={
                        sktaRequest?.dosenPembimbing2
                          ? formatDosen(sktaRequest.dosenPembimbing2)
                          : dosen2
                          ? formatDosen(dosen2)
                          : sktaRequest?.dosenPembimbing2Id
                          ? 'Memuat...'
                          : '-'
                      }
                    />
                  </div>
                </div>

                <div>
                  <p className="vm-section-heading vm-section-heading-files">
                    Dokumen Evidence & SKTA
                  </p>
                  {evidenceUploads.length === 0 ? (
                    <div className="vm-empty-files">
                      <p>Tidak ada dokumen yang tersedia.</p>
                    </div>
                  ) : (
                    <div className="vm-file-list">
                      {evidenceUploads.map((upload, idx) => {
                        const uploadId  = upload?.id ?? idx;
                        const isLoading = loadingPreviewId === uploadId;
                        const errMsg    = errorMsg[uploadId];
                        const filename  = upload.name || upload.filename || `File ${idx + 1}`;
                        const isSktaDoc = filename.toUpperCase().includes('SKTA');

                        return (
                          <div key={uploadId} className="vm-file-card">
                            <div className="vm-file-info">
                              <FileText
                                size={20}
                                className={`vm-file-icon ${isSktaDoc ? 'skta' : 'evidence'}`}
                              />
                              <div className="vm-file-meta">
                                <div className="vm-file-name-row">
                                  <span className="vm-file-name">{filename}</span>
                                  {isPerpanjangan && upload.isPrimaryEvidence && (
                                    <span className="vm-file-tag-reused">Evidence Lama</span>
                                  )}
                                </div>
                                {errMsg && <small className="vm-file-error">⚠ {errMsg}</small>}
                              </div>
                            </div>

                            <div className="vm-file-actions">
                              <button
                                type="button"
                                onClick={() => openPreview(upload)}
                                disabled={Boolean(loadingPreviewId)}
                                className="vm-btn-preview"
                              >
                                {isLoading ? <Loader size={14} className="sk-spinner-inline" /> : <Eye size={14} />}
                                Preview
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDownloadEvidence(upload)}
                                disabled={Boolean(loadingPreviewId)}
                                className="vm-btn-download"
                              >
                                <Download size={14} />
                                Unduh
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* TAHAP 2: VERIFIKASI */}
            {step === 2 && (
              <motion.div
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2 }}
                className="dm-body vm-step2-body"
              >
                {isPerpanjangan && (
                  <div className="vm-alert-box purple">
                    <span className="vm-alert-emoji">ℹ</span>
                    <div>
                      <p className="vm-alert-title">Pengajuan Perpanjangan SKTA</p>
                      <p className="vm-alert-desc">
                        Mahasiswa ini meminta perpanjangan masa berlaku SK menggunakan dokumen evidence dari pengajuan sebelumnya.
                      </p>
                    </div>
                  </div>
                )}

                {!isReadOnly && (
                  <div className="vm-tabs">
                    <button
                      type="button"
                      className={`vm-tab-btn ${activeTab === 'approve' ? 'active-approve' : ''}`}
                      onClick={() => {
                        setActiveTab('approve');
                        setValidationError('');
                      }}
                    >
                      Setujui (Approve)
                    </button>
                    <button
                      type="button"
                      className={`vm-tab-btn ${activeTab === 'reject' ? 'active-reject' : ''}`}
                      onClick={() => {
                        setActiveTab('reject');
                        setValidationError('');
                      }}
                    >
                      Tolak (Reject)
                    </button>
                  </div>
                )}

                {validationError && (
                  <div className="vm-alert-box red">
                    <p className="vm-alert-error-text">{validationError}</p>
                  </div>
                )}

                {(isReadOnly || activeTab === 'approve') && (
                  <>
                    <div className="dm-section vm-section-spaced">
                      <div className="dm-section-label">
                        Checklist Kelengkapan Dokumen <span className="vm-required-mark">*</span>
                      </div>
                      <div className="dm-checklist">
                        {[
                          { key: 'proposal', label: 'Sudah upload final proposal' },
                          { key: 'bahasa',   label: 'Sudah melakukan test bahasa' },
                        ].map(({ key, label }) => (
                          <div
                            key={key}
                            className={`dm-check-item ${checks[key] ? 'checked' : ''} ${
                              isReadOnly ? 'dm-check-readonly' : ''
                            }`}
                            onClick={() => toggleCheck(key)}
                          >
                            <span className="dm-check-icon">
                              {checks[key] ? <CheckCircle2 size={17} /> : <Circle size={17} />}
                            </span>
                            <span className="dm-check-label">{label}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="dm-section vm-section-spaced">
                      <div className="dm-section-label">Tanggal Kedaluwarsa SKTA (Exp Date) *</div>
                      {isReadOnly ? (
                        <div className="dm-readonly-field">
                          {batasPerbaikan
                            ? new Date(batasPerbaikan).toLocaleDateString('id-ID', {
                                day: '2-digit',
                                month: 'long',
                                year: 'numeric',
                              })
                            : '-'}
                        </div>
                      ) : (
                        <input
                          type="date"
                          className="dm-input"
                          value={batasPerbaikan}
                          onChange={(e) => {
                            setBatasPerbaikan(e.target.value);
                            setValidationError('');
                          }}
                        />
                      )}
                    </div>

                    {!isReadOnly && (
                      <>
                        <div className="dm-section vm-section-spaced">
                          <div className="dm-section-label">Alur Penerbitan</div>
                          <ol className="dm-alur-list">
                            {ALUR_STEPS.map((stepItem, i) => (
                              <li key={i} className="dm-alur-item">
                                <span className="dm-alur-num">{i + 1}</span>
                                <span className="dm-alur-text">{stepItem}</span>
                              </li>
                            ))}
                          </ol>
                        </div>

                        <div className="dm-section vm-section-upload">
                          <div className="dm-section-label">
                            Upload File SK Final {isPerpanjangan ? '(Baru) *' : '*'}
                          </div>
                          {existingResponse?.sktaUploadPath && !uploadedFile && !isPerpanjangan && (
                            <div className="dm-file-exists-info vm-file-exists-spaced">
                              <CheckCircle2 size={14} /> File SK sudah diupload sebelumnya. Upload file baru untuk mengganti.
                            </div>
                          )}
                          <div
                            className={`dm-upload-area ${isDragging ? 'dragging' : ''} ${
                              uploadedFile ? 'has-file' : ''
                            }`}
                            onDragOver={(e) => {
                              e.preventDefault();
                              setIsDragging(true);
                            }}
                            onDragLeave={() => setIsDragging(false)}
                            onDrop={handleDrop}
                            onClick={() => fileInputRef.current.click()}
                          >
                            <input
                              ref={fileInputRef}
                              type="file"
                              className="vm-hidden-input"
                              accept=".pdf"
                              onChange={(e) => {
                                if (e.target.files[0]) {
                                  setUploadedFile(e.target.files[0]);
                                  setValidationError('');
                                }
                              }}
                            />
                            {uploadedFile ? (
                              <>
                                <div className="dm-upload-icon uploaded">
                                  <FileText size={22} />
                                </div>
                                <p className="dm-upload-filename">{uploadedFile.name}</p>
                                <p className="vm-upload-sub-hint">Klik untuk ganti file</p>
                              </>
                            ) : (
                              <>
                                <div className="dm-upload-icon">
                                  <Upload size={22} />
                                </div>
                                <p className="dm-upload-main">
                                  {isPerpanjangan
                                    ? 'Upload SK yang telah diperpanjang masa berlakunya'
                                    : 'Drag & Drop atau klik untuk pilih file'}
                                </p>
                                <p className="vm-upload-format-hint">Format: PDF</p>
                              </>
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </>
                )}

                {!isReadOnly && activeTab === 'reject' && (
                  <>
                    <div className="dm-section vm-section-spaced">
                      <div className="dm-section-label">Alasan Penolakan / Catatan untuk Mahasiswa *</div>
                      <textarea
                        className="dm-textarea"
                        placeholder="Tuliskan alasan penolakan secara jelas agar mahasiswa dapat memperbaiki dokumen..."
                        value={catatan}
                        onChange={(e) => {
                          setCatatan(e.target.value);
                          setValidationError('');
                        }}
                        rows={4}
                      />
                    </div>
                    <div className="dm-section">
                      <div className="dm-section-label">Batas Waktu Perbaikan</div>
                      <input
                        type="date"
                        className="dm-input"
                        value={isEdit}
                        onChange={(e) => setIsEdit(e.target.value)}
                      />
                      <p className="vm-reject-date-hint">
                        Berikan tenggat waktu bagi mahasiswa untuk merevisi berkas mereka.
                      </p>
                    </div>
                  </>
                )}
              </motion.div>
            )}
          </div>

          {/* FOOTER */}
          <div className="vm-footer">
            {step === 1 ? (
              <>
                <button type="button" onClick={onClose} className="vm-btn-secondary">
                  Batal
                </button>
                <button type="button" onClick={() => setStep(2)} className="vm-btn-primary">
                  Lanjut: Verifikasi
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setStep(1)} className="vm-btn-secondary">
                  Kembali
                </button>
                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    className={activeTab === 'reject' ? 'vm-btn-danger' : 'vm-btn-success'}
                  >
                    {activeTab === 'reject' ? 'Tolak Pengajuan' : 'Setujui & Kirim'}
                  </button>
                )}
                {isReadOnly && (
                  <button type="button" onClick={onClose} className="vm-btn-success">
                    Tutup
                  </button>
                )}
              </>
            )}
          </div>
        </motion.div>
      </div>

      {selectedPreview && (
        <div className="vm-preview-overlay" onClick={closePreview}>
          <motion.div
            className="vm-preview-box"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="vm-preview-header">
              <h4 className="vm-preview-title">{selectedPreview.name}</h4>
              <button type="button" onClick={closePreview} className="vm-preview-close">
                <X size={20} />
              </button>
            </div>
            <div className="vm-preview-content">
              {selectedPreview.type === 'pdf' ? (
                <iframe
                  src={selectedPreview.url}
                  title={selectedPreview.name}
                  className="vm-preview-iframe"
                />
              ) : (
                <img
                  src={selectedPreview.url}
                  alt={selectedPreview.name}
                  className="vm-preview-image"
                />
              )}
            </div>
          </motion.div>
        </div>
      )}
    </>
  );
};

export default VerifikasiModal;