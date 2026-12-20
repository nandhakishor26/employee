import React, { useEffect, useState } from "react";
import {
  CalendarCheck,
  Check,
  IndianRupee,
  Loader2,
  Search,
  Shield,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  hrCreateStaff,
  hrDecideLeave,
  hrFetchAttendance,
  hrFetchLeaves,
  hrFetchPayouts,
  hrFetchStaff,
  hrReleasePayout,
  hrUpdateStaff,
} from "../services/api";

export default function HRPanelPage({ token, currentProfile }) {
  const [tab, setTab] = useState("staff"); // "staff" | "leaves" | "attendance" | "payouts"
  const [staff, setStaff] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [records, setRecords] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQ, setSearchQ] = useState("");
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));

  // Add Staff / HR / Admin Modal
  const [staffModal, setStaffModal] = useState(false);
  const [staffForm, setStaffForm] = useState({
    full_name: "",
    email: "",
    password: "",
    role: "employee",
    department: "Operations",
    designation: "Executive",
    employment_type: "full_time",
    phone: "",
    monthly_salary: "25000",
    can_post_jobs: false,
  });
  const [savingStaff, setSavingStaff] = useState(false);
  const [createdBanner, setCreatedBanner] = useState(null);

  // Payout Release Modal
  const [payoutModal, setPayoutModal] = useState(false);
  const [payoutForm, setPayoutForm] = useState({
    employee_id: "",
    month: new Date().toISOString().slice(0, 7),
    basic_pay: "25000",
    hra: "5000",
    allowances: "2000",
    bonus: "0",
    deductions: "0",
    payment_reference: "",
    remarks: "Monthly Salary Credited",
  });
  const [releasingPayout, setReleasingPayout] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [s, l, a, p] = await Promise.all([
        hrFetchStaff(token, searchQ),
        hrFetchLeaves(token),
        hrFetchAttendance(token, attDate),
        hrFetchPayouts(token),
      ]);
      setStaff(s);
      setLeaves(l);
      setRecords(a);
      setPayouts(p);
    } catch (err) {
      alert(err.message || "Failed to load HR panel.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token, attDate]);

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setSavingStaff(true);
    try {
      const res = await hrCreateStaff(token, staffForm);
      const emp = res.employee || res;
      setStaff((prev) => [emp, ...prev]);
      setCreatedBanner({
        employeeCode: emp.employee_code,
        email: emp.email,
        tempPassword: res.temp_password || "(sent via onboarding@grambasket.in)",
        emailStatus: res.onboarding_email_status || "sent",
      });
      setStaffModal(false);
      setStaffForm({
        full_name: "",
        email: "",
        password: "",
        role: "employee",
        department: "Operations",
        designation: "Executive",
        employment_type: "full_time",
        phone: "",
        monthly_salary: "25000",
        can_post_jobs: false,
      });
    } catch (err) {
      alert(err.message || "Could not create staff member.");
    } finally {
      setSavingStaff(false);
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

  const handleLeaveDecision = async (leave, decision) => {
    const note = prompt(
      `Optional note for ${decision.toUpperCase()} (${leave.employee_name}):`,
      decision === "approved" ? "Approved by HR" : "Schedule conflict"
    );
    if (note === null) return;
    try {
      const updated = await hrDecideLeave(token, leave.id, decision, note);
      setLeaves((prev) => prev.map((l) => (l.id === updated.id ? updated : l)));
    } catch (err) {
      alert(err.message);
    }
  };

  const handleReleasePayout = async (e) => {
    e.preventDefault();
    setReleasingPayout(true);
    try {
      const created = await hrReleasePayout(token, payoutForm);
      setPayouts((prev) => [created, ...prev]);
      setPayoutModal(false);
    } catch (err) {
      alert(err.message || "Could not release payout.");
    } finally {
      setReleasingPayout(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-brand-700 bg-brand-50 px-2.5 py-1 rounded-full">
            <Shield className="w-3.5 h-3.5" />
            {currentProfile?.is_superuser ? "Superuser Admin & HR Authority" : "Internal HR Desk"}
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 mt-1">
            HR & Organization Management
          </h2>
          <p className="text-xs text-slate-500">
            {currentProfile?.is_superuser
              ? "As Main Superuser, you can create HR, Admin & Employee logins, approve leaves, and disburse payouts."
              : "Manage employee onboarding, approve leaves, monitor daily attendance, and release monthly payouts."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setStaffModal(true)}
            className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
          >
            <UserPlus className="w-4 h-4" />
            {currentProfile?.is_superuser ? "Create Employee / HR / Admin" : "Add Employee"}
          </button>
          <button
            type="button"
            onClick={() => {
              if (staff[0] && !payoutForm.employee_id) {
                setPayoutForm((f) => ({
                  ...f,
                  employee_id: String(staff[0].id),
                  basic_pay: String(staff[0].monthly_salary || "25000"),
                }));
              }
              setPayoutModal(true);
            }}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
          >
            <IndianRupee className="w-4 h-4" /> Release Salary Payout
          </button>
        </div>
      </div>

      {createdBanner && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="font-extrabold text-emerald-900">
              New Staff Provisioned: {createdBanner.employeeCode} ({createdBanner.email})
            </div>
            <div className="text-emerald-800 mt-0.5">
              Temporary Password: <span className="font-mono font-bold">{createdBanner.tempPassword}</span> • Onboarding Email (from onboarding@grambasket.in): <strong className="uppercase">{createdBanner.emailStatus}</strong> • Employee must reset password on first login.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCreatedBanner(null)}
            className="text-emerald-700 font-bold hover:underline self-start sm:self-auto"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: "staff", label: `Staff Directory (${staff.length})`, icon: Users },
          { id: "leaves", label: `Leave Approvals (${leaves.filter((l) => l.status === "pending").length} pending)`, icon: CalendarCheck },
          { id: "attendance", label: `Attendance Log (${records.length})`, icon: CalendarCheck },
          { id: "payouts", label: `Salary Payouts (${payouts.length})`, icon: IndianRupee },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                tab === t.id
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-7 h-7 animate-spin text-brand-600" />
        </div>
      ) : tab === "staff" ? (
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
                placeholder="Search employee code, name or department..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
            >
              Filter
            </button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Name & Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Salary</th>
                  <th className="py-3 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staff.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-bold text-slate-800">
                      {emp.employee_code}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{emp.full_name}</div>
                      <div className="text-[11px] text-slate-500">{emp.email}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-indigo-50 text-indigo-700">
                        {emp.role}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div>{emp.department}</div>
                      <div className="text-[11px] text-slate-400">{emp.designation}</div>
                    </td>
                    <td className="py-3 px-4 font-semibold">₹{emp.monthly_salary}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(emp)}
                        className={`px-2.5 py-1 rounded-lg font-bold text-[11px] ${
                          emp.is_active
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}
                      >
                        {emp.is_active ? "Active" : "Suspended"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === "leaves" ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Leave Type & Dates</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Decision</th>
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
                      <div className="text-[11px] text-slate-400">{l.employee_code}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold capitalize">{l.leave_type} Leave ({l.days_count}d)</div>
                      <div className="text-[11px] text-slate-500">
                        {l.start_date} → {l.end_date}
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-xs text-slate-600">{l.reason}</td>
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
                    <td className="py-3 px-4 text-right space-x-1.5">
                      {l.status === "pending" && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleLeaveDecision(l, "approved")}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" /> Approve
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
      ) : tab === "attendance" ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <label className="text-xs font-bold text-slate-600">Date Filter:</label>
            <input
              type="date"
              value={attDate}
              onChange={(e) => setAttDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white"
            />
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4">Check-In</th>
                  <th className="py-3 px-4">Check-Out</th>
                  <th className="py-3 px-4">Hours</th>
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
                    <td className="py-3 px-4 uppercase font-bold text-brand-700">{r.status}</td>
                    <td className="py-3 px-4">
                      {r.check_in_at ? new Date(r.check_in_at).toLocaleTimeString() : "—"}
                    </td>
                    <td className="py-3 px-4">
                      {r.check_out_at ? new Date(r.check_out_at).toLocaleTimeString() : "Active"}
                    </td>
                    <td className="py-3 px-4 font-bold">{r.hours_worked} hrs</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Month</th>
                <th className="py-3 px-4">Net Payout</th>
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payouts.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900">{p.employee_name}</div>
                    <div className="text-[11px] text-slate-400">{p.employee_code}</div>
                  </td>
                  <td className="py-3 px-4 font-mono">{p.month}</td>
                  <td className="py-3 px-4 font-extrabold text-emerald-700">₹{p.net_payout}</td>
                  <td className="py-3 px-4 font-mono text-slate-600">{p.payment_reference}</td>
                  <td className="py-3 px-4 uppercase font-bold text-emerald-600">{p.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Staff Modal */}
      {staffModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateStaff}
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Create Employee / HR Login
              </h3>
              <button
                type="button"
                onClick={() => setStaffModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={staffForm.full_name}
                  onChange={(e) => setStaffForm({ ...staffForm, full_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email Login *</label>
                <input
                  type="email"
                  required
                  value={staffForm.email}
                  onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Temporary Password (Optional)
                </label>
                <input
                  type="text"
                  value={staffForm.password}
                  onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                  placeholder="Leave blank to auto-generate & email"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Account Role</label>
                <select
                  value={staffForm.role}
                  onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value="employee">Employee</option>
                  {currentProfile?.is_superuser && <option value="hr">HR Manager (Internal HR)</option>}
                  {currentProfile?.is_superuser && <option value="admin">System Admin (Superuser)</option>}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Department</label>
                <input
                  type="text"
                  value={staffForm.department}
                  onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Designation</label>
                <input
                  type="text"
                  value={staffForm.designation}
                  onChange={(e) => setStaffForm({ ...staffForm, designation: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Monthly Base Salary (₹)</label>
                <input
                  type="number"
                  value={staffForm.monthly_salary}
                  onChange={(e) => setStaffForm({ ...staffForm, monthly_salary: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mobile Phone</label>
                <input
                  type="text"
                  value={staffForm.phone}
                  onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStaffModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingStaff}
                className="px-4 py-2 rounded-xl bg-brand-600 text-white font-bold inline-flex items-center gap-1.5"
              >
                {savingStaff && <Loader2 className="w-4 h-4 animate-spin" />}
                Create Account
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Release Payout Modal */}
      {payoutModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleReleasePayout}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Release Monthly Payout</h3>
              <button
                type="button"
                onClick={() => setPayoutModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Employee *</label>
                <select
                  required
                  value={payoutForm.employee_id}
                  onChange={(e) => {
                    const selected = staff.find((s) => String(s.id) === e.target.value);
                    setPayoutForm({
                      ...payoutForm,
                      employee_id: e.target.value,
                      basic_pay: String(selected?.monthly_salary || payoutForm.basic_pay),
                    });
                  }}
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
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Month (YYYY-MM)</label>
                  <input
                    type="month"
                    required
                    value={payoutForm.month}
                    onChange={(e) => setPayoutForm({ ...payoutForm, month: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Basic Pay (₹)</label>
                  <input
                    type="number"
                    required
                    value={payoutForm.basic_pay}
                    onChange={(e) => setPayoutForm({ ...payoutForm, basic_pay: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">HRA (₹)</label>
                  <input
                    type="number"
                    value={payoutForm.hra}
                    onChange={(e) => setPayoutForm({ ...payoutForm, hra: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Allowances (₹)</label>
                  <input
                    type="number"
                    value={payoutForm.allowances}
                    onChange={(e) => setPayoutForm({ ...payoutForm, allowances: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Bonus (₹)</label>
                  <input
                    type="number"
                    value={payoutForm.bonus}
                    onChange={(e) => setPayoutForm({ ...payoutForm, bonus: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Deductions (₹)</label>
                  <input
                    type="number"
                    value={payoutForm.deductions}
                    onChange={(e) => setPayoutForm({ ...payoutForm, deductions: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Payment UTR Reference</label>
                <input
                  type="text"
                  value={payoutForm.payment_reference}
                  onChange={(e) =>
                    setPayoutForm({ ...payoutForm, payment_reference: e.target.value })
                  }
                  placeholder="Optional (auto-generated if empty)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayoutModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={releasingPayout}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-1.5"
              >
                {releasingPayout && <Loader2 className="w-4 h-4 animate-spin" />}
                Release Payout
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
