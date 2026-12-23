import express from "express";
import {
  getSkemaPenilaians,
  getSkemaPenilaianById,
  createSkemaPenilaian,
  updateSkemaPenilaian,
  activateSkemaPenilaian,
  deleteSkemaPenilaian,
} from "../../controllers/skemaPenilaianController.js";
import { verifyToken } from "../../middlewares/auth.js";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import {
  listSkemaPenilaianQuerySchema,
  createSkemaPenilaianSchema,
  updateSkemaPenilaianSchema,
} from "../../schemas/skemaPenilaianSchema.js";

const router = express.Router();

router.get(
  "/",
  verifyToken,
  validate(listSkemaPenilaianQuerySchema, "query"),
  getSkemaPenilaians,
);

router.post(
  "/",
  verifyToken,
  authorize("ADMIN", "DOSEN_KETUAKK", "DOSEN_KAPRODI"),
  validate(createSkemaPenilaianSchema),
  createSkemaPenilaian,
);

router.get("/:id", verifyToken, getSkemaPenilaianById);

router.put(
  "/:id",
  verifyToken,
  authorize("ADMIN", "DOSEN_KETUAKK", "DOSEN_KAPRODI"),
  validate(updateSkemaPenilaianSchema),
  updateSkemaPenilaian,
);

router.patch(
  "/:id/activate",
  verifyToken,
  authorize("ADMIN", "DOSEN_KETUAKK", "DOSEN_KAPRODI"),
  activateSkemaPenilaian,
);

router.delete(
  "/:id",
  verifyToken,
  authorize("ADMIN", "DOSEN_KETUAKK", "DOSEN_KAPRODI"),
  deleteSkemaPenilaian,
);

export default router;
