import "dotenv/config";
import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../src/app.js";
import {
  isCapstoneScheme,
  isSameCapstoneGroup,
  validateBatchPengujiInternalConflict,
  validateBatchJadwalInternalConflict,
  checkJadwalConflict,
  formatWibDateTime,
} from "../src/utils/penjadwalanSidangHelper.js";
import { mapPenjadwalanSidangToFrontend } from "../src/mappers/penjadwalanMapper.js";
import {
  setPengujiSidang,
  batchSetPengujiSidang,
  setPengujiJadwalSidang,
  getPenjadwalanSidangList,
} from "../src/services/penjadwalanSidangService.js";
import prisma from "../src/config/prisma.js";

const JWT_SECRET = process.env.JWT_SECRET || "akademiktup";

describe("Penjadwalan Sidang - Skema Capstone & Validasi Konflik", () => {
  // ===============================================================
  // SEKSI 1: Unit Testing Helper Capstone
  // ===============================================================
  describe("Helper: isCapstoneScheme & isSameCapstoneGroup", () => {
    it("harus mengenali skema Capstone dari skemaSidang maupun skemaSidangFinal", () => {
      expect(isCapstoneScheme({ skemaSidang: "Capstone" })).toBe(true);
      expect(isCapstoneScheme({ skemaSidang: "capstone project" })).toBe(true);
      expect(isCapstoneScheme({ skemaSidangFinal: "Capstone" })).toBe(true);
      expect(
        isCapstoneScheme({
          skemaSidang: "Reguler",
          skemaSidangFinal: "Capstone",
        }),
      ).toBe(true);
      expect(isCapstoneScheme({ skemaSidang: "Reguler" })).toBe(false);
      expect(isCapstoneScheme({ skemaSidang: "Non Sidang" })).toBe(false);
      expect(isCapstoneScheme(null)).toBe(false);
    });

    it("TC-SCH-CAP-001 & 009: harus mendeteksi 1 kelompok jika judul Indonesia sama (case-insensitive & trimmed)", () => {
      const regA = {
        skemaSidang: "Capstone",
        judulTugasAkhirIndonesia: "Rancang Bangun Sistem Monitoring IoT",
      };
      const regB = {
        skemaSidang: "Capstone",
        judulTugasAkhirIndonesia: "  rancang bangun sistem monitoring iot  ",
      };

      expect(isSameCapstoneGroup(regA, regB)).toBe(true);
    });

    it("TC-SCH-CAP-010: harus mendeteksi 1 kelompok jika judul Inggris sama", () => {
      const regA = {
        skemaSidang: "Capstone",
        judulTugasAkhirIndonesia: "Judul Berbeda A",
        judulTugasAkhirInggris: "Design and Build of IoT Monitoring System",
      };
      const regB = {
        skemaSidang: "Capstone",
        judulTugasAkhirIndonesia: "Judul Berbeda B",
        judulTugasAkhirInggris: "design and build of iot monitoring system",
      };

      expect(isSameCapstoneGroup(regA, regB)).toBe(true);
    });

    it("TC-SCH-CAP-002: harus mendeteksi beda kelompok jika judul berbeda", () => {
      const regA = {
        skemaSidang: "Capstone",
        judulTugasAkhirIndonesia: "Sistem Rekomendasi Pariwisata",
        judulTugasAkhirInggris: "Tourism Recommendation System",
      };
      const regB = {
        skemaSidang: "Capstone",
        judulTugasAkhirIndonesia: "Sistem Deteksi Hama Padi",
        judulTugasAkhirInggris: "Paddy Pest Detection System",
      };

      expect(isSameCapstoneGroup(regA, regB)).toBe(false);
    });

    it("TC-SCH-CAP-004: harus mengembalikan false jika salah satu atau keduanya bukan Capstone", () => {
      const regCapstone = {
        skemaSidang: "Capstone",
        judulTugasAkhirIndonesia: "Judul Sama Persis",
      };
      const regReguler = {
        skemaSidang: "Reguler",
        judulTugasAkhirIndonesia: "Judul Sama Persis",
      };

      expect(isSameCapstoneGroup(regCapstone, regReguler)).toBe(false);
      expect(isSameCapstoneGroup(regReguler, regReguler)).toBe(false);
    });
  });

  // ===============================================================
  // SEKSI 2: Validasi Internal Batch Jadwal (validateBatchJadwalInternalConflict)
  // ===============================================================
  describe("Batch Jadwal: validateBatchJadwalInternalConflict", () => {
    const ruanganMap = new Map([
      ["room-1", { id: "room-1", name: "Ruang A301", gedung: "Gedung IoT" }],
      ["room-2", { id: "room-2", name: "Ruang B201", gedung: "Gedung Telkom" }],
    ]);

    it("TC-SCH-CAP-005: lolos tanpa error jika sesama Capstone satu kelompok dijadwalkan di ruangan & waktu yang sama", () => {
      const sameTime = new Date("2026-11-20T09:00:00.000Z").toISOString();
      const itemsWithMeta = [
        {
          id: "cap-1",
          isCapstone: true,
          ruanganSidangId: "room-1",
          tglSidang: sameTime,
          mahasiswaName: "Mahasiswa Capstone A",
          involvedDosenIds: ["dosen-1", "dosen-2"],
          involvedDosens: [{ id: "dosen-1", name: "Dr. Pembimbing" }],
          registration: {
            skemaSidang: "Capstone",
            judulTugasAkhirIndonesia: "Smart Agriculture IoT System",
          },
        },
        {
          id: "cap-2",
          isCapstone: true,
          ruanganSidangId: "room-1",
          tglSidang: sameTime,
          mahasiswaName: "Mahasiswa Capstone B",
          involvedDosenIds: ["dosen-1", "dosen-2"],
          involvedDosens: [{ id: "dosen-1", name: "Dr. Pembimbing" }],
          registration: {
            skemaSidang: "Capstone",
            judulTugasAkhirIndonesia: "smart agriculture iot system",
          },
        },
      ];

      expect(() => {
        validateBatchJadwalInternalConflict(itemsWithMeta, ruanganMap);
      }).not.toThrow();
    });

    it("TC-SCH-CAP-006: melempar error 400 jika Capstone beda kelompok dijadwalkan di ruangan yang sama dalam rentang 2 jam", () => {
      const timeA = new Date("2026-11-20T09:00:00.000Z").toISOString();
      const timeB = new Date("2026-11-20T09:30:00.000Z").toISOString(); // beda 30 menit (< 2 jam)

      const itemsWithMeta = [
        {
          id: "cap-1",
          isCapstone: true,
          ruanganSidangId: "room-1",
          tglSidang: timeA,
          mahasiswaName: "Mahasiswa Capstone A",
          involvedDosenIds: ["dosen-1"],
          involvedDosens: [{ id: "dosen-1", name: "Dosen 1" }],
          registration: {
            skemaSidang: "Capstone",
            judulTugasAkhirIndonesia: "Judul Kelompok A",
          },
        },
        {
          id: "cap-2",
          isCapstone: true,
          ruanganSidangId: "room-1",
          tglSidang: timeB,
          mahasiswaName: "Mahasiswa Capstone B",
          involvedDosenIds: ["dosen-2"],
          involvedDosens: [{ id: "dosen-2", name: "Dosen 2" }],
          registration: {
            skemaSidang: "Capstone",
            judulTugasAkhirIndonesia: "Judul Kelompok B (BEDA)",
          },
        },
      ];

      expect(() => {
        validateBatchJadwalInternalConflict(itemsWithMeta, ruanganMap);
      }).toThrowError(
        /Ruangan Ruang A301 \(Gedung IoT\) dijadwalkan bersamaan/,
      );
    });

    it("melempar error jika Capstone beda kelompok bentrok dosen dalam rentang 2 jam", () => {
      const timeA = new Date("2026-11-20T09:00:00.000Z").toISOString();
      const timeB = new Date("2026-11-20T09:30:00.000Z").toISOString();

      const itemsWithMeta = [
        {
          id: "cap-1",
          isCapstone: true,
          ruanganSidangId: "room-1",
          tglSidang: timeA,
          mahasiswaName: "Mahasiswa Capstone A",
          involvedDosenIds: ["dosen-shared"],
          involvedDosens: [{ id: "dosen-shared", name: "Prof. Shared" }],
          registration: {
            skemaSidang: "Capstone",
            judulTugasAkhirIndonesia: "Judul Proyek Alpha",
          },
        },
        {
          id: "cap-2",
          isCapstone: true,
          ruanganSidangId: "room-2", // ruangan berbeda
          tglSidang: timeB,
          mahasiswaName: "Mahasiswa Capstone B",
          involvedDosenIds: ["dosen-shared"],
          involvedDosens: [{ id: "dosen-shared", name: "Prof. Shared" }],
          registration: {
            skemaSidang: "Capstone",
            judulTugasAkhirIndonesia: "Judul Proyek Beta (BEDA)",
          },
        },
      ];

      expect(() => {
        validateBatchJadwalInternalConflict(itemsWithMeta, ruanganMap);
      }).toThrowError(/Dosen Prof. Shared terjadwal untuk mahasiswa/);
    });
  });

  // ===============================================================
  // SEKSI 3: Validasi Internal Batch Penguji (validateBatchPengujiInternalConflict)
  // ===============================================================
  describe("Batch Penguji: validateBatchPengujiInternalConflict", () => {
    const dosenMap = new Map([
      ["dosen-penguji-1", { id: "dosen-penguji-1", name: "Dr. Penguji Satu" }],
      ["dosen-penguji-2", { id: "dosen-penguji-2", name: "Dr. Penguji Dua" }],
    ]);

    it("TC-SCH-CAP-007: lolos tanpa error jika sesama Capstone satu kelompok ditugaskan penguji yang sama", () => {
      const sameTime = new Date("2026-11-20T09:00:00.000Z").toISOString();
      const scheduledItems = [
        {
          id: "cap-1",
          isCapstone: true,
          tglSidang: sameTime,
          mahasiswaName: "Mahasiswa Capstone A",
          allDosenIds: ["dosen-penguji-1"],
          registration: {
            skemaSidang: "Capstone",
            judulTugasAkhirIndonesia: "Pengembangan Autonomous Drone",
          },
        },
        {
          id: "cap-2",
          isCapstone: true,
          tglSidang: sameTime,
          mahasiswaName: "Mahasiswa Capstone B",
          allDosenIds: ["dosen-penguji-1"],
          registration: {
            skemaSidang: "Capstone",
            judulTugasAkhirIndonesia: "pengembangan autonomous drone",
          },
        },
      ];

      expect(() => {
        validateBatchPengujiInternalConflict(scheduledItems, dosenMap);
      }).not.toThrow();
    });

    it("TC-SCH-CAP-008: melempar error 400 jika Capstone beda kelompok ditugaskan penguji yang sama di waktu beririsan", () => {
      const sameTime = new Date("2026-11-20T09:00:00.000Z").toISOString();
      const scheduledItems = [
        {
          id: "cap-1",
          isCapstone: true,
          tglSidang: sameTime,
          mahasiswaName: "Mahasiswa Capstone A",
          allDosenIds: ["dosen-penguji-1"],
          registration: {
            skemaSidang: "Capstone",
            judulTugasAkhirIndonesia: "Judul Robotika",
          },
        },
        {
          id: "cap-2",
          isCapstone: true,
          tglSidang: sameTime,
          mahasiswaName: "Mahasiswa Capstone B",
          allDosenIds: ["dosen-penguji-1"],
          registration: {
            skemaSidang: "Capstone",
            judulTugasAkhirIndonesia: "Judul AI Vision (BEDA)",
          },
        },
      ];

      expect(() => {
        validateBatchPengujiInternalConflict(scheduledItems, dosenMap);
      }).toThrowError(/Dosen Dr. Penguji Satu terlibat pada sidang mahasiswa/);
    });
  });

  // ===============================================================
  // SEKSI 4: Validasi checkJadwalConflict Terhadap Database
  // ===============================================================
  describe("Fungsi checkJadwalConflict (Single Check)", () => {
    beforeEach(() => {
      vi.restoreAllMocks();
    });

    it("TC-SCH-CAP-001: tidak menghasilkan konflik jika target dan calon pendaftaran adalah Capstone kelompok yang sama", async () => {
      const existingSidang = {
        id: "existing-cap-1",
        tglSidang: new Date("2026-11-20T09:00:00.000Z"),
        ruanganSidangId: "room-101",
        skemaSidang: "Capstone",
        judulTugasAkhirIndonesia: "E-Health Telemedicine System",
        ruanganSidang: { name: "Lab A", gedung: "Gedung 1" },
        mahasiswa: { name: "Rizky Mahasiswa" },
      };

      vi.spyOn(prisma.sidangRegistration, "findMany").mockResolvedValue([
        existingSidang,
      ]);

      const result = await checkJadwalConflict({
        registrationId: "new-cap-2",
        tglSidang: new Date("2026-11-20T09:00:00.000Z"),
        ruanganSidangId: "room-101",
        isCapstone: true,
        targetRegistration: {
          id: "new-cap-2",
          skemaSidang: "Capstone",
          judulTugasAkhirIndonesia: "e-health telemedicine system",
        },
      });

      expect(result).toBeNull();
    });

    it("TC-SCH-CAP-002: menghasilkan pesan bentrok ruangan jika Capstone berbeda kelompok", async () => {
      const existingSidang = {
        id: "existing-cap-1",
        tglSidang: new Date("2026-11-20T09:00:00.000Z"),
        ruanganSidangId: "room-101",
        skemaSidang: "Capstone",
        judulTugasAkhirIndonesia: "Judul A (Smart Grid)",
        ruanganSidang: { name: "Lab A", gedung: "Gedung 1" },
        mahasiswa: { name: "Budi Santoso" },
      };

      vi.spyOn(prisma.sidangRegistration, "findMany").mockResolvedValue([
        existingSidang,
      ]);

      const result = await checkJadwalConflict({
        registrationId: "new-cap-2",
        tglSidang: new Date("2026-11-20T09:00:00.000Z"),
        ruanganSidangId: "room-101",
        isCapstone: true,
        targetRegistration: {
          id: "new-cap-2",
          skemaSidang: "Capstone",
          judulTugasAkhirIndonesia: "Judul B (Solar Panel Monitoring)",
        },
      });

      expect(result).toContain(
        "Jadwal bentrok: Ruangan Lab A (Gedung 1) sudah terjadwal",
      );
    });
  });

  // ===============================================================
  // SEKSI 5: HTTP Endpoint Integration Testing (Supertest)
  // ===============================================================
  describe("API Endpoint Security & RBAC (/api/penjadwalan-sidang)", () => {
    it("TC-SCH-GET-005: Menolak request tanpa token otentikasi (401)", async () => {
      const res = await request(app).get("/api/penjadwalan-sidang");
      expect(res.status).toBe(401);
      expect(res.body.message).toBe("Unauthorized");
    });

    it("TC-SCH-GET-006: Menolak akses role Mahasiswa (403)", async () => {
      const mhsToken = jwt.sign(
        { id: "mhs-uuid", role: "MAHASISWA", email: "mhs@student.ac.id" },
        JWT_SECRET,
        { expiresIn: "1h" },
      );

      const res = await request(app)
        .get("/api/penjadwalan-sidang")
        .set("Authorization", `Bearer ${mhsToken}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toContain("Access denied");
    });
  });

  // ===============================================================
  // SEKSI 6: Integritas Akademik: Dosen Pembimbing !== Dosen Penguji
  // ===============================================================
  describe("Integritas Akademik: Dosen Pembimbing tidak boleh menjadi Penguji", () => {
    beforeEach(() => {
      vi.restoreAllMocks();
    });

    it("TC-PENGUJI-DOSPIN-001: setPengujiSidang menolak jika penguji 1 adalah pembimbing 1", async () => {
      const mockReg = {
        id: "reg-1",
        dosenPembimbing1Id: "dospem-1",
        dosenPembimbing2Id: "dospem-2",
        isLocked: false,
        sidangPeriod: { isPublished: false },
        mahasiswa: { name: "Budi" },
      };

      vi.spyOn(prisma.sidangRegistration, "findUnique").mockResolvedValue(
        mockReg,
      );

      await expect(
        setPengujiSidang({
          id: "reg-1",
          dosenPenguji1Id: "dospem-1",
          dosenPenguji2Id: "dosen-lain",
        }),
      ).rejects.toThrow(
        "Dosen pembimbing tidak dapat ditugaskan sebagai dosen penguji mahasiswa bimbingannya sendiri",
      );
    });

    it("TC-PENGUJI-DOSPIN-002: setPengujiSidang menolak jika penguji 2 adalah pembimbing 2", async () => {
      const mockReg = {
        id: "reg-1",
        dosenPembimbing1Id: "dospem-1",
        dosenPembimbing2Id: "dospem-2",
        isLocked: false,
        sidangPeriod: { isPublished: false },
        mahasiswa: { name: "Budi" },
      };

      vi.spyOn(prisma.sidangRegistration, "findUnique").mockResolvedValue(
        mockReg,
      );

      await expect(
        setPengujiSidang({
          id: "reg-1",
          dosenPenguji1Id: "dosen-lain",
          dosenPenguji2Id: "dospem-2",
        }),
      ).rejects.toThrow(
        "Dosen pembimbing tidak dapat ditugaskan sebagai dosen penguji mahasiswa bimbingannya sendiri",
      );
    });

    it("TC-PENGUJI-DOSPIN-003: batchSetPengujiSidang menolak jika penguji merangkap pembimbing", async () => {
      const mockRegistrations = [
        {
          id: "reg-10",
          dosenPembimbing1Id: "dospem-10",
          dosenPembimbing2Id: null,
          isLocked: false,
          sidangPeriod: { isPublished: false },
          mahasiswa: { name: "Siti Rahma" },
        },
      ];

      vi.spyOn(prisma.sidangRegistration, "findMany").mockResolvedValue(
        mockRegistrations,
      );

      await expect(
        batchSetPengujiSidang([
          {
            id: "reg-10",
            dosenPenguji1Id: "dospem-10",
            dosenPenguji2Id: "penguji-lain",
          },
        ]),
      ).rejects.toThrow(
        /Dosen pembimbing tidak dapat ditugaskan sebagai dosen penguji mahasiswa bimbingannya sendiri/,
      );
    });

    it("TC-PENGUJI-DOSPIN-004: setPengujiJadwalSidang (Admin) menolak jika penguji merangkap pembimbing", async () => {
      const mockReg = {
        id: "reg-admin-1",
        dosenPembimbing1Id: "dospem-1",
        dosenPembimbing2Id: "dospem-2",
      };

      vi.spyOn(prisma.sidangRegistration, "findUnique").mockResolvedValue(
        mockReg,
      );

      await expect(
        setPengujiJadwalSidang({
          id: "reg-admin-1",
          dosenPenguji1Id: "dospem-1",
          dosenPenguji2Id: "dosen-lain",
          tglSidang: "2026-11-20T09:00:00.000Z",
          ruanganSidangId: "room-1",
        }),
      ).rejects.toThrow(
        "Dosen pembimbing tidak dapat ditugaskan sebagai dosen penguji mahasiswa bimbingannya sendiri",
      );
    });
  });

  // ===============================================================
  // SEKSI 7: Format Waktu Ekspor Excel WIB (Asia/Jakarta)
  // ===============================================================
  describe("Helper: formatWibDateTime", () => {
    it("harus memformat tanggal dan waktu ke standar WIB secara konsisten", () => {
      // 09:00 WIB sama dengan 02:00 UTC
      const utcDate = new Date("2026-11-20T02:00:00.000Z");
      const { formattedDate, formattedTime } = formatWibDateTime(utcDate);

      expect(formattedDate).toBe("20-Nov-26");
      expect(formattedTime).toBe("09:00");
    });

    it("harus menangani input null atau tidak valid secara aman", () => {
      expect(formatWibDateTime(null)).toEqual({
        formattedDate: "",
        formattedTime: "",
      });
      expect(formatWibDateTime("invalid-date")).toEqual({
        formattedDate: "",
        formattedTime: "",
      });
    });
  });

  // ===============================================================
  // SEKSI 8: DTO Mapper (mapPenjadwalanSidangToFrontend)
  // ===============================================================
  describe("Mapper: mapPenjadwalanSidangToFrontend", () => {
    it("harus menyertakan judul tugas akhir dan skema sidang pada response", () => {
      const mockItem = {
        id: "reg-map-1",
        createdAt: new Date(),
        updatedAt: new Date(),
        judulTugasAkhirIndonesia: "Sistem Pemantauan Cerdas",
        judulTugasAkhirInggris: "Smart Monitoring System",
        skemaSidang: "Capstone",
        skemaSidangFinal: "Capstone",
        mahasiswa: { id: "mhs-1", name: "Ahmad" },
        dosenPembimbing1: { id: "d-1", name: "Dosen 1" },
        dosenPembimbing2: null,
        dosenPenguji1: null,
        dosenPenguji2: null,
        tglSidang: null,
        ruanganSidang: null,
        isLocked: false,
        sidangPeriod: { isPublished: false },
        isInfoPenjadwalanReaded: true,
      };

      const mapped = mapPenjadwalanSidangToFrontend(mockItem);
      expect(mapped.judulTugasAkhirIndonesia).toBe("Sistem Pemantauan Cerdas");
      expect(mapped.judulTugasAkhirInggris).toBe("Smart Monitoring System");
      expect(mapped.skemaSidang).toBe("Capstone");
      expect(mapped.skemaSidangFinal).toBe("Capstone");
      expect(mapped.isInfoPenjadwalanReaded).toBe(true);
      expect(mapped.createdAt).toBeUndefined();
      expect(mapped.updatedAt).toBeUndefined();
      expect(mapped.mahasiswa).toEqual([
        {
          sidangRegistrationId: "reg-map-1",
          name: "Ahmad",
          nim: null,
          studyProgram: null,
          notaDinasUrl: null,
        },
      ]);
    });

    it("harus mengembalikan null jika item bernilai falsy", () => {
      expect(mapPenjadwalanSidangToFrontend(null)).toBeNull();
    });
  });

  // ===============================================================
  // SEKSI 9: Query Parameter (Search & SortBy newest/oldest)
  // ===============================================================
  describe("Service: getPenjadwalanSidangList Query Parameter", () => {
    beforeEach(() => {
      vi.restoreAllMocks();
    });

    it("harus menerapkan filter search dan sort newest secara default", async () => {
      const findManySpy = vi
        .spyOn(prisma.sidangRegistration, "findMany")
        .mockResolvedValue([]);

      await getPenjadwalanSidangList({
        user: { role: "ADMIN" },
        sidangPeriodId: "period-uuid-1",
        search: "Smart IoT",
        sortBy: "newest",
        skip: 0,
        take: 10,
      });

      expect(findManySpy).toHaveBeenCalled();
      const findArgs = findManySpy.mock.calls[0][0];
      expect(findArgs.where.sidangPeriodId).toBe("period-uuid-1");
      expect(findArgs.where.AND).toBeDefined();
      expect(findArgs.orderBy).toEqual({ createdAt: "desc" });
    });

    it("harus menerapkan sort oldest ketika sort=oldest", async () => {
      vi.spyOn(prisma.sidangRegistration, "count").mockResolvedValue(0);
      const findManySpy = vi
        .spyOn(prisma.sidangRegistration, "findMany")
        .mockResolvedValue([]);

      await getPenjadwalanSidangList({
        user: { role: "ADMIN" },
        sidangPeriodId: "period-uuid-1",
        sort: "oldest",
        skip: 0,
        take: 10,
      });

      const findArgs = findManySpy.mock.calls[0][0];
      expect(findArgs.orderBy).toEqual({ createdAt: "asc" });
    });

    it("harus menerapkan filter skemaSidangFinal ketika skemaSidang diberikan", async () => {
      vi.spyOn(prisma.sidangRegistration, "count").mockResolvedValue(1);
      const findManySpy = vi
        .spyOn(prisma.sidangRegistration, "findMany")
        .mockResolvedValue([]);

      await getPenjadwalanSidangList({
        user: { role: "ADMIN" },
        sidangPeriodId: "period-uuid-1",
        skemaSidang: "Reguler",
        skip: 0,
        take: 10,
      });

      const findArgs = findManySpy.mock.calls[0][0];
      expect(findArgs.where.skemaSidangFinal).toEqual({
        equals: "Reguler",
        mode: "insensitive",
      });
    });

    it("harus mendukung query parameter skemaSidang pada endpoint GET /api/penjadwalan-sidang", async () => {
      const adminToken = jwt.sign(
        { id: "admin-uuid", role: "ADMIN", email: "admin@univ.ac.id" },
        JWT_SECRET,
        { expiresIn: "1h" },
      );

      vi.spyOn(prisma.sidangPeriod, "findFirst").mockResolvedValue({ id: "period-1" });
      vi.spyOn(prisma.sidangRegistration, "count").mockResolvedValue(0);
      const findManySpy = vi
        .spyOn(prisma.sidangRegistration, "findMany")
        .mockResolvedValue([]);

      const res = await request(app)
        .get("/api/penjadwalan-sidang?skemaSidang=Reguler")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      const findArgs = findManySpy.mock.calls[0][0];
      expect(findArgs.where.skemaSidangFinal).toEqual({
        equals: "Reguler",
        mode: "insensitive",
      });
    });

    it("harus mendukung query parameter skemaSidang=Capstone pada GET /api/penjadwalan-sidang dan mengelompokkan anggotanya", async () => {
      const adminToken = jwt.sign(
        { id: "admin-uuid", role: "ADMIN", email: "admin@univ.ac.id" },
        JWT_SECRET,
        { expiresIn: "1h" },
      );

      vi.spyOn(prisma.sidangPeriod, "findFirst").mockResolvedValue({ id: "period-1" });
      const findManySpy = vi
        .spyOn(prisma.sidangRegistration, "findMany")
        .mockResolvedValue([
          {
            id: "cap-1",
            sidangPeriodId: "period-1",
            skemaSidangFinal: "Capstone",
            judulTugasAkhirIndonesia: "Smart Campus IoT",
            mahasiswa: { name: "Ahmad", nim: "1201", studyProgram: { name: "SI" } },
          },
          {
            id: "cap-2",
            sidangPeriodId: "period-1",
            skemaSidangFinal: "Capstone",
            judulTugasAkhirIndonesia: "smart campus iot",
            mahasiswa: { name: "Budi", nim: "1202", studyProgram: { name: "SI" } },
          },
        ]);

      const res = await request(app)
        .get("/api/penjadwalan-sidang?skemaSidang=Capstone")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(findManySpy).toHaveBeenCalled();
      expect(res.body.pagination.total).toBe(1);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].mahasiswa).toEqual([
        {
          sidangRegistrationId: "cap-1",
          name: "Ahmad",
          nim: "1201",
          studyProgram: { name: "SI" },
          notaDinasUrl: null,
        },
        {
          sidangRegistrationId: "cap-2",
          name: "Budi",
          nim: "1202",
          studyProgram: { name: "SI" },
          notaDinasUrl: null,
        },
      ]);
    });

    it("secara default harus mengecualikan skemaSidangFinal = 'Non Sidang'", async () => {
      const findManySpy = vi
        .spyOn(prisma.sidangRegistration, "findMany")
        .mockResolvedValue([]);

      await getPenjadwalanSidangList({
        user: { role: "ADMIN" },
        sidangPeriodId: "period-uuid-1",
        skip: 0,
        take: 10,
      });

      const findArgs = findManySpy.mock.calls[0][0];
      expect(findArgs.where.AND).toEqual(
        expect.arrayContaining([
          {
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
          },
        ]),
      );
    });

    it("harus mengembalikan data kosong jika filter skemaSidang = 'Non Sidang'", async () => {
      const result = await getPenjadwalanSidangList({
        user: { role: "ADMIN" },
        sidangPeriodId: "period-uuid-1",
        skemaSidang: "Non Sidang",
        skip: 0,
        take: 10,
      });

      expect(result).toEqual({ total: 0, registrations: [] });
    });

    it("harus mencari periode pelaksanaan aktif secara default jika sidangPeriodId tidak diberikan", async () => {
      vi.spyOn(prisma.sidangRegistration, "count").mockResolvedValue(0);
      const findManySpy = vi
        .spyOn(prisma.sidangRegistration, "findMany")
        .mockResolvedValue([]);
      const findFirstPeriodSpy = vi
        .spyOn(prisma.sidangPeriod, "findFirst")
        .mockResolvedValue({ id: "period-pelaksanaan-aktif", category: "pelaksanaan", isOpen: true });

      await getPenjadwalanSidangList({
        user: { role: "ADMIN" },
        skip: 0,
        take: 10,
      });

      expect(findFirstPeriodSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ category: "pelaksanaan" }),
        }),
      );
      const findArgs = findManySpy.mock.calls[0][0];
      expect(findArgs.where.AND).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            OR: expect.arrayContaining([
              { sidangPeriodId: "period-pelaksanaan-aktif" },
              expect.objectContaining({
                sidangPeriodId: { not: null },
              }),
            ]),
          }),
        ]),
      );
    });

    it("harus fallback ke periode pelaksanaan mendatang jika tidak ada periode aktif", async () => {
      vi.spyOn(prisma.sidangRegistration, "count").mockResolvedValue(0);
      const findManySpy = vi
        .spyOn(prisma.sidangRegistration, "findMany")
        .mockResolvedValue([]);
      const findFirstPeriodSpy = vi
        .spyOn(prisma.sidangPeriod, "findFirst")
        .mockResolvedValueOnce(null) // isOpen: true -> null
        .mockResolvedValueOnce({
          id: "period-pelaksanaan-upcoming",
          category: "pelaksanaan",
          startDate: new Date(Date.now() + 86400000),
        });

      await getPenjadwalanSidangList({
        user: { role: "ADMIN" },
        skip: 0,
        take: 10,
      });

      expect(findFirstPeriodSpy).toHaveBeenCalledTimes(2);
      expect(findFirstPeriodSpy.mock.calls[1][0]).toEqual(
        expect.objectContaining({
          where: expect.objectContaining({
            category: "pelaksanaan",
            startDate: expect.any(Object),
          }),
          orderBy: { startDate: "asc" },
        }),
      );
      const findArgs = findManySpy.mock.calls[0][0];
      expect(findArgs.where.AND).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            OR: expect.arrayContaining([
              { sidangPeriodId: "period-pelaksanaan-upcoming" },
              expect.objectContaining({
                sidangPeriodId: { not: null },
              }),
            ]),
          }),
        ]),
      );
    });

    it("tetap mengambil pendaftaran yang belum dijadwalkan meskipun tidak ada periode pelaksanaan aktif/mendatang", async () => {
      vi.spyOn(prisma.sidangPeriod, "findFirst").mockResolvedValue(null);
      const findManySpy = vi
        .spyOn(prisma.sidangRegistration, "findMany")
        .mockResolvedValue([]);

      const result = await getPenjadwalanSidangList({
        user: { role: "ADMIN" },
        skip: 0,
        take: 10,
      });

      const findArgs = findManySpy.mock.calls[0][0];
      expect(findArgs.where.AND).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            sidangPeriodId: { not: null },
            OR: expect.arrayContaining([
              { tglSidang: null },
              { ruanganSidangId: null },
              { dosenPenguji1Id: null },
              { dosenPenguji2Id: null },
            ]),
          }),
        ]),
      );
      expect(result).toEqual({ total: 0, registrations: [] });
    });

    it("setJadwalSidang dengan 1 id perwakilan Capstone otomatis menjadwalkan seluruh anggota kelompok", async () => {
      const cap1 = {
        id: "cap-1",
        sidangPeriodId: "period-1",
        skemaSidangFinal: "Capstone",
        judulTugasAkhirIndonesia: "Smart Campus IoT",
        dosenPembimbing1Id: "d1",
        dosenPembimbing2Id: null,
        dosenPenguji1Id: "p1",
        dosenPenguji2Id: "p2",
      };
      const cap2 = {
        id: "cap-2",
        sidangPeriodId: "period-1",
        skemaSidangFinal: "Capstone",
        judulTugasAkhirIndonesia: "Smart Campus IoT",
        dosenPembimbing1Id: "d1",
        dosenPembimbing2Id: null,
        dosenPenguji1Id: "p1",
        dosenPenguji2Id: "p2",
      };

      vi.spyOn(prisma.sidangRegistration, "findUnique").mockResolvedValue(cap1);
      vi.spyOn(prisma.sidangPeriod, "findFirst").mockResolvedValue({
        id: "period-active",
        name: "Periode Aktif",
        category: "pelaksanaan",
        isOpen: true,
        startDate: new Date("2026-11-01T00:00:00.000Z"),
        endDate: new Date("2026-11-30T23:59:59.000Z"),
        deletedAt: null,
      });
      vi.spyOn(prisma.sidangRegistration, "findMany")
        .mockResolvedValueOnce([cap1, cap2]) // findCapstoneGroupMembers
        .mockResolvedValueOnce([]); // checkJadwalConflict
      vi.spyOn(prisma.ruangan, "findUnique").mockResolvedValue({ id: "room-1", deletedAt: null });

      const updatedPayloads = [];
      vi.spyOn(prisma, "$transaction").mockImplementation(async (cb) => {
        const tx = {
          sidangRegistration: {
            update: async ({ where, data }) => {
              updatedPayloads.push({ id: where.id, data });
              return { id: where.id, ...data, mahasiswa: { name: where.id } };
            },
          },
        };
        return cb(tx);
      });

      const { setJadwalSidang } = await import("../src/services/penjadwalanSidangService.js");
      const result = await setJadwalSidang({
        id: "cap-1",
        tglSidang: "2026-11-20T09:00:00.000Z",
        ruanganSidangId: "room-1",
      });

      expect(updatedPayloads.map((u) => u.id)).toEqual(["cap-1", "cap-2"]);
      expect(updatedPayloads.every((u) => u.data.sidangPeriodId === "period-active")).toBe(true);
      expect(result.capstoneMembers).toHaveLength(2);
    });
  });

  // ===============================================================
  // SEKSI 6: Validasi & Update Periode Sidang saat Penjadwalan
  // ===============================================================
  describe("Penjadwalan Lintas Periode & Validasi Rentang Tanggal Periode", () => {
    beforeEach(() => {
      vi.restoreAllMocks();
    });

    it("setJadwalSidang tanpa sidangPeriodId (null) memakai periode pelaksanaan aktif & memindahkan sidangPeriodId pendaftaran periode lewat", async () => {
      const reg = {
        id: "reg-1",
        sidangPeriodId: "period-old",
        skemaSidangFinal: "Reguler",
        dosenPembimbing1Id: "d1",
        dosenPembimbing2Id: null,
        dosenPenguji1Id: "p1",
        dosenPenguji2Id: "p2",
        deletedAt: null,
      };
      const activePeriod = {
        id: "period-active",
        name: "Periode Pelaksanaan 3",
        category: "pelaksanaan",
        isOpen: true,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        endDate: new Date("2026-12-20T00:00:00.000Z"),
        deletedAt: null,
      };

      vi.spyOn(prisma.sidangRegistration, "findUnique").mockResolvedValue(reg);
      vi.spyOn(prisma.ruangan, "findUnique").mockResolvedValue({ id: "room-1", deletedAt: null });
      vi.spyOn(prisma.sidangPeriod, "findFirst").mockResolvedValue(activePeriod);
      vi.spyOn(prisma.sidangRegistration, "findMany").mockResolvedValue([]);
      const updateSpy = vi
        .spyOn(prisma.sidangRegistration, "update")
        .mockImplementation(async ({ data }) => ({ id: "reg-1", ...data }));

      const { setJadwalSidang } = await import("../src/services/penjadwalanSidangService.js");
      const result = await setJadwalSidang({
        id: "reg-1",
        tglSidang: "2026-12-20T14:00:00.000Z",
        ruanganSidangId: "room-1",
        sidangPeriodId: null,
      });

      expect(updateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "reg-1" },
          data: expect.objectContaining({
            sidangPeriodId: "period-active",
            status: "Siap Sidang",
          }),
        }),
      );
      expect(result.sidangPeriodId).toBe("period-active");
    });

    it("setJadwalSidang dengan sidangPeriodId eksplisit memindahkan sidangPeriodId ke periode tujuan", async () => {
      const reg = {
        id: "reg-2",
        sidangPeriodId: "period-old",
        skemaSidangFinal: "Reguler",
        dosenPembimbing1Id: "d1",
        dosenPembimbing2Id: null,
        dosenPenguji1Id: "p1",
        dosenPenguji2Id: "p2",
        deletedAt: null,
      };
      const targetPeriod = {
        id: "11111111-1111-4111-8111-111111111111",
        name: "Periode Pelaksanaan 4",
        category: "pelaksanaan",
        isOpen: false,
        startDate: new Date("2027-01-05T00:00:00.000Z"),
        endDate: new Date("2027-01-20T23:59:59.000Z"),
        deletedAt: null,
      };

      vi.spyOn(prisma.sidangRegistration, "findUnique").mockResolvedValue(reg);
      vi.spyOn(prisma.ruangan, "findUnique").mockResolvedValue({ id: "room-1", deletedAt: null });
      vi.spyOn(prisma.sidangPeriod, "findFirst").mockResolvedValue(targetPeriod);
      vi.spyOn(prisma.sidangRegistration, "findMany").mockResolvedValue([]);
      vi.spyOn(prisma.sidangRegistration, "update").mockImplementation(async ({ data }) => ({
        id: "reg-2",
        ...data,
      }));

      const { setJadwalSidang } = await import("../src/services/penjadwalanSidangService.js");
      const result = await setJadwalSidang({
        id: "reg-2",
        tglSidang: "2027-01-10T09:00:00.000Z",
        ruanganSidangId: "room-1",
        sidangPeriodId: targetPeriod.id,
      });

      expect(result.sidangPeriodId).toBe(targetPeriod.id);
    });

    it("setJadwalSidang menolak (400) jika tglSidang di luar rentang periode pelaksanaan", async () => {
      vi.spyOn(prisma.sidangRegistration, "findUnique").mockResolvedValue({
        id: "reg-3",
        sidangPeriodId: "period-old",
        deletedAt: null,
      });
      vi.spyOn(prisma.ruangan, "findUnique").mockResolvedValue({ id: "room-1", deletedAt: null });
      vi.spyOn(prisma.sidangPeriod, "findFirst").mockResolvedValue({
        id: "period-active",
        name: "Periode Pelaksanaan 3",
        category: "pelaksanaan",
        isOpen: true,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        endDate: new Date("2026-12-15T23:59:59.000Z"),
        deletedAt: null,
      });

      const { setJadwalSidang } = await import("../src/services/penjadwalanSidangService.js");
      await expect(
        setJadwalSidang({
          id: "reg-3",
          tglSidang: "2026-12-25T09:00:00.000Z",
          ruanganSidangId: "room-1",
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
        message: expect.stringContaining("di luar rentang periode pelaksanaan"),
      });
    });

    it("setJadwalSidang menolak (400) jika sidangPeriodId tidak dikirim dan tidak ada periode pelaksanaan aktif", async () => {
      vi.spyOn(prisma.sidangRegistration, "findUnique").mockResolvedValue({
        id: "reg-4",
        sidangPeriodId: "period-old",
        deletedAt: null,
      });
      vi.spyOn(prisma.ruangan, "findUnique").mockResolvedValue({ id: "room-1", deletedAt: null });
      vi.spyOn(prisma.sidangPeriod, "findFirst").mockResolvedValue(null);

      const { setJadwalSidang } = await import("../src/services/penjadwalanSidangService.js");
      await expect(
        setJadwalSidang({
          id: "reg-4",
          tglSidang: "2026-12-10T09:00:00.000Z",
          ruanganSidangId: "room-1",
          sidangPeriodId: null,
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
        message: "Tidak ada periode pelaksanaan sidang yang aktif",
      });
    });

    it("setPengujiJadwalSidang memperbarui sidangPeriodId ke periode aktif & menolak tglSidang di luar rentang", async () => {
      const reg = {
        id: "reg-5",
        sidangPeriodId: "period-old",
        skemaSidangFinal: "Reguler",
        dosenPembimbing1Id: "d1",
        dosenPembimbing2Id: null,
        deletedAt: null,
      };
      const activePeriod = {
        id: "period-active",
        name: "Periode Pelaksanaan 3",
        category: "pelaksanaan",
        isOpen: true,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        endDate: new Date("2026-12-20T23:59:59.000Z"),
        deletedAt: null,
      };

      vi.spyOn(prisma.sidangRegistration, "findUnique").mockResolvedValue(reg);
      vi.spyOn(prisma.ruangan, "findUnique").mockResolvedValue({ id: "room-1", deletedAt: null });
      vi.spyOn(prisma.dosen, "findUnique")
        .mockResolvedValueOnce({ id: "p1", deletedAt: null })
        .mockResolvedValueOnce({ id: "p2", deletedAt: null });
      vi.spyOn(prisma.sidangPeriod, "findFirst").mockResolvedValue(activePeriod);
      vi.spyOn(prisma.sidangRegistration, "findMany").mockResolvedValue([]);
      vi.spyOn(prisma.sidangRegistration, "update").mockImplementation(async ({ data }) => ({
        id: "reg-5",
        ...data,
      }));

      const result = await setPengujiJadwalSidang({
        id: "reg-5",
        dosenPenguji1Id: "p1",
        dosenPenguji2Id: "p2",
        tglSidang: "2026-12-10T09:00:00.000Z",
        ruanganSidangId: "room-1",
      });

      expect(result.sidangPeriodId).toBe("period-active");

      vi.spyOn(prisma.dosen, "findUnique")
        .mockResolvedValueOnce({ id: "p1", deletedAt: null })
        .mockResolvedValueOnce({ id: "p2", deletedAt: null });

      await expect(
        setPengujiJadwalSidang({
          id: "reg-5",
          dosenPenguji1Id: "p1",
          dosenPenguji2Id: "p2",
          tglSidang: "2026-12-28T09:00:00.000Z",
          ruanganSidangId: "room-1",
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
        message: expect.stringContaining("di luar rentang periode pelaksanaan"),
      });
    });

    it("batchSetJadwalSidang memperbarui sidangPeriodId per item & menolak jika tglSidang di luar rentang", async () => {
      const reg1 = {
        id: "reg-b1",
        sidangPeriodId: "period-old",
        skemaSidangFinal: "Reguler",
        dosenPembimbing1Id: "d1",
        dosenPembimbing2Id: null,
        dosenPenguji1Id: "p1",
        dosenPenguji2Id: "p2",
        mahasiswa: { name: "Mhs 1" },
        deletedAt: null,
      };
      const activePeriod = {
        id: "period-active",
        name: "Periode Pelaksanaan 3",
        category: "pelaksanaan",
        isOpen: true,
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        endDate: new Date("2026-12-20T23:59:59.000Z"),
        deletedAt: null,
      };

      vi.spyOn(prisma.sidangRegistration, "findMany")
        .mockResolvedValueOnce([reg1]) // batch fetch
        .mockResolvedValueOnce([]); // checkJadwalConflict
      vi.spyOn(prisma.ruangan, "findMany").mockResolvedValue([{ id: "room-1", deletedAt: null }]);
      vi.spyOn(prisma.sidangPeriod, "findFirst").mockResolvedValue(activePeriod);

      const batchUpdates = [];
      vi.spyOn(prisma, "$transaction").mockImplementation(async (cb) => {
        const tx = {
          sidangRegistration: {
            update: async ({ where, data }) => {
              batchUpdates.push({ id: where.id, data });
              return { id: where.id, ...data };
            },
          },
        };
        return cb(tx);
      });

      const { batchSetJadwalSidang } = await import("../src/services/penjadwalanSidangService.js");
      const results = await batchSetJadwalSidang([
        {
          id: "reg-b1",
          tglSidang: "2026-12-12T09:00:00.000Z",
          ruanganSidangId: "room-1",
          sidangPeriodId: null,
        },
      ]);

      expect(batchUpdates[0].data.sidangPeriodId).toBe("period-active");
      expect(results[0].sidangPeriodId).toBe("period-active");

      vi.spyOn(prisma.sidangRegistration, "findMany").mockResolvedValueOnce([reg1]);
      await expect(
        batchSetJadwalSidang([
          {
            id: "reg-b1",
            tglSidang: "2027-01-01T09:00:00.000Z",
            ruanganSidangId: "room-1",
          },
        ]),
      ).rejects.toMatchObject({
        statusCode: 400,
        message: expect.stringContaining("di luar rentang periode pelaksanaan"),
      });
    });
  });

  // ===============================================================
  // SEKSI 7: Visibilitas Section Penjadwalan untuk Mahasiswa
  // ===============================================================
  describe("Visibilitas Section Penjadwalan pada SidangRegistration", () => {
    beforeEach(() => {
      vi.restoreAllMocks();
    });

    it("mapSidangRegistrationToFrontend menyembunyikan section penjadwalan untuk MAHASISWA jika belum publish atau status Pendaftaran Diterima", async () => {
      const { mapSidangRegistrationToFrontend } = await import("../src/mappers/sidangMapper.js");

      const baseItem = {
        id: "reg-vis-1",
        status: "Siap Sidang",
        tglSidang: "2026-12-10T09:00:00.000Z",
        ruanganSidangId: "room-1",
        ruanganSidang: {
          id: "room-1",
          name: "Ruang 101",
          gedung: "Gedung Utama",
        },
        dosenPenguji1Id: "p1",
        dosenPenguji2Id: "p2",
        dosenPenguji1: { id: "p1", name: "Penguji 1" },
        dosenPenguji2: { id: "p2", name: "Penguji 2" },
        isInfoPenjadwalanReaded: true,
        sidangPeriod: { id: "per-1", isPublished: false },
      };

      const mhsUnpublished = mapSidangRegistrationToFrontend(baseItem, {
        user: { role: "MAHASISWA" },
      });
      expect(mhsUnpublished.tglSidang).toBeNull();
      expect(mhsUnpublished.ruanganSidangId).toBeNull();
      expect(mhsUnpublished.ruanganSidang).toBeNull();
      expect(mhsUnpublished.dosenPenguji1).toBeNull();
      expect(mhsUnpublished.dosenPenguji2Id).toBeNull();
      expect(mhsUnpublished.isPublished).toBe(false);
      expect(mhsUnpublished.isInfoPenjadwalanReaded).toBe(false);

      const mhsNotReady = mapSidangRegistrationToFrontend(
        {
          ...baseItem,
          status: "Pendaftaran Diterima",
          sidangPeriod: { id: "per-1", isPublished: true },
        },
        { user: { role: "MAHASISWA" } },
      );
      expect(mhsNotReady.tglSidang).toBeNull();
      expect(mhsNotReady.dosenPenguji1).toBeNull();
      expect(mhsNotReady.isPublished).toBe(false);

      const mhsVisible = mapSidangRegistrationToFrontend(
        {
          ...baseItem,
          status: "Siap Sidang",
          sidangPeriod: { id: "per-1", isPublished: true },
        },
        { user: { role: "MAHASISWA" } },
      );
      expect(mhsVisible.tglSidang).toBe("2026-12-10T09:00:00.000Z");
      expect(mhsVisible.ruanganSidangId).toBe("room-1");
      expect(mhsVisible.ruanganSidang).toEqual({
        id: "room-1",
        name: "Ruang 101",
        gedung: "Gedung Utama",
      });
      expect(mhsVisible.dosenPenguji1Id).toBe("p1");
      expect(mhsVisible.isPublished).toBe(true);
      expect(mhsVisible.isInfoPenjadwalanReaded).toBe(true);

      const mhsAfterSiapSidang = mapSidangRegistrationToFrontend(
        {
          ...baseItem,
          status: "Selesai Sidang",
          sidangPeriod: { id: "per-1", isPublished: true },
        },
        { user: { role: "MAHASISWA" } },
      );
      expect(mhsAfterSiapSidang.tglSidang).toBe("2026-12-10T09:00:00.000Z");
      expect(mhsAfterSiapSidang.isPublished).toBe(true);

      const adminView = mapSidangRegistrationToFrontend(baseItem, {
        user: { role: "ADMIN" },
      });
      expect(adminView.tglSidang).toBe("2026-12-10T09:00:00.000Z");
      expect(adminView.dosenPenguji1Id).toBe("p1");
    });

    it("toggleReadInfoPenjadwalan menolak (404) jika status masih Pendaftaran Diterima meskipun periode isPublished", async () => {
      vi.spyOn(prisma.sidangRegistration, "findUnique").mockResolvedValue({
        id: "reg-read-1",
        status: "Pendaftaran Diterima",
        deletedAt: null,
        mahasiswa: { userId: "u1" },
        sidangPeriod: { id: "per-1", isPublished: true },
      });

      const { toggleReadInfoPenjadwalan } = await import("../src/services/penjadwalanSidangService.js");
      await expect(
        toggleReadInfoPenjadwalan({
          id: "reg-read-1",
          user: { id: "u1", role: "MAHASISWA" },
        }),
      ).rejects.toMatchObject({
        statusCode: 404,
      });
    });

    it("setPengujiSidang (Dosen Ketua KK) berhasil menyimpan penguji tanpa error sidangPeriodId/tglSidang", async () => {
      vi.spyOn(prisma.sidangRegistration, "findUnique").mockResolvedValue({
        id: "reg-penguji-1",
        sidangPeriodId: "per-1",
        skemaSidangFinal: "Reguler",
        dosenPembimbing1Id: "d1",
        dosenPembimbing2Id: null,
        dosenPembimbing1: { id: "d1", researchGroupId: "rg-1" },
        sidangPeriod: { id: "per-1", isPublished: false },
        tglSidang: null,
        ruanganSidangId: null,
        isLocked: false,
        deletedAt: null,
      });
      vi.spyOn(prisma.dosen, "findUnique")
        .mockResolvedValueOnce({ id: "p1", deletedAt: null })
        .mockResolvedValueOnce({ id: "p2", deletedAt: null });
      vi.spyOn(prisma.sidangRegistration, "update").mockResolvedValue({
        id: "reg-penguji-1",
        dosenPenguji1Id: "p1",
        dosenPenguji2Id: "p2",
        status: "Pendaftaran Diterima",
      });

      const result = await setPengujiSidang({
        id: "reg-penguji-1",
        dosenPenguji1Id: "p1",
        dosenPenguji2Id: "p2",
        user: { id: "u-ketua", role: "DOSEN" },
        dosen: { id: "d-ketua", researchGroupId: "rg-1" },
      });

      expect(result.dosenPenguji1Id).toBe("p1");
      expect(result.dosenPenguji2Id).toBe("p2");
    });
  });

  describe("Export Data User Sidang (No. Telepon)", () => {
    it("extractUsersTerlibatSidang dan generateDataUserWorkbook menyertakan kolom No. Telepon pada sheet Mahasiswa dan Dosen", async () => {
      const {
        extractUsersTerlibatSidang,
        generateDataUserWorkbook,
      } = await import("../src/utils/penjadwalanSidangHelper.js");

      const jadwalList = [
        {
          mahasiswa: {
            id: "m1",
            userId: "u-m1",
            nim: "1202200001",
            name: "Andi",
            user: { email: "andi@student.ac.id", phone: "081234567890" },
          },
          dosenPembimbing1: {
            id: "d1",
            userId: "u-d1",
            kodeDosen: "ABC",
            name: "Dr. Budi",
            user: { email: "budi@dosen.ac.id", phone: "089876543210" },
          },
          dosenPembimbing2: null,
          dosenPenguji1: null,
          dosenPenguji2: null,
        },
      ];

      const { mahasiswaList, dosenList } = extractUsersTerlibatSidang(jadwalList);
      expect(mahasiswaList[0].phone).toBe("081234567890");
      expect(dosenList[0].phone).toBe("089876543210");

      const workbook = generateDataUserWorkbook(mahasiswaList, dosenList);
      const sheetMhs = workbook.getWorksheet("Mahasiswa");
      const sheetDosen = workbook.getWorksheet("Dosen");

      expect(sheetMhs.getRow(1).values.slice(1)).toEqual([
        "NIM",
        "Nama",
        "Email",
        "No. Telepon",
      ]);
      expect(sheetMhs.getRow(2).values.slice(1)).toEqual([
        "1202200001",
        "Andi",
        "andi@student.ac.id",
        "081234567890",
      ]);

      expect(sheetDosen.getRow(1).values.slice(1)).toEqual([
        "Kode Dosen",
        "Nama Dosen",
        "Email",
        "No. Telepon",
      ]);
      expect(sheetDosen.getRow(2).values.slice(1)).toEqual([
        "ABC",
        "Dr. Budi",
        "budi@dosen.ac.id",
        "089876543210",
      ]);
    });
  });
});
