import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HeartPulse, Search, Users, ClipboardList, UserPlus, Send, Droplet, MapPin } from 'lucide-react';
import { api } from './api.js';
import { useAuth } from './auth.jsx';
import { Alert, Field, BloodSelect, GovSelect, Badge, RequestCard, Disclaimer } from './ui.jsx';

export function Home() {
  const [s, setS] = useState({}); const [reqs, setReqs] = useState([]);
  useEffect(() => { api('/stats').then(setS).catch(() => {}); api('/requests').then(r => setReqs(r.slice(0, 3))).catch(() => {}); }, []);
  const steps = [[UserPlus, 'Register', 'Create a donor or recipient account.'], [Search, 'Search or post', 'Find donors or publish a blood request.'], [Send, 'Connect', 'Send a contact request; donors choose whether to share their number.'], [HeartPulse, 'Donate safely', 'The blood center confirms eligibility and compatibility.']];
  return <>
    <section className="bg-gradient-to-br from-blood-900 via-blood-800 to-blood-600 text-white">
      <div className="mx-auto max-w-6xl px-4 py-20 text-center md:py-28">
        <Droplet className="mx-auto mb-4 h-14 w-14 animate-pulse fill-white" />
        <h1 className="text-4xl font-extrabold md:text-6xl">One donation. <br className="md:hidden" />Three lives saved.</h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-red-100">BloodLink connects blood donors with patients and hospitals who need them — fast, safe, and respectful of your privacy.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/register" className="btn !bg-white !text-blood-800 hover:!bg-red-50">Become a Donor</Link>
          <Link to="/donors" className="btn !bg-transparent border border-white hover:!bg-white/10">Find Blood Donors</Link></div></div></section>
    <section className="mx-auto -mt-10 grid max-w-5xl grid-cols-2 gap-4 px-4 md:grid-cols-4">
      {[['Donors', s.donors, Users], ['Requests', s.requests, ClipboardList], ['Open now', s.open_requests, HeartPulse], ['Fulfilled', s.fulfilled, Droplet]].map(([l, v, I]) =>
        <div key={l} className="card text-center"><I className="mx-auto mb-1 text-blood-700" /><div className="text-3xl font-extrabold text-blood-800">{v ?? '–'}</div><div className="text-sm text-gray-500">{l}</div></div>)}</section>
    <section className="mx-auto mt-16 max-w-6xl px-4"><h2 className="mb-6 text-center text-2xl font-bold">How it works</h2>
      <div className="grid gap-4 md:grid-cols-4">{steps.map(([I, t, d], i) => <div key={t} className="card text-center"><div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-blood-50 text-blood-700"><I /></div><b>{i + 1}. {t}</b><p className="mt-1 text-sm text-gray-500">{d}</p></div>)}</div></section>
    <section className="mx-auto mt-16 max-w-6xl px-4"><div className="mb-6 flex items-center justify-between"><h2 className="text-2xl font-bold">Latest blood requests</h2><Link to="/requests" className="text-sm font-semibold text-blood-700">View all →</Link></div>
      <div className="grid gap-4 md:grid-cols-3">{reqs.map(r => <RequestCard key={r.id} r={{ ...r, contact_phone: undefined }} />)}{!reqs.length && <p className="text-gray-500">No open requests yet.</p>}</div></section>
  </>;
}

const Shell = ({ title, children }) => <div className="mx-auto my-12 max-w-md px-4"><div className="card"><h1 className="mb-4 text-2xl font-bold text-blood-800">{title}</h1>{children}</div></div>;

export function Login() {
  const { login } = useAuth(); const nav = useNavigate(); const [f, setF] = useState({ email: '', password: '' }); const [err, setErr] = useState('');
  const submit = async e => { e.preventDefault(); setErr(''); try { const d = await api('/auth/login', { method: 'POST', body: f }); login(d.token, d.user); nav('/dashboard'); } catch (x) { setErr(x.message); } };
  return <Shell title="Welcome back"><form onSubmit={submit} className="space-y-3">
    <Field label="Email"><input type="email" required className="input" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></Field>
    <Field label="Password"><input type="password" required className="input" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /></Field>
    <Alert err={err} /><button className="btn w-full">Login</button>
    <p className="text-center text-sm text-gray-500">No account? <Link to="/register" className="text-blood-700 underline">Register</Link></p></form></Shell>;
}

export function Register() {
  const { login } = useAuth(); const nav = useNavigate(); const [err, setErr] = useState('');
  const [f, setF] = useState({ full_name: '', email: '', phone: '', password: '', governorate: '', city: '', blood_type: '', role: 'donor' });
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const submit = async e => { e.preventDefault(); setErr(''); try { const d = await api('/auth/register', { method: 'POST', body: f }); login(d.token, d.user); nav('/dashboard'); } catch (x) { setErr(x.message); } };
  return <Shell title="Create your account"><form onSubmit={submit} className="space-y-3">
    <Field label="Account type"><div className="grid grid-cols-2 gap-2">{[['donor', 'Donor'], ['recipient', 'Recipient']].map(([v, l]) => <button type="button" key={v} onClick={() => setF({ ...f, role: v })} className={f.role === v ? 'btn' : 'btn-o'}>{l}</button>)}</div></Field>
    <Field label="Full name"><input required className="input" value={f.full_name} onChange={set('full_name')} /></Field>
    <Field label="Email"><input type="email" required className="input" value={f.email} onChange={set('email')} /></Field>
    <Field label="Phone"><input required className="input" placeholder="01012345678" value={f.phone} onChange={set('phone')} /></Field>
    <Field label="Password (min 8 characters)"><input type="password" minLength={8} required className="input" value={f.password} onChange={set('password')} /></Field>
    <div className="grid grid-cols-2 gap-2"><Field label="Governorate"><GovSelect required value={f.governorate} onChange={set('governorate')} /></Field>
      <Field label="City"><input required className="input" value={f.city} onChange={set('city')} /></Field></div>
    <Field label="Blood type"><BloodSelect required value={f.blood_type} onChange={set('blood_type')} /></Field>
    <Alert err={err} /><button className="btn w-full">Register</button></form></Shell>;
}

export function Donors() {
  const { user } = useAuth(); const nav = useNavigate();
  const [f, setF] = useState({ blood_type: '', governorate: '', city: '' }); const [list, setList] = useState([]); const [msg, setMsg] = useState({});
  const load = () => api('/donors?' + new URLSearchParams(Object.entries(f).filter(([, v]) => v))).then(setList).catch(e => setMsg({ err: e.message }));
  useEffect(() => { load(); }, []);
  const contact = async d => {
    if (!user) return nav('/login');
    const message = prompt('Add a short message for the donor (optional):'); if (message === null) return;
    try { await api(`/donors/${d.id}/contact`, { method: 'POST', body: { message } }); setMsg({ ok: 'Contact request sent. The donor decides whether to share their number.' }); } catch (e) { setMsg({ err: e.message }); }
  };
  return <div className="mx-auto max-w-6xl px-4 py-10"><h1 className="mb-4 text-3xl font-bold text-blood-800">Find Blood Donors</h1>
    <div className="card mb-4 grid gap-3 md:grid-cols-4"><BloodSelect all value={f.blood_type} onChange={e => setF({ ...f, blood_type: e.target.value })} />
      <GovSelect all value={f.governorate} onChange={e => setF({ ...f, governorate: e.target.value })} />
      <input className="input" placeholder="City" value={f.city} onChange={e => setF({ ...f, city: e.target.value })} /><button className="btn" onClick={load}><Search size={16} />Search</button></div>
    <Disclaimer /><div className="my-3"><Alert err={msg.err} ok={msg.ok} /></div>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map(d => <div key={d.id} className="card flex items-center gap-3"><Badge t={d.blood_type} />
      <div className="flex-1"><b>{d.first_name}</b><p className="flex items-center gap-1 text-sm text-gray-500"><MapPin size={14} />{d.city}, {d.governorate}</p></div>
      <button className="btn" onClick={() => contact(d)}>Contact</button></div>)}</div>
    {!list.length && <p className="mt-6 text-center text-gray-500">No available donors match your search.</p>}</div>;
}

export function Requests() {
  const { user } = useAuth(); const [f, setF] = useState({ blood_type: '', governorate: '', city: '', urgency: '', q: '' });
  const [list, setList] = useState([]); const [msg, setMsg] = useState({}); const [show, setShow] = useState(false);
  const empty = { patient_name: '', blood_type: '', units: 1, hospital: '', governorate: '', city: '', contact_phone: '', urgency: 'normal', description: '' };
  const [n, setN] = useState(empty);
  const load = () => api('/requests?' + new URLSearchParams(Object.entries(f).filter(([, v]) => v))).then(setList).catch(e => setMsg({ err: e.message }));
  useEffect(() => { load(); }, []);
  const report = async r => { if (!user) return setMsg({ err: 'Please log in to report a request.' }); const reason = prompt('Why are you reporting this request?'); if (!reason) return;
    try { await api(`/requests/${r.id}/report`, { method: 'POST', body: { reason } }); setMsg({ ok: 'Report submitted. Thank you.' }); } catch (e) { setMsg({ err: e.message }); } };
  const create = async e => { e.preventDefault(); try { await api('/requests', { method: 'POST', body: { ...n, units: +n.units } }); setMsg({ ok: 'Request submitted. It will be shown as unverified until an admin reviews it.' }); setN(empty); setShow(false); load(); } catch (x) { setMsg({ err: x.message }); } };
  const s = k => e => setN({ ...n, [k]: e.target.value });
  const canPost = user && user.role !== 'admin';
  return <div className="mx-auto max-w-6xl px-4 py-10"><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h1 className="text-3xl font-bold text-blood-800">Blood Requests</h1>
    {canPost ? <button className="btn" onClick={() => setShow(!show)}>{show ? 'Close form' : '+ New request'}</button> : !user && <Link className="btn" to="/login">Log in to post a request</Link>}</div>
    {show && <form onSubmit={create} className="card mb-4 grid gap-3 md:grid-cols-3">
      <Field label="Patient name"><input required className="input" value={n.patient_name} onChange={s('patient_name')} /></Field>
      <Field label="Blood type"><BloodSelect required value={n.blood_type} onChange={s('blood_type')} /></Field>
      <Field label="Units (bags)"><input type="number" min="1" max="20" required className="input" value={n.units} onChange={s('units')} /></Field>
      <Field label="Hospital"><input required className="input" value={n.hospital} onChange={s('hospital')} /></Field>
      <Field label="Governorate"><GovSelect required value={n.governorate} onChange={s('governorate')} /></Field>
      <Field label="City"><input required className="input" value={n.city} onChange={s('city')} /></Field>
      <Field label="Contact phone"><input required className="input" value={n.contact_phone} onChange={s('contact_phone')} /></Field>
      <Field label="Urgency"><select className="input" value={n.urgency} onChange={s('urgency')}><option>normal</option><option>urgent</option><option>critical</option></select></Field>
      <Field label="Description"><input className="input" value={n.description} onChange={s('description')} /></Field>
      <div className="md:col-span-3"><button className="btn">Submit request</button></div></form>}
    <div className="card mb-4 grid gap-3 md:grid-cols-6"><input className="input md:col-span-2" placeholder="Search hospital / patient" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} />
      <BloodSelect all value={f.blood_type} onChange={e => setF({ ...f, blood_type: e.target.value })} /><GovSelect all value={f.governorate} onChange={e => setF({ ...f, governorate: e.target.value })} />
      <select className="input" value={f.urgency} onChange={e => setF({ ...f, urgency: e.target.value })}><option value="">Any urgency</option><option>normal</option><option>urgent</option><option>critical</option></select>
      <button className="btn" onClick={load}><Search size={16} />Filter</button></div>
    <Disclaimer /><div className="my-3"><Alert err={msg.err} ok={msg.ok} /></div>
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{list.map(r => <RequestCard key={r.id} r={r} onReport={report} />)}</div>
    {!list.length && <p className="mt-6 text-center text-gray-500">No open requests found.</p>}</div>;
}