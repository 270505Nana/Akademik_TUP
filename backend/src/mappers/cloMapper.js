import { mapStudyProgram } from "./studyProgramMapper.js";
import { mapSubclo } from "./subcloMapper.js";

export { mapSubclo };

/**
 * Mapper untuk CLO (Course Learning Outcomes)
 */
export const mapClo = (clo) => {
  if (!clo) return null;

  const result = {
    id: clo.id,
    name: clo.name,
    description: clo.description,
    forPembimbing: clo.forPembimbing ?? true,
    forPenguji: clo.forPenguji ?? true,
    skemaPenilaianProdiId: clo.skemaPenilaianProdiId,
    studyProgramId: clo.skemaPenilaianProdi?.studyProgramId ?? null,
    createdAt: clo.createdAt,
    updatedAt: clo.updatedAt,
    deletedAt: clo.deletedAt ?? null,
  };

  if (clo.skemaPenilaianProdi !== undefined) {
    result.skemaPenilaianProdi = clo.skemaPenilaianProdi
      ? {
          id: clo.skemaPenilaianProdi.id,
          skemaSidang: clo.skemaPenilaianProdi.skemaSidang,
          isActive: clo.skemaPenilaianProdi.isActive,
          studyProgramId: clo.skemaPenilaianProdi.studyProgramId,
        }
      : null;

    if (clo.skemaPenilaianProdi?.studyProgram !== undefined) {
      result.studyProgram = clo.skemaPenilaianProdi.studyProgram
        ? mapStudyProgram(clo.skemaPenilaianProdi.studyProgram)
        : null;
    }
  }

  if (clo.subcloProdi !== undefined) {
    result.subcloProdi = Array.isArray(clo.subcloProdi)
      ? clo.subcloProdi.map(mapSubclo)
      : [];
  }

  return result;
};
