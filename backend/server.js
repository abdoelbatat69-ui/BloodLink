require('dotenv').config();
const express = require('express'), cors = require('cors'), bcrypt = require('bcrypt'), jwt = require('jsonwebtoken');
const pool = require('./db');
const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || '*' }));
app.use(express.json());

const BT = ['A+','A-','B+','B-','AB+','AB-','O+','O-'];
// recipient type -> donor types that are potentially compatible (final decision: blood bank)
const COMPAT = { 'A+':['A+','A-','O+','O-'],'A-':['A-','O-'],'B+':['B+','B-','O+','O-'],'B-':['B-','O-'],
  'AB+':BT,'AB-':['A-','B-','AB-','O-'],'O+':['O+','O-'],'O-':['O-'] };
const URG = ['normal','urgent','critical'];
const fail = (res, code, msg) => res.status(code).json({ error: msg });
const wrap = fn => (req, res) => fn(req, res).catch(e => { console.error(e); fail(res, 500, 'Server error'); });

const sign = u => jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
const auth = (req, res, next) => {
  const t = (req.headers.authorization || '').replace('Bearer ', '');
  try { req.user = jwt.verify(t, process.env.JWT_SECRET); next(); } catch { fail(res, 401, 'Please log in'); }
};
const optAuth = (req, _res, next) => { try { req.user = jwt.verify((req.headers.authorization||'').replace('Bearer ',''), process.env.JWT_SECRET); } catch {} next(); };
const role = (...r) => (req, res, next) => r.includes(req.user.role) ? next() : fail(res, 403, 'Not allowed');
const notify = (uid, msg) => pool.query('INSERT INTO notifications(user_id,message) VALUES($1,$2)', [uid, msg]);

// ---------- Auth ----------
app.post('/api/auth/register', wrap(async (req, res) => {
  const { full_name, email, phone, password, governorate, city, blood_type, role: r } = req.body;
  if (!full_name?.trim() || !/^\S+@\S+\.\S+$/.test(email||'')) return fail(res, 400, 'Valid name and email are required');
  if (!/^\+?\d{10,15}$/.test(phone||'')) return fail(res, 400, 'Valid phone number is required');
  if (!password || password.length < 8) return fail(res, 400, 'Password must be at least 8 characters');
  if (!governorate || !city) return fail(res, 400, 'Governorate and city are required');
  if (!BT.includes(blood_type)) return fail(res, 400, 'Invalid blood type');
  if (!['donor','recipient'].includes(r)) return fail(res, 400, 'Account type must be donor or recipient');
  const hash = await bcrypt.hash(password, 10);
  try {
    const q = await pool.query('INSERT INTO users(full_name,email,phone,password_hash,role,governorate,city,blood_type) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,full_name,email,role',
      [full_name.trim(), email.toLowerCase(), phone, hash, r, governorate, city, blood_type]);
    const u = q.rows[0];
    if (r === 'donor') await pool.query('INSERT INTO donors(user_id) VALUES($1)', [u.id]);
    res.status(201).json({ token: sign(u), user: u });
  } catch (e) { if (e.code === '23505') return fail(res, 409, 'Email already registered'); throw e; }
}));

app.post('/api/auth/login', wrap(async (req, res) => {
  const { email, password } = req.body;
  const q = await pool.query('SELECT * FROM users WHERE email=$1', [(email||'').toLowerCase()]);
  const u = q.rows[0];
  if (!u || !(await bcrypt.compare(password||'', u.password_hash))) return fail(res, 401, 'Invalid email or password');
  if (!u.is_active) return fail(res, 403, 'Account is suspended');
  res.json({ token: sign(u), user: { id: u.id, full_name: u.full_name, email: u.email, role: u.role } });
}));

app.get('/api/auth/me', auth, wrap(async (req, res) => {
  const q = await pool.query('SELECT u.id,u.full_name,u.email,u.phone,u.role,u.governorate,u.city,u.blood_type,d.available,d.share_phone,d.last_donation,d.notes FROM users u LEFT JOIN donors d ON d.user_id=u.id WHERE u.id=$1', [req.user.id]);
  res.json(q.rows[0]);
}));

// ---------- Public stats ----------
app.get('/api/stats', wrap(async (_req, res) => {
  const q = await pool.query(`SELECT
    (SELECT COUNT(*) FROM donors) donors,
    (SELECT COUNT(*) FROM blood_requests WHERE hidden=false) requests,
    (SELECT COUNT(*) FROM blood_requests WHERE status='open' AND hidden=false) open_requests,
    (SELECT COUNT(*) FROM blood_requests WHERE status='fulfilled') fulfilled`);
  res.json(q.rows[0]);
}));

// ---------- Donors (no personal data exposed) ----------
app.get('/api/donors', wrap(async (req, res) => {
  const { blood_type, governorate, city } = req.query;
  const p = []; let w = "u.is_active AND d.available";
  if (blood_type) { p.push(blood_type); w += ` AND u.blood_type=$${p.length}`; }
  if (governorate) { p.push(governorate); w += ` AND u.governorate=$${p.length}`; }
  if (city) { p.push(`%${city}%`); w += ` AND u.city ILIKE $${p.length}`; }
  const q = await pool.query(`SELECT u.id, SPLIT_PART(u.full_name,' ',1) AS first_name, u.blood_type, u.governorate, u.city FROM users u JOIN donors d ON d.user_id=u.id WHERE ${w} ORDER BY u.created_at DESC LIMIT 100`, p);
  res.json(q.rows);
}));

app.put('/api/donors/me', auth, role('donor'), wrap(async (req, res) => {
  const { available, share_phone, last_donation, notes, phone, governorate, city } = req.body;
  await pool.query('UPDATE donors SET available=COALESCE($1,available), share_phone=COALESCE($2,share_phone), last_donation=$3, notes=$4 WHERE user_id=$5',
    [available, share_phone, last_donation || null, notes || null, req.user.id]);
  await pool.query('UPDATE users SET phone=COALESCE($1,phone), governorate=COALESCE($2,governorate), city=COALESCE($3,city) WHERE id=$4', [phone, governorate, city, req.user.id]);
  res.json({ ok: true });
}));

// ---------- Contact requests (phone shared only with donor consent) ----------
app.post('/api/donors/:id/contact', auth, wrap(async (req, res) => {
  const donorId = +req.params.id;
  if (donorId === req.user.id) return fail(res, 400, 'You cannot contact yourself');
  const d = await pool.query('SELECT 1 FROM donors WHERE user_id=$1', [donorId]);
  if (!d.rowCount) return fail(res, 404, 'Donor not found');
  await pool.query('INSERT INTO contact_requests(donor_id,from_user_id,request_id,message) VALUES($1,$2,$3,$4)',
    [donorId, req.user.id, req.body.request_id || null, (req.body.message||'').slice(0, 500)]);
  await notify(donorId, 'Someone sent you a contact request. Review it in your dashboard.');
  res.status(201).json({ ok: true });
}));

app.get('/api/contacts/incoming', auth, role('donor'), wrap(async (req, res) => {
  const q = await pool.query(`SELECT c.id,c.message,c.status,c.created_at,u.full_name AS from_name FROM contact_requests c JOIN users u ON u.id=c.from_user_id WHERE c.donor_id=$1 ORDER BY c.created_at DESC`, [req.user.id]);
  res.json(q.rows);
}));

app.put('/api/contacts/:id', auth, role('donor'), wrap(async (req, res) => {
  const s = req.body.status;
  if (!['accepted','declined'].includes(s)) return fail(res, 400, 'Invalid status');
  const q = await pool.query('UPDATE contact_requests SET status=$1 WHERE id=$2 AND donor_id=$3 RETURNING from_user_id', [s, req.params.id, req.user.id]);
  if (!q.rowCount) return fail(res, 404, 'Not found');
  await notify(q.rows[0].from_user_id, `A donor ${s} your contact request.`);
  res.json({ ok: true });
}));

app.get('/api/contacts/outgoing', auth, wrap(async (req, res) => {
  const q = await pool.query(`SELECT c.id,c.status,c.created_at,u.blood_type,SPLIT_PART(u.full_name,' ',1) AS first_name,
    CASE WHEN c.status='accepted' AND d.share_phone THEN u.phone END AS phone
    FROM contact_requests c JOIN users u ON u.id=c.donor_id JOIN donors d ON d.user_id=u.id WHERE c.from_user_id=$1 ORDER BY c.created_at DESC`, [req.user.id]);
  res.json(q.rows);
}));

// ---------- Blood requests ----------
app.get('/api/requests', optAuth, wrap(async (req, res) => {
  const { blood_type, governorate, city, urgency, q: s } = req.query;
  const p = []; let w = "r.hidden=false AND r.status='open'";
  if (blood_type) { p.push(blood_type); w += ` AND r.blood_type=$${p.length}`; }
  if (governorate) { p.push(governorate); w += ` AND r.governorate=$${p.length}`; }
  if (city) { p.push(`%${city}%`); w += ` AND r.city ILIKE $${p.length}`; }
  if (urgency) { p.push(urgency); w += ` AND r.urgency=$${p.length}`; }
  if (s) { p.push(`%${s}%`); w += ` AND (r.hospital ILIKE $${p.length} OR r.patient_name ILIKE $${p.length})`; }
  const q = await pool.query(`SELECT r.id,r.patient_name,r.blood_type,r.units,r.hospital,r.governorate,r.city,r.urgency,r.description,r.verified,r.created_at,
    ${req.user ? 'r.contact_phone' : 'NULL'} AS contact_phone FROM blood_requests r WHERE ${w}
    ORDER BY CASE r.urgency WHEN 'critical' THEN 0 WHEN 'urgent' THEN 1 ELSE 2 END, r.created_at DESC LIMIT 100`, p);
  res.json(q.rows);
}));

const validReq = b => {
  if (!b.patient_name?.trim() || !b.hospital?.trim()) return 'Patient name and hospital are required';
  if (!BT.includes(b.blood_type)) return 'Invalid blood type';
  if (!(b.units >= 1 && b.units <= 20)) return 'Units must be between 1 and 20';
  if (!b.governorate || !b.city) return 'Governorate and city are required';
  if (!/^\+?\d{10,15}$/.test(b.contact_phone||'')) return 'Valid contact phone is required';
  if (!URG.includes(b.urgency)) return 'Invalid urgency level';
};

app.post('/api/requests', auth, role('donor','recipient'), wrap(async (req, res) => {
  const err = validReq(req.body); if (err) return fail(res, 400, err);
  const b = req.body;
  // New requests are always unverified until an admin reviews them
  const q = await pool.query('INSERT INTO blood_requests(requester_id,patient_name,blood_type,units,hospital,governorate,city,contact_phone,urgency,description) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *',
    [req.user.id, b.patient_name.trim(), b.blood_type, b.units, b.hospital.trim(), b.governorate, b.city, b.contact_phone, b.urgency, b.description || null]);
  const donors = await pool.query('SELECT u.id FROM users u JOIN donors d ON d.user_id=u.id WHERE d.available AND u.is_active AND u.governorate=$1 AND u.blood_type = ANY($2)', [b.governorate, COMPAT[b.blood_type]]);
  for (const d of donors.rows) await notify(d.id, `New ${b.urgency} request for ${b.blood_type} in ${b.city}. Eligibility must be confirmed by a blood bank.`);
  res.status(201).json(q.rows[0]);
}));

app.get('/api/requests/mine', auth, wrap(async (req, res) => {
  const q = await pool.query('SELECT * FROM blood_requests WHERE requester_id=$1 ORDER BY created_at DESC', [req.user.id]);
  res.json(q.rows);
}));

app.put('/api/requests/:id', auth, wrap(async (req, res) => {
  const own = await pool.query('SELECT requester_id FROM blood_requests WHERE id=$1', [req.params.id]);
  if (!own.rowCount) return fail(res, 404, 'Not found');
  if (own.rows[0].requester_id !== req.user.id && req.user.role !== 'admin') return fail(res, 403, 'Not allowed');
  if (req.body.status && !['open','fulfilled','closed'].includes(req.body.status)) return fail(res, 400, 'Invalid status');
  if (req.body.status && Object.keys(req.body).length === 1) {
    await pool.query('UPDATE blood_requests SET status=$1 WHERE id=$2', [req.body.status, req.params.id]);
    return res.json({ ok: true });
  }
  const err = validReq(req.body); if (err) return fail(res, 400, err);
  const b = req.body;
  await pool.query('UPDATE blood_requests SET patient_name=$1,blood_type=$2,units=$3,hospital=$4,governorate=$5,city=$6,contact_phone=$7,urgency=$8,description=$9,status=COALESCE($10,status) WHERE id=$11',
    [b.patient_name, b.blood_type, b.units, b.hospital, b.governorate, b.city, b.contact_phone, b.urgency, b.description || null, b.status, req.params.id]);
  res.json({ ok: true });
}));

app.delete('/api/requests/:id', auth, wrap(async (req, res) => {
  const q = await pool.query('DELETE FROM blood_requests WHERE id=$1 AND (requester_id=$2 OR $3)', [req.params.id, req.user.id, req.user.role === 'admin']);
  q.rowCount ? res.json({ ok: true }) : fail(res, 404, 'Not found or not allowed');
}));

app.post('/api/requests/:id/report', auth, wrap(async (req, res) => {
  if (!req.body.reason?.trim()) return fail(res, 400, 'Please provide a reason');
  try { await pool.query('INSERT INTO reports(request_id,reporter_id,reason) VALUES($1,$2,$3)', [req.params.id, req.user.id, req.body.reason.slice(0, 500)]); }
  catch (e) { if (e.code === '23505') return fail(res, 409, 'You already reported this request'); throw e; }
  res.status(201).json({ ok: true });
}));

app.get('/api/requests/:id/matches', auth, wrap(async (req, res) => {
  const r = await pool.query('SELECT blood_type,governorate,city FROM blood_requests WHERE id=$1', [req.params.id]);
  if (!r.rowCount) return fail(res, 404, 'Not found');
  const q = await pool.query(`SELECT u.id,SPLIT_PART(u.full_name,' ',1) AS first_name,u.blood_type,u.governorate,u.city FROM users u JOIN donors d ON d.user_id=u.id
    WHERE d.available AND u.is_active AND u.governorate=$1 AND u.blood_type=ANY($2) ORDER BY (u.city=$3) DESC LIMIT 50`, [r.rows[0].governorate, COMPAT[r.rows[0].blood_type], r.rows[0].city]);
  res.json({ disclaimer: 'Potential matches only. Eligibility and final compatibility must be confirmed by the blood transfusion center.', donors: q.rows });
}));

// ---------- Notifications ----------
app.get('/api/notifications', auth, wrap(async (req, res) => {
  res.json((await pool.query('SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50', [req.user.id])).rows);
}));
app.put('/api/notifications/read', auth, wrap(async (req, res) => {
  await pool.query('UPDATE notifications SET is_read=true WHERE user_id=$1', [req.user.id]); res.json({ ok: true });
}));

// ---------- Admin ----------
app.use('/api/admin', auth, role('admin'));
app.get('/api/admin/stats', wrap(async (_req, res) => {
  const q = await pool.query(`SELECT (SELECT COUNT(*) FROM users) users,(SELECT COUNT(*) FROM donors) donors,
    (SELECT COUNT(*) FROM blood_requests) requests,(SELECT COUNT(*) FROM blood_requests WHERE verified=false AND hidden=false) unverified,
    (SELECT COUNT(*) FROM reports) reports`);
  res.json(q.rows[0]);
}));
app.get('/api/admin/users', wrap(async (_req, res) => {
  res.json((await pool.query('SELECT id,full_name,email,phone,role,governorate,city,blood_type,is_active,created_at FROM users ORDER BY id')).rows);
}));
app.put('/api/admin/users/:id/active', wrap(async (req, res) => {
  if (+req.params.id === req.user.id) return fail(res, 400, 'You cannot suspend yourself');
  await pool.query('UPDATE users SET is_active=$1 WHERE id=$2', [!!req.body.is_active, req.params.id]); res.json({ ok: true });
}));
app.get('/api/admin/requests', wrap(async (_req, res) => {
  res.json((await pool.query('SELECT r.*, (SELECT COUNT(*) FROM reports x WHERE x.request_id=r.id) AS report_count FROM blood_requests r ORDER BY r.created_at DESC')).rows);
}));
app.put('/api/admin/requests/:id/moderate', wrap(async (req, res) => {
  await pool.query('UPDATE blood_requests SET verified=COALESCE($1,verified), hidden=COALESCE($2,hidden) WHERE id=$3', [req.body.verified, req.body.hidden, req.params.id]); res.json({ ok: true });
}));
app.get('/api/admin/reports', wrap(async (_req, res) => {
  res.json((await pool.query('SELECT x.*, r.patient_name, r.hospital FROM reports x JOIN blood_requests r ON r.id=x.request_id ORDER BY x.created_at DESC')).rows);
}));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`BloodLink API running on :${PORT}`));