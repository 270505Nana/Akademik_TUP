// Data Beranda Admin. Tiap bagian dimuat terpisah; angka mengikuti aturan halaman tujuan.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getSidangPeriods,
  getYudisiumPeriods,
  getAllSidangRegistrations,
  getAllYudisiumRegistrations,
  getAllSktaRequests,
  getPenjadwalanSidang,
} from '../../../service/api';
import { determineSidangStatus, STATUS_SIDANG } from '../sidang/Sidangstatushelper';
import { determineAdminYudisiumStatus, STATUS_YUDISIUM } from '../yudisium/Yudisiumstatushelper';
import { determineStatus as determineSkStatus } from '../permohonanSK/skHelpers';
import { pairName, pairYear, parsePeriods, pickDefaultPair, pickDisplayPeriod, todayKeyWib } from './dashboardUtils';

export const POLL_INTERVAL_MS = 60_000;
const KEYS = ['sidang', 'yudisium', 'skta', 'jadwal'];
const SIDANG_UNVERIFIED = [STATUS_SIDANG.DALAM_PROSES, STATUS_SIDANG.PERLU_REVISI, STATUS_SIDANG.REVISI_DIPERBARUI];
const YUDISIUM_UNVERIFIED = [STATUS_YUDISIUM.DALAM_PROSES, STATUS_YUDISIUM.REVISI_DIPERBARUI];

const toList = (raw) => (Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []));
const time = (v) => (v ? new Date(v).getTime() : 0);
const uniqueStudents = (list) => new Set(list.map((r) => r.mahasiswaId ?? r.mahasiswa?.id ?? r.id)).size;

const countBy = (statuses) => {
  const counts = {};
  statuses.forEach((s) => { counts[s] = (counts[s] ?? 0) + 1; });
  return counts;
};

// Satu pendaftaran utama per mahasiswa (yang sudah diajukan diutamakan)
const latestFirst = (a, b) => time(b.updatedAt || b.createdAt) - time(a.updatedAt || a.createdAt);
const primaryPerStudent = (list) => {
  const grouped = new Map();
  list.forEach((r) => {
    const key = r.mahasiswaId ?? r.mahasiswa?.id ?? `reg-${r.id}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(r);
  });
  return [...grouped.values()]
    .map((group) => {
      const submitted = group.filter((r) => !r.isDraft);
      return [...(submitted.length ? submitted : group)].sort(latestFirst)[0];
    })
    .sort(latestFirst);
};

// Periode sama dengan tampilan awal halaman Verifikasi
const buildRecap = (pairs, regId, byId, rows, extra = {}) => {
  const pair = pairs.find((p) => p.pendaftaran?.id === regId) ?? null;
  return {
    regId,
    name: pair ? pairName(pair) : null,
    year: pair ? pairYear(pair) : null,
    counts: countBy(rows.map((r) => r.status)),
    total: rows.length,
    rows,
    periodById: byId,
    ...extra,
  };
};

const errorMessage = (err) => {
  const status = err?.response?.status;
  if (status === 401 || status === 403) return 'Anda tidak memiliki akses ke data ini.';
  return 'Data tidak dapat dimuat.';
};

/* ── Sidang ──────────────────────────────────────────────── */

// Sama dengan halaman Verifikasi Sidang: draf tanpa catatan revisi tidak dihitung.
const summarizeSidangList = (raw, byId) => {
  const all = toList(raw?.data ?? raw);
  const statusOf = (r) => determineSidangStatus(r, null, r.sidangPeriodId ? (byId[r.sidangPeriodId] ?? null) : null);
  const visible = all.filter((r) => !r.isDraft || !!r.isEdit);
  const statuses = visible.map(statusOf);
  return {
    list: visible,
    mahasiswa: uniqueStudents(visible),
    unverified: statuses.filter((s) => SIDANG_UNVERIFIED.includes(s)).length,
    counts: countBy(statuses),
    rows: primaryPerStudent(all).map((reg) => ({ reg, status: statusOf(reg) })),
  };
};

const loadSidang = async (today) => {
  const [periodRaw, defaultRaw] = await Promise.all([getSidangPeriods(), getAllSidangRegistrations({ limit: 'all' })]);
  const { pairs, byId } = parsePeriods(periodRaw);
  const def = summarizeSidangList(defaultRaw, byId);
  const defaultRegId = def.list.find((r) => r.sidangRegistrationPeriodId)?.sidangRegistrationPeriodId
    ?? pickDefaultPair(pairs)?.pendaftaran?.id ?? null;

  const display = pickDisplayPeriod(pairs, today);
  let view = null;
  if (display) {
    const regId = display.pair.pendaftaran?.id ?? null;
    if (regId && regId === defaultRegId) {
      view = def;
    } else {
      const params = regId ? { limit: 'all', sidangRegistrationPeriodId: regId } : { limit: 'all', sidangPeriodId: display.pair.pelaksanaan?.id };
      view = summarizeSidangList(await getAllSidangRegistrations(params), byId);
    }
  }
  const recap = buildRecap(pairs, defaultRegId, byId, def.rows);
  return { display, verifikasi: def.unverified, defaultCounts: def.counts, view, recap };
};

/* ── Yudisium ────────────────────────────────────────────── */

// Sama dengan halaman Verifikasi Yudisium: pendaftar periode + pindahan ke pelaksanaan pasangannya
const loadYudisiumView = async (pairs, byId, regPeriodId) => {
  const byReg = toList(await getAllYudisiumRegistrations(regPeriodId ? { yudisiumRegistrationPeriodId: regPeriodId } : {}));
  const viewRegId = regPeriodId
    || byReg.find((r) => r.yudisiumRegistrationPeriodId)?.yudisiumRegistrationPeriodId
    || pickDefaultPair(pairs)?.pendaftaran?.id
    || null;
  const viewPair = pairs.find((p) => p.pendaftaran?.id === viewRegId) ?? null;
  const viewExecId = viewPair?.pelaksanaan?.id ?? null;
  const byExec = viewExecId ? toList(await getAllYudisiumRegistrations({ yudisiumPeriodId: viewExecId })) : [];

  const regByExec = {};
  pairs.forEach((p) => { if (p.pendaftaran?.id && p.pelaksanaan?.id) regByExec[p.pelaksanaan.id] = p.pendaftaran.id; });
  const now = new Date();
  const filterIds = new Set(pairs
    .filter((p) => p.pendaftaran?.id && (!p.pendaftaran.startDate || new Date(p.pendaftaran.startDate) <= now || p.pelaksanaan?.id))
    .map((p) => p.pendaftaran.id));
  const belongsToView = (r) => {
    if (!r.yudisiumPeriodId || r.yudisiumPeriodId === viewExecId) return true;
    const target = regByExec[r.yudisiumPeriodId];
    return !(target && target !== viewRegId && filterIds.has(target));
  };

  const merged = new Map();
  [...byReg, ...byExec].forEach((r) => { if (r?.id && !merged.has(r.id)) merged.set(r.id, r); });
  const isVisible = (r) => !r.isDraft || !!(r.message || r.isEdit || r.yudisiumPeriodId);
  const statusOf = (r) => (isVisible(r)
    ? determineAdminYudisiumStatus(r, r.yudisiumPeriodId ? (byId[r.yudisiumPeriodId] ?? null) : null)
    : STATUS_YUDISIUM.PROSES_REGISTRASI);
  const all = [...merged.values()].filter(belongsToView);
  const rows = primaryPerStudent(all).map((reg) => ({ reg, status: statusOf(reg) }));
  const visible = all.filter(isVisible);
  const statuses = visible.map(statusOf);

  return {
    regId: viewRegId,
    list: visible,
    mahasiswa: uniqueStudents(visible),
    unverified: statuses.filter((s) => YUDISIUM_UNVERIFIED.includes(s)).length,
    counts: countBy(statuses),
    rows,
    pelaksanaan: viewPair?.pelaksanaan ?? null,
  };
};

const loadYudisium = async (today) => {
  const { pairs, byId } = parsePeriods(await getYudisiumPeriods());
  const def = await loadYudisiumView(pairs, byId, null);
  const display = pickDisplayPeriod(pairs, today);
  let view = null;
  if (display) {
    const regId = display.pair.pendaftaran?.id ?? null;
    view = regId && regId === def.regId ? def : (regId ? await loadYudisiumView(pairs, byId, regId) : null);
  }
  const recap = buildRecap(pairs, def.regId, byId, def.rows, { pelaksanaan: def.pelaksanaan });
  return { display, verifikasi: def.unverified, defaultCounts: def.counts, view, recap };
};

/* ── SK TA & penjadwalan ─────────────────────────────────── */

const loadSkta = async () => {
  const latest = new Map();
  [...toList(await getAllSktaRequests({ limit: 'all' }))]
    .sort((a, b) => time(b.createdAt) - time(a.createdAt))
    .forEach((item) => {
      const sid = item.studentId ?? item.mahasiswaId ?? item.student?.id ?? item.mahasiswa?.id;
      if (sid && !latest.has(sid)) latest.set(sid, item);
    });
  // SK TA: permohonan terbaru per mahasiswa, tanpa periode
  const rows = [...latest.values()].map((reg) => ({ reg, status: determineSkStatus(reg) }));
  return {
    verifikasi: rows.filter((r) => r.status === 'menunggu-persetujuan' || r.status === 'mengirim-revisi').length,
    recap: {
      regId: null,
      name: 'Semua permohonan',
      year: null,
      counts: countBy(rows.map((r) => r.status)),
      total: rows.length,
      rows,
      periodById: {},
    },
  };
};

const UPCOMING_LIMIT = 5;

const loadJadwal = async () => {
  const rows = toList(await getPenjadwalanSidang({ limit: 'all' }));
  const now = Date.now();
  const upcoming = rows
    .filter((r) => r.tglSidang && new Date(r.tglSidang).getTime() >= now)
    .sort((a, b) => time(a.tglSidang) - time(b.tglSidang))
    .slice(0, UPCOMING_LIMIT)
    .map((r) => ({
      id: r.id,
      names: (r.mahasiswa ?? []).map((m) => m?.name).filter(Boolean),
      tglSidang: r.tglSidang,
      ruang: r.ruanganSidang?.name ?? null,
    }));
  // Anggota capstone memakai jadwal kelompoknya
  const byReg = {};
  rows.forEach((r) => {
    const missing = [];
    if (!r.tglSidang) missing.push('tanggal');
    if (!r.ruanganSidang) missing.push('ruangan');
    if (!r.dosenPenguji1 || !r.dosenPenguji2) missing.push('penguji');
    const entry = { tglSidang: r.tglSidang ?? null, ruang: r.ruanganSidang?.name ?? null, siap: r.statusPenjadwalan === 'Siap Sidang', missing };
    byReg[r.id] = entry;
    (r.mahasiswa ?? []).forEach((m) => { if (m?.sidangRegistrationId) byReg[m.sidangRegistrationId] = entry; });
  });
  return { belumDijadwalkan: rows.filter((r) => r.statusPenjadwalan !== 'Siap Sidang').length, upcoming, byReg };
};

/* ── Hook ────────────────────────────────────────────────── */

const initialState = () => Object.fromEntries(KEYS.map((k) => [k, { loading: true, error: null, data: null }]));

export default function useDashboardData() {
  const [sections, setSections] = useState(initialState);
  const [meta, setMeta] = useState({ updatedAt: null, failed: false, refreshing: false });
  const inFlight = useRef(false);
  const alive = useRef(true);

  // Aman dipanggil dari effect: tidak ada setState sebelum await pertama
  const run = useCallback(async () => {
    if (inFlight.current) return; // cegah request bertumpuk
    inFlight.current = true;
    try {
      const today = todayKeyWib();
      const settle = (p) => p.then((data) => ({ ok: true, data }), (error) => ({ ok: false, error }));
      const [sidang, yudisium, skta, jadwal] = await Promise.all([
        settle(loadSidang(today)), settle(loadYudisium(today)), settle(loadSkta()), settle(loadJadwal()),
      ]);
      if (!alive.current) return;
      const results = { sidang, yudisium, skta, jadwal };

      setSections((prev) => {
        const next = { ...prev };
        KEYS.forEach((key) => {
          const r = results[key];
          if (r.ok) next[key] = { loading: false, error: null, data: r.data };
          else if (prev[key].data != null) next[key] = { ...prev[key], loading: false }; // pertahankan data terakhir
          else next[key] = { loading: false, error: errorMessage(r.error), data: null };
        });
        return next;
      });
      const failed = KEYS.some((key) => !results[key].ok);
      setMeta((prev) => ({ updatedAt: failed ? prev.updatedAt : new Date(), failed, refreshing: false }));
    } catch (err) {
      console.error('Gagal memperbarui data beranda:', err);
      if (alive.current) setMeta((prev) => ({ ...prev, failed: true, refreshing: false }));
    } finally {
      inFlight.current = false;
    }
  }, []);

  const refresh = useCallback(() => {
    if (inFlight.current) return;
    setMeta((prev) => ({ ...prev, refreshing: true }));
    run();
  }, [run]);

  // Polling 60 detik hanya saat tab aktif; skeleton hanya di pemuatan pertama
  useEffect(() => {
    alive.current = true;
    let timer = null;
    const start = () => {
      if (!timer) timer = setInterval(refresh, POLL_INTERVAL_MS);
    };
    const stop = () => {
      clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        stop();
      } else {
        refresh();
        start();
      }
    };

    run();
    if (document.visibilityState !== 'hidden') start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      alive.current = false;
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [run, refresh]);

  const loadingFirst = KEYS.some((key) => sections[key].loading);
  return { ...sections, ...meta, loadingFirst, refresh };
}
