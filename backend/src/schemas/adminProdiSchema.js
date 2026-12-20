import { z } from "zod";
import { EMAIL_DOMAINS } from "../constants/roles.js";

/**
 * Validasi email khusus domain Telkom University (@telkomuniversity.ac.id).
 */
const telkomEmailSchema = z
  .string({ error: "Email wajib diisi" })
  .trim()
  .toLowerCase()
  .email("Format email tidak valid")
  .refine(
    (email) => email.split("@")[1] === EMAIL_DOMAINS.TELKOM,
    {
      message: `Domain email wajib ${EMAIL_DOMAINS.TELKOM}`,
    },
  );

/**
 * Normalisasi string kosong menjadi null sebelum validasi nomor telepon opsional.
 */
const phoneSchema = z.preprocess(
  (val) => (val === "" ? null : val),
  z
    .string()
    .trim()
    .regex(/^\+?[0-9\s-]{8,15}$/, "Nomor telepon tidak valid")
    .optional()
    .nullable(),
);

/**
 * Normalisasi query/body string opsional agar string kosong tidak lolos sebagai nilai valid.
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
 * Schema untuk Query Parameters Daftar Admin Prodi (GET /api/admin-prodi)
 */
export const listAdminProdiQuerySchema = z.object({
  search: optionalTrimmedString,
  studyProgramId: optionalTrimmedString,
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

/**
 * Schema untuk Create Admin Prodi (POST /api/admin-prodi)
 * studyProgramId wajib jika pembuat adalah ADMIN, otomatis jika pembuat adalah KAPRODI (divalidasi di service)
 */
export const createAdminProdiSchema = z.object({
  email: telkomEmailSchema,
  name: z
    .string({ error: "Nama wajib diisi" })
    .trim()
    .min(1, "Nama wajib diisi"),
  phone: phoneSchema,
  studyProgramId: optionalTrimmedString,
});

/**
 * Schema untuk Update Admin Prodi (PUT /api/admin-prodi/:id)
 */
export const updateAdminProdiSchema = z.object({
  email: telkomEmailSchema.optional(),
  name: z
    .string({ error: "Nama wajib berupa teks" })
    .trim()
    .min(1, "Nama tidak boleh kosong")
    .optional(),
  phone: phoneSchema,
  studyProgramId: optionalTrimmedString,
});
