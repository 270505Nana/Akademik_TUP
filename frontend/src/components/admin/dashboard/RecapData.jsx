// Rekap status pendaftaran (kiri) dan 5 jadwal sidang terdekat (kanan).
import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { KINDS, fmtClock, fmtDayShort, fmtNum, statusStyle } from './dashboardUtils';

// Tab dipakai Rekap & Monitoring dengan state yang sama agar datanya selalu sama.
export const DashboardTabs = ({ value, onChange, label }) => (
  <div className="adb-tabs" role="tablist" aria-label={label}>
    {Object.entries(KINDS).map(([key, kind]) => (
      <button
        key={key}
        type="button"
        role="tab"
        aria-selected={value === key}
        className={`adb-tab${value === key ? ' is-active' : ''}`}
        onClick={() => onChange(key)}
      >
        {kind.label}
      </button>
    ))}
  </div>
);

const Skeleton = ({ w = '100%', h = 12 }) => <span className="adb-skel" style={{ width: w, height: h }} aria-hidden="true" />;

const SectionError = ({ message }) => (
  <div className="adb-error" role="alert"><AlertTriangle size={14} aria-hidden="true" /> {message}</div>
);

const StatusRecap = ({ tab, onTab, section }) => {
  const kind = KINDS[tab];
  const recap = section.data?.recap ?? null;
  const counts = recap?.counts ?? {};
  const total = recap?.total ?? 0;
  const rows = kind.order.map(([key]) => ({ key, n: counts[key] ?? 0, ...statusStyle(tab, key) }));
  // Status di luar urutan tetap dihitung agar jumlah segmen = total
  const other = total - rows.reduce((sum, r) => sum + r.n, 0);
  if (other > 0) rows.push({ key: 'lainnya', n: other, ...statusStyle(tab, null), label: 'Lainnya' });
  const periodText = recap?.name
    ? `${recap.name}${recap.year && !recap.name.includes(recap.year) ? ` · ${recap.year}` : ''}`
    : 'Periode tidak tersedia';

  return (
    <div className="adb-card adb-recap-card">
      <div className="adb-recap-head">
        <h4 className="adb-recap-title">Status Pendaftaran</h4>
        <DashboardTabs value={tab} onChange={onTab} label="Jenis pendaftaran" />
      </div>
      <div className="adb-recap-body" role="tabpanel">
        {section.loading && <><Skeleton w="50%" h={14} /><Skeleton h={12} /><Skeleton h={40} /></>}
        {!section.loading && section.error && <SectionError message={section.error} />}
        {!section.loading && !section.error && (
          <>
            <div className="adb-recap-meta">
              <span className="adb-recap-period" title={periodText}>{periodText}</span>
              <span className="adb-recap-total"><strong>{fmtNum(total)}</strong> mahasiswa</span>
              <Link to={kind.pageTo} className="adb-link">{kind.pageLabel}</Link>
            </div>
            {total === 0 ? (
              <p className="adb-empty">{kind.empty}</p>
            ) : (
              <>
                <div className="adb-stack" aria-hidden="true">
                  {rows.filter((r) => r.n > 0).map((r) => (
                    <span key={r.key} style={{ width: `${(r.n / total) * 100}%`, background: r.bar }} title={`${r.label}: ${fmtNum(r.n)}`} />
                  ))}
                </div>
                <ul className="adb-legend">
                  {rows.map((r) => (
                    <li key={r.key} className={r.n === 0 ? 'is-zero' : ''}>
                      <span className="adb-legend-dot" style={r.n === 0 ? undefined : { background: r.bar }} aria-hidden="true" />
                      <span className="adb-legend-label">{r.label}</span>
                      <span className="adb-legend-value">{fmtNum(r.n)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};

const UpcomingSchedule = ({ section }) => {
  const list = section.data?.upcoming ?? [];
  const unscheduled = section.data?.belumDijadwalkan ?? 0;
  return (
    <div className="adb-card adb-recap-card">
      <div className="adb-recap-head">
        <h4 className="adb-recap-title">Jadwal Sidang Terdekat</h4>
        {list.length > 0 && <Link to="/akademik/penjadwalan-sidang" className="adb-link">Penjadwalan Sidang</Link>}
      </div>
      <div className="adb-recap-body adb-recap-body--list">
        {section.loading && <><Skeleton h={14} /><Skeleton h={14} /><Skeleton h={14} /></>}
        {!section.loading && section.error && <SectionError message={section.error} />}
        {!section.loading && !section.error && list.length === 0 && (
          <div className="adb-schedule-empty">
            <p className="adb-empty">Belum ada jadwal sidang mendatang.</p>
            {unscheduled > 0 && (
              <p className="adb-schedule-pending"><strong>{fmtNum(unscheduled)} pendaftaran</strong> belum dijadwalkan.</p>
            )}
            <Link to="/akademik/penjadwalan-sidang" className="adb-link">Atur jadwal</Link>
          </div>
        )}
        {!section.loading && !section.error && list.length > 0 && (
          <ul className="adb-schedule">
            {list.map((it) => {
              const names = it.names.length ? it.names.join(', ') : 'Nama mahasiswa tidak tersedia';
              return (
                <li key={it.id}>
                  <div className="adb-schedule-date">
                    <span>{fmtDayShort(it.tglSidang)}</span>
                    <strong>{fmtClock(it.tglSidang)} WIB</strong>
                  </div>
                  <div className="adb-schedule-main">
                    <span className="adb-schedule-name" title={names}>{names}</span>
                    <span className="adb-schedule-room">{it.ruang ?? 'Ruangan belum diatur'}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};

const RecapData = ({ tab, onTab, sidang, yudisium, skta, jadwal }) => (
  <section aria-labelledby="adb-recap-title">
    <h3 id="adb-recap-title" className="adb-section-title">Rekap</h3>
    <div className="adb-recap-grid">
      <StatusRecap tab={tab} onTab={onTab} section={{ sidang, yudisium, skta }[tab]} />
      <UpcomingSchedule section={jadwal} />
    </div>
  </section>
);

export default RecapData;
