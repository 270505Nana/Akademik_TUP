import bcrypt from "bcrypt";
import prisma from "../config/prisma.js";
import { ROLES } from "../constants/roles.js";

// Relasi standar yang selalu disertakan pada response Admin Prodi
const adminProdiInclude = {
  user: {
    select: {
      id: true,
      email: true,
      username: true,
      phone: true,
      role: true,
    },
  },
  studyProgram: {
    select: {
      id: true,
      name: true,
      isActive: true,
      facultyId: true,
    },
  },
};

/**
 * Membentuk struktur response Admin Prodi agar datar dan konsisten tanpa file mapper terpisah.
 * @param {Object} record - Record AdminProdi beserta relasi user dan studyProgram
 * @returns {Object}
 */
const formatAdminProdi = (record) => ({
  id: record.id,
  userId: record.userId,
  name: record.name,
  email: record.user?.email || "",
  username: record.user?.username || "",
  phone: record.user?.phone ?? null,
  studyProgramId: record.studyProgramId,
  studyProgram: record.studyProgram || null,
  createdAt: record.createdAt,
  updatedAt: record.updatedAt,
});

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

/**
 * Menentukan scope program studi berdasarkan role aktor (ADMIN bebas memilih, KAPRODI terkunci ke prodinya).
 * @param {Object} actor - Konteks aktor dari req.user dan req.dosen
 * @returns {{ isAdmin: boolean, studyProgramId: string | null }}
 */
const resolveActorStudyProgramId = (actor) => {
  if (actor?.role === ROLES.ADMIN) {
    return { isAdmin: true, studyProgramId: null };
  }

  const dosenStudyProgramId = actor?.dosen?.studyProgramId || null;
  if (!dosenStudyProgramId) {
    throw createHttpError("Kaprodi belum terdaftar pada program studi", 400);
  }

  return { isAdmin: false, studyProgramId: dosenStudyProgramId };
};

/**
 * Memastikan program studi tujuan tersedia dan belum dihapus (soft delete).
 * @param {string} studyProgramId
 */
const ensureStudyProgramExists = async (studyProgramId) => {
  const studyProgram = await prisma.studyProgram.findFirst({
    where: { id: studyProgramId, deletedAt: null },
  });

  if (!studyProgram) {
    throw createHttpError("Program studi tidak ditemukan", 404);
  }

  return studyProgram;
};

/**
 * Memastikan email, username, dan nomor telepon belum dipakai akun User lain.
 * @param {{ email?: string, username?: string, phone?: string | null, excludeUserId?: string }} params
 */
const ensureUniqueUserFields = async ({ email, username, phone, excludeUserId }) => {
  const idFilter = excludeUserId ? { NOT: { id: excludeUserId } } : {};

  if (email) {
    const existingEmail = await prisma.user.findFirst({
      where: { email, ...idFilter },
    });
    if (existingEmail) {
      throw createHttpError("Email sudah digunakan", 400);
    }
  }

  if (username) {
    const existingUsername = await prisma.user.findFirst({
      where: { username, ...idFilter },
    });
    if (existingUsername) {
      throw createHttpError("Username sudah digunakan", 400);
    }
  }

  if (phone) {
    const existingPhone = await prisma.user.findFirst({
      where: { phone, ...idFilter },
    });
    if (existingPhone) {
      throw createHttpError("Nomor telepon sudah digunakan", 400);
    }
  }
};

/**
 * Mengambil daftar Admin Prodi dengan pagination, pencarian, filter prodi, dan pengurutan.
 * Untuk Kaprodi, hasil otomatis dibatasi hanya pada program studinya sendiri.
 * @param {Object} params
 * @returns {Promise<{ total: number, adminProdis: Array<Object> }>}
 */
export const getAdminProdis = async ({
  search,
  studyProgramId,
  sort = "newest",
  skip,
  take,
  actor,
}) => {
  const { isAdmin, studyProgramId: kaprodiStudyProgramId } =
    resolveActorStudyProgramId(actor);

  const where = { deletedAt: null };

  if (!isAdmin) {
    where.studyProgramId = kaprodiStudyProgramId;
  } else if (studyProgramId) {
    where.studyProgramId = studyProgramId;
  }

  const searchTerm = (search || "").trim();
  if (searchTerm) {
    where.OR = [
      { name: { contains: searchTerm, mode: "insensitive" } },
      { user: { email: { contains: searchTerm, mode: "insensitive" } } },
      { user: { username: { contains: searchTerm, mode: "insensitive" } } },
      { studyProgram: { name: { contains: searchTerm, mode: "insensitive" } } },
    ];
  }

  const orderBy = { createdAt: sort === "oldest" ? "asc" : "desc" };

  const [total, records] = await Promise.all([
    prisma.adminProdi.count({ where }),
    prisma.adminProdi.findMany({
      where,
      skip,
      take,
      orderBy,
      include: adminProdiInclude,
    }),
  ]);

  return {
    total,
    adminProdis: records.map(formatAdminProdi),
  };
};

/**
 * Mengambil detail satu Admin Prodi berdasarkan ID.
 * Melempar 403 jika Kaprodi mengakses Admin Prodi milik prodi lain.
 * @param {string} id - ID Admin Prodi
 * @param {Object} actor - Konteks aktor
 * @returns {Promise<Object>}
 */
export const getAdminProdiById = async (id, actor) => {
  const { isAdmin, studyProgramId: kaprodiStudyProgramId } =
    resolveActorStudyProgramId(actor);

  const record = await prisma.adminProdi.findFirst({
    where: { id, deletedAt: null },
    include: adminProdiInclude,
  });

  if (!record) {
    throw createHttpError("Data Admin Prodi tidak ditemukan", 404);
  }

  if (!isAdmin && record.studyProgramId !== kaprodiStudyProgramId) {
    throw createHttpError(
      "Anda tidak memiliki akses ke Admin Prodi program studi lain",
      403,
    );
  }

  return formatAdminProdi(record);
};

/**
 * Membuat akun User (role ADMIN_PRODI) dan profil AdminProdi dalam satu transaksi.
 * Password digenerate otomatis dengan pola `password_<username_email>`.
 * @param {{ email: string, name: string, phone?: string | null, studyProgramId?: string }} payload
 * @param {Object} actor - Konteks aktor
 * @returns {Promise<{ adminProdi: Object, generatedPassword: string }>}
 */
export const createAdminProdi = async (
  { email, name, phone, studyProgramId },
  actor,
) => {
  const { isAdmin, studyProgramId: kaprodiStudyProgramId } =
    resolveActorStudyProgramId(actor);

  const targetStudyProgramId = isAdmin ? studyProgramId : kaprodiStudyProgramId;
  if (!targetStudyProgramId) {
    throw createHttpError("studyProgramId wajib diisi", 400);
  }

  await ensureStudyProgramExists(targetStudyProgramId);

  const existingProdiAdmin = await prisma.adminProdi.findUnique({
    where: { studyProgramId: targetStudyProgramId },
  });
  if (existingProdiAdmin) {
    throw createHttpError("Program studi ini sudah memiliki Admin Prodi", 400);
  }

  const normalizedEmail = email.toLowerCase();
  const username = normalizedEmail.split("@")[0];
  const normalizedPhone = phone || null;

  await ensureUniqueUserFields({
    email: normalizedEmail,
    username,
    phone: normalizedPhone,
  });

  const generatedPassword = `password_${username}`;
  const hashedPassword = await bcrypt.hash(generatedPassword, 10);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: normalizedEmail,
        username,
        password: hashedPassword,
        phone: normalizedPhone,
        role: ROLES.ADMIN_PRODI,
      },
    });

    return tx.adminProdi.create({
      data: {
        name,
        userId: user.id,
        studyProgramId: targetStudyProgramId,
      },
      include: adminProdiInclude,
    });
  });

  return {
    adminProdi: formatAdminProdi(created),
    generatedPassword,
  };
};

/**
 * Memperbarui data User (email, username, phone) dan AdminProdi (name, studyProgramId) dalam transaksi.
 * Perubahan studyProgramId hanya diizinkan untuk ADMIN.
 * @param {string} id - ID Admin Prodi
 * @param {{ email?: string, name?: string, phone?: string | null, studyProgramId?: string }} payload
 * @param {Object} actor - Konteks aktor
 * @returns {Promise<Object>}
 */
export const updateAdminProdi = async (
  id,
  { email, name, phone, studyProgramId },
  actor,
) => {
  const { isAdmin, studyProgramId: kaprodiStudyProgramId } =
    resolveActorStudyProgramId(actor);

  const existing = await prisma.adminProdi.findFirst({
    where: { id, deletedAt: null },
    include: adminProdiInclude,
  });

  if (!existing) {
    throw createHttpError("Data Admin Prodi tidak ditemukan", 404);
  }

  if (!isAdmin && existing.studyProgramId !== kaprodiStudyProgramId) {
    throw createHttpError(
      "Anda tidak memiliki akses untuk mengubah Admin Prodi program studi lain",
      403,
    );
  }

  let nextStudyProgramId = existing.studyProgramId;
  if (isAdmin && studyProgramId && studyProgramId !== existing.studyProgramId) {
    await ensureStudyProgramExists(studyProgramId);
    const conflict = await prisma.adminProdi.findUnique({
      where: { studyProgramId },
    });
    if (conflict) {
      throw createHttpError("Program studi ini sudah memiliki Admin Prodi", 400);
    }
    nextStudyProgramId = studyProgramId;
  }

  const nextEmail = email ? email.toLowerCase() : undefined;
  const nextUsername =
    nextEmail && nextEmail !== existing.user.email
      ? nextEmail.split("@")[0]
      : undefined;

  await ensureUniqueUserFields({
    email: nextEmail && nextEmail !== existing.user.email ? nextEmail : undefined,
    username: nextUsername,
    phone:
      phone !== undefined && phone !== null && phone !== existing.user.phone
        ? phone
        : undefined,
    excludeUserId: existing.userId,
  });

  const updated = await prisma.$transaction(async (tx) => {
    const userUpdateData = {};
    if (nextEmail !== undefined) userUpdateData.email = nextEmail;
    if (nextUsername !== undefined) userUpdateData.username = nextUsername;
    if (phone !== undefined) userUpdateData.phone = phone;

    if (Object.keys(userUpdateData).length > 0) {
      await tx.user.update({
        where: { id: existing.userId },
        data: userUpdateData,
      });
    }

    return tx.adminProdi.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(nextStudyProgramId !== existing.studyProgramId
          ? { studyProgramId: nextStudyProgramId }
          : {}),
      },
      include: adminProdiInclude,
    });
  });

  return formatAdminProdi(updated);
};

/**
 * Menghapus akun Admin Prodi beserta User terkait.
 * @param {string} id - ID Admin Prodi
 * @param {Object} actor - Konteks aktor
 * @returns {Promise<void>}
 */
export const deleteAdminProdi = async (id, actor) => {
  const { isAdmin, studyProgramId: kaprodiStudyProgramId } =
    resolveActorStudyProgramId(actor);

  const existing = await prisma.adminProdi.findFirst({
    where: { id, deletedAt: null },
  });

  if (!existing) {
    throw createHttpError("Data Admin Prodi tidak ditemukan", 404);
  }

  if (!isAdmin && existing.studyProgramId !== kaprodiStudyProgramId) {
    throw createHttpError(
      "Anda tidak memiliki akses untuk menghapus Admin Prodi program studi lain",
      403,
    );
  }

  // Hapus User agar cascade ke AdminProdi dan membebaskan email/username/phone/studyProgramId
  await prisma.user.delete({
    where: { id: existing.userId },
  });
};
