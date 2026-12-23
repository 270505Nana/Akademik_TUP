export const mapSkemaPerhitungan = (skema) => {
    if (!skema) return null;

    const studyProgram = skema.cloProdi?.skemaPenilaianProdi?.studyProgram;
    return {
        id: skema.id,
        bobotRataRataPembimbing: Number(skema.bobotRataRataPembimbing),
        bobotRataRataPenguji: Number(skema.bobotRataRataPenguji),
        cloProdiId: skema.cloProdiId,
        skemaPenilaianProdiId: skema.cloProdi?.skemaPenilaianProdiId ?? null,
        studyProgramId: skema.cloProdi?.skemaPenilaianProdi?.studyProgramId ?? null,
        studyProgram: studyProgram ? {
            id: studyProgram.id,
            name: studyProgram.name,
        } : undefined,
        cloProdi: skema.cloProdi ? {
            id: skema.cloProdi.id,
            name: skema.cloProdi.name,
        } : undefined,
        createdAt: skema.createdAt,
        updatedAt: skema.updatedAt,
    };
};

export const mapSkemaPerhitunganList = (skemaList) => {
    if (!Array.isArray(skemaList)) return [];
    return skemaList.map(mapSkemaPerhitungan);
};