export const BACKEND_STATUS_SK = {
  DRAFT                : 'Draft',
  MENUNGGU_PERSETUJUAN : 'Menunggu Persetujuan',
  PERLU_REVISI         : 'Perlu Revisi',
  DITOLAK              : 'Ditolak',
  DISETUJUI            : 'Disetujui',
};

export const STATUS_SK = {
  DALAM_PROSES : 'dalam-proses',
  BELUM_TERBIT : 'belum-terbit',
  DITOLAK      : 'ditolak',
  SUDAH_TERBIT : 'sudah-terbit',
  EXPIRED      : 'expired',
  DRAFT        : 'draft',
};

export const SKTA_CATEGORY = {
  PERMOHONAN_BARU            : 'Permohonan Baru',
  PERPANJANGAN_SK            : 'Perpanjangan SK',
  PERUBAHAN_JUDUL            : 'Perubahan Judul',
  PERUBAHAN_DOSEN_PEMBIMBING : 'Perubahan Dosen Pembimbing',
  PERUBAHAN_JUDUL_DAN_DOSEN  : 'Perubahan Judul dan Dosen Pembimbing',
};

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

export const determineStatus = (permohonan) => {
  if (!permohonan) return STATUS_SK.DALAM_PROSES;

  const beStatus = permohonan.status;

  if (beStatus === BACKEND_STATUS_SK.DRAFT) {
    return STATUS_SK.DRAFT;
  }

  if (beStatus === BACKEND_STATUS_SK.MENUNGGU_PERSETUJUAN) {
    return STATUS_SK.DALAM_PROSES;
  }

  if (beStatus === BACKEND_STATUS_SK.PERLU_REVISI) {
    return STATUS_SK.BELUM_TERBIT;
  }

  if (beStatus === BACKEND_STATUS_SK.DITOLAK) {
    return STATUS_SK.DITOLAK;
  }

  if (beStatus === BACKEND_STATUS_SK.DISETUJUI) {
    return STATUS_SK.SUDAH_TERBIT;
  }

  if (permohonan.sktaUploadPath || permohonan.sktaDownloadUrl) {
    return STATUS_SK.SUDAH_TERBIT;
  }

  if (permohonan.isDraft) {
    if (permohonan.isEdit || permohonan.wasRejectedBefore) {
      return STATUS_SK.BELUM_TERBIT;
    }
    return STATUS_SK.DRAFT;
  }

  if (permohonan.wasRejectedBefore && (!permohonan.isEdit || new Date(permohonan.isEdit) <= new Date())) {
    return STATUS_SK.DITOLAK;
  }

  return STATUS_SK.DALAM_PROSES;
};

export const determineSkStatus = (permohonan) => {
  const baseStatus = determineStatus(permohonan);

  if (baseStatus === STATUS_SK.SUDAH_TERBIT && permohonan?.expDate) {
    const exp = new Date(permohonan.expDate);
    exp.setHours(23, 59, 59, 999);
    if (exp < new Date()) return STATUS_SK.EXPIRED;
  }

  return baseStatus;
};

export const isSkEditable = (status, permohonan = null) => {
  if (status === STATUS_SK.DITOLAK) return false;
  if (status === STATUS_SK.EXPIRED) return true;
  if (status === STATUS_SK.BELUM_TERBIT) {
    if (!permohonan?.isEdit) return false;
    const deadline = new Date(permohonan.isEdit);
    deadline.setHours(23, 59, 59, 999);
    return deadline > new Date();
  }
  if (status === STATUS_SK.DRAFT) return true;
  return false;
};

const MAIN_PAGE_CATEGORIES = [SKTA_CATEGORY.PERMOHONAN_BARU, SKTA_CATEGORY.PERPANJANGAN_SK];

export const getSubmissionMode = (permohonan) => {
  if (!permohonan) return 'create-baru';

  const status = determineSkStatus(permohonan);

  if (status === STATUS_SK.EXPIRED) return 'create-perpanjangan';
  if (!MAIN_PAGE_CATEGORIES.includes(permohonan.category)) return 'blocked';

  if (status === STATUS_SK.BELUM_TERBIT || status === STATUS_SK.DITOLAK) return 'patch-revisi';

  return 'blocked';
};

export const getSkFileUrl = (permohonan) => {
  if (!permohonan) return null;
  if (permohonan.sktaDownloadUrl) return permohonan.sktaDownloadUrl;
  if (Array.isArray(permohonan.sktaResponseUploads) && permohonan.sktaResponseUploads.length > 0) {
    return permohonan.sktaResponseUploads[0].downloadUrl ?? null;
  }
  return null;
};

export const isMainPageCategory = (permohonan) => {
  if (!permohonan) return true;
  return MAIN_PAGE_CATEGORIES.includes(permohonan.category);
};