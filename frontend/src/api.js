const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
export async function api(path, { method = 'GET', body } = {}) {
  const t = localStorage.getItem('token');
  let r;
  try {
    r = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: body ? JSON.stringify(body) : undefined });
  } catch { throw new Error('Cannot reach the server. Is the backend running on port 5001?'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Request failed');
  return d;
}
export const BT = ['A+','A-','B+','B-','AB+','AB-','O+','O-'];
export const GOVS = ['Cairo','Giza','Alexandria','Qalyubia','Dakahlia','Sharqia','Gharbia','Monufia','Beheira','Fayoum','Minya','Assiut','Sohag','Qena','Luxor','Aswan','Port Said','Suez','Ismailia'];