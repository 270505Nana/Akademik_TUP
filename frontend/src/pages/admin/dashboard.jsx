import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import AdminPageLayout from '../../components/admin/layout/AdminPageLayout';
import {
  DashboardHeader, VerificationAlert, ActionCards, PeriodCards,
} from '../../components/admin/dashboard/SummaryCards';
import RecapData from '../../components/admin/dashboard/RecapData';
import MonitoringTracking from '../../components/admin/dashboard/MonitoringTracking';
import useDashboardData from '../../components/admin/dashboard/useDashboardData';
import '../dashboard.css';
import '../../style/css/admin/adminDashboard.css';

const DashboardAkademik = () => {
  const [toasts, setToasts] = useState([]);
  const [kind, setKind] = useState('sidang'); // tab Rekap & Monitoring selalu sama
  const dash = useDashboardData();

  const showToast = (message, icon, type = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, icon, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500);
  };

  return (
    <>
      <AdminPageLayout
        title="Beranda"
        width="full"
        footer={<footer className="page-footer">© 2026 SIMTA &mdash; Telkom University Purwokerto</footer>}
      >
        <div className="page-body adm-dash-body">
          <div className="adb">
            {/* 1. Baris info */}
            <DashboardHeader
              updatedAt={dash.updatedAt}
              failed={dash.failed}
              refreshing={dash.refreshing}
              loadingFirst={dash.loadingFirst}
              onRefresh={dash.refresh}
            />

            {/* Peringatan verifikasi: hanya muncul H-7 sampai hari terakhir periode */}
            <VerificationAlert sidang={dash.sidang} yudisium={dash.yudisium} />

            {/* 2. Perlu Ditindaklanjuti — bagian paling menonjol */}
            <ActionCards sources={dash} />

            {/* 3. Periode */}
            <PeriodCards sidang={dash.sidang} yudisium={dash.yudisium} />

            {/* 4. Rekap */}
            <RecapData tab={kind} onTab={setKind} sidang={dash.sidang} yudisium={dash.yudisium} skta={dash.skta} jadwal={dash.jadwal} />

            {/* 5. Monitoring Progres — tab Sidang | Yudisium | SK TA */}
            <MonitoringTracking
              tab={kind}
              onTab={setKind}
              sidang={dash.sidang}
              yudisium={dash.yudisium}
              skta={dash.skta}
              jadwal={dash.jadwal}
              onRefresh={dash.refresh}
              onShowToast={showToast}
            />
          </div>
        </div>
      </AdminPageLayout>

      <div className="toast-container-custom">
        <AnimatePresence>
          {toasts.map(toast => (
            <motion.div key={toast.id} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }} className={`simta-toast ${toast.type}`}>
              <span className="toast-icon">{toast.icon}</span>
              <span className="toast-msg" dangerouslySetInnerHTML={{ __html: toast.message }} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </>
  );
};

export default DashboardAkademik;
