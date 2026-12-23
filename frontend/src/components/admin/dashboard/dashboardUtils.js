// Helper bersama Beranda Admin: tanggal WIB, periode, format, dan warna status.
import { STATUS_SIDANG, SIDANG_STATUS_CONFIG } from '../sidang/Sidangstatushelper';
import { STATUS_YUDISIUM, YUDISIUM_STATUS_CONFIG } from '../yudisium/Yudisiumstatushelper';

export const DAY_MS = 86_400_000;
export const SOON_DAYS = 3;   // sisa 1–3 hari: "Segera berakhir"
export const ALERT_DAYS = 7;  // peringatan verifikasi mulai H-7

/* ── Tanggal (WIB) ───────────────────────────────────────── */

// Hari ini di WIB sebagai epoch UTC 00:00
export const todayKeyWib = (now = new Date()) => {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now).split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};

// BE menyimpan tanggal periode sebagai tanggal kalender UTC (00:00:00Z / 23:59:59Z)
export const dateKey = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};

export const fmtDate = (iso) => (iso
  ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  : '-');

export const fmtRange = (phase) => {
  if (!phase?.startDate || !phase?.endDate) return 'Tanggal belum diatur';
  return `${fmtDate(phase.startDate)} – ${fmtDate(phase.endDate)}`;
};

export const fmtTodayWib = (now = new Date()) => now.toLocaleDateString('id-ID', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta',
});

export const fmtTimeWib = (date) => date.toLocaleTimeString('id-ID', {
  hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
});

/**
 * Waktu tahap periode: state (upcoming | ongoing | ended | unknown), daysLeft, daysToStart, progress.
 */
export const getPhaseTiming = (phase, today = todayKeyWib()) => {
  const start = dateKey(phase?.startDate);
  const end = dateKey(phase?.endDate);
  if (start === null || end === null || end < start) {
    return { state: 'unknown', daysLeft: null, daysToStart: null, progress: 0 };
  }
  const total = (end - start) / DAY_MS + 1;
  if (today < start) {
    return { state: 'upcoming', daysLeft: null, daysToStart: Math.round((start - today) / DAY_MS), progress: 0 };
  }
  if (today > end) return { state: 'ended', daysLeft: null, daysToStart: null, progress: 100 };
  const elapsed = (today - start) / DAY_MS + 1;
  return {
    state: 'ongoing',
    daysLeft: Math.round((end - today) / DAY_MS),
    daysToStart: null,
    progress: Math.round((elapsed / total) * 100),
  };
};

/**
 * Status kartu periode sesuai aturan:
 * belum dimulai (abu-abu) · aktif (hijau) · sisa 1–3 hari (kuning) · hari terakhir (kuning).
 */
export const getPeriodStatus = (timing) => {
  if (timing.state === 'upcoming') {
    return { tone: 'gray', badge: 'Belum dimulai', big: timing.daysToStart, unit: 'hari', caption: `Dimulai dalam ${timing.daysToStart} hari` };
  }
  if (timing.state === 'ongoing') {
    if (timing.daysLeft === 0) return { tone: 'yellow', badge: 'Berakhir hari ini', big: 0, unit: 'hari', caption: 'Berakhir hari ini' };
    if (timing.daysLeft <= SOON_DAYS) return { tone: 'yellow', badge: 'Segera berakhir', big: timing.daysLeft, unit: 'hari lagi', caption: `${timing.daysLeft} hari lagi` };
    return { tone: 'green', badge: 'Aktif', big: timing.daysLeft, unit: 'hari lagi', caption: `${timing.daysLeft} hari lagi` };
  }
  return null;
};

/* ── Periode ─────────────────────────────────────────────── */

const toList = (raw) => (Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []));

/** Pasangan periode { pendaftaran, pelaksanaan } + peta id → periode. */
export const parsePeriods = (raw) => {
  const pairs = [];
  const byId = {};
  toList(raw).forEach((item) => {
    if (!item) return;
    if (item.pendaftaran || item.pelaksanaan) {
      pairs.push({ pendaftaran: item.pendaftaran ?? null, pelaksanaan: item.pelaksanaan ?? null });
      if (item.pendaftaran?.id) byId[item.pendaftaran.id] = item.pendaftaran;
      if (item.pelaksanaan?.id) byId[item.pelaksanaan.id] = item.pelaksanaan;
    } else if (item.id) {
      byId[item.id] = item;
      const isExec = String(item.category || '').toLowerCase().includes('pelaksanaan');
      pairs.push(isExec ? { pendaftaran: null, pelaksanaan: item } : { pendaftaran: item, pelaksanaan: null });
    }
  });
  return { pairs, byId };
};

const time = (v) => (v ? new Date(v).getTime() : 0);

// Sama dengan default BE: dibuka admin terbaru → berakhir terbaru → paling awal
export const pickDefaultPair = (pairs, preferredRegId) => {
  if (preferredRegId) {
    const found = pairs.find((p) => p.pendaftaran?.id === preferredRegId);
    if (found) return found;
  }
  const withReg = pairs.filter((p) => p.pendaftaran);
  const open = withReg.filter((p) => p.pendaftaran.isOpen).sort((a, b) => time(b.pendaftaran.updatedAt) - time(a.pendaftaran.updatedAt));
  if (open.length) return open[0];
  const now = Date.now();
  const ended = withReg.filter((p) => p.pendaftaran.endDate && time(p.pendaftaran.endDate) <= now)
    .sort((a, b) => time(b.pendaftaran.endDate) - time(a.pendaftaran.endDate));
  if (ended.length) return ended[0];
  return [...withReg].sort((a, b) => time(a.pendaftaran.startDate) - time(b.pendaftaran.startDate))[0] ?? null;
};

export const pairName = (pair) => pair?.pendaftaran?.name ?? pair?.pelaksanaan?.name ?? '-';
export const pairYear = (pair) => pair?.pendaftaran?.period ?? pair?.pelaksanaan?.period ?? null;

/**
 * Periode di kartu: tahap berjalan yang paling cepat berakhir, atau tahap mendatang terdekat.
 */
export const pickDisplayPeriod = (pairs, today = todayKeyWib()) => {
  const ongoing = [];
  const upcoming = [];
  pairs.forEach((pair) => {
    [['pendaftaran', 'Pendaftaran'], ['pelaksanaan', 'Pelaksanaan']].forEach(([key, label]) => {
      const phase = pair[key];
      if (!phase) return;
      const timing = getPhaseTiming(phase, today);
      const entry = { pair, phase, phaseName: label, timing };
      // Tahap yang sudah ditutup admin (isOpen false) diabaikan
      if (timing.state === 'ongoing' && phase.isOpen === true) ongoing.push(entry);
      if (timing.state === 'upcoming') upcoming.push(entry);
    });
  });

  if (ongoing.length) {
    ongoing.sort((a, b) => a.timing.daysLeft - b.timing.daysLeft);
    const otherPairs = new Set(ongoing.map((e) => e.pair)).size - 1;
    return { ...ongoing[0], otherActive: otherPairs };
  }
  if (upcoming.length) {
    upcoming.sort((a, b) => a.timing.daysToStart - b.timing.daysToStart);
    return { ...upcoming[0], otherActive: 0 };
  }
  return null;
};

/* ── Format, warna status, dan tahap monitoring ─────────────── */

export const fmtNum = (n) => new Intl.NumberFormat('id-ID').format(n ?? 0);

export const fmtDayShort = (iso) => new Date(iso).toLocaleDateString('id-ID', {
  weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta',
});
export const fmtDateWib = (iso) => (iso
  ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' })
  : '-');
export const fmtClock = (iso) => new Date(iso).toLocaleTimeString('id-ID', {
  hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
});

const TONES = {
  slate:  { bar: '#94a3b8', text: '#475569', bg: '#f1f5f9' },
  amber:  { bar: '#d97706', text: '#92400e', bg: '#fffbeb' },
  red:    { bar: '#b81c22', text: '#991b1b', bg: '#fef2f2' },
  blue:   { bar: '#2563eb', text: '#1d4ed8', bg: '#eff6ff' },
  cyan:   { bar: '#0891b2', text: '#155e75', bg: '#ecfeff' },
  green:  { bar: '#16a34a', text: '#166534', bg: '#f0fdf4' },
  violet: { bar: '#7c3aed', text: '#5b21b6', bg: '#f5f3ff' },
  stone:  { bar: '#57534e', text: '#44403c', bg: '#f5f5f4' },
};

// Label status SK TA sama dengan halaman Permohonan SK
const SKTA_STATUS_CONFIG = {
  draft: { label: 'Draf' },
  'menunggu-persetujuan': { label: 'Menunggu Persetujuan' },
  'mengirim-revisi': { label: 'Mengirim Revisi' },
  'perlu-revisi': { label: 'Perlu Revisi' },
  ditolak: { label: 'Ditolak' },
  disetujui: { label: 'Disetujui' },
  kedaluwarsa: { label: 'Kedaluwarsa' },
};

export const KINDS = {
  sidang: {
    label: 'Sidang',
    config: SIDANG_STATUS_CONFIG,
    order: [
      [STATUS_SIDANG.PROSES_REGISTRASI, 'slate'],
      [STATUS_SIDANG.DALAM_PROSES, 'amber'],
      [STATUS_SIDANG.PERLU_REVISI, 'red'],
      [STATUS_SIDANG.REVISI_DIPERBARUI, 'blue'],
      [STATUS_SIDANG.SIAP_SIDANG, 'green'],
      [STATUS_SIDANG.PENDAFTARAN_DITERIMA, 'violet'],
    ],
    steps: ['Pendaftaran', 'Verifikasi', 'Penjadwalan', 'Sidang'],
    pageLabel: 'Verifikasi Sidang',
    pageTo: '/akademik/registrasi-sidang-all',
    dateLabel: 'Jadwal',
    empty: 'Belum ada pendaftaran sidang pada periode ini.',
  },
  yudisium: {
    label: 'Yudisium',
    config: YUDISIUM_STATUS_CONFIG,
    order: [
      [STATUS_YUDISIUM.PROSES_REGISTRASI, 'slate'],
      [STATUS_YUDISIUM.DALAM_PROSES, 'amber'],
      [STATUS_YUDISIUM.PERLU_REVISI, 'red'],
      [STATUS_YUDISIUM.REVISI_DIPERBARUI, 'blue'],
      [STATUS_YUDISIUM.MENUNGGU_SIDANG, 'cyan'],
      [STATUS_YUDISIUM.SIAP_YUDISIUM, 'green'],
      [STATUS_YUDISIUM.PENDAFTARAN_DITERIMA, 'violet'],
    ],
    steps: ['Pendaftaran', 'Verifikasi', 'Hasil Sidang', 'Yudisium'],
    pageLabel: 'Verifikasi Yudisium',
    pageTo: '/akademik/verifikasi-yudisium',
    dateLabel: 'Jadwal',
    empty: 'Belum ada pendaftaran yudisium pada periode ini.',
  },
  skta: {
    label: 'SK TA',
    config: SKTA_STATUS_CONFIG,
    order: [
      ['draft', 'slate'],
      ['menunggu-persetujuan', 'amber'],
      ['mengirim-revisi', 'blue'],
      ['perlu-revisi', 'red'],
      ['ditolak', 'stone'],
      ['disetujui', 'green'],
      ['kedaluwarsa', 'violet'],
    ],
    steps: ['Pengajuan', 'Verifikasi', 'SK Terbit'],
    pageLabel: 'Permohonan SK TA',
    pageTo: '/akademik/permohonan-sk',
    dateLabel: 'Tanggal',
    empty: 'Belum ada permohonan SK TA.',
  },
};

export const statusStyle = (kind, key) => {
  const { config, order } = KINDS[kind];
  const tone = order.find(([k]) => k === key)?.[1] ?? 'slate';
  return { label: config[key]?.label ?? key ?? '-', ...TONES[tone] };
};
