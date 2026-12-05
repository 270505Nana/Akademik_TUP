import asyncHandler from "express-async-handler";
import {
  getPaginationParams,
  formatPaginationResponse,
} from "../utils/paginationHelper.js";
import * as adminProdiService from "../services/adminProdiService.js";

/**
 * Membentuk objek aktor dari request untuk validasi scope di service.
 */
const buildActor = (req) => ({
  role: req.user?.role,
  dosen: req.dosen || null,
});

// Daftar Admin Prodi (paginated, search, filter prodi, sort)
export const listAdminProdis = asyncHandler(async (req, res) => {
  const paginationParams = getPaginationParams(req.query);
  const { search, studyProgramId, sort } = req.query;

  const { total, adminProdis } = await adminProdiService.getAdminProdis({
    search,
    studyProgramId,
    sort,
    ...paginationParams,
    actor: buildActor(req),
  });

  res.json(formatPaginationResponse(adminProdis, total, paginationParams));
});

// Detail Admin Prodi berdasarkan ID
export const findAdminProdiById = asyncHandler(async (req, res) => {
  const data = await adminProdiService.getAdminProdiById(
    req.params.id,
    buildActor(req),
  );

  res.json({ data });
});

// Buat akun Admin Prodi baru
export const createAdminProdi = asyncHandler(async (req, res) => {
  const { adminProdi, generatedPassword } =
    await adminProdiService.createAdminProdi(req.body, buildActor(req));

  res.status(201).json({
    message: "Admin Prodi berhasil dibuat",
    data: adminProdi,
    generatedPassword,
  });
});

// Update data Admin Prodi
export const updateAdminProdi = asyncHandler(async (req, res) => {
  const data = await adminProdiService.updateAdminProdi(
    req.params.id,
    req.body,
    buildActor(req),
  );

  res.json({
    message: "Admin Prodi berhasil diperbarui",
    data,
  });
});

// Hapus akun Admin Prodi
export const deleteAdminProdi = asyncHandler(async (req, res) => {
  await adminProdiService.deleteAdminProdi(req.params.id, buildActor(req));

  res.json({
    message: "Admin Prodi berhasil dihapus",
  });
});
