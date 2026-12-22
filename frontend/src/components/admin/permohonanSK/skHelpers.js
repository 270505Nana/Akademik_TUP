/**
 * Menentukan status SK untuk sisi ADMIN.
 * Model: PermohonanSkta (single-table, sama persis dengan yang dipakai sisi mahasiswa).
 *
 * - "dalam-proses"    : belum ada keputusan admin sama sekali, ATAU mahasiswa baru
 *                       resubmit setelah ditolak (lihat catatan wasRejectedBefore di bawah)
 * - "mengirim-revisi" : admin pernah menolak (wasRejectedBefore) DAN mahasiswa sudah
 *                       resubmit (message/isEdit sudah ke-clear oleh BE saat resubmit)
 * - "belum-terbit"    : admin baru saja menolak, mahasiswa BELUM resubmit
 *                       (message dan/atau isEdit masih ada isinya)
 * - "sudah-terbit"    : hasTakenLanguageTest && hasUploadedFinalProposal && ada file SK
 *
 * CATATAN PENTING soal "mengirim-revisi":
 * BE (updatePermohonanSkta) meng-null-kan `message` dan `isEdit` begitu mahasiswa
 * resubmit — sehingga sinyal "ini bekas revisi" hilang kalau hanya mengandalkan
 * kedua field itu. Field `wasRejectedBefore` (boolean) DIBUTUHKAN dari BE untuk
 * mempertahankan sinyal itu: di-set true saat reject, TIDAK di-reset saat resubmit.
 * Selama field itu belum ada di response BE (masih `undefined`), status akan selalu
 * jatuh ke "dalam-proses" biasa untuk kasus resubmit — begitu BE mengirim field ini,
 * behavior "mengirim-revisi" otomatis aktif tanpa perlu ubah kode di sini lagi.
 */
import { BACKEND_STATUS_SK } from '../../common/Skstatushelper';

export const ALUR_STEPS = [
  'Data diproses di I-Gracias untuk pengecekan nomor SK',
  'Unduh SK dari I-Gracias',
  'Berikan kop surat resmi',
  'Unggah ulang SK final ke SIMTA',
];

export const unwrapResponse = (raw) => {
  if (!raw) return null;
  if (raw.data && typeof raw.data === 'object' && !Array.isArray(raw.data)) {
    return raw.data;
  }
  return raw;
};

const isExpDatePassed = (expDate) => {
  if (!expDate) return false;
  const exp = new Date(expDate);
  exp.setHours(23, 59, 59, 999);
  return exp < new Date();
};

export const determineStatus = (permohonan) => {
  if (!permohonan) return 'menunggu-persetujuan';

  const beStatus = permohonan.status;

  if (beStatus === BACKEND_STATUS_SK.DISETUJUI) {
    return isExpDatePassed(permohonan.expDate) ? 'kedaluwarsa' : 'disetujui';
  }

  if (beStatus === BACKEND_STATUS_SK.PERLU_REVISI) {
    return 'perlu-revisi';
  }

  if (beStatus === BACKEND_STATUS_SK.DITOLAK) {
    return 'ditolak';
  }

  if (beStatus === BACKEND_STATUS_SK.MENUNGGU_PERSETUJUAN) {
    return permohonan.wasRejectedBefore === true ? 'mengirim-revisi' : 'menunggu-persetujuan';
  }

  if (beStatus === BACKEND_STATUS_SK.DRAFT) {
    return 'draft';
  }

  const hasFile = Boolean(permohonan.sktaUploadPath || permohonan.sktaDownloadUrl);
  if (hasFile) {
    return isExpDatePassed(permohonan.expDate) ? 'kedaluwarsa' : 'disetujui';
  }

  if (permohonan.isDraft && (permohonan.isEdit || permohonan.wasRejectedBefore)) {
    return 'perlu-revisi';
  }

  if (permohonan.wasRejectedBefore && (!permohonan.isEdit || new Date(permohonan.isEdit) <= new Date())) {
    return 'ditolak';
  }

  if (permohonan.wasRejectedBefore === true) {
    return 'mengirim-revisi';
  }

  return 'menunggu-persetujuan';
};

export const isIssuedStatus = (status) => {
  return status === 'disetujui' || status === 'kedaluwarsa';
};

export const getSkUploadId = (skUploads = []) => {
  if (!Array.isArray(skUploads) || skUploads.length === 0) return null;
  const sorted = [...skUploads].sort(
    (a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime()
  );
  return sorted[0]?.id || null;
};