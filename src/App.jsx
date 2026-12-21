import React, { useEffect, useState } from "react";
import {
  Link,
  matchPath,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  BadgeCheck,
  CalendarDays,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  Coffee,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  IndianRupee,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Play,
  Shield,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  applyLeave,
  createWorkLog,
  fetchAttendanceMonth,
  fetchEmployeeWorkspace,
  punchAttendance,
  submitAttendanceRequest,
  updateMyProfile,
  updateWorkLog,
} from "./services/api";
import { downloadOfficialPayslipPdf } from "./utils/pdfGenerators";
import LoginPage from "./pages/LoginPage";
import FirstLoginPasswordPage from "./pages/FirstLoginPasswordPage";
import OnboardingProfilePage from "./pages/OnboardingProfilePage";
import VirtualIdCardPage from "./pages/VirtualIdCardPage";
import PublicVerifyIdPage from "./pages/PublicVerifyIdPage";
import HRPanelPage from "./pages/HRPanelPage";
import ManagerPanelPage from "./pages/ManagerPanelPage";

const TOKEN_KEY = "gbt_employee_token";
const PROFILE_HINT_KEY = "gbt_employee_profile_hint";

const TAB_TO_PATH = {
  dashboard: "/dashboard",
  id_card: "/id-card",
  attendance: "/attendance",
  work_logs: "/work-logs",
  leaves: "/leaves",
  payouts: "/payouts",
  profile: "/profile",
  manager_team: "/manager/team",
  hr_admin_accounts: "/hr/admin-accounts",
  hr_onboarding: "/hr/onboarding",
  hr_staff: "/hr/staff",
  hr_leaves: "/hr/leaves",
  hr_attendance: "/hr/attendance",
  hr_att_requests: "/hr/attendance-requests",
  hr_payouts: "/hr/payouts",
};

const PATH_TO_TAB = Object.fromEntries(
  Object.entries(TAB_TO_PATH).map(([tab, path]) => [path, tab])
);

const AUTH_GATE_PATHS = new Set([
  "/",
  "/login",
  "/first-login-password",
  "/onboarding",
]);

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const normalizedPath =
    location.pathname.length > 1
      ? location.pathname.replace(/\/+$/, "")
      : location.pathname;
  const verifyMatch = matchPath("/verify/:code", normalizedPath);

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
  const [onboardingRequired, setOnboardingRequired] = useState(() =>
    Boolean(profileHint?.onboarding_required)
  );
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Attendance controls & calendar
  const [attMode, setAttMode] = useState("present");
  const [attSummary, setAttSummary] = useState("");
  const [punching, setPunching] = useState(false);
  const [attMonth, setAttMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [monthCal, setMonthCal] = useState(null);
  const [attReqForm, setAttReqForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    requested_status: "present",
    requested_check_in: "09:30",
    requested_check_out: "18:30",
    reason: "",
  });
  const [savingAttReq, setSavingAttReq] = useState(false);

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
  const [avatarUpload, setAvatarUpload] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Payslip Modal
  const [payslipModal, setPayslipModal] = useState(null);

  const loadWorkspace = async (tk = token) => {
    if (!tk) return;
    setLoading(true);
    try {
      const data = await fetchEmployeeWorkspace(tk);
      setWorkspace(data);
      setMonthCal(data.attendance_calendar || null);
      setMustChangePassword(Boolean(data.profile?.must_change_password));
      setOnboardingRequired(Boolean(data.profile?.onboarding_required));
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
      if (err?.code === "onboarding_incomplete") {
        setMustChangePassword(false);
        setOnboardingRequired(true);
        setWorkspace(null);
        return;
      }
      setToken("");
      setWorkspace(null);
      setProfileHint(null);
      setMustChangePassword(false);
      setOnboardingRequired(false);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(PROFILE_HINT_KEY);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token && !verifyMatch) loadWorkspace(token);
  }, [token, Boolean(verifyMatch)]);

  useEffect(() => {
    const onUnauth = () => {
      setToken("");
      setWorkspace(null);
      setProfileHint(null);
      setMustChangePassword(false);
      setOnboardingRequired(false);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(PROFILE_HINT_KEY);
      navigate("/login", { replace: true });
    };
    window.addEventListener("gbt:employee-unauthorized", onUnauth);
    return () => window.removeEventListener("gbt:employee-unauthorized", onUnauth);
  }, [navigate]);

  const navigateToTab = (tabId) => {
    navigate(TAB_TO_PATH[tabId] || "/dashboard");
  };

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(PROFILE_HINT_KEY);
    setToken("");
    setWorkspace(null);
    setProfileHint(null);
    setMustChangePassword(false);
    setOnboardingRequired(false);
    navigate("/login", { replace: true });
  };

  if (verifyMatch) {
    const code = decodeURIComponent(verifyMatch.params.code || "");
    return <PublicVerifyIdPage code={code} />;
  }

  if (!token) {
    if (normalizedPath !== "/login") {
      const fromPath = !AUTH_GATE_PATHS.has(normalizedPath)
        ? `${normalizedPath}${location.search}`
        : undefined;
      return (
        <Navigate
          to="/login"
          replace
          state={fromPath ? { from: fromPath } : undefined}
        />
      );
    }
    return (
      <LoginPage
        onSuccess={(res) => {
          localStorage.setItem(TOKEN_KEY, res.token);
          if (res.profile) {
            localStorage.setItem(PROFILE_HINT_KEY, JSON.stringify(res.profile));
            setProfileHint(res.profile);
          }
          const nextMustChange = Boolean(
            res.must_change_password || res.profile?.must_change_password
          );
          const nextOnboarding = Boolean(
            res.onboarding_required || res.profile?.onboarding_required
          );
          setMustChangePassword(nextMustChange);
          setOnboardingRequired(nextOnboarding);
          const rawFrom = location.state?.from;
          const baseFrom =
            typeof rawFrom === "string"
              ? rawFrom.split("?")[0].replace(/\/+$/, "") || "/"
              : "";
          const safeFrom =
            typeof rawFrom === "string" &&
            rawFrom.startsWith("/") &&
            !AUTH_GATE_PATHS.has(baseFrom)
              ? rawFrom
              : "/dashboard";
          const target = nextMustChange
            ? "/first-login-password"
            : nextOnboarding
            ? "/onboarding"
            : safeFrom;
          setToken(res.token);
          navigate(target, { replace: true });
        }}
      />
    );
  }

  if (mustChangePassword) {
    if (normalizedPath !== "/first-login-password") {
      return <Navigate to="/first-login-password" replace />;
    }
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
          const needsOnboarding = Boolean(
            res.onboarding_required || res.profile?.onboarding_required
          );
          setOnboardingRequired(needsOnboarding);
          if (!needsOnboarding) {
            loadWorkspace(res.token || token);
          }
          navigate(needsOnboarding ? "/onboarding" : "/dashboard", {
            replace: true,
          });
        }}
      />
    );
  }

  if (onboardingRequired) {
    if (normalizedPath !== "/onboarding") {
      return <Navigate to="/onboarding" replace />;
    }
    return (
      <OnboardingProfilePage
        token={token}
        profile={workspace?.profile || profileHint}
        onLogout={handleLogout}
        onCompleted={(res) => {
          if (res.profile) {
            localStorage.setItem(PROFILE_HINT_KEY, JSON.stringify(res.profile));
            setProfileHint(res.profile);
          }
          setOnboardingRequired(false);
          loadWorkspace(token);
          navigate("/dashboard", { replace: true });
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
  const effectiveRole =
    profile?.effective_role ||
    (profile?.is_superuser || profile?.role === "admin"
      ? "admin"
      : profile?.role === "hr"
      ? "hr"
      : profile?.role === "manager"
      ? "manager"
      : "employee");

  const handleAttendanceAction = async (action) => {
    setPunching(true);
    try {
      const res = await punchAttendance(token, {
        action,
        status: attMode,
        work_summary: attSummary,
      });
      const record = res.record || res;
      if (res.calendar) setMonthCal(res.calendar);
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

  const handleMonthChange = async (newMonth) => {
    setAttMonth(newMonth);
    try {
      const res = await fetchAttendanceMonth(token, newMonth);
      if (res.calendar) setMonthCal(res.calendar);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSubmitAttReq = async (e) => {
    e.preventDefault();
    setSavingAttReq(true);
    try {
      const created = await submitAttendanceRequest(token, attReqForm);
      setWorkspace((prev) => ({
        ...prev,
        attendance_requests: [created, ...(prev.attendance_requests || [])],
      }));
      setAttReqForm((f) => ({ ...f, reason: "" }));
      alert("Attendance correction request sent to HR.");
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingAttReq(false);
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
      const res = await applyLeave(token, leaveForm);
      const leave = res.leave || res;
      setWorkspace((prev) => ({
        ...prev,
        leaves: [leave, ...(prev.leaves || [])],
        leave_balances: res.leave_balances || prev.leave_balances,
      }));
      setLeaveForm((f) => ({ ...f, reason: "" }));
      if (res.notice) alert(res.notice);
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
      let updated;
      if (avatarUpload) {
        const fd = new FormData();
        fd.append("phone", profileForm.phone);
        fd.append("address", profileForm.address);
        fd.append("emergency_contact", profileForm.emergency_contact);
        fd.append("blood_group", profileForm.blood_group);
        fd.append("avatar", avatarUpload);
        updated = await updateMyProfile(token, fd);
        setAvatarUpload(null);
      } else {
        updated = await updateMyProfile(token, profileForm);
      }
      setWorkspace((prev) => ({ ...prev, profile: updated }));
      localStorage.setItem(PROFILE_HINT_KEY, JSON.stringify(updated));
      alert("Employee profile updated.");
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  // Strict Role-Based Navigation Menus (Employee, Manager, HR, Admin)
  const navGroups =
    effectiveRole === "admin"
      ? [
          {
            heading: "Admin Control",
            items: [
              { id: "dashboard", label: "Admin Overview", icon: LayoutDashboard },
              { id: "hr_admin_accounts", label: "Manager / HR / Admin", icon: Shield },
              { id: "hr_onboarding", label: "Employee Onboarding", icon: UserPlus },
              { id: "hr_staff", label: "Staff Directory", icon: Users },
              { id: "hr_leaves", label: "Leave Approvals", icon: CalendarDays },
              { id: "hr_attendance", label: "Attendance & Holidays", icon: Clock },
              { id: "hr_att_requests", label: "Attendance Requests", icon: UserCheck },
              { id: "hr_payouts", label: "Salary Payouts", icon: IndianRupee },
              { id: "manager_team", label: "Team Reviews", icon: Users },
            ],
          },
          {
            heading: "My Identity",
            items: [
              { id: "id_card", label: "Virtual ID Card", icon: CreditCard },
              { id: "attendance", label: "My Attendance", icon: Clock },
              { id: "profile", label: "My Profile", icon: User },
            ],
          },
        ]
      : effectiveRole === "hr"
      ? [
          {
            heading: "HR Operations",
            items: [
              { id: "dashboard", label: "HR Dashboard", icon: LayoutDashboard },
              { id: "hr_onboarding", label: "Employee Onboarding", icon: UserPlus },
              { id: "hr_staff", label: "Staff Directory", icon: Users },
              { id: "hr_leaves", label: "Leave Approvals", icon: CalendarDays },
              { id: "hr_attendance", label: "Attendance & Holidays", icon: Clock },
              { id: "hr_att_requests", label: "Attendance Requests", icon: UserCheck },
              { id: "hr_payouts", label: "Salary Payouts", icon: IndianRupee },
              { id: "manager_team", label: "Manager View", icon: Users },
            ],
          },
          {
            heading: "My Self-Service",
            items: [
              { id: "id_card", label: "Virtual ID Card", icon: CreditCard },
              { id: "attendance", label: "My Attendance", icon: Clock },
              { id: "work_logs", label: "Work Logs", icon: ClipboardList },
              { id: "leaves", label: "My Leaves", icon: CalendarDays },
              { id: "payouts", label: "My Payslips", icon: IndianRupee },
              { id: "profile", label: "My Profile", icon: User },
            ],
          },
        ]
      : effectiveRole === "manager"
      ? [
          {
            heading: "Manager Desk",
            items: [
              { id: "dashboard", label: "Manager Dashboard", icon: LayoutDashboard },
              { id: "manager_team", label: "Team & Leave Reviews", icon: Users },
            ],
          },
          {
            heading: "My Workspace",
            items: [
              { id: "id_card", label: "Virtual ID Card", icon: CreditCard },
              { id: "attendance", label: "Attendance Calendar", icon: Clock },
              { id: "work_logs", label: "Work Logs", icon: ClipboardList },
              { id: "leaves", label: "My Leaves", icon: CalendarDays },
              { id: "payouts", label: "Payouts & Payslips", icon: IndianRupee },
              { id: "profile", label: "My Profile", icon: User },
            ],
          },
        ]
      : [
          {
            heading: "Employee Workspace",
            items: [
              { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
              { id: "id_card", label: "Virtual ID Card", icon: CreditCard },
              { id: "attendance", label: "Attendance Calendar", icon: Clock },
              { id: "work_logs", label: "Work Logs", icon: ClipboardList },
              { id: "leaves", label: "Leaves", icon: CalendarDays },
              { id: "payouts", label: "Payouts & Payslips", icon: IndianRupee },
              { id: "profile", label: "My Profile", icon: User },
            ],
          },
        ];

  const allNavItems = navGroups.flatMap((g) => g.items);
  const requestedTab = PATH_TO_TAB[normalizedPath];
  const isAllowedTab = Boolean(
    requestedTab && allNavItems.some((item) => item.id === requestedTab)
  );
  if (!isAllowedTab) {
    return <Navigate to="/dashboard" replace />;
  }
  const resolvedTab = requestedTab;

  const hrSectionMap = {
    hr_admin_accounts: "admin_accounts",
    hr_onboarding: "onboarding",
    hr_staff: "staff",
    hr_leaves: "leaves",
    hr_attendance: "attendance",
    hr_att_requests: "att_requests",
    hr_payouts: "payouts",
  };

  return (
    <div className="h-screen w-full flex overflow-hidden bg-slate-50 text-slate-900">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
      {/* Pinned Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 h-full bg-slate-900 text-slate-100 flex flex-col justify-between transition-transform lg:static lg:translate-x-0 shrink-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="h-16 px-5 border-b border-slate-800 flex items-center justify-between sticky top-0 bg-slate-900 z-10">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="GramBasket"
                className="h-8 w-8 rounded-lg bg-white p-0.5 object-contain"
              />
              <div>
                <div className="text-sm font-extrabold leading-none">GramBasket</div>
                <div className="text-[10px] text-indigo-300 font-semibold mt-0.5 uppercase">
                  {effectiveRole} Portal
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

          <div className="p-3 space-y-4">
            {navGroups.map((group) => (
              <div key={group.heading} className="space-y-1">
                <div className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  {group.heading}
                </div>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = resolvedTab === item.id;
                  const targetPath = TAB_TO_PATH[item.id] || "/dashboard";
                  return (
                    <Link
                      key={item.id}
                      to={targetPath}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`w-full px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition ${
                        active
                          ? "bg-brand-600 text-white shadow-sm"
                          : "text-slate-300 hover:bg-slate-800 hover:text-white"
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="p-4 border-t border-slate-800 space-y-3 shrink-0">
          <div className="bg-slate-800/80 rounded-xl p-3 flex items-center gap-2.5">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.full_name}
                className="w-9 h-9 rounded-lg object-cover border border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-lg bg-brand-600 text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                {(profile?.full_name || "GB").slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-bold truncate">{profile?.full_name}</div>
              <div className="text-[11px] text-indigo-300 font-mono truncate">
                {profile?.employee_code}
              </div>
              <div className="text-[10px] uppercase text-slate-400 truncate">
                {effectiveRole} • {profile?.department}
              </div>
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
      <div className="flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden">
        {/* Pinned Top Header */}
        <header className="h-16 shrink-0 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3 z-20">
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
                {allNavItems.find((n) => n.id === resolvedTab)?.label || "Workspace"}
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                {profile?.designation} • {profile?.department} • {profile?.work_mode_label || "On-Site"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-extrabold uppercase">
              {effectiveRole}
            </span>
            <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-mono font-bold inline-flex items-center gap-1">
              <BadgeCheck className="w-3.5 h-3.5" /> {profile?.employee_code}
            </span>
          </div>
        </header>

        {/* Scrollable Workspace Area */}
        <main className="flex-1 min-h-0 overflow-y-auto">
          <div className="min-h-full flex flex-col justify-between">
            <div className="w-full p-3 sm:p-5 space-y-5">
            {resolvedTab === "dashboard" && (
              <div className="space-y-6">
                {/* Attendance & Role Greeting Banner */}
                <div className="bg-gradient-to-r from-brand-700 to-indigo-600 text-white rounded-2xl p-6 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-indigo-200">
                      Welcome back, {profile?.full_name} ({effectiveRole.toUpperCase()})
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
                        : `${profile?.shift_label || "General Day Shift"} • ${profile?.work_mode_label || "On-Site"}`}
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
                      <>
                        {todayAtt.is_on_break ? (
                          <button
                            type="button"
                            disabled={punching}
                            onClick={() => handleAttendanceAction("break_end")}
                            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs shadow-sm inline-flex items-center gap-1.5"
                          >
                            <Play className="w-3.5 h-3.5" /> Resume Work
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={punching}
                            onClick={() => handleAttendanceAction("break_start")}
                            className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white font-extrabold text-xs inline-flex items-center gap-1.5"
                          >
                            <Coffee className="w-3.5 h-3.5" /> Take Break
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={punching}
                          onClick={() => handleAttendanceAction("check_out")}
                          className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold text-xs shadow-sm"
                        >
                          {punching ? "Closing..." : "Clock Out"}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Role Shortcuts for HR / Admin */}
                {(effectiveRole === "hr" || effectiveRole === "admin") && (
                  <div className="grid sm:grid-cols-3 gap-3.5">
                    <button
                      type="button"
                      onClick={() => navigateToTab("hr_onboarding")}
                      className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-brand-400 shadow-card text-left transition"
                    >
                      <div className="text-xs font-extrabold text-brand-700 flex items-center gap-1.5">
                        <UserPlus className="w-4 h-4" /> Onboard New Employee
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        Generate GBT1xxx / GBT2xxx ID & auto-send onboarding credentials.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateToTab("hr_leaves")}
                      className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-brand-400 shadow-card text-left transition"
                    >
                      <div className="text-xs font-extrabold text-amber-700 flex items-center gap-1.5">
                        <CalendarDays className="w-4 h-4" /> Review Leave Queue
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        Approve or reject pending employee leave requests.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateToTab(effectiveRole === "admin" ? "hr_admin_accounts" : "hr_payouts")}
                      className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-brand-400 shadow-card text-left transition"
                    >
                      <div className="text-xs font-extrabold text-emerald-700 flex items-center gap-1.5">
                        {effectiveRole === "admin" ? <Shield className="w-4 h-4" /> : <IndianRupee className="w-4 h-4" />}
                        {effectiveRole === "admin" ? "Manage HR & Admin Logins" : "Release Salary Payouts"}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {effectiveRole === "admin"
                          ? "Provision authorized HR Managers and System Admins."
                          : "Process monthly payslips and UTR disbursements."}
                      </p>
                    </button>
                  </div>
                )}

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

                {/* Recent Self-Service Cards */}
                <div className="grid lg:grid-cols-2 gap-5">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-slate-900">Recent Work Logs</h3>
                      <button
                        type="button"
                        onClick={() => navigateToTab("work_logs")}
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
                        onClick={() => navigateToTab("payouts")}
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

            {resolvedTab === "id_card" && <VirtualIdCardPage profile={profile} token={token} />}

            {resolvedTab === "attendance" && (
              <div className="space-y-6 text-xs">
                {/* Today Check-In / Break / Check-Out + Classification Rules */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-card space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900">
                        Today&apos;s Attendance &amp; Break Tracker
                      </h2>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Auto-classification: &lt;4h = Absent • 4–5h or early checkout = Half Day • Full shift after shift end = Full Day Present.
                      </p>
                    </div>
                    {todayAtt?.is_on_break && (
                      <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-bold">
                        Currently On Break ({todayAtt.total_break_minutes || 0}m logged)
                      </span>
                    )}
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3">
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
                  <div className="flex flex-wrap items-center gap-3">
                    {!todayAtt?.check_in_at && (
                      <button
                        type="button"
                        disabled={punching}
                        onClick={() => handleAttendanceAction("check_in")}
                        className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold"
                      >
                        Check In Now
                      </button>
                    )}
                    {todayAtt?.check_in_at && !todayAtt?.check_out_at && (
                      <>
                        {todayAtt.is_on_break ? (
                          <button
                            type="button"
                            disabled={punching}
                            onClick={() => handleAttendanceAction("break_end")}
                            className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold inline-flex items-center gap-1.5"
                          >
                            <Play className="w-4 h-4" /> Resume From Break
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={punching}
                            onClick={() => handleAttendanceAction("break_start")}
                            className="px-5 py-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 hover:bg-amber-100 font-bold inline-flex items-center gap-1.5"
                          >
                            <Coffee className="w-4 h-4" /> Take Break
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={punching}
                          onClick={() => handleAttendanceAction("check_out")}
                          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                        >
                          Check Out Now
                        </button>
                      </>
                    )}
                    {todayAtt?.check_out_at && (
                      <span className="px-3.5 py-2 rounded-xl bg-slate-100 border border-slate-200 font-bold text-slate-700">
                        Day Logged: {todayAtt.status_label || todayAtt.status} ({todayAtt.hours_worked} hrs • Break: {todayAtt.total_break_minutes || 0}m)
                      </span>
                    )}
                  </div>
                </div>

                {/* Detailed Monthly Breakdown */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {[
                    {
                      label: "Full Day (Present)",
                      val: monthCal?.summary?.full_day_present ?? 0,
                      cls: "bg-emerald-50 border-emerald-200 text-emerald-800",
                    },
                    {
                      label: "Half Days",
                      val: monthCal?.summary?.half_day ?? 0,
                      cls: "bg-amber-50 border-amber-200 text-amber-800",
                    },
                    {
                      label: "Absent",
                      val: monthCal?.summary?.absent ?? 0,
                      cls: "bg-rose-50 border-rose-200 text-rose-800",
                    },
                    {
                      label: "Week Off",
                      val: monthCal?.summary?.week_off ?? 0,
                      cls: "bg-slate-100 border-slate-200 text-slate-700",
                    },
                    {
                      label: "Holidays",
                      val: monthCal?.summary?.holidays ?? 0,
                      cls: "bg-indigo-50 border-indigo-200 text-indigo-800",
                    },
                    {
                      label: "On Leave",
                      val: monthCal?.summary?.on_leave ?? 0,
                      cls: "bg-purple-50 border-purple-200 text-purple-800",
                    },
                  ].map((b) => (
                    <div key={b.label} className={`rounded-2xl border p-3.5 ${b.cls}`}>
                      <div className="text-[11px] font-bold">{b.label}</div>
                      <div className="text-2xl font-extrabold mt-1">{b.val}</div>
                    </div>
                  ))}
                </div>

                {/* Compact Monthly Calendar + Request Correction Side-by-Side */}
                <div className="grid lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-card space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900">
                          Monthly Attendance Calendar
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Click any day to request correction.
                        </p>
                      </div>
                      <input
                        type="month"
                        value={attMonth}
                        onChange={(e) => handleMonthChange(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                      />
                    </div>

                    <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-extrabold text-slate-400 uppercase">
                      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                        <div key={d} className="py-1">
                          {d}
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-1">
                      {Array.from({ length: monthCal?.first_weekday || 0 }).map((_, idx) => (
                        <div key={`pad-${idx}`} className="h-12 rounded-lg bg-slate-50/50" />
                      ))}
                      {(monthCal?.days || []).map((cell) => {
                        const badgeMap = {
                          present: "bg-emerald-50 border-emerald-200 text-emerald-800",
                          wfh: "bg-teal-50 border-teal-200 text-teal-800",
                          half_day: "bg-amber-50 border-amber-200 text-amber-800",
                          absent: "bg-rose-50 border-rose-200 text-rose-800",
                          week_off: "bg-slate-100 border-slate-200 text-slate-500",
                          holiday: "bg-indigo-50 border-indigo-200 text-indigo-800",
                          on_leave: "bg-purple-50 border-purple-200 text-purple-800",
                          upcoming: "bg-white border-slate-200 text-slate-400",
                        };
                        const shortLabel = {
                          present: "Full",
                          wfh: "WFH",
                          half_day: "Half",
                          absent: "Abs",
                          week_off: "Off",
                          holiday: "Hol",
                          on_leave: "Lve",
                          upcoming: "—",
                        }[cell.status] || "—";
                        const isSelected = attReqForm.date === cell.date;
                        return (
                          <button
                            key={cell.date}
                            type="button"
                            onClick={() => setAttReqForm((f) => ({ ...f, date: cell.date }))}
                            title={`${cell.date}: ${cell.label}`}
                            className={`h-12 px-1.5 py-1 rounded-lg border text-left flex flex-col justify-between transition hover:ring-2 hover:ring-brand-400 ${
                              badgeMap[cell.status] || badgeMap.upcoming
                            } ${isSelected ? "ring-2 ring-brand-600" : ""}`}
                          >
                            <div className="flex items-center justify-between w-full leading-none">
                              <span className="font-extrabold text-[11px]">{cell.day}</span>
                              {cell.hours_worked > 0 && (
                                <span className="text-[9px] font-mono">{cell.hours_worked}h</span>
                              )}
                            </div>
                            <div className="text-[9px] font-bold truncate w-full leading-none">
                              {shortLabel}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 text-[10px] font-bold text-slate-600">
                      <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-emerald-400 inline-block" /> Full</span>
                      <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-amber-400 inline-block" /> Half Day</span>
                      <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-rose-400 inline-block" /> Absent</span>
                      <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-slate-300 inline-block" /> Week Off</span>
                      <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-indigo-400 inline-block" /> Holiday</span>
                      <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-purple-400 inline-block" /> Leave</span>
                    </div>
                  </div>

                  {/* Employee Attendance Correction Request -> HR */}
                  <form
                    onSubmit={handleSubmitAttReq}
                    className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3"
                  >
                    <h3 className="text-sm font-extrabold text-slate-900">
                      Send Attendance Request to HR
                    </h3>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Date *</label>
                        <input
                          type="date"
                          required
                          value={attReqForm.date}
                          onChange={(e) => setAttReqForm({ ...attReqForm, date: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Requested Status *</label>
                        <select
                          value={attReqForm.requested_status}
                          onChange={(e) =>
                            setAttReqForm({ ...attReqForm, requested_status: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                        >
                          <option value="present">Full Day (Present)</option>
                          <option value="half_day">Half Day</option>
                          <option value="wfh">Work From Home</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Check-In Time</label>
                        <input
                          type="time"
                          value={attReqForm.requested_check_in}
                          onChange={(e) =>
                            setAttReqForm({ ...attReqForm, requested_check_in: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Check-Out Time</label>
                        <input
                          type="time"
                          value={attReqForm.requested_check_out}
                          onChange={(e) =>
                            setAttReqForm({ ...attReqForm, requested_check_out: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Reason for Correction *</label>
                      <textarea
                        rows={2}
                        required
                        value={attReqForm.reason}
                        onChange={(e) => setAttReqForm({ ...attReqForm, reason: e.target.value })}
                        placeholder="Forgot check-out / field visit / biometric issue..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingAttReq}
                      className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold"
                    >
                      {savingAttReq ? "Sending..." : "Submit Request to HR"}
                    </button>
                  </form>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    My Attendance Regularization Requests
                  </h3>
                  {(workspace?.attendance_requests || []).length === 0 ? (
                    <p className="text-slate-400">No attendance correction requests submitted yet.</p>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {(workspace?.attendance_requests || []).map((req) => (
                        <div
                          key={req.id}
                          className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-2"
                        >
                          <div>
                            <div className="font-bold text-slate-900">
                              {req.date} •{" "}
                              <span className="uppercase text-brand-700">{req.requested_status}</span>
                            </div>
                            <div className="text-slate-600">{req.reason}</div>
                            {req.review_note && (
                              <div className="text-[11px] text-indigo-700 font-semibold mt-0.5">
                                HR Note: {req.review_note}
                              </div>
                            )}
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              req.status === "approved"
                                ? "bg-emerald-50 text-emerald-700"
                                : req.status === "rejected"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {req.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {resolvedTab === "work_logs" && (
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

            {resolvedTab === "leaves" && (
              <div className="space-y-6 text-xs">
                {/* Annual Leave Quota Balances */}
                <div className="grid sm:grid-cols-3 gap-4">
                  {[
                    {
                      key: "casual",
                      title: "Casual Leave (12 / Year)",
                      note: "Max 3 consecutive days at once (>3 needs special HR approval)",
                      cls: "border-indigo-200 bg-indigo-50 text-indigo-900",
                    },
                    {
                      key: "sick",
                      title: "Sick Leave (12 / Year)",
                      note: "HR final approval required",
                      cls: "border-emerald-200 bg-emerald-50 text-emerald-900",
                    },
                    {
                      key: "emergency",
                      title: "Emergency Leave (10 / Year)",
                      note: "HR / Manager review required",
                      cls: "border-amber-200 bg-amber-50 text-amber-900",
                    },
                  ].map((q) => {
                    const bal = workspace?.leave_balances?.[q.key] || {
                      annual_limit: q.key === "emergency" ? 10 : 12,
                      used: 0,
                      pending: 0,
                      remaining: q.key === "emergency" ? 10 : 12,
                    };
                    return (
                      <div key={q.key} className={`rounded-2xl border p-4 space-y-1 ${q.cls}`}>
                        <div className="font-extrabold text-sm">{q.title}</div>
                        <div className="text-2xl font-extrabold">
                          {bal.remaining}{" "}
                          <span className="text-xs font-semibold opacity-75">
                            remaining / {bal.annual_limit}
                          </span>
                        </div>
                        <div className="text-[11px] opacity-80">
                          Used: {bal.used} • Pending: {bal.pending} • {q.note}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid lg:grid-cols-12 gap-6 items-start">
                  <form
                    onSubmit={handleApplyLeave}
                    className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-4"
                  >
                    <h2 className="text-base font-extrabold text-slate-900">Apply for Leave</h2>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Leave Type</label>
                      <select
                        value={leaveForm.leave_type}
                        onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                      >
                        <option value="casual">Casual Leave (12/yr • Max 3 at once)</option>
                        <option value="sick">Sick Leave (12/yr)</option>
                        <option value="emergency">Emergency Leave (10/yr)</option>
                        <option value="earned">Earned Leave</option>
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
                      {savingLeave ? "Submitting..." : "Submit Leave Request to HR"}
                    </button>
                  </form>

                  <div className="lg:col-span-7 space-y-3">
                    {(workspace?.leaves || []).map((l) => (
                      <div
                        key={l.id}
                        className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="font-extrabold text-slate-900 capitalize">
                            {l.leave_type} Leave • {l.days_count} day(s)
                            {l.needs_special_hr_approval && (
                              <span className="ml-2 px-2 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px]">
                                Special HR (&gt;3d Casual)
                              </span>
                            )}
                          </div>
                          <div className="text-slate-600">
                            {l.start_date} → {l.end_date} •{" "}
                            <span className="text-indigo-700 font-semibold">
                              {l.workflow_stage_label || "HR Review"}
                            </span>
                          </div>
                          <p className="text-slate-500">{l.reason}</p>
                          {l.manager_comment && (
                            <div className="text-[11px] bg-slate-50 border border-slate-200 px-2.5 py-1 rounded text-slate-700">
                              Manager ({l.manager_decision?.toUpperCase()}): {l.manager_comment}
                            </div>
                          )}
                          {l.review_note && (
                            <div className="text-[11px] text-indigo-700 font-semibold">
                              HR Final Note: {l.review_note}
                            </div>
                          )}
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase shrink-0 ${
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
              </div>
            )}

            {resolvedTab === "payouts" && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                      <th className="py-3 px-4">Month (1st Release)</th>
                      <th className="py-3 px-4">Attendance Days</th>
                      <th className="py-3 px-4">Gross Earnings</th>
                      <th className="py-3 px-4">PF / ESIC / Ded</th>
                      <th className="py-3 px-4">Net Payout &amp; UTR</th>
                      <th className="py-3 px-4 text-right">Payslip</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(workspace?.payouts || []).map((p) => (
                      <tr key={p.id}>
                        <td className="py-3.5 px-4">
                          <div className="font-mono font-bold">{p.month}</div>
                          <div className="text-[10px] text-slate-500">
                            Release: {p.release_date || "1st of Month"}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-[11px]">
                          Present {p.present_days}/{p.working_days} • Half {p.half_days}
                        </td>
                        <td className="py-3.5 px-4 font-semibold">
                          ₹{p.gross_earnings || p.basic_pay}
                        </td>
                        <td className="py-3.5 px-4 text-rose-600 text-[11px]">
                          -₹{p.total_deductions || p.deductions}
                          {(Number(p.pf_employee || 0) > 0 || Number(p.esic_employee || 0) > 0) && (
                            <div className="text-[10px] text-slate-500">
                              PF ₹{p.pf_employee} • ESIC ₹{p.esic_employee}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-extrabold text-emerald-700">₹{p.net_payout}</div>
                          <div className="font-mono text-[10px] text-slate-500">
                            {p.payment_reference}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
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

            {resolvedTab === "profile" && (
              <div className="grid lg:grid-cols-12 gap-5 items-start">
                <form
                  onSubmit={handleSaveProfile}
                  className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-card space-y-4 text-xs"
                >
                  <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
                    <label className="relative cursor-pointer group shrink-0">
                      <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-brand-200 bg-brand-50 flex items-center justify-center text-xl font-extrabold text-brand-700">
                        {avatarUpload ? (
                          <img
                            src={URL.createObjectURL(avatarUpload)}
                            alt="Preview"
                            className="w-full h-full object-cover"
                          />
                        ) : profile?.avatar_url ? (
                          <img
                            src={profile.avatar_url}
                            alt={profile.full_name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          (profile?.full_name || "GB").slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <span className="absolute -bottom-1 -right-1 p-1.5 rounded-lg bg-brand-600 text-white shadow">
                        <Camera className="w-3.5 h-3.5" />
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => setAvatarUpload(e.target.files?.[0] || null)}
                      />
                    </label>
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900">
                        {profile?.full_name}
                      </h2>
                      <div className="text-brand-700 font-bold">{profile?.designation}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                        {profile?.employee_code} • {profile?.employment_type_label} • {profile?.shift_label}
                      </div>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3.5">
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
                      <label className="block font-semibold text-slate-600 mb-1">Alternate Phone</label>
                      <input
                        type="text"
                        disabled
                        value={profile?.alternate_phone || "—"}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Primary Phone</label>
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
                    <div className="sm:col-span-2">
                      <label className="block font-semibold text-slate-600 mb-1">Permanent Address</label>
                      <textarea
                        rows={2}
                        disabled
                        value={profile?.permanent_address || profile?.address || "—"}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold"
                  >
                    {savingProfile ? "Saving..." : "Save Profile & Photo"}
                  </button>
                </form>

                {/* Qualification & Verified Docs Panel */}
                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-card space-y-4 text-xs">
                  <div className="flex items-center gap-2 font-extrabold text-sm text-slate-900">
                    <GraduationCap className="w-4 h-4 text-brand-600" />
                    Education & Verification Records
                  </div>
                  {profile?.education_details?.course ? (
                    <div className="space-y-2 bg-slate-50 p-4 rounded-xl border border-slate-200">
                      <div>
                        <span className="text-slate-400">Course & Specialization:</span>
                        <div className="font-bold text-slate-900">
                          {profile.education_details.course} ({profile.education_details.specialization})
                        </div>
                      </div>
                      <div>
                        <span className="text-slate-400">University / Institute:</span>
                        <div className="font-semibold text-slate-800">
                          {profile.education_details.university_name} — {profile.education_details.institute_name}
                        </div>
                      </div>
                      <div>
                        <span className="text-slate-400">Duration & Status:</span>
                        <div className="font-semibold text-slate-800">
                          {profile.education_details.starting_year} – {profile.education_details.passing_year} ({profile.education_details.course_status === "pursuing" ? "Currently Studying" : "Completed"})
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-slate-400">Education details verified on file.</p>
                  )}

                  {profile?.certificate_url && (
                    <a
                      href={profile.certificate_url}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full py-2.5 px-4 rounded-xl border border-brand-200 bg-brand-50 text-brand-700 font-bold inline-flex items-center justify-center gap-2 hover:bg-brand-100"
                    >
                      View Uploaded Marksheet / Certificate <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            )}

            {resolvedTab === "manager_team" && <ManagerPanelPage token={token} />}

            {hrSectionMap[resolvedTab] && (
              <HRPanelPage
                token={token}
                currentProfile={profile}
                activeSection={hrSectionMap[resolvedTab]}
              />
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
          </div>
        </main>
      </div>

      {/* Official Payslip Viewer Modal */}
      {payslipModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm overflow-y-auto p-4 flex items-start sm:items-center justify-center">
          <div className="w-full max-w-xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-xs my-auto max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between sticky top-0 z-10">
              <div>
                <div className="font-extrabold text-sm">GramBasket Private Limited</div>
                <div className="text-[11px] text-indigo-200">
                  Official Payslip • {payslipModal.month} (Release: {payslipModal.release_date || "1st of Month"})
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPayslipModal(null)}
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <div className="text-slate-400">Employee</div>
                  <div className="font-bold text-slate-900">{profile?.full_name}</div>
                  <div className="font-mono text-[11px] text-slate-500">{profile?.employee_code}</div>
                </div>
                <div>
                  <div className="text-slate-400">Role / Dept</div>
                  <div className="font-bold text-slate-900">{profile?.position_label || profile?.designation}</div>
                  <div className="text-[11px] text-slate-500">{profile?.department}</div>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <div className="text-slate-400">Attendance Days</div>
                  <div className="font-bold text-slate-900">
                    {payslipModal.present_days ?? 0}/{payslipModal.working_days ?? 30} Present
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Half {payslipModal.half_days ?? 0} • WkOff {payslipModal.week_off_days ?? 0}
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 border-t border-b border-slate-200 py-3">
                <div className="space-y-1.5">
                  <div className="font-extrabold text-slate-900 uppercase text-[10px]">Earnings</div>
                  <div className="flex justify-between"><span>Basic Pay</span><strong>₹{payslipModal.basic_pay}</strong></div>
                  <div className="flex justify-between"><span>HRA</span><strong>₹{payslipModal.hra}</strong></div>
                  <div className="flex justify-between"><span>Conveyance</span><strong>₹{payslipModal.conveyance_allowance || "0.00"}</strong></div>
                  <div className="flex justify-between"><span>Medical</span><strong>₹{payslipModal.medical_allowance || "0.00"}</strong></div>
                  <div className="flex justify-between"><span>Special Allowances</span><strong>₹{payslipModal.allowances}</strong></div>
                  <div className="flex justify-between"><span>Bonus / Incentives</span><strong>₹{payslipModal.bonus}</strong></div>
                </div>
                <div className="space-y-1.5">
                  <div className="font-extrabold text-rose-700 uppercase text-[10px]">Deductions &amp; Statutory</div>
                  <div className="flex justify-between text-rose-600"><span>PF (Employee)</span><strong>-₹{payslipModal.pf_employee || "0.00"}</strong></div>
                  <div className="flex justify-between text-rose-600"><span>ESIC (Employee)</span><strong>-₹{payslipModal.esic_employee || "0.00"}</strong></div>
                  <div className="flex justify-between text-rose-600"><span>Professional Tax</span><strong>-₹{payslipModal.professional_tax || "0.00"}</strong></div>
                  <div className="flex justify-between text-rose-600"><span>TDS / Income Tax</span><strong>-₹{payslipModal.tds_deduction || "0.00"}</strong></div>
                  <div className="flex justify-between text-rose-600"><span>Other / LOP</span><strong>-₹{payslipModal.deductions}</strong></div>
                  <div className="flex justify-between text-slate-500 pt-1 border-t border-slate-100">
                    <span>Gross Earnings</span><strong>₹{payslipModal.gross_earnings || payslipModal.basic_pay}</strong>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-base font-extrabold text-emerald-700">
                <span>Net Salary Paid</span>
                <span>₹{payslipModal.net_payout}</span>
              </div>
              <div className="text-[11px] text-slate-500">
                UTR Ref: <span className="font-mono font-bold text-slate-700">{payslipModal.payment_reference}</span> • Remarks: {payslipModal.remarks}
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
