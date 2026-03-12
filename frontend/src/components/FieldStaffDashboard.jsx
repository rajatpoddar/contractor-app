import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Camera, CheckCircle2, FileText, Send, ClipboardCheck, UserCheck, Calendar, MapPin, Phone, Sun, Sunset, Sunrise, AlertCircle } from 'lucide-react';

const FieldStaffDashboard = ({ user }) => {
  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState('');
  
  const [dailyLog, setDailyLog] = useState({ work_notes: '', photo_url: '' });
  const [isCapturing, setIsCapturing] = useState(false);

  const [allocatedWorkers, setAllocatedWorkers] = useState([]);
  const [attendanceData, setAttendanceData] = useState({});
  
  // NAYE STATES: Advanced features ke liye
  const [isAttendanceSubmitted, setIsAttendanceSubmitted] = useState(false);
  const [projectAccountant, setProjectAccountant] = useState(null);
  const [activePhase, setActivePhase] = useState('Morning'); // Morning, Afternoon, Evening
  const [todayLogs, setTodayLogs] = useState({ Morning: null, Afternoon: null, Evening: null });
  const [refreshTrigger, setRefreshTrigger] = useState(0); // For forcing re-fetch

  const API_BASE = `http://${window.location.hostname}:8000`;
  const todayStr = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format

  // 1. Fetch Allocated Projects
  useEffect(() => {
    const fetchAllocatedProjects = async () => {
      try {
        const response = await axios.get(`${API_BASE}/users/${user.id}/allocated_projects/`);
        setProjects(response.data);
        if(response.data.length > 0 && !selectedProject) {
          setSelectedProject(response.data[0].id);
        }
      } catch (error) { console.error("Error fetching projects:", error); }
    };
    if (user?.id) fetchAllocatedProjects();
  }, [user]);

  // 2. Fetch Project Details: Attendance status, Workers, Accountant, and Today's 3 Logs
  useEffect(() => {
    const fetchProjectDetails = async () => {
      if (!selectedProject) return;
      try {
        // A. Check if Attendance is already submitted today
        const attRes = await axios.get(`${API_BASE}/projects/${selectedProject}/attendance/`);
        const todayAttendance = attRes.data.filter(a => a.date === todayStr);
        setIsAttendanceSubmitted(todayAttendance.length > 0);

        // B. Fetch Workers (if attendance not submitted)
        if (todayAttendance.length === 0) {
          const workersRes = await axios.get(`${API_BASE}/projects/${selectedProject}/workers/`);
          const uniqueWorkers = Array.from(new Set(workersRes.data.map(w => w.id))).map(id => workersRes.data.find(w => w.id === id));
          setAllocatedWorkers(uniqueWorkers);
          const initialAttendance = {};
          uniqueWorkers.forEach(w => initialAttendance[w.id] = 'Present');
          setAttendanceData(initialAttendance);
        }

        // C. Find the assigned Accountant for this project (For Contact Info)
        const usersRes = await axios.get(`${API_BASE}/users/?role=Accountant`);
        let foundAccountant = null;
        for (let acc of usersRes.data) {
          const allocRes = await axios.get(`${API_BASE}/users/${acc.id}/allocated_projects/`);
          if (allocRes.data.some(p => p.id === parseInt(selectedProject))) {
            foundAccountant = acc;
            break;
          }
        }
        setProjectAccountant(foundAccountant);

        // D. Fetch Logs and categorize into Morning, Afternoon, Evening
        const projRes = await axios.get(`${API_BASE}/projects/`);
        const currentProj = projRes.data.find(p => p.id === parseInt(selectedProject));
        const tLogs = { Morning: null, Afternoon: null, Evening: null };
        
        if (currentProj && currentProj.logs) {
          currentProj.logs.forEach(log => {
            const logDateStr = new Date(log.date).toISOString().split('T')[0];
            if (logDateStr === todayStr) {
              if (log.work_notes.includes('[Morning]')) tLogs.Morning = log;
              if (log.work_notes.includes('[Afternoon]')) tLogs.Afternoon = log;
              if (log.work_notes.includes('[Evening]')) tLogs.Evening = log;
            }
          });
        }
        setTodayLogs(tLogs);
        
        // Auto-set the next available phase
        if (!tLogs.Morning) setActivePhase('Morning');
        else if (!tLogs.Afternoon) setActivePhase('Afternoon');
        else if (!tLogs.Evening) setActivePhase('Evening');

      } catch (error) { console.error("Error fetching project details:", error); }
    };
    fetchProjectDetails();
  }, [selectedProject, refreshTrigger]);

  // --- Image Capture with Auto Watermark ---
  const handleImageCapture = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setIsCapturing(true);
    const projName = projects.find(p => p.id === parseInt(selectedProject))?.name || "Project";
    const dateTimeStr = new Date().toLocaleString('en-IN');

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => processImage(file, projName, dateTimeStr, `Lat: ${position.coords.latitude.toFixed(6)}, Lng: ${position.coords.longitude.toFixed(6)}`),
        () => processImage(file, projName, dateTimeStr, "Location: Not Available")
      );
    } else {
      processImage(file, projName, dateTimeStr, "Location: Not Supported");
    }
  };

  const processImage = (file, projName, dateTimeStr, locationStr) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const maxWidth = 1200;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        // Advanced Watermark Design
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, canvas.height - 140, canvas.width, 140);
        ctx.fillStyle = '#FFD700'; // Yellow Phase Tag
        ctx.font = 'bold 26px Arial';
        ctx.fillText(`[${activePhase} Update]`, 20, canvas.height - 100);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 22px Arial';
        ctx.fillText(`Project: ${projName}`, 260, canvas.height - 100);
        ctx.font = '20px Arial';
        ctx.fillText(`Time: ${dateTimeStr}`, 20, canvas.height - 60);
        ctx.fillText(`Uploaded By: ${user.name}`, 20, canvas.height - 25);
        ctx.fillStyle = '#4ade80'; // Green Location
        ctx.fillText(locationStr, canvas.width - 350, canvas.height - 25);

        setDailyLog({ ...dailyLog, photo_url: canvas.toDataURL('image/jpeg', 0.8) });
        setIsCapturing(false);
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitLog = async (e) => {
    e.preventDefault();
    if (!selectedProject || !dailyLog.photo_url) return alert("Select project and capture photo!");
    
    try {
      // Smartly tag the notes with the phase
      const taggedNotes = `[${activePhase}] ${dailyLog.work_notes}`;
      await axios.post(`${API_BASE}/projects/${selectedProject}/logs/`, {
        work_notes: taggedNotes, photo_url: dailyLog.photo_url
      });
      setDailyLog({ work_notes: '', photo_url: '' });
      setRefreshTrigger(prev => prev + 1); // Refresh data
      alert(`${activePhase} Log submitted!`);
    } catch (error) { alert("Error submitting log"); }
  };

  const handleSubmitAttendance = async (e) => {
    e.preventDefault();
    if (allocatedWorkers.length === 0) return alert("No workers allocated!");

    try {
      const promises = Object.entries(attendanceData).map(([workerId, status]) => {
        return axios.post(`${API_BASE}/projects/${selectedProject}/attendance/`, {
          worker_id: parseInt(workerId), status: status, date: todayStr
        });
      });
      await Promise.all(promises);
      setRefreshTrigger(prev => prev + 1); // Refresh to show success screen
    } catch (error) { alert("Error saving attendance!"); }
  };

  if (projects.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-xl shadow-sm border border-slate-100 max-w-2xl mx-auto">
        <Calendar size={64} className="text-slate-300 mb-4" />
        <h2 className="text-2xl font-bold text-slate-800 mb-2">No Projects Assigned</h2>
        <p className="text-slate-500 text-center max-w-md">Contact Admin for site allocation.</p>
      </div>
    );
  }

  // Helper component to render a phase timeline card
  const PhaseCard = ({ phase, logData, icon: Icon, color }) => (
    <div className={`p-4 rounded-xl border-2 transition-all ${logData ? 'border-emerald-200 bg-emerald-50' : activePhase === phase ? `border-${color}-500 bg-white shadow-md` : 'border-slate-100 bg-slate-50 opacity-60'}`}>
      <div className="flex justify-between items-center mb-3">
        <h4 className={`font-bold flex items-center gap-2 ${logData ? 'text-emerald-700' : `text-${color}-600`}`}>
          <Icon size={20} /> {phase} Shift
        </h4>
        {logData && <CheckCircle2 size={20} className="text-emerald-500" />}
      </div>
      
      {logData ? (
        <div className="mt-2">
          <img src={logData.photo_url} alt={phase} className="w-full h-32 object-cover rounded-lg border border-emerald-200 mb-2" />
          <p className="text-xs text-slate-600 font-medium line-clamp-2">{logData.work_notes.replace(`[${phase}] `, '')}</p>
        </div>
      ) : activePhase === phase ? (
        <p className="text-sm text-slate-500">Fill the form below to submit {phase} update.</p>
      ) : (
        <p className="text-xs text-slate-400">Pending...</p>
      )}
    </div>
  );

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      
      {/* Top Bar */}
      <div className="bg-slate-900 p-4 rounded-xl shadow-md flex items-center justify-between text-white">
        <div className="flex items-center gap-2">
          <MapPin size={20} className="text-yellow-400" />
          <span className="font-medium text-lg">My Work Site</span>
        </div>
        <select value={selectedProject} onChange={(e) => setSelectedProject(e.target.value)} className="bg-slate-800 border border-slate-700 rounded-lg px-4 py-2 outline-none focus:border-blue-500 font-medium cursor-pointer">
          {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* ================= LEFT SIDE: SMART ATTENDANCE ================= */}
        <div className="h-fit">
          {!isAttendanceSubmitted ? (
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
              <div className="p-5 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2"><ClipboardCheck className="text-blue-600" size={24} /> Register Attendance</h2>
                <span className="text-sm font-bold text-slate-500 bg-white px-3 py-1 rounded-md shadow-sm border">{new Date().toLocaleDateString('en-IN')}</span>
              </div>
              <div className="p-5">
                {allocatedWorkers.length === 0 ? (
                  <div className="text-center py-8 text-slate-500"><UserCheck size={40} className="mx-auto mb-2 opacity-50" /><p>No workers allocated to this project.</p></div>
                ) : (
                  <form onSubmit={handleSubmitAttendance}>
                    <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 mb-4">
                      {allocatedWorkers.map(w => (
                        <div key={w.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-lg border border-slate-100 bg-slate-50 gap-3">
                          <div className="flex items-center gap-3"><img src={w.profile_photo} alt="" className="w-10 h-10 rounded-full" /><div><p className="font-bold text-slate-800 text-sm">{w.name}</p><p className="text-xs text-slate-500 font-medium">{w.role}</p></div></div>
                          <div className="flex bg-white rounded-lg border border-slate-200 overflow-hidden text-sm w-full sm:w-auto">
                            <label className={`flex-1 sm:flex-none px-3 py-1.5 text-center cursor-pointer font-medium transition ${attendanceData[w.id] === 'Present' ? 'bg-emerald-500 text-white' : 'text-slate-600'}`}><input type="radio" className="hidden" value="Present" checked={attendanceData[w.id] === 'Present'} onChange={() => setAttendanceData({...attendanceData, [w.id]: 'Present'})} /> P</label>
                            <label className={`flex-1 sm:flex-none px-3 py-1.5 text-center cursor-pointer border-l border-r border-slate-200 font-medium transition ${attendanceData[w.id] === 'Half-Day' ? 'bg-amber-500 text-white' : 'text-slate-600'}`}><input type="radio" className="hidden" value="Half-Day" checked={attendanceData[w.id] === 'Half-Day'} onChange={() => setAttendanceData({...attendanceData, [w.id]: 'Half-Day'})} /> H</label>
                            <label className={`flex-1 sm:flex-none px-3 py-1.5 text-center cursor-pointer font-medium transition ${attendanceData[w.id] === 'Absent' ? 'bg-red-500 text-white' : 'text-slate-600'}`}><input type="radio" className="hidden" value="Absent" checked={attendanceData[w.id] === 'Absent'} onChange={() => setAttendanceData({...attendanceData, [w.id]: 'Absent'})} /> A</label>
                          </div>
                        </div>
                      ))}
                    </div>
                    <button type="submit" className="w-full bg-blue-600 text-white rounded-lg py-3 font-medium hover:bg-blue-700 flex items-center justify-center gap-2"><CheckCircle2 size={18} /> Lock Today's Attendance</button>
                  </form>
                )}
              </div>
            </div>
          ) : (
            // NAYA: Attendance Completed Success View
            <div className="bg-emerald-50 rounded-xl shadow-sm border border-emerald-200 overflow-hidden text-center p-8">
              <div className="bg-emerald-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4">
                <ClipboardCheck size={40} className="text-emerald-600" />
              </div>
              <h2 className="text-2xl font-bold text-emerald-800 mb-2">Attendance Locked!</h2>
              <p className="text-emerald-600 font-medium mb-6">Today's worker attendance has been successfully recorded and sent to payroll.</p>
              
              <div className="bg-white p-4 rounded-lg border border-red-100 text-left shadow-sm">
                <h4 className="text-sm font-bold text-red-600 flex items-center gap-1 mb-2"><AlertCircle size={16}/> Mistake in Attendance?</h4>
                <p className="text-xs text-slate-600 mb-3">Once locked, attendance can only be corrected by the project accountant.</p>
                {projectAccountant ? (
                  <div className="bg-slate-50 p-3 rounded border border-slate-200 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-slate-800 text-sm">{projectAccountant.name}</p>
                      <p className="text-xs text-slate-500">Project Accountant</p>
                    </div>
                    <a href={`tel:${projectAccountant.mobile_number}`} className="bg-blue-100 text-blue-700 px-3 py-1.5 rounded flex items-center gap-1 text-xs font-bold hover:bg-blue-200">
                      <Phone size={14} /> {projectAccountant.mobile_number || 'Call'}
                    </a>
                  </div>
                ) : (
                  <p className="text-xs font-bold text-amber-600 bg-amber-50 p-2 rounded">No accountant is currently assigned to this project. Contact Admin.</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ================= RIGHT SIDE: 3-SHIFT LOGGING ================= */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden h-fit">
          <div className="p-5 border-b border-slate-100 bg-slate-50">
            <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Camera className="text-purple-600" size={24} /> Daily 3-Phase Tracking
            </h2>
          </div>
          
          <div className="p-5">
            {/* Timeline View */}
            <div className="grid grid-cols-3 gap-3 mb-6">
              <PhaseCard phase="Morning" logData={todayLogs.Morning} icon={Sunrise} color="amber" />
              <PhaseCard phase="Afternoon" logData={todayLogs.Afternoon} icon={Sun} color="orange" />
              <PhaseCard phase="Evening" logData={todayLogs.Evening} icon={Sunset} color="purple" />
            </div>

            {/* Upload Form for Pending Phase */}
            {todayLogs.Morning && todayLogs.Afternoon && todayLogs.Evening ? (
              <div className="bg-emerald-50 text-emerald-700 p-4 rounded-lg border border-emerald-200 text-center font-bold flex items-center justify-center gap-2">
                <CheckCircle2 size={24} /> All site updates completed for today! Great job.
              </div>
            ) : (
              <form onSubmit={handleSubmitLog} className="space-y-4 bg-slate-50 p-5 rounded-xl border border-slate-200">
                <h3 className="font-bold text-slate-800 mb-2">Submit {activePhase} Log</h3>
                
                <div>
                  {dailyLog.photo_url ? (
                    <div className="relative rounded-lg overflow-hidden border-2 border-slate-200"><img src={dailyLog.photo_url} alt="Captured" className="w-full h-auto" /><button type="button" onClick={() => setDailyLog({...dailyLog, photo_url: ''})} className="absolute top-2 right-2 bg-red-600 text-white px-3 py-1 rounded shadow-md text-xs font-bold">Retake</button></div>
                  ) : (
                    <label className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed border-purple-300 rounded-lg cursor-pointer bg-purple-50 hover:bg-purple-100 transition">
                      <div className="flex flex-col items-center justify-center pt-5 pb-6"><Camera className="w-10 h-10 mb-3 text-purple-500" /><p className="mb-2 text-sm text-purple-700 font-semibold">{isCapturing ? "Processing..." : "Tap to Capture Photo"}</p></div>
                      <input type="file" accept="image/*" capture="environment" onChange={handleImageCapture} className="hidden" />
                    </label>
                  )}
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Work Notes / Issues</label>
                  <textarea required rows="2" value={dailyLog.work_notes} onChange={(e) => setDailyLog({...dailyLog, work_notes: e.target.value})} className="w-full border border-slate-300 rounded-lg px-3 py-2 outline-none focus:border-purple-500 resize-none" placeholder={`Describe ${activePhase} progress...`}></textarea>
                </div>
                
                <button type="submit" disabled={!dailyLog.photo_url} className={`w-full text-white rounded-lg py-3 font-medium transition flex items-center justify-center gap-2 ${dailyLog.photo_url ? 'bg-purple-600 hover:bg-purple-700' : 'bg-slate-400 cursor-not-allowed'}`}><Send size={18} /> Upload {activePhase} Update</button>
              </form>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};

export default FieldStaffDashboard;