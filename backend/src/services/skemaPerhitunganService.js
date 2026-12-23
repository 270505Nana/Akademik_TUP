import prisma from "../config/prisma.js";
import { getPaginationParams, formatPaginationResponse } from "../utils/paginationHelper.js";
import { checkActivePendingRequest } from "./approvalService.js";

const skemaModel = prisma.skemaPerhitunganNilaiBeritaAcaraTugasAkhirProdi;

const throwError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    throw error;
};

const findActiveOrThrow = async (id) => {
    const skema = await skemaModel.findFirst({
        where: { id, deletedAt: null },
        include: {
            cloProdi: {
                include: {
                    skemaPenilaianProdi: {
                        include: { studyProgram: true },
                    },
                },
            },
        },
    });
    if (!skema) throwError(404, "Skema Perhitungan Nilai tidak ditemukan");
    return skema;
};

export const createSkemaPerhitungan = async (data, access) => {
    const cloProdi = await prisma.cloProdi.findFirst({
        where: { id: data.cloProdiId, deletedAt: null },
        include: {
            skemaPenilaianProdi: {
                include: { studyProgram: true },
            },
        },
    });
    if (!cloProdi || !cloProdi.skemaPenilaianProdi || cloProdi.skemaPenilaianProdi.deletedAt) {
        throwError(404, "CLO tidak ditemukan");
    }

    const studyProgramId = cloProdi.skemaPenilaianProdi.studyProgramId;

    if (access.isRestrictedKaprodi) {
        if (!access.studyProgramId || studyProgramId !== access.studyProgramId) {
            throwError(403, "Access denied. Ketua Prodi hanya dapat membuat data untuk program studinya sendiri.");
        }
    } else if (access.isRestrictedKetuaKK) {
        if (!access.allowedStudyProgramIds.includes(studyProgramId)) {
            throwError(403, "Access denied. Ketua KK hanya dapat membuat data untuk program studi yang terhubung dengan kelompok keahliannya.");
        }
    } else if (!access.isFullAccess) {
        throwError(403, "Access denied. Hanya Admin, Ketua KK, atau Ketua Prodi yang dapat mengakses.");
    }

    const existing = await skemaModel.findFirst({
        where: { cloProdiId: data.cloProdiId, deletedAt: null },
    });
    if (existing) throwError(409, "Skema perhitungan untuk CLO ini sudah ada");

    if (access.isRestrictedKaprodi) {
        const changeRequest = await prisma.approvalChangeRequest.create({
            data: {
                entityType: "SKEMA_PERHITUNGAN",
                action: "CREATE",
                targetId: null,
                title: `Penambahan Skema Perhitungan (CLO: ${cloProdi.name})`,
                payload: {
                    bobotRataRataPembimbing: data.bobotRataRataPembimbing,
                    bobotRataRataPenguji: data.bobotRataRataPenguji,
                    cloProdiId: data.cloProdiId
                },
                oldData: null,
                status: "PENDING",
                studyProgramId,
                requestedById: access.dosen.id,
            },
        });
        return { isPending: true, data: changeRequest };
    }
    const result = await skemaModel.create({
        data: { 
            bobotRataRataPembimbing: data.bobotRataRataPembimbing, 
            bobotRataRataPenguji: data.bobotRataRataPenguji, 
            cloProdiId: data.cloProdiId
        },
        include: {
            cloProdi: {
                include: {
                    skemaPenilaianProdi: {
                        include: { studyProgram: true },
                    },
                },
            },
        },
    });
    return { isPending: false, data: result };
};

export const getSkemaPerhitungans = async (query, access) => {
    const paginationParams = getPaginationParams(query);
    const { studyProgramId, skemaPenilaianProdiId, cloProdiId, sortBy, sortOrder } = query;

    const where = { deletedAt: null };
    const skemaPenilaianWhere = { deletedAt: null };

    if (access.isRestrictedKaprodi) {
        if (!access.studyProgramId) throwError(403, "Access denied. Akun Ketua Prodi belum terasosiasi dengan Program Studi manapun.");
        if (studyProgramId && studyProgramId !== access.studyProgramId) {
            throwError(403, "Access denied. Ketua Prodi hanya dapat mengakses data untuk program studinya sendiri.");
        }
        skemaPenilaianWhere.studyProgramId = access.studyProgramId;
    } else if (access.isRestrictedKetuaKK) {
        if (access.allowedStudyProgramIds.length === 0) throwError(403, "Access denied. Kelompok Keahlian belum terhubung dengan Program Studi manapun.");
        if (studyProgramId) {
            if (!access.allowedStudyProgramIds.includes(studyProgramId)) throwError(403, "Access denied. Ketua KK tidak dapat mengakses prodi ini.");
            skemaPenilaianWhere.studyProgramId = studyProgramId;
        } else {
            skemaPenilaianWhere.studyProgramId = { in: access.allowedStudyProgramIds };
        }
    } else if (studyProgramId) {
        skemaPenilaianWhere.studyProgramId = studyProgramId;
    }

    where.cloProdi = {
        deletedAt: null,
        skemaPenilaianProdi: skemaPenilaianWhere,
        ...(skemaPenilaianProdiId ? { skemaPenilaianProdiId } : {}),
    };

    if (cloProdiId) where.cloProdiId = cloProdiId;

    const orderDirection = (sortOrder || "asc").toLowerCase() === "desc" ? "desc" : "asc";
    const sortField = (sortBy || "createdAt").trim();

    let orderBy = { createdAt: orderDirection };
    if (sortField === "bobotRataRataPembimbing") {
        orderBy = { bobotRataRataPembimbing: orderDirection };
    } else if (sortField === "bobotRataRataPenguji") {
        orderBy = { bobotRataRataPenguji: orderDirection };
    } else if (sortField === "createdAt") {
        orderBy = { createdAt: orderDirection };
    }
    
    const [total, skemaList] = await Promise.all([
        skemaModel.count({ where }),
        skemaModel.findMany({
            where,
            skip: paginationParams.skip,
            take: paginationParams.take,
            include: {
                cloProdi: {
                    include: {
                        skemaPenilaianProdi: {
                            include: { studyProgram: true },
                        },
                    },
                },
            },
            orderBy,
        }),
    ]);
    
    return formatPaginationResponse(skemaList, total, paginationParams);
};

export const getSkemaPerhitunganById = async (id, access) => {
    const skema = await findActiveOrThrow(id);
    const studyProgramId = skema.cloProdi?.skemaPenilaianProdi?.studyProgramId;

    if (access.isRestrictedKaprodi && studyProgramId !== access.studyProgramId) {
        throwError(403, "Access denied.");
    } else if (access.isRestrictedKetuaKK && !access.allowedStudyProgramIds.includes(studyProgramId)) {
        throwError(403, "Access denied.");
    }

    return skema;
};

export const updateSkemaPerhitungan = async (id, data, access) => {
    const existing = await findActiveOrThrow(id);
    const studyProgramId = existing.cloProdi?.skemaPenilaianProdi?.studyProgramId;

    if (access.isRestrictedKaprodi) {
        if (studyProgramId !== access.studyProgramId) throwError(403, "Access denied.");

        const newBobotPembimbing = data.bobotRataRataPembimbing ?? Number(existing.bobotRataRataPembimbing);
        const newBobotPenguji = data.bobotRataRataPenguji ?? Number(existing.bobotRataRataPenguji);
        
        if (Math.abs(newBobotPembimbing + newBobotPenguji - 1) >= 0.001) {
            throwError(400, "Total kombinasi bobot pembimbing + penguji harus 1 (100%)");
        }

        const payload = { bobotRataRataPembimbing: newBobotPembimbing, bobotRataRataPenguji: newBobotPenguji };

        const existingPending = await checkActivePendingRequest({ entityType: "SKEMA_PERHITUNGAN", targetId: id });
        if (existingPending) {
            if (existingPending.requestedById === access.dosen.id) {
                const updatedRequest = await prisma.approvalChangeRequest.update({
                    where: { id: existingPending.id },
                    data: {
                        action: "UPDATE",
                        title: `Pembaruan Skema Perhitungan (CLO: ${existing.cloProdi.name})`,
                        payload,
                    },
                });
                return { isPending: true, isUpdatedPending: true, data: updatedRequest };
            } else {
                throwError(409, `Data ini sedang dalam proses permohonan persetujuan oleh pengguna lain.`);
            }
        }

        const changeRequest = await prisma.approvalChangeRequest.create({
            data: {
                entityType: "SKEMA_PERHITUNGAN",
                action: "UPDATE",
                targetId: id,
                title: `Pembaruan Skema Perhitungan (CLO: ${existing.cloProdi.name})`,
                payload,
                oldData: { bobotRataRataPembimbing: existing.bobotRataRataPembimbing, bobotRataRataPenguji: existing.bobotRataRataPenguji },
                status: "PENDING",
                studyProgramId,
                requestedById: access.dosen.id,
            },
        });
        return { isPending: true, data: changeRequest };
    } else if (access.isRestrictedKetuaKK && !access.allowedStudyProgramIds.includes(studyProgramId)) {
        throwError(403, "Access denied.");
    } else if (!access.isFullAccess && !access.isRestrictedKetuaKK) {
        throwError(403, "Access denied. Hanya Admin, Ketua KK, atau Ketua Prodi yang dapat mengakses.");
    }

    const newBobotPembimbing = data.bobotRataRataPembimbing ?? Number(existing.bobotRataRataPembimbing);
    const newBobotPenguji = data.bobotRataRataPenguji ?? Number(existing.bobotRataRataPenguji);
    if (Math.abs(newBobotPembimbing + newBobotPenguji - 1) >= 0.001) throwError(400, "Total kombinasi bobot pembimbing + penguji harus 1 (100%)");

    const result = await skemaModel.update({
        where: { id },
        data: { ...data },
        include: {
            cloProdi: {
                include: {
                    skemaPenilaianProdi: {
                        include: { studyProgram: true },
                    },
                },
            },
        },
    });
    return { isPending: false, data: result };
};

export const deleteSkemaPerhitungan = async (id, access) => {
    const existing = await findActiveOrThrow(id);
    const studyProgramId = existing.cloProdi?.skemaPenilaianProdi?.studyProgramId;

    if (access.isRestrictedKaprodi) {
        if (studyProgramId !== access.studyProgramId) throwError(403, "Access denied.");

        const existingPending = await checkActivePendingRequest({ entityType: "SKEMA_PERHITUNGAN", targetId: id });
        if (existingPending) {
            if (existingPending.requestedById === access.dosen.id) {
                const updatedRequest = await prisma.approvalChangeRequest.update({
                    where: { id: existingPending.id },
                    data: { action: "DELETE", title: `Penghapusan Skema Perhitungan (CLO: ${existing.cloProdi.name})`, payload: {} },
                });
                return { isPending: true, isUpdatedPending: true, data: updatedRequest };
            } else {
                throwError(409, `Data ini sedang dalam proses permohonan persetujuan oleh pengguna lain.`);
            }
        }

        const changeRequest = await prisma.approvalChangeRequest.create({
            data: {
                entityType: "SKEMA_PERHITUNGAN",
                action: "DELETE",
                targetId: id,
                title: `Penghapusan Skema Perhitungan (CLO: ${existing.cloProdi.name})`,
                payload: {},
                oldData: { bobotRataRataPembimbing: existing.bobotRataRataPembimbing, bobotRataRataPenguji: existing.bobotRataRataPenguji },
                status: "PENDING",
                studyProgramId,
                requestedById: access.dosen.id,
            },
        });
        return { isPending: true, data: changeRequest };
    } else if (access.isRestrictedKetuaKK && !access.allowedStudyProgramIds.includes(studyProgramId)) {
        throwError(403, "Access denied.");
    } else if (!access.isFullAccess && !access.isRestrictedKetuaKK) {
        throwError(403, "Access denied. Hanya Admin, Ketua KK, atau Ketua Prodi yang dapat mengakses.");
    }

    return await skemaModel.update({
        where: { id },
        data: { deletedAt: new Date() },
    });
};

export const getBobotUntukClo = async (cloProdiId) => {
    const skema = await skemaModel.findFirst({
        where: { cloProdiId, deletedAt: null },
    });

    if (!skema) throwError(404, "Skema perhitungan belum diatur untuk CLO ini");
    
    return {
        pembimbing: Number(skema.bobotRataRataPembimbing),
        penguji: Number(skema.bobotRataRataPenguji),
    };
};
