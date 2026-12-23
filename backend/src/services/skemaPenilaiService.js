import prisma from "../config/prisma.js";

/**
 * Mendapatkan daftar Skema Penilai dengan filter, sorting, dan pagination
 */
export const getSkemaPenilais = async ({
  search,
  studyProgramId,
  skemaPenilaianProdiId,
  sortBy = "createdAt",
  sortOrder = "asc",
  skip,
  take,
}) => {
  const where = { deletedAt: null };

  if (skemaPenilaianProdiId) {
    where.skemaPenilaianProdiId = skemaPenilaianProdiId;
  }
  if (studyProgramId) {
    where.skemaPenilaianProdi = {
      deletedAt: null,
      studyProgramId,
    };
  }

  const searchTerm = (search || "").trim();
  if (searchTerm) {
    where.OR = [
      { peran: { contains: searchTerm, mode: "insensitive" } },
    ];
  }

  const orderDirection =
    (sortOrder || "asc").toLowerCase() === "desc" ? "desc" : "asc";
  const sortField = (sortBy || "createdAt").trim();

  let orderBy = { createdAt: orderDirection };
  if (sortField === "peran") {
    orderBy = { peran: orderDirection };
  } else if (sortField === "bobot") {
    orderBy = { bobot: orderDirection };
  } else if (sortField === "createdAt") {
    orderBy = { createdAt: orderDirection };
  }

  const [total, skemaList] = await Promise.all([
    prisma.skemaPenilaiProdi.count({ where }),
    prisma.skemaPenilaiProdi.findMany({
      where,
      skip,
      take,
      include: {
        skemaPenilaianProdi: {
          include: { studyProgram: true },
        },
      },
      orderBy,
    }),
  ]);

  return { total, skemaList };
};

/**
 * Mendapatkan data Skema Penilai berdasarkan ID
 */
export const getSkemaPenilaiById = async (id) => {
  const skema = await prisma.skemaPenilaiProdi.findUnique({
    where: { id },
    include: {
      skemaPenilaianProdi: {
        include: { studyProgram: true },
      },
    },
  });

  if (!skema || skema.deletedAt) {
    const error = new Error("Skema Penilai tidak ditemukan");
    error.statusCode = 404;
    throw error;
  }

  return skema;
};

/**
 * Membuat data Skema Penilai baru
 */
export const createSkemaPenilai = async ({
  peran,
  bobot,
  skemaPenilaianProdiId,
}) => {
  const skemaPenilaian = await prisma.skemaPenilaianProdi.findUnique({
    where: { id: skemaPenilaianProdiId },
  });

  if (!skemaPenilaian || skemaPenilaian.deletedAt) {
    const error = new Error("Skema Penilaian Prodi tidak ditemukan");
    error.statusCode = 404;
    throw error;
  }

  const skema = await prisma.skemaPenilaiProdi.create({
    data: {
      peran,
      bobot: typeof bobot === "number" ? bobot : parseFloat(bobot),
      skemaPenilaianProdiId,
    },
    include: {
      skemaPenilaianProdi: {
        include: { studyProgram: true },
      },
    },
  });

  return skema;
};

/**
 * Memperbarui data Skema Penilai
 */
export const updateSkemaPenilai = async (id, { peran, bobot }) => {
  const existingSkema = await prisma.skemaPenilaiProdi.findUnique({
    where: { id },
  });

  if (!existingSkema || existingSkema.deletedAt) {
    const error = new Error("Skema Penilai tidak ditemukan");
    error.statusCode = 404;
    throw error;
  }

  const updatedSkema = await prisma.skemaPenilaiProdi.update({
    where: { id },
    data: {
      peran: peran !== undefined ? peran : existingSkema.peran,
      bobot:
        bobot !== undefined
          ? typeof bobot === "number"
            ? bobot
            : parseFloat(bobot)
          : existingSkema.bobot,
    },
  });

  return updatedSkema;
};

/**
 * Menghapus data Skema Penilai (soft delete)
 */
export const deleteSkemaPenilai = async (id) => {
  const existingSkema = await prisma.skemaPenilaiProdi.findUnique({
    where: { id },
  });

  if (!existingSkema || existingSkema.deletedAt) {
    const error = new Error("Skema Penilai tidak ditemukan");
    error.statusCode = 404;
    throw error;
  }

  await prisma.skemaPenilaiProdi.update({
    where: { id },
    data: { deletedAt: new Date() },
  });
};
