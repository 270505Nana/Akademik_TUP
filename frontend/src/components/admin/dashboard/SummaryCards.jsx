// Bagian atas Beranda Admin: baris info, peringatan H-7, Perlu Ditindaklanjuti, dan Periode.
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  RefreshCw, AlertTriangle, X, FileSignature, ClipboardCheck, GraduationCap, CalendarClock,
} from 'lucide-react';
import {
  ALERT_DAYS, fmtDate, fmtNum, fmtRange, fmtTimeWib, fmtTodayWib, getPeriodStatus, pairName, pairYear,
} from './dashboardUtils';

/* ── 1. Baris info ─────────────────────────────────────────── */
export const DashboardHeader = ({ updatedAt, failed, refreshing, loadingFirst, onRefresh }) => (
  <div className="adb-head">
    <h2 className="adb-sr-only">Beranda Admin</h2>
    <span className="adb-head-date">{fmtTodayWib()}</span>
    <span className="adb-head-sep" aria-hidden="true" />
    <span className="adb-sync" aria-live="polite">
      {updatedAt
        ? <>Diperbarui pukul {fmtTimeWib(updatedAt)} WIB</>
        : loadingFirst ? 'Memuat data…' : 'Belum diperbarui'}
      {failed && !loadingFirst && <span className="adb-sync-fail">Gagal memperbarui data</span>}
    </span>
    <button type="button" className="adb-btn" onClick={onRefresh} disabled={refreshing || loadingFirst}>
      <RefreshCw size={13} aria-hidden="true" className={refreshing ? 'adb-spin' : ''} />
      Muat ulang
    </button>
  </div>
);

/* ── Peringatan verifikasi H-7 ─────────────────────────────── */
// Muncul mulai H-7 bila masih ada pendaftaran yang belum diverifikasi
const buildItem = (kind, section, to) => {
  const display = section.data?.display;
  const unverified = section.data?.view?.unverified ?? 0;
  if (!display || display.timing.state !== 'ongoing') return null;
  if (display.timing.daysLeft > ALERT_DAYS || unverified === 0) return null;
  return {
    key: kind,
    kind,
    unverified,
    daysLeft: display.timing.daysLeft,
    phaseName: display.phaseName,
    name: pairName(display.pair),
    endDate: display.phase.endDate,
    to,
  };
};

export const VerificationAlert = ({ sidang, yudisium }) => {
  const [hidden, setHidden] = useState(false);
  const items = [
    buildItem('sidang', sidang, '/akademik/registrasi-sidang-all'),
    buildItem('yudisium', yudisium, '/akademik/verifikasi-yudisium'),
  ].filter(Boolean).sort((a, b) => a.daysLeft - b.daysLeft);

  if (hidden || items.length === 0) return null;

  return (
    <div className="adb-alert" role="alert">
      <span className="adb-alert-icon" aria-hidden="true"><AlertTriangle size={16} /></span>
      <div className="adb-alert-body">
        <div className="adb-alert-title">Verifikasi belum selesai menjelang penutupan periode</div>
        <ul className="adb-alert-list">
          {items.map((it) => (
            <li key={it.key}>
              <span>
                <strong>{fmtNum(it.unverified)} pendaftaran {it.kind}</strong> belum diverifikasi.{' '}
                {it.phaseName} {it.name}{' '}
                {it.daysLeft === 0
                  ? <>ditutup <strong>hari ini</strong>.</>
                  : <>ditutup dalam <strong>{it.daysLeft} hari</strong> ({fmtDate(it.endDate)}).</>}
              </span>
              <Link to={it.to} className="adb-alert-link">Verifikasi sekarang</Link>
            </li>
          ))}
        </ul>
      </div>
      <button type="button" className="adb-alert-close" onClick={() => setHidden(true)} aria-label="Tutup peringatan">
        <X size={16} />
      </button>
    </div>
  );
};

/* ── 2. Perlu Ditindaklanjuti ──────────────────────────────── */
// Kuning = ada antrean, merah = tenggat tahap periode ≤ 7 hari
const nearDeadline = (periodSection) => {
  const timing = periodSection?.data?.display?.timing;
  return !!timing && timing.state === 'ongoing' && timing.daysLeft <= ALERT_DAYS;
};

const ITEMS = [
  // SK TA tidak terikat periode
  { key: 'sk', icon: FileSignature, label: 'Verifikasi SK TA', source: 'skta', deadline: null, to: '/akademik/permohonan-sk', pick: (d) => d.verifikasi },
  { key: 'sidang', icon: ClipboardCheck, label: 'Verifikasi Sidang', source: 'sidang', deadline: 'sidang', to: '/akademik/registrasi-sidang-all', pick: (d) => d.verifikasi },
  { key: 'yudisium', icon: GraduationCap, label: 'Verifikasi Yudisium', source: 'yudisium', deadline: 'yudisium', to: '/akademik/verifikasi-yudisium', pick: (d) => d.verifikasi },
  { key: 'jadwal', icon: CalendarClock, label: 'Belum Dijadwalkan', source: 'jadwal', deadline: 'sidang', to: '/akademik/penjadwalan-sidang', pick: (d) => d.belumDijadwalkan },
];

const ActionCard = ({ icon, label, to, section, pick, urgentDeadline }) => {
  const ready = !section.loading && section.data != null;
  const count = ready ? pick(section.data) : null;
  const tone = !ready ? '' : count === 0 ? ' is-empty' : urgentDeadline ? ' is-urgent' : ' is-queue';
  const caption = section.loading ? ' '
    : !ready ? 'Gagal memuat data'
      : count === 0 ? 'Tidak ada antrean'
        : urgentDeadline ? 'Mendekati tenggat' : 'Menunggu tindakan';

  return (
    <Link to={to} className={`adb-card adb-action${tone}`} aria-label={`${label}: ${section.loading ? 'memuat' : ready ? `${count}, ${caption}` : caption}`}>
      <span className="adb-action-top">
        <span className="adb-action-label">{label}</span>
        {React.createElement(icon, { size: 16, strokeWidth: 1.75, className: 'adb-action-icon', 'aria-hidden': true })}
      </span>
      <span className="adb-action-value">
        {section.loading
          ? <span className="adb-skel" style={{ width: 48, height: 32 }} aria-hidden="true" />
          : ready ? fmtNum(count) : '–'}
      </span>
      <span className="adb-action-caption">{caption}</span>
    </Link>
  );
};

export const ActionCards = ({ sources }) => (
  <section aria-labelledby="adb-action-title">
    <h3 id="adb-action-title" className="adb-section-title">Perlu Ditindaklanjuti</h3>
    <div className="adb-action-grid">
      {ITEMS.map(({ key, source, deadline, ...rest }) => (
        <ActionCard
          key={key}
          {...rest}
          section={sources[source]}
          urgentDeadline={deadline ? nearDeadline(sources[deadline]) : false}
        />
      ))}
    </div>
  </section>
);

/* ── 3. Periode ────────────────────────────────────────────── */
const Skeleton = ({ w = '100%', h = 12 }) => <span className="adb-skel" style={{ width: w, height: h }} aria-hidden="true" />;

const PeriodCard = ({ label, manageTo, section }) => {
  const display = section.data?.display ?? null;
  const status = display ? getPeriodStatus(display.timing) : null;
  const year = display ? pairYear(display.pair) : null;
  const name = display ? pairName(display.pair) : '';
  const t = display?.timing;
  const showDays = t && ((t.state === 'ongoing' && t.daysLeft > 0) || t.state === 'upcoming');

  return (
    <article className={`adb-card adb-period${status ? ` is-${status.tone}` : ''}`} aria-label={label}>
      {section.loading && (
        <div className="adb-period-left"><Skeleton w="30%" /><Skeleton w="70%" h={15} /><Skeleton w="55%" /><Skeleton w="35%" /></div>
      )}

      {!section.loading && section.error && (
        <div className="adb-period-left">
          <span className="adb-period-label">{label}</span>
          <div className="adb-error" role="alert"><AlertTriangle size={14} aria-hidden="true" /> {section.error}</div>
        </div>
      )}

      {!section.loading && !section.error && !display && (
        <div className="adb-period-left">
          <span className="adb-period-label">{label}</span>
          <span className="adb-period-empty">Belum ada periode aktif</span>
          <Link to={manageTo} className="adb-link">Atur periode</Link>
        </div>
      )}

      {!section.loading && !section.error && display && status && (
        <>
          <div className="adb-period-main">
            <div className="adb-period-left">
              <span className="adb-period-label">{label}</span>
              <span className="adb-period-name" title={name}>
                {name}{year && !name.includes(year) && <span className="adb-period-year"> · {year}</span>}
              </span>
              <span className="adb-period-phase">{display.phaseName} · {fmtRange(display.phase)}</span>
              <span className="adb-period-meta">
                {section.data.view ? `${fmtNum(section.data.view.mahasiswa)} pendaftar` : 'Jumlah pendaftar tidak tersedia'}
                {display.otherActive > 0 && (
                  <Link to={manageTo} className="adb-link">+{display.otherActive} periode aktif lainnya</Link>
                )}
              </span>
            </div>
            <div className="adb-period-right">
              {showDays && (
                <span className="adb-period-days">
                  <strong>{fmtNum(t.state === 'upcoming' ? t.daysToStart : t.daysLeft)}</strong>
                  <span>{t.state === 'upcoming' ? 'hari lagi dimulai' : 'hari lagi'}</span>
                </span>
              )}
              <span className={`adb-badge adb-badge--${status.tone}`}>{status.badge}</span>
            </div>
          </div>
          {t.state === 'ongoing' && (
            <div className="adb-bar" role="progressbar" aria-label="Hari yang sudah berjalan" aria-valuemin={0} aria-valuemax={100} aria-valuenow={t.progress}>
              <span style={{ width: `${t.progress}%` }} />
            </div>
          )}
        </>
      )}
    </article>
  );
};

export const PeriodCards = ({ sidang, yudisium }) => (
  <section aria-labelledby="adb-period-title">
    <h3 id="adb-period-title" className="adb-section-title">Periode</h3>
    <div className="adb-period-grid">
      <PeriodCard label="Periode Sidang" manageTo="/akademik/atur-periode/sidang" section={sidang} />
      <PeriodCard label="Periode Yudisium" manageTo="/akademik/atur-periode/yudisium" section={yudisium} />
    </div>
  </section>
);
