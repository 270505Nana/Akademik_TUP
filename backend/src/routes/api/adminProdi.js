import express from "express";
import {
  listAdminProdis,
  findAdminProdiById,
  createAdminProdi,
  updateAdminProdi,
  deleteAdminProdi,
} from "../../controllers/adminProdiController.js";
import { verifyToken } from "../../middlewares/auth.js";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import {
  listAdminProdiQuerySchema,
  createAdminProdiSchema,
  updateAdminProdiSchema,
} from "../../schemas/adminProdiSchema.js";

const router = express.Router();

// Seluruh endpoint manajemen Admin Prodi hanya dapat diakses oleh ADMIN dan DOSEN_KAPRODI
router.use(verifyToken, authorize("ADMIN", "DOSEN_KAPRODI"));

// GET /api/admin-prodi - Daftar Admin Prodi (terfilter otomatis untuk Kaprodi)
router.get(
  "/",
  validate(listAdminProdiQuerySchema, "query"),
  listAdminProdis,
);

// GET /api/admin-prodi/:id - Detail Admin Prodi
router.get("/:id", findAdminProdiById);

// POST /api/admin-prodi - Buat akun Admin Prodi baru
router.post(
  "/",
  validate(createAdminProdiSchema, "body"),
  createAdminProdi,
);

// PUT /api/admin-prodi/:id - Perbarui data Admin Prodi
router.put(
  "/:id",
  validate(updateAdminProdiSchema, "body"),
  updateAdminProdi,
);

// DELETE /api/admin-prodi/:id - Hapus akun Admin Prodi
router.delete("/:id", deleteAdminProdi);

export default router;
