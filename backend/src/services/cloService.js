import prisma from "../config/prisma.js";
import { checkActivePendingRequest } from "./approvalService.js";

/**
 * Mendapatkan daftar CLO dengan filter, sorting, dan pagination
 */
export const getCloProdis = async (
  {
    search,
    studyProgramId,
    skemaPenilaianProdiId,
    forPembimbing,
    forPenguji,
    sortBy = "name",
    sortOrder = "asc",
    skip,
    take,
  },
  access
) => {
  if (access.isRestrictedKaprodi) {
    if (!access.studyProgramId) {
      const error = new Error(
        "Access denied. Akun Ketua Prodi belum terasosiasi dengan Program Studi manapun."
      );
      error.statusCode = 403;
      throw error;
    }
    if (studyProgramId && studyProgramId !== access.studyProgramId) {
      const error = new Error(
        "Access denied. Ketua Prodi hanya dapat mengakses data untuk program studinya sendiri."
      );
      error.statusCode = 403;
      throw error;
    }
  } else if (access.isRestrictedKetuaKK) {
    if (access.allowedStudyProgramIds.length === 0) {
      const error = new Error(
        "Access denied. Kelompok Keahlian akun Ketua KK belum terhubung dengan Program Studi manapun."
      );
      error.statusCode = 403;
      throw error;
    }
    if (
      studyProgramId &&
      !access.allowedStudyProgramIds.includes(studyProgramId)
    ) {
      const error = new Error(
        "Access denied. Ketua KK hanya dapat mengakses data untuk program studi yang terhubung dengan kelompok keahliannya."
      );
      error.statusCode = 403;
      throw error;
    }
  }

  const where = { deletedAt: null };
  const skemaWhere = { deletedAt: null };

  if (access.isRestrictedKaprodi) {
    skemaWhere.studyProgramId = access.studyProgramId;
  } else if (access.isRestrictedKetuaKK) {
    if (studyProgramId) {
      skemaWhere.studyProgramId = studyProgramId;
    } else {
      skemaWhere.studyProgramId = { in: access.allowedStudyProgramIds };
    }
  } else if (studyProgramId) {
    skemaWhere.studyProgramId = studyProgramId;
  }

  where.skemaPenilaianProdi = skemaWhere;
  if (skemaPenilaianProdiId) {
    where.skemaPenilaianProdiId = skemaPenilaianProdiId;
  }
  if (typeof forPembimbing === "boolean") {
    where.forPembimbing = forPembimbing;
  }
  if (typeof forPenguji === "boolean") {
    where.forPenguji = forPenguji;
  }

  const searchTerm = (search || "").trim();
  if (searchTerm) {
    where.OR = [
      { name: { contains: searchTerm, mode: "insensitive" } },
      { description: { contains: searchTerm, mode: "insensitive" } },
    ];
  }

  const orderDirection =
    (sortOrder || "asc").toLowerCase() === "desc" ? "desc" : "asc";
  const sortField = (sortBy || "name").trim();

  let orderBy = { name: orderDirection };
  if (sortField === "createdAt") {
    orderBy = { createdAt: orderDirection };
  } else if (sortField === "name") {
    orderBy = { name: orderDirection };
  }

  const [total, cloList] = await Promise.all([
    prisma.cloProdi.count({ where }),
    prisma.cloProdi.findMany({
      where,
      skip,
      take,
      include: {
        skemaPenilaianProdi: {
          include: { studyProgram: true },
        },
        subcloProdi: {
          where: { deletedAt: null },
        },
      },
      orderBy,
    }),
  ]);

  return { total, cloList };
};

/**
 * Mendapatkan data CLO berdasarkan ID
 */
export const getCloProdiById = async (id, access) => {
  const clo = await prisma.cloProdi.findUnique({
    where: { id },
    include: {
      skemaPenilaianProdi: {
        include: { studyProgram: true },
      },
      subcloProdi: {
        where: { deletedAt: null },
      },
    },
  });

  if (!clo || clo.deletedAt) {
    const error = new Error("CLO tidak ditemukan");
    error.statusCode = 404;
    throw error;
  }

  const cloStudyProgramId = clo.skemaPenilaianProdi?.studyProgramId;
  if (access.isRestrictedKaprodi) {
    if (!access.studyProgramId || cloStudyProgramId !== access.studyProgramId) {
      const error = new Error(
        "Access denied. Ketua Prodi hanya dapat mengakses data untuk program studinya sendiri."
      );
      error.statusCode = 403;
      throw error;
    }
  } else if (access.isRestrictedKetuaKK) {
    if (!access.allowedStudyProgramIds.includes(cloStudyProgramId)) {
      const error = new Error(
        "Access denied. Ketua KK hanya dapat mengakses data untuk program studi yang terhubung dengan kelompok keahliannya."
      );
      error.statusCode = 403;
      throw error;
    }
  }

  return clo;
};

/**
 * Membuat data CLO baru atau mengajukan approval change request bila Kaprodi
 */
export const createCloProdi = async (
  {
    name,
    description,
    skemaPenilaianProdiId,
    forPembimbing = true,
    forPenguji = true,
  },
  access
) => {
  const skemaPenilaian = await prisma.skemaPenilaianProdi.findUnique({
    where: { id: skemaPenilaianProdiId },
    include: { studyProgram: true },
  });
  if (!skemaPenilaian || skemaPenilaian.deletedAt) {
    const error = new Error("Skema Penilaian Prodi tidak ditemukan");
    error.statusCode = 404;
    throw error;
  }

  const studyProgramId = skemaPenilaian.studyProgramId;

  if (access.isRestrictedKaprodi) {
    if (!access.studyProgramId || studyProgramId !== access.studyProgramId) {
      const error = new Error(
        "Access denied. Ketua Prodi hanya dapat membuat data untuk program studinya sendiri."
      );
      error.statusCode = 403;
      throw error;
    }
  } else if (access.isRestrictedKetuaKK) {
    if (!access.allowedStudyProgramIds.includes(studyProgramId)) {
      const error = new Error(
        "Access denied. Ketua KK hanya dapat membuat data CLO untuk program studi yang terhubung dengan kelompok keahliannya."
      );
      error.statusCode = 403;
      throw error;
    }
  }

  // Jika pembuat adalah Kaprodi, alihkan ke antrean persetujuan (menunggu approval Ketua KK)
  if (access.isRestrictedKaprodi) {
    const changeRequest = await prisma.approvalChangeRequest.create({
      data: {
        entityType: "CLO",
        action: "CREATE",
        targetId: null,
        title: `Penambahan CLO: ${name}`,
        payload: {
          name,
          description,
          skemaPenilaianProdiId,
          forPembimbing,
          forPenguji,
        },
        oldData: null,
        status: "PENDING",
        studyProgramId,
        requestedById: access.dosen.id,
      },
    });

    return {
      isApproval: true,
      statusCode: 202,
      message:
        "Permohonan penambahan CLO berhasil diajukan dan sedang menunggu persetujuan Ketua Kelompok Keahlian",
      data: {
        requestId: changeRequest.id,
        status: changeRequest.status,
        entityType: changeRequest.entityType,
        action: changeRequest.action,
      },
    };
  }

  const clo = await prisma.cloProdi.create({
    data: { name, description, skemaPenilaianProdiId, forPembimbing, forPenguji },
    include: {
      skemaPenilaianProdi: {
        include: { studyProgram: true },
      },
    },
  });

  return {
    isApproval: false,
    clo,
  };
};

/**
 * Memperbarui data CLO atau mengajukan approval change request bila Kaprodi
 */
export const updateCloProdi = async (
  id,
  { name, description, forPembimbing, forPenguji },
  access
) => {
  const existingClo = await prisma.cloProdi.findUnique({
    where: { id },
    include: { skemaPenilaianProdi: true },
  });
  if (!existingClo || existingClo.deletedAt) {
    const error = new Error("CLO tidak ditemukan");
    error.statusCode = 404;
    throw error;
  }

  const nextForPembimbing =
    forPembimbing !== undefined ? forPembimbing : existingClo.forPembimbing;
  const nextForPenguji =
    forPenguji !== undefined ? forPenguji : existingClo.forPenguji;
  if (!nextForPembimbing && !nextForPenguji) {
    const error = new Error(
      "Minimal salah satu dari forPembimbing atau forPenguji harus true"
    );
    error.statusCode = 400;
    throw error;
  }

  const cloStudyProgramId = existingClo.skemaPenilaianProdi?.studyProgramId;

  if (access.isRestrictedKaprodi) {
    if (
      !access.studyProgramId ||
      cloStudyProgramId !== access.studyProgramId
    ) {
      const error = new Error(
        "Access denied. Ketua Prodi hanya dapat mengubah data untuk program studinya sendiri."
      );
      error.statusCode = 403;
      throw error;
    }

    const existingPending = await checkActivePendingRequest({
      entityType: "CLO",
      targetId: id,
    });

    if (existingPending) {
      if (existingPending.requestedById === access.dosen.id) {
        const payload = {
          name: name !== undefined ? name : existingClo.name,
          description:
            description !== undefined ? description : existingClo.description,
          forPembimbing: nextForPembimbing,
          forPenguji: nextForPenguji,
        };
        const updatedRequest = await prisma.approvalChangeRequest.update({
          where: { id: existingPending.id },
          data: {
            action: "UPDATE",
            title: `Pembaruan CLO: ${payload.name}`,
            payload,
          },
        });

        return {
          isApproval: true,
          statusCode: 200,
          message:
            "Permohonan pembaruan CLO berhasil diperbarui dengan data terbaru dan sedang menunggu persetujuan Ketua Kelompok Keahlian",
          data: {
            requestId: updatedRequest.id,
            status: updatedRequest.status,
            entityType: updatedRequest.entityType,
            action: updatedRequest.action,
          },
        };
      } else {
        return {
          isConflict: true,
          statusCode: 409,
          message: `Data ini sedang dalam proses permohonan persetujuan oleh ${
            existingPending.requestedBy?.name || "pengguna lain"
          }. Perubahan tidak dapat diajukan sampai usulan sebelumnya selesai.`,
          data: { requestId: existingPending.id },
        };
      }
    }

    const payload = {
      name: name !== undefined ? name : existingClo.name,
      description:
        description !== undefined ? description : existingClo.description,
      forPembimbing: nextForPembimbing,
      forPenguji: nextForPenguji,
    };

    const changeRequest = await prisma.approvalChangeRequest.create({
      data: {
        entityType: "CLO",
        action: "UPDATE",
        targetId: id,
        title: `Pembaruan CLO: ${payload.name}`,
        payload,
        oldData: {
          name: existingClo.name,
          description: existingClo.description,
          forPembimbing: existingClo.forPembimbing,
          forPenguji: existingClo.forPenguji,
        },
        status: "PENDING",
        studyProgramId: cloStudyProgramId,
        requestedById: access.dosen.id,
      },
    });

    return {
      isApproval: true,
      statusCode: 202,
      message:
        "Permohonan pembaruan CLO berhasil diajukan dan sedang menunggu persetujuan Ketua Kelompok Keahlian",
      data: {
        requestId: changeRequest.id,
        status: changeRequest.status,
        entityType: changeRequest.entityType,
        action: changeRequest.action,
      },
    };
  } else if (access.isRestrictedKetuaKK) {
    if (!access.allowedStudyProgramIds.includes(cloStudyProgramId)) {
      const error = new Error(
        "Access denied. Ketua KK hanya dapat mengubah data untuk program studi yang terhubung dengan kelompok keahliannya."
      );
      error.statusCode = 403;
      throw error;
    }
  }

  const updatedClo = await prisma.cloProdi.update({
    where: { id },
    data: {
      name: name !== undefined ? name : existingClo.name,
      description:
        description !== undefined ? description : existingClo.description,
      forPembimbing: nextForPembimbing,
      forPenguji: nextForPenguji,
    },
    include: {
      skemaPenilaianProdi: {
        include: { studyProgram: true },
      },
    },
  });

  return {
    isApproval: false,
    clo: updatedClo,
  };
};

/**
 * Menghapus data CLO (soft delete) atau mengajukan approval change request bila Kaprodi
 */
export const deleteCloProdi = async (id, access) => {
  const existingClo = await prisma.cloProdi.findUnique({
    where: { id },
    include: { skemaPenilaianProdi: true },
  });
  if (!existingClo || existingClo.deletedAt) {
    const error = new Error("CLO tidak ditemukan");
    error.statusCode = 404;
    throw error;
  }

  const cloStudyProgramId = existingClo.skemaPenilaianProdi?.studyProgramId;

  if (access.isRestrictedKaprodi) {
    if (
      !access.studyProgramId ||
      cloStudyProgramId !== access.studyProgramId
    ) {
      const error = new Error(
        "Access denied. Ketua Prodi hanya dapat menghapus data untuk program studinya sendiri."
      );
      error.statusCode = 403;
      throw error;
    }

    const existingPending = await checkActivePendingRequest({
      entityType: "CLO",
      targetId: id,
    });

    if (existingPending) {
      if (existingPending.requestedById === access.dosen.id) {
        const updatedRequest = await prisma.approvalChangeRequest.update({
          where: { id: existingPending.id },
          data: {
            action: "DELETE",
            title: `Penghapusan CLO: ${existingClo.name}`,
            payload: {},
          },
        });

        return {
          isApproval: true,
          statusCode: 200,
          message:
            "Permohonan CLO berhasil diperbarui menjadi permohonan penghapusan dan sedang menunggu persetujuan Ketua Kelompok Keahlian",
          data: {
            requestId: updatedRequest.id,
            status: updatedRequest.status,
            entityType: updatedRequest.entityType,
            action: updatedRequest.action,
          },
        };
      } else {
        return {
          isConflict: true,
          statusCode: 409,
          message: `Data ini sedang dalam proses permohonan persetujuan oleh ${
            existingPending.requestedBy?.name || "pengguna lain"
          }. Perubahan tidak dapat diajukan sampai usulan sebelumnya selesai.`,
          data: { requestId: existingPending.id },
        };
      }
    }

    const changeRequest = await prisma.approvalChangeRequest.create({
      data: {
        entityType: "CLO",
        action: "DELETE",
        targetId: id,
        title: `Penghapusan CLO: ${existingClo.name}`,
        payload: {},
        oldData: {
          name: existingClo.name,
          description: existingClo.description,
        },
        status: "PENDING",
        studyProgramId: cloStudyProgramId,
        requestedById: access.dosen.id,
      },
    });

    return {
      isApproval: true,
      statusCode: 202,
      message:
        "Permohonan penghapusan CLO berhasil diajukan dan sedang menunggu persetujuan Ketua Kelompok Keahlian",
      data: {
        requestId: changeRequest.id,
        status: changeRequest.status,
        entityType: changeRequest.entityType,
        action: changeRequest.action,
      },
    };
  } else if (access.isRestrictedKetuaKK) {
    if (!access.allowedStudyProgramIds.includes(cloStudyProgramId)) {
      const error = new Error(
        "Access denied. Ketua KK hanya dapat menghapus data untuk program studi yang terhubung dengan kelompok keahliannya."
      );
      error.statusCode = 403;
      throw error;
    }
  }

  await prisma.cloProdi.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  return {
    isApproval: false,
  };
};
