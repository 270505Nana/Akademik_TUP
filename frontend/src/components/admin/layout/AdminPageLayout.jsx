import React, { useCallback, useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import SidebarAdmin from '../../sidebar/SidebarAdmin';
import '../../../style/css/admin/adminPageLayout.css';

// Breakpoint sama dengan sidebar.css: di bawah ini sidebar jadi laci (drawer)
const MOBILE_QUERY = '(max-width: 991.98px)';

const getIsMobile = () =>
  typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches;

// width: 'default' (maks 1180px) | 'wide' (maks 1300px) | 'full' (tanpa batas)
const AdminPageLayout = ({ title, width = 'default', footer = null, children }) => {
  const [isMobile, setIsMobile] = useState(getIsMobile);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY);
    const handleChange = (e) => {
      setIsMobile(e.matches);
      if (!e.matches) setMobileOpen(false);
    };
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  // Satu tombol: desktop = lipat sidebar, HP = buka/tutup laci
  const handleToggle = useCallback(() => {
    if (isMobile) setMobileOpen((prev) => !prev);
    else setDesktopCollapsed((prev) => !prev);
  }, [isMobile]);

  const handleClose = useCallback(() => setMobileOpen(false), []);

  const isExpanded = isMobile ? mobileOpen : !desktopCollapsed;
  const layoutClass = `apl-layout${desktopCollapsed ? ' apl-sidebar-collapsed' : ''}`;
  const containerClass = `apl-container${width !== 'default' ? ` apl-container--${width}` : ''}`;

  return (
    <div className={layoutClass}>
      <SidebarAdmin isOpen={isMobile && mobileOpen} onClose={handleClose} />

      <div className="apl-main">
        <header className="apl-topbar">
          <button
            type="button"
            className="apl-burger-btn"
            onClick={handleToggle}
            aria-label={isExpanded ? 'Sembunyikan menu navigasi' : 'Tampilkan menu navigasi'}
            aria-expanded={isExpanded}
          >
            <Menu size={19} strokeWidth={2.5} />
          </button>
          <h1 className="apl-topbar-title">{title}</h1>
        </header>

        <main className="apl-content">
          <div className={containerClass}>{children}</div>
        </main>

        {footer}
      </div>
    </div>
  );
};

export default AdminPageLayout;
