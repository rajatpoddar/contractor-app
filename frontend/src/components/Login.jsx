import React, { useState } from 'react';
import axios from 'axios';
import { HardHat, LogIn } from 'lucide-react';

const Login = ({ onLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const response = await axios.post(`http://${window.location.hostname}:8000/login/`, {
        email, password
      });
      onLogin(response.data); // User data App.jsx mein bhej do
    } catch (err) {
      setError("Invalid Email or Password");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-slate-100 p-8">
        <div className="flex flex-col items-center gap-2 mb-8">
          <div className="bg-slate-900 p-4 rounded-full">
            <HardHat className="text-yellow-400" size={40} />
          </div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-wide mt-2">BuildMonitor ERP</h1>
          <p className="text-slate-500 text-sm">Sign in to access your dashboard</p>
        </div>

        {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm mb-4 text-center border border-red-100">{error}</div>}

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full border border-slate-300 rounded-lg px-4 py-3 outline-none focus:border-blue-500 bg-slate-50" placeholder="admin@buildmonitor.com" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full border border-slate-300 rounded-lg px-4 py-3 outline-none focus:border-blue-500 bg-slate-50" placeholder="••••••••" />
          </div>
          <button type="submit" className="w-full bg-blue-600 text-white rounded-lg py-3 font-medium hover:bg-blue-700 transition flex items-center justify-center gap-2">
            <LogIn size={20} /> Access Portal
          </button>
        </form>
      </div>
    </div>
  );
};

export default Login;