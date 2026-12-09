import { Routes, Route, Navigate } from 'react-router-dom';
import { Navbar, Footer } from './ui.jsx';
import { Home, Login, Register, Donors, Requests } from './pages.jsx';
import Dashboard from './Dashboard.jsx';
import { useAuth } from './auth.jsx';
export default function App() {
  const { user } = useAuth();
  return <div className="flex min-h-screen flex-col"><Navbar />
    <main className="flex-1"><Routes>
      <Route path="/" element={<Home />} /><Route path="/login" element={<Login />} /><Route path="/register" element={<Register />} />
      <Route path="/donors" element={<Donors />} /><Route path="/requests" element={<Requests />} />
      <Route path="/dashboard" element={user ? <Dashboard /> : <Navigate to="/login" />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes></main><Footer /></div>;
}