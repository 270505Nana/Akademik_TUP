/**
 * Mapper untuk Skema Penilai Prodi
 */
export const mapSkemaPenilai = (item) => {
  if (!item) return null;

  const result = {
    id: item.id,
    peran: item.peran,
    bobot: item.bobot,
    skemaPenilaianProdiId: item.skemaPenilaianProdiId,
    studyProgramId: item.skemaPenilaianProdi?.studyProgramId ?? null,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    deletedAt: item.deletedAt ?? null,
  };

  if (item.skemaPenilaianProdi !== undefined) {
    result.skemaPenilaianProdi = item.skemaPenilaianProdi
      ? {
          id: item.skemaPenilaianProdi.id,
          skemaSidang: item.skemaPenilaianProdi.skemaSidang,
          isActive: item.skemaPenilaianProdi.isActive,
          studyProgramId: item.skemaPenilaianProdi.studyProgramId,
        }
      : null;

    if (item.skemaPenilaianProdi?.studyProgram !== undefined) {
      const sp = item.skemaPenilaianProdi.studyProgram;
      result.studyProgram = sp
        ? {
            id: sp.id,
            name: sp.name,
            facultyId: sp.facultyId,
            isActive: sp.isActive,
            createdAt: sp.createdAt,
            updatedAt: sp.updatedAt,
            deletedAt: sp.deletedAt ?? null,
          }
        : null;
    }
  }

  return result;
};
