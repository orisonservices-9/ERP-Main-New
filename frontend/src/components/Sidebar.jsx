import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ChevronDown, LogOut, PanelLeft, X } from 'lucide-react';
import { NAV_ITEMS } from '../mock';
import OrisonLogo from './OrisonLogo';
import { useAuth } from '../context/AuthContext';
import { visibleNavigation } from '../roleAccess';
import { t, useLang } from '../i18n';

// Soft light sidebar used by every school login (Admin, Director, Coordinator, Teacher, Fee, Stock, Librarian).
// Full (260px) or icon-only (76px) on desktop, slide-in drawer below 1024px.
const ROLE_LABELS = {
  admin: 'Admin', director: 'Director', academic_coordinator: 'Academic Coordinator', teacher: 'Class Teacher',
  fee_manager: 'Fee Manager', stock_manager: 'Stock Manager', librarian: 'Librarian',
};
const BOTTOM_KEYS = ['settings'];

const Sidebar = ({ collapsed = false, mobileOpen = false, onClose = () => {}, onToggleCollapse = () => {} }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;
  const { auth, logout, activeBranch } = useAuth();
  useLang();

  const all = visibleNavigation(auth?.role, NAV_ITEMS);
  const items = all.filter((i) => !BOTTOM_KEYS.includes(i.key));
  const bottomItems = all.filter((i) => BOTTOM_KEYS.includes(i.key));
  const findOpen = () => all.find((i) => i.children && i.children.some((c) => path.startsWith(c.path)))?.key || '';
  const [openKey, setOpenKey] = useState(findOpen);

  useEffect(() => {
    const key = findOpen();
    if (key) setOpenKey(key);
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  const isActive = (p) => p && path === p;
  const isChildActive = (p) => p && path.startsWith(p);
  const compact = collapsed && !mobileOpen;
  const name = auth?.name || 'Admin';
  const initials = name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();

  const go = (p) => { navigate(p); onClose(); };
  const handleParent = (item) => {
    if (item.children) {
      if (compact) { go(item.children[0].path); return; }
      setOpenKey((k) => (k === item.key ? '' : item.key));
    } else go(item.path);
  };
  const doLogout = () => { logout(); navigate('/'); };

  const renderItem = (item) => {
    const Icon = item.icon;
    const groupActive = isActive(item.path) || (item.children && item.children.some((c) => isChildActive(c.path)));
    const isOpen = openKey === item.key && !compact;
    return (
      <div key={item.key}>
        <button
          onClick={() => handleParent(item)}
          title={compact ? t(item.label) : undefined}
          aria-expanded={item.children ? isOpen : undefined}
          aria-current={groupActive && !item.children ? 'page' : undefined}
          className={`group flex w-full items-center gap-3 rounded-full px-3.5 py-2.5 text-[13.5px] transition-all duration-150 ${compact ? 'justify-center !px-0' : ''}
            ${groupActive ? 'bg-[var(--ui-active-bg)] font-semibold text-[var(--ui-active-text)] shadow-[0_1px_2px_rgba(16,16,24,0.06),0_4px_14px_-6px_rgba(16,16,24,0.12)]' : 'font-medium text-[#3A3A44] hover:bg-white/70 hover:text-[#15151A]'}`}
        >
          <Icon className={`h-[18px] w-[18px] shrink-0 ${groupActive ? 'text-[var(--ui-active-text)]' : 'text-[#55555F] group-hover:text-[#15151A]'}`} strokeWidth={1.8} />
          {!compact && <span title={t(item.label)} className="flex-1 truncate text-left leading-snug">{t(item.label)}</span>}
          {!compact && item.children && <ChevronDown className={`h-4 w-4 shrink-0 text-[#9A9AA3] transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />}
        </button>
        {item.children && isOpen && (
          <div className="mb-1 ml-[24px] mt-0.5 border-l border-[#E2E2E7] py-0.5 pl-2">
            {item.children.map((c) => {
              const on = isChildActive(c.path);
              return (
                <button key={c.path} onClick={() => go(c.path)} aria-current={on ? 'page' : undefined}
                  className={`flex w-full items-center gap-2 rounded-full px-3 py-[7px] text-left text-[13px] transition-colors ${on ? 'bg-[var(--ui-active-bg)] font-semibold text-[var(--ui-active-text)] shadow-[0_1px_2px_rgba(16,16,24,0.05)]' : 'text-[#6B6B75] hover:text-[#15151A]'}`}>
                  {on && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ui-active-text)]" />}
                  <span className="truncate">{t(c.label)}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px] lg:hidden" onClick={onClose} aria-hidden="true" />}
      <aside
        aria-label="Main navigation"
        data-ui="sidebar"
        className={`flex flex-col overflow-hidden bg-[#F3F3F5] transition-all duration-300
          fixed inset-y-0 left-0 z-50 w-[280px] shadow-2xl ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:sticky lg:top-[22px] lg:z-auto lg:h-[calc(100vh-44px)] lg:translate-x-0 lg:shrink-0 lg:bg-transparent lg:shadow-none ${compact ? 'lg:w-[76px]' : 'lg:w-[276px]'}`}
      >
        <div className={`flex items-center gap-2 px-4 pb-3 pt-5 ${compact ? 'flex-col px-2' : 'justify-between'}`}>
          <div className={`flex items-center ${compact ? 'h-10 w-10 justify-center rounded-2xl bg-[var(--ui-accent)]' : ''}`}>
            {compact ? <span className="font-oswald text-[18px] font-bold lowercase text-white">o</span> : <OrisonLogo size="sm" />}
          </div>
          <button onClick={onToggleCollapse} className="hidden h-9 w-9 items-center justify-center rounded-xl text-[#55555F] hover:bg-white/80 hover:text-[#15151A] lg:flex" aria-label={compact ? 'Expand menu' : 'Collapse menu'} title={compact ? 'Expand menu' : 'Collapse menu'}>
            <PanelLeft className="h-[18px] w-[18px]" strokeWidth={1.8} />
          </button>
          <button onClick={onClose} aria-label="Close menu" className="rounded-xl p-2 text-[#55555F] hover:bg-white lg:hidden"><X className="h-5 w-5" /></button>
        </div>

        {!compact && (
          <div className="mx-4 mb-2 flex items-center gap-2 rounded-2xl bg-white/70 px-3 py-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#15151A]" />
            <p className="min-w-0 truncate text-[12.5px] font-medium text-[#3A3A44]" title={activeBranch?.name || 'Orison Main Campus'}>{activeBranch?.name || 'Orison Main Campus'}</p>
          </div>
        )}

        <nav className="sidebar-scroll flex-1 overflow-y-auto px-3 pb-2">
          {!compact && <p className="px-3 pb-2 pt-3 text-[12px] font-medium text-[#8E8E98]">{t('Main menu')}</p>}
          <div className="space-y-0.5">{items.map(renderItem)}</div>
        </nav>

        <div className="space-y-1 px-3 pb-4 pt-2">
          {bottomItems.length > 0 && <div className="space-y-0.5 pb-2">{bottomItems.map(renderItem)}</div>}
          {!compact && <p className="px-3.5 pb-1 text-[12px] font-medium text-[#8E8E98]">{t('Account')}</p>}
          <div className={`flex items-center gap-3 rounded-2xl px-2 py-2 ${compact ? 'flex-col' : ''}`}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--ui-accent)] text-[13px] font-semibold text-white" title={compact ? name : undefined}>{initials}</span>
            {!compact && <div className="min-w-0 flex-1"><p className="truncate text-[14px] font-semibold text-[#15151A]">{name}</p><p className="truncate text-[12.5px] text-[#8E8E98]">{ROLE_LABELS[auth?.role] || 'School staff'}</p></div>}
            <button onClick={doLogout} aria-label="Sign out" title="Sign out" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#55555F] hover:bg-white hover:text-[#15151A]">
              <LogOut className="h-[17px] w-[17px]" strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
