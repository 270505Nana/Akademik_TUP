import "dotenv/config";
import bcrypt from "bcrypt";
import prisma from "../src/config/prisma.js";

const DEFAULT_PASSWORD = "Password123!";

const findOrCreateFaculty = async (name) => {
  const existing = await prisma.faculty.findFirst({
    where: { name, deletedAt: null },
  });
  if (existing) return existing;

  return prisma.faculty.create({
    data: { name, isActive: true },
  });
};

const findOrCreateStudyProgram = async ({ name, facultyId }) => {
  const existing = await prisma.studyProgram.findFirst({
    where: { name, facultyId, deletedAt: null },
  });
  if (existing) return existing;

  return prisma.studyProgram.create({
    data: { name, facultyId, isActive: true },
  });
};

const findOrCreateResearchGroup = async (name) => {
  const existing = await prisma.researchGroup.findFirst({
    where: { name, deletedAt: null },
  });
  if (existing) return existing;

  return prisma.researchGroup.create({
    data: { name, isActive: true },
  });
};

const ensureResearchGroupStudyProgram = async ({
  researchGroupId,
  studyProgramId,
}) => {
  return prisma.researchGroupStudyProgram.upsert({
    where: {
      researchGroupId_studyProgramId: { researchGroupId, studyProgramId },
    },
    update: { deletedAt: null },
    create: { researchGroupId, studyProgramId },
  });
};

const findOrCreateRuangan = async ({ name, gedung }) => {
  const existing = await prisma.ruangan.findFirst({
    where: { name, gedung, deletedAt: null },
  });
  if (existing) return existing;

  return prisma.ruangan.create({
    data: { name, gedung, isActive: true },
  });
};

const findOrCreateUser = async ({ username, email, passwordHash, role }) => {
  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ username }, { email }],
    },
  });
  if (existing) return existing;

  return prisma.user.create({
    data: {
      username,
      email,
      password: passwordHash,
      role,
    },
  });
};

const findOrCreateSidangPeriod = async ({
  name,
  category,
  period,
  startDate,
  endDate,
  isOpen,
}) => {
  const existing = await prisma.sidangPeriod.findFirst({
    where: { name, category, deletedAt: null },
  });
  if (existing) return existing;

  return prisma.sidangPeriod.create({
    data: {
      name,
      category,
      period,
      startDate,
      endDate,
      isOpen,
      isPublished: false,
    },
  });
};

const main = async () => {
  console.log("Mulai seeding master data & akun dasar...");
  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, 10);

  // 1. Master Fakultas, Prodi, Research Group, dan Ruangan
  const faculty = await findOrCreateFaculty("Fakultas Informatika");

  const prodiIF = await findOrCreateStudyProgram({
    name: "S1 Teknik Informatika",
    facultyId: faculty.id,
  });
  const prodiRPL = await findOrCreateStudyProgram({
    name: "S1 Rekayasa Perangkat Lunak",
    facultyId: faculty.id,
  });

  const kkAI = await findOrCreateResearchGroup(
    "Artificial Intelligence & Data Science",
  );
  const kkSE = await findOrCreateResearchGroup(
    "Software Engineering & Distributed Systems",
  );

  for (const researchGroupId of [kkAI.id, kkSE.id]) {
    for (const studyProgramId of [prodiIF.id, prodiRPL.id]) {
      await ensureResearchGroupStudyProgram({
        researchGroupId,
        studyProgramId,
      });
    }
  }

  const ruanganData = [
    { name: "Ruang Sidang 101", gedung: "Gedung Utama" },
    { name: "Ruang Sidang 102", gedung: "Gedung Utama" },
    { name: "Ruang Sidang 201", gedung: "Gedung Inovasi" },
  ];
  for (const r of ruanganData) {
    await findOrCreateRuangan(r);
  }

  // 2. Akun ADMIN
  const adminUser = await findOrCreateUser({
    username: "admin",
    email: "admin@telkomuniversity.ac.id",
    passwordHash,
    role: "ADMIN",
  });
  await prisma.admin.upsert({
    where: { userId: adminUser.id },
    update: {},
    create: {
      name: "Admin Akademik",
      userId: adminUser.id,
    },
  });

  // 3. Akun ADMIN_PRODI
  const adminProdiUser = await findOrCreateUser({
    username: "adminprodi_if",
    email: "adminprodi.if@telkomuniversity.ac.id",
    passwordHash,
    role: "ADMIN_PRODI",
  });
  await prisma.adminProdi.upsert({
    where: { userId: adminProdiUser.id },
    update: {},
    create: {
      name: "Admin Prodi S1 IF",
      userId: adminProdiUser.id,
      studyProgramId: prodiIF.id,
    },
  });

  // 4. Akun DOSEN (Ketua KK, Kaprodi, Dosen Pembimbing/Penguji)
  const dosenSpecs = [
    {
      username: "ketua_kk_ai",
      email: "ketua.kk.ai@telkomuniversity.ac.id",
      name: "Dr. Ketua KK AI, M.Kom.",
      nip: "198001012005011001",
      nidn: "0601018001",
      kodeDosen: "KKA",
      isKetuaKK: true,
      isKetuaProdi: false,
      researchGroupId: kkAI.id,
      studyProgramId: prodiIF.id,
    },
    {
      username: "kaprodi_if",
      email: "kaprodi.if@telkomuniversity.ac.id",
      name: "Dr. Kaprodi IF, M.T.",
      nip: "198102022006011002",
      nidn: "0602028102",
      kodeDosen: "KPR",
      isKetuaKK: false,
      isKetuaProdi: true,
      researchGroupId: kkSE.id,
      studyProgramId: prodiIF.id,
    },
    {
      username: "dosen1",
      email: "dosen1@telkomuniversity.ac.id",
      name: "Dosen Pembimbing Satu, M.Kom.",
      nip: "198503032010011003",
      nidn: "0603038503",
      kodeDosen: "DS1",
      isKetuaKK: false,
      isKetuaProdi: false,
      researchGroupId: kkAI.id,
      studyProgramId: prodiIF.id,
    },
    {
      username: "dosen2",
      email: "dosen2@telkomuniversity.ac.id",
      name: "Dosen Penguji Dua, M.Kom.",
      nip: "198704042012012004",
      nidn: "0604048704",
      kodeDosen: "DS2",
      isKetuaKK: false,
      isKetuaProdi: false,
      researchGroupId: kkSE.id,
      studyProgramId: prodiIF.id,
    },
  ];

  const seededDosen = [];
  for (const spec of dosenSpecs) {
    const user = await findOrCreateUser({
      username: spec.username,
      email: spec.email,
      passwordHash,
      role: "DOSEN",
    });

    const dosen = await prisma.dosen.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        name: spec.name,
        nip: spec.nip,
        nidn: spec.nidn,
        kodeDosen: spec.kodeDosen,
        isKetuaKK: spec.isKetuaKK,
        isKetuaProdi: spec.isKetuaProdi,
        researchGroupId: spec.researchGroupId,
        studyProgramId: spec.studyProgramId,
        userId: user.id,
      },
    });
    seededDosen.push(dosen);
  }

  // 5. Akun MAHASISWA
  const dosenWali = seededDosen[2]; // dosen1
  const mahasiswaSpecs = [
    {
      username: "mahasiswa1",
      email: "mahasiswa1@student.telkomuniversity.ac.id",
      name: "Mahasiswa Satu",
      nim: "2211102001",
      kelasAsal: "IF-10-A",
      tahunAngkatan: 2022,
      sks: 144,
      ipk: 3.75,
      tak: 60,
    },
    {
      username: "mahasiswa2",
      email: "mahasiswa2@student.telkomuniversity.ac.id",
      name: "Mahasiswa Dua",
      nim: "2211102002",
      kelasAsal: "IF-10-A",
      tahunAngkatan: 2022,
      sks: 142,
      ipk: 3.65,
      tak: 55,
    },
    {
      username: "mahasiswa3",
      email: "mahasiswa3@student.telkomuniversity.ac.id",
      name: "Mahasiswa Tiga",
      nim: "2211102003",
      kelasAsal: "IF-10-B",
      tahunAngkatan: 2022,
      sks: 140,
      ipk: 3.55,
      tak: 50,
    },
  ];

  for (const spec of mahasiswaSpecs) {
    const user = await findOrCreateUser({
      username: spec.username,
      email: spec.email,
      passwordHash,
      role: "MAHASISWA",
    });

    await prisma.mahasiswa.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        name: spec.name,
        nim: spec.nim,
        kelasAsal: spec.kelasAsal,
        tahunAngkatan: spec.tahunAngkatan,
        sks: spec.sks,
        ipk: spec.ipk,
        tak: spec.tak,
        studyProgramId: prodiIF.id,
        dosenWaliId: dosenWali.id,
        userId: user.id,
      },
    });
  }

  // 6. Periode Sidang Awal (Pendaftaran & Pelaksanaan aktif)
  const now = new Date();
  const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  await findOrCreateSidangPeriod({
    name: "Periode Pendaftaran Sidang Ganjil 2026/2027",
    category: "pendaftaran",
    period: "2026/2027",
    startDate: now,
    endDate: nextMonth,
    isOpen: true,
  });

  await findOrCreateSidangPeriod({
    name: "Periode Pelaksanaan Sidang Ganjil 2026/2027",
    category: "pelaksanaan",
    period: "2026/2027",
    startDate: now,
    endDate: nextMonth,
    isOpen: true,
  });

  console.log("Seeding selesai!");
  console.log(`Password default semua akun: ${DEFAULT_PASSWORD}`);
  console.log(
    "Akun: admin, adminprodi_if, ketua_kk_ai, kaprodi_if, dosen1, dosen2, mahasiswa1..3",
  );
};

main()
  .catch((error) => {
    console.error("Gagal menjalankan seeder:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
