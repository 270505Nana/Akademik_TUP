import asyncHandler from "express-async-handler";
import {
  getPaginationParams,
  formatPaginationResponse,
} from "../utils/paginationHelper.js";
import { getAcademicAccessContext } from "../middlewares/authorize.js";
import * as skemaPenilaianService from "../services/skemaPenilaianService.js";

export const getSkemaPenilaians = asyncHandler(async (req, res) => {
  const paginationParams = getPaginationParams(req.query);
  const access = await getAcademicAccessContext(req);

  const { total, items } = await skemaPenilaianService.getSkemaPenilaians(
    {
      ...req.query,
      skip: paginationParams.skip,
      take: paginationParams.take,
    },
    access,
  );

  return res.json(formatPaginationResponse(items, total, paginationParams));
});

export const getSkemaPenilaianById = asyncHandler(async (req, res) => {
  const access = await getAcademicAccessContext(req);
  const data = await skemaPenilaianService.getSkemaPenilaianById(
    req.params.id,
    access,
  );

  return res.json({ data });
});

export const createSkemaPenilaian = asyncHandler(async (req, res) => {
  const access = await getAcademicAccessContext(req);
  const data = await skemaPenilaianService.createSkemaPenilaian(
    req.body,
    access,
  );

  return res.status(201).json({
    message: "Skema penilaian berhasil dibuat",
    data,
  });
});

export const updateSkemaPenilaian = asyncHandler(async (req, res) => {
  const access = await getAcademicAccessContext(req);
  const data = await skemaPenilaianService.updateSkemaPenilaian(
    req.params.id,
    req.body,
    access,
  );

  return res.json({
    message: "Skema penilaian berhasil diperbarui",
    data,
  });
});

export const activateSkemaPenilaian = asyncHandler(async (req, res) => {
  const access = await getAcademicAccessContext(req);
  const data = await skemaPenilaianService.activateSkemaPenilaian(
    req.params.id,
    access,
  );

  return res.json({
    message: "Skema penilaian berhasil diaktifkan",
    data,
  });
});

export const deleteSkemaPenilaian = asyncHandler(async (req, res) => {
  const access = await getAcademicAccessContext(req);
  await skemaPenilaianService.deleteSkemaPenilaian(req.params.id, access);

  return res.json({
    message: "Skema penilaian berhasil dihapus",
  });
});
