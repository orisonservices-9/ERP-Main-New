import React, { useMemo, useState } from 'react';
import Layout from '../../components/Layout';
import { Badge, Btn, Card, PageTitle, SearchBar, StatCards, Table } from '../../components/Shared';
import { notify, askConfirm } from '../../components/AppFeedback';
import { useAuth } from '../../context/AuthContext';
import { downloadCSV } from '../../utils';
import {
  AlertTriangle, CheckCircle2, Clock, Copy, Cpu, Download, Edit3, Fingerprint, Info, Link2, Plus,
  Power, Save, Settings2, ShieldCheck, UserX, Users, Wifi, WifiOff, X,
} from 'lucide-react';
import {
  SAMPLE_DEVICES, SAMPLE_UNKNOWN, SAMPLE_UNMAPPED, SAMPLE_LINKABLE_PEOPLE, SAMPLE_PUNCHES,
  SAMPLE_TODAY, SAMPLE_SHIFTS, SAMPLE_ALERT_SETTINGS, DEVICE_SETUP,
} from '../../biometricSample';

// Biometric attendance for teachers and staff (not students).
// Screens run on sample data until the device server described in
// docs/biometric-attendance-report.md is built by the developer.

const ONLINE_MINUTES = 5;
const input = 'mt-1 h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-[14px] focus:outline-none focus:ring-2 focus:ring-indigo-100';
const tabs = [
  { key: 'today', label: 'Today' },
  { key: 'devices', label: 'Devices' },
  { key: 'unmapped', label: 'Unmapped punches' },
  { key: 'punches', label: 'Punch log' },
  { key: 'rules', label: 'Rules & alerts' },
];

const ago = (minutes) => {
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)} h ago`;
  return `${Math.round(minutes / 1440)} days ago`;
};
const deviceHealth = (device) => {
  if (device.status === 'Disabled') return { label: 'Disabled', color: 'gray', online: false };
  if (device.last_seen_minutes <= ONLINE_MINUTES) return { label: 'Online', color: 'green', online: true };
  return { label: 'Offline', color: 'red', online: false };
};
const statusColor = { Present: 'green', Late: 'amber', Leave: 'blue', 'Half Day': 'purple', Absent: 'red', 'Not punched': 'red', Holiday: 'gray' };
const personTypeLabel = (type) => (type === 'teacher' ? 'Teacher' : type === 'staff' ? 'Staff' : '—');

const Modal = ({ title, onClose, children, footer }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label={title}>
    <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="font-poppins text-[19px] font-bold text-slate-900">{title}</h2>
        <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
      </div>
      {children}
      {footer && <div className="mt-6 flex justify-end gap-3">{footer}</div>}
    </div>
  </div>
);

const Empty = ({ icon: Icon, title, text }) => (
  <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
    <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-slate-400"><Icon size={22} /></span>
    <p className="text-[14px] font-bold text-slate-700">{title}</p>
    <p className="mt-1 max-w-sm text-[13px] text-slate-500">{text}</p>
  </div>
);

export const BiometricAttendance = () => {
  const { auth } = useAuth();
  const isAdmin = auth?.role === 'admin';
  const [tab, setTab] = useState('today');
  const [devices, setDevices] = useState(SAMPLE_DEVICES);
  const [unknown, setUnknown] = useState(SAMPLE_UNKNOWN);
  const [unmapped, setUnmapped] = useState(SAMPLE_UNMAPPED);
  const [linkable, setLinkable] = useState(SAMPLE_LINKABLE_PEOPLE);
  const [shifts, setShifts] = useState(SAMPLE_SHIFTS);
  const [alerts, setAlerts] = useState(SAMPLE_ALERT_SETTINGS);
  const [deviceForm, setDeviceForm] = useState(null);
  const [linking, setLinking] = useState(null);
  const [linkTarget, setLinkTarget] = useState('');
  const [showSetup, setShowSetup] = useState(false);
  const [editingShift, setEditingShift] = useState(null);
  const [q, setQ] = useState('');
  const [personFilter, setPersonFilter] = useState('all');

  const online = devices.filter((d) => deviceHealth(d).online).length;
  const activeDevices = devices.filter((d) => d.status !== 'Disabled').length;
  const offline = devices.filter((d) => d.status !== 'Disabled' && !deviceHealth(d).online);
  const count = (status) => SAMPLE_TODAY.filter((r) => r.status === status).length;

  const todayRows = useMemo(() => SAMPLE_TODAY.filter((r) => (personFilter === 'all' || r.person_type === personFilter)
    && [r.name, r.person_id, r.designation, r.pin, r.status].join(' ').toLowerCase().includes(q.toLowerCase())), [q, personFilter]);
  const punchRows = useMemo(() => SAMPLE_PUNCHES.filter((p) => [p.person_name, p.pin, p.device_name, p.punch_time].join(' ').toLowerCase().includes(q.toLowerCase())), [q]);

  const switchTab = (key) => { setTab(key); setQ(''); };

  // --- Devices ---
  const openNewDevice = (prefill = {}) => setDeviceForm({ id: '', serial_no: '', name: '', location: '', status: 'Active', ...prefill });
  const saveDevice = () => {
    const serial = deviceForm.serial_no.trim().toUpperCase();
    if (!serial || !deviceForm.name.trim()) { notify('Serial number and device name are required.', 'error'); return; }
    if (devices.some((d) => d.serial_no === serial && d.id !== deviceForm.id)) { notify('This serial number is already registered.', 'error'); return; }
    if (deviceForm.id) {
      setDevices((list) => list.map((d) => (d.id === deviceForm.id ? { ...d, ...deviceForm, serial_no: serial } : d)));
      notify('Device updated.');
    } else {
      const seen = unknown.find((u) => u.serial_no === serial);
      setDevices((list) => [...list, { ...deviceForm, serial_no: serial, id: `BDV-${String(list.length + 1).padStart(4, '0')}`, branch_id: 'BR-MAIN', model: seen?.model || '', firmware: '', last_seen_minutes: seen ? seen.last_seen_minutes : 99999, last_punch_at: '', punches_today: 0, clock_drift_seconds: 0, last_ip: seen?.last_ip || '' }]);
      setUnknown((list) => list.filter((u) => u.serial_no !== serial));
      notify(seen ? 'Device approved. Its punches will now be accepted.' : 'Device registered. It will show Online after it first connects.');
    }
    setDeviceForm(null);
  };
  const toggleDevice = async (device) => {
    const disabling = device.status !== 'Disabled';
    if (disabling && !(await askConfirm(`Disable "${device.name}"? Punches from this device will be ignored until you enable it again.`))) return;
    setDevices((list) => list.map((d) => (d.id === device.id ? { ...d, status: disabling ? 'Disabled' : 'Active' } : d)));
    notify(disabling ? 'Device disabled.' : 'Device enabled.');
  };
  const ignoreUnknown = (serial) => { setUnknown((list) => list.filter((u) => u.serial_no !== serial)); notify('Serial ignored. It will appear again if it keeps calling.'); };

  // --- Unmapped ---
  const linkPin = () => {
    const person = linkable.find((p) => p.person_id === linkTarget);
    if (!person) { notify('Choose a teacher or staff member.', 'error'); return; }
    setUnmapped((list) => list.filter((u) => u.pin !== linking.pin));
    setLinkable((list) => list.filter((p) => p.person_id !== person.person_id));
    notify(`PIN ${linking.pin} linked to ${person.name}. Their ${linking.punches} punch(es) will be counted.`);
    setLinking(null); setLinkTarget('');
  };

  // --- Rules ---
  const saveShift = () => {
    if (!editingShift.name.trim() || !editingShift.start || !editingShift.end) { notify('Name, start and end time are required.', 'error'); return; }
    if (editingShift.end <= editingShift.start) { notify('End time must be after start time.', 'error'); return; }
    setShifts((list) => (editingShift.id ? list.map((s) => (s.id === editingShift.id ? editingShift : s)) : [...list, { ...editingShift, id: `SH-${list.length + 1}` }]));
    setEditingShift(null); notify('Shift rules saved.');
  };
  const copy = (text) => { try { navigator.clipboard?.writeText(text); notify('Copied.'); } catch { notify(text); } };

  const exportToday = () => downloadCSV('biometric-today.csv', ['Name', 'ID', 'Type', 'PIN', 'First in', 'Last out', 'Late (min)', 'Status'], todayRows.map((r) => [r.name, r.person_id, personTypeLabel(r.person_type), r.pin, r.first_in || '-', r.last_out || '-', r.late_minutes, r.status]));
  const exportPunches = () => downloadCSV('biometric-punches.csv', ['Time', 'PIN', 'Person', 'Device', 'Verify', 'Device code', 'Received'], punchRows.map((p) => [p.punch_time, p.pin, p.person_name || 'Unmapped', p.device_name, p.verify, p.status_code, p.received]));

  return (
    <Layout>
      <PageTitle eyebrow="Teachers & staff" title="Biometric Attendance" subtitle="Face and fingerprint punches from eSSL devices, turned into daily attendance for teachers and staff."
        actions={<>
          <Btn variant="outline" icon={Download} onClick={tab === 'punches' ? exportPunches : exportToday}>Export</Btn>
          {isAdmin && <Btn icon={Plus} onClick={() => { setTab('devices'); openNewDevice(); }}>Add device</Btn>}
        </>} />

      <div className="mb-5 flex items-start gap-3 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-[13px] text-amber-800">
        <Info size={17} className="mt-0.5 shrink-0" />
        <span><b>Preview with sample data.</b> No devices are connected yet. Changes on this page are not saved. Live data appears once the device server is set up.</span>
      </div>

      {offline.length > 0 && <div className="mb-5 flex items-start gap-3 rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-[13px] text-indigo-800">
        <WifiOff size={17} className="mt-0.5 shrink-0" />
        <span><b>{offline.length} device{offline.length > 1 ? 's' : ''} offline:</b> {offline.map((d) => `${d.name} (last seen ${ago(d.last_seen_minutes)})`).join(', ')}. Check power and internet at the device.</span>
      </div>}

      <StatCards items={[
        { label: 'Devices online', value: `${online} / ${activeDevices}`, icon: Wifi, tint: online === activeDevices ? 'bg-green-50 text-green-600' : 'bg-amber-50 text-amber-600' },
        { label: 'Present today', value: count('Present') + count('Late'), icon: CheckCircle2, tint: 'bg-blue-50 text-blue-600' },
        { label: 'Late today', value: count('Late'), icon: Clock, tint: 'bg-amber-50 text-amber-600' },
        { label: `Not punched by ${alerts.not_punched_by}`, value: count('Not punched'), icon: UserX },
      ]} />

      <div role="tablist" aria-label="Biometric sections" className="mb-5 flex gap-1 overflow-x-auto rounded-2xl border border-slate-100 bg-white p-1.5 shadow-sm">
        {tabs.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => switchTab(t.key)}
            className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-bold transition ${tab === t.key ? 'bg-indigo-50 text-[#4338CA]' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'}`}>
            {t.label}
            {t.key === 'unmapped' && unmapped.length > 0 && <span className="rounded-full bg-amber-100 px-1.5 text-[11px] text-amber-700">{unmapped.length}</span>}
            {t.key === 'devices' && unknown.length > 0 && <span className="rounded-full bg-amber-100 px-1.5 text-[11px] text-amber-700">{unknown.length} new</span>}
          </button>
        ))}
      </div>

      {tab === 'today' && <Card pad="p-0" title="Today's attendance" subtitle="First punch is IN, last punch is OUT. Approved leave and holidays override absence."
        action={<div className="flex flex-wrap items-center gap-2">
          <select aria-label="Filter by type" value={personFilter} onChange={(e) => setPersonFilter(e.target.value)} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-[13px] text-slate-700">
            <option value="all">Teachers & staff</option><option value="teacher">Teachers</option><option value="staff">Staff</option>
          </select>
          <SearchBar value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, ID or PIN..." className="w-60" />
        </div>}>
        <div className="overflow-x-auto"><Table columns={[{ label: 'Person' }, { label: 'Type' }, { label: 'PIN' }, { label: 'First in' }, { label: 'Last out' }, { label: 'Late' }, { label: 'Status' }]}>
          {todayRows.map((r) => (
            <tr key={r.person_id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60">
              <td className="py-3 pl-6"><p className="text-[14px] font-semibold text-slate-800">{r.name}</p><p className="text-[12px] text-slate-500">{r.person_id} · {r.designation}</p></td>
              <td className="py-3 text-[13px] text-slate-600">{personTypeLabel(r.person_type)}</td>
              <td className="py-3 font-mono text-[13px] text-slate-600">{r.pin}</td>
              <td className="py-3 text-[13px] text-slate-700">{r.first_in || '—'}</td>
              <td className="py-3 text-[13px] text-slate-700">{r.last_out || '—'}</td>
              <td className="py-3 text-[13px] text-slate-700">{r.late_minutes ? `${r.late_minutes} min` : '—'}</td>
              <td className="py-3 pr-6"><Badge color={statusColor[r.status] || 'gray'}>{r.status}</Badge>{r.flags.map((f) => <p key={f} className="mt-1 text-[11px] text-slate-500">{f}</p>)}</td>
            </tr>
          ))}
          {todayRows.length === 0 && <tr><td colSpan={7}><Empty icon={Users} title="No one matches" text="Try a different name, ID or filter." /></td></tr>}
        </Table></div>
      </Card>}

      {tab === 'devices' && <div className="space-y-5">
        {unknown.length > 0 && <Card title="New devices waiting for approval" subtitle="These devices are calling the server but are not registered, so their punches are ignored.">
          <div className="space-y-3">{unknown.map((u) => (
            <div key={u.serial_no} className="flex flex-col gap-3 rounded-xl border border-amber-100 bg-amber-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="font-mono text-[14px] font-bold text-slate-800">{u.serial_no}</p><p className="text-[12px] text-slate-600">{u.model || 'Unknown model'} · first seen {u.first_seen} · last seen {ago(u.last_seen_minutes)} · {u.requests} requests</p></div>
              {isAdmin && <div className="flex gap-2"><Btn variant="outline" onClick={() => ignoreUnknown(u.serial_no)}>Ignore</Btn><Btn icon={ShieldCheck} onClick={() => openNewDevice({ serial_no: u.serial_no })}>Approve</Btn></div>}
            </div>
          ))}</div>
        </Card>}

        <Card pad="p-0" title="Registered devices" subtitle={`Online means the device contacted the server in the last ${ONLINE_MINUTES} minutes.`}
          action={isAdmin && <div className="flex gap-2"><Btn variant="outline" icon={Settings2} onClick={() => setShowSetup(true)}>Device setup values</Btn><Btn icon={Plus} onClick={() => openNewDevice()}>Add device</Btn></div>}>
          <div className="overflow-x-auto"><Table columns={[{ label: 'Device' }, { label: 'Serial number' }, { label: 'Location' }, { label: 'Connection' }, { label: 'Last punch' }, { label: 'Today' }, { label: 'Clock' }, ...(isAdmin ? [{ label: '', align: 'right' }] : [])]}>
            {devices.map((d) => {
              const health = deviceHealth(d);
              const drift = Math.abs(d.clock_drift_seconds) > 60;
              return (
                <tr key={d.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60">
                  <td className="py-3 pl-6"><div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-[#4F46E5]"><Fingerprint size={18} /></span><div><p className="text-[14px] font-semibold text-slate-800">{d.name}</p><p className="text-[12px] text-slate-500">{d.model || 'Model not reported yet'}</p></div></div></td>
                  <td className="py-3 font-mono text-[13px] text-slate-600">{d.serial_no}</td>
                  <td className="py-3 text-[13px] text-slate-600">{d.location || '—'}</td>
                  <td className="py-3"><Badge color={health.color}>{health.online ? <Wifi size={12} /> : <WifiOff size={12} />}{health.label}</Badge><p className="mt-1 text-[11px] text-slate-500">{d.last_seen_minutes >= 99999 ? 'Never connected' : ago(d.last_seen_minutes)}</p></td>
                  <td className="py-3 text-[13px] text-slate-600">{d.last_punch_at ? d.last_punch_at.slice(11, 16) + (d.last_punch_at.slice(0, 10) === '2026-11-25' ? '' : ` · ${d.last_punch_at.slice(5, 10)}`) : '—'}</td>
                  <td className="py-3 text-[13px] font-semibold text-slate-700">{d.punches_today}</td>
                  <td className="py-3 text-[13px]">{drift ? <span className="inline-flex items-center gap-1 font-semibold text-amber-700"><AlertTriangle size={13} />{Math.round(d.clock_drift_seconds / 60)} min off</span> : <span className="text-slate-500">OK</span>}</td>
                  {isAdmin && <td className="py-3 pr-6 text-right"><div className="flex justify-end gap-1">
                    <button onClick={() => setDeviceForm(d)} aria-label={`Edit ${d.name}`} className="rounded-lg p-2 text-slate-500 hover:bg-indigo-50 hover:text-[#4338CA]"><Edit3 size={16} /></button>
                    <button onClick={() => toggleDevice(d)} aria-label={`${d.status === 'Disabled' ? 'Enable' : 'Disable'} ${d.name}`} className="rounded-lg p-2 text-slate-500 hover:bg-indigo-50 hover:text-[#4338CA]"><Power size={16} /></button>
                  </div></td>}
                </tr>
              );
            })}
            {devices.length === 0 && <tr><td colSpan={8}><Empty icon={Cpu} title="No devices yet" text="Add a device with its serial number, then set its Cloud Server address to the values in Device setup." /></td></tr>}
          </Table></div>
        </Card>
      </div>}

      {tab === 'unmapped' && <Card pad="p-0" title="Unmapped punches" subtitle="Someone punched with a PIN that is not linked to any teacher or staff member. Link it and their punches will count. Nothing is lost.">
        <div className="overflow-x-auto"><Table columns={[{ label: 'Device PIN' }, { label: 'Device' }, { label: 'Punches' }, { label: 'First' }, { label: 'Latest' }, ...(isAdmin ? [{ label: '', align: 'right' }] : [])]}>
          {unmapped.map((u) => (
            <tr key={u.pin} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60">
              <td className="py-3 pl-6 font-mono text-[14px] font-bold text-slate-800">{u.pin}</td>
              <td className="py-3 text-[13px] text-slate-600">{u.device_name}<p className="font-mono text-[11px] text-slate-400">{u.device_sn}</p></td>
              <td className="py-3 text-[13px] font-semibold text-slate-700">{u.punches}</td>
              <td className="py-3 text-[13px] text-slate-600">{u.first_punch}</td>
              <td className="py-3 text-[13px] text-slate-600">{u.last_punch}</td>
              {isAdmin && <td className="py-3 pr-6 text-right"><Btn variant="outline" icon={Link2} onClick={() => { setLinking(u); setLinkTarget(''); }}>Link to person</Btn></td>}
            </tr>
          ))}
          {unmapped.length === 0 && <tr><td colSpan={6}><Empty icon={CheckCircle2} title="All punches are linked" text="Every PIN that punched belongs to a teacher or staff member." /></td></tr>}
        </Table></div>
      </Card>}

      {tab === 'punches' && <Card pad="p-0" title="Punch log" subtitle="Every punch exactly as the device sent it. Late uploads from a device that was offline are marked Backlog."
        action={<SearchBar value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, PIN or device..." className="w-64" />}>
        <div className="overflow-x-auto"><Table columns={[{ label: 'Time (IST)' }, { label: 'PIN' }, { label: 'Person' }, { label: 'Device' }, { label: 'Verified by' }, { label: 'Received' }]}>
          {punchRows.map((p) => (
            <tr key={p.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/60">
              <td className="py-3 pl-6 font-mono text-[13px] text-slate-700">{p.punch_time}</td>
              <td className="py-3 font-mono text-[13px] text-slate-600">{p.pin}</td>
              <td className="py-3 text-[13px]">{p.person_name ? <span className="font-semibold text-slate-800">{p.person_name} <span className="font-normal text-slate-500">· {personTypeLabel(p.person_type)}</span></span> : <Badge color="amber">Unmapped</Badge>}</td>
              <td className="py-3 text-[13px] text-slate-600">{p.device_name}</td>
              <td className="py-3 text-[13px] text-slate-600">{p.verify}</td>
              <td className="py-3 pr-6"><Badge color={p.received === 'Backlog' ? 'purple' : 'gray'}>{p.received}</Badge></td>
            </tr>
          ))}
          {punchRows.length === 0 && <tr><td colSpan={6}><Empty icon={Fingerprint} title="No punches found" text="Punches appear here as soon as a device sends them." /></td></tr>}
        </Table></div>
      </Card>}

      {tab === 'rules' && <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Shifts and attendance rules" subtitle="Used to decide Present, Late, Half Day and Absent from the punches."
          action={isAdmin && <Btn variant="outline" icon={Plus} onClick={() => setEditingShift({ id: '', name: '', applies_to: 'Staff', start: '08:30', end: '16:30', grace_minutes: 10, early_leave_minutes: 15, half_day_hours: 4, min_gap_minutes: 2, weekly_off: ['Sunday'], is_default: false })}>Add shift</Btn>}>
          <div className="space-y-3">{shifts.map((s) => (
            <div key={s.id} className="rounded-xl border border-slate-100 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2"><p className="text-[15px] font-bold text-slate-800">{s.name}</p>{s.is_default && <Badge color="blue">Default</Badge>}<span className="text-[12px] text-slate-500">· {s.applies_to}</span></div>
                {isAdmin && <Btn variant="ghost" icon={Edit3} onClick={() => setEditingShift({ ...s })}>Edit</Btn>}
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-3">
                {[['Timing', `${s.start} – ${s.end}`], ['Late after', `${s.grace_minutes} min grace`], ['Early leave', `${s.early_leave_minutes} min before end`], ['Half day', `under ${s.half_day_hours} hours`], ['Repeat punches', `ignored within ${s.min_gap_minutes} min`], ['Weekly off', s.weekly_off.join(', ') || 'None']].map(([k, v]) => (
                  <div key={k}><dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{k}</dt><dd className="mt-0.5 font-medium text-slate-700">{v}</dd></div>
                ))}
              </dl>
            </div>
          ))}</div>
          <p className="mt-4 text-[12px] text-slate-500">Holidays come from School Settings. Approved leave always overrides absence. A day with only one punch is marked "Missed punch" for the office to correct.</p>
        </Card>
        <Card title="Alerts" subtitle="Shown in the director's notifications.">
          <div className="space-y-4">
            <label className="block text-[13px] font-medium text-slate-600">Alert if a teacher or staff member has not punched by
              <input type="time" disabled={!isAdmin} value={alerts.not_punched_by} onChange={(e) => setAlerts({ ...alerts, not_punched_by: e.target.value })} className={`${input} disabled:bg-slate-50`} /></label>
            <label className="block text-[13px] font-medium text-slate-600">Alert if a device is offline for (minutes)
              <input type="number" min="5" max="240" disabled={!isAdmin} value={alerts.offline_after_minutes} onChange={(e) => setAlerts({ ...alerts, offline_after_minutes: Number(e.target.value) })} className={`${input} disabled:bg-slate-50`} /></label>
            {[['notify_director', 'Notify director'], ['notify_admin', 'Notify admin']].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-[13px] font-medium text-slate-700"><input type="checkbox" disabled={!isAdmin} checked={alerts[key]} onChange={(e) => setAlerts({ ...alerts, [key]: e.target.checked })} className="h-4 w-4 rounded border-slate-300 text-indigo-600" />{label}</label>
            ))}
            {isAdmin && <Btn icon={Save} className="w-full" onClick={() => notify('Alert settings saved.')}>Save alerts</Btn>}
          </div>
        </Card>
        <Card className="xl:col-span-3" title="Privacy">
          <p className="flex items-start gap-2 text-[13px] text-slate-600"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-emerald-600" />Face and fingerprint data stay on the device. The school server only stores the PIN, the punch time and the device it came from.</p>
        </Card>
      </div>}

      {deviceForm && <Modal title={deviceForm.id ? 'Edit device' : 'Register device'} onClose={() => setDeviceForm(null)}
        footer={<><Btn variant="outline" onClick={() => setDeviceForm(null)}>Cancel</Btn><Btn icon={Save} onClick={saveDevice}>{deviceForm.id ? 'Save changes' : 'Register device'}</Btn></>}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="text-[13px] font-medium text-slate-600 sm:col-span-2">Serial number *<input autoFocus value={deviceForm.serial_no} onChange={(e) => setDeviceForm({ ...deviceForm, serial_no: e.target.value })} placeholder="From the device menu: System Info → Device Info" className={`${input} font-mono uppercase`} /></label>
          <label className="text-[13px] font-medium text-slate-600">Device name *<input value={deviceForm.name} onChange={(e) => setDeviceForm({ ...deviceForm, name: e.target.value })} placeholder="e.g. Main Gate Face Unit" className={input} /></label>
          <label className="text-[13px] font-medium text-slate-600">Location<input value={deviceForm.location} onChange={(e) => setDeviceForm({ ...deviceForm, location: e.target.value })} placeholder="e.g. Staff room, 1st floor" className={input} /></label>
          <label className="text-[13px] font-medium text-slate-600">Status<select value={deviceForm.status} onChange={(e) => setDeviceForm({ ...deviceForm, status: e.target.value })} className={input}><option>Active</option><option>Disabled</option></select></label>
        </div>
        {!deviceForm.id && <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-[12px] text-slate-600">After saving, set the device's Cloud Server (ADMS) address to the values under "Device setup values". Only registered serial numbers are accepted.</p>}
      </Modal>}

      {linking && <Modal title={`Link PIN ${linking.pin}`} onClose={() => setLinking(null)}
        footer={<><Btn variant="outline" onClick={() => setLinking(null)}>Cancel</Btn><Btn icon={Link2} onClick={linkPin}>Link PIN</Btn></>}>
        <p className="mb-4 text-[13px] text-slate-600">{linking.punches} punch(es) on {linking.device_name}. The PIN will be saved as this person's Biometric ID.</p>
        <label className="block text-[13px] font-medium text-slate-600">Teacher or staff member
          <select autoFocus value={linkTarget} onChange={(e) => setLinkTarget(e.target.value)} className={input}>
            <option value="">Select a person without a Biometric ID</option>
            {linkable.map((p) => <option key={p.person_id} value={p.person_id} label={`${p.name} · ${personTypeLabel(p.person_type)} · ${p.designation}`} />)}
          </select></label>
      </Modal>}

      {editingShift && <Modal title={editingShift.id ? 'Edit shift' : 'Add shift'} onClose={() => setEditingShift(null)}
        footer={<><Btn variant="outline" onClick={() => setEditingShift(null)}>Cancel</Btn><Btn icon={Save} onClick={saveShift}>Save shift</Btn></>}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="text-[13px] font-medium text-slate-600">Shift name *<input value={editingShift.name} onChange={(e) => setEditingShift({ ...editingShift, name: e.target.value })} className={input} /></label>
          <label className="text-[13px] font-medium text-slate-600">Applies to<select value={editingShift.applies_to} onChange={(e) => setEditingShift({ ...editingShift, applies_to: e.target.value })} className={input}><option>Teachers</option><option>Staff</option><option>Teachers & staff</option></select></label>
          <label className="text-[13px] font-medium text-slate-600">Start *<input type="time" value={editingShift.start} onChange={(e) => setEditingShift({ ...editingShift, start: e.target.value })} className={input} /></label>
          <label className="text-[13px] font-medium text-slate-600">End *<input type="time" value={editingShift.end} onChange={(e) => setEditingShift({ ...editingShift, end: e.target.value })} className={input} /></label>
          {[['grace_minutes', 'Grace before Late (min)'], ['early_leave_minutes', 'Early leave if before end by (min)'], ['half_day_hours', 'Half day if hours under'], ['min_gap_minutes', 'Ignore repeat punches within (min)']].map(([key, label]) => (
            <label key={key} className="text-[13px] font-medium text-slate-600">{label}<input type="number" min="0" value={editingShift[key]} onChange={(e) => setEditingShift({ ...editingShift, [key]: Number(e.target.value) })} className={input} /></label>
          ))}
          <label className="text-[13px] font-medium text-slate-600 sm:col-span-2">Weekly off<div className="mt-2 flex flex-wrap gap-2">{['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => {
            const on = editingShift.weekly_off.includes(day);
            return <button type="button" key={day} aria-pressed={on} onClick={() => setEditingShift({ ...editingShift, weekly_off: on ? editingShift.weekly_off.filter((d) => d !== day) : [...editingShift.weekly_off, day] })} className={`rounded-lg border px-3 py-1.5 text-[12px] font-semibold ${on ? 'border-indigo-200 bg-indigo-50 text-[#4338CA]' : 'border-slate-200 text-slate-600'}`}>{day.slice(0, 3)}</button>;
          })}</div></label>
        </div>
      </Modal>}

      {showSetup && <Modal title="Device setup values" onClose={() => setShowSetup(false)} footer={<Btn onClick={() => setShowSetup(false)}>Done</Btn>}>
        <p className="mb-4 text-[13px] text-slate-600">On the device open <b>COMM → Cloud Server Setting</b> (or ADMS), turn it on, enter these values and turn the proxy off. The device shows a connected icon when it reaches the server.</p>
        <div className="space-y-2">{[['Server address', DEVICE_SETUP.server_address], ['Server port', DEVICE_SETUP.port], ['Mode', DEVICE_SETUP.mode], ['HTTPS', DEVICE_SETUP.https]].map(([k, v]) => (
          <div key={k} className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-2.5"><span className="text-[13px] text-slate-500">{k}</span><span className="flex items-center gap-2 font-mono text-[13px] font-semibold text-slate-800">{v}{k.startsWith('Server') && <button onClick={() => copy(v)} aria-label={`Copy ${k}`} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><Copy size={14} /></button>}</span></div>
        ))}</div>
        <p className="mt-4 text-[12px] text-slate-500">Also set the device date, time and time zone to India (IST).</p>
      </Modal>}
    </Layout>
  );
};

export default BiometricAttendance;
