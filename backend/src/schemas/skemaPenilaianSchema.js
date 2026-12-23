import { z } from "zod";
import { parseBoolean } from "../utils/validationHelper.js";

export const SKEMA_SIDANG_VALUES = [
  "Reguler",
  "Non Sidang",
  "Capstone",
  "Sidang Khusus Prodi",
];

const emptyToUndefined = (val) =>
  val === "" || val === null || val === undefined
    ? undefined
    : typeof val === "string"
      ? val.trim()
      : val;

const skemaSidangEnum = z.enum(SKEMA_SIDANG_VALUES, {
  error:
    "skemaSidang harus salah satu dari: Reguler, Non Sidang, Capstone, Sidang Khusus Prodi",
});

const optionalBoolean = z.preprocess(
  (val) => {
    if (val === "" || val === null || val === undefined) return undefined;
    if (typeof val === "boolean") return val;
    return parseBoolean(val);
  },
  z.boolean().optional(),
);

export const listSkemaPenilaianQuerySchema = z.object({
  search: z.preprocess(emptyToUndefined, z.string().optional()),
  studyProgramId: z.preprocess(emptyToUndefined, z.string().optional()),
  skemaSidang: z.preprocess(emptyToUndefined, skemaSidangEnum.optional()),
  isActive: optionalBoolean,
  sort: z
    .enum(["newest", "oldest"], {
      error: "sort harus salah satu dari: newest, oldest",
    })
    .optional()
    .default("newest"),
  page: z.preprocess(
    (val) => (val === "" || val === null || val === undefined ? undefined : val),
    z.coerce.number().int().min(1).optional(),
  ),
  limit: z.preprocess(
    (val) => (val === "" || val === null || val === undefined ? undefined : val),
    z.coerce.number().int().min(1).max(100).optional(),
  ),
});

export const createSkemaPenilaianSchema = z.object({
  skemaSidang: skemaSidangEnum,
  isActive: optionalBoolean.default(false),
  studyProgramId: z
    .string({ required_error: "ID Program Studi wajib diisi" })
    .trim()
    .min(1, "ID Program Studi wajib diisi"),
});

export const updateSkemaPenilaianSchema = z.object({
  skemaSidang: skemaSidangEnum.optional(),
  isActive: optionalBoolean,
});
