/**
 * Mapper untuk Sub CLO (Sub Course Learning Outcomes)
 */
export const mapSubclo = (subclo) => {
  if (!subclo) return null;

  const result = {
    id: subclo.id,
    name: subclo.name,
    description: subclo.description,
    cloProdiId: subclo.cloProdiId,
    createdAt: subclo.createdAt,
    updatedAt: subclo.updatedAt,
    deletedAt: subclo.deletedAt ?? null,
  };

  if (subclo.cloProdi !== undefined) {
    result.cloProdi = subclo.cloProdi
      ? {
          id: subclo.cloProdi.id,
          name: subclo.cloProdi.name,
          description: subclo.cloProdi.description,
          skemaPenilaianProdiId: subclo.cloProdi.skemaPenilaianProdiId,
          studyProgramId:
            subclo.cloProdi.skemaPenilaianProdi?.studyProgramId ?? null,
          createdAt: subclo.cloProdi.createdAt,
          updatedAt: subclo.cloProdi.updatedAt,
          deletedAt: subclo.cloProdi.deletedAt ?? null,
          ...(subclo.cloProdi.skemaPenilaianProdi?.studyProgram !== undefined
            ? { studyProgram: subclo.cloProdi.skemaPenilaianProdi.studyProgram }
            : {}),
        }
      : null;
  }

  return result;
};
