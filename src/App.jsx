import React, { useEffect, useState } from "react";
import {
  Link,
  matchPath,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  AlertTriangle,
  Award,
  BadgeCheck,
  Bell,
  Building2,
  CalendarDays,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  Coffee,
  CreditCard,
  Crown,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Inbox,
  IndianRupee,
  LayoutDashboard,
  LifeBuoy,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Menu,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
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
  detectClientDeviceType,
  fetchAttendanceMonth,
  fetchEmployeeWorkspace,
  punchAttendance,
  submitAttendanceRequest,
  updateMyProfile,
} from "./services/api";
import { downloadOfficialPayslipPdf } from "./utils/pdfGenerators";
import LoginPage from "./pages/LoginPage";
import FirstLoginPasswordPage from "./pages/FirstLoginPasswordPage";
import OnboardingProfilePage from "./pages/OnboardingProfilePage";
import VirtualIdCardPage from "./pages/VirtualIdCardPage";
import PublicVerifyIdPage from "./pages/PublicVerifyIdPage";
import HRPanelPage from "./pages/HRPanelPage";
import ManagerPanelPage from "./pages/ManagerPanelPage";
import TicketsPage from "./pages/TicketsPage";
import InboxPage from "./pages/InboxPage";
import WorkLogsPage from "./pages/WorkLogsPage";

const TOKEN_KEY = "gbt_employee_token";
const PROFILE_HINT_KEY = "gbt_employee_profile_hint";
const SIDEBAR_COLLAPSED_KEY = "gbt_employee_sidebar_collapsed";

const TAB_TO_PATH = {
  dashboard: "/dashboard",
  id_card: "/id-card",
  attendance: "/attendance",
  tickets: "/tickets",
  inbox: "/inbox",
  work_logs: "/work-logs",
  leaves: "/leaves",
  payouts: "/payouts",
  profile: "/profile",
  manager_team: "/manager/team",
  hr_admin_accounts: "/hr/admin-accounts",
  hr_onboarding: "/hr/onboarding",
  hr_staff: "/hr/staff",
  hr_tickets: "/hr/tickets",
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1";
    } catch {
      return false;
    }
  });
  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Attendance controls & calendar (Desktop PC check-in/out enforcement)
  const [isMobileDevice, setIsMobileDevice] = useState(
    () => detectClientDeviceType().device_type === "mobile"
  );
  useEffect(() => {
    const onResize = () =>
      setIsMobileDevice(detectClientDeviceType().device_type === "mobile");
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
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

  // Leave form
  const [leaveForm, setLeaveForm] = useState({
    leave_type: "casual",
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    reason: "",
  });
  const [savingLeave, setSavingLeave] = useState(false);

  // Profile edit form (requires HR Approval)
  const [profileForm, setProfileForm] = useState({
    phone: "",
    alternate_phone: "",
    address: "",
    permanent_address: "",
    emergency_contact: "",
    blood_group: "",
    reason: "",
  });
  const [avatarUpload, setAvatarUpload] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState("");

  // Payslip Modal
  const [payslipModal, setPayslipModal] = useState(null);

  const loadWorkspace = async (tk = token) => {
    if (!tk) return;
    setLoading(true);
    try {
      const data = await fetchEmployeeWorkspace(tk);
      setWorkspace(data);
      setMonthCal(data.attendance_calendar || null);
      const isHigh = Boolean(
        data.is_high_level ||
          data.profile?.is_high_level ||
          data.profile?.is_superuser ||
          data.effective_role === "admin" ||
          data.effective_role === "executive"
      );
      setMustChangePassword(!isHigh && Boolean(data.profile?.must_change_password));
      setOnboardingRequired(!isHigh && Boolean(data.profile?.onboarding_required));
      setProfileHint(data.profile || null);
      if (data.profile) {
        localStorage.setItem(PROFILE_HINT_KEY, JSON.stringify(data.profile));
      }
      setProfileForm({
        phone: data.profile?.phone || "",
        alternate_phone: data.profile?.alternate_phone || "",
        address: data.profile?.address || "",
        permanent_address: data.profile?.permanent_address || "",
        emergency_contact: data.profile?.emergency_contact || "",
        blood_group: data.profile?.blood_group || "",
        reason: "",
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
            res.must_change_password ?? res.profile?.must_change_password
          );
          const nextOnboarding = Boolean(
            res.onboarding_required ?? res.profile?.onboarding_required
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
  const shiftWindow = workspace?.shift_window || null;
  const effectiveRole =
    workspace?.effective_role ||
    profile?.effective_role ||
    (profile?.is_superuser || profile?.role === "admin"
      ? "admin"
      : profile?.role === "executive"
      ? "executive"
      : profile?.role === "hr"
      ? "hr"
      : profile?.role === "manager"
      ? "manager"
      : "employee");
  const isHighLevel = Boolean(
    workspace?.is_high_level ||
      profile?.is_high_level ||
      profile?.is_superuser ||
      effectiveRole === "admin" ||
      effectiveRole === "executive"
  );
  const execSummary = workspace?.executive_summary || null;

  const handleAttendanceAction = async (action) => {
    if (isMobileDevice) {
      alert(
        "Check-In and Check-Out are not allowed on mobile devices. Please log in from your office PC or laptop."
      );
      return;
    }
    setPunching(true);
    try {
      const res = await punchAttendance(token, {
        action,
        work_summary: attSummary,
      });
      const record = res.record || res;
      if (res.calendar) setMonthCal(res.calendar);
      setWorkspace((prev) => ({
        ...prev,
        today_attendance: record,
        shift_window: res.shift_window || prev.shift_window,
        attendance_records: [
          record,
          ...(prev.attendance_records || []).filter((r) => r.id !== record.id),
        ],
      }));
      setAttSummary("");
      if (res.detail && action === "check_in" && record?.is_late_checkin) {
        alert(res.detail);
      }
    } catch (err) {
      alert(err.message);
      loadWorkspace(token);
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
    setProfileNotice("");
    try {
      let res;
      if (avatarUpload) {
        const fd = new FormData();
        fd.append("phone", profileForm.phone);
        fd.append("alternate_phone", profileForm.alternate_phone);
        fd.append("address", profileForm.address);
        fd.append("permanent_address", profileForm.permanent_address);
        fd.append("emergency_contact", profileForm.emergency_contact);
        fd.append("blood_group", profileForm.blood_group);
        if (profileForm.reason) fd.append("reason", profileForm.reason);
        fd.append("avatar", avatarUpload);
        res = await updateMyProfile(token, fd);
        setAvatarUpload(null);
      } else {
        res = await updateMyProfile(token, profileForm);
      }
      const nextProfile = res.profile || profile;
      setWorkspace((prev) => ({
        ...prev,
        profile: nextProfile,
        pending_profile_requests: res.profile_request
          ? [
              res.profile_request,
              ...(prev.pending_profile_requests || []).filter(
                (r) => r.id !== res.profile_request.id
              ),
            ]
          : prev.pending_profile_requests,
      }));
      if (nextProfile) {
        localStorage.setItem(PROFILE_HINT_KEY, JSON.stringify(nextProfile));
      }
      const noticeMsg =
        res.detail ||
        "Profile & photo change request submitted to Assigned HR for approval.";
      setProfileNotice(noticeMsg);
      setProfileForm((prev) => ({ ...prev, reason: "" }));
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const unreadBadge = workspace?.unread_notifications_count || 0;
  // Pure Role-Based Navigation Menus (Employee, TL/Manager/DeptHead, HR 3-Tier, Executive/Admin)
  const navGroups = isHighLevel
    ? [
        {
          heading: effectiveRole === "admin" ? "Super Admin Command" : "Executive Leadership",
          items: [
            { id: "dashboard", label: effectiveRole === "admin" ? "Admin Overview" : "Executive Overview", icon: LayoutDashboard },
            { id: "hr_staff", label: "Employees & Promotions", icon: Award },
            { id: "hr_tickets", label: "Ticket Queue", icon: LifeBuoy },
            { id: "hr_onboarding", label: "Onboard Staff", icon: UserPlus },
            ...(profile?.is_superuser
              ? [{ id: "hr_admin_accounts", label: "C-Suite / HR / Admin", icon: Shield }]
              : []),
            { id: "hr_leaves", label: "Leave Approvals", icon: CalendarDays },
            { id: "hr_attendance", label: "Org Attendance & OT", icon: Clock },
            { id: "hr_att_requests", label: "Attendance Requests", icon: UserCheck },
            { id: "hr_payouts", label: "Payroll & Payouts", icon: IndianRupee },
            { id: "manager_team", label: "Department & Teams", icon: Users },
            { id: "work_logs", label: "Work Assignments & Logs", icon: ClipboardList },
            { id: "inbox", label: unreadBadge ? `Notifications (${unreadBadge})` : "Notifications & Mails", icon: Inbox },
          ],
        },
        {
          heading: "My Identity",
          items: [
            { id: "id_card", label: "Virtual ID Card", icon: CreditCard },
            { id: "profile", label: "My Profile", icon: User },
          ],
        },
      ]
    : effectiveRole === "hr"
    ? [
        {
          heading:
            profile?.hr_tier === "hr_supervisor"
              ? "HR Supervisor (Top Rank)"
              : profile?.hr_tier === "hr_manager"
              ? "HR Manager (Team)"
              : "HR Executive (Assigned)",
          items: [
            { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
            { id: "hr_tickets", label: "HR Ticket Desk", icon: LifeBuoy },
            { id: "hr_onboarding", label: "Employee Onboarding", icon: UserPlus },
            { id: "hr_staff", label: "Assigned Staff", icon: Users },
            { id: "hr_leaves", label: "Leave Approvals", icon: CalendarDays },
            { id: "hr_attendance", label: "Attendance & OT", icon: Clock },
            { id: "hr_att_requests", label: "Att Requests", icon: UserCheck },
            { id: "hr_payouts", label: "Salary Payouts", icon: IndianRupee },
            { id: "manager_team", label: "Lead Reviews", icon: Users },
          ],
        },
        {
          heading: "My Self-Service",
          items: [
            { id: "attendance", label: "My Attendance", icon: Clock },
            { id: "tickets", label: "My Tickets", icon: LifeBuoy },
            { id: "inbox", label: unreadBadge ? `Notifications (${unreadBadge})` : "Notifications & Mails", icon: Inbox },
            {
              id: "work_logs",
              label: workspace?.stats?.assigned_works_pending
                ? `Work Logs (${workspace.stats.assigned_works_pending})`
                : "Work Logs & Tasks",
              icon: ClipboardList,
            },
            { id: "leaves", label: "My Leaves", icon: CalendarDays },
            { id: "payouts", label: "Payslips", icon: IndianRupee },
            { id: "id_card", label: "Virtual ID Card", icon: CreditCard },
            { id: "profile", label: "My Profile", icon: User },
          ],
        },
      ]
    : effectiveRole === "manager"
    ? [
        {
          heading: `${profile?.position_label || "Lead"} Desk`,
          items: [
            { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
            { id: "manager_team", label: "My Team & Tickets", icon: Users },
          ],
        },
        {
          heading: "My Workspace",
          items: [
            { id: "attendance", label: "Attendance & Calendar", icon: Clock },
            { id: "tickets", label: "Ticket Request", icon: LifeBuoy },
            { id: "inbox", label: unreadBadge ? `Notifications (${unreadBadge})` : "Notifications & Mails", icon: Inbox },
            {
              id: "work_logs",
              label: workspace?.stats?.assigned_works_pending
                ? `Work Logs (${workspace.stats.assigned_works_pending})`
                : "Work Logs & Tasks",
              icon: ClipboardList,
            },
            { id: "leaves", label: "Leaves", icon: CalendarDays },
            { id: "payouts", label: "Payouts & Payslips", icon: IndianRupee },
            { id: "id_card", label: "Virtual ID Card", icon: CreditCard },
            { id: "profile", label: "My Profile", icon: User },
          ],
        },
      ]
    : [
        {
          heading: "Employee Workspace",
          items: [
            { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
            { id: "attendance", label: "Attendance & Calendar", icon: Clock },
            { id: "tickets", label: "Ticket Request", icon: LifeBuoy },
            { id: "inbox", label: unreadBadge ? `Notifications (${unreadBadge})` : "Notifications & Mails", icon: Inbox },
            {
              id: "work_logs",
              label: workspace?.stats?.assigned_works_pending
                ? `Work Logs (${workspace.stats.assigned_works_pending})`
                : "Work Logs & Tasks",
              icon: ClipboardList,
            },
            { id: "leaves", label: "Leaves", icon: CalendarDays },
            { id: "payouts", label: "Payouts & Payslips", icon: IndianRupee },
            { id: "id_card", label: "Virtual ID Card", icon: CreditCard },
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
    hr_tickets: "tickets",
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
      {/* Pinned & Collapsible Left Sidebar (Full or Half-Width Icon Rail) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 h-full bg-slate-900 text-slate-100 flex flex-col justify-between transition-all duration-200 lg:static lg:translate-x-0 shrink-0 ${
          sidebarCollapsed ? "w-64 lg:w-20" : "w-64"
        } ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
          <div
            className={`h-16 border-b border-slate-800 flex items-center sticky top-0 bg-slate-900 z-10 ${
              sidebarCollapsed ? "px-3 lg:justify-center justify-between" : "px-4 justify-between"
            }`}
          >
            <div className={`flex items-center gap-2.5 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
              <img
                src="/logo.png"
                alt="GramBasket"
                className="h-8 w-8 rounded-lg bg-white p-0.5 object-contain shrink-0"
              />
              <div className="min-w-0">
                <div className="text-sm font-extrabold leading-none truncate">GramBasket</div>
                <div className="text-[10px] text-indigo-300 font-semibold mt-0.5 uppercase truncate">
                  {profile?.position_label || effectiveRole}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleSidebarCollapsed}
                title={sidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar to Half"}
                className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition"
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="w-4 h-4" />
                ) : (
                  <PanelLeftClose className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="lg:hidden p-1.5 rounded-lg hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-2.5 space-y-4">
            {navGroups.map((group) => (
              <div key={group.heading} className="space-y-1">
                {!sidebarCollapsed ? (
                  <div className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 truncate">
                    {group.heading}
                  </div>
                ) : (
                  <div className="hidden lg:block border-t border-slate-800 my-1.5" />
                )}
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = resolvedTab === item.id;
                  const targetPath = TAB_TO_PATH[item.id] || "/dashboard";
                  return (
                    <Link
                      key={item.id}
                      to={targetPath}
                      title={item.label}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`w-full py-2.5 rounded-xl text-xs font-bold flex items-center transition ${
                        sidebarCollapsed
                          ? "px-3.5 lg:px-0 lg:justify-center gap-2.5 lg:gap-0"
                          : "px-3.5 gap-2.5"
                      } ${
                        active
                          ? "bg-brand-600 text-white shadow-sm"
                          : "text-slate-300 hover:bg-slate-800 hover:text-white"
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className={sidebarCollapsed ? "lg:hidden truncate" : "truncate"}>
                        {item.label}
                      </span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="p-3 border-t border-slate-800 space-y-2.5 shrink-0">
          <div
            className={`bg-slate-800/80 rounded-xl p-2.5 flex items-center gap-2.5 ${
              sidebarCollapsed ? "lg:justify-center" : ""
            }`}
          >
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
            <div className={`min-w-0 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
              <div className="text-xs font-bold truncate">{profile?.full_name}</div>
              <div className="text-[11px] text-indigo-300 font-mono truncate">
                {profile?.employee_code}
              </div>
              <div className="text-[10px] uppercase text-slate-400 truncate">
                {profile?.position_label || effectiveRole}
              </div>
            </div>
          </div>
          <button
            type="button"
            title="Logout"
            onClick={handleLogout}
            className="w-full px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-600/90 text-xs font-bold flex items-center justify-center gap-2 transition"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className={sidebarCollapsed ? "lg:hidden" : ""}>Logout</span>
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
            {resolvedTab === "dashboard" && isHighLevel && (
              <div className="space-y-6">
                {/* Executive / Super Admin Command Banner (Attendance Exempt) */}
                <div className="bg-gradient-to-r from-slate-900 via-brand-800 to-indigo-700 text-white rounded-2xl p-6 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-indigo-200 flex items-center gap-1.5">
                      <Crown className="w-3.5 h-3.5 text-amber-300" />
                      {profile?.position_label || profile?.designation} • {profile?.department}
                    </div>
                    <h2 className="text-2xl font-extrabold mt-1">
                      Welcome, {profile?.full_name}
                    </h2>
                    <p className="text-xs text-indigo-100 mt-1">
                      {profile?.is_superuser
                        ? "Super Admin Authority: Full organizational control, C-Suite & HR account management, employee details & promotions."
                        : "Executive Leadership Command: Organization-wide staff visibility, department insights, rank promotions & approvals."}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="px-3.5 py-2 rounded-xl bg-white/15 border border-white/25 text-xs font-extrabold inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                      No Attendance Required (Leadership Exempt)
                    </span>
                  </div>
                </div>

                {/* High-Level Command Shortcuts */}
                <div className="grid sm:grid-cols-3 gap-3.5">
                  <button
                    type="button"
                    onClick={() => navigateToTab("hr_staff")}
                    className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-brand-400 shadow-card text-left transition"
                  >
                    <div className="text-xs font-extrabold text-indigo-700 flex items-center gap-1.5">
                      <Award className="w-4 h-4" /> All Employees &amp; Promotions
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      View complete staff details, salaries, MFA status &amp; promote employee ranks.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateToTab("hr_onboarding")}
                    className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-brand-400 shadow-card text-left transition"
                  >
                    <div className="text-xs font-extrabold text-brand-700 flex items-center gap-1.5">
                      <UserPlus className="w-4 h-4" /> Onboard New Team Member
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Provision GBT IDs across TL, Deputy Manager, Manager &amp; Dept Head positions.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navigateToTab(profile?.is_superuser ? "hr_admin_accounts" : "hr_payouts")
                    }
                    className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-brand-400 shadow-card text-left transition"
                  >
                    <div className="text-xs font-extrabold text-emerald-700 flex items-center gap-1.5">
                      {profile?.is_superuser ? (
                        <Shield className="w-4 h-4" />
                      ) : (
                        <IndianRupee className="w-4 h-4" />
                      )}
                      {profile?.is_superuser
                        ? "Manage C-Suite / HR / Admin"
                        : "Payroll & Salary Payouts"}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {profile?.is_superuser
                        ? "Super Admin exclusive: add or update CEO, Founder, CFO, COO & HR accounts."
                        : "Inspect monthly payroll disbursements and organization salary totals."}
                    </p>
                  </button>
                </div>

                {/* Organization KPIs */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    {
                      label: "Active Employees",
                      value: execSummary?.active_staff ?? 0,
                      color: "text-brand-700",
                    },
                    {
                      label: "Clocked In Today",
                      value: execSummary?.clocked_in_today ?? 0,
                      color: "text-emerald-600",
                    },
                    {
                      label: "Pending Leaves / Att",
                      value:
                        (execSummary?.pending_leaves ?? 0) +
                        (execSummary?.pending_attendance_requests ?? 0),
                      color: "text-amber-600",
                    },
                    {
                      label: "Monthly Payroll Pool",
                      value: `₹${Number(execSummary?.monthly_payroll_commitment || 0).toLocaleString("en-IN")}`,
                      color: "text-slate-900",
                    },
                  ].map((s) => (
                    <div
                      key={s.label}
                      className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card"
                    >
                      <div className="text-xs font-semibold text-slate-500">{s.label}</div>
                      <div className={`text-2xl sm:text-3xl font-extrabold mt-1 ${s.color}`}>
                        {s.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Department Breakdown & Rank Distribution */}
                <div className="grid lg:grid-cols-2 gap-5">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-brand-600" /> Department Headcount &amp; Payroll
                      </h3>
                      <button
                        type="button"
                        onClick={() => navigateToTab("hr_staff")}
                        className="text-xs font-bold text-brand-600"
                      >
                        Directory
                      </button>
                    </div>
                    {(execSummary?.departments || []).map((d) => (
                      <div
                        key={d.department}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-800">{d.department}</div>
                          <div className="text-[11px] text-slate-500">
                            {d.count} active member{d.count === 1 ? "" : "s"}
                          </div>
                        </div>
                        <div className="font-extrabold text-emerald-700">
                          ₹{Number(d.payroll || 0).toLocaleString("en-IN")} / mo
                        </div>
                      </div>
                    ))}
                    {(execSummary?.departments || []).length === 0 && (
                      <p className="text-xs text-slate-400">No departments found.</p>
                    )}
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                        <Award className="w-4 h-4 text-indigo-600" /> Workforce Position Breakdown
                      </h3>
                      <span className="text-[11px] font-bold text-slate-400">
                        MFA Enrolled: {execSummary?.mfa_enrolled_staff ?? 0}/{execSummary?.active_staff ?? 0}
                      </span>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {(execSummary?.ranks || []).map((r) => (
                        <div
                          key={r.position}
                          className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                        >
                          <span className="font-bold text-slate-800 truncate">{r.position_label}</span>
                          <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 font-extrabold text-brand-700">
                            {r.count}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {resolvedTab === "dashboard" && !isHighLevel && (
              <div className="space-y-5">
                {/* Shift Check-In / Out & Time Rules Banner */}
                <div className="bg-gradient-to-r from-brand-700 to-indigo-600 text-white rounded-2xl p-6 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-indigo-200">
                      <span>
                        {profile?.position_label || effectiveRole} • {profile?.department}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white/15 text-white border border-white/25">
                        {shiftWindow?.shift_label || profile?.shift_label || "Regular Shift (9:00 AM – 5:00 PM)"}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-100 border border-emerald-300/30">
                        HR Work Mode: {shiftWindow?.assigned_work_mode_label || profile?.work_mode_label || "On-Site"}
                      </span>
                    </div>
                    <h2 className="text-2xl font-extrabold mt-1">
                      Welcome, {profile?.full_name}
                    </h2>
                    <p className="text-xs text-indigo-100 mt-1">
                      {todayAtt?.check_in_at && !todayAtt?.check_out_at
                        ? `Clocked in at ${new Date(todayAtt.check_in_at).toLocaleTimeString()}${
                            todayAtt?.is_late_checkin && !todayAtt?.late_regularized_by_hr
                              ? " • LATE CHECK-IN (Capped at Half Day unless HR approves Full Day)"
                              : ""
                          }`
                        : todayAtt?.check_out_at
                        ? `Shift Completed: ${todayAtt.status_label || todayAtt.status} (${todayAtt.hours_worked} hrs worked • Cannot re-check-in today)`
                        : shiftWindow?.shift_ended
                        ? "Your shift window has ended for today — attendance remains Absent."
                        : shiftWindow?.before_open
                        ? `Check-in opens 10 mins prior at ${
                            shiftWindow?.early_open_at
                              ? new Date(shiftWindow.early_open_at).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : "shift start"
                          }.`
                        : "Opens 10m early • >=1m late = Half Day (HR approval for Full Day) • 8h Full Day | 5h Half Day | <3h Absent"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {isMobileDevice ? (
                      <div className="px-3.5 py-2.5 rounded-xl bg-rose-950/50 border border-rose-300/40 text-rose-100 text-xs font-bold inline-flex items-center gap-2 max-w-xs">
                        <Monitor className="w-4 h-4 shrink-0 text-rose-300" />
                        <span>
                          Desktop / PC Required: Check-In &amp; Check-Out are blocked on mobile devices.
                        </span>
                      </div>
                    ) : (
                      <>
                        {!todayAtt?.check_in_at && !shiftWindow?.shift_ended && (
                          <button
                            type="button"
                            disabled={punching || shiftWindow?.before_open}
                            onClick={() => handleAttendanceAction("check_in")}
                            className="px-5 py-2.5 rounded-xl bg-white text-brand-700 font-extrabold text-xs shadow-sm hover:bg-indigo-50 disabled:opacity-50"
                          >
                            {punching
                              ? "Recording..."
                              : shiftWindow?.before_open
                              ? "Opens 10m Before Shift"
                              : "Check In Now (PC)"}
                          </button>
                        )}
                        {!todayAtt?.check_in_at && shiftWindow?.shift_ended && (
                          <span className="px-3.5 py-2 rounded-xl bg-rose-500/20 border border-rose-300/40 text-rose-100 text-xs font-bold inline-flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5" /> Shift Ended — Absent
                          </span>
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
                              {punching ? "Closing..." : "Check Out Anytime"}
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Important Quick Links */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {[
                    { tab: "attendance", label: "Attendance & Cal", icon: Clock, cls: "text-emerald-700 bg-emerald-50 border-emerald-200" },
                    { tab: "tickets", label: "Raise Ticket", icon: LifeBuoy, cls: "text-indigo-700 bg-indigo-50 border-indigo-200" },
                    { tab: "inbox", label: `Mails & Alerts${unreadBadge ? ` (${unreadBadge})` : ""}`, icon: Bell, cls: "text-amber-700 bg-amber-50 border-amber-200" },
                    { tab: "leaves", label: "Apply Leave", icon: CalendarDays, cls: "text-purple-700 bg-purple-50 border-purple-200" },
                    { tab: "payouts", label: "Payslips", icon: IndianRupee, cls: "text-brand-700 bg-brand-50 border-brand-200" },
                    { tab: "id_card", label: "Virtual ID Card", icon: CreditCard, cls: "text-slate-700 bg-slate-100 border-slate-200" },
                  ].map((ql) => {
                    const QIcon = ql.icon;
                    return (
                      <button
                        key={ql.tab}
                        type="button"
                        onClick={() => navigateToTab(ql.tab)}
                        className={`p-3 rounded-2xl border text-left transition hover:shadow-sm ${ql.cls}`}
                      >
                        <QIcon className="w-4 h-4 mb-1.5" />
                        <div className="text-xs font-extrabold leading-tight">{ql.label}</div>
                      </button>
                    );
                  })}
                </div>

                {/* KPIs */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
                  {[
                    { label: "Full Days (Month)", value: workspace?.stats?.present_days_30d ?? 0, color: "text-emerald-600" },
                    { label: "Half Days", value: workspace?.stats?.half_days_month ?? 0, color: "text-amber-600" },
                    { label: "Approved OT Hours", value: `${workspace?.stats?.overtime_approved_hours ?? 0}h`, color: "text-brand-700" },
                    { label: "Open Tickets", value: workspace?.stats?.open_tickets ?? 0, color: "text-indigo-600" },
                    { label: "Unread Alerts", value: unreadBadge, color: "text-rose-600" },
                  ].map((k) => (
                    <div key={k.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card">
                      <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
                      <div className={`text-2xl font-extrabold mt-1 ${k.color}`}>{k.value}</div>
                    </div>
                  ))}
                </div>

                {/* Reporting & Assigned HR Chain */}
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="font-extrabold text-slate-900">Your Assigned Support &amp; Reporting Chain:</div>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">
                      TL: <strong>{profile?.assigned_tl_name || "Unassigned"}</strong>
                    </span>
                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">
                      Deputy Mgr: <strong>{profile?.assigned_deputy_manager_name || "Unassigned"}</strong>
                    </span>
                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">
                      Manager: <strong>{profile?.manager_name || profile?.reporting_manager || "—"}</strong>
                    </span>
                    <span className="px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 font-bold">
                      Assigned HR: <strong>{profile?.assigned_hr_name || "HR Desk"}</strong>
                    </span>
                  </div>
                </div>

                {/* Recent Tickets & Recent Notifications / Mails */}
                <div className="grid lg:grid-cols-2 gap-5">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                        <LifeBuoy className="w-4 h-4 text-brand-600" /> Recent Tickets
                      </h3>
                      <button
                        type="button"
                        onClick={() => navigateToTab("tickets")}
                        className="text-xs font-bold text-brand-600 hover:underline"
                      >
                        Manage Tickets
                      </button>
                    </div>
                    {(workspace?.tickets || []).slice(0, 4).map((t) => (
                      <div
                        key={t.id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate">
                            <span className="font-mono text-brand-700">{t.ticket_number}</span> • {t.subject}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            With: {t.current_handler_name || t.assigned_hr_name || "HR Desk"}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold uppercase shrink-0">
                          {t.status}
                        </span>
                      </div>
                    ))}
                    {(workspace?.tickets || []).length === 0 && (
                      <p className="text-xs text-slate-400">No tickets submitted yet.</p>
                    )}
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                        <Mail className="w-4 h-4 text-amber-600" /> Notifications &amp; Official Mails
                      </h3>
                      <button
                        type="button"
                        onClick={() => navigateToTab("inbox")}
                        className="text-xs font-bold text-brand-600 hover:underline"
                      >
                        Open Inbox
                      </button>
                    </div>
                    {(workspace?.notifications || []).slice(0, 3).map((n) => (
                      <div
                        key={`n-${n.id}`}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 truncate">{n.title}</span>
                          {!n.is_read && (
                            <span className="px-1.5 py-0.5 rounded bg-brand-600 text-white text-[9px] font-extrabold uppercase">
                              New
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">{n.message}</div>
                      </div>
                    ))}
                    {(workspace?.mails || []).slice(0, 2).map((m) => (
                      <div
                        key={`m-${m.id}`}
                        className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200/70 text-xs"
                      >
                        <div className="font-bold text-emerald-950 truncate">Mail: {m.subject}</div>
                        <div className="text-[11px] text-emerald-800 truncate">{m.body_preview}</div>
                      </div>
                    ))}
                    {(workspace?.notifications || []).length === 0 &&
                      (workspace?.mails || []).length === 0 && (
                        <p className="text-xs text-slate-400">No notifications or emails yet.</p>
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
                        Today&apos;s Shift Check-In &amp; Break Tracker
                      </h2>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        <strong>{shiftWindow?.shift_label || profile?.shift_label || "Regular Shift (9:00 AM – 5:00 PM)"}</strong> • Opens <strong>10m early</strong> •{" "}
                        <strong>&ge;1m late</strong> caps at Half Day (needs HR approval for Full Day) •{" "}
                        <strong>8h+</strong> Full Day • <strong>5h+</strong> Half Day • <strong>&lt;3h</strong> Absent.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {todayAtt?.is_late_checkin && (
                        <span
                          className={`px-3 py-1 rounded-full border font-bold ${
                            todayAtt.late_regularized_by_hr
                              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                              : "bg-amber-50 border-amber-200 text-amber-800"
                          }`}
                        >
                          {todayAtt.late_regularized_by_hr
                            ? "Late Punch Regularized by HR"
                            : "Late Check-In (Half-Day Cap)"}
                        </span>
                      )}
                      {todayAtt?.is_on_break && (
                        <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-bold">
                          Currently On Break ({todayAtt.total_break_minutes || 0}m logged)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        Assigned Work Mode (HR Controlled)
                      </label>
                      <div className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-bold text-slate-800 flex items-center justify-between gap-2">
                        <span>
                          {shiftWindow?.assigned_work_mode_label || profile?.work_mode_label || "On-Site"}
                        </span>
                        <button
                          type="button"
                          onClick={() => navigateToTab("tickets")}
                          className="text-[10px] text-brand-600 hover:underline font-extrabold"
                        >
                          Request WFH
                        </button>
                      </div>
                      {profile?.next_shift && profile?.next_shift_effective_date && (
                        <div className="text-[10px] text-indigo-700 font-semibold mt-1">
                          Scheduled shift: {profile.next_shift} from {profile.next_shift_effective_date}
                        </div>
                      )}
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

                  {isMobileDevice ? (
                    <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-3">
                      <Monitor className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-extrabold text-xs">
                          Desktop / PC Login Required for Check-In &amp; Check-Out
                        </div>
                        <p className="text-[11px] text-rose-700 mt-0.5">
                          Mobile check-in and check-out are disabled by company security policy. Use your office PC or laptop to punch attendance.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      {!todayAtt?.check_in_at && !shiftWindow?.shift_ended && (
                        <button
                          type="button"
                          disabled={punching || shiftWindow?.before_open}
                          onClick={() => handleAttendanceAction("check_in")}
                          className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold disabled:opacity-50"
                        >
                          {shiftWindow?.before_open ? "Check-In Opens 10m Early" : "Check In Now (PC)"}
                        </button>
                      )}
                      {!todayAtt?.check_in_at && shiftWindow?.shift_ended && (
                        <span className="px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold inline-flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4" />
                          Shift window ended — cannot punch in today (marked Absent).
                        </span>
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
                        <span className="px-3.5 py-2 rounded-xl bg-slate-100 border border-slate-200 font-bold text-slate-700 inline-flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-slate-500" />
                          Day Completed: {todayAtt.status_label || todayAtt.status} ({todayAtt.hours_worked} hrs • Break: {todayAtt.total_break_minutes || 0}m) — Cannot re-check-in today
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Monthly Calendar (Left) + Detailed Counts/OT & Correction Request (Right) */}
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
                              {cell.overtime_approved && cell.overtime_approved_hours > 0
                                ? ` +${cell.overtime_approved_hours}OT`
                                : ""}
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

                  {/* Side Summary Breakdown + Employee Attendance Correction Request */}
                  <div className="lg:col-span-5 space-y-4">
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          Month Summary ({monthCal?.month || attMonth})
                        </h3>
                        <span className="text-[11px] font-bold text-slate-500">
                          Total Logged: {monthCal?.summary?.total_hours ?? 0}h
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {[
                          {
                            label: "Full Days",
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
                            label: "Approved OT",
                            val: `${monthCal?.summary?.overtime_approved_hours ?? 0}h`,
                            cls: "bg-brand-50 border-brand-200 text-brand-800",
                          },
                          {
                            label: "Pending OT",
                            val: `${monthCal?.summary?.overtime_candidate_hours ?? 0}h`,
                            cls: "bg-sky-50 border-sky-200 text-sky-800",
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
                          {
                            label: "WFH Days",
                            val: monthCal?.summary?.wfh ?? 0,
                            cls: "bg-teal-50 border-teal-200 text-teal-800",
                          },
                        ].map((b) => (
                          <div key={b.label} className={`rounded-xl border p-2.5 ${b.cls}`}>
                            <div className="text-[10px] font-bold uppercase">{b.label}</div>
                            <div className="text-lg font-extrabold mt-0.5">{b.val}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <form
                      onSubmit={handleSubmitAttReq}
                      className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-card space-y-3"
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
              <WorkLogsPage
                token={token}
                profile={profile}
                onWorkspaceSync={() => loadWorkspace(token)}
              />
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

                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-semibold text-[11px]">
                    HR Governance Rule: Any changes to your phone, addresses, emergency contact, blood group, or official ID photo require verification and approval from your Assigned HR ({profile?.assigned_hr_name || "HR Desk"}).
                  </div>

                  {profileNotice && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                      {profileNotice}
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Work Email (Locked)</label>
                      <input
                        type="text"
                        disabled
                        value={profile?.email || ""}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Alternate Phone</label>
                      <input
                        type="text"
                        value={profileForm.alternate_phone}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, alternate_phone: e.target.value })
                        }
                        placeholder="Alternate contact number"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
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
                      <label className="block font-semibold text-slate-700 mb-1">Permanent Address</label>
                      <textarea
                        rows={2}
                        value={profileForm.permanent_address}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, permanent_address: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-semibold text-slate-700 mb-1">
                        Reason for Update (Sent to HR)
                      </label>
                      <input
                        type="text"
                        value={profileForm.reason}
                        onChange={(e) => setProfileForm({ ...profileForm, reason: e.target.value })}
                        placeholder="e.g. Updated residential address / new official headshot"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold"
                  >
                    {savingProfile ? "Submitting Request..." : "Submit Changes for HR Approval"}
                  </button>
                </form>

                {/* Pending Profile Requests + Qualification & Verified Docs Panel */}
                <div className="lg:col-span-5 space-y-5 text-xs">
                  {(workspace?.pending_profile_requests || []).length > 0 && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3">
                      <div className="font-extrabold text-sm text-slate-900">
                        Profile &amp; Photo Change Requests
                      </div>
                      <div className="space-y-2.5">
                        {workspace.pending_profile_requests.map((pr) => (
                          <div
                            key={pr.id}
                            className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-slate-800">
                                {pr.reason || "Profile / Photo Change"}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                  pr.status === "approved"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : pr.status === "rejected"
                                    ? "bg-rose-50 text-rose-700"
                                    : "bg-amber-50 text-amber-800"
                                }`}
                              >
                                {pr.status}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Fields:{" "}
                              {Object.keys(pr.requested_data || {})
                                .map((k) => k.replace(/_/g, " "))
                                .join(", ") || "Photo Update"}
                              {pr.requested_avatar_url ? " + Photo" : ""}
                            </div>
                            {pr.review_note && (
                              <div className="text-[11px] text-indigo-700 font-semibold">
                                HR Note: {pr.review_note}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-card space-y-4">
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
              </div>
            )}

            {resolvedTab === "tickets" && (
              <TicketsPage
                token={token}
                profile={profile}
                onTicketUpdated={() => loadWorkspace(token)}
              />
            )}

            {resolvedTab === "inbox" && (
              <InboxPage
                token={token}
                notifications={workspace?.notifications || []}
                mails={workspace?.mails || []}
                unreadCount={unreadBadge}
                onNotificationsChange={() => loadWorkspace(token)}
              />
            )}

            {resolvedTab === "manager_team" && (
              <ManagerPanelPage
                token={token}
                onOpenWorkHub={() => navigateToTab("work_logs")}
              />
            )}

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
