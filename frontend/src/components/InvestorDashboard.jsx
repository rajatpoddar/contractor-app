import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { PieChart, Building, IndianRupee, Image as ImageIcon, Activity, ShieldAlert } from 'lucide-react';

const InvestorDashboard = ({ user }) => {
  const [projects, setProjects] = useState([]);
  const [totalInvested, setTotalInvested] = useState(0);
  const [recentLogs, setRecentLogs] = useState([]);

  const API_BASE = `http://${window.location.hostname}:8000`;

  useEffect(() => {
    const fetchPortfolio = async () => {
      if (!user?.id) return;
      
      try {
        // 1. Data Isolation: Sirf is Investor ke assigned projects laao
        const response = await axios.get(`${API_BASE}/users/${user.id}/allocated_projects/`);
        const data = response.data;
        setProjects(data);

        let invested = 0;
        let allLogs = [];

        data.forEach(proj => {
          // 2. Sirf WAHI investment calculate karo jo is specific user (investor) ne di hai
          if (proj.finances) {
            proj.finances.forEach(fin => {
              if (fin.transaction_type === 'Investment' && fin.investor_id === user.id) {
                invested += fin.amount;
              }
            });
          }
          
          // 3. Site ki photos collect karo
          if (proj.logs) {
            const projLogs = proj.logs.map(log => ({ ...log, projectName: proj.name }));
            allLogs = [...allLogs, ...projLogs];
          }
        });

        setTotalInvested(invested);
        
        // Naye updates pehle dikhane ke liye sort karo
        allLogs.sort((a, b) => new Date(b.date) - new Date(a.date));
        setRecentLogs(allLogs.slice(0, 8)); // Top 8 photos

      } catch (error) {
        console.error("Error fetching portfolio:", error);
      }
    };
    fetchPortfolio();
  }, [user]);

  // Agar Investor ko kisi project ka access nahi mila hai
  if (projects.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-xl shadow-sm border border-slate-100 max-w-2xl mx-auto">
        <ShieldAlert size={64} className="text-slate-300 mb-4" />
        <h2 className="text-2xl font-bold text-slate-800 mb-2">No Portfolio Found</h2>
        <p className="text-slate-500 text-center max-w-md">You haven't been assigned to any projects yet. Please contact the Admin to sync your investments.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-3 mb-2">
        <PieChart className="text-purple-600" size={32} />
        <div>
          <h2 className="text-2xl font-bold text-slate-800">My Portfolio Dashboard</h2>
          <p className="text-slate-500 text-sm">Track your exclusive investments and live project progress</p>
        </div>
      </div>

      {/* Top Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-gradient-to-r from-purple-900 to-slate-900 p-6 rounded-xl shadow-md text-white">
          <p className="text-purple-200 text-sm font-medium mb-1">My Total Invested Amount</p>
          <h3 className="text-3xl font-bold flex items-center gap-1">
            <IndianRupee size={28} /> {totalInvested.toLocaleString()}
          </h3>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 flex items-center justify-between">
          <div>
            <p className="text-slate-500 text-sm font-medium mb-1">My Active Projects</p>
            <h3 className="text-3xl font-bold text-slate-800">{projects.length}</h3>
          </div>
          <Building size={40} className="text-slate-200" />
        </div>
      </div>

      {/* Active Projects Transparency */}
      <div>
        <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          <Activity size={20} className="text-blue-600" /> Financial Transparency
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {projects.map(proj => {
            // Total kharcha calculate karna (sabka mila ke taaki progress dikhe)
            const totalExpense = proj.finances 
              ? proj.finances.filter(f => f.transaction_type === 'Expense').reduce((sum, f) => sum + f.amount, 0)
              : 0;
            
            const expensePercentage = proj.total_budget > 0 ? Math.min((totalExpense / proj.total_budget) * 100, 100) : 0;

            return (
              <div key={proj.id} className="bg-white p-5 rounded-xl shadow-sm border border-slate-100">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h4 className="font-bold text-slate-800 text-lg">{proj.name}</h4>
                    <span className="text-xs font-medium px-2 py-1 bg-amber-100 text-amber-700 rounded-full mt-1 inline-block">
                      {proj.status}
                    </span>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Total Project Budget</p>
                    <p className="font-semibold text-slate-800">₹{proj.total_budget.toLocaleString()}</p>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-600">Expenses Logged by Contractor</span>
                    <span className="font-medium text-red-600">₹{totalExpense.toLocaleString()}</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2.5">
                    <div 
                      className="bg-red-500 h-2.5 rounded-full" 
                      style={{ width: `${expensePercentage}%` }}
                    ></div>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-2 text-right">{expensePercentage.toFixed(1)}% of budget utilized</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Site Updates (Photos from Field Staff) */}
      <div>
        <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          <ImageIcon size={20} className="text-emerald-600" /> Live Site Feed
        </h3>
        {recentLogs.length === 0 ? (
          <div className="bg-white p-6 rounded-xl border border-slate-100 text-center text-slate-500">
            No recent photos uploaded by field staff for your projects.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentLogs.map((log, index) => (
              <div key={index} className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden group">
                <div className="h-48 overflow-hidden bg-slate-900 relative">
                  <img 
                    src={log.photo_url} 
                    alt="Site Progress" 
                    className="w-full h-full object-contain group-hover:scale-105 transition duration-500"
                  />
                </div>
                <div className="p-3">
                  <p className="text-xs font-bold text-purple-600 mb-1">{log.projectName}</p>
                  <p className="text-xs text-slate-500 mb-2">{new Date(log.date).toLocaleDateString('en-IN')}</p>
                  <p className="text-sm text-slate-800 line-clamp-2">{log.work_notes}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
};

export default InvestorDashboard;