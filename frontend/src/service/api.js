import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

const api = axios.create({
  baseURL: BASE_URL,
  headers: { "Content-Type": "application/json" },
});

// ------------------------------------------- INTERCEPTORS -------------------------------------------

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("simta_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("simta_user");
      localStorage.removeItem("simta_token");
      localStorage.removeItem("student_data");

      const event = new CustomEvent("auth-expired", {
        detail: {
          message: "Maaf sesi anda sudah habis, silahkan login kembali",
        },
      });
      window.dispatchEvent(event);

      sessionStorage.setItem("simta_expired_msg", "Maaf sesi kamu sudah habis, silakan login kembali.");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  },
);

// ------------------------------------------- AUTH -------------------------------------------
export const registerUser = async ({ name, email, no_telp, password, confirmPassword }) => {
  const response = await api.post("/api/auth/register", {
    name, email, phone: no_telp, password, confirmPassword,
  });
  return response.data;
};

export const loginUser = async ({ email, password }) => {
  const response = await api.post("/api/auth/login", { email, password });
  return response.data;
};

// ------------------------------------------- MAHASISWA SIDE-------------------------------------------
// Gabungkan request yang sedang berjalan untuk userId sama (tanpa cache)
const studentDataInFlight = new Map();

export const getStudentData = async (userId) => {
  const key = String(userId);
  if (studentDataInFlight.has(key)) return studentDataInFlight.get(key);

  const request = api
    .get(`/api/mahasiswa/${userId}`)
    .then((response) => response.data)
    .finally(() => studentDataInFlight.delete(key));

  studentDataInFlight.set(key, request);
  return request;
};

export const saveStudentData = async (userId, payload) => {
  const response = await api.put(`/api/mahasiswa/${userId}`, payload);
  return response.data;
};

// ------------------------------------------- MAHASISWA SIDE SK-------------------------------------------
export const getSKTARequest = async (studentId) => {
  try {
    const response = await api.get(`/api/permohonan-skta/mahasiswa/${studentId}`);
    return response.data?.data || response.data;
  } catch (error) {
    if (error.response && error.response.status === 404) {
      return null;
    }
    throw error;
  }
};

export const submitSKTARequest = async ({
  id,
  proposalTitleId,
  proposalTitleEn,
  studentId,
  mahasiswaId,
  dosenPembimbing1Id,
  dosenPembimbing2Id,
  researchGroupId,
  evidence,
  category,
}) => {
  const formData = new FormData();

  if (id) formData.append("id", String(id));
  if (proposalTitleId) formData.append("judulProposalIndonesia", proposalTitleId);
  if (proposalTitleEn) formData.append("judulProposalInggris", proposalTitleEn);

  formData.append("mahasiswaId", String(mahasiswaId || studentId));

  // Wajib kirim category di dalam FormData (req.body) agar backend tidak fallback ke "Permohonan Baru"
  if (category) {
    formData.append("category", String(category));
  }

  // Ambil .value jika dikirim dalam bentuk objek react-select
  const d1 = dosenPembimbing1Id?.value ?? dosenPembimbing1Id;
  const d2 = dosenPembimbing2Id?.value ?? dosenPembimbing2Id;

  if (d1) formData.append("dosenPembimbing1Id", String(d1));
  if (d2) formData.append("dosenPembimbing2Id", String(d2));
  if (researchGroupId) formData.append("researchGroupId", String(researchGroupId));
  if (evidence) formData.append("evidence", evidence);

  const endpoint = category
    ? `/api/permohonan-skta?category=${encodeURIComponent(category)}`
    : "/api/permohonan-skta";

  const response = await api.post(endpoint, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
};

export const submitFinalSKTARequest = async (payload) => {
  const response = await api.post("/api/permohonan-skta/submit", payload, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
};

export const resubmitSKTARequest = async ({ sktaRequestId, studentId, mahasiswaId, proposalTitleId, proposalTitleEn, dosenPembimbing1Id, dosenPembimbing2Id, researchGroupId, evidence }) => {
  const formData = new FormData();
  const activeStudentId = mahasiswaId || studentId;

  if (activeStudentId) formData.append("mahasiswaId", String(activeStudentId));
  if (proposalTitleId) formData.append("judulProposalIndonesia", proposalTitleId);
  if (proposalTitleEn) formData.append("judulProposalInggris", proposalTitleEn);
  if (dosenPembimbing1Id) formData.append("dosenPembimbing1Id", String(dosenPembimbing1Id));
  if (dosenPembimbing2Id) formData.append("dosenPembimbing2Id", String(dosenPembimbing2Id));
  if (researchGroupId) formData.append("researchGroupId", String(researchGroupId));
  if (evidence) formData.append("evidence", evidence);

  const response = await api.patch(`/api/permohonan-skta/${sktaRequestId}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
};

export const getSKTAResponse = async (sktaRequestId) => {
  try {
    const response = await api.get(`/api/permohonan-skta/${sktaRequestId}`);
    return response.data?.data ?? response.data;
  } catch (err) {
    if (err.response?.status === 404) return null;
    throw err;
  }
};

// ------------------------------------------- DOSEN -------------------------------------------
export const getLecturerData = async (userId) => {
  const response = await api.get(`/api/dosen/${userId}`);
  return response.data;
};

export const getAllDosen = async (params = {}) => {
  const response = await api.get('/api/dosen', { params });
  return response.data;
};

export const getPenjadwalanSidang = async (params = {}) => {
  try {
    const response = await api.get('/api/penjadwalan-sidang', { params });
    return response.data;
  } catch (err) {
    console.error('Error fetching penjadwalan sidang:', err);
    throw err;
  }
};

export const getPengujiOptions = async (params = {}) => {
  try {
    const list = await getAllLecturers({ sortBy: 'name', ...params });
    return Array.isArray(list) ? list : [];
  } catch (err) {
    console.error('Error fetching penguji options:', err);
    throw err;
  }
};

export const setPengujiSidang = async (id, payload) => {
  const response = await api.put(`/api/penjadwalan-sidang/${id}/set-penguji`, payload);
  return response.data;
};

export const setPengujiSidangBatch = async (payload) => {
  const response = await api.put('/api/penjadwalan-sidang/set-penguji/batch', payload);
  return response.data;
};

export const getResearchGroups = async () => {
  const response = await api.get('/api/research-groups');
  return response.data?.data ?? response.data;
};

export const toggleDosenKetuaKK = async (dosenId) => {
  const response = await api.patch(`/api/dosen/${dosenId}/toggle-ketua-kk`);
  return response.data;
};

export const updateDosenKK = async (dosenId, { nip, name, researchGroupId, kodeDosen }) => {
  const response = await api.put(`/api/dosen/${dosenId}`, {
    nip, name, researchGroupId, kodeDosen,
  });

  return response.data;
};

// ------------------------------------------- RESEARCH GROUPS (CRUD) -------------------------------------------
export const createResearchGroup = async (payload) => {
  const response = await api.post('/api/research-groups', payload);
  return response.data?.data ?? response.data;
};

export const updateResearchGroup = async (id, payload) => {
  const response = await api.put(`/api/research-groups/${id}`, payload);
  return response.data?.data ?? response.data;
};

export const deleteResearchGroup = async (id) => {
  const response = await api.delete(`/api/research-groups/${id}`);
  return response.data;
};

// ------------------------------------------- ADMIN (Permohonan SK & Sidang) -------------------------------------------
export const getAcademicStaffData = async (userId) => {
  const response = await api.get(`/api/admin/${userId}`);
  return response.data?.data ?? response.data;
};

export const getAllSktaRequests = async (params = {}) => {
  try {
    const response = await api.get("/api/permohonan-skta", { params });
    return response.data?.data ?? response.data;
  } catch (err) {
    console.error("Error fetching all SKTA requests:", err);
    throw err;
  }
};

export const getSktaRequestById = async (id) => {
  const response = await api.get(`/api/permohonan-skta/${id}`);
  return response.data;
};

export const getSktaResponseByRequestId = async (sktaRequestId) => {
  try {
    const response = await api.get(`/api/permohonan-skta/${sktaRequestId}`);
    return response.data?.data ?? response.data;
  } catch (err) {
    if (err.response?.status === 404) return null;
    throw err;
  }
};

export const getSktaResponseUploadByStudentId = async (studentId) => {
  try {
    const response = await api.get(`/api/permohonan-skta/mahasiswa/${studentId}`);
    return response.data?.data ?? response.data;
  } catch (err) {
    if (err.response?.status === 404) return null;
    throw err;
  }
};

export const createOrUpdateSktaResponse = async (payload) => {
  if (payload instanceof FormData) {
    const existingId = payload.get('id');
    if (existingId) {
      payload.delete('id');
      return api.put(`/api/permohonan-skta/${existingId}`, payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });
    }
    return api.post("/api/permohonan-skta", payload, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  }

  const { id, ...data } = payload;
  if (id) {
    return api.put(`/api/permohonan-skta/${id}`, data);
  }
  return api.post("/api/permohonan-skta", data);
};

export const uploadSkFinal = async (sktaResponseId, file) => {
  const formData = new FormData();
  formData.append("skta", file);

  const response = await api.put(`/api/permohonan-skta/${sktaResponseId}/approve`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data?.data ?? response.data;
};

export const downloadFileFromUrl = async (url) => {
  const response = await api.get(url, { responseType: 'blob' });
  return response.data;
};

export const downloadEvidence = async (id) => {
  const response = await api.get(`/api/permohonan-skta/${id}/download/evidence`, { responseType: 'blob' });
  return response.data;
};

export const getEvidenceUploadsByStudentId = async (studentId) => {
  try {
    const response = await api.get(`/api/permohonan-skta/${studentId}`);
    const requestData = response.data?.data ?? response.data;
    return requestData?.evidenceUploadPath ? [requestData] : [];
  } catch (err) {
    if (err.response?.status === 404) return [];
    throw err;
  }
};

export const downloadSK = async (id) => {
  const response = await api.get(`/api/permohonan-skta/${id}/download/skta`, { responseType: "blob" });
  let filename = null;
  const disposition = response.headers?.["content-disposition"];
  if (disposition && disposition.includes("filename=")) {
    const filenameMatch = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
    if (filenameMatch && filenameMatch[1]) {
      filename = filenameMatch[1].replace(/['"]/g, "").trim();
    }
  }
  const blob = response.data;
  if (blob && filename) {
    blob.filename = filename;
  }
  return blob;
};

export const uploadDokumenValidasi = async (studentId, pdfBlob, namaFile) => {
  const formData = new FormData();
  formData.append('studentId', String(studentId));
  formData.append('name', namaFile || `Dokumen_Validasi_SKTA_${studentId}`);
  formData.append('dokumenFile', pdfBlob, `validasi-skta-${studentId}.pdf`);

  const response = await api.post('/api/dokumen-validasi-skta', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  return response.data?.data ?? response.data;
};

export const approvePermohonanSK = async (permohonanId, payload) => {
  const formData = new FormData();
  formData.append("adminId", payload.adminId);
  formData.append("hasUploadedFinalProposal", payload.hasUploadedFinalProposal);
  formData.append("hasTakenLanguageTest", payload.hasTakenLanguageTest);

  if (payload.expDate) formData.append("expDate", payload.expDate);
  if (payload.sktaFile) formData.append("skta", payload.sktaFile);

  const response = await api.put(`/api/permohonan-skta/${permohonanId}/approve`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data?.data ?? response.data;
};

export const rejectPermohonanSK = async (permohonanId, payload) => {
  const response = await api.put(`/api/permohonan-skta/${permohonanId}/reject`, {
    message: payload.message,
    adminId: payload.adminId,
    isEdit: payload.isEdit,
  });
  return response.data?.data ?? response.data;
};

// ------------------------------------------- SIDANG STUDENT -------------------------------------------
export const getSidangRegistrationByStudentId = async (studentId) => {
  try {
    const response = await api.get(`/api/sidang-registrations/student/${studentId}`);
    return response.data?.data ?? response.data;
  } catch (err) {
    if (err.response?.status === 404) return null;
    throw err;
  }
};

// Mahasiswa menandai info jadwal sidang sudah dibaca
export const markInfoPenjadwalanRead = async (sidangRegistrationId) => {
  const response = await api.patch(`/api/penjadwalan-sidang/${sidangRegistrationId}/toggle-read-info-penjadwalan`);
  return response.data?.data ?? response.data;
};

export const saveSidangRegistration = async (payload) => {
  const response = await api.post("/api/sidang-registrations/", payload);
  return response.data?.data ?? response.data;
};

export const uploadSidangRegistrationFile = async (registrationId, payload) => {
  const formData = new FormData();
  formData.append("file", payload.file);
  formData.append("slug", payload.slug);
  formData.append("name", payload.name);

  const response = await api.post(`/api/sidang-registrations/${registrationId}/uploads`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data?.data ?? response.data;
};

export const submitSidangRegistration = async (payload) => {
  const response = await api.post("/api/sidang-registrations/submit", payload);
  return response.data?.data ?? response.data;
};

// Cek anggota kelompok Capstone berdasarkan judul (nama & NIM disensor BE)
export const cekKelompokCapstone = async (judul) => {
  const response = await api.get("/api/sidang-registrations/cek-kelompok-capstone", {
    params: { judul },
  });
  const data = response.data?.data ?? response.data;
  return Array.isArray(data) ? data : [];
};

// ------------------------------------------- YUDISIUM STUDENT -------------------------------------------
export const saveYudisiumRegistration = async (payload) => {
  const response = await api.post("/api/yudisium-registrations/", payload);
  return response.data?.data ?? response.data;
};

export const uploadYudisiumRegistrationFile = async (registrationId, payload) => {
  const formData = new FormData();
  formData.append("file", payload.file);
  formData.append("slug", payload.slug);
  formData.append("name", payload.name);

  const response = await api.post(
    `/api/yudisium-registrations/${registrationId}/uploads`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } }
  );
  return response.data?.data ?? response.data;
};

export const submitYudisiumRegistration = async (payload) => {
  const response = await api.post("/api/yudisium-registrations/submit", payload);
  return response.data?.data ?? response.data;
};

export const getYudisiumTemplates = async () => {
  try {
    const response = await api.get('/api/templates?limit=all');
    const data = response.data?.data ?? response.data ?? response;
    const arr = Array.isArray(data) ? data : (data.data || []);
    return arr.filter(t => t.category && t.category.toLowerCase().includes('yudisium'));
  } catch (e) {
    console.error("Gagal mengambil template yudisium:", e);
    return [];
  }
};

export const getMyYudisiumRegistrations = async (mahasiswaId) => {
  try {
    const response = await api.get(`/api/yudisium-registrations/student/${mahasiswaId}`);
    const data = response.data?.data ?? response.data;
    return Array.isArray(data) ? data : (data ? [data] : []);
  } catch (e) {
    console.error("Gagal mengambil data registrasi yudisium:", e);
    return [];
  }
};

// ---------------------------------------- YUDISIUM ADMIN -------------------------------------------
export const getAllYudisiumRegistrations = async (params = {}) => {
  const response = await api.get('/api/yudisium-registrations', {
    params: { limit: 'all', ...params },
  });
  return response.data?.data || response.data || [];
};

export const getYudisiumRegistrationById = async (id) => {
  const response = await api.get(`/api/yudisium-registrations/${id}`);
  return response.data?.data ?? response.data;
};

// Admin edit data yudisium tanpa mengubah status (schema strict)
export const adminEditYudisiumRegistration = async (registrationId, payload) => {
  const response = await api.put(`/api/yudisium-registrations/${registrationId}/admin-edit`, payload);
  return response.data?.data ?? response.data;
};

export const approveYudisiumRegistration = async (registrationId, payload) => {
  const response = await api.put(`/api/yudisium-registrations/${registrationId}/approve`, payload);
  return response.data?.data ?? response.data;
};

// Finalisasi yudisium (predikat dihitung BE)
export const finalizeYudisiumRegistration = async (registrationId, payload) => {
  const response = await api.put(`/api/yudisium-registrations/${registrationId}/finalize`, payload);
  return response.data?.data ?? response.data;
};

export const rejectYudisiumRegistration = async (registrationId, payload) => {
  const response = await api.put(`/api/yudisium-registrations/${registrationId}/reject`, payload);
  return response.data?.data ?? response.data;
};

export const downloadYudisiumRegistrationUpload = async (uploadId) => {
  const response = await api.get(`/api/yudisium-registrations/uploads/${uploadId}/download`, { responseType: 'blob' });
  return response.data;
};

export const exportYudisiumRegistrations = async (params = {}) => {
  const cleanParams = {};
  if (params.yudisiumPeriodId) {
    cleanParams.yudisiumPeriodId = String(params.yudisiumPeriodId).trim();
  }

  try {
    const response = await api.get('/api/yudisium-registrations/export', {
      params: cleanParams,
      responseType: 'blob',
    });

    if (response.data?.type === 'application/json') {
      const errorText = await response.data.text();
      const errorJson = JSON.parse(errorText);
      throw new Error(errorJson.message || 'Gagal mengekspor data yudisium.');
    }

    let filename = 'Export_Yudisium.xlsx';
    const disposition = response.headers?.['content-disposition'];
    if (disposition && disposition.includes('filename=')) {
      const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
      if (match && match[1]) filename = match[1].replace(/['"]/g, '').trim();
    }

    return { blob: response.data, filename };
  } catch (err) {
    if (err.response?.data instanceof Blob) {
      try {
        const errorText = await err.response.data.text();
        const errorJson = JSON.parse(errorText);
        throw new Error(errorJson.message || 'Gagal mengekspor data yudisium.');
      } catch (parseErr) {
        if (parseErr instanceof SyntaxError) {
          throw new Error('Gagal memproses file export dari server.');
        }
        throw parseErr;
      }
    }
    throw err;
  }
};

// ------------------------------------------- SIDANG ADMIN -------------------------------------------
export const getAllSidangRegistrations = async (params = {}) => {
  const response = await api.get('/api/sidang-registrations', { params });
  return response.data;
};

export const getSidangRegistrationById = async (id) => {
  const response = await api.get(`/api/sidang-registrations/${id}`);
  return response.data?.data ?? response.data;
};

export const adminEditSidangRegistration = async (id, payload) => {
  const response = await api.put(`/api/sidang-registrations/${id}/admin-edit`, payload);
  return response.data?.data ?? response.data;
};

export const getSidangRegistrationUploads = async (registrationId) => {
  try {
    const response = await api.get(`/api/sidang-registrations/${registrationId}/uploads`);
    return response.data?.data ?? response.data ?? [];
  } catch (err) {
    if (err.response?.status === 404) return [];
    throw err;
  }
};

export const downloadSidangRegistrationUpload = async (uploadId) => {
  const response = await api.get(`/api/sidang-registrations/uploads/${uploadId}/download`, { responseType: 'blob' });
  return response.data;
};

export const getSidangRegistrationResponse = async (sidangRegistrationId) => {
  try {
    const response = await api.get(`/api/sidang-registration-responses/registration/${sidangRegistrationId}`);
    return response.data?.data ?? response.data;
  } catch (err) {
    if (err.response?.status === 404) return null;
    throw err;
  }
};

export const getAllSidangRegistrationResponses = async () => {
  const response = await api.get('/api/sidang-registration-responses');
  return response.data?.data ?? response.data;
};

export const getSidangRegistrationResponseById = async (id) => {
  const response = await api.get(`/api/sidang-registration-responses/${id}`);
  return response.data?.data ?? response.data;
};

export const createSidangRegistrationResponse = async (sidangRegistrationId, payload) => {
  const response = await api.post('/api/sidang-registration-responses', {
    sidangRegistrationId,
    ...payload
  });
  return response.data?.data ?? response.data;
};

export const updateSidangRegistrationResponse = async (id, payload) => {
  const response = await api.put(`/api/sidang-registration-responses/${id}`, payload);
  return response.data?.data ?? response.data;
};

export const deleteSidangRegistrationResponse = async (id) => {
  const response = await api.delete(`/api/sidang-registration-responses/${id}`);
  return response.data;
};

export const upsertSidangRegistrationResponse = async (payload, existingId) => {
  if (existingId) {
    return updateSidangRegistrationResponse(existingId, payload);
  }
  return createSidangRegistrationResponse(payload.sidangRegistrationId, payload);
};

export const approveSidangRegistration = async (registrationId, payload) => {
  const response = await api.put(`/api/sidang-registrations/${registrationId}/approve`, payload);
  return response.data?.data ?? response.data;
};

export const rejectSidangRegistration = async (registrationId, payload) => {
  const response = await api.put(`/api/sidang-registrations/${registrationId}/reject`, payload);
  return response.data?.data ?? response.data;
};

// ----------------------------------------- PENJADWALAN SIDANG ADMIN -----------------------------------------
export const setJadwalSidangAdmin = async (id, payload) => {
  const response = await api.put(`/api/penjadwalan-sidang/${id}/set-jadwal`, payload);
  return response.data;
};

export const setJadwalSidangBatchAdmin = async (payload) => {
  const response = await api.put(`/api/penjadwalan-sidang/set-jadwal/batch`, payload);
  return response.data;
};

// Admin mengatur penguji sekaligus tanggal & ruangan
export const setPengujiJadwalSidangAdmin = async (id, payload) => {
  const response = await api.put(`/api/penjadwalan-sidang/${id}/set-penguji-jadwal`, payload);
  return response.data;
};

export const toggleLockJadwalAdmin = async (id) => {
  const response = await api.patch(`/api/penjadwalan-sidang/${id}/toggle-lock`);
  return response.data;
};

// Publish / batal publish jadwal satu periode pelaksanaan (admin)
export const togglePublishJadwalPeriode = async (sidangPeriodId) => {
  const response = await api.patch(`/api/penjadwalan-sidang/period/${sidangPeriodId}/toggle-publish`);
  return response.data;
};

export const uploadNotaDinas = async (id, file) => {
  const formData = new FormData();
  formData.append('notaDinasFile', file);
  const response = await api.post(`/api/penjadwalan-sidang/${id}/nota-dinas`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};
export const downloadNotaDinas = async (id) => {
  const response = await api.get(`/api/penjadwalan-sidang/${id}/nota-dinas`);
  return response;
};

// Export penjadwalan (admin) -> zip jadwal + data user; tanpa sidangPeriodId pakai periode aktif/mendatang
export const exportJadwalSidangAdmin = async (params = {}) => {
  try {
    const response = await api.get('/api/penjadwalan-sidang/export', { params, responseType: 'blob' });
    let filename = 'Export_Sidang.zip';
    const disposition = response.headers?.['content-disposition'];
    if (disposition && disposition.includes('filename=')) {
      const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
      if (match && match[1]) filename = match[1].replace(/['"]/g, '').trim();
    }
    return { blob: response.data, filename };
  } catch (err) {
    const data = err.response?.data;
    if (data instanceof Blob) {
      try { err.response.data = JSON.parse(await data.text()); } catch { /* bukan JSON */ }
    }
    throw err;
  }
};


// ------------------------------------------- ETC-------------------------------------------
export const getLecturers = async (params = { limit: 100, sortBy: "name" }) => {
  const safeParams = { ...params };
  if (safeParams.limit === "all" || safeParams.limit > 100) safeParams.limit = 100;
  if (safeParams.sortBy === "a-z") safeParams.sortBy = "name";
  return api.get("/api/dosen", { params: safeParams }).then((r) => r.data?.data ?? r.data);
};

export const getLecturerById = async (id) =>
  api.get(`/api/dosen/${id}`).then((r) => r.data?.data ?? r.data);

export const getAllLecturers = async (params = { sortBy: "name" }) => {
  const firstRes = await api.get("/api/dosen", { params: { ...params, limit: 100, page: 1 } });
  const firstData = firstRes.data?.data ?? (Array.isArray(firstRes.data) ? firstRes.data : []);
  const pagination = firstRes.data?.pagination;

  if (pagination && pagination.totalPages > 1) {
    const pagePromises = [];
    for (let p = 2; p <= pagination.totalPages; p++) {
      pagePromises.push(
        api.get("/api/dosen", { params: { ...params, limit: 100, page: p } })
          .then((r) => r.data?.data ?? (Array.isArray(r.data) ? r.data : []))
      );
    }
    const otherPages = await Promise.all(pagePromises);
    return [firstData, ...otherPages].flat();
  }

  return firstData;
};

export const getFaculties = async () =>
  api.get("/api/faculties", { params: { limit: 'all' } }).then((r) => r.data?.data ?? r.data);

export const getStudyPrograms = async (params = {}) => {
  const safeParams = { ...params };
  if (safeParams.limit === 'all' || safeParams.limit > 100) safeParams.limit = 100;

  const response = await api.get("/api/study-programs", { params: safeParams });
  return response.data?.data ?? response.data;
};

export const getStudyProgramById = async (id) =>
  api.get(`/api/study-programs/${id}`).then((r) => r.data?.data ?? r.data);

// ---------------------------------------- SIDANG PERIODS -------------------------------------------
export const getSidangPeriods = async (params = {}) => {
  try {
    const query = typeof params === 'string' ? { search: params } : params;
    const response = await api.get("/api/sidang-periods", {
      params: { limit: "all", ...query }
    });
    return response.data?.data ?? response.data;
  } catch (err) {
    if (err.response?.status === 404) return null;
    throw err;
  }
};

export const createSidangPeriod = async (payload) => {
  const response = await api.post("/api/sidang-periods", payload);
  return response.data?.data ?? response.data;
};

export const updateSidangPeriod = async (id, payload) => {
  const response = await api.put(`/api/sidang-periods/${id}`, payload);
  return response.data?.data ?? response.data;
};

// ---------------------------------------- YUDISIUM PERIODS -------------------------------------------
export const getYudisiumPeriods = async (params = '') => {
  try {
    const query = typeof params === 'string' ? (params ? { category: params } : {}) : params;
    const response = await api.get("/api/yudisium-periods", {
      params: { limit: "all", ...query }
    });
    return response.data?.data || response.data || [];
  } catch (err) {
    if (err.response?.status === 404) return [];
    throw err;
  }
};

export const getActiveYudisiumPeriod = async () => {
  try {
    const response = await api.get('/api/yudisium-periods', {
      params: { category: 'pendaftaran', limit: 'all' }
    });
    const periods = response.data?.data ?? response.data;
    const list = Array.isArray(periods) ? periods : [];

    const now = new Date();

    const flat = [];
    list.forEach(item => {
      if (!item) return;
      if (item.pendaftaran || item.pelaksanaan) {
        if (item.pendaftaran) flat.push(item.pendaftaran);
        if (item.pelaksanaan) flat.push(item.pelaksanaan);
      } else {
        flat.push(item);
      }
    });

    const activePeriod = flat.find(p => {
      if (!p || !p.startDate || !p.endDate) return false;
      const start = new Date(p.startDate);
      const end = new Date(p.endDate);
      return p.isOpen === true && now >= start && now <= end;
    });

    return activePeriod || null;
  } catch (err) {
    return null;
  }
};

export const createYudisiumPeriod = async (payload) => {
  const response = await api.post("/api/yudisium-periods", payload);
  return response.data?.data ?? response.data;
};

export const updateYudisiumPeriod = async (id, payload) => {
  const response = await api.put(`/api/yudisium-periods/${id}`, payload);
  return response.data?.data ?? response.data;
};

// ------------------------------------------- TEMPLATE -------------------------------------------
export const getTemplatesByCategory = async (category) => {
  const response = await api.get(`/api/templates?category=${encodeURIComponent(category)}&limit=all`);
  const data = response.data?.data ?? response.data;
  return Array.isArray(data) ? data : (data?.data || []);
};

export const getSidangWajibTemplates = () => getTemplatesByCategory("Sidang - Berkas Wajib");

export const getTemplate = async (slug) => {
  const response = await api.get(`/api/templates/${slug}`);
  return response.data?.data ?? response.data;
};

export const downloadTemplate = async (slug) => {
  const meta = await getTemplate(slug);
  const downloadUrl = meta?.url;
  if (!downloadUrl) throw new Error('Download URL tidak ditemukan dalam response.');

  const response = await api.get(downloadUrl, { responseType: 'blob' });
  return {
    blob: response.data,
    name: meta?.name || meta?.filename || `template-${slug}`,
  };
};

export const generateDokumenValidasiSkta = async (permohonanId) => {
  const response = await api.get(`/api/permohonan-skta/${permohonanId}/generate/dokumen-validasi-skta`);
  return response.data?.data ?? response.data;
};

// ------------------------------------------- YUDISIUM REGISTRATIONS (ADMIN) -------------------------------------------
export const getYudisiumRegistrations = async (params = {}) => {
  const response = await api.get('/api/yudisium-registrations', { params });
  return response.data?.data ?? response.data;
};

// ------------------------------------------- SKL UPLOAD (ADMIN) -------------------------------------------
export const listSklUploads = async (params = {}) => {
  const response = await api.get('/api/skl', { params });
  return response.data;
};

export const uploadSkl = async ({ mahasiswaId, name, sklFile }) => {
  const formData = new FormData();
  formData.append('mahasiswaId', mahasiswaId);
  formData.append('name', name);
  formData.append('sklFile', sklFile);
  const response = await api.post('/api/skl', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data?.data ?? response.data;
};

export const downloadSklFile = async (uploadId) => {
  const response = await api.get(`/api/skl/uploads/${uploadId}/download`, {
    responseType: 'blob',
  });
  return response.data;
};

// ------------------------------------------- TRANSKRIP UPLOAD (ADMIN) -------------------------------------------
export const listTranskripUploads = async (params = {}) => {
  const response = await api.get('/api/transkrip', { params });
  return response.data;
};

export const uploadTranskrip = async ({ mahasiswaId, name, transkripFile }) => {
  const formData = new FormData();
  formData.append('mahasiswaId', mahasiswaId);
  formData.append('name', name);
  formData.append('transkripFile', transkripFile);
  const response = await api.post('/api/transkrip', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data?.data ?? response.data;
};

export const downloadTranskripFile = async (uploadId) => {
  const response = await api.get(`/api/transkrip/uploads/${uploadId}/download`, {
    responseType: 'blob',
  });
  return response.data;
};

// ------------------------------------------- MAHASISWA SKL & TRANSKRIP -------------------------------------------
export const getMySklUpload = async (mahasiswaId) => {
  if (!mahasiswaId) return null;

  try {
    const response = await api.get(`/api/skl/${mahasiswaId}`);
    return response.data?.data ?? response.data ?? null;
  } catch (err) {
    if (err.response?.status === 404) return null;
    throw err;
  }
};

export const getMyTranskripUpload = async (mahasiswaId) => {
  if (!mahasiswaId) return null;

  try {
    const response = await api.get(`/api/transkrip/${mahasiswaId}`);
    return response.data?.data ?? response.data ?? null;
  } catch (err) {
    if (err.response?.status === 404) return null;
    throw err;
  }
};

// ------------------------------------------- DOSEN: MAHASISWA BIMBINGAN -------------------------------------------
export const getMahasiswaBimbingan = async (params = {}) => {
  const cleanParams = {};
  if (params.search && params.search.trim() !== '') cleanParams.search = params.search.trim();
  if (params.studyProgramId && params.studyProgramId.trim() !== '') cleanParams.studyProgramId = params.studyProgramId.trim();
  if (params.sortBy && params.sortBy.trim() !== '') cleanParams.sortBy = params.sortBy.trim();
  if (params.page !== undefined && params.page !== null) cleanParams.page = params.page;
  if (params.limit !== undefined && params.limit !== null) cleanParams.limit = params.limit;

  const response = await api.get('/api/mahasiswa-bimbingan', { params: cleanParams });
  return response.data;
};

export const getDosenDashboard = async () => {
  const response = await api.get('/api/dosen/dashboard');
  return response.data?.data ?? response.data;
};

// ------------------------------------------- TEMPLATE MANAGEMENT (CRUD) -------------------------------------------
export const getAllTemplates = async (params = {}) => {
  const response = await api.get('/api/templates', { params });
  return response.data?.data ?? response.data;
};

export const createTemplate = async (payload) => {
  const formData = new FormData();
  formData.append("name", payload.name);
  formData.append("category", payload.category);
  formData.append("isPublish", payload.isPublish);
  formData.append("isRequired", payload.isRequired);

  if (payload.templateFile) {
    formData.append("templateFile", payload.templateFile);
  }

  const response = await api.post("/api/templates", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data?.data ?? response.data;
};

export const updateTemplate = async (id, payload) => {
  const formData = new FormData();

  if (payload.name) formData.append("name", payload.name);
  if (payload.category) formData.append("category", payload.category);
  if (payload.isPublish !== undefined) formData.append("isPublish", payload.isPublish);
  if (payload.isRequired !== undefined) formData.append("isRequired", payload.isRequired);

  if (payload.templateFile instanceof File) {
    formData.append("templateFile", payload.templateFile);
  }

  const response = await api.patch(`/api/templates/${id}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data?.data ?? response.data;
};

export const deleteTemplate = async (id) => {
  const response = await api.delete(`/api/templates/${id}`);
  return response.data;
};

export const toggleTemplatePublish = async (id) => {
  const response = await api.patch(`/api/templates/${id}/toggle-publish`);
  return response.data?.data ?? response.data;
};

export const toggleTemplateRequired = async (id) => {
  const response = await api.patch(`/api/templates/${id}/toggle-required`);
  return response.data?.data ?? response.data;
};

export const getTemplatePreview = async (code) => {
  const response = await api.get(`/api/templates/preview/${code}`, { responseType: 'blob' });
  return response.data;
};

export const downloadTemplateFile = async (code) => {
  const response = await api.get(`/api/templates/download/${code}`, { responseType: 'blob' });
  return response.data;
};

// ------------------------------------------- PUSAT INFORMASI (CRUD) -------------------------------------------
export const getAllPusatInformasi = async (params = {}) => {
  const response = await api.get('/api/pusat-informasi', { params });
  return response.data;
};

export const getPusatInformasiById = async (id) => {
  const response = await api.get(`/api/pusat-informasi/${id}`);
  return response.data?.data ?? response.data;
};

export const createPusatInformasi = async (payload) => {
  const response = await api.post('/api/pusat-informasi', payload);
  return response.data;
};

export const updatePusatInformasi = async (id, payload) => {
  const response = await api.put(`/api/pusat-informasi/${id}`, payload);
  return response.data;
};

export const deletePusatInformasi = async (id) => {
  const response = await api.delete(`/api/pusat-informasi/${id}`);
  return response.data;
};

export const getPusatInformasiPreview = async () => {
  const response = await api.get('/api/pusat-informasi/preview');
  return response.data;
};

export const getPusatInformasiPublic = async () => {
  const response = await api.get('/api/pusat-informasi/public');
  return response.data;
};

// ------------------------------------------- KELOLA RUANGAN (CRUD) -------------------------------------------
export const getAllRuangan = async (params = {}) => {
  const response = await api.get('/api/ruangan', { params });
  return response.data?.data ?? response.data;
};

export const createRuangan = async (payload) => {
  const response = await api.post('/api/ruangan', payload);
  return response.data?.data ?? response.data;
};

export const updateRuangan = async (id, payload) => {
  const response = await api.put(`/api/ruangan/${id}`, payload);
  return response.data?.data ?? response.data;
};

export const deleteRuangan = async (id) => {
  const response = await api.delete(`/api/ruangan/${id}`);
  return response.data;
};

// ------------------------------------------- MANAJEMEN CLO -------------------------------------------
export const getCLOs = async (params = {}) => {
  const safeParams = { ...params };
  if (safeParams.limit === 'all' || safeParams.limit > 100) safeParams.limit = 100;

  const response = await api.get('/api/clo', { params: safeParams });
  return response.data?.data ?? response.data;
};

export const getCLOById = async (id) => {
  const response = await api.get(`/api/clo/${id}`);
  return response.data?.data ?? response.data;
};

export const createCLO = async (payload) => {
  const response = await api.post('/api/clo', payload);
  return response.data?.data ?? response.data;
};

export const updateCLO = async (id, payload) => {
  const response = await api.put(`/api/clo/${id}`, payload);
  return response.data?.data ?? response.data;
};

export const deleteCLO = async (id) => {
  const response = await api.delete(`/api/clo/${id}`);
  return response.data;
};

// ----------------- SUB CLO -----------------
export const getSubCLOs = async (params) => {
  const response = await api.get('/api/subclo', { params });
  return response.data?.data ?? response.data;
};

export const createSubCLO = async (payload) => {
  const response = await api.post('/api/subclo', payload);
  return response.data;
};

export const updateSubCLO = async (id, payload) => {
  const response = await api.put(`/api/subclo/${id}`, payload);
  return response.data;
};

export const deleteSubCLO = async (id) => {
  const response = await api.delete(`/api/subclo/${id}`);
  return response.data;
};

// ----------------- JENIS ASESMEN -----------------
export const getJenisAsesmen = async (params) => {
  const response = await api.get('/api/jenis-asesmen', { params });
  return response.data?.data ?? response.data;
};

export const createJenisAsesmen = async (payload) => {
  const response = await api.post('/api/jenis-asesmen', payload);
  return response.data;
};

export const updateJenisAsesmen = async (id, payload) => {
  const response = await api.put(`/api/jenis-asesmen/${id}`, payload);
  return response.data;
};

export const deleteJenisAsesmen = async (id) => {
  const response = await api.delete(`/api/jenis-asesmen/${id}`);
  return response.data;
};

// ----------------- APPROVAL REQUESTS (CLO) -----------------
export const getApprovalRequests = async (params) => {
  const response = await api.get('/api/approval-requests', { params });
  return response.data?.data ?? response.data;
};

export const approveRequest = async (id) => {
  const response = await api.patch(`/api/approval-requests/${id}/approve`);
  return response.data;
};

export const rejectRequest = async (id, rejectionNote) => {
  const response = await api.patch(`/api/approval-requests/${id}/reject`, { rejectionNote });
  return response.data;
};

export const cancelRequest = async (id) => {
  const response = await api.patch(`/api/approval-requests/${id}/cancel`);
  return response.data;
};

export const exportSktaZip = async (params = {}) => {
  const cleanParams = {};

  if (params.startDate && String(params.startDate).trim() !== "") {
    cleanParams.startDate = String(params.startDate).trim();
  }
  if (params.endDate && String(params.endDate).trim() !== "") {
    cleanParams.endDate = String(params.endDate).trim();
  }
  if (params.dateField && String(params.dateField).trim() !== "") {
    cleanParams.dateField = String(params.dateField).trim();
  }
  if (params.studyProgramId && String(params.studyProgramId).trim() !== "") {
    cleanParams.studyProgramId = String(params.studyProgramId).trim();
  }
  if (params.tahunAngkatan !== undefined && params.tahunAngkatan !== null && String(params.tahunAngkatan).trim() !== "") {
    cleanParams.tahunAngkatan = Number(params.tahunAngkatan);
  }
  if (params.kelasAsal && String(params.kelasAsal).trim() !== "") {
    cleanParams.kelasAsal = String(params.kelasAsal).trim();
  }
  if (params.category && String(params.category).trim() !== "") {
    cleanParams.category = String(params.category).trim();
  }

  try {
    const response = await api.get("/api/permohonan-skta/export-skta", {
      params: cleanParams,
      responseType: "blob",
    });

    if (response.data?.type === "application/json") {
      const errorText = await response.data.text();
      const errorJson = JSON.parse(errorText);
      throw new Error(errorJson.message || "Gagal mengekspor arsip SKTA.");
    }

    let filename = null;
    const disposition = response.headers?.["content-disposition"];
    if (disposition && disposition.includes("filename=")) {
      const filenameMatch = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
      if (filenameMatch && filenameMatch[1]) {
        filename = filenameMatch[1].replace(/['"]/g, "").trim();
      }
    }

    const blob = response.data;
    if (blob && filename) {
      blob.filename = filename;
    }
    return blob;
  } catch (err) {
    if (err.response?.data instanceof Blob) {
      try {
        const errorText = await err.response.data.text();
        const errorJson = JSON.parse(errorText);
        throw new Error(errorJson.message || "Tidak ada file SKTA yang sesuai dengan filter.");
      } catch (parseErr) {
        if (parseErr instanceof SyntaxError) {
          throw new Error("Gagal memproses file ZIP dari server.");
        }
        throw parseErr;
      }
    }
    throw err;
  }
};



// --------------------------------------------- KELOLA ADMIN PRODI NEW---------------------------
export const getAdminProdiList = async (params = {}, signal) => {
  const safeParams = { ...params };
  if (safeParams.limit === "all" || safeParams.limit > 100) {
    safeParams.limit = 100;
  }
  const config = signal ? { params: safeParams, signal } : { params: safeParams };
  const response = await api.get("/api/admin-prodi", config);
  return response.data;
};

export const getAllAdminProdi = async (params = {}, signal) => {
  const firstRes = await getAdminProdiList({ ...params, limit: 100, page: 1 }, signal);
  const firstData = Array.isArray(firstRes?.data)
    ? firstRes.data
    : Array.isArray(firstRes)
      ? firstRes
      : [];
  const totalPages = Number(firstRes?.pagination?.totalPages ?? 1);

  if (totalPages > 1) {
    const pagePromises = [];
    for (let page = 2; page <= totalPages; page += 1) {
      pagePromises.push(
        getAdminProdiList({ ...params, limit: 100, page }, signal).then((res) =>
          Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []
        )
      );
    }
    const otherPages = await Promise.all(pagePromises);
    return [firstData, ...otherPages].flat();
  }

  return firstData;
};

export const createAdminProdi = async ({ email, name, phone, studyProgramId }) => {
  const payload = { email, name, phone };
  if (studyProgramId) {
    payload.studyProgramId = studyProgramId;
  }
  const response = await api.post("/api/admin-prodi", payload);
  return response.data;
};

export const updateAdminProdi = async (id, { email, name, phone, studyProgramId }) => {
  const payload = { email, name, phone };
  if (studyProgramId) {
    payload.studyProgramId = studyProgramId;
  }
  const response = await api.put(`/api/admin-prodi/${encodeURIComponent(id)}`, payload);
  return response.data;
};

// dihalaman kaprodi untuk akses informasi admin prodi
export const getAdminProdiById = async (id, signal) => {
  const config = signal ? { signal } : undefined;
  const response = await api.get(`/api/admin-prodi/${encodeURIComponent(id)}`, config);
  return response.data;
};

export const getKebutuhanSnackSidang = async (params = {}) => {
  const cleanParams = {};
  if (params.search && params.search.trim() !== '') cleanParams.search = params.search.trim();
  if (params.studyProgramId) cleanParams.studyProgramId = params.studyProgramId;
  if (params.tglSidang) cleanParams.tglSidang = params.tglSidang;
  if (params.sort) cleanParams.sort = params.sort;
  if (params.page !== undefined) cleanParams.page = params.page;
  if (params.limit !== undefined) cleanParams.limit = params.limit;

  const response = await api.get('/api/kebutuhan-snack-sidang', { params: cleanParams });
  return response.data;
};
export default api;