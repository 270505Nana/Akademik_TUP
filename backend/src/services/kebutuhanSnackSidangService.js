import prisma from "../config/prisma.js";
import { ROLES } from "../constants/roles.js";
import { groupPenjadwalanSidangRegistrations } from "../utils/penjadwalanSidangHelper.js";

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const kebutuhanSnackInclude = {
  mahasiswa: {
    include: {
      studyProgram: {
        select: {
          id: true,
          name: true,
        },
      },
      user: {
        select: {
          email: true,
        },
      },
    },
  },
  dosenPembimbing1: {
    select: {
      id: true,
      name: true,
      kodeDosen: true,
    },
  },
  dosenPembimbing2: {
    select: {
      id: true,
      name: true,
      kodeDosen: true,
    },
  },
  dosenPenguji1: {
    select: {
      id: true,
      name: true,
      kodeDosen: true,
    },
  },
  dosenPenguji2: {
    select: {
      id: true,
      name: true,
      kodeDosen: true,
    },
  },
  ruanganSidang: {
    select: {
      id: true,
      name: true,
      gedung: true,
    },
  },
};

/**
 * Menentukan filter studyProgramId berdasarkan role user yang mengakses:
 * - ADMIN: bebas melihat semua prodi atau filter by studyProgramId
 * - DOSEN_KAPRODI: dikunci ke studyProgramId milik Kaprodi
 * - ADMIN_PRODI: dikunci ke studyProgramId milik Admin Prodi
 */
const resolveTargetStudyProgramId = async ({ user, dosen, requestedStudyProgramId }) => {
  if (user?.role === ROLES.ADMIN) {
    return requestedStudyProgramId || null;
  }

  if (user?.role === ROLES.DOSEN) {
    const studyProgramId = dosen?.studyProgramId || null;
    if (!studyProgramId) {
      throw createHttpError("Kaprodi belum terdaftar pada program studi", 400);
    }
    return studyProgramId;
  }

  if (user?.role === ROLES.ADMIN_PRODI) {
    const adminProdi = await prisma.adminProdi.findFirst({
      where: { userId: user.id, deletedAt: null },
      select: { studyProgramId: true },
    });

    if (!adminProdi?.studyProgramId) {
      throw createHttpError("Data Admin Prodi tidak ditemukan", 404);
    }
    return adminProdi.studyProgramId;
  }

  throw createHttpError("Anda tidak memiliki hak akses ke resource ini", 403);
};

const formatDosenRingkas = (dosen) =>
  dosen
    ? {
        id: dosen.id,
        name: dosen.name,
        kodeDosen: dosen.kodeDosen,
      }
    : null;

/**
 * Memetakan satu record (atau grup Capstone) menjadi format kebutuhan snack sidang.
 */
const formatKebutuhanSnackItem = (item) => {
  const members =
    Array.isArray(item.capstoneMembers) && item.capstoneMembers.length > 0
      ? item.capstoneMembers
      : [item];

  const mahasiswa = members
    .map((member) => {
      const mhs = member?.mahasiswa;
      if (!mhs) return null;
      return {
        sidangRegistrationId: member.id,
        name: mhs.name,
        nim: mhs.nim,
        studyProgram: mhs.studyProgram || null,
      };
    })
    .filter(Boolean);

  // Hitung jumlah dosen penilai unik (pembimbing 1, pembimbing 2, penguji 1, penguji 2)
  const uniqueDosenIds = new Set(
    [
      item.dosenPembimbing1Id,
      item.dosenPembimbing2Id,
      item.dosenPenguji1Id,
      item.dosenPenguji2Id,
    ].filter(Boolean),
  );

  return {
    id: item.id,
    tglSidang: item.tglSidang,
    ruanganSidang: item.ruanganSidang || null,
    mahasiswa,
    dosenPembimbing1: formatDosenRingkas(item.dosenPembimbing1),
    dosenPembimbing2: formatDosenRingkas(item.dosenPembimbing2),
    dosenPenguji1: formatDosenRingkas(item.dosenPenguji1),
    dosenPenguji2: formatDosenRingkas(item.dosenPenguji2),
    totalSnack: uniqueDosenIds.size,
  };
};

/**
 * Mengambil daftar kebutuhan snack sidang yang sudah memiliki tglSidang,
 * diurutkan berdasarkan tglSidang, dengan filter prodi dan tanggal (YYYY-MM-DD).
 */
export const getKebutuhanSnackSidang = async ({
  user,
  dosen,
  search,
  studyProgramId,
  tglSidang,
  sort = "newest",
  skip,
  take,
}) => {
  const targetStudyProgramId = await resolveTargetStudyProgramId({
    user,
    dosen,
    requestedStudyProgramId: studyProgramId,
  });

  const where = {
    isDraft: false,
    deletedAt: null,
    tglSidang: { not: null },
    // Kecualikan skema Non Sidang karena tidak memerlukan ruangan/snack sidang
    OR: [
      { skemaSidangFinal: null },
      {
        NOT: {
          skemaSidangFinal: {
            equals: "Non Sidang",
            mode: "insensitive",
          },
        },
      },
    ],
  };

  if (tglSidang) {
    // Rentang 1 hari penuh zona waktu WIB (UTC+7)
    const startOfDay = new Date(`${tglSidang}T00:00:00.000+07:00`);
    const endOfDay = new Date(`${tglSidang}T23:59:59.999+07:00`);
    where.tglSidang = {
      gte: startOfDay,
      lte: endOfDay,
    };
  }

  if (targetStudyProgramId) {
    where.mahasiswa = {
      studyProgramId: targetStudyProgramId,
    };
  }

  const searchTerm = (search || "").trim();
  if (searchTerm) {
    where.AND = [
      {
        OR: [
          { mahasiswa: { name: { contains: searchTerm, mode: "insensitive" } } },
          { mahasiswa: { nim: { contains: searchTerm, mode: "insensitive" } } },
          { ruanganSidang: { name: { contains: searchTerm, mode: "insensitive" } } },
        ],
      },
    ];
  }

  const orderBy = { tglSidang: sort === "oldest" ? "asc" : "desc" };

  const allRegistrations = await prisma.sidangRegistration.findMany({
    where,
    include: kebutuhanSnackInclude,
    orderBy,
  });

  // Kelompokkan anggota Capstone agar 1 jadwal sidang Capstone dihitung 1x kebutuhan snack
  const grouped = groupPenjadwalanSidangRegistrations(allRegistrations);
  const total = grouped.length;

  const paginated =
    typeof skip === "number" && typeof take === "number"
      ? grouped.slice(skip, skip + take)
      : grouped;

  return {
    total,
    items: paginated.map(formatKebutuhanSnackItem),
  };
};
