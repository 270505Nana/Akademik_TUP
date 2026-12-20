import express from "express";
const router = express.Router();
import { verifyToken } from "../../middlewares/auth.js";
import { authorize } from "../../middlewares/authorize.js";
import { upload } from "../../middlewares/upload.js";
import { validate } from "../../middlewares/validate.js";
import {
  listYudisiumQuerySchema,
  exportYudisiumQuerySchema,
  saveYudisiumDraftSchema,
  adminEditYudisiumSchema,
  submitYudisiumSchema,
  approveYudisiumSchema,
  finalizeYudisiumSchema,
  rejectYudisiumSchema,
} from "../../schemas/yudisiumSchema.js";
import {
  listYudisiumRegistrations,
  getYudisiumRegistrationById,
  getYudisiumRegistrationByMahasiswaId,
  saveYudisiumRegistration,
  editYudisiumRegistrationByAdmin,
  submitYudisiumRegistration,
  deleteYudisiumRegistration,
  uploadYudisiumRegistrationFile,
  getYudisiumRegistrationFiles,
  downloadYudisiumRegistrationFile,
  approveYudisiumRegistration,
  finalizeYudisiumRegistration,
  rejectYudisiumRegistration,
  exportYudisium,
} from "../../controllers/yudisiumRegistrationController.js";

/**
 * @swagger
 * tags:
 *   name: Yudisium Registration
 *   description: Yudisium registration endpoints
 */

/**
 * @swagger
 * /api/yudisium-registrations:
 *   get:
 *     summary: Get all yudisium registrations (with search, studyProgramId, skemaSidang, pengajuanCumlaude, skemaCumlaude, status filter, sort, and pagination)
 *     tags: [Yudisium Registration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search keyword across mahasiswa name, NIM, or judul tugas akhir
 *       - in: query
 *         name: studyProgramId
 *         schema:
 *           type: string
 *         description: Filter by Study Program ID
 *       - in: query
 *         name: skemaSidang
 *         schema:
 *           type: string
 *           example: Capstone
 *         description: Filter pendaftaran yudisium berdasarkan skema sidang
 *       - in: query
 *         name: pengajuanCumlaude
 *         schema:
 *           type: string
 *           example: Cumlaude
 *         description: Filter pendaftaran yudisium berdasarkan pengajuan cumlaude (mengutamakan pengajuanCumlaudeFinal jika sudah diisi/disetujui)
 *       - in: query
 *         name: skemaCumlaude
 *         schema:
 *           type: string
 *           example: Publikasi Jurnal
 *         description: Filter pendaftaran yudisium berdasarkan skema cumlaude (mengutamakan skemaCumlaudeFinal jika sudah diisi/disetujui)
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum:
 *             - "Dalam Proses"
 *             - "Perlu Revisi"
 *             - "Revisi Diajukan"
 *             - "Menunggu Sidang Yudisium"
 *             - "Hasil Sidang Ditetapkan"
 *         description: Filter pendaftaran yudisium berdasarkan status
 *       - in: query
 *         name: yudisiumRegistrationPeriodId
 *         schema:
 *           type: string
 *         description: Filter pendaftaran yudisium berdasarkan ID periode pendaftaran yudisium. Jika tidak disertakan, otomatis menampilkan pendaftaran pada periode pendaftaran aktif atau kemarin terdekat.
 *       - in: query
 *         name: yudisiumPeriodId
 *         schema:
 *           type: string
 *         description: Filter pendaftaran yudisium berdasarkan ID periode pelaksanaan yudisium (yang sudah disetujui).
 *       - in: query
 *         name: sortBy
 *         schema:
 *           type: string
 *           enum: [newest, oldest]
 *           default: newest
 *         description: Sort option (newest atau oldest)
 *       - $ref: '#/components/parameters/pageQueryParam'
 *       - $ref: '#/components/parameters/limitQueryParam'
 *     responses:
 *       200:
 *         description: Yudisium registrations data retrieved successfully with pagination
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                 pagination:
 *                   $ref: '#/components/schemas/PaginationMeta'
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Invalid token
 */
router.get(
  "/",
  verifyToken,
  validate(listYudisiumQuerySchema, "query"),
  listYudisiumRegistrations,
);

/**
 * @swagger
 * /api/yudisium-registrations/export:
 *   get:
 *     summary: Export data pendaftar yudisium
 *     tags: [Yudisium Registration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: yudisiumPeriodId
 *         schema:
 *           type: string
 *         description: ID Periode Yudisium. Jika dikosongkan, otomatis mengekspor data pada periode pelaksanaan yudisium terakhir.
 *     responses:
 *       200:
 *         description: Berhasil mengunduh file Excel
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied (Hanya admin yang dapat mengakses)
 */
router.get(
  "/export",
  verifyToken,
  authorize("ADMIN"),
  validate(exportYudisiumQuerySchema, "query"),
  exportYudisium,
);

/**
 * @swagger
 * /api/yudisium-registrations/{id}:
 *   get:
 *     summary: Get yudisium registration by ID
 *     tags: [Yudisium Registration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Yudisium registration ID (UUID)
 *     responses:
 *       200:
 *         description: Yudisium registration data retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Invalid token
 *       404:
 *         description: Yudisium registration not found
 */
router.get("/:id", verifyToken, getYudisiumRegistrationById);

/**
 * @swagger
 * /api/yudisium-registrations/student/{mahasiswaId}:
 *   get:
 *     summary: Get yudisium registration by student ID
 *     tags: [Yudisium Registration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: mahasiswaId
 *         required: true
 *         schema:
 *           type: string
 *         description: Mahasiswa ID (UUID)
 *     responses:
 *       200:
 *         description: Yudisium registration data retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Invalid token
 *       404:
 *         description: Yudisium registration not found
 */
router.get(
  "/student/:mahasiswaId",
  verifyToken,
  getYudisiumRegistrationByMahasiswaId,
);

/**
 * @swagger
 * /api/yudisium-registrations/:
 *   post:
 *     summary: Save draft yudisium registration
 *     tags: [Yudisium Registration]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               id:
 *                 type: string
 *                 description: Registration UUID (optional if updating existing draft)
 *               program:
 *                 type: string
 *                 example: Reguler
 *               ipk:
 *                 type: number
 *                 format: float
 *                 example: 3.75
 *               tak:
 *                 type: integer
 *                 example: 45
 *               tglSidang:
 *                 type: string
 *                 format: date-time
 *                 example: 2026-08-15T09:30:00.000Z
 *                 description: Tanggal dan waktu pelaksanaan sidang (format ISO 8601)
 *               judulTugasAkhirIndonesia:
 *                 type: string
 *                 example: Implementasi Sistem Informasi Akademik
 *               judulTugasAkhirInggris:
 *                 type: string
 *                 example: Implementation of Academic Information System
 *               skemaSidang:
 *                 type: string
 *                 example: Sidang Reguler
 *               pengajuanCumlaude:
 *                 type: string
 *                 example: Pengajuan Cumlaude
 *               skemaCumlaude:
 *                 type: string
 *                 example: Publikasi Jurnal
 *               evidenCumlaude:
 *                 type: string
 *                 description: Masukan nama jurnal/conference publikasi Tugas Akhir anda atau predikat juara+nama lomba sesuai bidang keilmuan tingkat nasional/internasional
 *                 example: Juara 1 Pagelaran Mahasiswa Nasional Bidang TIK (GEMASTIK) 2025\nPublikasi IEEE International Conference on Software Engineering 2026
 *               mahasiswaId:
 *                 type: string
 *                 description: Mahasiswa UUID
 *               dosenWaliId:
 *                 type: string
 *                 description: Dosen Wali UUID
 *               dosenPembimbing1Id:
 *                 type: string
 *                 description: Dosen Pembimbing 1 UUID
 *               dosenPembimbing2Id:
 *                 type: string
 *                 description: Dosen Pembimbing 2 UUID
 *               yudisiumPeriodId:
 *                 type: string
 *                 description: Yudisium Period UUID
 *               yudisiumRegistrationPeriodId:
 *                 type: string
 *                 description: Yudisium Registration Period UUID
 *     responses:
 *       200:
 *         description: Yudisium registration saved as draft successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Invalid token
 *       404:
 *         description: Mahasiswa or lecturer not found
 *       500:
 *         description: Internal server error
 */
router.post(
  "/",
  verifyToken,
  authorize("MAHASISWA"),
  validate(saveYudisiumDraftSchema),
  saveYudisiumRegistration,
);

/**
 * @swagger
 * /api/yudisium-registrations/{id}/admin-edit:
 *   put:
 *     summary: Edit yudisium registration by admin (without changing status)
 *     tags: [Yudisium Registration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Yudisium registration ID (UUID)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               mahasiswaId:
 *                 type: string
 *                 format: uuid
 *               program:
 *                 type: string
 *                 example: Reguler
 *               dosenWaliId:
 *                 type: string
 *                 format: uuid
 *               dosenPembimbing1Id:
 *                 type: string
 *                 format: uuid
 *               dosenPembimbing2Id:
 *                 type: string
 *                 format: uuid
 *               judulTugasAkhirIndonesia:
 *                 type: string
 *                 example: Implementasi Sistem Informasi Akademik
 *               judulTugasAkhirInggris:
 *                 type: string
 *                 example: Implementation of Academic Information System
 *               ipk:
 *                 type: number
 *                 format: float
 *                 example: 3.75
 *               tak:
 *                 type: integer
 *                 example: 45
 *               tglSidang:
 *                 type: string
 *                 format: date-time
 *                 example: 2026-08-15T09:30:00.000Z
 *               skemaSidang:
 *                 type: string
 *                 example: Reguler
 *               pengajuanCumlaude:
 *                 type: string
 *                 example: Cumlaude
 *               skemaCumlaude:
 *                 type: string
 *                 example: Publikasi Jurnal
 *               evidenCumlaude:
 *                 type: string
 *                 example: Publikasi IEEE International Conference on Software Engineering 2026
 *     responses:
 *       200:
 *         description: Yudisium registration updated successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Access denied (Admin only)
 *       404:
 *         description: Yudisium registration or referenced entity not found
 */
router.put(
  "/:id/admin-edit",
  verifyToken,
  authorize("ADMIN"),
  validate(adminEditYudisiumSchema),
  editYudisiumRegistrationByAdmin,
);

/**
 * @swagger
 * /api/yudisium-registrations/submit:
 *   post:
 *     summary: Submit yudisium registration
 *     tags: [Yudisium Registration]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - id
 *               - program
 *               - ipk
 *               - tak
 *               - tglSidang
 *               - judulTugasAkhirIndonesia
 *               - judulTugasAkhirInggris
 *               - mahasiswaId
 *             properties:
 *               id:
 *                 type: string
 *                 description: Registration UUID
 *               program:
 *                 type: string
 *                 example: Reguler
 *               ipk:
 *                 type: number
 *                 format: float
 *                 example: 3.75
 *               tak:
 *                 type: integer
 *                 example: 45
 *               tglSidang:
 *                 type: string
 *                 format: date-time
 *                 example: 2026-08-15T09:30:00.000Z
 *                 description: Tanggal dan waktu pelaksanaan sidang (format ISO 8601)
 *               judulTugasAkhirIndonesia:
 *                 type: string
 *                 example: Implementasi Sistem Informasi Akademik
 *               judulTugasAkhirInggris:
 *                 type: string
 *                 example: Implementation of Academic Information System
 *               skemaSidang:
 *                 type: string
 *                 example: Sidang Reguler
 *               pengajuanCumlaude:
 *                 type: string
 *                 example: Pengajuan Cumlaude
 *               skemaCumlaude:
 *                 type: string
 *                 example: Publikasi Jurnal
 *               evidenCumlaude:
 *                 type: string
 *                 description: Masukan nama jurnal/conference publikasi Tugas Akhir anda atau predikat juara+nama lomba sesuai bidang keilmuan tingkat nasional/internasional
 *                 example: Juara 1 Pagelaran Mahasiswa Nasional Bidang TIK (GEMASTIK) 2025\nPublikasi IEEE International Conference on Software Engineering 2026
 *               mahasiswaId:
 *                 type: string
 *                 description: Mahasiswa UUID
 *               dosenWaliId:
 *                 type: string
 *                 description: Dosen Wali UUID
 *               dosenPembimbing1Id:
 *                 type: string
 *                 description: Dosen Pembimbing 1 UUID
 *               dosenPembimbing2Id:
 *                 type: string
 *                 description: Dosen Pembimbing 2 UUID
 *               yudisiumPeriodId:
 *                 type: string
 *                 description: Yudisium Period UUID
 *               yudisiumRegistrationPeriodId:
 *                 type: string
 *                 description: Yudisium Registration Period UUID
 *     responses:
 *       200:
 *         description: Yudisium registration submitted successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Invalid token
 *       404:
 *         description: Mahasiswa or lecturer not found
 *       500:
 *         description: Internal server error
 */
router.post(
  "/submit",
  verifyToken,
  authorize("MAHASISWA"),
  validate(submitYudisiumSchema),
  submitYudisiumRegistration,
);

/**
 * @swagger
 * /api/yudisium-registrations/{id}:
 *   delete:
 *     summary: Delete yudisium registration
 *     tags: [Yudisium Registration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Yudisium registration ID (UUID)
 *     responses:
 *       200:
 *         description: Yudisium registration deleted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Invalid token
 *       404:
 *         description: Yudisium registration not found
 *       500:
 *         description: Internal server error
 */
router.delete(
  "/:id",
  verifyToken,
  authorize("ADMIN"),
  deleteYudisiumRegistration,
);

/**
 * @swagger
 * /api/yudisium-registrations/{id}/uploads:
 *   post:
 *     summary: Upload a file for a yudisium registration
 *     tags: [Yudisium Registration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Yudisium registration ID (UUID)
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - file
 *               - category
 *               - name
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: The file to upload (PDF)
 *               category:
 *                 type: string
 *                 description: The category/slug of this requirement file
 *                 example: BERKAS LEMBAR REVISI TA
 *               name:
 *                 type: string
 *                 description: Human readable name of the file
 *                 example: Lembar Revisi Tugas Akhir
 *     responses:
 *       200:
 *         description: File uploaded/updated successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Yudisium registration not found
 *       500:
 *         description: Internal server error
 */
router.post(
  "/:id/uploads",
  verifyToken,
  authorize("MAHASISWA"),
  upload("yudisium-requirements").single("file"),
  uploadYudisiumRegistrationFile,
);

/**
 * @swagger
 * /api/yudisium-registrations/{id}/uploads:
 *   get:
 *     summary: Get uploaded files for a yudisium registration
 *     tags: [Yudisium Registration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Yudisium registration ID (UUID)
 *     responses:
 *       200:
 *         description: Uploaded files retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Invalid token
 *       404:
 *         description: Yudisium registration not found
 */
router.get("/:id/uploads", verifyToken, getYudisiumRegistrationFiles);

/**
 * @swagger
 * /api/yudisium-registrations/uploads/{uploadId}/download:
 *   get:
 *     summary: Download yudisium registration upload by ID
 *     tags: [Yudisium Registration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: uploadId
 *         required: true
 *         schema:
 *           type: string
 *         description: Upload ID (UUID)
 *     responses:
 *       200:
 *         description: File download
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Invalid token
 *       404:
 *         description: Upload not found
 */
router.get(
  "/uploads/:uploadId/download",
  verifyToken,
  downloadYudisiumRegistrationFile,
);

/**
 * @swagger
 * /api/yudisium-registrations/{id}/approve:
 *   put:
 *     summary: Approve yudisium registration (validasi berkas & pesan)
 *     tags: [Yudisium Registration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Yudisium registration ID (UUID)
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               yudisiumPeriodId:
 *                 type: string
 *                 nullable: true
 *                 description: ID periode yudisium tujuan (UUID, opsional)
 *               message:
 *                 type: string
 *                 nullable: true
 *                 description: Pesan atau catatan persetujuan untuk mahasiswa (opsional)
 *               yudisiumRegistrationUploadIds:
 *                 type: array
 *                 nullable: true
 *                 items:
 *                   type: string
 *                 description: Daftar ID berkas yang valid
 *     responses:
 *       200:
 *         description: Yudisium registration approved successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Registration, admin or period not found
 */
router.put(
  "/:id/approve",
  verifyToken,
  authorize("ADMIN"),
  validate(approveYudisiumSchema),
  approveYudisiumRegistration,
);

/**
 * @swagger
 * /api/yudisium-registrations/{id}/finalize:
 *   put:
 *     summary: Finalize yudisium registration (penetapan periode, cumlaude, dan status kelulusan)
 *     tags: [Yudisium Registration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Yudisium registration ID (UUID)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - yudisiumPeriodId
 *               - pengajuanCumlaudeFinal
 *               - skemaCumlaudeFinal
 *               - statusKelulusan
 *             properties:
 *               yudisiumPeriodId:
 *                 type: string
 *                 description: ID periode yudisium tujuan (UUID)
 *               statusKelulusan:
 *                 type: string
 *                 description: Status kelulusan yudisium (misal "LULUS", "TIDAK LULUS")
 *               pengajuanCumlaudeFinal:
 *                 type: string
 *                 description: Status pengajuan cumlaude final yang disetujui
 *               skemaCumlaudeFinal:
 *                 type: string
 *                 description: Skema cumlaude final yang disetujui
 *               message:
 *                 type: string
 *                 nullable: true
 *                 description: Pesan atau catatan finalisasi (opsional)
 *     responses:
 *       200:
 *         description: Yudisium registration finalized successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Registration, admin or period not found
 */
router.put(
  "/:id/finalize",
  verifyToken,
  authorize("ADMIN"),
  validate(finalizeYudisiumSchema),
  finalizeYudisiumRegistration,
);

/**
 * @swagger
 * /api/yudisium-registrations/{id}/reject:
 *   put:
 *     summary: Reject / request revision for yudisium registration
 *     tags: [Yudisium Registration]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Yudisium registration ID (UUID)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - message
 *             properties:
 *               message:
 *                 type: string
 *                 description: Pesan atau alasan penolakan/permintaan revisi
 *               isEdit:
 *                 type: string
 *                 format: date-time
 *                 description: Tenggat waktu revisi jika mahasiswa diperkenankan mengedit (ISO 8601)
 *               yudisiumRegistrationUploadIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                 description: Daftar ID berkas yang valid
 *     responses:
 *       200:
 *         description: Yudisium registration rejected / revision requested successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Registration or admin not found
 */
router.put(
  "/:id/reject",
  verifyToken,
  authorize("ADMIN"),
  validate(rejectYudisiumSchema),
  rejectYudisiumRegistration,
);

export default router;
