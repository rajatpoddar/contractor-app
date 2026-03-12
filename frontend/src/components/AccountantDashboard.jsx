import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Calculator, ArrowDownCircle, ArrowUpCircle, PlusCircle, IndianRupee, Users, FileText, Printer, CheckCircle2, X, ShieldAlert, Coins } from 'lucide-react';

const AccountantDashboard = ({ user }) => {
  const [activeTab, setActiveTab] = useState('ledger'); // ledger, payroll, advance
  const [projects, setProjects] = useState([]);
  const [investors, setInvestors] = useState([]);
  const [staff, setStaff] = useState([]);
  
  // --- Ledger State ---
  const [selectedProject, setSelectedProject] = useState('');
  const [financeData, setFinanceData] = useState({ transaction_type: 'Expense', amount: '', description: '', investor_id: '' });
  const [recentTransactions, setRecentTransactions] = useState([]);

  // --- Payroll State ---
  const [payrollProject, setPayrollProject] = useState('');
  const [workersPayroll, setWorkersPayroll] = useState([]);
  const [slipModal, setSlipModal] = useState({ isOpen: false, data: null });

  // --- Advance State ---
  const [advanceProject, setAdvanceProject] = useState('');
  const [advanceWorkers, setAdvanceWorkers] = useState([]);
  const [advanceData, setAdvanceData] = useState({ payeeType: 'Worker', payeeId: '', amount: '', reason: '' });

  const API_BASE = `http://${window.location.hostname}:8000`;

  const fetchData = async () => {
    if (!user?.id) return;
    try {
      const projRes = await axios.get(`${API_BASE}/users/${user.id}/allocated_projects/`);
      const fetchedProjects = projRes.data;
      setProjects(fetchedProjects);
      
      if(fetchedProjects.length > 0) {
        if(!selectedProject) setSelectedProject(fetchedProjects[0].id);
        if(!payrollProject) setPayrollProject(fetchedProjects[0].id);
        if(!advanceProject) setAdvanceProject(fetchedProjects[0].id);
      }

      const invRes = await axios.get(`${API_BASE}/users/?role=Investor`);
      setInvestors(invRes.data);
      
      // Fetch Staff for Advance tab
      const usersRes = await axios.get(`${API_BASE}/users/`);
      setStaff(usersRes.data.filter(u => u.role === 'Field Staff' || u.role === 'Accountant'));
      
      const investorMap = {};
      invRes.data.forEach(inv => { investorMap[inv.id] = inv.name; });

      let allTransactions = [];
      fetchedProjects.forEach(proj => {
        if (proj.finances && proj.finances.length > 0) {
          const formattedFinances = proj.finances.map(f => ({ 
            ...f, projectName: proj.name, investorName: f.investor_id ? investorMap[f.investor_id] : null
          }));
          allTransactions = [...allTransactions, ...formattedFinances];
        }
      });
      allTransactions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      setRecentTransactions(allTransactions);

    } catch (error) { console.error("Error fetching data:", error); }
  };

  useEffect(() => { fetchData(); }, [user]);

  // Fetch Workers for the Advance Tab when project changes
  useEffect(() => {
    if(!advanceProject) return;
    axios.get(`${API_BASE}/projects/${advanceProject}/workers/`).then(res => {
      const unique = Array.from(new Set(res.data.map(w => w.id))).map(id => res.data.find(w => w.id === id));
      setAdvanceWorkers(unique);
    }).catch(err => console.error(err));
  }, [advanceProject]);

  // Pending Balance Calculation (Payroll Tab)
  useEffect(() => {
    const fetchPayroll = async () => {
      if (!payrollProject) return;
      try {
        const workersRes = await axios.get(`${API_BASE}/projects/${payrollProject}/workers/`);
        const uniqueWorkers = Array.from(new Set(workersRes.data.map(w => w.id))).map(id => workersRes.data.find(w => w.id === id));
        
        const attendanceRes = await axios.get(`${API_BASE}/projects/${payrollProject}/attendance/`);
        const allAttendance = attendanceRes.data;

        const paymentsRes = await axios.get(`${API_BASE}/payments/`);
        const allPayments = paymentsRes.data.filter(p => p.payee_type === 'Worker');

        const processed = uniqueWorkers.map(worker => {
          const workerAtt = allAttendance.filter(a => a.worker_id === worker.id);
          const present = workerAtt.filter(a => a.status === 'Present').length;
          const half = workerAtt.filter(a => a.status === 'Half-Day').length;
          const absent = workerAtt.filter(a => a.status === 'Absent').length;
          const totalEarned = (present * worker.daily_wage) + (half * (worker.daily_wage / 2));
          
          const workerPayments = allPayments.filter(p => p.payee_id === worker.id);
          const totalPaid = workerPayments.reduce((sum, p) => sum + p.amount, 0);

          const pendingBalance = totalEarned - totalPaid; // NAYA: Agar negative aaya toh matlab Advance liya hua hai
          
          return { ...worker, present, half, absent, totalEarned, totalPaid, pendingBalance, totalDays: workerAtt.length };
        });

        setWorkersPayroll(processed);
      } catch (error) { console.error("Error fetching payroll:", error); }
    };
    if (activeTab === 'payroll') fetchPayroll();
  }, [payrollProject, activeTab]);

  // --- Handlers ---
  const handleAddTransaction = async (e) => {
    e.preventDefault();
    if (!selectedProject) return alert("Please select a project!");
    if (financeData.transaction_type === 'Investment' && !financeData.investor_id) {
      return alert("Please select the Investor who provided these funds.");
    }
    try {
      const payload = {
        transaction_type: financeData.transaction_type, amount: parseFloat(financeData.amount),
        description: financeData.description, investor_id: financeData.transaction_type === 'Investment' ? parseInt(financeData.investor_id) : null
      };
      await axios.post(`${API_BASE}/projects/${selectedProject}/finances/`, payload);
      alert(`${financeData.transaction_type} added successfully!`);
      setFinanceData({ ...financeData, amount: '', description: '', investor_id: '' });
      fetchData();
    } catch (error) { alert("Error adding transaction"); }
  };

  const handleProcessPayment = async (worker) => {
    if (worker.pendingBalance <= 0) return alert("All dues are already cleared! You cannot pay 0 or negative.");
    
    try {
      const referenceText = `Clearance of Pending Dues (Till ${new Date().toLocaleDateString('en-IN')})`;
      await axios.post(`${API_BASE}/payments/`, { payee_type: "Worker", payee_id: worker.id, amount: worker.pendingBalance, reference: referenceText });
      await axios.post(`${API_BASE}/projects/${payrollProject}/finances/`, { transaction_type: 'Expense', amount: worker.pendingBalance, description: `Labour Payment: ${worker.name} (${referenceText})` });

      const projName = projects.find(p => p.id === parseInt(payrollProject))?.name;
      setSlipModal({ isOpen: true, data: { ...worker, paymentMade: worker.pendingBalance, projectName: projName, date: new Date().toLocaleDateString('en-IN') } });
      
      setActiveTab('ledger'); setTimeout(() => setActiveTab('payroll'), 50); fetchData();
    } catch (error) { alert("Error processing payment"); }
  };

  // NAYA: Handle Issue Advance
  const handleIssueAdvance = async (e) => {
    e.preventDefault();
    if(!advanceData.payeeId) return alert("Please select a person to give advance!");
    
    try {
      const isWorker = advanceData.payeeType === 'Worker';
      const personName = isWorker 
        ? advanceWorkers.find(w => w.id === parseInt(advanceData.payeeId))?.name 
        : staff.find(s => s.id === parseInt(advanceData.payeeId))?.name;

      const referenceText = `Advance Payment: ${advanceData.reason}`;

      // 1. Record the Payment
      await axios.post(`${API_BASE}/payments/`, {
        payee_type: isWorker ? 'Worker' : 'Employee',
        payee_id: parseInt(advanceData.payeeId),
        amount: parseFloat(advanceData.amount),
        reference: referenceText
      });

      // 2. Add it as an Expense to the Project Ledger
      await axios.post(`${API_BASE}/projects/${advanceProject}/finances/`, {
        transaction_type: 'Expense',
        amount: parseFloat(advanceData.amount),
        description: `Advance Issued to ${personName} (${advanceData.payeeType}) - ${advanceData.reason}`
      });

      alert("Advance issued successfully!");
      setAdvanceData({ ...advanceData, amount: '', reason: '', payeeId: '' });
      fetchData();
    } catch (error) { alert("Error issuing advance."); }
  };

  if (projects.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-xl shadow-sm border border-slate-100 max-w-2xl mx-auto">
        <ShieldAlert size={64} className="text-slate-300 mb-4" />
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Access Denied</h2>
        <p className="text-slate-500 text-center max-w-md">You haven't been granted financial access to any projects. Contact Admin.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3"><Calculator className="text-emerald-600" size={32} /><div><h2 className="text-2xl font-bold text-slate-800">Finance & Payroll Desk</h2><p className="text-slate-500 text-sm">Manage ledgers for your assigned projects</p></div></div>
        <div className="flex bg-slate-200 p-1 rounded-lg w-fit overflow-x-auto">
          <button onClick={() => setActiveTab('ledger')} className={`px-4 py-2 rounded-md font-medium text-sm transition whitespace-nowrap ${activeTab === 'ledger' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>General Ledger</button>
          <button onClick={() => setActiveTab('advance')} className={`px-4 py-2 rounded-md font-medium text-sm transition whitespace-nowrap ${activeTab === 'advance' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>Issue Advance</button>
          <button onClick={() => setActiveTab('payroll')} className={`px-4 py-2 rounded-md font-medium text-sm transition whitespace-nowrap ${activeTab === 'payroll' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}>Attendance & Payroll</button>
        </div>
      </div>

      {/* ================= LEDGER TAB ================= */}
      {activeTab === 'ledger' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in">
          <div className="lg:col-span-1 bg-white p-6 rounded-xl shadow-sm border border-slate-100 h-fit">
            <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2"><PlusCircle size={20} className="text-blue-600" /> New Entry</h3>
            <form onSubmit={handleAddTransaction} className="space-y-4">
              <div><label className="block text-sm font-medium text-slate-700 mb-1">Project</label><select required value={selectedProject} onChange={(e) => setSelectedProject(e.target.value)} className="w-full border rounded-lg px-3 py-2 outline-none bg-slate-50">{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
              <div><label className="block text-sm font-medium text-slate-700 mb-1">Type</label><div className="flex gap-4"><label className="flex items-center gap-2 cursor-pointer"><input type="radio" name="type" value="Expense" checked={financeData.transaction_type === 'Expense'} onChange={(e) => setFinanceData({...financeData, transaction_type: e.target.value})} className="accent-red-500" /><span className="text-sm font-medium text-red-600">Expense</span></label><label className="flex items-center gap-2 cursor-pointer"><input type="radio" name="type" value="Investment" checked={financeData.transaction_type === 'Investment'} onChange={(e) => setFinanceData({...financeData, transaction_type: e.target.value})} className="accent-emerald-500" /><span className="text-sm font-medium text-emerald-600">Investment</span></label></div></div>
              {financeData.transaction_type === 'Investment' && (
                <div className="bg-emerald-50 p-3 rounded-lg border border-emerald-100"><label className="block text-xs font-bold text-emerald-700 mb-1">Select Investor / Source</label><select required value={financeData.investor_id} onChange={(e) => setFinanceData({...financeData, investor_id: e.target.value})} className="w-full border border-emerald-200 rounded px-2 py-1.5 outline-none text-sm"><option value="">Select an Investor...</option>{investors.map(inv => <option key={inv.id} value={inv.id}>{inv.name}</option>)}</select></div>
              )}
              <div><label className="block text-sm font-medium text-slate-700 mb-1">Amount (₹)</label><input type="number" required min="1" value={financeData.amount} onChange={(e) => setFinanceData({...financeData, amount: e.target.value})} className="w-full border rounded-lg px-3 py-2 outline-none bg-slate-50" placeholder="e.g. 50000" /></div>
              <div><label className="block text-sm font-medium text-slate-700 mb-1">Description</label><input type="text" required value={financeData.description} onChange={(e) => setFinanceData({...financeData, description: e.target.value})} className="w-full border rounded-lg px-3 py-2 outline-none bg-slate-50" placeholder="Cement bill, etc." /></div>
              <button type="submit" className="w-full bg-slate-900 text-white rounded-lg py-3 font-medium hover:bg-slate-800">Save Record</button>
            </form>
          </div>
          <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="p-6 border-b border-slate-100"><h3 className="text-lg font-bold text-slate-800">Recent Transactions</h3></div>
            <div className="overflow-x-auto max-h-[500px] overflow-y-auto"><table className="w-full text-left"><thead className="bg-slate-50 text-slate-500 text-sm sticky top-0"><tr><th className="px-6 py-4">Date</th><th className="px-6 py-4">Project</th><th className="px-6 py-4">Details</th><th className="px-6 py-4 text-right">Amount</th></tr></thead><tbody className="divide-y divide-slate-100 text-sm">
                  {recentTransactions.length === 0 ? <tr><td colSpan="4" className="text-center py-8 text-slate-500">No transactions recorded.</td></tr> : null}
                  {recentTransactions.map((tx, index) => (
                    <tr key={index} className="hover:bg-slate-50"><td className="px-6 py-4 text-slate-500 whitespace-nowrap">{new Date(tx.timestamp).toLocaleDateString()}</td><td className="px-6 py-4 font-medium text-slate-800">{tx.projectName}</td><td className="px-6 py-4 text-slate-600">{tx.description}{tx.investorName && (<span className="block mt-1 text-[10px] font-bold uppercase bg-purple-100 text-purple-700 px-2 py-0.5 rounded w-fit">Funded By: {tx.investorName}</span>)}</td><td className="px-6 py-4 text-right font-bold flex justify-end">{tx.transaction_type === 'Investment' ? <span className="text-emerald-600 flex items-center gap-1"><ArrowUpCircle size={16}/> +₹{tx.amount.toLocaleString()}</span> : <span className="text-red-600 flex items-center gap-1"><ArrowDownCircle size={16}/> -₹{tx.amount.toLocaleString()}</span>}</td></tr>
                  ))}
            </tbody></table></div>
          </div>
        </div>
      )}

      {/* ================= NAYA TAB: ISSUE ADVANCE ================= */}
      {activeTab === 'advance' && (
        <div className="max-w-2xl mx-auto bg-white p-8 rounded-xl shadow-sm border border-slate-100 animate-fade-in">
          <div className="flex items-center gap-3 mb-6 border-b pb-4">
            <Coins className="text-amber-500" size={32} />
            <div>
              <h3 className="text-xl font-bold text-slate-800">Issue Advance Payment</h3>
              <p className="text-slate-500 text-sm">Record advances given to workers or staff</p>
            </div>
          </div>

          <form onSubmit={handleIssueAdvance} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Bill this expense to Project:</label>
              <select value={advanceProject} onChange={(e) => setAdvanceProject(e.target.value)} className="w-full border rounded-lg px-3 py-2 outline-none bg-slate-50 font-medium">
                {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>

            <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Who is receiving the advance?</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer"><input type="radio" name="payeeType" value="Worker" checked={advanceData.payeeType === 'Worker'} onChange={(e) => setAdvanceData({...advanceData, payeeType: e.target.value, payeeId: ''})} className="accent-blue-600" /><span className="text-sm font-medium text-slate-800">Site Worker (Labour/Mason)</span></label>
                  <label className="flex items-center gap-2 cursor-pointer"><input type="radio" name="payeeType" value="Employee" checked={advanceData.payeeType === 'Employee'} onChange={(e) => setAdvanceData({...advanceData, payeeType: e.target.value, payeeId: ''})} className="accent-purple-600" /><span className="text-sm font-medium text-slate-800">Company Staff</span></label>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Select Person</label>
                <select required value={advanceData.payeeId} onChange={(e) => setAdvanceData({...advanceData, payeeId: e.target.value})} className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none">
                  <option value="">-- Select --</option>
                  {advanceData.payeeType === 'Worker' 
                    ? advanceWorkers.map(w => <option key={w.id} value={w.id}>{w.name} ({w.role})</option>)
                    : staff.map(s => <option key={s.id} value={s.id}>{s.name} ({s.role})</option>)
                  }
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Advance Amount (₹)</label>
                <input type="number" required min="1" value={advanceData.amount} onChange={(e) => setAdvanceData({...advanceData, amount: e.target.value})} className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none" placeholder="e.g. 2000" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Reason / Note</label>
                <input type="text" required value={advanceData.reason} onChange={(e) => setAdvanceData({...advanceData, reason: e.target.value})} className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none" placeholder="Ration, Petrol, etc." />
              </div>
            </div>

            <button type="submit" className="w-full bg-amber-500 text-white rounded-lg py-3 font-bold hover:bg-amber-600 shadow-sm transition">Record Advance Payment</button>
          </form>
        </div>
      )}

      {/* ================= PAYROLL TAB ================= */}
      {activeTab === 'payroll' && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-6 animate-fade-in">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2"><Users size={20} className="text-blue-600" /> Worker Payment Status</h3>
            <select value={payrollProject} onChange={(e) => setPayrollProject(e.target.value)} className="border border-slate-300 rounded-lg px-4 py-2 outline-none bg-slate-50 font-medium cursor-pointer">
              {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>

          <div className="overflow-x-auto border rounded-xl">
            <table className="w-full text-left">
              <thead className="bg-slate-800 text-white text-sm">
                <tr><th className="px-6 py-4">Worker Profile</th><th className="px-6 py-4 text-center">Attendance</th><th className="px-6 py-4 text-right">Total Earned</th><th className="px-6 py-4 text-right">Already Paid</th><th className="px-6 py-4 text-right">Pending Due</th><th className="px-6 py-4 text-center">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {workersPayroll.length === 0 ? <tr><td colSpan="6" className="text-center py-8 text-slate-500">No attendance data found. Field staff needs to lock attendance first.</td></tr> : null}
                {workersPayroll.map((worker) => (
                  <tr key={worker.id} className={`hover:bg-slate-50 ${worker.pendingBalance === 0 && worker.totalEarned > 0 ? 'bg-emerald-50/50' : worker.pendingBalance < 0 ? 'bg-blue-50/50' : ''}`}>
                    <td className="px-6 py-4"><div className="flex items-center gap-3"><img src={worker.profile_photo} alt="" className="w-10 h-10 rounded-full" /><div><p className="font-bold text-slate-800">{worker.name}</p><p className="text-xs text-slate-500">{worker.role} • ₹{worker.daily_wage}/day</p></div></div></td>
                    <td className="px-6 py-4 text-center"><div className="flex flex-col items-center gap-1 text-xs font-bold"><span className="text-slate-500">{worker.totalDays} Days Logged</span><div className="flex gap-1"><span className="bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded">P:{worker.present}</span><span className="bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded">H:{worker.half}</span></div></div></td>
                    <td className="px-6 py-4 text-right font-medium text-slate-600">₹{worker.totalEarned.toLocaleString()}</td>
                    <td className="px-6 py-4 text-right font-medium text-emerald-600">₹{worker.totalPaid.toLocaleString()}</td>
                    <td className="px-6 py-4 text-right">
                      {/* NAYA: Agar Advance zyada liya hai toh Negative (Blue) dikhayega */}
                      <p className={`text-lg font-bold ${worker.pendingBalance > 0 ? 'text-red-600' : worker.pendingBalance < 0 ? 'text-blue-600' : 'text-slate-400'}`}>
                        ₹{Math.abs(worker.pendingBalance).toLocaleString()}
                      </p>
                      {worker.pendingBalance < 0 && <span className="text-[10px] font-bold text-white bg-blue-500 px-1.5 py-0.5 rounded mt-1 inline-block">Advance Taken</span>}
                    </td>
                    <td className="px-6 py-4 text-center">
                      {worker.pendingBalance > 0 ? (
                        <button onClick={() => handleProcessPayment(worker)} className="px-4 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded text-xs font-bold transition flex items-center gap-1 mx-auto shadow-sm"><FileText size={14}/> Pay Dues</button>
                      ) : worker.totalEarned > 0 || worker.totalPaid > 0 ? (
                        <span className="px-4 py-2 bg-emerald-100 text-emerald-700 rounded text-xs font-bold flex items-center justify-center gap-1 w-fit mx-auto"><CheckCircle2 size={14}/> Cleared</span>
                      ) : (
                        <span className="text-xs text-slate-400 font-medium">No Work</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= SALARY SLIP MODAL ================= */}
      {slipModal.isOpen && slipModal.data && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="bg-slate-100 px-6 py-3 flex justify-between items-center border-b no-print">
              <h3 className="font-bold text-slate-700 flex items-center gap-2"><Printer size={18}/> Payment Receipt</h3>
              <button onClick={() => setSlipModal({ isOpen: false, data: null })} className="text-slate-500 hover:text-red-500"><X size={20}/></button>
            </div>
            <div id="salary-slip" className="p-8 bg-white" style={{ fontFamily: 'monospace' }}>
              <div className="text-center mb-6">
                <h1 className="text-2xl font-bold text-slate-900 border-b-2 border-slate-900 pb-2 inline-block uppercase">BuildMonitor Constructions</h1>
                <p className="text-sm text-slate-500 mt-2">Dues Clearance Receipt</p>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm border-b border-dashed border-slate-300 pb-4 mb-4">
                <div><p className="text-slate-500">Receipt No: <span className="font-bold text-slate-800">#PAY-{Math.floor(Math.random() * 10000)}</span></p><p className="text-slate-500">Date: <span className="font-bold text-slate-800">{slipModal.data.date}</span></p></div>
                <div className="text-right"><p className="text-slate-500">Project: <span className="font-bold text-slate-800">{slipModal.data.projectName}</span></p></div>
              </div>
              <div className="mb-6 flex items-center gap-4">
                <img src={slipModal.data.profile_photo} alt="" className="w-16 h-16 rounded border border-slate-200" />
                <div><h2 className="text-xl font-bold text-slate-800 uppercase">{slipModal.data.name}</h2><p className="text-slate-600">{slipModal.data.role} | Daily Wage: ₹{slipModal.data.daily_wage}</p></div>
              </div>
              
              <table className="w-full mb-6 border-collapse text-sm">
                <thead><tr className="border-b-2 border-slate-800 text-left"><th className="py-2">Account Details</th><th className="py-2 text-right">Amount (₹)</th></tr></thead>
                <tbody className="border-b border-slate-300">
                  <tr><td className="py-2">Total Earned (Till Date)</td><td className="py-2 text-right font-medium">{slipModal.data.totalEarned.toLocaleString()}</td></tr>
                  {/* NAYA: Advance and Previously paid amounts explicitly shown */}
                  <tr><td className="py-2 text-slate-500">Advance & Previously Paid</td><td className="py-2 text-right text-slate-500">-{slipModal.data.totalPaid.toLocaleString()}</td></tr>
                </tbody>
              </table>
              <div className="flex justify-between items-center bg-emerald-50 p-4 rounded border border-emerald-200">
                <span className="font-bold text-emerald-800">Current Payment Cleared</span>
                <span className="text-2xl font-bold text-emerald-600">₹{slipModal.data.paymentMade.toLocaleString()}</span>
              </div>
              <div className="mt-8 flex justify-between text-xs text-slate-500"><p>Accountant Signature: ______________</p><p>Worker Signature/Thumb: ______________</p></div>
            </div>
            <div className="p-4 bg-slate-50 border-t flex justify-end gap-3 no-print">
              <button onClick={() => setSlipModal({ isOpen: false, data: null })} className="px-4 py-2 border rounded font-medium text-slate-600 hover:bg-slate-100">Close</button>
              <button onClick={() => window.print()} className="px-4 py-2 bg-slate-900 text-white rounded font-medium flex items-center gap-2 hover:bg-slate-800"><Printer size={16} /> Print Document</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountantDashboard;