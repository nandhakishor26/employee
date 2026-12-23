import React, { useEffect, useState } from "react";
import {
  ArrowRightLeft,
  CalendarPlus,
  Check,
  Copy,
  Edit3,
  IndianRupee,
  LifeBuoy,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  Send,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import {
  decideTicket,
  executivePromoteStaff,
  hrApproveOvertime,
  hrCreateStaff,
  hrDecideAttendanceRequest,
  hrDecideLeave,
  hrDecideProfileRequest,
  hrDispatchOnboarding,
  hrFetchAttendance,
  hrFetchAttendanceRequests,
  hrFetchHolidays,
  hrFetchLeaves,
  hrFetchPayouts,
  hrFetchProfileRequests,
  hrFetchStaffData,
  hrFetchTickets,
  hrMarkAttendance,
  hrPreviewPayout,
  hrReleasePayout,
  hrResendOnboarding,
  hrResetEmployeeMfa,
  hrSaveHoliday,
  hrSendLeaveToManager,
  hrUpdateStaff,
  replyTicket,
  transferTicket,
} from "../services/api";

const EXECUTIVE_POSITIONS = new Set(["ceo", "founder", "cfo", "coo", "cto", "director", "admin"]);
const HR_POSITIONS = new Set(["hr_executive", "hr_manager", "hr_supervisor"]);

const POSITIONS = [
  { value: "fresher", label: "Fresher" },
  { value: "junior", label: "Junior Associate" },
  { value: "employee", label: "Employee / Associate" },
  { value: "sr_employee", label: "Senior Employee" },
  { value: "mentor", label: "Mentor" },
  { value: "tl", label: "Team Leader (TL)" },
  { value: "project_lead", label: "Project Lead" },
  { value: "deputy_manager", label: "Deputy Manager" },
  { value: "manager", label: "Manager" },
  { value: "department_head", label: "Department Head" },
  { value: "hr_executive", label: "HR Executive (Assigned Staff HR)" },
  { value: "hr_manager", label: "HR Manager (HR Team Lead)" },
  { value: "hr_supervisor", label: "HR Supervisor (Head HR)" },
  { value: "cfo", label: "Chief Financial Officer (CFO)" },
  { value: "coo", label: "Chief Operating Officer (COO)" },
  { value: "cto", label: "Chief Technology Officer (CTO)" },
  { value: "ceo", label: "Chief Executive Officer (CEO)" },
  { value: "founder", label: "Founder / Co-Founder" },
  { value: "director", label: "Managing Director" },
  { value: "admin", label: "Super Admin" },
];

export default function HRPanelPage({ token, currentProfile, activeSection = "onboarding" }) {
  const [staff, setStaff] = useState([]);
  const [managers, setManagers] = useState([]);
  const [reportingOptions, setReportingOptions] = useState({
    tls: [],
    deputy_managers: [],
    managers: [],
    hods: [],
    hrs: [],
  });
  const [leaves, setLeaves] = useState([]);
  const [records, setRecords] = useState([]);
  const [attRequests, setAttRequests] = useState([]);
  const [profileRequests, setProfileRequests] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [ticketReply, setTicketReply] = useState("");
  const [transferModal, setTransferModal] = useState(null);
  const [transferTargetRole, setTransferTargetRole] = useState("tl");
  const [transferHandlerId, setTransferHandlerId] = useState("");
  const [transferNote, setTransferNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [searchQ, setSearchQ] = useState("");
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));

  const [staffForm, setStaffForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    role: "employee",
    position: "employee",
    department: "Engineering",
    designation: "Frontend Developer",
    employment_type: "full_time",
    date_of_joining: new Date().toISOString().slice(0, 10),
    shift: "regular",
    work_mode: "onsite",
    monthly_salary: "30000",
    assigned_tl_id: "",
    assigned_deputy_manager_id: "",
    manager_id: "",
    assigned_hod_id: "",
    assigned_hr_id: "",
    pf_applicable: false,
    pf_number: "",
    esic_applicable: false,
    esic_number: "",
    uan_number: "",
    pan_masked: "",
  });
  const [savingStaff, setSavingStaff] = useState(false);
  const [staffError, setStaffError] = useState("");
  const [createdBanner, setCreatedBanner] = useState(null);
  const [copiedPw, setCopiedPw] = useState(false);

  // HR Mark/Edit Attendance State
  const [markModal, setMarkModal] = useState(false);
  const [markForm, setMarkForm] = useState({
    employee_id: "",
    date: new Date().toISOString().slice(0, 10),
    status: "present",
    hours_worked: "8.00",
    note: "Verified by HR",
  });

  // Holiday Form
  const [holForm, setHolForm] = useState({ date: "", name: "" });

  // Leave Send-To-Manager Modal
  const [routeLeaveModal, setRouteLeaveModal] = useState(null);
  const [routeManagerId, setRouteManagerId] = useState("");

  // Executive Promotion / Rank Change Modal
  const [promoModalEmp, setPromoModalEmp] = useState(null);
  const [promoForm, setPromoForm] = useState({
    position: "employee",
    department: "",
    designation: "",
    monthly_salary: "",
    manager_id: "",
  });
  const [savingPromo, setSavingPromo] = useState(false);

  // HR Shift, Work Mode & Reporting Chain Control Modal
  const [shiftModalEmp, setShiftModalEmp] = useState(null);
  const [shiftModalForm, setShiftModalForm] = useState({
    work_mode: "onsite",
    shift: "regular",
    next_shift: "",
    next_shift_effective_date: "",
    assigned_tl_id: "",
    assigned_deputy_manager_id: "",
    manager_id: "",
    assigned_hod_id: "",
    assigned_hr_id: "",
  });
  const [savingShiftModal, setSavingShiftModal] = useState(false);

  // Payout Release Modal (1st-of-month schedule, auto-attendance + PF/ESIC preview + UTR)
  const [payoutModal, setPayoutModal] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [payoutForm, setPayoutForm] = useState({
    employee_id: "",
    month: new Date().toISOString().slice(0, 7),
    release_date: "",
    working_days: "30",
    present_days: "26.00",
    half_days: "0",
    absent_days: "0",
    paid_leave_days: "0",
    week_off_days: "4",
    basic_pay: "15000",
    hra: "7500",
    conveyance_allowance: "3000",
    medical_allowance: "1500",
    allowances: "3000",
    bonus: "0",
    pf_employee: "0",
    pf_employer: "0",
    esic_employee: "0",
    esic_employer: "0",
    professional_tax: "200",
    tds_deduction: "0",
    deductions: "0",
    payment_reference: "",
    remarks: "Monthly Salary Credit (1st Disbursement)",
  });
  const [releasingPayout, setReleasingPayout] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [staffRes, l, a, ar, h, p, tcks, pr] = await Promise.all([
        hrFetchStaffData(token, searchQ),
        hrFetchLeaves(token),
        hrFetchAttendance(token, attDate),
        hrFetchAttendanceRequests(token),
        hrFetchHolidays(token),
        hrFetchPayouts(token),
        hrFetchTickets(token).catch(() => []),
        hrFetchProfileRequests(token).catch(() => []),
      ]);
      setStaff(staffRes.staff);
      setManagers(staffRes.managers);
      setReportingOptions(
        staffRes.reporting_options || {
          tls: [],
          deputy_managers: [],
          managers: staffRes.managers || [],
          hods: [],
          hrs: [],
        }
      );
      setLeaves(l);
      setRecords(a);
      setAttRequests(ar);
      setProfileRequests(pr);
      setHolidays(h);
      setPayouts(p);
      setTickets(tcks);
      if (tcks.length > 0 && !selectedTicket) setSelectedTicket(tcks[0]);
    } catch (err) {
      alert(err.message || "Failed to load HR data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token, attDate]);

  const loadPayoutPreview = async (empId, monthStr) => {
    if (!empId || !monthStr) return;
    setLoadingPreview(true);
    try {
      const prev = await hrPreviewPayout(token, empId, monthStr);
      setPayoutForm((f) => ({
        ...f,
        employee_id: String(empId),
        month: monthStr,
        release_date: prev.release_date || "",
        working_days: String(prev.working_days ?? 30),
        present_days: String(prev.present_days ?? "0"),
        half_days: String(prev.half_days ?? 0),
        absent_days: String(prev.absent_days ?? 0),
        paid_leave_days: String(prev.paid_leave_days ?? 0),
        week_off_days: String(prev.week_off_days ?? 0),
        basic_pay: String(prev.basic_pay ?? "0"),
        hra: String(prev.hra ?? "0"),
        conveyance_allowance: String(prev.conveyance_allowance ?? "0"),
        medical_allowance: String(prev.medical_allowance ?? "0"),
        allowances: String(prev.allowances ?? "0"),
        bonus: String(prev.bonus ?? "0"),
        pf_employee: String(prev.pf_employee ?? "0"),
        pf_employer: String(prev.pf_employer ?? "0"),
        esic_employee: String(prev.esic_employee ?? "0"),
        esic_employer: String(prev.esic_employer ?? "0"),
        professional_tax: String(prev.professional_tax ?? "0"),
        tds_deduction: String(prev.tds_deduction ?? "0"),
        deductions: String(prev.deductions ?? "0"),
        remarks: `Monthly Salary (${monthStr}) • Releases ${prev.release_date || "1st"}`,
      }));
    } catch {
      // ignore
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleOnboardStaff = async (e) => {
    e.preventDefault();
    setStaffError("");
    if (staffForm.phone.replace(/\D/g, "").length < 10) {
      setStaffError("Please enter a valid 10-digit mobile phone number.");
      return;
    }
    setSavingStaff(true);
    try {
      const res = await hrCreateStaff(token, staffForm);
      const emp = res.employee || res;
      setStaff((prev) => [emp, ...prev]);
      setCreatedBanner({
        employeeCode: emp.employee_code,
        fullName: emp.full_name,
        email: emp.email,
        tempPassword: res.temp_password,
        emailStatus: res.onboarding_email_status || "sent",
        emailError: res.onboarding_email_error || "",
      });
      setCopiedPw(false);
      setStaffForm({
        full_name: "",
        email: "",
        phone: "",
        role: currentProfile?.is_superuser && activeSection === "admin_accounts" ? "hr" : "employee",
        position: "employee",
        department: "Engineering",
        designation: "Frontend Developer",
        employment_type: "full_time",
        date_of_joining: new Date().toISOString().slice(0, 10),
        shift: "day",
        work_mode: "onsite",
        monthly_salary: "30000",
        assigned_tl_id: "",
        assigned_deputy_manager_id: "",
        manager_id: "",
        assigned_hod_id: "",
        assigned_hr_id: "",
        pf_applicable: false,
        pf_number: "",
        esic_applicable: false,
        esic_number: "",
        uan_number: "",
        pan_masked: "",
      });
    } catch (err) {
      setStaffError(err.message || "Could not onboard employee.");
    } finally {
      setSavingStaff(false);
    }
  };

  const handleResendEmail = async (emp) => {
    if (!confirm(`Generate a new temporary password and send onboarding/SES verification mail to ${emp.email}?`)) return;
    try {
      const res = await hrResendOnboarding(token, emp.id);
      if (res.employee) {
        setStaff((prev) => prev.map((m) => (m.id === res.employee.id ? res.employee : m)));
      }
      setCreatedBanner({
        employeeCode: emp.employee_code,
        fullName: emp.full_name,
        email: emp.email,
        tempPassword: res.temp_password,
        emailStatus: res.onboarding_email_status,
        emailError: res.onboarding_email_error || "",
      });
    } catch (err) {
      alert(err.message || "Could not resend onboarding credentials.");
    }
  };

  const handleDispatchVerifiedEmail = async (emp) => {
    try {
      const res = await hrDispatchOnboarding(token, emp.id);
      if (res.employee) {
        setStaff((prev) => prev.map((m) => (m.id === res.employee.id ? res.employee : m)));
      }
      alert(
        res.onboarding_email_status === "sent"
          ? `AWS SES verified! Onboarding mail with credentials has now been sent to ${emp.email}.`
          : res.onboarding_email_error ||
              "Recipient has not clicked the AWS SES verification email link yet."
      );
    } catch (err) {
      alert(err.message);
    }
  };

  const handleToggleActive = async (emp) => {
    try {
      const updated = await hrUpdateStaff(token, emp.id, { is_active: !emp.is_active });
      setStaff((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
    } catch (err) {
      alert(err.message);
    }
  };

  const openPromoModal = (emp) => {
    setPromoModalEmp(emp);
    setPromoForm({
      position: emp.position || "employee",
      department: emp.department || "",
      designation: emp.designation || "",
      monthly_salary: String(emp.monthly_salary || "0"),
      manager_id: emp.manager ? String(emp.manager) : "",
    });
  };

  const handleSavePromotion = async (e) => {
    e.preventDefault();
    if (!promoModalEmp) return;
    setSavingPromo(true);
    try {
      const res = await executivePromoteStaff(token, promoModalEmp.id, promoForm);
      if (res.employee) {
        setStaff((prev) => prev.map((m) => (m.id === res.employee.id ? res.employee : m)));
      }
      setPromoModalEmp(null);
      if (res.detail) alert(res.detail);
    } catch (err) {
      alert(err.message || "Could not update rank.");
    } finally {
      setSavingPromo(false);
    }
  };

  const openShiftWorkModeModal = (emp) => {
    setShiftModalEmp(emp);
    setShiftModalForm({
      work_mode: emp.work_mode === "remote" ? "wfh" : emp.work_mode || "onsite",
      shift: emp.shift === "day" || !emp.shift ? "regular" : emp.shift,
      next_shift: emp.next_shift || "",
      next_shift_effective_date: emp.next_shift_effective_date || "",
      assigned_tl_id: emp.assigned_tl ? String(emp.assigned_tl) : "",
      assigned_deputy_manager_id: emp.assigned_deputy_manager ? String(emp.assigned_deputy_manager) : "",
      manager_id: emp.manager ? String(emp.manager) : "",
      assigned_hod_id: emp.assigned_hod ? String(emp.assigned_hod) : "",
      assigned_hr_id: emp.assigned_hr ? String(emp.assigned_hr) : "",
    });
  };

  const handleSaveShiftWorkMode = async (e) => {
    e.preventDefault();
    if (!shiftModalEmp) return;
    setSavingShiftModal(true);
    try {
      const payload = {
        work_mode: shiftModalForm.work_mode,
        shift: shiftModalForm.shift,
        next_shift: shiftModalForm.next_shift,
        next_shift_effective_date: shiftModalForm.next_shift
          ? shiftModalForm.next_shift_effective_date || null
          : null,
        assigned_tl_id: shiftModalForm.assigned_tl_id || null,
        assigned_deputy_manager_id: shiftModalForm.assigned_deputy_manager_id || null,
        manager_id: shiftModalForm.manager_id || null,
        assigned_hod_id: shiftModalForm.assigned_hod_id || null,
        assigned_hr_id: shiftModalForm.assigned_hr_id || null,
      };
      const updated = await hrUpdateStaff(token, shiftModalEmp.id, payload);
      setStaff((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      setShiftModalEmp(null);
      alert("Shift, Work Mode & Reporting Chain updated.");
    } catch (err) {
      alert(err.message || "Could not update Shift / Reporting Chain.");
    } finally {
      setSavingShiftModal(false);
    }
  };

  const handleDecideProfileRequest = async (reqObj, decision) => {
    const note = prompt(
      `HR Note for ${decision.toUpperCase()} (${reqObj.employee_name}'s Profile Change):`,
      decision === "approved" ? "Verified & applied by HR" : "Rejected by HR"
    );
    if (note === null) return;
    try {
      const updated = await hrDecideProfileRequest(token, reqObj.id, decision, note);
      setProfileRequests((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      if (decision === "approved") loadData();
    } catch (err) {
      alert(err.message || "Could not update profile request.");
    }
  };

  const handleResetMfa = async (emp) => {
    if (!confirm(`Reset Google Authenticator MFA for ${emp.full_name} (${emp.employee_code})?`)) return;
    try {
      const res = await hrResetEmployeeMfa(token, emp.id);
      if (res.employee) {
        setStaff((prev) => prev.map((m) => (m.id === res.employee.id ? res.employee : m)));
      }
      alert(res.detail || "MFA reset.");
    } catch (err) {
      alert(err.message);
    }
  };

  const handleLeaveDecision = async (leave, decision) => {
    const note = prompt(
      `HR Final ${decision.toUpperCase()} Note (${leave.employee_name}):`,
      decision === "approved" ? "Final approval granted by HR" : "Rejected by HR"
    );
    if (note === null) return;
    try {
      const updated = await hrDecideLeave(token, leave.id, decision, note);
      setLeaves((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
    } catch (err) {
      alert(err.message);
    }
  };

  const handleConfirmRouteToManager = async (e) => {
    e.preventDefault();
    if (!routeLeaveModal || !routeManagerId) return;
    try {
      const updated = await hrSendLeaveToManager(token, routeLeaveModal.id, routeManagerId);
      setLeaves((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
      setRouteLeaveModal(null);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleOtDecision = async (rec, approved) => {
    const otInput = approved
      ? prompt(
          `Approve OT hours for ${rec.employee_name} on ${rec.date} (Candidate: ${rec.overtime_candidate_hours}h):`,
          String(rec.overtime_candidate_hours || "1.00")
        )
      : "0";
    if (otInput === null) return;
    try {
      const updated = await hrApproveOvertime(token, rec.id, {
        approved,
        overtime_hours: otInput,
        note: approved ? "OT approved by HR" : "OT rejected by HR — counted as standard day",
      });
      setRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } catch (err) {
      alert(err.message || "Could not update OT.");
    }
  };

  const handleHrTicketReply = async (e) => {
    e.preventDefault();
    if (!selectedTicket || !ticketReply.trim()) return;
    try {
      const updated = await replyTicket(token, selectedTicket.id, ticketReply.trim());
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setSelectedTicket(updated);
      setTicketReply("");
    } catch (err) {
      alert(err.message);
    }
  };

  const handleConfirmTransfer = async (e) => {
    e.preventDefault();
    if (!transferModal) return;
    try {
      const updated = await transferTicket(token, transferModal.id, {
        target_role: transferTargetRole,
        ...(transferHandlerId ? { target_handler_id: transferHandlerId } : {}),
        note: transferNote,
      });
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setSelectedTicket(updated);
      setTransferModal(null);
      setTransferNote("");
    } catch (err) {
      alert(err.message || "Transfer failed.");
    }
  };

  const handleHrTicketDecision = async (ticket, decision) => {
    const note = prompt(
      `Confirm ${decision.toUpperCase()} for ${ticket.ticket_number} (${ticket.employee_name}):`,
      decision === "approved" || decision === "resolved" ? "Approved & resolved by HR" : "Rejected by HR"
    );
    if (note === null) return;
    try {
      const updated = await decideTicket(token, ticket.id, { status: decision, note });
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setSelectedTicket(updated);
      loadData();
    } catch (err) {
      alert(err.message || "Could not finalize ticket.");
    }
  };

  const handleMarkAttendance = async (e) => {
    e.preventDefault();
    try {
      const rec = await hrMarkAttendance(token, markForm);
      setRecords((prev) => [rec, ...prev.filter((r) => r.id !== rec.id)]);
      setMarkModal(false);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleAttRequestDecision = async (reqItem, decision) => {
    const note = prompt(
      `Note for ${decision.toUpperCase()} (${reqItem.employee_name} on ${reqItem.date}):`,
      decision === "approved" ? "Approved by HR" : "Rejected"
    );
    if (note === null) return;
    try {
      const updated = await hrDecideAttendanceRequest(token, reqItem.id, decision, note);
      setAttRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      if (decision === "approved") loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleAddHoliday = async (e) => {
    e.preventDefault();
    try {
      const created = await hrSaveHoliday(token, holForm);
      setHolidays((prev) => [...prev.filter((h) => h.id !== created.id), created]);
      setHolForm({ date: "", name: "" });
    } catch (err) {
      alert(err.message);
    }
  };

  const handleReleasePayout = async (e) => {
    e.preventDefault();
    setReleasingPayout(true);
    try {
      const created = await hrReleasePayout(token, payoutForm);
      setPayouts((prev) => [created, ...prev.filter((p) => p.id !== created.id)]);
      setPayoutModal(false);
    } catch (err) {
      alert(err.message || "Could not release payout.");
    } finally {
      setReleasingPayout(false);
    }
  };

  const codePreview =
    staffForm.employment_type === "intern"
      ? "GBT1xxx (Intern)"
      : staffForm.employment_type === "contract"
      ? "GBT3xxx (Contract)"
      : "GBT2xxx (Regular Full-Time)";

  const filteredStaff =
    activeSection === "admin_accounts"
      ? staff.filter(
          (s) =>
            s.role === "executive" ||
            s.role === "hr" ||
            s.role === "admin" ||
            s.role === "manager" ||
            EXECUTIVE_POSITIONS.has(s.position)
        )
      : staff;

  const isSuperuserCaller = Boolean(currentProfile?.is_superuser);
  const isHrSupervisorOrExec = Boolean(
    isSuperuserCaller ||
      currentProfile?.is_high_level ||
      currentProfile?.hr_tier === "hr_supervisor"
  );
  const canEditTarget = (emp) => {
    const protectedTarget =
      emp.is_superuser ||
      emp.role === "executive" ||
      emp.role === "admin" ||
      EXECUTIVE_POSITIONS.has(emp.position) ||
      emp.position === "hr_supervisor";
    if (protectedTarget) return isSuperuserCaller;
    if (emp.role === "hr" || HR_POSITIONS.has(emp.position)) {
      return isSuperuserCaller || currentProfile?.hr_tier === "hr_supervisor";
    }
    return true;
  };

  const grossEst =
    Number(payoutForm.basic_pay || 0) +
    Number(payoutForm.hra || 0) +
    Number(payoutForm.conveyance_allowance || 0) +
    Number(payoutForm.medical_allowance || 0) +
    Number(payoutForm.allowances || 0) +
    Number(payoutForm.bonus || 0);
  const dedEst =
    Number(payoutForm.pf_employee || 0) +
    Number(payoutForm.esic_employee || 0) +
    Number(payoutForm.professional_tax || 0) +
    Number(payoutForm.tds_deduction || 0) +
    Number(payoutForm.deductions || 0);
  const netEst = Math.max(0, grossEst - dedEst);

  return (
    <div className="space-y-5">
      {createdBanner && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs space-y-1.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="font-extrabold text-emerald-900 flex items-center gap-2">
              <Mail className="w-4 h-4 text-emerald-600" />
              Onboarded {createdBanner.fullName} — Employee ID: {createdBanner.employeeCode}
            </div>
            <button
              type="button"
              onClick={() => setCreatedBanner(null)}
              className="text-emerald-700 font-bold hover:underline self-start sm:self-auto"
            >
              Dismiss
            </button>
          </div>
          <div className="text-emerald-800 flex flex-wrap items-center gap-3">
            <span>
              Login: <strong>{createdBanner.email}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-emerald-300 font-mono font-bold text-slate-900">
              Temp Password: {createdBanner.tempPassword}
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(createdBanner.tempPassword);
                  setCopiedPw(true);
                }}
                className="text-brand-600 hover:text-brand-800"
                title="Copy Temporary Password"
              >
                {copiedPw ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </span>
            <span>
              Email Status:{" "}
              <strong className="uppercase">{createdBanner.emailStatus}</strong>
            </span>
          </div>
          {createdBanner.emailError && (
            <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
              {createdBanner.emailError}
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-brand-600" />
        </div>
      ) : activeSection === "onboarding" || activeSection === "admin_accounts" ? (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleOnboardStaff}
            className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-card space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-brand-600" />
                  {activeSection === "admin_accounts"
                    ? "Super Admin: C-Suite / Leadership / HR Access"
                    : "Employee & Leadership Onboarding"}
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Auto-generates Employee ID (<strong>{codePreview}</strong>). In AWS SES Sandbox, sends SES verification email first and dispatches onboarding credentials automatically once clicked.
                </p>
              </div>
            </div>

            {staffError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                {staffError}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={staffForm.full_name}
                  onChange={(e) => setStaffForm({ ...staffForm, full_name: e.target.value })}
                  placeholder="Ravi Teja"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Official Email *</label>
                <input
                  type="email"
                  required
                  value={staffForm.email}
                  onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                  placeholder="ravi@grambasket.in"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={staffForm.phone}
                  onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                  placeholder="9848012345"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Position Level *</label>
                <select
                  value={staffForm.position}
                  onChange={(e) => setStaffForm({ ...staffForm, position: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  {POSITIONS.filter((p) => {
                    if (isSuperuserCaller) return true;
                    if (EXECUTIVE_POSITIONS.has(p.value) || p.value === "hr_supervisor") return false;
                    if (HR_POSITIONS.has(p.value)) return isHrSupervisorOrExec;
                    return true;
                  }).map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Employment Type *</label>
                <select
                  value={staffForm.employment_type}
                  onChange={(e) => setStaffForm({ ...staffForm, employment_type: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value="full_time">Full-Time Regular (GBT2xxx)</option>
                  <option value="intern">Internship (GBT1xxx)</option>
                  <option value="contract">Contract (GBT3xxx)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Employee Designation *</label>
                <input
                  type="text"
                  list="gbt-designations"
                  required
                  value={staffForm.designation}
                  onChange={(e) => setStaffForm({ ...staffForm, designation: e.target.value })}
                  placeholder="Frontend Developer"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
                <datalist id="gbt-designations">
                  <option value="Frontend Developer" />
                  <option value="Full Stack Developer" />
                  <option value="Backend Developer" />
                  <option value="Team Lead" />
                  <option value="Project Lead" />
                  <option value="Engineering Manager" />
                  <option value="Mentor" />
                  <option value="HR Manager" />
                </datalist>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Department *</label>
                <input
                  type="text"
                  required
                  value={staffForm.department}
                  onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Assign Team Leader (TL)</label>
                <select
                  value={staffForm.assigned_tl_id}
                  onChange={(e) => setStaffForm({ ...staffForm, assigned_tl_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="">Select Team Leader (Optional)</option>
                  {(reportingOptions.tls || []).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name} ({m.position_label})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Assign Deputy Manager</label>
                <select
                  value={staffForm.assigned_deputy_manager_id}
                  onChange={(e) =>
                    setStaffForm({ ...staffForm, assigned_deputy_manager_id: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="">Select Deputy Manager (Optional)</option>
                  {(reportingOptions.deputy_managers || []).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name} ({m.position_label})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Assign Manager</label>
                <select
                  value={staffForm.manager_id}
                  onChange={(e) => setStaffForm({ ...staffForm, manager_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="">None / Operations Head</option>
                  {managers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name} ({m.position_label})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Assign Dedicated HR *</label>
                <select
                  value={staffForm.assigned_hr_id}
                  onChange={(e) => setStaffForm({ ...staffForm, assigned_hr_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value="">Auto / Self HR Desk</option>
                  {(reportingOptions.hrs || []).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.full_name} ({m.position_label})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Monthly Salary / Stipend (₹) *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={staffForm.monthly_salary}
                  onChange={(e) => setStaffForm({ ...staffForm, monthly_salary: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Joining Date *</label>
                <input
                  type="date"
                  required
                  value={staffForm.date_of_joining}
                  onChange={(e) => setStaffForm({ ...staffForm, date_of_joining: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Employee Shift *</label>
                <select
                  value={staffForm.shift}
                  onChange={(e) => setStaffForm({ ...staffForm, shift: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value="regular">Regular Shift (9:00 AM – 5:00 PM)</option>
                  <option value="evening">Evening Shift (5:00 PM – 1:00 AM)</option>
                  <option value="night">Night Shift (1:00 AM – 9:00 AM)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Work Mode (HR Controlled) *</label>
                <select
                  value={staffForm.work_mode}
                  onChange={(e) => setStaffForm({ ...staffForm, work_mode: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value="onsite">On-Site (Strict Office)</option>
                  <option value="hybrid">Hybrid Mode</option>
                  <option value="wfh">Work From Home (WFH)</option>
                </select>
              </div>

              {isSuperuserCaller && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Portal Access Tier (Super Admin)</label>
                  <select
                    value={staffForm.role}
                    onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                  >
                    <option value="employee">Employee</option>
                    <option value="manager">Manager / TL / Dept Head</option>
                    <option value="hr">HR Manager</option>
                    <option value="executive">Executive Leadership (CEO/CFO/COO/Founder)</option>
                    <option value="admin">Super Admin (Full Control)</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Employee ID Preview</label>
                <div className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-mono font-bold text-brand-700">
                  {codePreview}
                </div>
              </div>
            </div>

            {/* PF & ESIC Applicability */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="font-bold text-slate-800">Statutory Compliance (PF &amp; ESIC)</div>
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={staffForm.pf_applicable}
                    onChange={(e) => setStaffForm({ ...staffForm, pf_applicable: e.target.checked })}
                    className="rounded border-slate-300 text-brand-600"
                  />
                  PF Applicable (12% Basic)
                </label>
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={staffForm.esic_applicable}
                    onChange={(e) => setStaffForm({ ...staffForm, esic_applicable: e.target.checked })}
                    className="rounded border-slate-300 text-brand-600"
                  />
                  ESIC Applicable (0.75% Emp / 3.25% Er)
                </label>
                {staffForm.pf_applicable && (
                  <input
                    type="text"
                    placeholder="PF Account / UAN Number"
                    value={staffForm.pf_number}
                    onChange={(e) => setStaffForm({ ...staffForm, pf_number: e.target.value })}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white"
                  />
                )}
                {staffForm.esic_applicable && (
                  <input
                    type="text"
                    placeholder="ESIC IP Number"
                    value={staffForm.esic_number}
                    onChange={(e) => setStaffForm({ ...staffForm, esic_number: e.target.value })}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white"
                  />
                )}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={savingStaff}
                className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold inline-flex items-center gap-2 shadow-sm disabled:opacity-60"
              >
                {savingStaff ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Generate Credentials &amp; Onboard
              </button>
            </div>
          </form>

          {/* Recently Provisioned List with SES Status */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                {activeSection === "admin_accounts" ? "Manager / HR / Admin Logins" : "Latest Onboarded Staff"}
              </h3>
              <button
                type="button"
                onClick={loadData}
                className="text-[11px] font-bold text-brand-600 hover:underline inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" /> Check SES &amp; Refresh
              </button>
            </div>
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
              {filteredStaff.slice(0, 15).map((emp) => (
                <div
                  key={emp.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-extrabold text-brand-700">
                          {emp.employee_code}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-white border border-slate-200 text-slate-600">
                          {emp.position_label || emp.role}
                        </span>
                      </div>
                      <div className="font-bold text-slate-900 mt-0.5">{emp.full_name}</div>
                      <div className="text-[11px] text-slate-500">
                        {emp.email} • {emp.designation}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleResendEmail(emp)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-brand-50 text-[11px] font-bold text-brand-700 shrink-0"
                    >
                      Resend Mail
                    </button>
                  </div>

                  {emp.onboarding_email_status === "awaiting_ses_verification" && (
                    <div className="flex items-center justify-between gap-2 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg text-[10px]">
                      <span className="text-amber-800 font-semibold">
                        AWS Verify Mail Sent — Auto-sends after click
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDispatchVerifiedEmail(emp)}
                        className="px-2 py-0.5 rounded bg-amber-600 text-white font-bold shrink-0"
                      >
                        Verify &amp; Send Now
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : activeSection === "staff" ? (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadData();
            }}
            className="flex gap-2 max-w-md"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search employee code, name, position or department..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">
              Filter
            </button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Name &amp; Contact</th>
                  <th className="py-3 px-4">Position / Track</th>
                  <th className="py-3 px-4">Manager &amp; PF/ESIC</th>
                  <th className="py-3 px-4">Salary</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staff.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-extrabold text-brand-700">
                      {emp.employee_code}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{emp.full_name}</div>
                      <div className="text-[11px] text-slate-500">
                        {emp.email} {emp.phone ? `• ${emp.phone}` : ""}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold flex flex-wrap items-center gap-1.5">
                        <span>{emp.position_label} ({emp.designation})</span>
                        {emp.attendance_exempt && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-extrabold uppercase">
                            No Att
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {emp.department} • {emp.employment_type_label || emp.role}
                      </div>
                      <div className="text-[10px] text-indigo-700 font-semibold mt-0.5">
                        {emp.shift_label || emp.shift} • Mode: {emp.work_mode_label || emp.work_mode}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-[11px] text-slate-700">
                        TL: <strong>{emp.assigned_tl_name || "—"}</strong> • Mgr:{" "}
                        <strong>{emp.manager_name || emp.reporting_manager || "—"}</strong>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        DepMgr: {emp.assigned_deputy_manager_name || "—"} • HR:{" "}
                        <strong className="text-brand-700">{emp.assigned_hr_name || "—"}</strong>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {emp.pf_applicable ? "PF ✓" : "PF —"} • {emp.esic_applicable ? "ESIC ✓" : "ESIC —"}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-semibold">₹{emp.monthly_salary}</td>
                    <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                      {emp.onboarding_email_status === "awaiting_ses_verification" && (
                        <button
                          type="button"
                          onClick={() => handleDispatchVerifiedEmail(emp)}
                          className="px-2 py-1 rounded-lg bg-amber-600 text-white font-bold text-[11px]"
                        >
                          Dispatch Mail
                        </button>
                      )}
                      {(currentProfile?.is_high_level || isSuperuserCaller) && canEditTarget(emp) && (
                        <button
                          type="button"
                          onClick={() => openPromoModal(emp)}
                          className="px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px]"
                        >
                          Promote / Rank
                        </button>
                      )}
                      {canEditTarget(emp) ? (
                        <>
                          <button
                            type="button"
                            onClick={() => openShiftWorkModeModal(emp)}
                            className="px-2 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 font-bold text-[11px]"
                          >
                            Shift / Chain
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResendEmail(emp)}
                            className="px-2 py-1 rounded-lg bg-brand-50 text-brand-700 font-bold text-[11px]"
                          >
                            Reset/Mail
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResetMfa(emp)}
                            className="px-2 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[11px]"
                          >
                            {emp.mfa_enabled ? "Reset MFA" : emp.mfa_exempt ? "No MFA" : "MFA Pending"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(emp)}
                            className={`px-2 py-1 rounded-lg font-bold text-[11px] ${
                              emp.is_active
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-rose-50 text-rose-700 border border-rose-200"
                            }`}
                          >
                            {emp.is_active ? "Active" : "Suspended"}
                          </button>
                        </>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-500 font-bold text-[10px] uppercase">
                          Super Admin Only
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeSection === "leaves" ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                <th className="py-3 px-4">Employee &amp; Balances</th>
                <th className="py-3 px-4">Leave Type &amp; Dates</th>
                <th className="py-3 px-4">Workflow &amp; Manager Comment</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">HR Final Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leaves.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    No leave requests recorded.
                  </td>
                </tr>
              ) : (
                leaves.map((l) => (
                  <tr key={l.id}>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{l.employee_name}</div>
                      <div className="text-[11px] text-slate-400">
                        {l.employee_code} • {l.employee_position}
                      </div>
                      {l.employee_balances && (
                        <div className="text-[10px] text-slate-500 mt-1">
                          Bal: CL {l.employee_balances.casual?.remaining}/12 • SL{" "}
                          {l.employee_balances.sick?.remaining}/12 • EL{" "}
                          {l.employee_balances.emergency?.remaining}/10
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold capitalize">
                        {l.leave_type} Leave ({l.days_count}d)
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {l.start_date} → {l.end_date}
                      </div>
                      {l.needs_special_hr_approval && (
                        <span className="inline-block mt-1 px-2 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] font-bold">
                          &gt;3 Days Casual (Special HR)
                        </span>
                      )}
                      <div className="text-[11px] text-slate-600 mt-1 max-w-xs">{l.reason}</div>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-bold text-indigo-700">{l.workflow_stage_label}</div>
                      {l.assigned_manager_name && (
                        <div className="text-[11px] text-slate-500">
                          Mgr: {l.assigned_manager_name}
                        </div>
                      )}
                      {l.manager_comment && (
                        <div className="text-[11px] bg-slate-50 border border-slate-200 px-2 py-1 rounded mt-1">
                          <strong>{l.manager_decision?.toUpperCase()}:</strong> {l.manager_comment}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          l.status === "approved"
                            ? "bg-emerald-50 text-emerald-700"
                            : l.status === "rejected"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {l.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                      {l.status === "pending" && (
                        <>
                          {l.workflow_stage === "hr_pending" && (
                            <button
                              type="button"
                              onClick={() => {
                                setRouteLeaveModal(l);
                                setRouteManagerId(String(managers[0]?.id || ""));
                              }}
                              className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold"
                            >
                              Send to Manager
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleLeaveDecision(l, "approved")}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" /> Final Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLeaveDecision(l, "rejected")}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold inline-flex items-center gap-1"
                          >
                            <X className="w-3 h-3" /> Reject
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : activeSection === "attendance" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-slate-600">Date Filter:</label>
              <input
                type="date"
                value={attDate}
                onChange={(e) => setAttDate(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setMarkForm({
                  employee_id: String(staff[0]?.id || ""),
                  date: attDate,
                  status: "present",
                  hours_worked: "8.00",
                  note: "Marked by HR",
                });
                setMarkModal(true);
              }}
              className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" /> Update / Mark Attendance
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Check-In / Out</th>
                  <th className="py-3 px-4">Break</th>
                  <th className="py-3 px-4">Hours</th>
                  <th className="py-3 px-4 text-right">HR Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{r.employee_name}</div>
                      <div className="text-[11px] text-slate-400">
                        {r.employee_code} • {r.department}
                      </div>
                    </td>
                    <td className="py-3 px-4">{r.date}</td>
                    <td className="py-3 px-4">
                      <span className="uppercase font-bold text-brand-700">
                        {r.is_on_break ? "On Break" : r.status_label || r.status}
                      </span>
                      {r.hr_overridden && (
                        <div className="text-[10px] text-amber-700 font-semibold">
                          HR Updated: {r.hr_override_note}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[11px]">
                      {r.check_in_at ? new Date(r.check_in_at).toLocaleTimeString() : "—"} →{" "}
                      {r.check_out_at ? new Date(r.check_out_at).toLocaleTimeString() : "Active"}
                    </td>
                    <td className="py-3 px-4">{r.total_break_minutes || 0}m</td>
                    <td className="py-3 px-4">
                      <div className="font-bold">{r.hours_worked} hrs</div>
                      {Number(r.overtime_candidate_hours || 0) > 0 && (
                        <div
                          className={`text-[10px] font-bold ${
                            r.overtime_approved ? "text-emerald-700" : "text-amber-700"
                          }`}
                        >
                          {r.overtime_approved
                            ? `OT Approved: +${r.overtime_approved_hours}h`
                            : `OT Pending HR: +${r.overtime_candidate_hours}h`}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                      {Number(r.overtime_candidate_hours || 0) > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOtDecision(r, true)}
                            className="px-2 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[10px]"
                          >
                            {r.overtime_approved ? "Edit OT" : "Approve OT"}
                          </button>
                          {r.overtime_approved && (
                            <button
                              type="button"
                              onClick={() => handleOtDecision(r, false)}
                              className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[10px]"
                            >
                              Revoke OT
                            </button>
                          )}
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setMarkForm({
                            employee_id: String(r.employee),
                            date: r.date,
                            status: r.status,
                            hours_worked: String(r.hours_worked || "8.00"),
                            note: r.hr_override_note || "Updated by HR",
                          });
                          setMarkModal(true);
                        }}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 font-bold text-[11px]"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Company Holidays Manager */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3 text-xs">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <CalendarPlus className="w-4 h-4 text-brand-600" /> Company Holidays Calendar
            </h3>
            <form onSubmit={handleAddHoliday} className="flex flex-wrap gap-2">
              <input
                type="date"
                required
                value={holForm.date}
                onChange={(e) => setHolForm({ ...holForm, date: e.target.value })}
                className="px-3 py-1.5 rounded-xl border border-slate-300"
              />
              <input
                type="text"
                required
                value={holForm.name}
                onChange={(e) => setHolForm({ ...holForm, name: e.target.value })}
                placeholder="Holiday Name (e.g. Sankranti / Republic Day)"
                className="px-3 py-1.5 rounded-xl border border-slate-300 flex-1 min-w-[200px]"
              />
              <button type="submit" className="px-4 py-1.5 rounded-xl bg-slate-900 text-white font-bold">
                Add Holiday
              </button>
            </form>
            <div className="flex flex-wrap gap-2">
              {holidays.map((h) => (
                <span
                  key={h.id}
                  className="px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 font-semibold"
                >
                  {h.date} — {h.name}
                </span>
              ))}
            </div>
          </div>
        </div>
      ) : activeSection === "tickets" ? (
        <div className="grid lg:grid-cols-12 gap-5 items-start text-xs">
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <LifeBuoy className="w-4 h-4 text-brand-600" />
                Scoped HR Ticket Queue ({tickets.length})
              </div>
            </div>
            <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {tickets.length === 0 ? (
                <div className="p-6 text-center text-slate-400">
                  No tickets in your HR queue.
                </div>
              ) : (
                tickets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTicket(t)}
                    className={`w-full text-left p-4 flex items-start justify-between gap-2 hover:bg-slate-50 transition ${
                      selectedTicket?.id === t.id ? "bg-indigo-50/70" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-extrabold text-brand-700">
                        {t.ticket_number} • {t.employee_name}
                      </div>
                      <div className="font-bold text-slate-900 truncate mt-0.5">{t.subject}</div>
                      <div className="text-[11px] text-slate-500">
                        {t.category_label} • Handler: {t.current_handler_name || "HR"}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold uppercase text-[10px] shrink-0">
                      {t.status}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-4">
            {!selectedTicket ? (
              <div className="py-16 text-center text-slate-400">
                Select a ticket on the left to review, transfer to TL/Manager/HOD, or approve.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <div className="font-mono font-extrabold text-brand-700">
                      {selectedTicket.ticket_number} • {selectedTicket.employee_name} ({selectedTicket.employee_code})
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900 mt-0.5">
                      {selectedTicket.subject}
                    </h3>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {selectedTicket.category_label} • Status: <strong className="uppercase">{selectedTicket.status}</strong> • Handler:{" "}
                      <strong>{selectedTicket.current_handler_name || "Assigned HR"}</strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setTransferModal(selectedTicket);
                        setTransferTargetRole("tl");
                        setTransferHandlerId("");
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 font-bold inline-flex items-center gap-1"
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" /> Transfer (TL/Mgr/HOD)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleHrTicketDecision(selectedTicket, "approved")}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleHrTicketDecision(selectedTicket, "rejected")}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-bold inline-flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>

                {selectedTicket.reporting_chain?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {selectedTicket.reporting_chain.map((rc) => (
                      <span
                        key={rc.role_key}
                        className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold"
                      >
                        {rc.role_label}: <strong>{rc.full_name}</strong>
                      </span>
                    ))}
                  </div>
                )}

                <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                  {(selectedTicket.messages || []).map((m) => (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl border ${
                        m.is_transfer_event
                          ? "bg-amber-50/70 border-amber-200"
                          : "bg-slate-50 border-slate-200"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                        <span>
                          {m.sender_name} ({m.sender_role})
                        </span>
                        <span className="text-slate-400 font-normal">
                          {new Date(m.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap text-slate-700">{m.message}</p>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleHrTicketReply} className="flex gap-2">
                  <input
                    type="text"
                    value={ticketReply}
                    onChange={(e) => setTicketReply(e.target.value)}
                    placeholder="Reply to employee or lead..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-brand-600 text-white font-bold"
                  >
                    Send Reply
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      ) : activeSection === "att_requests" ? (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-x-auto">
            <div className="px-4 py-3 border-b border-slate-200 font-extrabold text-sm text-slate-900">
              Attendance Regularization &amp; Late Check-In Requests ({attRequests.length})
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Date &amp; Requested Status</th>
                  <th className="py-3 px-4">Timings &amp; Reason</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">HR Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attRequests.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      No attendance regularization requests submitted.
                    </td>
                  </tr>
                ) : (
                  attRequests.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{r.employee_name}</div>
                        <div className="text-[11px] text-slate-400">{r.employee_code}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold">{r.date}</div>
                        <div className="text-[11px] uppercase font-bold text-brand-700">
                          {r.requested_status}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-[11px] font-mono text-slate-600">
                          {r.requested_check_in || "—"} to {r.requested_check_out || "—"}
                        </div>
                        <div className="text-slate-600">{r.reason}</div>
                      </td>
                      <td className="py-3 px-4 uppercase font-bold">{r.status}</td>
                      <td className="py-3 px-4 text-right space-x-1">
                        {r.status === "pending" && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleAttRequestDecision(r, "approved")}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                            >
                              Approve &amp; Update
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAttRequestDecision(r, "rejected")}
                              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-x-auto">
            <div className="px-4 py-3 border-b border-slate-200 font-extrabold text-sm text-slate-900">
              Profile &amp; Photo Change Approval Queue ({profileRequests.length})
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Requested Changes</th>
                  <th className="py-3 px-4">New Photo &amp; Reason</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">HR Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {profileRequests.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      No employee profile or photo change requests pending.
                    </td>
                  </tr>
                ) : (
                  profileRequests.map((pr) => (
                    <tr key={pr.id}>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{pr.employee_name}</div>
                        <div className="text-[11px] text-slate-400">{pr.employee_code}</div>
                      </td>
                      <td className="py-3 px-4 space-y-0.5 text-[11px]">
                        {Object.entries(pr.requested_data || {}).map(([k, v]) => (
                          <div key={k}>
                            <span className="font-bold capitalize text-slate-600">
                              {k.replace(/_/g, " ")}:
                            </span>{" "}
                            <span className="text-slate-900">{String(v || "—")}</span>
                          </div>
                        ))}
                        {Object.keys(pr.requested_data || {}).length === 0 && !pr.requested_avatar_url && (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          {pr.requested_avatar_url && (
                            <a
                              href={pr.requested_avatar_url}
                              target="_blank"
                              rel="noreferrer"
                              className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200 shrink-0"
                            >
                              <img
                                src={pr.requested_avatar_url}
                                alt="Requested Avatar"
                                className="w-full h-full object-cover"
                              />
                            </a>
                          )}
                          <span className="text-slate-600">{pr.reason || "Profile detail update"}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            pr.status === "approved"
                              ? "bg-emerald-50 text-emerald-700"
                              : pr.status === "rejected"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {pr.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                        {pr.status === "pending" && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleDecideProfileRequest(pr, "approved")}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                            >
                              Approve &amp; Apply
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDecideProfileRequest(pr, "rejected")}
                              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-indigo-50 border border-indigo-200 px-4 py-3 rounded-2xl text-xs">
            <div className="text-indigo-950 font-semibold">
              <strong>1st-of-Month Payroll Schedule:</strong> System auto-computes Present Days, Half Days, Week Offs, Allowances, PF &amp; ESIC. Enter UTR upon release.
            </div>
            <button
              type="button"
              onClick={() => {
                const firstEmpId = staff[0]?.id || "";
                const curMonth = new Date().toISOString().slice(0, 7);
                setPayoutModal(true);
                if (firstEmpId) loadPayoutPreview(firstEmpId, curMonth);
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
            >
              <IndianRupee className="w-4 h-4" /> Prepare / Release Payout
            </button>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Month / Release (1st)</th>
                  <th className="py-3 px-4">Attendance &amp; PF/ESIC</th>
                  <th className="py-3 px-4">Gross / Deductions</th>
                  <th className="py-3 px-4">Net Payout &amp; UTR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payouts.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{p.employee_name}</div>
                      <div className="text-[11px] text-slate-400">{p.employee_code}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-mono font-bold">{p.month}</div>
                      <div className="text-[11px] text-slate-500">1st Release: {p.release_date || "—"}</div>
                    </td>
                    <td className="py-3 px-4 text-[11px]">
                      Present: {p.present_days}/{p.working_days} • PF: ₹{p.pf_employee} • ESIC: ₹{p.esic_employee}
                    </td>
                    <td className="py-3 px-4 text-[11px]">
                      Gross: ₹{p.gross_earnings} • Ded: -₹{p.total_deductions}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-extrabold text-emerald-700">₹{p.net_payout}</div>
                      <div className="text-[11px] font-mono text-slate-500">{p.payment_reference}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Send Leave to Manager Modal */}
      {routeLeaveModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm overflow-y-auto p-4 flex items-start sm:items-center justify-center">
          <form
            onSubmit={handleConfirmRouteToManager}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 text-xs my-auto max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Send Leave to Manager for Review
              </h3>
              <button type="button" onClick={() => setRouteLeaveModal(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-slate-600">
              Routing <strong>{routeLeaveModal.employee_name}</strong>'s leave ({routeLeaveModal.start_date} → {routeLeaveModal.end_date}) to their Manager/TL. Final approval authority stays with HR.
            </p>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Select Manager / Lead *</label>
              <select
                required
                value={routeManagerId}
                onChange={(e) => setRouteManagerId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="">Choose Manager / TL / Project Lead</option>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({m.position_label} • {m.department})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRouteLeaveModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 font-bold"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-brand-600 text-white font-bold">
                Send to Manager
              </button>
            </div>
          </form>
        </div>
      )}

      {/* HR Attendance Mark / Override Modal */}
      {markModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm overflow-y-auto p-4 flex items-start sm:items-center justify-center">
          <form
            onSubmit={handleMarkAttendance}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 text-xs my-auto max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                HR Update / Mark Employee Attendance
              </h3>
              <button type="button" onClick={() => setMarkModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Employee *</label>
              <select
                required
                value={markForm.employee_id}
                onChange={(e) => setMarkForm({ ...markForm, employee_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.employee_code} — {s.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Date *</label>
                <input
                  type="date"
                  required
                  value={markForm.date}
                  onChange={(e) => setMarkForm({ ...markForm, date: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Attendance Status *</label>
                <select
                  value={markForm.status}
                  onChange={(e) => setMarkForm({ ...markForm, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="present">Full Day (Present)</option>
                  <option value="half_day">Half Day</option>
                  <option value="absent">Absent</option>
                  <option value="wfh">Work From Home</option>
                  <option value="week_off">Week Off</option>
                  <option value="holiday">Holiday</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Hours Worked</label>
                <input
                  type="number"
                  step="0.25"
                  value={markForm.hours_worked}
                  onChange={(e) => setMarkForm({ ...markForm, hours_worked: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">HR Note</label>
                <input
                  type="text"
                  value={markForm.note}
                  onChange={(e) => setMarkForm({ ...markForm, note: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMarkModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 font-bold"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-brand-600 text-white font-bold">
                Save Attendance
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Transfer Ticket Modal */}
      {transferModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm overflow-y-auto p-4 flex items-start sm:items-center justify-center">
          <form
            onSubmit={handleConfirmTransfer}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 text-xs my-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Transfer Ticket {transferModal.ticket_number}
              </h3>
              <button
                type="button"
                onClick={() => setTransferModal(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Transfer To Role *</label>
              <select
                value={transferTargetRole}
                onChange={(e) => setTransferTargetRole(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="tl">Employee&apos;s Assigned Team Leader (TL)</option>
                <option value="deputy_manager">Employee&apos;s Deputy Manager</option>
                <option value="manager">Employee&apos;s Manager</option>
                <option value="hod">Department Head (HOD)</option>
                <option value="hr">Custom / Selected Handler Below</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Explicit Handler Override (Optional)
              </label>
              <select
                value={transferHandlerId}
                onChange={(e) => setTransferHandlerId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="">Auto-resolve from employee&apos;s assigned chain</option>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({m.position_label} • {m.department})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Transfer Note</label>
              <textarea
                rows={3}
                value={transferNote}
                onChange={(e) => setTransferNote(e.target.value)}
                placeholder="Reason or verification requested from TL / Manager / HOD..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTransferModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600"
              >
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-amber-600 text-white font-bold">
                Transfer Ticket
              </button>
            </div>
          </form>
        </div>
      )}

      {/* HR Shift, Work Mode & Reporting Chain Control Modal */}
      {shiftModalEmp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm overflow-y-auto p-4 flex items-start sm:items-center justify-center">
          <form
            onSubmit={handleSaveShiftWorkMode}
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 text-xs my-auto max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Shift, Work Mode &amp; Reporting Chain
                </h3>
                <p className="text-[11px] text-slate-500">
                  {shiftModalEmp.employee_code} — {shiftModalEmp.full_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShiftModalEmp(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Work Mode (HR Controlled)</label>
              <select
                value={shiftModalForm.work_mode}
                onChange={(e) => setShiftModalForm({ ...shiftModalForm, work_mode: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="onsite">On-Site (Strict Office)</option>
                <option value="hybrid">Hybrid Mode</option>
                <option value="wfh">Work From Home (WFH)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Assigned Shift Timing</label>
              <select
                value={shiftModalForm.shift}
                onChange={(e) => setShiftModalForm({ ...shiftModalForm, shift: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="regular">Regular Shift (9:00 AM – 5:00 PM)</option>
                <option value="evening">Evening Shift (5:00 PM – 1:00 AM)</option>
                <option value="night">Night Shift (1:00 AM – 9:00 AM)</option>
              </select>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="text-[11px] font-bold text-slate-700">
                Schedule Advance Shift Change (Optional)
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={shiftModalForm.next_shift}
                  onChange={(e) => setShiftModalForm({ ...shiftModalForm, next_shift: e.target.value })}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                >
                  <option value="">No Scheduled Shift</option>
                  <option value="regular">Regular (9am–5pm)</option>
                  <option value="evening">Evening (5pm–1am)</option>
                  <option value="night">Night (1am–9am)</option>
                </select>
                <input
                  type="date"
                  min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)}
                  value={shiftModalForm.next_shift_effective_date}
                  onChange={(e) =>
                    setShiftModalForm({
                      ...shiftModalForm,
                      next_shift_effective_date: e.target.value,
                    })
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                />
              </div>
            </div>
            <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-2.5">
              <div className="text-[11px] font-extrabold text-indigo-950">
                Reporting &amp; Work Assignment Chain
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    Team Leader (TL)
                  </label>
                  <select
                    value={shiftModalForm.assigned_tl_id}
                    onChange={(e) =>
                      setShiftModalForm({ ...shiftModalForm, assigned_tl_id: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">None</option>
                    {(reportingOptions.tls || [])
                      .filter((x) => x.id !== shiftModalEmp.id)
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.full_name} ({x.employee_code})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    Deputy Manager
                  </label>
                  <select
                    value={shiftModalForm.assigned_deputy_manager_id}
                    onChange={(e) =>
                      setShiftModalForm({
                        ...shiftModalForm,
                        assigned_deputy_manager_id: e.target.value,
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">None</option>
                    {(reportingOptions.deputy_managers || [])
                      .filter((x) => x.id !== shiftModalEmp.id)
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.full_name} ({x.employee_code})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    Reporting Manager
                  </label>
                  <select
                    value={shiftModalForm.manager_id}
                    onChange={(e) =>
                      setShiftModalForm({ ...shiftModalForm, manager_id: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">None</option>
                    {(reportingOptions.managers || managers || [])
                      .filter((x) => x.id !== shiftModalEmp.id)
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.full_name} ({x.employee_code})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    Department Head (HOD)
                  </label>
                  <select
                    value={shiftModalForm.assigned_hod_id}
                    onChange={(e) =>
                      setShiftModalForm({ ...shiftModalForm, assigned_hod_id: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">None</option>
                    {(reportingOptions.hods || [])
                      .filter((x) => x.id !== shiftModalEmp.id)
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.full_name} ({x.employee_code})
                        </option>
                      ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    Assigned HR
                  </label>
                  <select
                    value={shiftModalForm.assigned_hr_id}
                    onChange={(e) =>
                      setShiftModalForm({ ...shiftModalForm, assigned_hr_id: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">Auto / Default HR</option>
                    {(reportingOptions.hrs || [])
                      .filter((x) => x.id !== shiftModalEmp.id)
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.full_name} ({x.employee_code})
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShiftModalEmp(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingShiftModal}
                className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold"
              >
                {savingShiftModal ? "Saving..." : "Apply Controls"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Executive Promote / Rank Update Modal */}
      {promoModalEmp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm overflow-y-auto p-4 flex items-start sm:items-center justify-center">
          <form
            onSubmit={handleSavePromotion}
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 text-xs my-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Promote / Update Rank &amp; Compensation
                </h3>
                <p className="text-[11px] text-slate-500">
                  {promoModalEmp.employee_code} — {promoModalEmp.full_name} ({promoModalEmp.email})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPromoModalEmp(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">New Position / Rank *</label>
                <select
                  value={promoForm.position}
                  onChange={(e) => setPromoForm({ ...promoForm, position: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  {POSITIONS.filter((p) => {
                    if (isSuperuserCaller) return true;
                    if (EXECUTIVE_POSITIONS.has(p.value) || p.value === "hr_supervisor") return false;
                    if (HR_POSITIONS.has(p.value)) return isHrSupervisorOrExec;
                    return true;
                  }).map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Department *</label>
                <input
                  type="text"
                  required
                  value={promoForm.department}
                  onChange={(e) => setPromoForm({ ...promoForm, department: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Designation Title *</label>
                <input
                  type="text"
                  required
                  value={promoForm.designation}
                  onChange={(e) => setPromoForm({ ...promoForm, designation: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Monthly Salary (₹) *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={promoForm.monthly_salary}
                  onChange={(e) => setPromoForm({ ...promoForm, monthly_salary: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Reporting Manager</label>
                <select
                  value={promoForm.manager_id}
                  onChange={(e) => setPromoForm({ ...promoForm, manager_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="">None / Executive Direct</option>
                  {managers
                    .filter((m) => m.id !== promoModalEmp.id)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name} ({m.position_label} • {m.department})
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {!isSuperuserCaller && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 font-semibold">
                Note: Only Super Admin can assign or modify Highest Ranks (CEO, Founder, CFO, COO, CTO, Director, Admin) or HR roles.
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPromoModalEmp(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingPromo}
                className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold"
              >
                {savingPromo ? "Saving..." : "Apply Rank Update"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Release Payout Modal */}
      {payoutModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm overflow-y-auto p-4 flex items-start sm:items-center justify-center">
          <form
            onSubmit={handleReleasePayout}
            className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 text-xs my-auto max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Monthly Salary Release (1st of Month Disbursement)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Auto-populated from attendance calendar &amp; PF/ESIC rules. Release Date:{" "}
                  <strong>{payoutForm.release_date || "1st of Next Month"}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayoutModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Employee *</label>
                <select
                  required
                  value={payoutForm.employee_id}
                  onChange={(e) => loadPayoutPreview(e.target.value, payoutForm.month)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="">Select Employee</option>
                  {staff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.employee_code} — {s.full_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pay Month (YYYY-MM)</label>
                <input
                  type="month"
                  required
                  value={payoutForm.month}
                  onChange={(e) => loadPayoutPreview(payoutForm.employee_id, e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>

            {loadingPreview && (
              <div className="text-brand-600 font-bold flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> Calculating attendance &amp; PF/ESIC...
              </div>
            )}

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div>
                <label className="block text-[10px] font-bold text-slate-500">Work Days</label>
                <input
                  type="number"
                  value={payoutForm.working_days}
                  onChange={(e) => setPayoutForm({ ...payoutForm, working_days: e.target.value })}
                  className="w-full px-2 py-1 rounded border border-slate-300 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500">Present Days</label>
                <input
                  type="number"
                  step="0.5"
                  value={payoutForm.present_days}
                  onChange={(e) => setPayoutForm({ ...payoutForm, present_days: e.target.value })}
                  className="w-full px-2 py-1 rounded border border-slate-300 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500">Half Days</label>
                <input
                  type="number"
                  value={payoutForm.half_days}
                  onChange={(e) => setPayoutForm({ ...payoutForm, half_days: e.target.value })}
                  className="w-full px-2 py-1 rounded border border-slate-300 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500">Week Offs</label>
                <input
                  type="number"
                  value={payoutForm.week_off_days}
                  onChange={(e) => setPayoutForm({ ...payoutForm, week_off_days: e.target.value })}
                  className="w-full px-2 py-1 rounded border border-slate-300 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500">Paid Leaves</label>
                <input
                  type="number"
                  value={payoutForm.paid_leave_days}
                  onChange={(e) => setPayoutForm({ ...payoutForm, paid_leave_days: e.target.value })}
                  className="w-full px-2 py-1 rounded border border-slate-300 bg-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500">Absent Days</label>
                <input
                  type="number"
                  value={payoutForm.absent_days}
                  onChange={(e) => setPayoutForm({ ...payoutForm, absent_days: e.target.value })}
                  className="w-full px-2 py-1 rounded border border-slate-300 bg-white"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Basic Pay (₹)</label>
                <input
                  type="number"
                  required
                  value={payoutForm.basic_pay}
                  onChange={(e) => setPayoutForm({ ...payoutForm, basic_pay: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">HRA (₹)</label>
                <input
                  type="number"
                  value={payoutForm.hra}
                  onChange={(e) => setPayoutForm({ ...payoutForm, hra: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Conveyance (₹)</label>
                <input
                  type="number"
                  value={payoutForm.conveyance_allowance}
                  onChange={(e) => setPayoutForm({ ...payoutForm, conveyance_allowance: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Medical Allow (₹)</label>
                <input
                  type="number"
                  value={payoutForm.medical_allowance}
                  onChange={(e) => setPayoutForm({ ...payoutForm, medical_allowance: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Special Allow (₹)</label>
                <input
                  type="number"
                  value={payoutForm.allowances}
                  onChange={(e) => setPayoutForm({ ...payoutForm, allowances: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Bonus (₹)</label>
                <input
                  type="number"
                  value={payoutForm.bonus}
                  onChange={(e) => setPayoutForm({ ...payoutForm, bonus: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">PF (Employee ₹)</label>
                <input
                  type="number"
                  value={payoutForm.pf_employee}
                  onChange={(e) => setPayoutForm({ ...payoutForm, pf_employee: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">ESIC (Employee ₹)</label>
                <input
                  type="number"
                  value={payoutForm.esic_employee}
                  onChange={(e) => setPayoutForm({ ...payoutForm, esic_employee: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Prof. Tax + TDS (₹)</label>
                <input
                  type="number"
                  value={payoutForm.professional_tax}
                  onChange={(e) => setPayoutForm({ ...payoutForm, professional_tax: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Bank UTR Reference (Entered by HR) *</label>
                <input
                  type="text"
                  required
                  value={payoutForm.payment_reference}
                  onChange={(e) => setPayoutForm({ ...payoutForm, payment_reference: e.target.value })}
                  placeholder="UTR-HDFC-..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                <div>
                  <div className="text-[10px] uppercase font-bold text-emerald-700">Net Disbursement</div>
                  <div className="text-lg font-extrabold text-emerald-900">₹{netEst.toFixed(2)}</div>
                </div>
                <div className="text-right text-[10px] text-emerald-800">
                  Gross: ₹{grossEst.toFixed(0)}
                  <br />
                  Ded: -₹{dedEst.toFixed(0)}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayoutModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={releasingPayout}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
              >
                {releasingPayout ? "Releasing..." : "Confirm & Release Payslip"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
