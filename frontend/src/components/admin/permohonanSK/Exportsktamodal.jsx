import React, { useState, useEffect, useMemo } from "react";
import { X, Download, RotateCcw, FolderArchive, Info } from "lucide-react";

const getLocalISODate = (offsetDays = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const ExportSktaModal = ({
  isOpen,
  onClose,
  onExport,
  isExporting = false,
  prodiList = [],
  defaultProdi = "all",
  defaultStatus = "Semua",
}) => {
  const normalizedProdiOptions = useMemo(() => {
    if (!Array.isArray(prodiList)) return [];
    return prodiList
      .map((item) => {
        if (typeof item === "string") {
          return { value: item, label: item };
        }
        if (item && typeof item === "object") {
          return {
            value: String(item.id ?? item.name ?? ""),
            label: item.name || String(item.id || ""),
            name: item.name || "",
          };
        }
        return null;
      })
      .filter((item) => item && item.value);
  }, [prodiList]);

  const resolveInitialProdi = () => {
    if (!defaultProdi || defaultProdi === "all") return "";
    const matched = normalizedProdiOptions.find(
      (opt) => opt.value === String(defaultProdi) || opt.label === defaultProdi || opt.name === defaultProdi
    );
    return matched ? matched.value : String(defaultProdi);
  };

  const resolveInitialSkStatus = () => {
    if (defaultStatus === "Disetujui") return "aktif";
    if (defaultStatus === "Kedaluwarsa") return "kedaluwarsa";
    return "all";
  };

  const [studyProgramId, setStudyProgramId] = useState("");
  const [skStatus, setSkStatus] = useState("all");
  const [category, setCategory] = useState("");
  const [tahunAngkatan, setTahunAngkatan] = useState("");
  const [kelasAsal, setKelasAsal] = useState("");
  const [dateField, setDateField] = useState("createdAt");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setStudyProgramId(resolveInitialProdi());
    setSkStatus(resolveInitialSkStatus());
    setCategory("");
    setTahunAngkatan("");
    setKelasAsal("");
    setDateField("createdAt");
    setStartDate("");
    setEndDate("");
  }, [isOpen, defaultProdi, defaultStatus, normalizedProdiOptions]);

  if (!isOpen) return null;

  const handleReset = () => {
    setStudyProgramId("");
    setSkStatus("all");
    setCategory("");
    setTahunAngkatan("");
    setKelasAsal("");
    setDateField("createdAt");
    setStartDate("");
    setEndDate("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const params = {
      studyProgramId,
      category,
      tahunAngkatan,
      kelasAsal,
    };

    if (skStatus === "aktif") {
      params.dateField = "expDate";
      params.startDate = getLocalISODate(0);
    } else if (skStatus === "kedaluwarsa") {
      params.dateField = "expDate";
      params.endDate = getLocalISODate(-1);
    } else {
      if (startDate || endDate) {
        params.dateField = dateField;
      }
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
    }

    onExport(params);
  };

  const isStatusLockedDate = skStatus === "aktif" || skStatus === "kedaluwarsa";

  return (
    <div className="sk-export-modal-overlay" onClick={!isExporting ? onClose : undefined}>
      <div className="sk-export-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="sk-export-modal-header">
          <div className="sk-export-modal-title-wrap">
            <div className="sk-export-modal-icon">
              <FolderArchive size={18} />
            </div>
            <div>
              <h3>Unduh Arsip SKTA (ZIP)</h3>
              <p>Filter berkas SKTA yang telah diterbitkan sebelum mengunduh</p>
            </div>
          </div>
          <button
            type="button"
            className="sk-export-modal-close"
            onClick={onClose}
            disabled={isExporting}
            aria-label="Tutup modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="sk-export-modal-body">
            <div className="sk-export-info-banner">
              <Info size={15} className="sk-export-info-icon" />
              <span>
                Arsip ZIP hanya mengemas permohonan dengan berkas <strong>SKTA yang sudah terbit</strong>. Kosongkan filter jika ingin mengunduh seluruh arsip.
              </span>
            </div>

            <div className="sk-export-form-grid">
              <div className="sk-export-form-group">
                <label htmlFor="export-prodi">Program Studi</label>
                <select
                  id="export-prodi"
                  className="sk-export-control"
                  value={studyProgramId}
                  onChange={(e) => setStudyProgramId(e.target.value)}
                  disabled={isExporting}
                >
                  <option value="">Semua Program Studi</option>
                  {normalizedProdiOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sk-export-form-group">
                <label htmlFor="export-status">Status Masa Berlaku SKTA</label>
                <select
                  id="export-status"
                  className="sk-export-control"
                  value={skStatus}
                  onChange={(e) => setSkStatus(e.target.value)}
                  disabled={isExporting}
                >
                  <option value="all">Semua SKTA Terbit (Aktif & Kedaluwarsa)</option>
                  <option value="aktif">Disetujui (Masih Berlaku)</option>
                  <option value="kedaluwarsa">Kedaluwarsa (Expired)</option>
                </select>
              </div>

              <div className="sk-export-form-group">
                <label htmlFor="export-category">Kategori Permohonan</label>
                <select
                  id="export-category"
                  className="sk-export-control"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  disabled={isExporting}
                >
                  <option value="">Semua Kategori</option>
                  <option value="Permohonan Baru">Permohonan Baru</option>
                  <option value="Perpanjangan SK">Perpanjangan SK</option>
                </select>
              </div>

              <div className="sk-export-form-group">
                <label htmlFor="export-angkatan">Tahun Angkatan</label>
                <input
                  id="export-angkatan"
                  type="number"
                  min="2000"
                  max="2099"
                  placeholder="Contoh: 2022"
                  className="sk-export-control"
                  value={tahunAngkatan}
                  onChange={(e) => setTahunAngkatan(e.target.value)}
                  disabled={isExporting}
                />
              </div>

              <div className="sk-export-form-group">
                <label htmlFor="export-kelas">Kelas Asal</label>
                <input
                  id="export-kelas"
                  type="text"
                  placeholder="Contoh: IF-44-01"
                  className="sk-export-control"
                  value={kelasAsal}
                  onChange={(e) => setKelasAsal(e.target.value)}
                  disabled={isExporting}
                />
              </div>

              <div className="sk-export-form-group">
                <label htmlFor="export-date-field">Kolom Tanggal Acuan</label>
                <select
                  id="export-date-field"
                  className="sk-export-control"
                  value={isStatusLockedDate ? "expDate" : dateField}
                  onChange={(e) => setDateField(e.target.value)}
                  disabled={isExporting || isStatusLockedDate}
                >
                  <option value="createdAt">Tanggal Pengajuan (createdAt)</option>
                  <option value="updatedAt">Tanggal Pembaruan (updatedAt)</option>
                  <option value="expDate">Tanggal Kedaluwarsa (expDate)</option>
                </select>
              </div>

              <div className="sk-export-form-group">
                <label htmlFor="export-start-date">Tanggal Awal</label>
                <input
                  id="export-start-date"
                  type="date"
                  className="sk-export-control"
                  value={
                    skStatus === "aktif"
                      ? getLocalISODate(0)
                      : skStatus === "kedaluwarsa"
                      ? ""
                      : startDate
                  }
                  onChange={(e) => setStartDate(e.target.value)}
                  disabled={isExporting || isStatusLockedDate}
                />
              </div>

              <div className="sk-export-form-group">
                <label htmlFor="export-end-date">Tanggal Akhir</label>
                <input
                  id="export-end-date"
                  type="date"
                  className="sk-export-control"
                  value={
                    skStatus === "kedaluwarsa"
                      ? getLocalISODate(-1)
                      : skStatus === "aktif"
                      ? ""
                      : endDate
                  }
                  onChange={(e) => setEndDate(e.target.value)}
                  disabled={isExporting || isStatusLockedDate}
                />
              </div>
            </div>
          </div>

          <div className="sk-export-modal-footer">
            <button
              type="button"
              className="sk-export-btn-reset"
              onClick={handleReset}
              disabled={isExporting}
            >
              <RotateCcw size={14} />
              Reset Filter
            </button>

            <div className="sk-export-footer-right">
              <button
                type="button"
                className="sk-export-btn-cancel"
                onClick={onClose}
                disabled={isExporting}
              >
                Batal
              </button>
              <button
                type="submit"
                className="sk-export-btn-submit"
                disabled={isExporting}
              >
                <Download size={14} />
                {isExporting ? "Menyiapkan ZIP..." : "Unduh ZIP"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ExportSktaModal;