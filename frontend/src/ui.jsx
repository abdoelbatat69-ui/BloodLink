import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Droplet, Menu, X, MapPin, Phone, Flag, ShieldCheck, AlertTriangle } from 'lucide-react';
import { useAuth } from './auth.jsx';
import { BT, GOVS } from './api.js';

export function Navbar() {
  const { user, logout } = useAuth(); const nav = useNavigate(); const [open, setOpen] = useState(false);
  const l = 'px-3 py-2 text-sm font-medium text-gray-600 hover:text-blood-700';
  const links = <>
    <NavLink to="/" className={l} onClick={() => setOpen(false)}>Home</NavLink>
    <NavLink to="/donors" className={l} onClick={() => setOpen(false)}>Find Donors</NavLink>
    <NavLink to="/requests" className={l} onClick={() => setOpen(false)}>Blood Requests</NavLink>
    {user ? <>
      <NavLink to="/dashboard" className={l} onClick={() => setOpen(false)}>Dashboard</NavLink>
      <button className="btn-o" onClick={() => { logout(); nav('/'); setOpen(false); }}>Logout</button>
    </> : <>
      <NavLink to="/login" className={l} onClick={() => setOpen(false)}>Login</NavLink>
      <Link to="/register" className="btn" onClick={() => setOpen(false)}>Register</Link>
    </>}
  </>;
  return <header className="sticky top-0 z-20 border-b bg-white/90 backdrop-blur">
    <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
      <Link to="/" className="flex items-center gap-2 text-lg font-extrabold text-blood-800"><Droplet className="fill-blood-700 text-blood-700" /> BloodLink</Link>
      <nav className="hidden items-center gap-1 md:flex">{links}</nav>
      <button className="md:hidden" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
    </div>
    {open && <nav className="flex flex-col items-start gap-1 border-t bg-white px-4 py-3 md:hidden">{links}</nav>}
  </header>;
}

export const Footer = () => <footer className="mt-16 bg-blood-900 text-red-100">
  <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 md:grid-cols-3">
    <div><div className="flex items-center gap-2 text-lg font-bold text-white"><Droplet className="fill-white" /> BloodLink</div><p className="mt-2 text-sm">Connecting blood donors with people in need.</p></div>
    <div className="text-sm"><b className="text-white">Quick links</b><div className="mt-2 flex flex-col gap-1"><Link to="/donors">Find Donors</Link><Link to="/requests">Blood Requests</Link><Link to="/register">Become a Donor</Link></div></div>
    <p className="text-xs">Medical notice: donor eligibility and final blood compatibility must be determined by the competent blood transfusion center. BloodLink is a connection platform, not a medical authority.</p>
  </div><div className="border-t border-red-900 py-3 text-center text-xs">©️ 2026 BloodLink – University project</div></footer>;

export const Disclaimer = () => <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"><AlertTriangle size={16} className="shrink-0" />Donor eligibility and final blood compatibility must be confirmed by the blood transfusion center.</div>;
export const Alert = ({ err, ok }) => (err || ok) ? <p className={`rounded-lg p-3 text-sm ${err ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>{err || ok}</p> : null;
export const Field = ({ label, children }) => <label className="block text-sm"><span className="mb-1 block font-medium text-gray-700">{label}</span>{children}</label>;
export const BloodSelect = ({ all, ...p }) => <select className="input" {...p}>{all && <option value="">All blood types</option>}{!all && <option value="">Select</option>}{BT.map(b => <option key={b}>{b}</option>)}</select>;
export const GovSelect = ({ all, ...p }) => <select className="input" {...p}>{all ? <option value="">All governorates</option> : <option value="">Select</option>}{GOVS.map(g => <option key={g}>{g}</option>)}</select>;
export const Badge = ({ t }) => <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-blood-700 text-sm font-bold text-white">{t}</span>;

const U = { critical: 'bg-red-100 text-red-700', urgent: 'bg-orange-100 text-orange-700', normal: 'bg-gray-100 text-gray-600' };
export function RequestCard({ r, onReport, children }) {
  return <div className="card">
    <div className="flex items-start gap-3"><Badge t={r.blood_type} />
      <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><b>{r.patient_name}</b>
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${U[r.urgency]}`}>{r.urgency}</span>
        {r.verified ? <span className="flex items-center gap-1 text-xs text-green-700"><ShieldCheck size={14} />Verified</span> : <span className="text-xs text-gray-400">Unverified</span>}</div>
        <p className="text-sm text-gray-600">{r.units} unit(s) · {r.hospital}</p>
        <p className="flex items-center gap-1 text-sm text-gray-500"><MapPin size={14} />{r.city}, {r.governorate}</p></div></div>
    {r.description && <p className="mt-3 text-sm text-gray-600">{r.description}</p>}
    {r.contact_phone !== undefined && <p className="mt-3 flex items-center gap-1 text-sm"><Phone size={14} />{r.contact_phone || <Link className="text-blood-700 underline" to="/login">Log in to see contact number</Link>}</p>}
    <div className="mt-3 flex flex-wrap gap-2">{children}{onReport && <button className="btn-o" onClick={() => onReport(r)}><Flag size={14} />Report</button>}</div>
  </div>;
}