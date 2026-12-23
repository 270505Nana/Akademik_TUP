import prisma from "../config/prisma.js";

const throwError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const assertStudyProgramWriteAccess = (studyProgramId, access) => {
  if (access.isRestrictedKaprodi) {
    if (!access.studyProgramId || studyProgramId !== access.studyProgramId) {
      throwError(
        403,
        "Access denied. Ketua Prodi hanya dapat mengelola skema penilaian untuk program studinya sendiri.",
      );
    }
  } else if (access.isRestrictedKetuaKK) {
    if (!access.allowedStudyProgramIds.includes(studyProgramId)) {
      throwError(
        403,
        "Access denied. Ketua KK hanya dapat mengelola skema penilaian untuk program studi yang terhubung dengan kelompok keahliannya.",
      );
    }
  } else if (!access.isFullAccess) {
    throwError(
      403,
      "Access denied. Hanya Admin, Ketua KK, atau Ketua Prodi yang dapat mengakses.",
    );
  }
};

const assertStudyProgramReadAccess = (studyProgramId, access) => {
  if (access.isRestrictedKaprodi) {
    if (!access.studyProgramId) {
      throwError(
        403,
        "Access denied. Akun Ketua Prodi belum terasosiasi dengan Program Studi manapun.",
      );
    }
    if (studyProgramId && studyProgramId !== access.studyProgramId) {
      throwError(
        403,
        "Access denied. Ketua Prodi hanya dapat mengakses data untuk program studinya sendiri.",
      );
    }
  } else if (access.isRestrictedKetuaKK) {
    if (access.allowedStudyProgramIds.length === 0) {
      throwError(
        403,
        "Access denied. Kelompok Keahlian akun Ketua KK belum terhubung dengan Program Studi manapun.",
      );
    }
    if (
      studyProgramId &&
      !access.allowedStudyProgramIds.includes(studyProgramId)
    ) {
      throwError(
        403,
        "Access denied. Ketua KK hanya dapat mengakses data untuk program studi yang terhubung dengan kelompok keahliannya.",
      );
    }
  }
};

const formatSkemaPenilaian = (item) => ({
  id: item.id,
  skemaSidang: item.skemaSidang,
  isActive: item.isActive,
  studyProgramId: item.studyProgramId,
  studyProgram: item.studyProgram
    ? {
        id: item.studyProgram.id,
        name: item.studyProgram.name,
      }
    : undefined,
  createdAt: item.createdAt,
  updatedAt: item.updatedAt,
});

export const getSkemaPenilaians = async (
  { search, studyProgramId, skemaSidang, isActive, sort = "newest", skip, take },
  access,
) => {
  assertStudyProgramReadAccess(studyProgramId, access);

  const where = { deletedAt: null };

  if (access.isRestrictedKaprodi) {
    where.studyProgramId = access.studyProgramId;
  } else if (access.isRestrictedKetuaKK) {
    where.studyProgramId = studyProgramId
      ? studyProgramId
      : { in: access.allowedStudyProgramIds };
  } else if (studyProgramId) {
    where.studyProgramId = studyProgramId;
  }

  if (skemaSidang) {
    where.skemaSidang = { equals: skemaSidang.trim(), mode: "insensitive" };
  }

  if (typeof isActive === "boolean") {
    where.isActive = isActive;
  }

  const searchTerm = (search || "").trim();
  if (searchTerm) {
    where.skemaSidang = { contains: searchTerm, mode: "insensitive" };
  }

  const orderBy = { createdAt: sort === "oldest" ? "asc" : "desc" };

  const [total, items] = await Promise.all([
    prisma.skemaPenilaianProdi.count({ where }),
    prisma.skemaPenilaianProdi.findMany({
      where,
      skip,
      take,
      include: {
        studyProgram: {
          select: { id: true, name: true },
        },
      },
      orderBy,
    }),
  ]);

  return { total, items: items.map(formatSkemaPenilaian) };
};

export const getSkemaPenilaianById = async (id, access) => {
  const item = await prisma.skemaPenilaianProdi.findFirst({
    where: { id, deletedAt: null },
    include: {
      studyProgram: {
        select: { id: true, name: true },
      },
    },
  });

  if (!item) {
    throwError(404, "Skema penilaian tidak ditemukan");
  }

  assertStudyProgramReadAccess(item.studyProgramId, access);

  return formatSkemaPenilaian(item);
};

export const createSkemaPenilaian = async (
  { skemaSidang, isActive = false, studyProgramId },
  access,
) => {
  assertStudyProgramWriteAccess(studyProgramId, access);

  const studyProgram = await prisma.studyProgram.findFirst({
    where: { id: studyProgramId, deletedAt: null },
  });
  if (!studyProgram) {
    throwError(404, "Program Studi tidak ditemukan");
  }

  const existing = await prisma.skemaPenilaianProdi.findUnique({
    where: {
      studyProgramId_skemaSidang: {
        studyProgramId,
        skemaSidang,
      },
    },
  });

  if (existing && !existing.deletedAt) {
    throwError(
      409,
      `Skema penilaian untuk skema sidang '${skemaSidang}' pada Program Studi ini sudah ada`,
    );
  }

  if (existing && existing.deletedAt) {
    const restored = await prisma.skemaPenilaianProdi.update({
      where: { id: existing.id },
      data: {
        deletedAt: null,
        isActive: Boolean(isActive),
      },
      include: {
        studyProgram: {
          select: { id: true, name: true },
        },
      },
    });
    return formatSkemaPenilaian(restored);
  }

  const created = await prisma.skemaPenilaianProdi.create({
    data: {
      skemaSidang,
      isActive: Boolean(isActive),
      studyProgramId,
    },
    include: {
      studyProgram: {
        select: { id: true, name: true },
      },
    },
  });

  return formatSkemaPenilaian(created);
};

export const updateSkemaPenilaian = async (
  id,
  { skemaSidang, isActive },
  access,
) => {
  const existing = await prisma.skemaPenilaianProdi.findFirst({
    where: { id, deletedAt: null },
  });
  if (!existing) {
    throwError(404, "Skema penilaian tidak ditemukan");
  }

  assertStudyProgramWriteAccess(existing.studyProgramId, access);

  if (skemaSidang !== undefined && skemaSidang !== existing.skemaSidang) {
    const duplicate = await prisma.skemaPenilaianProdi.findFirst({
      where: {
        studyProgramId: existing.studyProgramId,
        skemaSidang,
        id: { not: id },
        deletedAt: null,
      },
    });
    if (duplicate) {
      throwError(
        409,
        `Skema penilaian untuk skema sidang '${skemaSidang}' pada Program Studi ini sudah ada`,
      );
    }
  }

  const dataToUpdate = {};
  if (skemaSidang !== undefined) dataToUpdate.skemaSidang = skemaSidang;
  if (isActive !== undefined) dataToUpdate.isActive = isActive;

  const updated = await prisma.skemaPenilaianProdi.update({
    where: { id },
    data: dataToUpdate,
    include: {
      studyProgram: {
        select: { id: true, name: true },
      },
    },
  });

  return formatSkemaPenilaian(updated);
};

export const activateSkemaPenilaian = async (id, access) => {
  return updateSkemaPenilaian(id, { isActive: true }, access);
};

export const getActiveSkemaPenilaianProdi = async (
  studyProgramId,
  skemaSidang,
) => {
  if (!studyProgramId) return null;

  const trimmedSkema =
    typeof skemaSidang === "string" && skemaSidang.trim() !== ""
      ? skemaSidang.trim()
      : null;

  if (trimmedSkema) {
    const exactMatch = await prisma.skemaPenilaianProdi.findFirst({
      where: {
        studyProgramId,
        skemaSidang: { equals: trimmedSkema, mode: "insensitive" },
        isActive: true,
        deletedAt: null,
      },
    });
    if (exactMatch) return exactMatch;
  }

  return await prisma.skemaPenilaianProdi.findFirst({
    where: {
      studyProgramId,
      isActive: true,
      deletedAt: null,
    },
    orderBy: { updatedAt: "desc" },
  });
};

export const deleteSkemaPenilaian = async (id, access) => {
  const existing = await prisma.skemaPenilaianProdi.findFirst({
    where: { id, deletedAt: null },
  });
  if (!existing) {
    throwError(404, "Skema penilaian tidak ditemukan");
  }

  assertStudyProgramWriteAccess(existing.studyProgramId, access);

  await prisma.skemaPenilaianProdi.update({
    where: { id },
    data: {
      deletedAt: new Date(),
      isActive: false,
    },
  });
};
