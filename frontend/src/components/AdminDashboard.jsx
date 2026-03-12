import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Building2, IndianRupee, TrendingDown, Wallet, X, Users, UserPlus, FileText, Printer, UserCog, Activity, Clock, Landmark, ArrowUpCircle, HandCoins, ActivitySquare, MapPin } from 'lucide-react';

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('overview'); 
  const [projects, setProjects] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [users, setUsers] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);
  
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [isWorkerModalOpen, setIsWorkerModalOpen] = useState(false);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [slipModal, setSlipModal] = useState({ isOpen: false, data: null });
  
  const [newProject, setNewProject] = useState({ name: '', total_budget: '' });
  const [newWorker, setNewWorker] = useState({ name: '', role: 'Labour', daily_wage: '', mobile_number: '', address: '' });
  const [allocation, setAllocation] = useState({ worker_id: '', project_id: '' });
  const [userAllocation, setUserAllocation] = useState({ user_id: '', project_id: '' });
  
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'Field Staff', mobile_number: '', address: '', salary_per_month: '', initial_investment: '', project_id: '' });

  const [incomeData, setIncomeData] = useState({ project_id: '', amount: '', description: '' });
  const [repaymentData, setRepaymentData] = useState({ project_id: '', investor_id: '', amount: '', description: '' });

  // DOCKER DEPLOYMENT NOTE: Change port 8000 to 5277 before building frontend
  const API_BASE = `http://${window.location.hostname}:8000`;

  const fetchData = async () => {
    try {
      const projRes = await axios.get(`${API_BASE}/projects/`);
      const fetchedProjects = projRes.data;
      setProjects(fetchedProjects);
      
      const workRes = await axios.get(`${API_BASE}/workers/`);
      const userRes = await axios.get(`${API_BASE}/users/`);
      const payRes = await axios.get(`${API_BASE}/payments/`);
      const allocRes = await axios.get(`${API_BASE}/worker_allocations/`);
      const attRes = await axios.get(`${API_BASE}/attendance/`);
      
      const staffAndInvestors = userRes.data.filter(u => u.role !== 'Admin');
      const allPayments = payRes.data;
      const workerAllocs = allocRes.data;
      const allAttendance = attRes.data;

      const currentMonth = new Date().getMonth();
      const currentYear = new Date().getFullYear();

      // Setup Staff & Investors with Safe Null Checks
      const usersWithProjects = await Promise.all(staffAndInvestors.map(async (u) => {
        try {
          const uProjRes = await axios.get(`${API_BASE}/users/${u.id}/allocated_projects/`);
          
          let advanceTaken = 0;
          let salaryPaidThisMonth = 0;
          
          if(u.role !== 'Investor') {
            const empPayments = allPayments.filter(p => p.payee_type === 'Employee' && p.payee_id === u.id);
            const salaryPayments = empPayments.filter(p => p.reference?.includes('Monthly Salary'));
            
            advanceTaken = empPayments.filter(p => p.reference?.includes('Advance')).reduce((sum, p) => sum + (p.amount || 0), 0);
            const totalSalaryPaid = salaryPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
            advanceTaken = Math.max(0, advanceTaken - totalSalaryPaid); 

            salaryPaidThisMonth = salaryPayments.filter(p => {
              if(!p.date) return false;
              const d = new Date(p.date);
              return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
            }).reduce((sum, p) => sum + (p.amount || 0), 0);
          }

          return { ...u, assignedProjects: uProjRes.data, advanceTaken, salaryPaidThisMonth };
        } catch(e) { return { ...u, assignedProjects: [], advanceTaken: 0, salaryPaidThisMonth: 0 }; }
      }));
      setUsers(usersWithProjects);

      // Setup Workers
      const processedWorkers = workRes.data.map(w => {
        const assignedProjNames = workerAllocs.filter(a => a.worker_id === w.id)
            .map(a => fetchedProjects.find(p => p.id === a.project_id)?.name)
            .filter(Boolean);
        
        const wAtt = allAttendance.filter(a => a.worker_id === w.id);
        const present = wAtt.filter(a => a.status === 'Present').length;
        const half = wAtt.filter(a => a.status === 'Half-Day').length;
        const earned = (present * w.daily_wage) + (half * (w.daily_wage / 2));
        
        const wPayments = allPayments.filter(p => p.payee_type === 'Worker' && p.payee_id === w.id);
        const paid = wPayments.reduce((sum, p) => sum + p.amount, 0);
        
        return { ...w, assignedProjects: assignedProjNames, totalEarned: earned, totalPaid: paid, pendingBalance: earned - paid };
      });
      setWorkers(processedWorkers);

      let logsList = [];
      fetchedProjects.forEach(p => {
        if(p.finances) {
          p.finances.forEach(f => {
            let color = 'text-blue-600 bg-blue-50';
            if(f.transaction_type === 'Expense') color = 'text-red-600 bg-red-50';
            if(f.transaction_type === 'Investment') color = 'text-emerald-600 bg-emerald-50';
            if(f.transaction_type === 'Income') color = 'text-green-600 bg-green-50';
            if(f.transaction_type === 'Repayment') color = 'text-purple-600 bg-purple-50';

            logsList.push({ date: new Date(f.timestamp), type: f.transaction_type, color: color, text: `₹${f.amount.toLocaleString()} ${f.transaction_type} on ${p.name}: ${f.description}` });
          });
        }
        if(p.logs) {
          p.logs.forEach(l => { logsList.push({ date: new Date(l.date), type: 'Site Update', color: 'text-blue-600 bg-blue-50', text: `Site Progress on ${p.name}: ${l.work_notes}` }); });
        }
      });
      logsList.sort((a, b) => b.date - a.date);
      setActivityLogs(logsList);

    } catch (error) { console.error("Error fetching data:", error); }
  };

  useEffect(() => { fetchData(); }, []);

  // --- Handlers ---
  const handleCreateProject = async (e) => { e.preventDefault(); try { await axios.post(`${API_BASE}/users/1/projects/`, { name: newProject.name, total_budget: parseFloat(newProject.total_budget), status: "Planning" }); setIsProjectModalOpen(false); setNewProject({ name: '', total_budget: '' }); fetchData(); } catch (error) { alert("Error saving project!"); } };
  const handleCreateWorker = async (e) => { e.preventDefault(); try { await axios.post(`${API_BASE}/workers/`, { name: newWorker.name, role: newWorker.role, daily_wage: parseFloat(newWorker.daily_wage), mobile_number: newWorker.mobile_number, address: newWorker.address, profile_photo: "https://ui-avatars.com/api/?name=" + newWorker.name }); setIsWorkerModalOpen(false); setNewWorker({ name: '', role: 'Labour', daily_wage: '', mobile_number: '', address: '' }); fetchData(); } catch (error) { alert("Error registering worker!"); } };
  const handleAllocateWorker = async (e) => { e.preventDefault(); if(!allocation.worker_id || !allocation.project_id) return alert("Select both"); try { await axios.post(`${API_BASE}/projects/${allocation.project_id}/allocate/`, { worker_id: parseInt(allocation.worker_id) }); alert("Worker allocated!"); setAllocation({ worker_id: '', project_id: '' }); fetchData(); } catch (error) { alert("Error allocating worker!"); } };
  const handleAllocateUser = async (e) => { e.preventDefault(); if(!userAllocation.user_id || !userAllocation.project_id) return alert("Select both"); try { await axios.post(`${API_BASE}/projects/${userAllocation.project_id}/allocate_user/`, { user_id: parseInt(userAllocation.user_id) }); alert("Access Granted!"); setUserAllocation({ user_id: '', project_id: '' }); fetchData(); } catch (error) { alert("Error granting access!"); } };
  const handleCreateUser = async (e) => { e.preventDefault(); try { const userRes = await axios.post(`${API_BASE}/users/`, { name: newUser.name, email: newUser.email, password: newUser.password, role: newUser.role, mobile_number: newUser.mobile_number, address: newUser.address, salary_per_month: newUser.role === 'Investor' ? 0 : parseFloat(newUser.salary_per_month || 0) }); const createdUserId = userRes.data.id; if (newUser.project_id) { await axios.post(`${API_BASE}/projects/${newUser.project_id}/allocate_user/`, { user_id: createdUserId }); if (newUser.role === 'Investor' && newUser.initial_investment) { await axios.post(`${API_BASE}/projects/${newUser.project_id}/finances/`, { transaction_type: 'Investment', amount: parseFloat(newUser.initial_investment), description: `Initial Investment by ${newUser.name}`, investor_id: createdUserId }); } } setIsUserModalOpen(false); setNewUser({ name: '', email: '', password: '', role: 'Field Staff', mobile_number: '', address: '', salary_per_month: '', initial_investment: '', project_id: '' }); fetchData(); } catch (error) { alert("Error registering user!"); } };
  const handleLogIncome = async (e) => { e.preventDefault(); if(!incomeData.project_id) return alert("Select Project"); try { await axios.post(`${API_BASE}/projects/${incomeData.project_id}/finances/`, { transaction_type: 'Income', amount: parseFloat(incomeData.amount), description: incomeData.description }); alert("Client Income Logged!"); setIncomeData({ project_id: '', amount: '', description: '' }); fetchData(); } catch (error) { alert("Error logging income"); } };
  const handleLogRepayment = async (e) => { e.preventDefault(); if(!repaymentData.project_id || !repaymentData.investor_id) return alert("Select Project and Investor"); try { await axios.post(`${API_BASE}/projects/${repaymentData.project_id}/finances/`, { transaction_type: 'Repayment', amount: parseFloat(repaymentData.amount), description: repaymentData.description, investor_id: parseInt(repaymentData.investor_id) }); alert("Repayment Logged!"); setRepaymentData({ project_id: '', investor_id: '', amount: '', description: '' }); fetchData(); } catch (error) { alert("Error logging repayment"); } };

  const handleGenerateStaffSalary = async (staffMember) => {
    if (staffMember.salaryPaidThisMonth > 0) return alert("This staff member has already been paid their salary for the current month!");
    if(projects.length === 0) return alert("Please create a project first.");
    const billToProject = staffMember.assignedProjects.length > 0 ? staffMember.assignedProjects[0] : projects[0];
    
    const baseSalary = staffMember.salary_per_month || 0;
    const advance = staffMember.advanceTaken || 0;
    const netPayable = baseSalary - advance;
    
    if (netPayable < 0) return alert("This employee has taken more advance than their monthly salary!");

    try {
      const referenceText = `Monthly Salary (Advance Adjusted) - ${new Date().toLocaleString('default', { month: 'long', year: 'numeric' })}`;
      await axios.post(`${API_BASE}/payments/`, { payee_type: "Employee", payee_id: staffMember.id, amount: netPayable, reference: referenceText });
      await axios.post(`${API_BASE}/projects/${billToProject.id}/finances/`, { transaction_type: 'Expense', amount: netPayable, description: `Staff Salary: ${staffMember.name} (${staffMember.role})` });
      
      setSlipModal({ isOpen: true, data: { ...staffMember, baseSalary, advance, netPayable, projectName: billToProject.name, date: new Date().toLocaleDateString('en-IN'), reference: referenceText } });
      fetchData();
    } catch (error) { alert("Error generating salary!"); }
  };

  let totalInvestment = 0; let totalExpenses = 0; let totalIncome = 0; let totalRepayment = 0;
  projects.forEach(proj => {
    if (proj.finances) {
      proj.finances.forEach(fin => {
        if (fin.transaction_type === 'Investment') totalInvestment += fin.amount;
        if (fin.transaction_type === 'Expense') totalExpenses += fin.amount;
        if (fin.transaction_type === 'Income') totalIncome += fin.amount;
        if (fin.transaction_type === 'Repayment') totalRepayment += fin.amount;
      });
    }
  });
  
  const availableBalance = (totalInvestment + totalIncome) - (totalExpenses + totalRepayment);
  const netProfit = totalIncome - totalExpenses;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-2">
        {/* BRAND NAME UPDATED */}
        <h2 className="text-2xl font-bold text-slate-800">PPT Builders Control Panel</h2>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setIsUserModalOpen(true)} className="bg-purple-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-purple-700 flex items-center gap-2"><UserCog size={16} /> Add Staff/Investor</button>
          <button onClick={() => setIsWorkerModalOpen(true)} className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-emerald-700 flex items-center gap-2"><UserPlus size={16} /> Add Worker</button>
          <button onClick={() => setIsProjectModalOpen(true)} className="bg-slate-900 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-slate-800">+ New Project</button>
        </div>
      </div>

      <div className="flex bg-slate-200 p-1 rounded-lg w-fit overflow-x-auto">
        <button onClick={() => setActiveTab('overview')} className={`px-4 py-2 rounded-md font-medium text-sm transition whitespace-nowrap ${activeTab === 'overview' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>Overview</button>
        <button onClick={() => setActiveTab('finance')} className={`px-4 py-2 rounded-md font-medium text-sm transition whitespace-nowrap ${activeTab === 'finance' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>Client Bills & Repayments</button>
        <button onClick={() => setActiveTab('workforce')} className={`px-4 py-2 rounded-md font-medium text-sm transition whitespace-nowrap ${activeTab === 'workforce' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>Projects & Allocate</button>
        <button onClick={() => setActiveTab('staff')} className={`px-4 py-2 rounded-md font-medium text-sm transition whitespace-nowrap ${activeTab === 'staff' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>Staff Payroll</button>
        <button onClick={() => setActiveTab('tracker')} className={`px-4 py-2 rounded-md font-medium text-sm transition whitespace-nowrap ${activeTab === 'tracker' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>Workforce Status</button>
        <button onClick={() => setActiveTab('logs')} className={`px-4 py-2 rounded-md font-medium text-sm transition whitespace-nowrap ${activeTab === 'logs' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>Logs</button>
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-6 animate-fade-in">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 flex items-center gap-4"><div className="p-3 rounded-lg bg-emerald-100 text-emerald-600"><Landmark size={24} /></div><div><p className="text-sm text-slate-500 font-medium">Seed Capital (Investments)</p><h3 className="text-xl font-bold text-slate-800">₹{totalInvestment.toLocaleString()}</h3></div></div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 flex items-center gap-4"><div className="p-3 rounded-lg bg-blue-100 text-blue-600"><ArrowUpCircle size={24} /></div><div><p className="text-sm text-slate-500 font-medium">Client Billed Income</p><h3 className="text-xl font-bold text-slate-800">₹{totalIncome.toLocaleString()}</h3></div></div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 flex items-center gap-4"><div className="p-3 rounded-lg bg-red-100 text-red-600"><TrendingDown size={24} /></div><div><p className="text-sm text-slate-500 font-medium">Total Expenses</p><h3 className="text-xl font-bold text-slate-800">₹{totalExpenses.toLocaleString()}</h3></div></div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 flex items-center gap-4"><div className="p-3 rounded-lg bg-purple-100 text-purple-600"><HandCoins size={24} /></div><div><p className="text-sm text-slate-500 font-medium">Repaid to Investors</p><h3 className="text-xl font-bold text-slate-800">₹{totalRepayment.toLocaleString()}</h3></div></div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-900 p-6 rounded-xl shadow-sm text-white flex items-center justify-between"><div><p className="text-slate-400 font-medium">Available Cash In Hand</p><p className="text-xs text-slate-500 mb-1">(Capital + Income) - (Expenses + Repaid)</p><h3 className="text-3xl font-bold text-emerald-400">₹{availableBalance.toLocaleString()}</h3></div><Wallet size={48} className="text-slate-700" /></div>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex items-center justify-between"><div><p className="text-slate-500 font-bold">Net Company Profit</p><p className="text-xs text-slate-400 mb-1">Client Income - Total Expenses</p><h3 className={`text-3xl font-bold ${netProfit >= 0 ? 'text-blue-600' : 'text-red-600'}`}>₹{netProfit.toLocaleString()}</h3></div><Activity size={48} className={netProfit >= 0 ? 'text-blue-100' : 'text-red-100'} /></div>
          </div>
        </div>
      )}

      {activeTab === 'finance' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6"><h3 className="text-lg font-bold text-blue-700 mb-2 flex items-center gap-2"><ArrowUpCircle size={20}/> Log Client Income</h3><form onSubmit={handleLogIncome} className="space-y-4"><select required value={incomeData.project_id} onChange={(e) => setIncomeData({...incomeData, project_id: e.target.value})} className="w-full border p-2 rounded outline-none bg-slate-50"><option value="">Select Project...</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><input type="number" required value={incomeData.amount} onChange={(e) => setIncomeData({...incomeData, amount: e.target.value})} className="w-full border p-2 rounded outline-none bg-slate-50" placeholder="Amount Received (₹)" /><input type="text" required value={incomeData.description} onChange={(e) => setIncomeData({...incomeData, description: e.target.value})} className="w-full border p-2 rounded outline-none bg-slate-50" placeholder="e.g., 1st Slab Bill Cleared" /><button type="submit" className="w-full bg-blue-600 text-white rounded py-2 font-medium">Record Income</button></form></div>
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6"><h3 className="text-lg font-bold text-purple-700 mb-2 flex items-center gap-2"><HandCoins size={20}/> Repay Investor</h3><form onSubmit={handleLogRepayment} className="space-y-4"><div className="grid grid-cols-2 gap-2"><select required value={repaymentData.project_id} onChange={(e) => setRepaymentData({...repaymentData, project_id: e.target.value})} className="w-full border p-2 rounded outline-none bg-slate-50"><option value="">Project...</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><select required value={repaymentData.investor_id} onChange={(e) => setRepaymentData({...repaymentData, investor_id: e.target.value})} className="w-full border p-2 rounded outline-none bg-slate-50"><option value="">Select Investor...</option>{users.filter(u => u.role === 'Investor').map(inv => <option key={inv.id} value={inv.id}>{inv.name}</option>)}</select></div><input type="number" required value={repaymentData.amount} onChange={(e) => setRepaymentData({...repaymentData, amount: e.target.value})} className="w-full border p-2 rounded outline-none bg-slate-50" placeholder="Total Repayment Amount (₹)" /><input type="text" required value={repaymentData.description} onChange={(e) => setRepaymentData({...repaymentData, description: e.target.value})} className="w-full border p-2 rounded outline-none bg-slate-50" placeholder="e.g., Principal + 10% Profit Share" /><button type="submit" className="w-full bg-purple-600 text-white rounded py-2 font-medium">Process Repayment</button></form></div>
        </div>
      )}

      {activeTab === 'workforce' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in">
          <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden"><div className="p-5 border-b border-slate-100"><h3 className="text-lg font-bold text-slate-800">Active Projects</h3></div><div className="overflow-x-auto"><table className="w-full text-left"><thead className="bg-slate-50 text-slate-500 text-sm"><tr><th className="px-6 py-4">Project Name</th><th className="px-6 py-4">Status</th><th className="px-6 py-4">Budget Limit</th></tr></thead><tbody className="divide-y divide-slate-100 text-sm">{projects.map((p) => (<tr key={p.id} className="hover:bg-slate-50"><td className="px-6 py-4 font-medium text-slate-800">{p.name}</td><td className="px-6 py-4"><span className="px-3 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-700">{p.status}</span></td><td className="px-6 py-4 text-slate-600">₹{p.total_budget.toLocaleString()}</td></tr>))}</tbody></table></div></div>
          <div className="lg:col-span-1 bg-white rounded-xl shadow-sm border border-slate-100 p-5"><h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2"><Users size={20} className="text-blue-600"/> Labour Allocation</h3><form onSubmit={handleAllocateWorker} className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-3"><select value={allocation.worker_id} onChange={(e) => setAllocation({...allocation, worker_id: e.target.value})} className="w-full text-sm border p-2 rounded outline-none"><option value="">Select Worker...</option>{workers.map(w => <option key={w.id} value={w.id}>{w.name} ({w.role})</option>)}</select><select value={allocation.project_id} onChange={(e) => setAllocation({...allocation, project_id: e.target.value})} className="w-full text-sm border p-2 rounded outline-none"><option value="">Select Project...</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><button type="submit" className="w-full bg-blue-600 text-white text-sm py-2 rounded hover:bg-blue-700">Allocate Worker</button></form></div>
        </div>
      )}

      {activeTab === 'staff' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in">
          <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="p-5 border-b border-slate-100"><h3 className="text-lg font-bold text-slate-800">Company Staff Payroll</h3></div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-500 text-sm"><tr><th className="px-6 py-4">Name & Contact</th><th className="px-6 py-4">Base Salary</th><th className="px-6 py-4 text-red-600">Advance Taken</th><th className="px-6 py-4 text-center">Current Month</th></tr></thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {users.length === 0 ? <tr><td colSpan="4" className="text-center py-6 text-slate-500">No staff found.</td></tr> : null}
                  {users.map((u) => u.role !== 'Investor' && (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4">
                        <p className="font-bold text-slate-800">{u.name}</p>
                        <span className="text-[10px] font-bold uppercase bg-blue-100 text-blue-700 px-2 py-0.5 rounded mr-2">{u.role}</span>
                        <span className="text-xs text-slate-500">{u.mobile_number || 'No Contact'}</span>
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-700">₹{(u.salary_per_month || 0).toLocaleString()}</td>
                      <td className="px-6 py-4 font-bold text-red-500">{(u.advanceTaken || 0) > 0 ? `-₹${(u.advanceTaken || 0).toLocaleString()}` : '₹0'}</td>
                      <td className="px-6 py-4 text-center">
                        {u.salaryPaidThisMonth > 0 ? (
                          <span className="px-3 py-1.5 bg-emerald-100 text-emerald-700 rounded text-xs font-bold flex items-center justify-center gap-1 mx-auto"><CheckCircle2 size={14}/> Paid</span>
                        ) : (
                          <button onClick={() => handleGenerateStaffSalary(u)} className="px-3 py-1.5 bg-slate-900 text-white rounded text-xs font-medium hover:bg-slate-800 flex items-center justify-center gap-1 mx-auto"><FileText size={14} /> Generate Slip</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="lg:col-span-1 bg-white rounded-xl shadow-sm border border-slate-100 p-5 flex flex-col"><h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2"><UserCog size={20} className="text-purple-600"/> Grant Extra Access</h3><form onSubmit={handleAllocateUser} className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-3"><select value={userAllocation.user_id} onChange={(e) => setUserAllocation({...userAllocation, user_id: e.target.value})} className="w-full text-sm border p-2 outline-none rounded"><option value="">Select User...</option>{users.map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}</select><select value={userAllocation.project_id} onChange={(e) => setUserAllocation({...userAllocation, project_id: e.target.value})} className="w-full text-sm border p-2 outline-none rounded"><option value="">Select Project...</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><button type="submit" className="w-full bg-purple-600 text-white text-sm py-2 rounded hover:bg-purple-700">Grant Access</button></form></div>
        </div>
      )}

      {activeTab === 'tracker' && (
        <div className="space-y-6 animate-fade-in">
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden"><div className="p-5 border-b border-slate-100 bg-slate-50"><h3 className="text-lg font-bold text-slate-800 flex items-center gap-2"><ActivitySquare size={20} className="text-purple-600"/> Staff Assignment Tracker</h3></div><div className="overflow-x-auto"><table className="w-full text-left"><thead className="bg-slate-800 text-white text-sm"><tr><th className="px-6 py-4">Staff Details</th><th className="px-6 py-4">Assigned Sites</th><th className="px-6 py-4 text-center">Status</th></tr></thead><tbody className="divide-y divide-slate-100 text-sm">{users.filter(u => u.role !== 'Investor').map((u) => (<tr key={u.id} className="hover:bg-slate-50"><td className="px-6 py-4"><p className="font-bold text-slate-800">{u.name} <span className="text-[10px] text-purple-600 bg-purple-100 px-1 rounded ml-1">{u.role}</span></p><p className="text-xs text-slate-500 flex items-center gap-1 mt-1"><MapPin size={12}/> {u.address || 'Address N/A'} | 📞 {u.mobile_number || 'N/A'}</p></td><td className="px-6 py-4"><div className="flex flex-wrap gap-1">{u.assignedProjects.length > 0 ? u.assignedProjects.map(ap => <span key={ap.id} className="bg-slate-200 text-slate-700 text-xs px-2 py-1 rounded">{ap.name}</span>) : <span className="text-xs text-slate-400">None</span>}</div></td><td className="px-6 py-4 text-center">{u.assignedProjects.length === 0 ? <span className="bg-red-100 text-red-600 px-3 py-1 rounded text-xs font-bold">Idle</span> : <span className="bg-emerald-100 text-emerald-700 px-3 py-1 rounded text-xs font-bold">Active</span>}</td></tr>))}</tbody></table></div></div>
          <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden"><div className="p-5 border-b border-slate-100 bg-slate-50"><h3 className="text-lg font-bold text-slate-800 flex items-center gap-2"><ActivitySquare size={20} className="text-blue-600"/> Worker Activity & Dues</h3></div><div className="overflow-x-auto"><table className="w-full text-left"><thead className="bg-slate-800 text-white text-sm"><tr><th className="px-6 py-4">Worker Details</th><th className="px-6 py-4">Assigned Sites</th><th className="px-6 py-4 text-right">Pending Dues</th><th className="px-6 py-4 text-center">Status</th></tr></thead><tbody className="divide-y divide-slate-100 text-sm">{workers.map((w) => (<tr key={w.id} className="hover:bg-slate-50"><td className="px-6 py-4"><div className="flex items-center gap-3"><img src={w.profile_photo} alt="" className="w-10 h-10 rounded-full"/><div><p className="font-bold text-slate-800">{w.name} <span className="text-[10px] text-blue-600 bg-blue-100 px-1 rounded ml-1">{w.role}</span></p><p className="text-xs text-slate-500 mt-1">{w.address || 'Address N/A'} | 📞 {w.mobile_number || 'N/A'}</p></div></div></td><td className="px-6 py-4"><div className="flex flex-wrap gap-1">{w.assignedProjects.length > 0 ? w.assignedProjects.map((pName, i) => <span key={i} className="bg-slate-200 text-slate-700 text-xs px-2 py-1 rounded">{pName}</span>) : <span className="text-xs text-slate-400">None</span>}</div></td><td className="px-6 py-4 text-right"><p className={`font-bold ${w.pendingBalance > 0 ? 'text-red-600' : w.pendingBalance < 0 ? 'text-blue-600' : 'text-emerald-600'}`}>{w.pendingBalance > 0 ? `₹${w.pendingBalance.toLocaleString()}` : w.pendingBalance < 0 ? `Adv: ₹${Math.abs(w.pendingBalance).toLocaleString()}` : 'Cleared'}</p></td><td className="px-6 py-4 text-center">{w.assignedProjects.length === 0 ? <span className="bg-red-100 text-red-600 px-3 py-1 rounded text-xs font-bold">Idle</span> : <span className="bg-emerald-100 text-emerald-700 px-3 py-1 rounded text-xs font-bold">Active</span>}</td></tr>))}</tbody></table></div></div>
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6 animate-fade-in max-w-4xl"><h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2"><Activity size={20} className="text-blue-600"/> Master Activity Log</h3><div className="space-y-4 max-h-[600px] overflow-y-auto pr-4">{activityLogs.length === 0 ? <p className="text-slate-500 text-center py-8">No logs.</p> : null}{activityLogs.map((log, index) => (<div key={index} className="flex gap-4 p-4 rounded-lg border border-slate-100 hover:bg-slate-50"><div className={`mt-1 flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${log.color}`}>{log.type === 'Site Update' ? <FileText size={18} /> : <IndianRupee size={18} />}</div><div><div className="flex items-center gap-2 mb-1"><span className="font-bold text-slate-700 text-sm">{log.type}</span><span className="text-xs text-slate-400 flex items-center gap-1"><Clock size={12}/> {log.date.toLocaleString()}</span></div><p className="text-slate-600 text-sm">{log.text}</p></div></div>))}</div></div>
      )}

      {/* Modals */}
      {isProjectModalOpen && (<div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"><div className="bg-white rounded-xl shadow-lg p-6 w-full max-w-md"><div className="flex justify-between items-center mb-4"><h3 className="text-lg font-bold">Create Project</h3><button onClick={() => setIsProjectModalOpen(false)}><X size={20}/></button></div><form onSubmit={handleCreateProject} className="space-y-4"><input type="text" required value={newProject.name} onChange={(e) => setNewProject({...newProject, name: e.target.value})} className="w-full border p-2 rounded outline-none" placeholder="Project Name" /><input type="number" required value={newProject.total_budget} onChange={(e) => setNewProject({...newProject, total_budget: e.target.value})} className="w-full border p-2 rounded outline-none" placeholder="Budget (₹)" /><button type="submit" className="w-full bg-slate-900 text-white rounded py-2">Save</button></form></div></div>)}
      {isWorkerModalOpen && (<div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"><div className="bg-white rounded-xl shadow-lg p-6 w-full max-w-md"><div className="flex justify-between items-center mb-4"><h3 className="text-lg font-bold">Register Worker</h3><button onClick={() => setIsWorkerModalOpen(false)}><X size={20}/></button></div><form onSubmit={handleCreateWorker} className="space-y-3"><input type="text" required value={newWorker.name} onChange={(e) => setNewWorker({...newWorker, name: e.target.value})} className="w-full border p-2 rounded outline-none" placeholder="Full Name" /><select value={newWorker.role} onChange={(e) => setNewWorker({...newWorker, role: e.target.value})} className="w-full border p-2 rounded outline-none"><option value="Labour">Labour</option><option value="Mason">Mason (Mistri)</option></select><input type="number" required value={newWorker.daily_wage} onChange={(e) => setNewWorker({...newWorker, daily_wage: e.target.value})} className="w-full border p-2 rounded outline-none" placeholder="Daily Wage (₹)" /><input type="text" value={newWorker.mobile_number} onChange={(e) => setNewWorker({...newWorker, mobile_number: e.target.value})} className="w-full border p-2 rounded outline-none" placeholder="Mobile Number" /><textarea rows="2" value={newWorker.address} onChange={(e) => setNewWorker({...newWorker, address: e.target.value})} className="w-full border p-2 rounded outline-none resize-none" placeholder="Permanent Address"></textarea><button type="submit" className="w-full bg-emerald-600 text-white rounded py-2">Register Worker</button></form></div></div>)}
      {isUserModalOpen && (<div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"><div className="bg-white rounded-xl shadow-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto"><div className="flex justify-between items-center mb-4"><h3 className="text-lg font-bold">Register Staff/Investor</h3><button onClick={() => setIsUserModalOpen(false)}><X size={20}/></button></div><form onSubmit={handleCreateUser} className="space-y-3"><div className="grid grid-cols-2 gap-3"><div><label className="text-xs font-bold text-slate-500">Name</label><input type="text" required value={newUser.name} onChange={(e) => setNewUser({...newUser, name: e.target.value})} className="w-full border p-2 rounded text-sm outline-none" placeholder="Name" /></div><div><label className="text-xs font-bold text-slate-500">Role</label><select value={newUser.role} onChange={(e) => setNewUser({...newUser, role: e.target.value})} className="w-full border p-2 rounded text-sm outline-none"><option value="Field Staff">Field Staff</option><option value="Accountant">Accountant</option><option value="Investor">Investor</option></select></div></div><div className="grid grid-cols-2 gap-3"><div><label className="text-xs font-bold text-slate-500">Email</label><input type="email" required value={newUser.email} onChange={(e) => setNewUser({...newUser, email: e.target.value})} className="w-full border p-2 rounded text-sm outline-none" placeholder="Email" /></div><div><label className="text-xs font-bold text-slate-500">Password</label><input type="text" required value={newUser.password} onChange={(e) => setNewUser({...newUser, password: e.target.value})} className="w-full border p-2 rounded text-sm outline-none" placeholder="Password" /></div></div><div className="grid grid-cols-2 gap-3"><div><label className="text-xs font-bold text-slate-500">Mobile</label><input type="text" value={newUser.mobile_number} onChange={(e) => setNewUser({...newUser, mobile_number: e.target.value})} className="w-full border p-2 rounded text-sm outline-none" placeholder="10-digit mobile" /></div>{newUser.role !== 'Investor' && (<div><label className="text-xs font-bold text-slate-500">Salary (₹)</label><input type="number" required value={newUser.salary_per_month} onChange={(e) => setNewUser({...newUser, salary_per_month: e.target.value})} className="w-full border p-2 rounded text-sm outline-none" placeholder="e.g. 25000" /></div>)}</div><div><label className="text-xs font-bold text-slate-500">Address</label><textarea rows="2" value={newUser.address} onChange={(e) => setNewUser({...newUser, address: e.target.value})} className="w-full border p-2 rounded text-sm outline-none resize-none" placeholder="Full Address"></textarea></div><div className="bg-slate-50 p-3 rounded border border-slate-200 mt-2"><p className="text-xs font-bold text-slate-700 mb-2">Assign First Project</p><select value={newUser.project_id} onChange={(e) => setNewUser({...newUser, project_id: e.target.value})} className="w-full border p-2 rounded text-sm outline-none mb-2"><option value="">Select Project...</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>{newUser.role === 'Investor' && newUser.project_id && (<div><label className="text-xs font-bold text-slate-500">Initial Investment (₹)</label><input type="number" value={newUser.initial_investment} onChange={(e) => setNewUser({...newUser, initial_investment: e.target.value})} className="w-full border p-2 rounded text-sm outline-none border-emerald-300" placeholder="e.g. 5000000" /></div>)}</div><button type="submit" className="w-full bg-purple-600 text-white rounded py-2 font-medium mt-2">Create Account</button></form></div></div>)}
      
      {/* Payslip Modal (Safely updated) */}
      {slipModal.isOpen && slipModal.data && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"><div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden"><div className="bg-slate-100 px-6 py-3 flex justify-between items-center border-b no-print"><h3 className="font-bold text-slate-700 flex items-center gap-2"><Printer size={18}/> Employee Payslip</h3><button onClick={() => setSlipModal({ isOpen: false, data: null })} className="text-slate-500 hover:text-red-500"><X size={20}/></button></div><div id="salary-slip" className="p-8 bg-white" style={{ fontFamily: 'monospace' }}><div className="text-center mb-6"><h1 className="text-2xl font-bold text-slate-900 border-b-2 border-slate-900 pb-2 inline-block uppercase">PPT Builders ERP</h1><p className="text-sm text-slate-500 mt-2">Employee Salary Slip</p></div><div className="grid grid-cols-2 gap-4 text-sm border-b border-dashed border-slate-300 pb-4 mb-4"><div><p className="text-slate-500">Receipt No: <span className="font-bold text-slate-800">#EMP-{Math.floor(Math.random() * 10000)}</span></p><p className="text-slate-500">Date: <span className="font-bold text-slate-800">{slipModal.data.date}</span></p></div><div className="text-right"><p className="text-slate-500">Billed To Project: <span className="font-bold text-slate-800">{slipModal.data.projectName}</span></p></div></div><div className="mb-6"><h2 className="text-xl font-bold text-slate-800 uppercase">{slipModal.data.name}</h2><p className="text-slate-600 font-bold">{slipModal.data.role} | 📞 {slipModal.data.mobile_number || 'N/A'}</p><p className="text-slate-500 text-xs mt-1 max-w-xs">{slipModal.data.address || 'Address Not Provided'}</p><p className="text-slate-500 text-sm mt-3 border p-2 rounded bg-slate-50 inline-block">Ref: {slipModal.data.reference}</p></div><table className="w-full mb-6 border-collapse text-sm"><thead><tr className="border-b-2 border-slate-800 text-left"><th className="py-2">Earnings & Deductions</th><th className="py-2 text-right">Amount (₹)</th></tr></thead><tbody className="border-b border-slate-300"><tr><td className="py-2">Base Monthly Salary</td><td className="py-2 text-right font-medium">{(slipModal.data.baseSalary || 0).toLocaleString()}</td></tr><tr><td className="py-2 text-red-500">Less: Advances Taken</td><td className="py-2 text-right text-red-500">-{(slipModal.data.advance || 0).toLocaleString()}</td></tr></tbody></table><div className="flex justify-between items-center bg-slate-100 p-4 rounded border border-slate-300"><span className="font-bold text-slate-700">Net Payable Salary</span><span className="text-2xl font-bold text-emerald-600">₹{(slipModal.data.netPayable || 0).toLocaleString()}</span></div><div className="mt-8 flex justify-between text-xs text-slate-500"><p>Authorized By: _Admin_</p><p>Employee Signature: ______________</p></div></div><div className="p-4 bg-slate-50 border-t flex justify-end gap-3 no-print"><button onClick={() => setSlipModal({ isOpen: false, data: null })} className="px-4 py-2 border rounded font-medium text-slate-600 hover:bg-slate-100">Close</button><button onClick={() => window.print()} className="px-4 py-2 bg-slate-900 text-white rounded font-medium flex items-center gap-2 hover:bg-slate-800"><Printer size={16} /> Print Payslip</button></div></div></div>
      )}
    </div>
  );
};

export default AdminDashboard;