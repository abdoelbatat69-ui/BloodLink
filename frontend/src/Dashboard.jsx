import { useEffect, useState, useCallback } from 'react';
import { LayoutDashboard, UserCog, Inbox, Bell, ClipboardList, Users, Flag, Send } from 'lucide-react';
import { api } from './api.js';
import { useAuth } from './auth.jsx';
import { Alert, Field, GovSelect, RequestCard, Disclaimer } from './ui.jsx';

const useLoad = path => { const [d, setD] = useState(null); const [err, setErr] = useState('');
  const load = useCallback(() => api(path).then(setD).catch(e => setErr(e.message)), [path]); useEffect(() => { load(); }, [load]); return [d, load, err]; };
const Empty = ({ t }) => <p className="text-sm text-gray-500">{t}</p>;
const date = d => new Date(d).toLocaleDateString();

function Profile() {
  const [me] = useLoad('/auth/me'); const [f, setF] = useState(null); const [m, setM] = useState({});
  useEffect(() => { if (me) setF({ ...me, last_donation: me.last_donation?.slice(0, 10) || '', notes: me.notes || '' }); }, [me]);
  if (!f) return <Empty t="Loading..." />;
  const set = k => e => setF({ ...f, [k]: e.type === 'change' && e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const save = async e => { e.preventDefault(); try { await api('/donors/me', { method: 'PUT', body: f }); setM({ ok: 'Profile saved.' }); } catch (x) { setM({ err: x.message }); } };
  return <form onSubmit={save} className="card grid max-w-xl gap-3"><p className="text-sm text-gray-500">Blood type: <b>{f.blood_type}</b></p>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!f.available} onChange={set('available')} />I am available to donate</label>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!f.share_phone} onChange={set('share_phone')} />Allow sharing my phone number after I accept a contact request</label>
    <Field label="Phone"><input className="input" value={f.phone} onChange={set('phone')} /></Field>
    <div className="grid grid-cols-2 gap-2"><Field label="Governorate"><GovSelect value={f.governorate} onChange={set('governorate')} /></Field><Field label="City"><input className="input" value={f.city} onChange={set('city')} /></Field></div>
    <Field label="Last donation date"><input type="date" className="input" value={f.last_donation} onChange={set('last_donation')} /></Field>
    <Field label="Notes"><textarea className="input" rows={2} value={f.notes} onChange={set('notes')} /></Field>
    <Disclaimer /><Alert err={m.err} ok={m.ok} /><button className="btn">Save changes</button></form>;
}

function Incoming() {
  const [l, load] = useLoad('/contacts/incoming');
  const act = async (id, status) => { await api('/contacts/' + id, { method: 'PUT', body: { status } }); load(); };
  if (!l) return <Empty t="Loading..." />;
  return <div className="space-y-3">{l.map(c => <div key={c.id} className="card flex flex-wrap items-center justify-between gap-2">
    <div><b>{c.from_name}</b><p className="text-sm text-gray-500">{c.message || 'No message'} · {date(c.created_at)}</p></div>
    {c.status === 'pending' ? <div className="flex gap-2"><button className="btn" onClick={() => act(c.id, 'accepted')}>Accept</button><button className="btn-o" onClick={() => act(c.id, 'declined')}>Decline</button></div>
      : <span className="rounded-full bg-gray-100 px-3 py-1 text-xs capitalize">{c.status}</span>}</div>)}{!l.length && <Empty t="No contact requests yet." />}</div>;
}

function Outgoing() {
  const [l] = useLoad('/contacts/outgoing'); if (!l) return <Empty t="Loading..." />;
  return <div className="space-y-3">{l.map(c => <div key={c.id} className="card flex flex-wrap items-center justify-between gap-2">
    <div><b>{c.first_name}</b> ({c.blood_type})<p className="text-sm text-gray-500">{date(c.created_at)}</p></div>
    <div className="text-sm">{c.status === 'accepted' ? (c.phone ? <b>{c.phone}</b> : 'Accepted (donor did not share a number)') : <span className="capitalize">{c.status}</span>}</div></div>)}
    {!l.length && <Empty t="You haven't contacted any donors yet." />}</div>;
}

function Notifications() {
  const [l, load] = useLoad('/notifications'); if (!l) return <Empty t="Loading..." />;
  return <div className="space-y-2"><button className="btn-o" onClick={async () => { await api('/notifications/read', { method: 'PUT' }); load(); }}>Mark all as read</button>
    {l.map(n => <div key={n.id} className={`card !p-3 text-sm ${n.is_read ? 'opacity-60' : 'border-blood-100 bg-blood-50'}`}>{n.message}<span className="ml-2 text-xs text-gray-400">{date(n.created_at)}</span></div>)}{!l.length && <Empty t="No notifications." />}</div>;
}

function MyRequests() {
  const [l, load] = useLoad('/requests/mine'); const [m, setM] = useState({});
  const run = fn => async () => { try { await fn(); load(); } catch (e) { setM({ err: e.message }); } };
  if (!l) return <Empty t="Loading..." />;
  return <div><Alert err={m.err} /><div className="grid gap-4 md:grid-cols-2">{l.map(r => <RequestCard key={r.id} r={r}>
    <span className="rounded-full bg-gray-100 px-3 py-1 text-xs capitalize">{r.status}</span>
    {r.status === 'open' && <button className="btn" onClick={run(() => api('/requests/' + r.id, { method: 'PUT', body: { status: 'fulfilled' } }))}>Mark fulfilled</button>}
    {r.status === 'open' && <button className="btn-o" onClick={run(() => api('/requests/' + r.id, { method: 'PUT', body: { status: 'closed' } }))}>Close</button>}
    <button className="btn-o" onClick={() => confirm('Delete this request?') && run(() => api('/requests/' + r.id, { method: 'DELETE' }))()}>Delete</button></RequestCard>)}</div>
    {!l.length && <Empty t="You have no requests yet. Create one from the Blood Requests page." />}</div>;
}

function AdminOverview() {
  const [s] = useLoad('/admin/stats'); if (!s) return <Empty t="Loading..." />;
  return <div className="grid grid-cols-2 gap-4 md:grid-cols-5">{Object.entries(s).map(([k, v]) => <div key={k} className="card text-center"><div className="text-3xl font-extrabold text-blood-800">{v}</div><div className="text-sm capitalize text-gray-500">{k}</div></div>)}</div>;
}
function AdminUsers() {
  const [l, load] = useLoad('/admin/users'); const [m, setM] = useState({}); if (!l) return <Empty t="Loading..." />;
  return <div className="card overflow-x-auto"><Alert err={m.err} /><table className="w-full text-left text-sm"><thead><tr className="border-b text-gray-500"><th className="p-2">Name</th><th>Email</th><th>Role</th><th>Blood</th><th>Location</th><th></th></tr></thead>
    <tbody>{l.map(u => <tr key={u.id} className="border-b"><td className="p-2">{u.full_name}</td><td>{u.email}</td><td>{u.role}</td><td>{u.blood_type}</td><td>{u.city}, {u.governorate}</td>
      <td>{u.role !== 'admin' && <button className="btn-o" onClick={async () => { try { await api(`/admin/users/${u.id}/active`, { method: 'PUT', body: { is_active: !u.is_active } }); load(); } catch (e) { setM({ err: e.message }); } }}>{u.is_active ? 'Suspend' : 'Activate'}</button>}</td></tr>)}</tbody></table></div>;
}
function AdminRequests() {
  const [l, load] = useLoad('/admin/requests'); if (!l) return <Empty t="Loading..." />;
  const mod = (id, body) => async () => { await api(`/admin/requests/${id}/moderate`, { method: 'PUT', body }); load(); };
  return <div className="grid gap-4 md:grid-cols-2">{l.map(r => <RequestCard key={r.id} r={r}>
    <span className="text-xs text-gray-500">{r.status}{r.hidden ? ' · hidden' : ''} · {r.report_count} report(s)</span>
    <button className="btn" onClick={mod(r.id, { verified: !r.verified })}>{r.verified ? 'Unverify' : 'Verify'}</button>
    <button className="btn-o" onClick={mod(r.id, { hidden: !r.hidden })}>{r.hidden ? 'Unhide' : 'Hide'}</button>
    <button className="btn-o" onClick={async () => { if (confirm('Delete permanently?')) { await api('/requests/' + r.id, { method: 'DELETE' }); load(); } }}>Delete</button></RequestCard>)}</div>;
}
function AdminReports() {
  const [l] = useLoad('/admin/reports'); if (!l) return <Empty t="Loading..." />;
  return <div className="space-y-3">{l.map(r => <div key={r.id} className="card"><b>{r.patient_name}</b> – {r.hospital}<p className="text-sm text-gray-600">Reason: {r.reason}</p><p className="text-xs text-gray-400">{date(r.created_at)}</p></div>)}{!l.length && <Empty t="No reports." />}</div>;
}

const TABS = {
  donor: [['Profile', UserCog, Profile], ['Contact requests', Inbox, Incoming], ['My blood requests', ClipboardList, MyRequests], ['Notifications', Bell, Notifications]],
  recipient: [['My requests', ClipboardList, MyRequests], ['Donor contacts', Send, Outgoing], ['Notifications', Bell, Notifications]],
  admin: [['Overview', LayoutDashboard, AdminOverview], ['Users', Users, AdminUsers], ['Requests', ClipboardList, AdminRequests], ['Reports', Flag, AdminReports]],
};
export default function Dashboard() {
  const { user } = useAuth(); const tabs = TABS[user.role]; const [i, setI] = useState(0); const [Tab] = [tabs[i][2]];
  return <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 md:flex-row">
    <aside className="md:w-56"><div className="card !p-3"><p className="px-2 pb-2 text-sm text-gray-500">{user.full_name}<br /><span className="capitalize text-blood-700">{user.role}</span></p>
      <nav className="flex gap-1 overflow-x-auto md:flex-col">{tabs.map(([l, I], k) => <button key={l} onClick={() => setI(k)} className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm ${k === i ? 'bg-blood-700 text-white' : 'text-gray-600 hover:bg-gray-100'}`}><I size={16} />{l}</button>)}</nav></div></aside>
    <section className="flex-1"><h1 className="mb-4 text-2xl font-bold text-blood-800">{tabs[i][0]}</h1><Tab key={i} /></section></div>;
}