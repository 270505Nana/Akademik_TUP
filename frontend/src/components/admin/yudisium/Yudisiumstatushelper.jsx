/**
 * Yudisiumstatushelper.js
 *
 * Alur status (dari sudut pandang admin):
 *   DALAM_PROSES
 *     ↓ (admin set revisi → response.isEdit = timestamp, registration.isDraft = true)
 *   PERLU_REVISI          (isDraft=true, isEdit not null, submittedAt null)
 *     ↓ (mahasiswa resubmit → BE clear isEdit jadi null, submittedAt terisi, isDraft = false)
 *   REVISI_DIPERBARUI     (submittedAt not null, isEdit sudah di-clear BE)
 *     ↓ (admin approve semua dok → yudisiumPeriodId terisi di registration)
 *   SIAP_YUDISIUM         (yudisiumPeriod.isOpen === true)
 *   PENDAFTARAN_DITERIMA  (yudisiumPeriod.isOpen === false)
 */

export const STATUS_YUDISIUM = {
  BELUM_DAFTAR         : 'belum-daftar',
  PROSES_REGISTRASI    : 'proses-registrasi',
  DALAM_PROSES         : 'dalam-proses',
  PERLU_REVISI         : 'perlu-revisi',
  REVISI_DIPERBARUI    : 'revisi-diperbarui',
  MENUNGGU_SIDANG      : 'menunggu-sidang-yudisium',
  SIAP_YUDISIUM        : 'siap-yudisium',
  PENDAFTARAN_DITERIMA : 'pendaftaran-diterima',
};

export const YUDISIUM_STATUS_CONFIG = {
  [STATUS_YUDISIUM.BELUM_DAFTAR]: {
    label       : 'Belum Daftar',
    badgeBg     : '#F1F5F9',
    badgeColor  : '#475569',
    borderColor : '#CBD5E1',
  },
  [STATUS_YUDISIUM.PROSES_REGISTRASI]: {
    label       : 'Proses Registrasi',
    badgeBg     : '#EFF6FF',
    badgeColor  : '#1D4ED8',
    borderColor : '#BFDBFE',
  },
  [STATUS_YUDISIUM.DALAM_PROSES]: {
    label       : 'Dalam Proses',
    badgeBg     : '#FEF3C7',
    badgeColor  : '#92400E',
    borderColor : '#FDE68A',
  },
  [STATUS_YUDISIUM.PERLU_REVISI]: {
    label       : 'Perlu Revisi',
    badgeBg     : '#FEF2F2',
    badgeColor  : '#991B1B',
    borderColor : '#FECACA',
  },
  [STATUS_YUDISIUM.REVISI_DIPERBARUI]: {
    label       : 'Revisi Diperbarui',
    badgeBg     : '#F0FDF4',
    badgeColor  : '#166534',
    borderColor : '#BBF7D0',
  },
  [STATUS_YUDISIUM.MENUNGGU_SIDANG]: {
    label       : 'Menunggu Sidang Yudisium',
    badgeBg     : '#EFF6FF',
    badgeColor  : '#1D4ED8',
    borderColor : '#BFDBFE',
  },
  [STATUS_YUDISIUM.SIAP_YUDISIUM]: {
    label       : 'Hasil Sidang Ditetapkan',
    badgeBg     : '#DCFCE7',
    badgeColor  : '#166534',
    borderColor : '#86EFAC',
  },
  [STATUS_YUDISIUM.PENDAFTARAN_DITERIMA]: {
    label       : 'Pendaftaran Diterima',
    badgeBg     : '#EDE9FE',
    badgeColor  : '#5B21B6',
    borderColor : '#DDD6FE',
  },
};

export const determineYudisiumStatus = (registration, response, period) => {
  if (!registration) return STATUS_YUDISIUM.BELUM_DAFTAR;

  const isEdit = registration.isEdit !== undefined && registration.isEdit !== null
    ? registration.isEdit
    : (response ? response.isEdit : null);

  if (registration.isDraft && !isEdit) return STATUS_YUDISIUM.PROSES_REGISTRASI;

  if (!registration.isDraft && !isEdit && !registration.yudisiumPeriodId) return STATUS_YUDISIUM.DALAM_PROSES;

  if (isEdit !== null && isEdit !== undefined) {
    return STATUS_YUDISIUM.PERLU_REVISI;
  }

  if (registration.yudisiumPeriodId && period) {
    const now       = new Date();
    const startDate = new Date(period.startDate);
    const endDate   = new Date(period.endDate);
    const isActive  = now >= startDate && now <= endDate;
    return isActive
      ? STATUS_YUDISIUM.SIAP_YUDISIUM
      : STATUS_YUDISIUM.PENDAFTARAN_DITERIMA;
  }

  if (registration.submittedAt && isEdit) return STATUS_YUDISIUM.REVISI_DIPERBARUI;

  return STATUS_YUDISIUM.DALAM_PROSES;
};

const isFilled = (v) => v !== undefined && v !== null && String(v).trim() !== '';

/** Siap Yudisium = skema final, periode & predikat sudah terisi. */
export const isSiapYudisium = (registration) =>
  Boolean(registration)
  && isFilled(registration.yudisiumPeriodId)
  && isFilled(registration.predikatYudisium ?? registration.predikat)
  && isFilled(registration.pengajuanCumlaudeFinal);

/**
 * Status halaman admin dari field `status` BE:
 * Dalam Proses → DALAM_PROSES, Perlu Revisi → PERLU_REVISI, Revisi Diajukan → REVISI_DIPERBARUI,
 * Menunggu Sidang Yudisium / Hasil Sidang Ditetapkan → MENUNGGU_SIDANG (SIAP_YUDISIUM bila data final lengkap).
 * Data lama tanpa `status` memakai determineYudisiumStatus.
 */
export const determineAdminYudisiumStatus = (registration, period) => {
  if (!registration) return STATUS_YUDISIUM.BELUM_DAFTAR;

  const beStatus = (registration.status || '').trim().toLowerCase();

  switch (beStatus) {
    case 'dalam proses':
      return STATUS_YUDISIUM.DALAM_PROSES;
    case 'perlu revisi':
      return STATUS_YUDISIUM.PERLU_REVISI;
    case 'revisi diajukan':
      return STATUS_YUDISIUM.REVISI_DIPERBARUI;
    case 'hasil sidang ditetapkan':
      // Hasil finalisasi BE
      return STATUS_YUDISIUM.SIAP_YUDISIUM;
    case 'menunggu sidang yudisium':
    case 'siap yudisium':
      return isSiapYudisium(registration) ? STATUS_YUDISIUM.SIAP_YUDISIUM : STATUS_YUDISIUM.MENUNGGU_SIDANG;
    default: {
      const legacy = determineYudisiumStatus(registration, null, period);
      if (legacy === STATUS_YUDISIUM.SIAP_YUDISIUM || legacy === STATUS_YUDISIUM.PENDAFTARAN_DITERIMA) {
        return isSiapYudisium(registration) ? STATUS_YUDISIUM.SIAP_YUDISIUM : STATUS_YUDISIUM.MENUNGGU_SIDANG;
      }
      return legacy;
    }
  }
};

/** Peta id periode pendaftaran -> periode pelaksanaan pasangannya. */
export const buildPelaksanaanByPendaftaranMap = (list = []) => {
  const map = {};
  (Array.isArray(list) ? list : []).forEach((item) => {
    if (item?.pendaftaran?.id && item?.pelaksanaan?.id) map[item.pendaftaran.id] = item.pelaksanaan;
  });
  return map;
};

/** Periode pelaksanaan registrasi: dari yudisiumPeriodId, jika kosong dari pasangan periode pendaftaran. */
export const getPelaksanaanPeriodOfRegistration = (registration, pelaksanaanByPendaftaran = {}, periodById = {}) => {
  if (!registration) return null;
  if (registration.yudisiumPeriodId) {
    return periodById[registration.yudisiumPeriodId] ?? registration.yudisiumPeriod ?? null;
  }
  const regPeriodId = registration.yudisiumRegistrationPeriodId ?? registration.yudisiumRegistrationPeriod?.id;
  return regPeriodId ? (pelaksanaanByPendaftaran[regPeriodId] ?? null) : null;
};

/** Status yang sudah diverifikasi admin (modal read-only). */
export const VERIFIED_YUDISIUM_STATUSES = [
  STATUS_YUDISIUM.MENUNGGU_SIDANG,
  STATUS_YUDISIUM.SIAP_YUDISIUM,
  STATUS_YUDISIUM.PENDAFTARAN_DITERIMA,
];