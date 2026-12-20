import React, { useEffect, useState } from "react";
import {
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  CreditCard,
  Download,
  FileText,
  IndianRupee,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Shield,
  User,
  X,
} from "lucide-react";
import {
  applyLeave,
  createWorkLog,
  fetchEmployeeWorkspace,
  punchAttendance,
  updateMyProfile,
  updateWorkLog,
} from "./services/api";
import { downloadOfficialPayslipPdf } from "./utils/pdfGenerators";
import LoginPage from "./pages/LoginPage";
import FirstLoginPasswordPage from "./pages/FirstLoginPasswordPage";
import VirtualIdCardPage from "./pages/VirtualIdCardPage";
import HRPanelPage from "./pages/HRPanelPage";

const TOKEN_KEY = "gbt_employee_token";
const PROFILE_HINT_KEY = "gbt_employee_profile_hint";

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || "");
  const [profileHint, setProfileHint] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(PROFILE_HINT_KEY) || "null");
    } catch {
      return null;
    }
  });
  const [mustChangePassword, setMustChangePassword] = useState(() =>
    Boolean(profileHint?.must_change_password)
  );
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [activeTab, setActiveTab] = useState("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Attendance controls
  const [attMode, setAttMode] = useState("present");
  const [attSummary, setAttSummary] = useState("");
  const [punching, setPunching] = useState(false);

  // Work log form
  const [workForm, setWorkForm] = useState({
    title: "",
    description: "",
    hours_spent: "2.0",
    status: "in_progress",
  });
  const [savingWork, setSavingWork] = useState(false);

  // Leave form
  const [leaveForm, setLeaveForm] = useState({
    leave_type: "casual",
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    reason: "",
  });
  const [savingLeave, setSavingLeave] = useState(false);

  // Profile edit form
  const [profileForm, setProfileForm] = useState({
    phone: "",
    address: "",
    emergency_contact: "",
    blood_group: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // Payslip Modal
  const [payslipModal, setPayslipModal] = useState(null);

  const loadWorkspace = async (tk = token) => {
    if (!tk) return;
    setLoading(true);
    try {
      const data = await fetchEmployeeWorkspace(tk);
      setWorkspace(data);
      setMustChangePassword(Boolean(data.profile?.must_change_password));
      setProfileHint(data.profile || null);
      if (data.profile) {
        localStorage.setItem(PROFILE_HINT_KEY, JSON.stringify(data.profile));
      }
      setProfileForm({
        phone: data.profile?.phone || "",
        address: data.profile?.address || "",
        emergency_contact: data.profile?.emergency_contact || "",
        blood_group: data.profile?.blood_group || "",
      });
    } catch (err) {
      if (err?.code === "must_change_password") {
        setMustChangePassword(true);
        setWorkspace(null);
        return;
      }
      setToken("");
      setWorkspace(null);
      setProfileHint(null);
      setMustChangePassword(false);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(PROFILE_HINT_KEY);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) loadWorkspace(token);
  }, [token]);

  useEffect(() => {
    const onUnauth = () => {
      setToken("");
      setWorkspace(null);
      setProfileHint(null);
      setMustChangePassword(false);
      setActiveTab("dashboard");
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(PROFILE_HINT_KEY);
    };
    window.addEventListener("gbt:employee-unauthorized", onUnauth);
    return () => window.removeEventListener("gbt:employee-unauthorized", onUnauth);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(PROFILE_HINT_KEY);
    setToken("");
    setWorkspace(null);
    setProfileHint(null);
    setMustChangePassword(false);
    setActiveTab("dashboard");
  };

  if (!token) {
    return (
      <LoginPage
        onSuccess={(res) => {
          localStorage.setItem(TOKEN_KEY, res.token);
          if (res.profile) {
            localStorage.setItem(PROFILE_HINT_KEY, JSON.stringify(res.profile));
            setProfileHint(res.profile);
          }
          setMustChangePassword(Boolean(res.must_change_password || res.profile?.must_change_password));
          setToken(res.token);
        }}
      />
    );
  }

  if (mustChangePassword) {
    return (
      <FirstLoginPasswordPage
        token={token}
        profile={workspace?.profile || profileHint}
        onLogout={handleLogout}
        onCompleted={(res) => {
          if (res.token) {
            localStorage.setItem(TOKEN_KEY, res.token);
            setToken(res.token);
          }
          if (res.profile) {
            localStorage.setItem(PROFILE_HINT_KEY, JSON.stringify(res.profile));
            setProfileHint(res.profile);
          }
          setMustChangePassword(false);
          loadWorkspace(res.token || token);
        }}
      />
    );
  }

  if (loading && !workspace) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-slate-50 gap-3 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
        <p className="text-sm font-semibold">Loading GramBasket Employee Workspace...</p>
      </div>
    );
  }

  const profile = workspace?.profile;
  const todayAtt = workspace?.today_attendance;
  const isHRorAdmin = Boolean(
    profile?.is_superuser || profile?.role === "hr" || profile?.role === "admin"
  );

  const handleAttendanceAction = async (action) => {
    setPunching(true);
    try {
      const record = await punchAttendance(token, {
        action,
        status: attMode,
        work_summary: attSummary,
      });
      setWorkspace((prev) => ({
        ...prev,
        today_attendance: record,
        attendance_records: [
          record,
          ...(prev.attendance_records || []).filter((r) => r.id !== record.id),
        ],
      }));
      setAttSummary("");
    } catch (err) {
      alert(err.message);
    } finally {
      setPunching(false);
    }
  };

  const handleAddWorkLog = async (e) => {
    e.preventDefault();
    setSavingWork(true);
    try {
      const log = await createWorkLog(token, workForm);
      setWorkspace((prev) => ({
        ...prev,
        work_logs: [log, ...(prev.work_logs || [])],
      }));
      setWorkForm({ title: "", description: "", hours_spent: "2.0", status: "in_progress" });
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingWork(false);
    }
  };

  const handleToggleWorkStatus = async (log) => {
    const next = log.status === "completed" ? "in_progress" : "completed";
    try {
      const updated = await updateWorkLog(token, log.id, { status: next });
      setWorkspace((prev) => ({
        ...prev,
        work_logs: prev.work_logs.map((w) => (w.id === updated.id ? updated : w)),
      }));
    } catch (err) {
      alert(err.message);
    }
  };

  const handleApplyLeave = async (e) => {
    e.preventDefault();
    setSavingLeave(true);
    try {
      const leave = await applyLeave(token, leaveForm);
      setWorkspace((prev) => ({
        ...prev,
        leaves: [leave, ...(prev.leaves || [])],
      }));
      setLeaveForm((f) => ({ ...f, reason: "" }));
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingLeave(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await updateMyProfile(token, profileForm);
      setWorkspace((prev) => ({ ...prev, profile: updated }));
      alert("Employee profile updated.");
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "id_card", label: "Virtual ID Card", icon: CreditCard },
    { id: "attendance", label: "Attendance", icon: Clock },
    { id: "work_logs", label: "Work Logs", icon: ClipboardList },
    { id: "leaves", label: "Leaves", icon: CalendarDays },
    { id: "payouts", label: "Payouts & Payslips", icon: IndianRupee },
    { id: "profile", label: "My Profile", icon: User },
    ...(isHRorAdmin ? [{ id: "hr", label: "HR & Admin Panel", icon: Shield }] : []),
  ];

  return (
    <div className="h-screen w-full flex overflow-hidden bg-slate-50 text-slate-900">
      {/* Left Fixed Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-100 flex flex-col justify-between transition-transform lg:static lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div>
          <div className="h-16 px-5 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="GramBasket"
                className="h-8 w-8 rounded-lg bg-white p-0.5 object-contain"
              />
              <div>
                <div className="text-sm font-extrabold leading-none">GramBasket</div>
                <div className="text-[10px] text-indigo-300 font-semibold mt-0.5">
                  Employee Workspace
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-lg hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2.5 transition ${
                    active
                      ? "bg-brand-600 text-white shadow-sm"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="bg-slate-800/80 rounded-xl p-3">
            <div className="text-xs font-bold truncate">{profile?.full_name}</div>
            <div className="text-[11px] text-indigo-300 font-mono">{profile?.employee_code}</div>
            <div className="text-[10px] uppercase text-slate-400 mt-0.5">
              {profile?.role} • {profile?.department}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-rose-600/90 text-xs font-bold flex items-center justify-center gap-2 transition"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Header */}
        <header className="no-print h-16 shrink-0 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900">
                {navItems.find((n) => n.id === activeTab)?.label || "Workspace"}
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                {profile?.designation} • {profile?.department}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold inline-flex items-center gap-1">
              <BadgeCheck className="w-3.5 h-3.5" /> {profile?.employee_code}
            </span>
          </div>
        </header>

        {/* Scrollable Body */}
        <main className="flex-1 overflow-y-auto flex flex-col justify-between">
          <div className="w-full p-3 sm:p-5 space-y-5">
            {(activeTab === "dashboard" || (activeTab === "hr" && !isHRorAdmin)) && (
              <div className="space-y-6">
                {/* Attendance Pulse */}
                <div className="bg-gradient-to-r from-brand-700 to-indigo-600 text-white rounded-2xl p-6 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-indigo-200">
                      Welcome back, {profile?.full_name}
                    </div>
                    <h2 className="text-2xl font-extrabold mt-1">
                      {!todayAtt?.check_in_at
                        ? "Start Your Workday"
                        : todayAtt?.check_out_at
                        ? `Shift Completed (${todayAtt.hours_worked} hrs)`
                        : "You Are Currently Clocked In"}
                    </h2>
                    <p className="text-xs text-indigo-100 mt-1">
                      {todayAtt?.check_in_at
                        ? `Checked in at ${new Date(todayAtt.check_in_at).toLocaleTimeString()} (${todayAtt.status.toUpperCase()})`
                        : "Record today's attendance and work mode with one click."}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {!todayAtt?.check_in_at && (
                      <>
                        <select
                          value={attMode}
                          onChange={(e) => setAttMode(e.target.value)}
                          className="px-3 py-2 rounded-xl bg-white/15 border border-white/25 text-white text-xs font-bold [&>option]:text-slate-900"
                        >
                          <option value="present">Office / Onsite</option>
                          <option value="wfh">Work From Home</option>
                          <option value="half_day">Half Day</option>
                        </select>
                        <button
                          type="button"
                          disabled={punching}
                          onClick={() => handleAttendanceAction("check_in")}
                          className="px-5 py-2.5 rounded-xl bg-white text-brand-700 font-extrabold text-xs shadow-sm hover:bg-indigo-50"
                        >
                          {punching ? "Recording..." : "Clock In Now"}
                        </button>
                      </>
                    )}
                    {todayAtt?.check_in_at && !todayAtt?.check_out_at && (
                      <button
                        type="button"
                        disabled={punching}
                        onClick={() => handleAttendanceAction("check_out")}
                        className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold text-xs shadow-sm"
                      >
                        {punching ? "Closing..." : "Clock Out"}
                      </button>
                    )}
                  </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    {
                      label: "Present Days (30d)",
                      value: workspace?.stats?.present_days_30d ?? 0,
                      color: "text-emerald-600",
                    },
                    {
                      label: "Completed Tasks",
                      value: workspace?.stats?.completed_tasks ?? 0,
                      color: "text-brand-600",
                    },
                    {
                      label: "Pending Leaves",
                      value: workspace?.stats?.pending_leaves ?? 0,
                      color: "text-amber-600",
                    },
                    {
                      label: "Released Payouts",
                      value: workspace?.stats?.total_payouts ?? 0,
                      color: "text-slate-900",
                    },
                  ].map((s) => (
                    <div
                      key={s.label}
                      className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card"
                    >
                      <div className="text-xs font-semibold text-slate-500">{s.label}</div>
                      <div className={`text-3xl font-extrabold mt-1 ${s.color}`}>{s.value}</div>
                    </div>
                  ))}
                </div>

                {/* Quick Preview Grids */}
                <div className="grid lg:grid-cols-2 gap-5">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-slate-900">Recent Work Logs</h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab("work_logs")}
                        className="text-xs font-bold text-brand-600"
                      >
                        View All
                      </button>
                    </div>
                    {(workspace?.work_logs || []).slice(0, 4).map((w) => (
                      <div
                        key={w.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-800">{w.title}</div>
                          <div className="text-[11px] text-slate-500">
                            {w.date} • {w.hours_spent} hrs
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            w.status === "completed"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-indigo-50 text-indigo-700"
                          }`}
                        >
                          {w.status}
                        </span>
                      </div>
                    ))}
                    {(workspace?.work_logs || []).length === 0 && (
                      <p className="text-xs text-slate-400">No work logs added yet.</p>
                    )}
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-slate-900">Latest Salary Payouts</h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab("payouts")}
                        className="text-xs font-bold text-brand-600"
                      >
                        Payslips
                      </button>
                    </div>
                    {(workspace?.payouts || []).slice(0, 4).map((p) => (
                      <div
                        key={p.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-800">Salary • {p.month}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {p.payment_reference}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-extrabold text-emerald-700">₹{p.net_payout}</div>
                          <div className="text-[10px] uppercase font-bold text-slate-500">
                            {p.status}
                          </div>
                        </div>
                      </div>
                    ))}
                    {(workspace?.payouts || []).length === 0 && (
                      <p className="text-xs text-slate-400">No salary payouts recorded yet.</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "id_card" && <VirtualIdCardPage profile={profile} />}

            {activeTab === "attendance" && (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-card space-y-4">
                  <h2 className="text-base font-extrabold text-slate-900">Today's Attendance Check</h2>
                  <div className="grid sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Work Mode</label>
                      <select
                        value={attMode}
                        onChange={(e) => setAttMode(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                      >
                        <option value="present">Onsite / Office</option>
                        <option value="wfh">Work From Home</option>
                        <option value="half_day">Half Day</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-semibold text-slate-600 mb-1">Work Summary Note</label>
                      <input
                        type="text"
                        value={attSummary}
                        onChange={(e) => setAttSummary(e.target.value)}
                        placeholder="Daily focus or shift handover notes..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {!todayAtt?.check_in_at && (
                      <button
                        type="button"
                        disabled={punching}
                        onClick={() => handleAttendanceAction("check_in")}
                        className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold"
                      >
                        Check In Now
                      </button>
                    )}
                    {todayAtt?.check_in_at && !todayAtt?.check_out_at && (
                      <button
                        type="button"
                        disabled={punching}
                        onClick={() => handleAttendanceAction("check_out")}
                        className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        Check Out Now
                      </button>
                    )}
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Check In</th>
                        <th className="py-3 px-4">Check Out</th>
                        <th className="py-3 px-4">Hours</th>
                        <th className="py-3 px-4">Summary</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(workspace?.attendance_records || []).map((r) => (
                        <tr key={r.id}>
                          <td className="py-3 px-4 font-bold">{r.date}</td>
                          <td className="py-3 px-4 uppercase font-bold text-brand-700">{r.status}</td>
                          <td className="py-3 px-4">
                            {r.check_in_at ? new Date(r.check_in_at).toLocaleTimeString() : "—"}
                          </td>
                          <td className="py-3 px-4">
                            {r.check_out_at ? new Date(r.check_out_at).toLocaleTimeString() : "Active"}
                          </td>
                          <td className="py-3 px-4 font-bold">{r.hours_worked} hrs</td>
                          <td className="py-3 px-4 text-slate-600">{r.work_summary || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === "work_logs" && (
              <div className="grid lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleAddWorkLog}
                  className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-4 text-xs"
                >
                  <h2 className="text-base font-extrabold text-slate-900">Log Daily Work / Task</h2>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Task Title *</label>
                    <input
                      type="text"
                      required
                      value={workForm.title}
                      onChange={(e) => setWorkForm({ ...workForm, title: e.target.value })}
                      placeholder="Verified 12 vendor catalog SKUs"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Details</label>
                    <textarea
                      rows={3}
                      value={workForm.description}
                      onChange={(e) => setWorkForm({ ...workForm, description: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Hours Spent</label>
                      <input
                        type="number"
                        step="0.25"
                        value={workForm.hours_spent}
                        onChange={(e) => setWorkForm({ ...workForm, hours_spent: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Status</label>
                      <select
                        value={workForm.status}
                        onChange={(e) => setWorkForm({ ...workForm, status: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                      >
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                        <option value="blocked">Blocked</option>
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={savingWork}
                    className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold"
                  >
                    {savingWork ? "Saving..." : "Submit Work Log"}
                  </button>
                </form>

                <div className="lg:col-span-7 space-y-3">
                  {(workspace?.work_logs || []).map((log) => (
                    <div
                      key={log.id}
                      className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="font-extrabold text-slate-900 text-sm">{log.title}</div>
                        {log.description && <p className="text-slate-600">{log.description}</p>}
                        <div className="text-[11px] text-slate-400">
                          {log.date} • {log.hours_spent} hrs
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleWorkStatus(log)}
                        className={`px-3 py-1.5 rounded-xl font-bold shrink-0 inline-flex items-center gap-1 ${
                          log.status === "completed"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-indigo-50 text-indigo-700 border border-indigo-200"
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {log.status === "completed" ? "Completed" : "Mark Done"}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "leaves" && (
              <div className="grid lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleApplyLeave}
                  className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-4 text-xs"
                >
                  <h2 className="text-base font-extrabold text-slate-900">Apply for Leave</h2>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Leave Type</label>
                    <select
                      value={leaveForm.leave_type}
                      onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                    >
                      <option value="casual">Casual Leave</option>
                      <option value="sick">Sick Leave</option>
                      <option value="earned">Earned / Privilege Leave</option>
                      <option value="unpaid">Loss of Pay (Unpaid)</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">From Date *</label>
                      <input
                        type="date"
                        required
                        value={leaveForm.start_date}
                        onChange={(e) =>
                          setLeaveForm({ ...leaveForm, start_date: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">To Date *</label>
                      <input
                        type="date"
                        required
                        value={leaveForm.end_date}
                        onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Reason *</label>
                    <textarea
                      rows={3}
                      required
                      value={leaveForm.reason}
                      onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                      placeholder="Brief reason for your leave request..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingLeave}
                    className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold"
                  >
                    {savingLeave ? "Submitting..." : "Submit Leave Request"}
                  </button>
                </form>

                <div className="lg:col-span-7 space-y-3">
                  {(workspace?.leaves || []).map((l) => (
                    <div
                      key={l.id}
                      className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card flex items-start justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="font-extrabold text-slate-900 capitalize">
                          {l.leave_type} Leave • {l.days_count} day(s)
                        </div>
                        <div className="text-slate-600">
                          {l.start_date} → {l.end_date}
                        </div>
                        <p className="text-slate-500">{l.reason}</p>
                        {l.review_note && (
                          <div className="text-[11px] text-indigo-700 font-semibold">
                            HR Note: {l.review_note}
                          </div>
                        )}
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                          l.status === "approved"
                            ? "bg-emerald-50 text-emerald-700"
                            : l.status === "rejected"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {l.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "payouts" && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                      <th className="py-3 px-4">Month</th>
                      <th className="py-3 px-4">Basic + HRA + Allow</th>
                      <th className="py-3 px-4">Deductions</th>
                      <th className="py-3 px-4">Net Payout</th>
                      <th className="py-3 px-4">UTR / Ref</th>
                      <th className="py-3 px-4 text-right">Payslip</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(workspace?.payouts || []).map((p) => (
                      <tr key={p.id}>
                        <td className="py-3.5 px-4 font-mono font-bold">{p.month}</td>
                        <td className="py-3.5 px-4">
                          ₹{p.basic_pay} + ₹{p.hra} + ₹{p.allowances}
                          {Number(p.bonus) > 0 ? ` (+₹${p.bonus} bonus)` : ""}
                        </td>
                        <td className="py-3.5 px-4 text-rose-600">-₹{p.deductions}</td>
                        <td className="py-3.5 px-4 font-extrabold text-emerald-700">
                          ₹{p.net_payout}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-500">
                          {p.payment_reference}
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-1.5">
                          <button
                            type="button"
                            onClick={() => setPayslipModal(p)}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 hover:bg-slate-50"
                          >
                            <FileText className="w-3.5 h-3.5" /> View
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadOfficialPayslipPdf(profile, p)}
                            className="px-3 py-1.5 rounded-lg bg-brand-600 text-white font-bold inline-flex items-center gap-1 hover:bg-brand-700"
                          >
                            <Download className="w-3.5 h-3.5" /> PDF
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === "profile" && (
              <form
                onSubmit={handleSaveProfile}
                className="max-w-xl bg-white rounded-2xl border border-slate-200 p-6 shadow-card space-y-4 text-xs"
              >
                <h2 className="text-base font-extrabold text-slate-900">Employee Profile & Emergency Contact</h2>
                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Full Name</label>
                    <input
                      type="text"
                      disabled
                      value={profile?.full_name || ""}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">Work Email</label>
                    <input
                      type="text"
                      disabled
                      value={profile?.email || ""}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Phone Number</label>
                    <input
                      type="text"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Blood Group</label>
                    <input
                      type="text"
                      value={profileForm.blood_group}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, blood_group: e.target.value })
                      }
                      placeholder="O+, A+, B+"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">Emergency Contact</label>
                    <input
                      type="text"
                      value={profileForm.emergency_contact}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, emergency_contact: e.target.value })
                      }
                      placeholder="Contact Name & Mobile"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">Present Address</label>
                    <textarea
                      rows={2}
                      value={profileForm.address}
                      onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold"
                >
                  {savingProfile ? "Saving..." : "Update Profile"}
                </button>
              </form>
            )}

            {activeTab === "hr" && isHRorAdmin && (
              <HRPanelPage token={token} currentProfile={profile} />
            )}
          </div>

          <footer className="mt-6 bg-white border-t border-slate-200 px-4 sm:px-6 py-3.5 text-[11px] text-slate-500 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <div>
              © 2026 GramBasket Private Limited • CIN: U47912AP2025PTC120233 • Palnadu, AP
            </div>
            <div>
              Official HR Support:{" "}
              <a href="mailto:hr@grambasket.in" className="font-bold text-brand-600 hover:underline">
                hr@grambasket.in
              </a>{" "}
              • Made in Palnadu
            </div>
          </footer>
        </main>
      </div>

      {/* Printable Payslip Modal */}
      {payslipModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-xs">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <div className="font-extrabold text-sm">GramBasket Private Limited</div>
                <div className="text-[11px] text-indigo-200">
                  Official Salary Payslip • Period {payslipModal.month}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPayslipModal(null)}
                className="no-print p-1.5 rounded-lg hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <div className="text-slate-400">Employee</div>
                  <div className="font-bold text-slate-900">{profile?.full_name}</div>
                  <div className="font-mono text-[11px] text-slate-500">{profile?.employee_code}</div>
                </div>
                <div>
                  <div className="text-slate-400">Department</div>
                  <div className="font-bold text-slate-900">{profile?.department}</div>
                  <div className="text-[11px] text-slate-500">{profile?.designation}</div>
                </div>
              </div>
              <div className="space-y-2 border-t border-b border-slate-200 py-3">
                <div className="flex justify-between"><span>Basic Pay</span><strong>₹{payslipModal.basic_pay}</strong></div>
                <div className="flex justify-between"><span>HRA</span><strong>₹{payslipModal.hra}</strong></div>
                <div className="flex justify-between"><span>Special Allowances</span><strong>₹{payslipModal.allowances}</strong></div>
                <div className="flex justify-between"><span>Bonus / Incentives</span><strong>₹{payslipModal.bonus}</strong></div>
                <div className="flex justify-between text-rose-600"><span>Deductions (PF/TDS)</span><strong>-₹{payslipModal.deductions}</strong></div>
              </div>
              <div className="flex items-center justify-between text-base font-extrabold text-emerald-700">
                <span>Net Salary Paid</span>
                <span>₹{payslipModal.net_payout}</span>
              </div>
              <div className="text-[11px] text-slate-500">
                UTR Ref: <span className="font-mono">{payslipModal.payment_reference}</span> • Remarks: {payslipModal.remarks}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => downloadOfficialPayslipPdf(profile, payslipModal)}
                  className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold inline-flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" /> Download Official Payslip (PDF)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
