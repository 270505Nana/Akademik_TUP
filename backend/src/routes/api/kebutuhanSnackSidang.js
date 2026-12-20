import express from "express";
import { listKebutuhanSnackSidang } from "../../controllers/kebutuhanSnackSidangController.js";
import { verifyToken } from "../../middlewares/auth.js";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import { listKebutuhanSnackSidangQuerySchema } from "../../schemas/kebutuhanSnackSidangSchema.js";

const router = express.Router();

// GET /api/kebutuhan-snack-sidang - Khusus Admin, Kaprodi, dan Admin Prodi
router.get(
  "/",
  verifyToken,
  authorize("ADMIN", "DOSEN_KAPRODI", "ADMIN_PRODI"),
  validate(listKebutuhanSnackSidangQuerySchema, "query"),
  listKebutuhanSnackSidang,
);

export default router;
