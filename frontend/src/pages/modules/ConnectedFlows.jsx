/*
 * Connected flows — the "other end" of requests that start in the parent / teacher apps.
 *
 *   ParentMessages        /parent-messages   parent "Contact school" threads + teacher → parent messages
 *   PtmPlanner            /ptm               PTM slots (create, see bookings)
 *   ClassDiary            /class-diary       what was taught today, per class
 *   DirectorApprovals     /approvals         every request that needs the director's decision
 *   CertificateRequestsPanel  (inside /certificates)  parent certificate requests
 *   OutpassRequestsPanel      (inside /hostel)        parent outpass requests
 *   SurveyResponsesDrawer     (inside /surveys)       what parents answered
 *
 * Endpoints are listed in docs/API_SPEC_connected_flows.md. Until the backend team ships an
 * endpoint, its screen shows a clear "waiting for server" note instead of failing silently.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarClock, CheckCircle2, ClipboardCheck, Inbox, Loader2, MessageCircle, NotebookPen,
  Plus, RefreshCw, Reply, Send, ServerCrash, Trash2, UserRound, X, XCircle,
} from 'lucide-react';
import Layout from '../../components/Layout';
import { Badge, Btn, Card, PageTitle } from '../../components/Shared';
import { notify, askConfirm, askText } from '../../components/AppFeedback';
import api from '../../api';
import { useAuth } from '../../context/AuthContext';

/* ------------------------------------------------------------------ helpers */
const cx = (...c) => c.filter(Boolean).join(' ');
const today = () => new Date().toISOString().slice(0, 10);
const when = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
};
const day = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};
const errText = (e, fallback) => e?.response?.data?.detail || fallback;
const tone = (s = '') => {
  const v = String(s).toLowerCase();
  if (/(approved|resolved|ready|collected|booked|done|replied)/.test(v)) return 'green';
  if (/(rejected|declined|cancel)/.test(v)) return 'red';
  if (/(pending|requested|waiting|open|new)/.test(v)) return 'amber';
  return 'gray';
};
const classLabel = (r) => [r?.class_name, r?.section].filter(Boolean).join(' · ');

const inputCls = 'h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-[14px] text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100';
const Input = (p) => <input {...p} className={cx(inputCls, p.className)} />;
const TextArea = (p) => <textarea rows={3} {...p} className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[14px] text-slate-800 outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100" />;
const Select = ({ options, ...p }) => (
  <select {...p} className={inputCls}>
    {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
  </select>
);
const Label = ({ text, children }) => (
  <label className="block"><span className="mb-1.5 block text-[13px] font-semibold text-slate-700">{text}</span>{children}</label>
);

const Tabs = ({ value, onChange, items }) => (
  <div className="inline-flex flex-wrap gap-1 rounded-2xl bg-slate-100/80 p-1">
    {items.map(([k, label, count]) => (
      <button key={k} type="button" onClick={() => onChange(k)} className={cx('flex items-center gap-2 rounded-xl px-4 py-2 text-[14px] font-semibold transition', value === k ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800')}>
        {label}{count !== undefined && <span className={cx('rounded-full px-2 py-0.5 text-[12px]', value === k ? 'bg-indigo-100 text-indigo-700' : 'bg-white text-slate-500')}>{count}</span>}
      </button>
    ))}
  </div>
);

const Drawer = ({ open, title, subtitle, onClose, children, footer, wide }) => {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex justify-end bg-slate-950/40 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside role="dialog" aria-modal="true" className={cx('flex h-full w-full flex-col bg-white shadow-2xl', wide ? 'max-w-3xl' : 'max-w-lg')}>
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-5">
          <div><h2 className="font-poppins text-[19px] font-bold text-slate-900">{title}</h2>{subtitle && <p className="mt-0.5 text-[13px] text-slate-500">{subtitle}</p>}</div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X className="h-5 w-5" /></button>
        </header>
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <footer className="flex flex-wrap gap-2 border-t border-slate-100 px-6 py-4">{footer}</footer>}
      </aside>
    </div>
  );
};

/** Loads a list endpoint. `missing` is true when the server answers 404/405 (endpoint not built yet). */
const useList = (url) => {
  const [items, setItems] = useState(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    if (!url) return;
    setError('');
    try {
      const { data } = await api.get(url);
      setItems(Array.isArray(data) ? data : (data?.items || []));
      setMissing(false);
    } catch (e) {
      const code = e?.response?.status;
      if (code === 404 || code === 405) { setMissing(true); setItems([]); } else { setError(errText(e, 'Could not load. Check the server and try again.')); setItems([]); }
    }
  }, [url]);
  useEffect(() => { load(); }, [load]);
  return { items, setItems, missing, error, reload: load };
};

const Waiting = ({ endpoint }) => (
  <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13.5px] text-amber-900">
    <ServerCrash className="mt-0.5 h-4 w-4 shrink-0" />
    <p>This screen is ready, but the server doesn't have <code className="rounded bg-white/70 px-1">{endpoint}</code> yet. Your backend team can find it in <b>docs/API_SPEC_connected_flows.md</b>.</p>
  </div>
);
const Problem = ({ text }) => text ? <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[13.5px] text-red-800">{text}</div> : null;
const Empty = ({ icon: Icon = Inbox, title, text }) => (
  <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-200 px-6 py-10 text-center">
    <Icon className="h-8 w-8 text-slate-300" /><p className="mt-3 font-semibold text-slate-700">{title}</p>{text && <p className="mt-1 max-w-md text-[13px] text-slate-500">{text}</p>}
  </div>
);
const Loading = () => <div className="flex items-center gap-2 px-2 py-6 text-[13px] text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />Loading…</div>;

const useStructure = () => {
  const [classes, setClasses] = useState([]);
  useEffect(() => {
    let alive = true;
    api.get('/academic-structure').then(({ data }) => alive && setClasses(data?.classes || [])).catch(() => alive && setClasses([]));
    return () => { alive = false; };
  }, []);
  return classes;
};
const ClassSectionPicker = ({ classes, value, onChange, allowAll }) => {
  const sections = (classes.find((c) => c.name === value.class_name)?.sections || []).map((s) => s.name);
  return (
    <div className="grid grid-cols-2 gap-3">
      <Label text="Class"><Select value={value.class_name} onChange={(e) => onChange({ ...value, class_name: e.target.value, section: '' })} options={[{ value: '', label: allowAll ? 'All classes' : 'Choose class' }, ...classes.map((c) => c.name)]} /></Label>
      <Label text="Section"><Select value={value.section} onChange={(e) => onChange({ ...value, section: e.target.value })} options={[{ value: '', label: allowAll ? 'All sections' : 'Choose section' }, ...sections]} /></Label>
    </div>
  );
};

const Row = ({ children, onClick }) => (
  <div role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined} onClick={onClick} onKeyDown={(e) => onClick && e.key === 'Enter' && onClick()}
    className={cx('flex flex-col gap-3 rounded-2xl border border-slate-100 bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between', onClick && 'cursor-pointer transition hover:border-indigo-200 hover:bg-indigo-50/30')}>
    {children}
  </div>
);

/* ============================================================ PARENT MESSAGES */
// Parents write from "Contact school"; teachers / office reply here. Teachers can also start a thread.
export const ParentMessages = () => {
  const { auth } = useAuth();
  const [view, setView] = useState('Open');
  const { items, setItems, missing, error, reload } = useList('/parent-center/messages');
  const [open, setOpen] = useState(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [composer, setComposer] = useState(false);
  const [draft, setDraft] = useState({ student_query: '', student_id: '', subject: '', message: '' });
  const [students, setStudents] = useState([]);

  useEffect(() => { if (composer && !students.length) api.get('/students').then(({ data }) => setStudents(Array.isArray(data) ? data : [])).catch(() => setStudents([])); }, [composer, students.length]);

  const list = items || [];
  const counts = { Open: list.filter((m) => m.status !== 'Resolved').length, Resolved: list.filter((m) => m.status === 'Resolved').length };
  const shown = list.filter((m) => (view === 'Open' ? m.status !== 'Resolved' : m.status === 'Resolved'));

  const sendReply = async () => {
    if (!reply.trim()) return notify('Write a reply first.', 'error');
    setBusy(true);
    try {
      const { data } = await api.post(`/parent-center/messages/${open.id}/reply`, { text: reply.trim() });
      const next = data?.id ? data : { ...open, status: 'Replied', replies: [...(open.replies || []), { by: auth?.name || 'School', role: auth?.role, text: reply.trim(), at: new Date().toISOString() }] };
      setItems((l) => l.map((m) => (m.id === open.id ? next : m))); setOpen(next); setReply('');
      notify('Reply sent. The parent sees it in Contact school.', 'success');
    } catch (e) { notify(errText(e, 'Reply could not be sent.'), 'error'); } finally { setBusy(false); }
  };
  const setStatus = async (status) => {
    setBusy(true);
    try {
      await api.put(`/parent-center/messages/${open.id}/status`, { status });
      const next = { ...open, status };
      setItems((l) => l.map((m) => (m.id === open.id ? next : m))); setOpen(status === 'Resolved' ? null : next);
      notify(status === 'Resolved' ? 'Conversation closed.' : 'Conversation reopened.', 'success');
    } catch (e) { notify(errText(e, 'Could not update the conversation.'), 'error'); } finally { setBusy(false); }
  };
  const startThread = async () => {
    if (!draft.student_id || !draft.subject.trim() || !draft.message.trim()) return notify('Choose a student and write a subject and message.', 'error');
    setBusy(true);
    try {
      const { data } = await api.post('/parent-center/messages', { student_id: draft.student_id, subject: draft.subject.trim(), message: draft.message.trim() });
      if (data?.id) setItems((l) => [data, ...(l || [])]);
      setComposer(false); setDraft({ student_query: '', student_id: '', subject: '', message: '' });
      notify('Message sent to the parent app.', 'success');
    } catch (e) { notify(errText(e, 'Message could not be sent.'), 'error'); } finally { setBusy(false); }
  };
  const matches = students.filter((s) => !draft.student_query || `${s.name} ${s.admission_no || ''} ${classLabel(s)}`.toLowerCase().includes(draft.student_query.toLowerCase())).slice(0, 8);

  return (
    <Layout>
      <PageTitle eyebrow="Parent communication" title="Parent messages" subtitle="Messages parents send from Contact school in the app, and messages you send to a parent. Replies show up in the parent app."
        actions={<><Btn variant="outline" icon={RefreshCw} onClick={reload}>Refresh</Btn><Btn icon={Plus} onClick={() => setComposer(true)}>Message a parent</Btn></>} />
      <div className="space-y-4">
        {missing && <Waiting endpoint="GET /api/parent-center/messages" />}
        <Problem text={error} />
        <Tabs value={view} onChange={setView} items={[['Open', 'Open', counts.Open], ['Resolved', 'Closed', counts.Resolved]]} />
        <Card pad="p-4">
          {items === null ? <Loading /> : shown.length === 0 ? <Empty icon={MessageCircle} title={view === 'Open' ? 'No open messages' : 'No closed conversations'} text="When a parent writes from the app, it lands here." /> : (
            <div className="space-y-2.5">
              {shown.map((m) => (
                <Row key={m.id} onClick={() => setOpen(m)}>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{m.subject || 'Message'}</p>
                    <p className="mt-0.5 truncate text-[13px] text-slate-500">{m.parent_name || 'Parent'} · {m.student_name}{classLabel(m) && ` · ${classLabel(m)}`} · {m.department || 'Class teacher'}</p>
                    <p className="mt-1 line-clamp-1 text-[13px] text-slate-600">{m.message}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2"><span className="text-[12px] text-slate-400">{when(m.updated || m.created)}</span><Badge color={tone(m.status)}>{m.status || 'Open'}</Badge></div>
                </Row>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.subject || 'Conversation'} subtitle={open && `${open.parent_name || 'Parent'} · ${open.student_name}${classLabel(open) ? ` · ${classLabel(open)}` : ''}`}
        footer={open && <>
          <Btn icon={Send} onClick={sendReply} disabled={busy}>Send reply</Btn>
          {open.status === 'Resolved' ? <Btn variant="outline" onClick={() => setStatus('Open')} disabled={busy}>Reopen</Btn> : <Btn variant="outline" icon={CheckCircle2} onClick={() => setStatus('Resolved')} disabled={busy}>Close conversation</Btn>}
        </>}>
        {open && <>
          <div className="space-y-3">
            <Bubble who={open.from === 'school' ? (open.sent_by || 'School') : (open.parent_name || 'Parent')} at={open.created} text={open.message} mine={open.from === 'school'} />
            {(open.replies || []).map((r, i) => <Bubble key={i} who={r.by || (r.role === 'parent' ? 'Parent' : 'School')} at={r.at} text={r.text} mine={r.role !== 'parent'} />)}
          </div>
          <Label text="Your reply"><TextArea value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a reply the parent will see in the app" /></Label>
        </>}
      </Drawer>

      <Drawer open={composer} onClose={() => setComposer(false)} title="Message a parent" subtitle="It appears in the parent app under Contact school."
        footer={<Btn icon={Send} onClick={startThread} disabled={busy}>Send message</Btn>}>
        <Label text="Student"><Input value={draft.student_query} onChange={(e) => setDraft({ ...draft, student_query: e.target.value, student_id: '' })} placeholder="Search by name, admission no or class" /></Label>
        {!draft.student_id && draft.student_query && (
          <div className="space-y-1.5">{matches.map((s) => (
            <button key={s.id} type="button" onClick={() => setDraft({ ...draft, student_id: s.id, student_query: `${s.name} · ${classLabel(s)}` })} className="flex w-full items-center gap-2 rounded-xl border border-slate-100 px-3 py-2 text-left text-[13.5px] hover:border-indigo-200 hover:bg-indigo-50/40"><UserRound className="h-4 w-4 text-slate-400" />{s.name}<span className="text-slate-400">{classLabel(s)}</span></button>
          ))}{matches.length === 0 && <p className="text-[13px] text-slate-500">No student found.</p>}</div>
        )}
        <Label text="Subject"><Input value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} placeholder="e.g. Science project reminder" /></Label>
        <Label text="Message"><TextArea value={draft.message} onChange={(e) => setDraft({ ...draft, message: e.target.value })} /></Label>
      </Drawer>
    </Layout>
  );
};

const Bubble = ({ who, at, text, mine }) => (
  <div className={cx('max-w-[88%] rounded-2xl px-4 py-3 text-[14px]', mine ? 'ml-auto bg-indigo-50 text-slate-800' : 'bg-slate-100 text-slate-800')}>
    <p className="whitespace-pre-wrap">{text}</p>
    <p className="mt-1.5 text-[11.5px] text-slate-500">{who} · {when(at)}</p>
  </div>
);

/* ================================================================== PTM */
export const PtmPlanner = () => {
  const { auth } = useAuth();
  const canCreate = ['admin', 'academic_coordinator', 'teacher'].includes(auth?.role);
  const classes = useStructure();
  const [date, setDate] = useState(today());
  const { items, setItems, missing, error, reload } = useList(`/ptm-slots?date=${date}`);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  const list = items || [];
  const booked = list.filter((s) => s.booked_by || s.status === 'Booked');
  const create = async () => {
    const f = form;
    if (!f.class_name || !f.section || !f.date || !f.start_time || !f.end_time) return notify('Choose class, section, date and the time window.', 'error');
    if (f.end_time <= f.start_time) return notify('End time must be after start time.', 'error');
    setBusy(true);
    try {
      const { data } = await api.post('/ptm-slots', { ...f, slot_minutes: Number(f.slot_minutes) || 10 });
      const added = Array.isArray(data) ? data : data?.slots || [];
      if (f.date === date) setItems((l) => [...(l || []), ...added]);
      setForm(null); notify(`${added.length || 'PTM'} slots opened. Parents can book them in the app.`, 'success');
    } catch (e) { notify(errText(e, 'Slots could not be created.'), 'error'); } finally { setBusy(false); }
  };
  const remove = async (slot) => {
    if (slot.booked_by && !(await askConfirm(`${slot.booked_by} has booked this slot. Cancel it and tell the parent?`, { confirmLabel: 'Cancel slot', danger: true }))) return;
    try { await api.delete(`/ptm-slots/${slot.id}`); setItems((l) => l.filter((s) => s.id !== slot.id)); notify('Slot removed.', 'success'); } catch (e) { notify(errText(e, 'Could not remove the slot.'), 'error'); }
  };

  return (
    <Layout>
      <PageTitle eyebrow="Parent–teacher meetings" title="PTM slots" subtitle="Open meeting slots for a class. Parents book them in the app, and you see who's coming."
        actions={<><Btn variant="outline" icon={RefreshCw} onClick={reload}>Refresh</Btn>{canCreate && <Btn icon={Plus} onClick={() => setForm({ class_name: '', section: '', date, start_time: '15:30', end_time: '17:00', slot_minutes: 10, mode: 'In person' })}>Open slots</Btn>}</>} />
      <div className="space-y-4">
        {missing && <Waiting endpoint="GET /api/ptm-slots" />}
        <Problem text={error} />
        <div className="flex flex-wrap items-end gap-3">
          <Label text="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-48" /></Label>
          <div className="flex gap-2 pb-1"><Badge color="blue">{list.length} slots</Badge><Badge color="green">{booked.length} booked</Badge><Badge color="gray">{list.length - booked.length} free</Badge></div>
        </div>
        <Card pad="p-4">
          {items === null ? <Loading /> : list.length === 0 ? <Empty icon={CalendarClock} title="No PTM slots on this day" text={canCreate ? 'Use Open slots to create them.' : 'Teachers and the academic coordinator open slots here.'} /> : (
            <div className="space-y-2.5">
              {[...list].sort((a, b) => String(a.start_time).localeCompare(String(b.start_time))).map((s) => (
                <Row key={s.id}>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{s.start_time}–{s.end_time} · {classLabel(s)} <span className="font-normal text-slate-500">· {s.teacher_name || 'Teacher'} · {s.mode || 'In person'}</span></p>
                    <p className="mt-0.5 text-[13px] text-slate-500">{s.booked_by ? `${s.booked_by} · parent of ${s.student_name || '—'}` : 'Not booked yet'}</p>
                  </div>
                  <div className="flex items-center gap-2"><Badge color={s.booked_by ? 'green' : 'gray'}>{s.booked_by ? 'Booked' : 'Open'}</Badge>{canCreate && <button type="button" onClick={() => remove(s)} aria-label="Remove slot" className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>}</div>
                </Row>
              ))}
            </div>
          )}
        </Card>
      </div>
      <Drawer open={!!form} onClose={() => setForm(null)} title="Open PTM slots" subtitle="Slots are split by the meeting length you choose." footer={<Btn icon={CheckCircle2} onClick={create} disabled={busy}>Create slots</Btn>}>
        {form && <>
          <ClassSectionPicker classes={classes} value={form} onChange={setForm} />
          <Label text="Date"><Input type="date" min={today()} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Label>
          <div className="grid grid-cols-2 gap-3">
            <Label text="From"><Input type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} /></Label>
            <Label text="To"><Input type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} /></Label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Label text="Minutes per parent"><Select value={String(form.slot_minutes)} onChange={(e) => setForm({ ...form, slot_minutes: e.target.value })} options={['5', '10', '15', '20', '30']} /></Label>
            <Label text="Mode"><Select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} options={['In person', 'Video call', 'Phone call']} /></Label>
          </div>
        </>}
      </Drawer>
    </Layout>
  );
};

/* ============================================================ CLASS DIARY */
export const ClassDiary = () => {
  const { auth } = useAuth();
  const canPost = ['admin', 'teacher', 'academic_coordinator'].includes(auth?.role);
  const classes = useStructure();
  const [filter, setFilter] = useState({ class_name: '', section: '', date: today() });
  const query = useMemo(() => {
    const p = new URLSearchParams();
    if (filter.class_name) p.set('class_name', filter.class_name);
    if (filter.section) p.set('section', filter.section);
    if (filter.date) p.set('date', filter.date);
    return `/class-diary?${p.toString()}`;
  }, [filter]);
  const { items, setItems, missing, error, reload } = useList(query);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  const post = async () => {
    const f = form;
    if (!f.class_name || !f.section || !f.subject.trim() || !f.taught.trim()) return notify('Choose class and section, and fill in subject and what was taught.', 'error');
    setBusy(true);
    try {
      const { data } = await api.post('/class-diary', { ...f, subject: f.subject.trim(), taught: f.taught.trim(), note: f.note.trim() });
      if (data?.id) setItems((l) => [data, ...(l || [])]);
      setForm(null); notify('Posted. Parents of this class see it in Class diary.', 'success');
    } catch (e) { notify(errText(e, 'Diary entry could not be posted.'), 'error'); } finally { setBusy(false); }
  };

  return (
    <Layout>
      <PageTitle eyebrow="Classroom" title="Class diary" subtitle="What was taught today. Entries posted here or from the teacher app show in the parent app."
        actions={<><Btn variant="outline" icon={RefreshCw} onClick={reload}>Refresh</Btn>{canPost && <Btn icon={NotebookPen} onClick={() => setForm({ class_name: filter.class_name, section: filter.section, date: today(), subject: '', taught: '', note: '' })}>Post today's entry</Btn>}</>} />
      <div className="space-y-4">
        {missing && <Waiting endpoint="GET /api/class-diary" />}
        <Problem text={error} />
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2"><ClassSectionPicker classes={classes} value={filter} onChange={setFilter} allowAll /></div>
          <Label text="Date"><Input type="date" value={filter.date} onChange={(e) => setFilter({ ...filter, date: e.target.value })} /></Label>
        </div>
        <Card pad="p-4">
          {items === null ? <Loading /> : (items || []).length === 0 ? <Empty icon={NotebookPen} title="No diary entries" text="Nothing posted for this class and day yet." /> : (
            <div className="space-y-2.5">
              {items.map((d) => (
                <div key={d.id} className="rounded-2xl border border-slate-100 px-4 py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold text-slate-900">{d.subject} · {classLabel(d)}</p><span className="text-[12px] text-slate-400">{day(d.date)} · {d.teacher_name || d.posted_by || 'Teacher'}</span></div>
                  <p className="mt-1.5 whitespace-pre-wrap text-[14px] text-slate-700">{d.taught}</p>
                  {d.note && <p className="mt-1.5 text-[13px] text-slate-500">Note for parents: {d.note}</p>}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
      <Drawer open={!!form} onClose={() => setForm(null)} title="Post to class diary" footer={<Btn icon={Send} onClick={post} disabled={busy}>Post</Btn>}>
        {form && <>
          <ClassSectionPicker classes={classes} value={form} onChange={setForm} />
          <div className="grid grid-cols-2 gap-3">
            <Label text="Date"><Input type="date" max={today()} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Label>
            <Label text="Subject"><Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Mathematics" /></Label>
          </div>
          <Label text="What was taught"><TextArea value={form.taught} onChange={(e) => setForm({ ...form, taught: e.target.value })} placeholder="e.g. Chapter 7 – Fractions, examples 1–4" /></Label>
          <Label text="Note for parents (optional)"><TextArea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. Please revise tables 6 to 9" /></Label>
        </>}
      </Drawer>
    </Layout>
  );
};

/* ======================================================== DIRECTOR APPROVALS */
const APPROVAL_TYPES = ['All', 'Fee change', 'Fee concession', 'Academic year change', 'Student promotion', 'Student deletion', 'Purchase', 'Staff leave', 'Transport safety', 'Other'];
export const DirectorApprovals = () => {
  const { auth } = useAuth();
  const canDecide = ['director', 'admin'].includes(auth?.role);
  const [view, setView] = useState('Pending');
  const [type, setType] = useState('All');
  const { items, setItems, missing, error, reload } = useList('/director-approvals');
  const [open, setOpen] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const list = items || [];
  const byType = list.filter((a) => type === 'All' || a.type === type);
  const shown = byType.filter((a) => (view === 'Pending' ? (a.status || 'Pending') === 'Pending' : (a.status || 'Pending') !== 'Pending'));

  const decide = async (decision) => {
    if (decision === 'Rejected' && !note.trim()) return notify('Add a reason so the requester knows why.', 'error');
    setBusy(true);
    try {
      const { data } = await api.put(`/director-approvals/${open.id}/decision`, { decision, note: note.trim() });
      const next = data?.id ? data : { ...open, status: decision, decision_note: note.trim(), decided_by: auth?.name, decided_at: new Date().toISOString() };
      setItems((l) => l.map((a) => (a.id === open.id ? next : a))); setOpen(null); setNote('');
      notify(decision === 'Approved' ? 'Approved. The requester has been told.' : 'Rejected. The requester has been told.', 'success');
    } catch (e) { notify(errText(e, 'Decision could not be saved.'), 'error'); } finally { setBusy(false); }
  };

  return (
    <Layout>
      <PageTitle eyebrow="Leadership" title="Approvals" subtitle="Every request that needs the director's decision: fee changes, academic year change, promotions, student deletion, purchases and more. Same list as the director app."
        actions={<Btn variant="outline" icon={RefreshCw} onClick={reload}>Refresh</Btn>} />
      <div className="space-y-4">
        {missing && <Waiting endpoint="GET /api/director-approvals" />}
        <Problem text={error} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs value={view} onChange={setView} items={[['Pending', 'Waiting', byType.filter((a) => (a.status || 'Pending') === 'Pending').length], ['Decided', 'Decided']]} />
          <div className="w-56"><Select value={type} onChange={(e) => setType(e.target.value)} options={APPROVAL_TYPES} /></div>
        </div>
        <Card pad="p-4">
          {items === null ? <Loading /> : shown.length === 0 ? <Empty icon={ClipboardCheck} title={view === 'Pending' ? 'All caught up' : 'Nothing decided yet'} /> : (
            <div className="space-y-2.5">
              {shown.map((a) => (
                <Row key={a.id} onClick={() => { setOpen(a); setNote(''); }}>
                  <div className="min-w-0"><p className="font-semibold text-slate-900">{a.title || a.type}</p><p className="mt-0.5 text-[13px] text-slate-500">{a.type} · requested by {a.requested_by || '—'} · {when(a.requested_at || a.created)}</p></div>
                  <Badge color={tone(a.status || 'Pending')}>{a.status || 'Pending'}</Badge>
                </Row>
              ))}
            </div>
          )}
        </Card>
      </div>
      <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.title || open?.type} subtitle={open && `${open.type} · ${open.requested_by || ''}`}
        footer={open && canDecide && (open.status || 'Pending') === 'Pending' && <><Btn icon={CheckCircle2} onClick={() => decide('Approved')} disabled={busy}>Approve</Btn><Btn variant="outline" icon={XCircle} onClick={() => decide('Rejected')} disabled={busy}>Reject</Btn></>}>
        {open && <>
          {(open.current !== undefined || open.proposed !== undefined) && (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-slate-50 p-3"><p className="text-[12px] font-semibold uppercase text-slate-400">Current</p><p className="mt-1 whitespace-pre-wrap text-[14px] text-slate-800">{String(open.current ?? '—')}</p></div>
              <div className="rounded-2xl bg-indigo-50 p-3"><p className="text-[12px] font-semibold uppercase text-indigo-400">Proposed</p><p className="mt-1 whitespace-pre-wrap text-[14px] text-slate-800">{String(open.proposed ?? '—')}</p></div>
            </div>
          )}
          {open.reason && <div><p className="text-[12px] font-semibold uppercase text-slate-400">Reason</p><p className="mt-1 text-[14px] text-slate-700">{open.reason}</p></div>}
          {open.impact && <div><p className="text-[12px] font-semibold uppercase text-slate-400">Impact</p><p className="mt-1 text-[14px] text-slate-700">{open.impact}</p></div>}
          {(open.status || 'Pending') !== 'Pending' ? (
            <div className="rounded-2xl border border-slate-100 p-3 text-[13.5px] text-slate-600">{open.status} by {open.decided_by || '—'} on {when(open.decided_at)}{open.decision_note && ` — ${open.decision_note}`}</div>
          ) : canDecide ? <Label text="Note (needed if you reject)"><TextArea value={note} onChange={(e) => setNote(e.target.value)} /></Label> : <p className="text-[13px] text-slate-500">Waiting for the director's decision.</p>}
        </>}
      </Drawer>
    </Layout>
  );
};

/* ======================================== REQUEST PANELS used inside existing pages */
const RequestPanel = ({ title, subtitle, endpoint, statusFlow, describe, emptyText }) => {
  const { items, setItems, missing, error, reload } = useList(endpoint);
  const [view, setView] = useState('open');
  const list = items || [];
  const isOpen = (r) => !['Rejected', 'Collected', 'Closed', 'Returned'].includes(r.status) && !(statusFlow.final || []).includes(r.status);
  const shown = list.filter((r) => (view === 'open' ? isOpen(r) : !isOpen(r)));
  const act = async (r, status) => {
    let note = '';
    if (status === 'Rejected') {
      note = (await askText('Reason for rejecting (the parent will see this):', '', { confirmLabel: 'Reject' })) || '';
      if (!String(note).trim()) return;
    }
    try {
      const { data } = await api.put(`${endpoint.split('?')[0]}/${r.id}`, { status, note: note.trim() });
      setItems((l) => l.map((x) => (x.id === r.id ? (data?.id ? data : { ...x, status, note: note.trim() }) : x)));
      notify(`Marked ${status}. The parent sees it in the app.`, 'success');
    } catch (e) { notify(errText(e, 'Could not update the request.'), 'error'); }
  };
  return (
    <Card className="mb-6" pad="p-5" title={title} subtitle={subtitle} action={<div className="flex items-center gap-2"><Tabs value={view} onChange={setView} items={[['open', 'Waiting', list.filter(isOpen).length], ['done', 'Done']]} /><button type="button" onClick={reload} aria-label="Refresh" className="rounded-xl p-2 text-slate-400 hover:bg-slate-100"><RefreshCw className="h-4 w-4" /></button></div>}>
      {missing && <Waiting endpoint={`GET /api${endpoint.split('?')[0]}`} />}
      <Problem text={error} />
      {items === null ? <Loading /> : shown.length === 0 ? (!missing && <Empty title={view === 'open' ? 'Nothing waiting' : 'Nothing here yet'} text={emptyText} />) : (
        <div className="space-y-2.5">
          {shown.map((r) => (
            <Row key={r.id}>
              <div className="min-w-0">{describe(r)}</div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Badge color={tone(r.status)}>{r.status}</Badge>
                {(statusFlow[r.status] || []).map((next) => <Btn key={next} variant={next === 'Rejected' ? 'outline' : 'primary'} className="h-9" onClick={() => act(r, next)}>{next === 'Rejected' ? 'Reject' : next}</Btn>)}
              </div>
            </Row>
          ))}
        </div>
      )}
    </Card>
  );
};

export const CertificateRequestsPanel = () => (
  <RequestPanel
    title="Requests from parents"
    subtitle="Certificates parents asked for in the app. Approve, then mark ready when it's printed."
    endpoint="/parent-center/certificate-requests"
    statusFlow={{ Requested: ['Approved', 'Rejected'], Approved: ['Ready to collect'], 'Ready to collect': ['Collected'], final: ['Collected'] }}
    emptyText="When a parent requests a bonafide, TC or study certificate, it appears here."
    describe={(r) => <><p className="font-semibold text-slate-900">{r.type} · {r.student_name} <span className="font-normal text-slate-500">{classLabel(r)}</span></p><p className="mt-0.5 text-[13px] text-slate-500">Purpose: {r.purpose || '—'} · requested {when(r.requested_on || r.created)} by {r.parent_name || 'parent'}{r.note ? ` · ${r.note}` : ''}</p></>}
  />
);

export const OutpassRequestsPanel = () => (
  <RequestPanel
    title="Outpass requests"
    subtitle="Requests parents send from the app's Hostel screen. The warden approves or rejects here."
    endpoint="/parent-center/outpasses"
    statusFlow={{ Pending: ['Approved', 'Rejected'], 'Pending warden approval': ['Approved', 'Rejected'], Approved: ['Returned'], final: ['Returned'] }}
    emptyText="When a parent asks to take a hostel student out, it appears here."
    describe={(r) => <><p className="font-semibold text-slate-900">{r.student_name} <span className="font-normal text-slate-500">{[r.room, classLabel(r)].filter(Boolean).join(' · ')}</span></p><p className="mt-0.5 text-[13px] text-slate-500">{when(r.from)} → {when(r.to)} · {r.reason || 'No reason given'}{r.note ? ` · ${r.note}` : ''}</p></>}
  />
);

/** Shows what parents answered for one survey. `survey` is the survey record from the Surveys page. */
export const SurveyResponsesDrawer = ({ survey, onClose }) => {
  const { items, missing, error } = useList(survey ? `/parent-center/survey-responses?survey_id=${encodeURIComponent(survey.id)}` : '');
  const list = items || [];
  const questions = survey?.questions || [];
  const summary = questions.map((q) => {
    const answers = list.map((r) => (r.answers || []).find((a) => a.question === q.text)?.answer).filter((a) => a !== undefined && a !== null && a !== '');
    const numeric = answers.map(Number).filter((n) => !Number.isNaN(n));
    const counts = answers.reduce((m, a) => ({ ...m, [a]: (m[a] || 0) + 1 }), {});
    return { q, answers, avg: numeric.length && numeric.length === answers.length ? (numeric.reduce((s, n) => s + n, 0) / numeric.length).toFixed(1) : null, counts };
  });
  return (
    <Drawer open={!!survey} onClose={onClose} wide title={survey ? `Answers · ${survey.title}` : ''} subtitle={`${list.length} parent${list.length === 1 ? '' : 's'} answered`}>
      {missing && <Waiting endpoint="GET /api/parent-center/survey-responses" />}
      <Problem text={error} />
      {items === null ? <Loading /> : list.length === 0 ? (!missing && <Empty title="No answers yet" text="Answers from the parent app appear here." />) : <>
        <div className="space-y-3">
          {summary.map(({ q, answers, avg, counts }) => (
            <div key={q.text} className="rounded-2xl border border-slate-100 p-4">
              <p className="font-semibold text-slate-900">{q.text}</p>
              {avg ? <p className="mt-1 text-[14px] text-slate-700">Average rating <b>{avg}</b> from {answers.length} answers</p>
                : q.type === 'Open text' || Object.keys(counts).length > 6 ? <ul className="mt-2 space-y-1.5 text-[13.5px] text-slate-700">{answers.slice(0, 20).map((a, i) => <li key={i} className="rounded-xl bg-slate-50 px-3 py-2">“{a}”</li>)}</ul>
                : <div className="mt-2 flex flex-wrap gap-2">{Object.entries(counts).map(([a, n]) => <Badge key={a} color="blue">{a}: {n}</Badge>)}</div>}
            </div>
          ))}
        </div>
        <div>
          <p className="mb-2 text-[12px] font-semibold uppercase text-slate-400">Each parent</p>
          <div className="space-y-2">{list.map((r, i) => (
            <details key={r.id || i} className="rounded-2xl border border-slate-100 px-4 py-3">
              <summary className="cursor-pointer text-[14px] font-semibold text-slate-800">{r.parent_name || 'Parent'} · {r.student_name} <span className="font-normal text-slate-400">{when(r.submitted)}</span></summary>
              <ul className="mt-2 space-y-1 text-[13.5px] text-slate-600">{(r.answers || []).map((a, j) => <li key={j}><span className="text-slate-400">{a.question}:</span> {String(a.answer)}</li>)}</ul>
            </details>
          ))}</div>
        </div>
      </>}
    </Drawer>
  );
};

export const SurveyAnswersButton = ({ survey }) => {
  const [open, setOpen] = useState(false);
  return <><Btn variant="outline" icon={Reply} onClick={() => setOpen(true)}>See answers</Btn>{open && <SurveyResponsesDrawer survey={survey} onClose={() => setOpen(false)} />}</>;
};
