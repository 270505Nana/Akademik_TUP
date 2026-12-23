// Tabel Monitoring: satu baris per mahasiswa, pencarian & halaman diolah di sisi klien.
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import { Search, ChevronLeft, ChevronRight, Loader, CheckCircle2 } from 'lucide-react';
import VerifikasiBerkasModal from '../sidang/VerifikasiBerkasModal';
import { useAuth } from '../../../context/AuthContext';
import { getStudyPrograms } from '../../../service/api';
import { STATUS_SIDANG } from '../sidang/Sidangstatushelper';
import { STATUS_YUDISIUM } from '../yudisium/Yudisiumstatushelper';
import { DashboardTabs } from './RecapData';
import {
  KINDS, fmtClock, fmtDateWib, fmtDayShort, fmtNum, fmtRange, getPhaseTiming, statusStyle, todayKeyWib,
} from './dashboardUtils';

const PAGE_SIZE = 5;
const COLS = 7;

const toList = (raw) => (Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []));

const studentOf = (reg) => {
  const m = reg.mahasiswa || reg.student || {};
  return {
    name: m.name || m.user?.name || 'Data mahasiswa tidak ditemukan',
    nim: m.nim || '-',
    prodi: m.studyProgram?.name || '-',
    prodiId: m.studyProgramId ?? m.studyProgram?.id ?? null,
  };
};

// Tanggal sidang (WIB), format sama dengan todayKeyWib
const wibDayKey = (iso) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? todayKeyWib(d) : null;
};

/* current = indeks tahap berjalan (4 = selesai); tone = info | warn | danger | done */
const sidangTracking = (status, jadwal, jadwalAvailable, today) => {
  if (status === STATUS_SIDANG.PROSES_REGISTRASI) return { current: 0, tone: 'info', note: 'Mahasiswa melengkapi formulir' };
  if (status === STATUS_SIDANG.PERLU_REVISI) return { current: 1, tone: 'danger', note: 'Menunggu revisi mahasiswa' };
  if (status === STATUS_SIDANG.REVISI_DIPERBARUI) return { current: 1, tone: 'warn', note: 'Revisi diperbarui, perlu dicek' };
  if (status !== STATUS_SIDANG.SIAP_SIDANG && status !== STATUS_SIDANG.PENDAFTARAN_DITERIMA) {
    return { current: 1, tone: 'warn', note: 'Menunggu verifikasi admin' };
  }
  if (!jadwalAvailable) return { current: 2, tone: 'info', note: 'Data penjadwalan tidak tersedia' };
  if (!jadwal || !jadwal.siap) {
    return { current: 2, tone: 'warn', note: `Belum ada ${jadwal?.missing?.join(', ') || 'jadwal'}` };
  }
  const day = wibDayKey(jadwal.tglSidang);
  if (day !== null && day < today) return { current: 4, tone: 'done', note: 'Tanggal sidang telah lewat' };
  if (day === today) return { current: 3, tone: 'info', note: 'Sidang hari ini' };
  return { current: 3, tone: 'info', note: 'Terjadwal, menunggu pelaksanaan' };
};

const yudisiumTracking = (status, phase, today) => {
  switch (status) {
    case STATUS_YUDISIUM.PROSES_REGISTRASI: return { current: 0, tone: 'info', note: 'Mahasiswa melengkapi formulir' };
    case STATUS_YUDISIUM.PERLU_REVISI: return { current: 1, tone: 'danger', note: 'Menunggu revisi mahasiswa' };
    case STATUS_YUDISIUM.REVISI_DIPERBARUI: return { current: 1, tone: 'warn', note: 'Revisi diperbarui, perlu dicek' };
    case STATUS_YUDISIUM.DALAM_PROSES: return { current: 1, tone: 'warn', note: 'Menunggu verifikasi admin' };
    case STATUS_YUDISIUM.MENUNGGU_SIDANG: return { current: 2, tone: 'info', note: 'Menunggu hasil sidang' };
    case STATUS_YUDISIUM.SIAP_YUDISIUM:
    case STATUS_YUDISIUM.PENDAFTARAN_DITERIMA: {
      if (getPhaseTiming(phase, today).state === 'ended') return { current: 4, tone: 'done', note: 'Periode yudisium telah berakhir' };
      return { current: 3, tone: 'info', note: 'Menunggu pelaksanaan yudisium' };
    }
    default: return { current: 1, tone: 'info', note: 'Status belum dikenali' };
  }
};

const sktaTracking = (status) => {
  switch (status) {
    case 'draft': return { current: 0, tone: 'info', note: 'Mahasiswa melengkapi formulir' };
    case 'menunggu-persetujuan': return { current: 1, tone: 'warn', note: 'Menunggu persetujuan admin' };
    case 'mengirim-revisi': return { current: 1, tone: 'warn', note: 'Revisi dikirim, perlu dicek' };
    case 'perlu-revisi': return { current: 1, tone: 'danger', note: 'Menunggu revisi mahasiswa' };
    case 'ditolak': return { current: 1, tone: 'danger', note: 'Permohonan ditolak' };
    case 'disetujui': return { current: 3, tone: 'done', note: 'SK telah terbit' };
    case 'kedaluwarsa': return { current: 3, tone: 'done', note: 'SK telah melewati masa berlaku' };
    default: return { current: 1, tone: 'info', note: 'Status belum dikenali' };
  }
};

const StageBar = ({ steps, tracking }) => {
  const { current, tone, note } = tracking;
  const text = current >= steps.length ? 'Selesai' : `Tahap ${current + 1} dari ${steps.length}: ${steps[current]}`;
  const order = steps.map((s, i) => `${i + 1}. ${s}`).join(' → ');
  return (
    <div className="adb-stage" title={`${order}\n${note}`} tabIndex={0} aria-label={`${text}. ${note}. Urutan: ${order}`}>
      <div className="adb-stage-bar" style={{ gridTemplateColumns: `repeat(${steps.length}, 1fr)` }} aria-hidden="true">
        {steps.map((s, i) => (
          <span key={s} className={i < current ? 'is-done' : i === current ? `is-current is-${tone}` : ''} />
        ))}
      </div>
      <span className="adb-stage-text">{text}</span>
    </div>
  );
};

const StatusBadge = ({ kind, status }) => {
  const st = statusStyle(kind, status);
  return (
    <span className="adb-status" style={{ background: st.bg, color: st.text }}>
      <span className="adb-status-dot" style={{ background: st.bar }} aria-hidden="true" />
      {st.label}
    </span>
  );
};

const MonitoringTracking = ({ tab, onTab, sidang, yudisium, skta, jadwal, onRefresh, onShowToast }) => {
  const { profile } = useAuth();
  const kind = KINDS[tab];
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [prodiId, setProdiId] = useState('');
  const [page, setPage] = useState(1);
  const [prodiOptions, setProdiOptions] = useState([]);
  const [selectedReg, setSelectedReg] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    getStudyPrograms({ limit: 100 })
      .then((raw) => {
        if (!active) return;
        const list = toList(raw).filter((p) => p?.id && p?.name).sort((a, b) => a.name.localeCompare(b.name, 'id'));
        setProdiOptions(list);
      })
      .catch((err) => console.error('Gagal memuat daftar prodi:', err));
    return () => { active = false; };
  }, []);

  const section = { sidang, yudisium, skta }[tab];
  const filtered = useMemo(() => {
    const all = section.data?.recap?.rows ?? [];
    const q = search.toLowerCase();
    return all.filter(({ reg }) => {
      const s = studentOf(reg);
      if (prodiId && s.prodiId !== prodiId) return false;
      return !q || s.name.toLowerCase().includes(q) || s.nim.toLowerCase().includes(q);
    });
  }, [section.data, search, prodiId]);

  const today = todayKeyWib();
  const byId = section.data?.recap?.periodById ?? {};
  const jadwalMap = jadwal.data?.byReg ?? null;
  const loading = section.loading;
  const failed = !loading && !!section.error && !section.data;
  const total = filtered.length;
  const pg = Math.min(page, Math.max(1, Math.ceil(total / PAGE_SIZE)));
  const rows = filtered.slice((pg - 1) * PAGE_SIZE, pg * PAGE_SIZE).map(({ reg, status }) => {
    const base = { id: reg.id, reg, status, student: studentOf(reg) };
    if (tab === 'sidang') {
      const j = jadwalMap?.[reg.id] ?? null;
      return {
        ...base,
        tracking: sidangTracking(status, j, jadwalMap !== null, today),
        jadwal: j?.tglSidang
          ? { main: fmtDayShort(j.tglSidang), sub: `${fmtClock(j.tglSidang)} WIB · ${j.ruang ?? 'Ruangan belum diatur'}` }
          : null,
      };
    }
    if (tab === 'skta') {
      const issued = status === 'disetujui' || status === 'kedaluwarsa';
      return {
        ...base,
        tracking: sktaTracking(status),
        jadwal: issued && reg.expDate
          ? { main: fmtDateWib(reg.expDate), sub: 'Berlaku s.d.' }
          : { main: fmtDateWib(reg.createdAt), sub: 'Diajukan' },
      };
    }
    const phase = reg.yudisiumPeriodId ? (byId[reg.yudisiumPeriodId] ?? null) : null;
    return {
      ...base,
      tracking: yudisiumTracking(status, phase, today),
      jadwal: phase ? { main: fmtRange(phase), sub: 'Pelaksanaan yudisium' } : null,
    };
  });

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = rows.length ? (pg - 1) * PAGE_SIZE + 1 : 0;
  const filtering = Boolean(search || prodiId);

  const resetPaging = () => setPage(1);
  const changeTab = (next) => {
    if (next === tab) return;
    setPage(1);
    onTab(next);
  };

  const handleModalSaved = () => {
    setSelectedReg(null);
    onRefresh?.();
    onShowToast?.('Verifikasi berkas berhasil disimpan.', <CheckCircle2 size={14} />, 'success');
  };

  const emptyText = filtering
    ? 'Tidak ada data yang sesuai pencarian atau filter.'
    : kind.empty;

  return (
    <section aria-labelledby="adb-mon-title">
      <div className="adb-card adb-mon">
        <div className="adb-mon-head">
          <h3 id="adb-mon-title" className="adb-mon-title">Monitoring Progres</h3>
          <DashboardTabs value={tab} onChange={changeTab} label="Jenis monitoring" />
        </div>

        <div className="adb-mon-toolbar">
          <label className="adb-mon-search">
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              placeholder="Cari nama atau NIM"
              value={searchInput}
              onChange={(e) => { setSearchInput(e.target.value); resetPaging(); }}
              aria-label="Cari nama atau NIM"
            />
          </label>
          <select
            className="adb-mon-select"
            value={prodiId}
            onChange={(e) => { setProdiId(e.target.value); resetPaging(); }}
            aria-label="Filter program studi"
          >
            <option value="">Semua prodi</option>
            {prodiOptions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>

        <div className="adb-mon-scroll" role="tabpanel">
          <table className="adb-mon-table">
            <thead>
              <tr>
                <th className="adb-mon-no">No</th>
                <th>Mahasiswa</th>
                <th>Prodi</th>
                <th>Tahap</th>
                <th>Status</th>
                <th>{kind.dateLabel}</th>
                <th className="adb-mon-aksi">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={COLS} className="adb-mon-empty"><Loader size={16} className="adb-spin" aria-hidden="true" /> Memuat data…</td></tr>
              ) : failed ? (
                <tr><td colSpan={COLS} className="adb-mon-empty">Data monitoring tidak dapat dimuat.</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={COLS} className="adb-mon-empty">{emptyText}</td></tr>
              ) : rows.map((r, idx) => (
                <tr key={r.id}>
                  <td className="adb-mon-no">{fmtNum(from + idx)}</td>
                  <td>
                    <div className="adb-mon-name" title={r.student.name}>{r.student.name}</div>
                    <div className="adb-mon-sub">{r.student.nim}</div>
                  </td>
                  <td><div className="adb-mon-prodi" title={r.student.prodi}>{r.student.prodi}</div></td>
                  <td><StageBar steps={kind.steps} tracking={r.tracking} /></td>
                  <td><StatusBadge kind={tab} status={r.status} /></td>
                  <td>
                    {r.jadwal ? (
                      <>
                        <div className="adb-mon-jadwal">{r.jadwal.main}</div>
                        <div className="adb-mon-sub">{r.jadwal.sub}</div>
                      </>
                    ) : <span className="adb-mon-sub">{tab === 'sidang' ? 'Belum dijadwalkan' : 'Belum ditetapkan'}</span>}
                  </td>
                  <td className="adb-mon-aksi">
                    {tab === 'sidang' ? (
                      r.status === STATUS_SIDANG.PROSES_REGISTRASI
                        ? <span className="adb-mon-sub" title="Formulir belum diajukan">-</span>
                        : r.tracking.current === 2
                          ? <Link to="/akademik/penjadwalan-sidang" className="adb-mon-btn" title="Atur penguji, tanggal, dan ruangan di halaman Penjadwalan Sidang">Jadwalkan</Link>
                          : <button type="button" className="adb-mon-btn" onClick={() => setSelectedReg(r.reg)}>Detail</button>
                    ) : (
                      <Link to={kind.pageTo} className="adb-mon-btn" title={`Buka halaman ${kind.pageLabel}`}>Buka</Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="adb-mon-foot">
          <span>
            {loading || failed ? null : total === 0 ? 'Tidak ada data untuk ditampilkan' : <>Menampilkan <strong>{fmtNum(from)}–{fmtNum(from ? from + rows.length - 1 : 0)}</strong> dari <strong>{fmtNum(total)}</strong> mahasiswa</>}
          </span>
          <div className="adb-mon-paging">
            <button type="button" className="adb-mon-btn adb-mon-btn--icon" disabled={loading || pg <= 1} onClick={() => setPage(pg - 1)} aria-label="Halaman sebelumnya">
              <ChevronLeft size={14} />
            </button>
            <span className="adb-mon-page">{fmtNum(Math.min(pg, totalPages))} / {fmtNum(totalPages)}</span>
            <button type="button" className="adb-mon-btn adb-mon-btn--icon" disabled={loading || pg >= totalPages} onClick={() => setPage(pg + 1)} aria-label="Halaman berikutnya">
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {selectedReg && (
          <VerifikasiBerkasModal
            registration={selectedReg}
            adminId={profile?.id}
            academicStaffId={profile?.id}
            periodMap={sidang.data?.recap?.periodById ?? {}}
            onClose={() => setSelectedReg(null)}
            onSaved={handleModalSaved}
          />
        )}
      </AnimatePresence>
    </section>
  );
};

export default MonitoringTracking;
