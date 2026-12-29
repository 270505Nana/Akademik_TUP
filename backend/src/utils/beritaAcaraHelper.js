import prisma from "../config/prisma.js";

/**
 * Mencari periode pelaksanaan sidang yang aktif (isOpen: true) atau yang terakhir aktif
 */
export const getActiveOrLatestPelaksanaanSidangPeriod = async () => {
  const active = await prisma.sidangPeriod.findFirst({
    where: {
      category: "pelaksanaan",
      isOpen: true,
      deletedAt: null,
    },
    orderBy: { updatedAt: "desc" },
  });

  if (active) return active;

  return await prisma.sidangPeriod.findFirst({
    where: {
      category: "pelaksanaan",
      deletedAt: null,
    },
    orderBy: { endDate: "desc" },
  });
};

const PASSED_KETERANGAN_LULUS = new Set(["lulus", "lulus bersyarat"]);

const isPassedKeterangan = (keteranganLulus) =>
  PASSED_KETERANGAN_LULUS.has(
    String(keteranganLulus || "")
      .trim()
      .toLowerCase(),
  );

/**
 * Mengambil Berita Acara Sidang Tugas Akhir terbaru yang sudah dipublikasikan milik mahasiswa.
 */
export const getLatestPublishedBeritaAcaraByMahasiswa = async (
  mahasiswaId,
  excludeSidangRegistrationId = null,
) => {
  if (!mahasiswaId) return null;

  return await prisma.beritaAcaraSidangTugasAkhir.findFirst({
    where: {
      deletedAt: null,
      isPublish: { not: null },
      ...(excludeSidangRegistrationId
        ? { sidangRegistrationId: { not: excludeSidangRegistrationId } }
        : {}),
      sidangRegistration: {
        mahasiswaId,
        deletedAt: null,
      },
    },
    orderBy: [{ isPublish: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      keteranganLulus: true,
      isPublish: true,
      sidangRegistrationId: true,
    },
  });
};

/**
 * Memastikan mahasiswa belum dinyatakan lulus/lulus bersyarat pada berita acara yang dipublikasikan
 * sebelum membuat atau mengirim pendaftaran sidang baru.
 */
export const assertCanRegisterSidang = async (
  mahasiswaId,
  excludeSidangRegistrationId = null,
) => {
  if (!mahasiswaId) return;

  const latestPublished = await getLatestPublishedBeritaAcaraByMahasiswa(
    mahasiswaId,
    excludeSidangRegistrationId,
  );

  if (latestPublished && isPassedKeterangan(latestPublished.keteranganLulus)) {
    const error = new Error(
      "Mahasiswa sudah dinyatakan lulus sidang tugas akhir dan tidak dapat membuat pendaftaran sidang baru. Silakan lanjutkan ke tahap yudisium.",
    );
    error.statusCode = 400;
    throw error;
  }
};

/**
 * Memastikan mahasiswa sudah memiliki berita acara sidang yang dipublikasikan
 * dengan status Lulus atau Lulus Bersyarat sebelum mendaftar yudisium.
 */
export const assertCanRegisterYudisium = async (mahasiswaId) => {
  if (!mahasiswaId) return;

  const latestPublished =
    await getLatestPublishedBeritaAcaraByMahasiswa(mahasiswaId);

  if (!latestPublished) {
    const error = new Error(
      "Mahasiswa belum memiliki berita acara sidang tugas akhir yang dipublikasikan sehingga belum dapat mendaftar yudisium.",
    );
    error.statusCode = 400;
    throw error;
  }

  if (!isPassedKeterangan(latestPublished.keteranganLulus)) {
    const error = new Error(
      "Mahasiswa dinyatakan tidak lulus sidang tugas akhir sehingga tidak dapat mendaftar yudisium.",
    );
    error.statusCode = 400;
    throw error;
  }
};
