import { AuthProvider } from "./context/AuthContext";
import { StudentProvider } from "./context/StudentContext";
import { Routes, Route, Navigate } from "react-router-dom";

import 'bootstrap-icons/font/bootstrap-icons.css';
import LandingPage from "./pages/landing/LandingPage";
import PusatInformasiTA from "./pages/landing/PusatInformasiTA";
import LoginPage from "./pages/auth/Login";
import RegisterPage from "./pages/auth/Register";
import LengkapiData from "./pages/mahasiswa/lengkapidata";
import DashboardMahasiswa from "./pages/mahasiswa/Dashboard";
import DashboardAkademik from "./pages/admin/dashboard";
import DashboardDosen from "./pages/dosen/dashboard";
import JadwalNilaiSidang from "./pages/dosen/JadwalNilaiSidang";
import InputNilaiSidang from "./pages/dosen/InputNilaiSidang";
import MahasiswaBimbingan from "./pages/dosen/MahasiswaBimbingan";
import RegistrasiTATUP from "./pages/dosen/RegistrasiTATUP";
import PenjadwalanSidang from "./pages/dosen/PenjadwalanSidang";
import KelolaCLO from "./pages/dosen/KelolaCLO";
import KelolaAdminProdiKaprodi from "./pages/dosen/kelolaadminprodikaprodi";
import PengajuanSK from "./pages/mahasiswa/pengajuanSK";
import PembaruanSK from "./pages/mahasiswa/pembaruanSK";
import RevisiSidang from "./pages/mahasiswa/revisisidang";
import PermohonanSK from "./pages/admin/permohonanSK";
import AturPeriodeSidang from "./pages/admin/aturperiodesidang";
import DetailMahasiswaPeriodeSidang from "./pages/admin/detailmhsperiodesidang";
import AturPeriodeYudisium from "./pages/admin/aturperiodeyudisium";
import DetailMahasiswaPeriodeYudisium from "./pages/admin/detailmhsperiodeyudisium";
import AturBerkas from "./pages/admin/KelolaBerkas";
import UploadSKL from "./pages/admin/UploadSKL";
import UploadTranskrip from "./pages/admin/UploadTranskrip";
import RegistrasiSidang from "./pages/admin/RegistrasiSidang";
import RegistrasiYudisium from "./pages/admin/RegistrasiYudisium";
import ProtectedRoute from "./components/common/protectedRoute";
import PendaftaranSidang from "./pages/mahasiswa/pendaftaransidang";
import PendaftaranYudisium from "./pages/mahasiswa/pendaftaranyudisium";
import UnduhBerkasKelulusan from "./pages/mahasiswa/UnduhBerkasKelulusan";
import KelolaDataDosen from "./pages/admin/keloladatadosen";
import PenjadwalanSidangAdmin from "./pages/admin/penjadwalansidang";
import KelolaPusatInformasi from "./pages/admin/PusatInformasi";
import KelolaAdminProdi from './pages/admin/KelolaAdminProdi';
import DashboardAdminProdi from "./pages/dosen/dashboardadminprodi";

const App = () => {
  return (
    <AuthProvider>
      <StudentProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/pusat-informasi" element={<PusatInformasiTA />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route
            path="/lengkapi-data"
            element={
              <ProtectedRoute allowedRoles={["MAHASISWA"]}>
                <LengkapiData />
              </ProtectedRoute>
            }
          />

          <Route
            path="/mahasiswa/dashboard"
            element={
              <ProtectedRoute allowedRoles={["MAHASISWA"]} requireCompleteProfile={true}>
                <DashboardMahasiswa />
              </ProtectedRoute>
            }
          />

          <Route
            path="/mahasiswa/pengajuan-sk"
            element={
              <ProtectedRoute allowedRoles={["MAHASISWA"]} requireCompleteProfile={true}>
                <PengajuanSK />
              </ProtectedRoute>
            }
          />
          <Route
            path="/mahasiswa/pembaruan-sk"
            element={
              <ProtectedRoute allowedRoles={["MAHASISWA"]} requireCompleteProfile={true}>
                <PembaruanSK />
              </ProtectedRoute>
            }
          />

          <Route
            path="/mahasiswa/pendaftaran-sidang"
            element={
              <ProtectedRoute allowedRoles={["MAHASISWA"]} requireCompleteProfile={true}>
                <PendaftaranSidang />
              </ProtectedRoute>
            }
          />
          <Route
            path="/mahasiswa/pendaftaran-yudisium"
            element={
              <ProtectedRoute allowedRoles={["MAHASISWA"]} requireCompleteProfile={true}>
                <PendaftaranYudisium />
              </ProtectedRoute>
            }
          />
          <Route
            path="/mahasiswa/unduh-berkas"
            element={
              <ProtectedRoute allowedRoles={["MAHASISWA"]} requireCompleteProfile={true}>
                <UnduhBerkasKelulusan />
              </ProtectedRoute>
            }
          />
          <Route
            path="/mahasiswa/unduh-skl-transkrip"
            element={
              <ProtectedRoute allowedRoles={["MAHASISWA"]} requireCompleteProfile={true}>
                <UnduhBerkasKelulusan />
              </ProtectedRoute>
            }
          />
          <Route
            path="/mahasiswa/revisi-sidang"
            element={
              <ProtectedRoute allowedRoles={["MAHASISWA"]} requireCompleteProfile={true}>
                <RevisiSidang />
              </ProtectedRoute>
            }
          />

          <Route
            path="/akademik/verifikasi-yudisium"
            element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <RegistrasiYudisium />
              </ProtectedRoute>
            }
          />

          <Route
            path="/akademik/kelola-admin-prodi"
            element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <KelolaAdminProdi />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dosen/dashboard"
            element={
              <ProtectedRoute allowedRoles={["DOSEN"]}>
                <DashboardDosen />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dosen/kelola-clo"
            element={
              <ProtectedRoute allowedRoles={["DOSEN"]}>
                <KelolaCLO />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dosen/kelola-admin-prodi"
            element={
              <ProtectedRoute allowedRoles={["DOSEN"]}>
                <KelolaAdminProdiKaprodi />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dosen/jadwal-nilai-sidang"
            element={
              <ProtectedRoute allowedRoles={["DOSEN"]}>
                <JadwalNilaiSidang />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dosen/input-nilai/:id"
            element={
              <ProtectedRoute allowedRoles={["DOSEN"]}>
                <InputNilaiSidang />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dosen/mahasiswa-bimbingan"
            element={
              <ProtectedRoute allowedRoles={["DOSEN"]}>
                <MahasiswaBimbingan />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dosen/registrasi-ta-tup"
            element={
              <ProtectedRoute allowedRoles={["DOSEN"]}>
                <RegistrasiTATUP />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dosen/penjadwalan-sidang"
            element={
              <ProtectedRoute allowedRoles={["DOSEN"]}>
                <PenjadwalanSidang />
              </ProtectedRoute>
            }
          />

          <Route
            path="/akademik/dashboard"
            element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <DashboardAkademik />
              </ProtectedRoute>
            }
          />
          <Route
            path="/akademik/atur-periode/sidang"
            element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <AturPeriodeSidang />
              </ProtectedRoute>
            }
          />
          <Route
            path="/akademik/atur-periode/sidang/detail"
            element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <DetailMahasiswaPeriodeSidang />
              </ProtectedRoute>
            }
          />
          <Route
            path="/akademik/atur-periode/yudisium"
            element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <AturPeriodeYudisium />
              </ProtectedRoute>
            }
          />
          <Route
            path="/akademik/atur-periode/yudisium/detail"
            element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <DetailMahasiswaPeriodeYudisium />
              </ProtectedRoute>
            }
          />
          <Route
            path="/akademik/permohonan-sk"
            element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <PermohonanSK />
              </ProtectedRoute>
            }
          />

          <Route
            path="/akademik/atur-berkas"
            element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <AturBerkas />
              </ProtectedRoute>
            }
          />

          <Route
            path="/akademik/registrasi-sidang-all"
            element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <RegistrasiSidang />
              </ProtectedRoute>
            }
          />
          <Route
            path="/akademik/penjadwalan-sidang"
            element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <PenjadwalanSidangAdmin />
              </ProtectedRoute>
            }
          />

          <Route
            path="/akademik/data-dosen"
            element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <KelolaDataDosen />
              </ProtectedRoute>
            }
          />

          <Route
            path="/akademik/pusat-informasi"
            element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <KelolaPusatInformasi />
              </ProtectedRoute>
            }
          />

          <Route
            path="/akademik/upload-skl"
            element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <UploadSKL />
              </ProtectedRoute>
            }
          />

          <Route
            path="/akademik/upload-transkrip"
            element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <UploadTranskrip />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin-prodi/dashboard"
            element={
              <ProtectedRoute allowedRoles={["ADMIN_PRODI"]}>
                <DashboardAdminProdi />
              </ProtectedRoute>
            }
          />

          <Route
            path="/forbidden"
            element={
              <div className="forbidden-page">
                <h2>403 — Akses Ditolak</h2>
                <p>Kamu tidak memiliki izin untuk mengakses halaman ini.</p>
              </div>
            }
          />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </StudentProvider>
    </AuthProvider>
  );
};

export default App;