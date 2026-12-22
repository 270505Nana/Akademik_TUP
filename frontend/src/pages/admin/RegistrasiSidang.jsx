import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Menu,
  GraduationCap,
  CheckCircle2,
  RefreshCw,
  Loader,
  ChevronDown,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Download,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import SidebarAdmin from '../../components/sidebar/SidebarAdmin';
import CustomAlert from '../../components/common/CustomAlert';
import VerifikasiBerkasModal from '../../components/admin/sidang/VerifikasiBerkasModal';
import { useAuth } from '../../context/AuthContext';
import { getAllSidangRegistrations, getSidangPeriods, } from '../../service/api';
import { determineSidangStatus, STATUS_SIDANG, SIDANG_STATUS_CONFIG, } from '../../components/admin/sidang/Sidangstatushelper';
import { getEffectiveSidangSchemeAndJalur } from '../../requirement/sidangDocument';
import '../../style/css/admin/Registrasisidang.css';

// Tab '' (default) = belum diverifikasi; data terverifikasi lewat filter status
const FILTER_TABS = [
  { key: '', label: 'Belum Diverifikasi' },
  { key: STATUS_SIDANG.DALAM_PROSES, label: 'Dalam Proses' },
  { key: STATUS_SIDANG.PERLU_REVISI, label: 'Perlu Revisi' },
  { key: STATUS_SIDANG.REVISI_DIPERBARUI, label: 'Revisi Diperbarui' },
  { key: STATUS_SIDANG.SIAP_SIDANG, label: 'Siap Sidang' },
  { key: STATUS_SIDANG.PENDAFTARAN_DITERIMA, label: 'Pendaftaran Diterima' },
];

const UNVERIFIED_STATUSES = [
  STATUS_SIDANG.DALAM_PROSES,
  STATUS_SIDANG.PERLU_REVISI,
  STATUS_SIDANG.REVISI_DIPERBARUI,
];

const STATUS_SORT_ORDER = {
  [STATUS_SIDANG.DALAM_PROSES]: 1,
  [STATUS_SIDANG.REVISI_DIPERBARUI]: 2,
  [STATUS_SIDANG.PERLU_REVISI]: 3,
  [STATUS_SIDANG.SIAP_SIDANG]: 4,
  [STATUS_SIDANG.PENDAFTARAN_DITERIMA]: 5,
};

const PAGE_SIZE = 8;

// Master list Program Studi
const PRODI_LIST = [
  'S1 Informatika',
  'S1 Rekayasa Perangkat Lunak (Software Engineering)',
  'S1 Sains Data (Data Science)',
  'S1 Teknik Telekomunikasi',
  'S1 Teknik Elektro',
  'S1 Teknik Biomedis',
  'S1 Teknik Industri',
  'S1 Sistem Informasi',
  'S1 Teknik Logistik',
  'S1 Teknologi Pangan',
  'S1 Desain Komunikasi Visual (DKV)',
  'S1 Desain Produk',
  'S1 Bisnis Digital',
  'D3 Teknologi Telekomunikasi',
];

const StatusBadge = ({ status }) => {
  const cfg = SIDANG_STATUS_CONFIG[status];
  if (!cfg) return null;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center',
      fontSize: 10, fontWeight: 700, padding: '3px 10px',
      borderRadius: 9999,
      background: cfg.badgeBg,
      border: `1.5px solid ${cfg.borderColor}`,
      color: cfg.badgeColor,
      whiteSpace: 'nowrap',
    }}>
      {cfg.label}
    </span>
  );
};

const SchemaBadge = ({ scheme, jalur = [] }) => {
  if (!scheme) return <span style={{ color: '#9CA3AF', fontSize: 12 }}>-</span>;
  const isNonSidang = scheme.toLowerCase().includes('non');

  // Jika bukan skema Non Sidang (misal Sidang Reguler), tampilkan "-"
  if (!isNonSidang) {
    return <span style={{ color: '#9CA3AF', fontSize: 12 }}>-</span>;
  }

  const jalurText = Array.isArray(jalur) && jalur.length > 0
    ? ` (${jalur.join(', ')})`
    : '';
  const labelText = `${scheme}${jalurText}`;

  return (
    <span style={{
      fontSize: 10, fontWeight: 700, padding: '3px 10px',
      borderRadius: 9999,
      background: '#F5F3FF',
      border: '1.5px solid #DDD6FE',
      color: '#5B21B6',
      whiteSpace: 'nowrap',
    }}>
      {labelText}
    </span>
  );
};

const JalurBadge = ({ jalur, fallbackText = 'Reguler' }) => {
  const items = !jalur || jalur.length === 0 ? [fallbackText] : jalur;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {items.map((j, i) => (
        <span key={i} style={{
          fontSize: 10, fontWeight: 600, padding: '2px 8px',
          borderRadius: 9999, background: '#F0FDF4',
          border: '1.5px solid #BBF7D0', color: '#166534',
          whiteSpace: 'nowrap', display: 'inline-block',
        }}>
          {j}
        </span>
      ))}
    </div>
  );
};

const ProdiFilterDropdown = ({ options, selected, onToggle, onClear }) => {
  const [open, setOpen] = useState(false);
  const [panelPos, setPanelPos] = useState({ top: 0, right: 0 });
  const btnWrapRef = useRef(null);
  const panelRef = useRef(null);

  const computePosition = useCallback(() => {
    if (!btnWrapRef.current) return;
    const rect = btnWrapRef.current.getBoundingClientRect();
    setPanelPos({
      top: rect.bottom + 6,
      right: Math.max(8, window.innerWidth - rect.right), // jangan sampai keluar layar kanan
    });
  }, []);

  const handleToggleOpen = () => {
    if (!open) computePosition();
    setOpen(o => !o);
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      const clickedButton = btnWrapRef.current?.contains(e.target);
      const clickedPanel = panelRef.current?.contains(e.target);
      if (!clickedButton && !clickedPanel) setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!open) return;
    const reposition = () => computePosition();
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [open, computePosition]);

  const isActive = selected.length > 0;

  return (
    <div className="vs-prodi-filter" ref={btnWrapRef}>
      <button
        type="button"
        className={`vs-tab ${isActive ? 'active' : ''}`}
        onClick={handleToggleOpen}
      >
        Prodi
        {isActive && <span className="vs-tab-count">({selected.length})</span>}
        <ChevronDown size={12} style={{ marginLeft: 2 }} />
      </button>

      {open && createPortal(
        <div
          className="vs-prodi-panel"
          ref={panelRef}
          style={{ position: 'fixed', top: panelPos.top, right: panelPos.right }}
        >
          {options.length === 0 ? (
            <div className="vs-prodi-empty">Belum ada data prodi.</div>
          ) : (
            <div className="vs-prodi-options-grid">
              {options.map((prodi) => (
                <label key={prodi} className="vs-prodi-option">
                  <input
                    type="checkbox"
                    checked={selected.includes(prodi)}
                    onChange={() => onToggle(prodi)}
                  />
                  <span>{prodi}</span>
                </label>
              ))}
            </div>
          )}
          {isActive && (
            <div className="vs-prodi-clear" onClick={onClear}>
              Hapus filter prodi
            </div>
          )}
        </div>,
        document.body
      )}
    </div>
  );
};

const PeriodeFilterDropdown = ({ options, selected, onSelect, onClear }) => {
  const [open, setOpen] = useState(false);
  const [panelPos, setPanelPos] = useState({ top: 0, right: 0 });
  const btnWrapRef = useRef(null);
  const panelRef = useRef(null);

  const computePosition = useCallback(() => {
    if (!btnWrapRef.current) return;
    const rect = btnWrapRef.current.getBoundingClientRect();
    setPanelPos({
      top: rect.bottom + 6,
      right: Math.max(8, window.innerWidth - rect.right),
    });
  }, []);

  const handleToggleOpen = () => {
    if (!open) computePosition();
    setOpen(o => !o);
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      const clickedButton = btnWrapRef.current?.contains(e.target);
      const clickedPanel = panelRef.current?.contains(e.target);
      if (!clickedButton && !clickedPanel) setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!open) return;
    const reposition = () => computePosition();
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [open, computePosition]);

  const isActive = Boolean(selected);
  const selectedPeriodObj = options.find(p => p.id === selected);

  return (
    <div className="vs-prodi-filter" ref={btnWrapRef}>
      <button
        type="button"
        className={`vs-tab ${isActive ? 'active' : ''}`}
        onClick={handleToggleOpen}
        title={isActive ? `Periode: ${selectedPeriodObj?.name || 'Kustom'}` : 'Filter Periode Pendaftaran Sidang'}
      >
        Periode
        {isActive && (
          <span
            className="vs-tab-count"
            style={{
              maxWidth: 120,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              display: 'inline-block',
              verticalAlign: 'bottom',
            }}
          >
            ({selectedPeriodObj?.name || '1'})
          </span>
        )}
        <ChevronDown size={12} style={{ marginLeft: 2 }} />
      </button>

      {open && createPortal(
        <div
          className="vs-prodi-panel"
          ref={panelRef}
          style={{ position: 'fixed', top: panelPos.top, right: panelPos.right, width: 290 }}
        >
          {options.length === 0 ? (
            <div className="vs-prodi-empty">Belum ada data periode pendaftaran.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <div
                className="vs-prodi-option"
                role="button"
                tabIndex={0}
                onClick={() => {
                  onClear();
                  setOpen(false);
                }}
                style={{
                  cursor: 'pointer',
                  fontWeight: !selected ? 700 : 400,
                  backgroundColor: !selected ? '#FEF2F2' : 'transparent',
                  color: !selected ? '#C0182A' : '#374151',
                  borderRadius: 6,
                  padding: '6px 8px',
                }}
              >
                <span>Default (Periode Aktif/Terbaru)</span>
              </div>

              {options.map((p) => {
                const isSelected = selected === p.id;
                const periodLabel = p.name?.includes(p.period) ? p.name : `${p.name} ${p.period || ''}`.trim();
                return (
                  <div
                    key={p.id}
                    className="vs-prodi-option"
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      onSelect(p.id);
                      setOpen(false);
                    }}
                    style={{
                      cursor: 'pointer',
                      fontWeight: isSelected ? 700 : 400,
                      backgroundColor: isSelected ? '#FEF2F2' : 'transparent',
                      color: isSelected ? '#C0182A' : '#374151',
                      borderRadius: 6,
                      padding: '6px 8px',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      {periodLabel}
                      {p.isOpen && (
                        <span
                          style={{
                            fontSize: 9,
                            padding: '1px 6px',
                            borderRadius: 4,
                            background: '#DCFCE7',
                            color: '#166534',
                            fontWeight: 700,
                          }}
                        >
                          Aktif
                        </span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>,
        document.body
      )}
    </div>
  );
};

const SortableHeader = ({ label, field, sort, onSort, style }) => {
  const isActive = sort.field === field;
  return (
    <th
      style={{ ...style, cursor: 'pointer', userSelect: 'none' }}
      onClick={() => onSort(field)}
      title="Klik untuk urutkan: A-Z → Z-A → default"
    >
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
        {label}
        {isActive ? (
          sort.dir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />
        ) : (
          <ArrowUpDown size={11} color="#CBD5E1" />
        )}
      </span>
    </th>
  );
};

//  Main Component 

const RegistrasiSidang = () => {
  const { user, profile, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Data
  const [registrations, setRegistrations] = useState([]);
  const [periodMap, setPeriodMap] = useState({});
  const [periodList, setPeriodList] = useState([]);
  const [prodiMap, setProdiMap] = useState({});

  // UI state
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [selectedProdis, setSelectedProdis] = useState([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState('');
  const [sort, setSort] = useState({ field: null, dir: 'asc' }); // field: 'name' | 'date' | null
  const [currentPage, setCurrentPage] = useState(1);
  const [alert, setAlert] = useState({ show: false, type: '', title: '', message: '' });

  // Modal state
  const [selectedReg, setSelectedReg] = useState(null);

  //  Alert helper 
  const showAlert = useCallback((type, title, message) => {
    setAlert({ show: true, type, title, message });
    setTimeout(() => setAlert(p => ({ ...p, show: false })), 4000);
  }, []);

  //  Search debounce 
  useEffect(() => {
    const t = setTimeout(() => setSearchDebounced(search.trim().toLowerCase()), 300);
    return () => clearTimeout(t);
  }, [search]);

  //  Fetch semua data 
  const fetchAll = useCallback(async (periodId = selectedPeriodId) => {
    setLoading(true);
    try {
      const params = {};
      if (periodId) {
        params.sidangRegistrationPeriodId = periodId;
      }
      const res = await getAllSidangRegistrations(params);
      const allList = Array.isArray(res) ? res : (res?.data ?? []);

      const visible = allList.filter((r) => {
        // Tampilkan jika tidak draft (dalam proses, revisi diperbarui, siap sidang, dll.)
        if (!r.isDraft) return true;
        // isDraft=true: hanya tampilkan jika isEdit terisi (status PERLU_REVISI — mahasiswa perlu revisi)
        // isDraft=true tanpa isEdit = PROSES_REGISTRASI → jangan tampilkan
        return !!(r.isEdit);
      });

      const allPeriods = await getSidangPeriods().catch(() => []);
      const prdMap = {};
      const regPeriods = [];
      (allPeriods ?? []).forEach(item => {
        if (!item) return;
        if (item.pendaftaran || item.pelaksanaan) {
          if (item.pendaftaran?.id) {
            prdMap[item.pendaftaran.id] = {
              ...item.pendaftaran,
              category: item.pendaftaran.category || 'pendaftaran',
            };
            if (!regPeriods.some(p => p.id === item.pendaftaran.id)) {
              regPeriods.push(item.pendaftaran);
            }
          }
          if (item.pelaksanaan?.id) {
            prdMap[item.pelaksanaan.id] = {
              ...item.pelaksanaan,
              category: item.pelaksanaan.category || 'pelaksanaan',
            };
          }
        } else if (item.id) {
          prdMap[item.id] = item;
          if (!item.category || item.category.toLowerCase().includes('pendaftaran')) {
            if (!regPeriods.some(p => p.id === item.id)) {
              regPeriods.push(item);
            }
          }
        }
      });
      setPeriodMap(prdMap);
      setPeriodList(regPeriods);

      const prMap = {};
      visible.forEach(r => {
        const m = r.mahasiswa || r.student;
        const name = m?.studyProgram?.name ?? null;
        if (name) prMap[r.mahasiswaId] = name;
      });
      setProdiMap(prMap);

      setRegistrations(visible);
    } catch (err) {
      if ([401, 403].includes(err.response?.status)) logout();
      showAlert('error', 'Gagal Memuat Data', 'Tidak dapat mengambil data registrasi sidang.');
    } finally {
      setLoading(false);
    }
  }, [selectedPeriodId, logout, showAlert]);

  useEffect(() => {
    if (user?.role === 'ADMIN') fetchAll('');
  }, [user]);

  const getStatus = useCallback((reg) => {
    const periodId = reg.sidangPeriodId ?? null;
    const period = periodId ? (periodMap[periodId] ?? null) : null;
    return determineSidangStatus(reg, null, period);
  }, [periodMap]);

  const getProdiName = useCallback((reg) => {
    const m = reg.mahasiswa || reg.student;
    if (m?.studyProgram?.name) return m.studyProgram.name;
    return prodiMap[reg.mahasiswaId] ?? '-';
  }, [prodiMap]);

  const prodiOptions = PRODI_LIST;

  const toggleProdiFilter = useCallback((prodi) => {
    setSelectedProdis(prev =>
      prev.includes(prodi) ? prev.filter(p => p !== prodi) : [...prev, prodi]
    );
  }, []);

  const clearProdiFilter = useCallback(() => setSelectedProdis([]), []);

  const handlePeriodChange = useCallback((periodId) => {
    setSelectedPeriodId(periodId);
    setCurrentPage(1);
    fetchAll(periodId);
  }, [fetchAll]);

  const handlePeriodClear = useCallback(() => {
    setSelectedPeriodId('');
    setCurrentPage(1);
    fetchAll('');
  }, [fetchAll]);

  const getSubmitDate = useCallback((reg) =>
    reg.submittedAt ?? reg.sidangRegistrationUploads?.[0]?.createdAt ?? reg.createdAt ?? null,
    []);

  const handleSort = useCallback((field) => {
    setSort(prev => {
      if (prev.field !== field) return { field, dir: 'asc' };
      if (prev.dir === 'asc') return { field, dir: 'desc' };
      return { field: null, dir: 'asc' };
    });
  }, []);

  //  Filter + sort + paginate 
  const filteredList = useMemo(() => {
    return registrations
      .filter(r => {
        if (!searchDebounced) return true;
        const m = r.mahasiswa || r.student;
        const name = (m?.name || '').toLowerCase();
        const nim = (m?.nim || '').toLowerCase();
        return name.includes(searchDebounced) || nim.includes(searchDebounced);
      })
      .filter(r => {
        const s = getStatus(r);
        if (!filterStatus) {
          // Tab "Semua" aktif (default): tampilkan HANYA data berstatus BELUM diverifikasi
          return UNVERIFIED_STATUSES.includes(s);
        }
        return s === filterStatus;
      })
      .filter(r => {
        if (selectedProdis.length === 0) return true;
        return selectedProdis.includes(getProdiName(r));
      })
      .sort((a, b) => {
        if (sort.field === 'name') {
          const ma = a.mahasiswa || a.student;
          const mb = b.mahasiswa || b.student;
          const na = (ma?.name || '').toLowerCase();
          const nb = (mb?.name || '').toLowerCase();
          const cmp = na.localeCompare(nb, 'id');
          return sort.dir === 'asc' ? cmp : -cmp;
        }
        if (sort.field === 'date') {
          const da = new Date(getSubmitDate(a) ?? 0).getTime();
          const db = new Date(getSubmitDate(b) ?? 0).getTime();
          return sort.dir === 'asc' ? da - db : db - da;
        }
        const sa = getStatus(a);
        const sb = getStatus(b);
        return (STATUS_SORT_ORDER[sa] ?? 99) - (STATUS_SORT_ORDER[sb] ?? 99);
      });
  }, [registrations, searchDebounced, filterStatus, selectedProdis, sort, getStatus, getProdiName, getSubmitDate]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / PAGE_SIZE));
  const paginated = filteredList.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => setCurrentPage(1), [searchDebounced, filterStatus, selectedProdis, selectedPeriodId]);

  const countAll = registrations.filter(r => UNVERIFIED_STATUSES.includes(getStatus(r))).length;
  const countStatus = (s) => registrations.filter(r => getStatus(r) === s).length;

  const fmtDate = (iso) => {
    if (!iso) return '-';
    return new Date(iso).toLocaleDateString('id-ID', {
      day: 'numeric', month: 'short', year: 'numeric',
    });
  };

  // Unduh data registrasi sidang ke format CSV
  const handleExportData = () => {
    if (!filteredList || filteredList.length === 0) {
      showAlert('warning', 'Export', 'Tidak ada data registrasi sidang untuk diekspor.');
      return;
    }

    const headers = [
      'No',
      'NIM',
      'Nama Mahasiswa',
      'Program Studi',
      'Jalur Sidang',
      'Skema',
      'Status',
      'Periode Sidang',
      'Tanggal Registrasi',
      'Judul Tugas Akhir (Indonesia)',
      'Judul Tugas Akhir (Inggris)',
      'Dosen Pembimbing 1',
      'Dosen Pembimbing 2',
    ];

    const rows = filteredList.map((reg, idx) => {
      const m = reg.mahasiswa || reg.student || {};
      const status = getStatus(reg);
      const statusLabel = SIDANG_STATUS_CONFIG[status]?.label || status;
      const periodName = reg.sidangPeriodId && periodMap[reg.sidangPeriodId]
        ? periodMap[reg.sidangPeriodId].name
        : '-';
      const { scheme: effectiveScheme, jalur: effectiveJalur } = getEffectiveSidangSchemeAndJalur(reg);
      const jalur = effectiveJalur.length > 0
        ? effectiveJalur.join('; ')
        : 'Reguler';
      const skema = effectiveScheme || 'Sidang Reguler';
      const submitDate = fmtDate(getSubmitDate(reg));

      return [
        idx + 1,
        `"${m.nim || '-'}"`,
        `"${m.name || '-'}"`,
        `"${getProdiName(reg) || '-'}"`,
        `"${jalur}"`,
        `"${skema}"`,
        `"${statusLabel}"`,
        `"${periodName}"`,
        `"${submitDate}"`,
        `"${(reg.judulTugasAkhirIndonesia || reg.thesisTitleId || '-').replace(/"/g, '""')}"`,
        `"${(reg.judulTugasAkhirInggris || reg.thesisTitleEn || '-').replace(/"/g, '""')}"`,
        `"${(reg.dosenPembimbing1?.name || '-').replace(/"/g, '""')}"`,
        `"${(reg.dosenPembimbing2?.name || '-').replace(/"/g, '""')}"`,
      ];
    });

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Rekapitulasi_Registrasi_Sidang_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showAlert('success', 'Export', 'Data registrasi sidang berhasil diekspor.');
  };

  const handleModalSaved = useCallback(() => {
    setSelectedReg(null);
    fetchAll(selectedPeriodId);
    showAlert('success', 'Berhasil', 'Verifikasi berkas berhasil disimpan.');
  }, [fetchAll, selectedPeriodId, showAlert]);

  // 
  return (
    <div className="vs-root">
      <SidebarAdmin isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="vs-main">
        {/* Mobile topbar */}
        <div className="vs-mobile-bar">
          <button className="vs-mobile-btn" onClick={() => setSidebarOpen(true)}>
            <Menu size={20} />
          </button>
          <span className="vs-mobile-title">SIMTA</span>
        </div>

        <div className="vs-page-wrapper">
          {/* Red header */}
          <div className="vs-topbar"><h1>Verifikasi Sidang</h1></div>

          <div className="vs-content">
            <h2 className="vs-page-title">Daftar Registrasi Sidang Mahasiswa</h2>

            <section className="vs-card">

              {/* Filter bar */}
              <div className="vs-filter-bar">
                <div className="vs-search-wrap">
                  <Search size={15} className="vs-search-icon" />
                  <input
                    type="text"
                    className="vs-search-input"
                    placeholder="Cari nama atau NIM..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                </div>
                <button className="vs-btn-refresh" onClick={() => fetchAll(selectedPeriodId)} title="Refresh data">
                  <RefreshCw size={14} />
                  Refresh
                </button>
              </div>

              {/* Status tabs & Actions */}
              <div className="vs-status-tabs">
                {FILTER_TABS.map(({ key, label }) => {
                  const count = key === '' ? countAll : countStatus(key);
                  return (
                    <button
                      key={key}
                      className={`vs-tab ${filterStatus === key ? 'active' : ''}`}
                      onClick={() => setFilterStatus(key)}
                    >
                      {label}
                      <span className="vs-tab-count">({count})</span>
                    </button>
                  );
                })}

                <ProdiFilterDropdown
                  options={prodiOptions}
                  selected={selectedProdis}
                  onToggle={toggleProdiFilter}
                  onClear={clearProdiFilter}
                />

                <PeriodeFilterDropdown
                  options={periodList}
                  selected={selectedPeriodId}
                  onSelect={handlePeriodChange}
                  onClear={handlePeriodClear}
                />
              </div>

              <div className="vs-table-divider" />

              {/* Table */}
              <div className="vs-table-wrap">
                <table className="vs-table">
                  <thead>
                    <tr>
                      <th style={{ width: 44 }}>NO</th>
                      <SortableHeader label="MAHASISWA" field="name" sort={sort} onSort={handleSort} />
                      <th>PRODI</th>
                      <th>JALUR SIDANG</th>
                      <th>SKEMA</th>
                      <th style={{ textAlign: 'center' }}>STATUS</th>
                      <th>PERIODE SIDANG</th>
                      <SortableHeader label="TANGGAL" field="date" sort={sort} onSort={handleSort} />
                      <th style={{ textAlign: 'center' }}>AKSI</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={9} style={{ padding: '52px 0', textAlign: 'center' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                            <Loader size={24} color="#C0182A" style={{ animation: 'vs-spin 1s linear infinite' }} />
                            <span style={{ fontSize: 13, color: '#6B7280' }}>Memuat data registrasi...</span>
                          </div>
                        </td>
                      </tr>
                    ) : paginated.length === 0 ? (
                      <tr>
                        <td colSpan={9} style={{ padding: '52px 0', textAlign: 'center' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                            <GraduationCap size={36} color="#D1D5DB" />
                            <span style={{ fontSize: 13, color: '#9CA3AF' }}>
                              {search
                                ? 'Tidak ada hasil pencarian.'
                                : (!filterStatus && registrations.length > 0
                                  ? 'Semua pendaftaran pada periode ini telah diverifikasi.'
                                  : 'Belum ada data registrasi sidang.')}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      paginated.map((reg, idx) => {
                        const status = getStatus(reg);
                        const prodiName = getProdiName(reg);
                        const isVerified = status === STATUS_SIDANG.SIAP_SIDANG
                          || status === STATUS_SIDANG.PENDAFTARAN_DITERIMA;

                        const m = reg.mahasiswa || reg.student;
                        const { scheme: effectiveScheme, jalur: effectiveJalur } = getEffectiveSidangSchemeAndJalur(reg);
                        return (
                          <motion.tr
                            key={reg.id}
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.03 }}
                            style={{ background: '#fff' }}
                          >
                            <td className="vs-td-center vs-td-num">
                              {(currentPage - 1) * PAGE_SIZE + idx + 1}
                            </td>
                            <td>
                              <div className="vs-mhs-name">{m?.name || `Mahasiswa #${reg.mahasiswaId}`}</div>
                              <div className="vs-mhs-nim">{m?.nim || '-'}</div>
                            </td>
                            <td>
                              <span className="vs-prodi-text">{prodiName}</span>
                            </td>
                            <td>
                              <JalurBadge jalur={effectiveJalur} />
                            </td>
                            <td>
                              <SchemaBadge
                                scheme={effectiveScheme}
                                jalur={effectiveJalur}
                              />
                            </td>
                            <td className="vs-td-center">
                              <StatusBadge status={status} />
                            </td>
                            <td>
                              {reg.sidangPeriodId && periodMap[reg.sidangPeriodId]
                                ? <span className="vs-period-text">{periodMap[reg.sidangPeriodId].name}</span>
                                : <span className="vs-period-empty">-</span>
                              }
                            </td>
                            <td className="vs-td-date">{fmtDate(getSubmitDate(reg))}</td>
                            <td className="vs-td-center">
                              {isVerified ? (
                                <button className="vs-btn-verified" disabled>
                                  <CheckCircle2 size={12} />
                                  Terverifikasi
                                </button>
                              ) : (
                                <button
                                  className="vs-btn-verif"
                                  onClick={() => setSelectedReg(reg)}
                                >
                                  {status === STATUS_SIDANG.REVISI_DIPERBARUI
                                    ? 'Tinjau Revisi'
                                    : 'Verifikasi'}
                                </button>
                              )}
                            </td>
                          </motion.tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {filteredList.length > 0 && (
                <div className="vs-footer">
                  <span className="vs-page-info">
                    Menampilkan {Math.min((currentPage - 1) * PAGE_SIZE + 1, filteredList.length)}–{Math.min(currentPage * PAGE_SIZE, filteredList.length)} dari {filteredList.length} data
                  </span>
                  <div className="vs-pagination">
                    <button className="vs-btn-page" disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)}>
                      <ChevronLeft size={14} />
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                      <button
                        key={p}
                        className={`vs-btn-page ${p === currentPage ? 'active' : ''}`}
                        onClick={() => setCurrentPage(p)}
                      >
                        {p}
                      </button>
                    ))}
                    <button className="vs-btn-page" disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)}>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>

      {/* Alert toast */}
      <AnimatePresence>
        {alert.show && (
          <motion.div
            className="vs-alert-overlay"
            initial={{ x: 300, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 300, opacity: 0 }}
          >
            <CustomAlert type={alert.type} title={alert.title} message={alert.message} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Verifikasi Berkas */}
      <AnimatePresence>
        {selectedReg && (
          <VerifikasiBerkasModal
            registration={selectedReg}
            adminId={profile?.id}
            academicStaffId={profile?.id}
            periodMap={periodMap}
            onClose={() => setSelectedReg(null)}
            onSaved={handleModalSaved}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default RegistrasiSidang;