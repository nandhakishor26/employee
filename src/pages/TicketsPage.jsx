import React, { useEffect, useState } from "react";
import {
  ArrowRightLeft,
  LifeBuoy,
  Loader2,
  MessageSquare,
  PlusCircle,
  Send,
  UserCheck,
} from "lucide-react";
import { createTicket, fetchMyTickets, replyTicket } from "../services/api";

const CATEGORIES = [
  { value: "attendance", label: "Attendance & Punch Regularization" },
  { value: "work_mode", label: "Work Mode Change (WFH / Hybrid / On-Site)" },
  { value: "shift_change", label: "Shift Change Request (Advance Only)" },
  { value: "overtime", label: "Overtime (OT) Approval Request" },
  { value: "leave", label: "Leave & Time-Off Help" },
  { value: "payroll", label: "Salary, PF/ESIC & Payslip Query" },
  { value: "it_access", label: "IT, Portal & ID Card Help" },
  { value: "hr_policy", label: "HR Policy & Documentation" },
  { value: "general", label: "General Support Request" },
];

const STATUS_STYLE = {
  open: "bg-indigo-50 text-indigo-700 border-indigo-200",
  transferred: "bg-amber-50 text-amber-800 border-amber-200",
  in_review: "bg-sky-50 text-sky-700 border-sky-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  resolved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-rose-50 text-rose-700 border-rose-200",
  closed: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function TicketsPage({ token, profile, onTicketUpdated }) {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  const [form, setForm] = useState({
    category: "attendance",
    priority: "normal",
    subject: "",
    description: "",
    target_date: new Date().toISOString().slice(0, 10),
    requested_status: "present",
    requested_hours: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const list = await fetchMyTickets(token);
      setTickets(list);
      if (list.length > 0 && !selected) {
        setSelected(list[0]);
      } else if (selected) {
        const match = list.find((t) => t.id === selected.id);
        if (match) setSelected(match);
      }
    } catch (e) {
      setErr(e.message || "Could not load tickets.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setSubmitting(true);
    try {
      const created = await createTicket(token, {
        ...form,
        requested_hours: form.requested_hours ? form.requested_hours : undefined,
      });
      setTickets((prev) => [created, ...prev]);
      setSelected(created);
      setForm({
        category: "attendance",
        priority: "normal",
        subject: "",
        description: "",
        target_date: new Date().toISOString().slice(0, 10),
        requested_status: "present",
        requested_hours: "",
      });
      if (onTicketUpdated) onTicketUpdated();
    } catch (e2) {
      setErr(e2.message || "Failed to raise ticket.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setSendingReply(true);
    try {
      const updated = await replyTicket(token, selected.id, replyText.trim());
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setSelected(updated);
      setReplyText("");
    } catch (e2) {
      alert(e2.message || "Failed to send message.");
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Reporting & HR Chain Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center">
            <LifeBuoy className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              Help &amp; Support Ticket Desk
            </h2>
            <p className="text-[11px] text-slate-500">
              Tickets go directly to your Assigned HR and can be transferred to your TL, Deputy Manager, Manager, or HOD.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 font-bold inline-flex items-center gap-1">
            <UserCheck className="w-3.5 h-3.5" /> Assigned HR:{" "}
            {profile?.assigned_hr_name || "HR Desk"}
          </span>
          {profile?.assigned_tl_name && (
            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">
              TL: {profile.assigned_tl_name}
            </span>
          )}
          {profile?.manager_name && (
            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">
              Mgr: {profile.manager_name}
            </span>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Raise Ticket Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3.5"
        >
          <div className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-brand-600" />
            Raise a Ticket Request
          </div>

          {err && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
              {err}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Category *</label>
              <select
                value={form.category}
                onChange={(e) => {
                  const cat = e.target.value;
                  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
                  setForm({
                    ...form,
                    category: cat,
                    requested_status:
                      cat === "work_mode"
                        ? "wfh"
                        : cat === "shift_change"
                        ? "evening"
                        : "present",
                    target_date: cat === "shift_change" ? tomorrow : form.target_date,
                  });
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          {(form.category === "attendance" ||
            form.category === "overtime" ||
            form.category === "leave" ||
            form.category === "work_mode" ||
            form.category === "shift_change") && (
            <div className="space-y-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
              {form.category === "shift_change" && (
                <div className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg">
                  Advance Policy: Same-day shift changes are locked. Pick tomorrow or a future effective date for HR approval.
                </div>
              )}
              {form.category === "work_mode" && (
                <div className="text-[11px] font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 px-2.5 py-1.5 rounded-lg">
                  Your current HR work mode is <strong className="uppercase">{profile?.work_mode_label || profile?.work_mode || "On-Site"}</strong>. Work mode changes apply only after HR approval.
                </div>
              )}
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {form.category === "shift_change"
                      ? "Effective Shift Date (Future) *"
                      : form.category === "work_mode"
                      ? "Effective / WFH Date *"
                      : "Related Date"}
                  </label>
                  <input
                    type="date"
                    min={
                      form.category === "shift_change"
                        ? new Date(Date.now() + 86400000).toISOString().slice(0, 10)
                        : undefined
                    }
                    value={form.target_date}
                    onChange={(e) => setForm({ ...form, target_date: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                </div>
                {form.category === "overtime" ? (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      OT Hours Requested
                    </label>
                    <input
                      type="number"
                      step="0.25"
                      min="0.25"
                      placeholder="e.g. 2.00"
                      value={form.requested_hours}
                      onChange={(e) =>
                        setForm({ ...form, requested_hours: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                ) : form.category === "shift_change" ? (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Requested Shift
                    </label>
                    <select
                      value={form.requested_status}
                      onChange={(e) =>
                        setForm({ ...form, requested_status: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
                    >
                      <option value="regular">Regular Shift (9:00 AM – 5:00 PM)</option>
                      <option value="evening">Evening Shift (5:00 PM – 1:00 AM)</option>
                      <option value="night">Night Shift (1:00 AM – 9:00 AM)</option>
                    </select>
                  </div>
                ) : form.category === "work_mode" ? (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Requested Work Mode
                    </label>
                    <select
                      value={form.requested_status}
                      onChange={(e) =>
                        setForm({ ...form, requested_status: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
                    >
                      <option value="wfh">Work From Home (WFH)</option>
                      <option value="hybrid">Hybrid Mode</option>
                      <option value="onsite">On-Site / Office</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Requested Status
                    </label>
                    <select
                      value={form.requested_status}
                      onChange={(e) =>
                        setForm({ ...form, requested_status: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="present">Full Day (Present / Regularize Late)</option>
                      <option value="half_day">Half Day</option>
                      <option value="casual">Casual Leave</option>
                      <option value="sick">Sick Leave</option>
                    </select>
                  </div>
                )}
              </div>
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 mb-1">Subject *</label>
            <input
              type="text"
              required
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="e.g. Approve 2 hrs Overtime / Correct Attendance / Leave Query"
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Details for HR &amp; Reporting Team *
            </label>
            <textarea
              rows={4}
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Explain your request clearly so Assigned HR or your Manager/TL can act fast..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold inline-flex items-center justify-center gap-1.5"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            {submitting ? "Submitting Ticket..." : "Submit Ticket to Assigned HR"}
          </button>
        </form>

        {/* Ticket List + Thread */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <span className="font-extrabold text-sm text-slate-900">
                My Tickets ({tickets.length})
              </span>
              {loading && <Loader2 className="w-4 h-4 animate-spin text-brand-600" />}
            </div>

            <div className="divide-y divide-slate-100 max-h-[260px] overflow-y-auto">
              {tickets.length === 0 ? (
                <div className="p-6 text-center text-slate-400">
                  No tickets raised yet. Use the form on the left for attendance, OT, leave, or HR help.
                </div>
              ) : (
                tickets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelected(t)}
                    className={`w-full text-left px-4 py-3 flex items-start justify-between gap-3 hover:bg-slate-50 transition ${
                      selected?.id === t.id ? "bg-indigo-50/70" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-extrabold text-brand-700">
                          {t.ticket_number}
                        </span>
                        <span className="text-[10px] font-bold uppercase text-slate-500">
                          • {t.category_label}
                        </span>
                      </div>
                      <div className="font-bold text-slate-900 truncate mt-0.5">
                        {t.subject}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Handler:{" "}
                        <strong>
                          {t.current_handler_name || t.assigned_hr_name || "HR Desk"}
                        </strong>{" "}
                        ({t.handler_role?.toUpperCase()})
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border shrink-0 ${
                        STATUS_STYLE[t.status] || STATUS_STYLE.open
                      }`}
                    >
                      {t.status}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          {selected && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-extrabold text-brand-700">
                      {selected.ticket_number}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                        STATUS_STYLE[selected.status] || STATUS_STYLE.open
                      }`}
                    >
                      {selected.status_label || selected.status}
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900 mt-1">
                    {selected.subject}
                  </h3>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Assigned HR: <strong>{selected.assigned_hr_name || "HR Desk"}</strong> • Current Handler:{" "}
                    <strong>{selected.current_handler_name || "HR Desk"}</strong>{" "}
                    {selected.target_date ? `• Date: ${selected.target_date}` : ""}
                    {selected.requested_hours ? ` • OT: ${selected.requested_hours}h` : ""}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                {(selected.messages || []).map((m) => (
                  <div
                    key={m.id}
                    className={`p-3 rounded-xl border text-xs ${
                      m.is_transfer_event
                        ? "bg-amber-50/80 border-amber-200 text-amber-950"
                        : "bg-slate-50 border-slate-200 text-slate-800"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-extrabold flex items-center gap-1.5">
                        {m.is_transfer_event ? (
                          <ArrowRightLeft className="w-3.5 h-3.5 text-amber-600" />
                        ) : (
                          <MessageSquare className="w-3.5 h-3.5 text-brand-600" />
                        )}
                        {m.sender_name}{" "}
                        <span className="text-[10px] font-semibold text-slate-500">
                          ({m.sender_role})
                        </span>
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {new Date(m.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap">{m.message}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleReply} className="flex gap-2">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a follow-up note..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300"
                />
                <button
                  type="submit"
                  disabled={sendingReply || !replyText.trim()}
                  className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold inline-flex items-center gap-1 disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" /> Send
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
