import { z } from "zod";

/**
 * Normalisasi query string opsional agar string kosong tidak dianggap sebagai filter aktif.
 */
const optionalTrimmedString = z.preprocess(
  (val) =>
    val === "" || val === null || val === undefined
      ? undefined
      : typeof val === "string"
        ? val.trim()
        : val,
  z.string().optional(),
);

/**
 * Schema validasi query parameters untuk GET /api/kebutuhan-snack-sidang.
 */
export const listKebutuhanSnackSidangQuerySchema = z.object({
  search: optionalTrimmedString,
  studyProgramId: optionalTrimmedString,
  tglSidang: z.preprocess(
    (val) =>
      val === "" || val === null || val === undefined
        ? undefined
        : typeof val === "string"
          ? val.trim()
          : val,
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tglSidang harus YYYY-MM-DD")
      .refine((val) => !isNaN(Date.parse(`${val}T00:00:00.000+07:00`)), {
        message: "Tanggal tglSidang tidak valid",
      })
      .optional(),
  ),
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
    z.string().optional(),
  ),
});
