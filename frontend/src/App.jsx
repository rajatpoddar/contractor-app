import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { HardHat, UserCircle, LogOut } from 'lucide-react';
import AdminDashboard from './components/AdminDashboard';
import InvestorDashboard from './components/InvestorDashboard';
import AccountantDashboard from './components/AccountantDashboard';
import FieldStaffDashboard from './components/FieldStaffDashboard';
import Login from './components/Login';

function App() {
  const [user, setUser] = useState(null);

  // Check if user is already logged in (from localStorage)
  useEffect(() => {
    const loggedInUser = localStorage.getItem('buildmonitor_user');
    if (loggedInUser) {
      setUser(JSON.parse(loggedInUser));
    }
  }, []);

  const handleLogin = (userData) => {
    setUser(userData);
    localStorage.setItem('buildmonitor_user', JSON.stringify(userData));
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem('buildmonitor_user');
  };

  // Agar user logged in nahi hai, toh seedha Login dikhao
  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <Router>
      <div className="min-h-screen bg-slate-50 font-sans pb-10">
        <nav className="bg-slate-900 text-white p-4 shadow-md sticky top-0 z-10">
          <div className="container mx-auto flex justify-between items-center max-w-6xl">
            <div className="flex items-center gap-2">
              <HardHat className="text-yellow-400" size={28} />
              <h1 className="text-xl font-bold tracking-wide">BuildMonitor</h1>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 bg-slate-800 px-4 py-1.5 rounded-full text-sm">
                <UserCircle size={18} className="text-slate-300" />
                <span className="font-medium">{user.name} ({user.role})</span>
              </div>
              <button onClick={handleLogout} className="text-red-400 hover:text-red-300 transition flex items-center gap-1 text-sm font-medium">
                <LogOut size={16} /> Logout
              </button>
            </div>
          </div>
        </nav>

        <main className="container mx-auto p-4 mt-6 max-w-6xl">
          <Routes>
            {user.role === 'Admin' && <Route path="/" element={<AdminDashboard user={user} />} />}
            {user.role === 'Investor' && <Route path="/" element={<InvestorDashboard user={user} />} />}
            {user.role === 'Accountant' && <Route path="/" element={<AccountantDashboard user={user} />} />}
            {user.role === 'Field Staff' && <Route path="/" element={<FieldStaffDashboard user={user} />} />}
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;