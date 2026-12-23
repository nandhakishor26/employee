import React, { useEffect, useState } from "react";
import {
  Check,
  Clock,
  ClipboardList,
  LifeBuoy,
  Loader2,
  MessageSquare,
  Users,
  X,
} from "lucide-react";
import { decideTicket, managerFetchWorkspace, managerReviewLeave } from "../services/api";

export default function ManagerPanelPage({ token, onOpenWorkHub }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reviewModal, setReviewModal] = useState(null);
  const [decision, setDecision] = useState("approved");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [ticketModal, setTicketModal] = useState(null);
  const [ticketDecision, setTicketDecision] = useState("approved");
  const [ticketNote, setTicketNote] = useState("");
  const [savingTicket, setSavingTicket] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await managerFetchWorkspace(token);
      setData(res);
    } catch (err) {
      alert(err.message || "Could not load manager workspace.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [token]);

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewModal) return;
    setSubmitting(true);
    try {
      const updated = await managerReviewLeave(token, reviewModal.id, decision, comment);
      setData((prev) => ({
        ...prev,
        leave_reviews: (prev?.leave_reviews || []).map((l) =>
          l.id === updated.id ? updated : l
        ),
      }));
      setReviewModal(null);
      setComment("");
    } catch (err) {
      alert(err.message || "Could not submit review.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-brand-600" />
      </div>
    );
  }

  const team = data?.team || [];
  const leaveReviews = data?.leave_reviews || [];
  const tickets = data?.tickets || [];
  const attToday = data?.team_attendance_today || [];
  const workLogs = data?.team_work_logs || [];
  const pendingForManager = leaveReviews.filter((l) => l.workflow_stage === "manager_review");

  const handleSubmitTicketReview = async (e) => {
    e.preventDefault();
    if (!ticketModal) return;
    setSavingTicket(true);
    try {
      const updated = await decideTicket(token, ticketModal.id, {
        status: ticketDecision,
        note: ticketNote,
      });
      setData((prev) => ({
        ...prev,
        tickets: (prev?.tickets || []).map((t) => (t.id === updated.id ? updated : t)),
      }));
      setTicketModal(null);
      setTicketNote("");
    } catch (err) {
      alert(err.message || "Could not update ticket recommendation.");
    } finally {
      setSavingTicket(false);
    }
  };

  return (
    <div className="space-y-6 text-xs">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card">
          <div className="text-slate-500 font-semibold">Team Members</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{team.length}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card">
          <div className="text-slate-500 font-semibold">Pending My Review</div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1">
            {pendingForManager.length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card">
          <div className="text-slate-500 font-semibold">Team Clocked In Today</div>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1">{attToday.length}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card">
          <div className="text-slate-500 font-semibold">Transferred Tickets</div>
          <div className="text-2xl font-extrabold text-brand-600 mt-1">{tickets.length}</div>
        </div>
      </div>

      {/* Transferred / Team Tickets */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <LifeBuoy className="w-4 h-4 text-brand-600" />
              Team &amp; HR-Transferred Support Tickets ({tickets.length})
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Review tickets transferred by HR to you (TL / Deputy Manager / Manager / HOD) and send back your recommendation.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                <th className="py-3 px-4">Ticket &amp; Employee</th>
                <th className="py-3 px-4">Subject &amp; Category</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Lead Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tickets.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400">
                    No team tickets assigned right now.
                  </td>
                </tr>
              ) : (
                tickets.map((t) => (
                  <tr key={t.id}>
                    <td className="py-3 px-4">
                      <div className="font-mono font-extrabold text-brand-700">{t.ticket_number}</div>
                      <div className="font-bold text-slate-900">{t.employee_name}</div>
                      <div className="text-[11px] text-slate-400">{t.employee_code}</div>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-bold text-slate-900">{t.subject}</div>
                      <div className="text-[11px] text-slate-500">{t.category_label}</div>
                      <div className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">{t.description}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold uppercase text-[10px]">
                        {t.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                      {(t.status === "transferred" || t.status === "open" || t.status === "in_review") && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setTicketModal(t);
                              setTicketDecision("approved");
                              setTicketNote("Verified & recommended approval by reporting lead.");
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[11px]"
                          >
                            Recommend OK
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setTicketModal(t);
                              setTicketDecision("rejected");
                              setTicketNote("");
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold text-[11px]"
                          >
                            Decline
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

      {/* Leaves Assigned by HR for Manager Recommendation */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-brand-600" />
              Team Leave Requests (HR Routed for Manager Comment)
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Approve or reject with your comment; HR makes the final decision on leave grant.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Type &amp; Dates</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Workflow Stage</th>
                <th className="py-3 px-4 text-right">Manager Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leaveReviews.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    No team leave requests currently assigned.
                  </td>
                </tr>
              ) : (
                leaveReviews.map((l) => (
                  <tr key={l.id}>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{l.employee_name}</div>
                      <div className="text-[11px] text-slate-400">
                        {l.employee_code} • {l.employee_position || l.department}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold capitalize">
                        {l.leave_type} ({l.days_count}d)
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {l.start_date} → {l.end_date}
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-xs text-slate-600">{l.reason}</td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-indigo-700">{l.workflow_stage_label}</div>
                      {l.manager_comment && (
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Note ({l.manager_decision}): {l.manager_comment}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {l.workflow_stage === "manager_review" ? (
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setReviewModal(l);
                              setDecision("approved");
                              setComment("Approved from team workload perspective.");
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReviewModal(l);
                              setDecision("rejected");
                              setComment("");
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold inline-flex items-center gap-1"
                          >
                            <X className="w-3 h-3" /> Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] font-bold uppercase text-slate-400">
                          {l.status}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Team Members & Today Attendance */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-brand-600" /> My Team Directory
          </h3>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {team.map((m) => (
              <div
                key={m.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between"
              >
                <div>
                  <div className="font-bold text-slate-900">
                    {m.full_name}{" "}
                    <span className="font-mono text-brand-700">({m.employee_code})</span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {m.position_label} • {m.designation}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 font-bold text-[10px] text-slate-600">
                  {m.work_mode_label}
                </span>
              </div>
            ))}
            {team.length === 0 && <p className="text-slate-400">No direct reports assigned yet.</p>}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-600" /> Team Attendance Today &amp; Logs
          </h3>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {attToday.map((a) => (
              <div
                key={a.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between"
              >
                <div>
                  <div className="font-bold text-slate-900">{a.employee_name}</div>
                  <div className="text-[11px] text-slate-500">
                    In: {a.check_in_at ? new Date(a.check_in_at).toLocaleTimeString() : "—"} • Break:{" "}
                    {a.total_break_minutes || 0}m
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold text-[10px] uppercase">
                  {a.is_on_break ? "On Break" : a.status_label || a.status}
                </span>
              </div>
            ))}
            {attToday.length === 0 && (
              <p className="text-slate-400">No team check-ins recorded today yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Team Work Logs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-brand-600" /> Team Work Reports &amp; Verification
          </h3>
          {onOpenWorkHub && (
            <button
              type="button"
              onClick={onOpenWorkHub}
              className="px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-[11px]"
            >
              Assign Work &amp; Verify Reports →
            </button>
          )}
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          {workLogs.slice(0, 8).map((w) => (
            <div key={w.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900">{w.employee_name}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    w.verification_status === "verified"
                      ? "bg-emerald-50 text-emerald-700"
                      : w.verification_status === "needs_revision" || w.verification_status === "rejected"
                      ? "bg-rose-50 text-rose-700"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {w.verification_status_label || w.verification_status || w.status}
                </span>
              </div>
              <div className="font-semibold text-slate-800">{w.title}</div>
              <div className="text-[11px] text-slate-500 flex flex-wrap gap-2">
                {w.report_code && <span className="font-mono text-brand-700">{w.report_code}</span>}
                {w.assignment_task_code && <span className="font-mono">{w.assignment_task_code}</span>}
                <span>
                  {w.date} • {w.hours_spent} hrs
                </span>
                {w.attachments?.length > 0 && <span>• {w.attachments.length} attachment(s)</span>}
              </div>
            </div>
          ))}
          {workLogs.length === 0 && (
            <p className="text-slate-400">No team work reports submitted yet.</p>
          )}
        </div>
      </div>

      {ticketModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm overflow-y-auto p-4 flex items-start sm:items-center justify-center">
          <form
            onSubmit={handleSubmitTicketReview}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 my-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Lead Ticket Review ({ticketModal.ticket_number})
              </h3>
              <button
                type="button"
                onClick={() => setTicketModal(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="font-bold text-slate-900">{ticketModal.subject}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {ticketModal.employee_name} • {ticketModal.category_label}
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Review Note for HR *</label>
              <textarea
                rows={3}
                required
                value={ticketNote}
                onChange={(e) => setTicketNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTicketModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingTicket}
                className={`px-4 py-2 rounded-xl text-white font-bold ${
                  ticketDecision === "approved" ? "bg-emerald-600" : "bg-rose-600"
                }`}
              >
                {savingTicket ? "Submitting..." : `Submit (${ticketDecision.toUpperCase()})`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Manager Comment Modal */}
      {reviewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm overflow-y-auto p-4 flex items-start sm:items-center justify-center">
          <form
            onSubmit={handleSubmitReview}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 my-auto max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Manager Leave Recommendation ({decision.toUpperCase()})
              </h3>
              <button
                type="button"
                onClick={() => setReviewModal(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="font-bold text-slate-900">{reviewModal.employee_name}</div>
              <div className="text-[11px] text-slate-600">
                {reviewModal.leave_type} • {reviewModal.start_date} → {reviewModal.end_date} (
                {reviewModal.days_count} days)
              </div>
              <div className="text-[11px] text-slate-500 mt-1">{reviewModal.reason}</div>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Manager Review Comment (Required for HR) *
              </label>
              <textarea
                rows={3}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Explain project coverage or why leave is approved/rejected..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={`px-4 py-2 rounded-xl text-white font-bold ${
                  decision === "approved" ? "bg-emerald-600" : "bg-rose-600"
                }`}
              >
                {submitting ? "Submitting..." : `Send ${decision.toUpperCase()} Note to HR`}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
