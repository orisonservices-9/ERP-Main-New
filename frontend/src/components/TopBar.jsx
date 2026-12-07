import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, BookOpen, Building2, ChevronDown, ChevronRight, Command, GraduationCap, Loader2, LogOut,
  Languages, Menu, Moon, Search, Settings, ShieldCheck, Sun, Users,
} from 'lucide-react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { canAccessModule, canAccessPath } from '../roleAccess';
import { getTheme, isDark, setTheme } from '../theme';
import { LANGUAGES, setLang, t, useLang } from '../i18n';
import { NAV_ITEMS } from '../mock';

const TopBar = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { auth, logout, activeBranch, setActiveBranch } = useAuth();
  const [branches, setBranches] = useState([]);
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const lang = useLang();
  const [dark, setDark] = useState(() => isDark());
  useEffect(() => {
    const on = () => setDark(isDark());
    window.addEventListener('orison-theme', on);
    return () => window.removeEventListener('orison-theme', on);
  }, []);
  const toggleTheme = () => setTheme(isDark(getTheme()) ? 'light' : 'dark');
  const boxRef = useRef(null);
  const initials = (auth?.name || 'Admin').split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  const canOpen = (key) => canAccessModule(auth?.role, key);
  const isDashboard = location.pathname === '/dashboard';
  const { section: workspaceSection, title: workspaceTitle } = getPageTitle(location.pathname);
  const dashboardMeta = auth?.role === 'director'
    ? { badge: 'Leadership oversight', subtitle: 'Your school-wide performance and decision signals are ready for review.' }
    : auth?.role === 'academic_coordinator'
      ? { badge: 'Academic workspace', subtitle: 'Academic signals, support plans and classroom quality are ready for action.' }
      : auth?.role === 'fee_manager'
        ? { badge: 'Collection workspace', subtitle: 'Fee accounts, receipts and collection follow-ups are ready for action.' }
        : { badge: '2026–27 School workspace', subtitle: 'Your school operations are synced and ready for action.' };
  const searchPlaceholder = auth?.role === 'director' ? 'Search classes and academic signals' : auth?.role === 'academic_coordinator' ? 'Search classes and subjects' : 'Search students, teachers, classes';

  useEffect(() => {
    if (!auth || !['admin', 'director'].includes(auth.role)) return;
    api.get('/branches/network').then(({ data }) => setBranches((data.branches || []).filter((item) => item.status !== 'Suspended'))).catch(() => setBranches([]));
  }, [auth]);

  useEffect(() => {
    const handler = (event) => {
      if (boxRef.current && !boxRef.current.contains(event.target)) {
        setResults(null);
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if (!q.trim()) { setResults(null); return undefined; }
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get('/search', { params: { q } });
        setResults(data);
      } catch (error) { setResults(null); }
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, [q]);

  const go = (path) => { setQ(''); setResults(null); setMenuOpen(false); navigate(path); };
  const visibleResultCount = results ? (
    (canAccessPath(auth?.role, '/students/profile', 'student') ? results.students.length : 0)
    + (canAccessPath(auth?.role, '/teachers/view', 'teachers') ? results.teachers.length : 0)
    + (canAccessModule(auth?.role, 'academics') ? results.classes.length : 0)
  ) : 0;
  const empty = results && visibleResultCount === 0;

  const iconBtn = 'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E6E6EA] bg-white text-[#3A3A44] transition hover:bg-[#F5F5F7] hover:text-[#15151A]';
  const crumbs = isDashboard ? [] : [workspaceSection, workspaceTitle].filter((item, index, list) => item && item !== 'School workspace' && list.indexOf(item) === index);

  return (
    <header className="sticky top-0 z-30 rounded-t-[24px] bg-white/95 px-4 pb-1 pt-3 backdrop-blur-md sm:px-6 lg:px-7 lg:pt-4">
      <div className="flex min-h-[58px] items-center justify-between gap-4 rounded-[18px] border border-[#ECECEF] bg-white px-3 py-2 sm:px-4">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" onClick={() => window.dispatchEvent(new Event('orison-open-menu'))} aria-label="Open menu" className={`${iconBtn} lg:hidden`}><Menu className="h-[18px] w-[18px]" /></button>
          {isDashboard ? (
            <div className="min-w-0">
              <h1 className="truncate text-[16px] font-semibold text-[#15151A] sm:text-[17px]">Welcome back, {auth?.name || 'Admin'}</h1>
              <p className="hidden truncate text-[12.5px] text-[#8E8E98] sm:block">{dashboardMeta.subtitle}</p>
            </div>
          ) : (
            <nav aria-label="Breadcrumb" className="min-w-0">
              <ol className="flex min-w-0 items-center gap-1.5 text-[13.5px]">
                <li className="hidden shrink-0 sm:block"><button onClick={() => go('/dashboard')} className="text-[#8E8E98] hover:text-[#15151A]">Orison</button></li>
                {crumbs.map((item, index) => {
                  const last = index === crumbs.length - 1;
                  return (
                    <li key={item} className={`flex min-w-0 items-center gap-1.5 ${last ? '' : 'hidden sm:flex'}`}>
                      <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-[#B4B4BC] sm:block" />
                      <h1 className={`truncate ${last ? 'font-semibold text-[#15151A]' : 'text-[#8E8E98]'}`} title={t(item)}>{t(item)}</h1>
                    </li>
                  );
                })}
              </ol>
            </nav>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2" ref={boxRef}>
          {branches.length > 0 && <label className="relative hidden 2xl:block"><Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#55555F]" /><select aria-label="School branch" value={activeBranch?.id || 'BR-MAIN'} onChange={(event) => { const branch = branches.find((item) => item.id === event.target.value); if (branch) { setActiveBranch({ id: branch.id, name: branch.name, code: branch.code }); window.location.reload(); } }} className="h-10 max-w-[210px] appearance-none rounded-full border border-[#E6E6EA] bg-white pl-9 pr-8 text-[13px] font-medium text-[#15151A] outline-none focus:ring-4 focus:ring-black/5">{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select><ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8E8E98]" /></label>}
          {auth?.role !== 'fee_manager' && <div className="relative hidden xl:block">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E8E98]" />
            <input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder={searchPlaceholder}
              aria-label="Search"
              className="h-10 w-[220px] rounded-full border border-[#E6E6EA] bg-[#F7F7F9] pl-10 pr-11 text-[13px] text-[#15151A] outline-none transition placeholder:text-[#9A9AA3] focus:w-[280px] focus:bg-white focus:ring-4 focus:ring-black/5"
            />
            <span className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-0.5 rounded-md border border-[#E6E6EA] bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#8E8E98]"><Command className="h-2.5 w-2.5" />K</span>
            {(results || loading) && q.trim() && (
              <div className="absolute right-0 top-12 max-h-[420px] w-[370px] overflow-y-auto rounded-2xl border border-[#ECECEF] bg-white p-2 shadow-[0_22px_55px_rgba(16,16,24,0.14)]">
                {loading && <div className="flex items-center gap-2 px-4 py-5 text-[13px] text-[#6B6B75]"><Loader2 className="h-4 w-4 animate-spin" /> Searching your school...</div>}
                {!loading && empty && <div className="px-4 py-8 text-center text-[13px] text-[#8E8E98]">No results for “{q}”</div>}
                {!loading && results && (
                  <div className="space-y-2">
                    {canAccessPath(auth?.role, '/students/profile', 'student') && results.students.length > 0 && <ResultGroup title="Students" icon={Users}>{results.students.map((student) => <ResultButton key={student.id} onClick={() => go(`/students/profile?id=${student.id}`)} title={student.name} copy={`${student.class_name} • ${student.id}`} />)}</ResultGroup>}
                    {canAccessPath(auth?.role, '/teachers/view', 'teachers') && results.teachers.length > 0 && <ResultGroup title="Teachers" icon={GraduationCap}>{results.teachers.map((teacher) => <ResultButton key={teacher.id} onClick={() => go('/teachers/view')} title={teacher.name} copy={teacher.subject} />)}</ResultGroup>}
                    {canAccessModule(auth?.role, 'academics') && results.classes.length > 0 && <ResultGroup title="Classes" icon={BookOpen}>{results.classes.map((item) => <ResultButton key={item.name} onClick={() => go(canAccessPath(auth?.role, '/academics', 'academics') ? '/academics' : canAccessPath(auth?.role, '/academics/syllabus', 'academics') ? '/academics/syllabus' : '/academics/action-center')} title={item.name} copy="Open academic workspace" />)}</ResultGroup>}
                  </div>
                )}
              </div>
            )}
          </div>}
          <button type="button" onClick={() => window.dispatchEvent(new Event('orison-open-palette'))} aria-label="Search" title="Search (Ctrl K)" className={`${iconBtn} ${auth?.role !== 'fee_manager' ? 'xl:hidden' : ''}`}><Search className="h-[17px] w-[17px]" /></button>

          <label className="relative hidden xl:block" title={t('Language')}>
            <Languages className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#55555F]" />
            <select aria-label={t('Language')} value={lang} onChange={(event) => setLang(event.target.value)}
              className="h-10 appearance-none rounded-full border border-[#E6E6EA] bg-white pl-9 pr-4 text-[13px] font-medium text-[#3A3A44] outline-none hover:bg-[#F5F5F7] focus:ring-4 focus:ring-black/5">
              {Object.entries(LANGUAGES).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
            </select>
          </label>
          <button onClick={toggleTheme} aria-label={dark ? t('Light mode') : t('Dark mode')} title={dark ? t('Light mode') : t('Dark mode')} className={`${iconBtn} hidden sm:flex`}>
            {dark ? <Sun className="h-[17px] w-[17px]" /> : <Moon className="h-[17px] w-[17px]" />}
          </button>
          {canOpen('notifications') && (
            <button onClick={() => go('/notifications')} aria-label="Open notifications" className={iconBtn}>
              <Bell className="h-[17px] w-[17px]" />
              <span className="absolute right-[9px] top-[9px] h-2 w-2 rounded-full bg-[var(--ui-accent)] ring-2 ring-white" />
            </button>
          )}

          <div className="relative">
            <button onClick={() => setMenuOpen((value) => !value)} aria-label="Account menu" aria-expanded={menuOpen} className="flex items-center gap-2 rounded-full border border-[#E6E6EA] bg-white p-1 pr-2.5 transition hover:bg-[#F5F5F7]">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--ui-accent)] text-[12px] font-semibold text-white">{initials}</span>
              <span className="hidden max-w-[120px] truncate text-[13px] font-semibold text-[#15151A] 2xl:block">{auth?.name || 'Admin'}</span>
              <ChevronDown className={`h-3.5 w-3.5 text-[#8E8E98] transition ${menuOpen ? 'rotate-180' : ''}`} />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-12 w-64 overflow-hidden rounded-2xl border border-[#ECECEF] bg-white p-2 shadow-[0_22px_55px_rgba(16,16,24,0.14)]">
                <div className="flex items-center gap-3 rounded-xl bg-[#F5F5F7] px-3 py-3"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--ui-accent)] text-[12px] font-semibold text-white">{initials}</span><div className="min-w-0"><p className="truncate text-[13.5px] font-semibold text-[#15151A]">{auth?.name || 'Admin'}</p><p className="flex items-center gap-1.5 text-[12px] capitalize text-[#6B6B75]"><ShieldCheck className="h-3 w-3 text-[#55555F]" />{(auth?.role || '').replaceAll('_', ' ')}</p></div></div>
                <div className="mt-2 px-1 xl:hidden"><p className="mb-1.5 flex items-center gap-1.5 px-2 text-[12px] font-medium text-[#6B6B75]"><Languages className="h-3.5 w-3.5" />{t('Language')}</p><div className="grid grid-cols-3 gap-1 rounded-full bg-[#F3F3F5] p-1">{Object.entries(LANGUAGES).map(([code, label]) => <button key={code} onClick={() => setLang(code)} className={`rounded-full px-1 py-1.5 text-[12px] font-semibold ${lang === code ? 'bg-white text-[#15151A] shadow-sm' : 'text-[#6B6B75]'}`}>{label}</button>)}</div></div>
                <div className="sm:hidden"><MenuButton icon={dark ? Sun : Moon} label={dark ? t('Light mode') : t('Dark mode')} onClick={toggleTheme} /></div>
                {canOpen('settings') && <MenuButton icon={Settings} label="Workspace settings" onClick={() => go('/settings')} />}
                <button onClick={() => { logout(); navigate('/'); }} className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-[#15151A] transition hover:bg-[#F5F5F7]"><LogOut className="h-4 w-4" /> Sign out securely</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

const ResultGroup = ({ title, icon: Icon, children }) => <div><p className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold text-[#8E8E98]"><Icon className="h-3 w-3" />{title}</p><div className="space-y-0.5">{children}</div></div>;
const ResultButton = ({ title, copy, onClick }) => <button onClick={onClick} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-[#F5F5F7]"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#ECEAFD] text-[12px] font-bold text-[#3A3A44]">{title?.[0]}</span><span><span className="block text-[13px] font-semibold text-[#15151A]">{title}</span><span className="block text-[12px] text-[#8E8E98]">{copy}</span></span></button>;
const MenuButton = ({ icon: Icon, label, onClick }) => <button onClick={onClick} className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-medium text-[#3A3A44] transition hover:bg-[#F5F5F7] hover:text-[#15151A]"><Icon className="h-4 w-4" />{label}</button>;

// Page title = the menu label of the exact screen; the section (parent menu) shows above it.
const getPageTitle = (pathname) => {
  for (const item of NAV_ITEMS) {
    if (item.path && pathname === item.path) return { section: 'School workspace', title: item.label };
    const child = (item.children || []).find((c) => c.path === pathname);
    if (child) return { section: item.label, title: child.label === 'Dashboard' ? `${item.label.replace(/ Management$/, '')} Dashboard` : child.label };
  }
  const extra = {
    '/students/profile': ['Student Management', 'Student Profile'], '/students/add/new': ['Student Management', 'New Admission Form'],
    '/fee/create': ['Fee Management', 'Create Fee Structure'], '/settings': ['School workspace', 'Workspace Settings'],
  };
  if (extra[pathname]) return { section: extra[pathname][0], title: extra[pathname][1] };
  return { section: 'School workspace', title: getWorkspaceTitle(pathname) };
};

const getWorkspaceTitle = (pathname) => {
  const sections = [
    ['/management', 'School Operations Center'],
    ['/students', 'Student Management'],
    ['/academics', 'Academics Management'],
    ['/attendance', 'Attendance Management'],
    ['/teachers', 'Teachers Management'],
    ['/staff', 'Staff Management'],
    ['/fees', 'Fee Management'],
    ['/collections', 'Collection Intelligence'],
    ['/exams', 'Exams Management'],
    ['/marks', 'Marks Management'],
    ['/homework/add', 'Add Homework'],
    ['/homework/reports', 'Homework Reports'],
    ['/homework', 'Homework Management'],
    ['/hall-tickets/create', 'Create Hall Ticket'],
    ['/hall-tickets/view', 'View Hall Tickets'],
    ['/leave', 'Leave Management'],
    ['/timetable', 'Timetable Management'],
    ['/inventory', 'Inventory & Expenses'],
    ['/expenses', 'Inventory & Expenses'],
    ['/notifications', 'Notifications'],
    ['/transport', 'Transport Management'],
    ['/visitor', 'Visitor Management'],
    ['/multi-branch', 'Multi-Branch Management'],
    ['/settings', 'Workspace Settings'],
    ['/parent-app', 'Parent App Center'],
  ];
  return sections.find(([prefix]) => pathname.startsWith(prefix))?.[1] || 'School Workspace';
};

export default TopBar;
