import { mapMahasiswa, mapDosen, mapAdmin } from "./userMapper.js";

export const mapSidangRegistrationToFrontend = (item, req) => {
  if (!item) return null;

  const uploads = item.sidangRegistrationUploads || [];
  const isMahasiswa = req?.user?.role === "MAHASISWA";
  const isSchedulePublished = Boolean(item.sidangPeriod?.isPublished);
  const canViewSchedule =
    !isMahasiswa ||
    (isSchedulePublished && item.status !== "Pendaftaran Diterima");

  return {
    id: item.id,
    periodId: item.periodId,
    sidangPeriodId: item.sidangPeriodId,
    sidangRegistrationPeriodId: item.sidangRegistrationPeriodId,
    isEdit: item.isEdit,
    message: item.message,
    mahasiswaId: item.mahasiswaId,
    program: item.program,
    sks: item.sks,
    ipk: item.ipk,
    tak: item.tak,
    sktaExpDate: item.sktaExpDate,
    judulTugasAkhirIndonesia: item.judulTugasAkhirIndonesia,
    judulTugasAkhirInggris: item.judulTugasAkhirInggris,
    dosenPembimbing1Id: item.dosenPembimbing1Id,
    dosenPembimbing2Id: item.dosenPembimbing2Id,
    dosenWaliId: item.dosenWaliId,
    dosenPenguji1Id: canViewSchedule ? item.dosenPenguji1Id : null,
    dosenPenguji2Id: canViewSchedule ? item.dosenPenguji2Id : null,
    adminId: item.adminId,
    researchGroupId: item.researchGroupId,
    skemaSidang: item.skemaSidang,
    skemaSidangFinal: item.skemaSidangFinal,
    jalurNonSidang: item.jalurNonSidang,
    jalurNonSidangFinal: item.jalurNonSidangFinal,
    lulusTesBahasa: item.lulusTesBahasa,
    skorTesBahasa: item.skorTesBahasa,
    status: item.status,
    isDraft: item.isDraft,
    isLocked: (item.isLocked || isSchedulePublished) ?? false,
    isPublished: canViewSchedule ? isSchedulePublished : false,
    isInfoPenjadwalanReaded: canViewSchedule
      ? (item.isInfoPenjadwalanReaded ?? false)
      : false,
    submittedAt: item.submittedAt,
    reviewNotes: item.reviewNotes,
    tglSidang: canViewSchedule ? item.tglSidang : null,
    waktuMulai: canViewSchedule ? item.waktuMulai : null,
    waktuSelesai: canViewSchedule ? item.waktuSelesai : null,
    ruanganSidangId: canViewSchedule ? (item.ruanganSidangId ?? null) : null,
    ruanganSidang:
      canViewSchedule && item.ruanganSidang
        ? {
            id: item.ruanganSidang.id,
            name: item.ruanganSidang.name ?? null,
            gedung: item.ruanganSidang.gedung ?? null,
          }
        : null,
    linkSidang: canViewSchedule ? item.linkSidang : null,
    beritaAcaraUrl: item.beritaAcaraUrl,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    deletedAt: item.deletedAt,
    mahasiswa: item.mahasiswa ? mapMahasiswa(item.mahasiswa) : null,
    dosenPembimbing1: item.dosenPembimbing1
      ? mapDosen(item.dosenPembimbing1)
      : null,
    dosenPembimbing2: item.dosenPembimbing2
      ? mapDosen(item.dosenPembimbing2)
      : null,
    dosenWali: item.dosenWali ? mapDosen(item.dosenWali) : null,
    dosenPenguji1:
      canViewSchedule && item.dosenPenguji1
        ? mapDosen(item.dosenPenguji1)
        : null,
    dosenPenguji2:
      canViewSchedule && item.dosenPenguji2
        ? mapDosen(item.dosenPenguji2)
        : null,
    admin: item.admin ? mapAdmin(item.admin) : null,
    researchGroup: item.researchGroup
      ? {
          id: item.researchGroup.id,
          name: item.researchGroup.name,
          isActive: item.researchGroup.isActive,
        }
      : null,
    sidangPeriod: item.sidangPeriod
      ? {
          id: item.sidangPeriod.id,
          name: item.sidangPeriod.name,
          startDate: item.sidangPeriod.startDate,
          endDate: item.sidangPeriod.endDate,
          isActive: item.sidangPeriod.isActive,
          isOpen: item.sidangPeriod.isOpen,
        }
      : null,
    sidangRegistrationPeriod: item.sidangRegistrationPeriod
      ? {
          id: item.sidangRegistrationPeriod.id,
          name: item.sidangRegistrationPeriod.name,
          startDate: item.sidangRegistrationPeriod.startDate,
          endDate: item.sidangRegistrationPeriod.endDate,
          isOpen: item.sidangRegistrationPeriod.isOpen,
        }
      : null,
    sidangRegistrationUploads: uploads.map((u) => ({
      id: u.id,
      name: u.name,
      category: u.category,
      filepath: u.filepath,
      isValid: u.isValid,
      sidangRegistrationId: u.sidangRegistrationId,
      downloadUrl: req
        ? `${req.protocol}://${req.get("host")}/api/sidang-registrations/uploads/${u.id}/download`
        : null,
    })),
  };
};
