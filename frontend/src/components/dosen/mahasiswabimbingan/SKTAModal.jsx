import React, { useState, useEffect, useRef } from 'react';
import { FileText, X, AlertCircle, Loader, Download } from 'lucide-react';
import { motion } from 'motion/react';
import api from '../../../service/api';
import { generateDokumenValidasiBlob } from '../../admin/permohonanSK/Dokumenvalidasipdf';
import Telulogo from '../../../assets/logo-telkom.png';

const SKTAModal = ({ student, onClose }) => {
  const [pdfBlobUrl, setPdfBlobUrl] = useState(null);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [errorPdf, setErrorPdf] = useState(null);

  const mhs = student?.mahasiswa || {};
  const studentName = mhs.name || 'Mahasiswa';
  const studentNim = mhs.nim || '-';
  const prodiName = mhs.studyProgram?.name || '-';
  const hasSkta = Boolean(student?.sktaDownloadUrl);
  const isExpired = student?.status === 'Kadaluarsa' || student?.statusSk === 'Kadaluarsa';

  const pdfBlobUrlRef = useRef(null);

  useEffect(() => {
    if (pdfBlobUrlRef.current) {
      URL.revokeObjectURL(pdfBlobUrlRef.current);
      pdfBlobUrlRef.current = null;
    }

    if (!student || !hasSkta) {
      setPdfBlobUrl(null);
      setLoadingPdf(false);
      setErrorPdf(null);
      return undefined;
    }

    let isMounted = true;
    let localUrl = null;
    setLoadingPdf(true);
    setErrorPdf(null);

    const loadPdfDoc = async () => {
      try {
        if (student.sktaDownloadUrl) {
          const response = await api.get(student.sktaDownloadUrl, {
            responseType: 'blob',
          });
          if (isMounted) {
            localUrl = URL.createObjectURL(response.data);
            pdfBlobUrlRef.current = localUrl;
            setPdfBlobUrl(localUrl);
          }
          return;
        }

        const payloadData = {
          nim: studentNim,
          namaMahasiswa: studentName,
          programStudi: prodiName,
          judulTAId: student.judulTugasAkhirIndonesia || '-',
          judulTAEn: student.judulTugasAkhirInggris || student.judulTugasAkhirIndonesia || '-',
          dosenPembimbing1: '-',
          dosenPembimbing2: '-',
          tanggalBerlakuSK: student.createdAt || new Date().toISOString(),
          tanggalBerakhirSK: null,
          statusAktif: 'AKTIF',
          logoUrl: Telulogo,
        };

        const blob = await generateDokumenValidasiBlob(payloadData);
        if (isMounted) {
          localUrl = URL.createObjectURL(blob);
          pdfBlobUrlRef.current = localUrl;
          setPdfBlobUrl(localUrl);
        }
      } catch {
        if (isMounted) setErrorPdf('Gagal memuat dokumen PDF SK TA.');
      } finally {
        if (isMounted) setLoadingPdf(false);
      }
    };

    loadPdfDoc();

    return () => {
      isMounted = false;
      if (localUrl) {
        URL.revokeObjectURL(localUrl);
        if (pdfBlobUrlRef.current === localUrl) {
          pdfBlobUrlRef.current = null;
        }
      }
    };
  }, [student, hasSkta, studentName, studentNim, prodiName]);

  if (!student) return null;

  const handleDownload = () => {
    if (!pdfBlobUrl) return;
    const cleanNim = studentNim.replace(/[/\\?%*:|"<>]/g, '').trim();
    const cleanName = studentName.replace(/[/\\?%*:|"<>]/g, '').trim();
    const a = document.createElement('a');
    a.href = pdfBlobUrl;
    a.download = `SKTA_${cleanNim}_${cleanName}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="mb-modal-overlay" onClick={onClose}>
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 10 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 10 }}
        onClick={(e) => e.stopPropagation()}
        className={`mb-modal-content ${hasSkta ? 'is-terbit' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Surat Keputusan Tugas Akhir"
      >
        <div className="mb-modal-header">
          <div className="mb-modal-header-left">
            <div className="mb-modal-icon-badge">
              <FileText size={18} />
            </div>
            <div>
              <h3 className="mb-modal-title">Surat Keputusan Tugas Akhir</h3>
              <p className="mb-modal-sub">
                {studentName} • NIM: {studentNim} • {prodiName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="mb-modal-close-btn"
            title="Tutup Modal"
            aria-label="Tutup modal"
          >
            <X size={16} />
          </button>
        </div>

        <div className={`mb-modal-body-pdf${!hasSkta ? ' is-unreleased' : ''}`}>
          {hasSkta ? (
            loadingPdf ? (
              <div className="mb-pdf-loading-wrap">
                <Loader size={28} className="mb-spinner mb-pdf-loading-icon" />
                <span className="mb-pdf-loading-text">Memuat Dokumen SK TA...</span>
              </div>
            ) : errorPdf ? (
              <div className="mb-pdf-error-wrap">
                <AlertCircle size={32} className="mb-pdf-error-icon" />
                <span className="mb-pdf-error-text">{errorPdf}</span>
              </div>
            ) : pdfBlobUrl ? (
              <>
                {isExpired && (
                  <div className="mb-pdf-expired-banner">
                    <AlertCircle size={15} />
                    <span>SK TA ini sudah kadaluarsa (masa berlaku telah berakhir).</span>
                  </div>
                )}
                <iframe
                  src={pdfBlobUrl}
                  title={`SK TA - ${studentName}`}
                  className="mb-pdf-iframe"
                />
              </>
            ) : null
          ) : (
            <div className="mb-pdf-unreleased-wrap">
              <div className="mb-pdf-unreleased-icon">
                <AlertCircle size={24} />
              </div>
              <h4 className="mb-pdf-unreleased-title">Dokumen SK TA belum tersedia</h4>
              <p className="mb-pdf-unreleased-desc">
                Mahasiswa <strong>{studentName}</strong> belum memiliki SK Tugas Akhir yang diterbitkan oleh bagian Akademik.
              </p>
            </div>
          )}
        </div>

        <div className="mb-modal-footer">
          <button type="button" onClick={onClose} className="mb-modal-btn-close">
            Tutup
          </button>
          {hasSkta && pdfBlobUrl && (
            <button type="button" onClick={handleDownload} className="mb-modal-btn-download">
              <Download size={13} />
              <span>Unduh</span>
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default SKTAModal;