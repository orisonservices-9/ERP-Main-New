import React, { useEffect, useState } from 'react';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import CommandPalette from './CommandPalette';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { SetupReminderBar } from './SetupChecklist';
import LayoutClassic from './LayoutClassic';
import { useUiStyle } from '../uiStyle';

const SoftLayout = ({ children, showTopBar = true }) => {
  const { auth } = useAuth();
  const { pathname } = useLocation();
  const showSetupBar = auth?.role === 'admin' && pathname !== '/dashboard';
  const [serverStatus, setServerStatus] = useState({ online: true, detail: '' });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('orison_sidebar_collapsed') === '1'; } catch { return false; } });
  const toggleCollapse = () => setCollapsed((value) => { try { localStorage.setItem('orison_sidebar_collapsed', value ? '0' : '1'); } catch { /* ignore */ } return !value; });

  useEffect(() => {
    const open = () => setMobileOpen(true);
    window.addEventListener('orison-open-menu', open);
    return () => window.removeEventListener('orison-open-menu', open);
  }, []);

  useEffect(() => {
    const handleApiStatus = (event) => {
      const { status, detail = '' } = event.detail || {};
      setServerStatus({ online: status !== 'offline', detail });
    };

    window.addEventListener('orison-api-status', handleApiStatus);
    return () => window.removeEventListener('orison-api-status', handleApiStatus);
  }, []);

  return (
    // Soft frame for every school login: grey page, light sidebar, white rounded work panel.
    <div className="orison-soft min-h-screen bg-[#E7E7EA] lg:p-3">
      <div className="flex min-h-screen bg-[#F3F3F5] lg:min-h-[calc(100vh-1.5rem)] lg:rounded-[30px] lg:p-2.5">
      <Sidebar collapsed={collapsed} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} onToggleCollapse={toggleCollapse} />
      <CommandPalette />
      <main className="flex min-w-0 flex-1 flex-col bg-white lg:rounded-[24px] lg:border lg:border-[#EAEAEE] lg:shadow-[0_1px_2px_rgba(16,16,24,0.04)]">
        {showTopBar && <TopBar />}
        {!serverStatus.online && (
          <div className="mx-4 mt-5 sm:mx-6 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-amber-950 shadow-sm sm:flex-row sm:items-center sm:justify-between lg:mx-8">
            <div>
              <p className="font-bold">School server temporarily unavailable</p>
              <p className="mt-1 text-sm text-amber-800">
                {serverStatus.detail} Your entered information has not been submitted.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="shrink-0 rounded-xl bg-amber-950 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-900"
            >
              Reconnect
            </button>
          </div>
        )}
        <div className="flex-1 px-4 pb-14 pt-5 sm:px-6 lg:px-7">{showSetupBar && <SetupReminderBar />}{children}</div>
      </main>
      </div>
    </div>
  );
};

// Minimal and Custom share the soft shell; Classic brings back the earlier colourful one.
const Layout = (props) => (useUiStyle().style === 'classic' ? <LayoutClassic {...props} /> : <SoftLayout {...props} />);

export default Layout;
