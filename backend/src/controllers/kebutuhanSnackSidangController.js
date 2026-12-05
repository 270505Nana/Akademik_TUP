import asyncHandler from "express-async-handler";
import {
  getPaginationParams,
  formatPaginationResponse,
} from "../utils/paginationHelper.js";
import * as kebutuhanSnackSidangService from "../services/kebutuhanSnackSidangService.js";

/**
 * Mengambil daftar kebutuhan snack sidang (paginated, filter prodi & tglSidang, sort by tglSidang).
 */
export const listKebutuhanSnackSidang = asyncHandler(async (req, res) => {
  const paginationParams = getPaginationParams(req.query);
  const { search, studyProgramId, tglSidang, sort } = req.query;

  const { total, items } =
    await kebutuhanSnackSidangService.getKebutuhanSnackSidang({
      user: req.user,
      dosen: req.dosen || null,
      search,
      studyProgramId,
      tglSidang,
      sort,
      ...paginationParams,
    });

  res.json(formatPaginationResponse(items, total, paginationParams));
});
