import React, { useEffect, useState } from "react";
import {
  Check,
  Clock,
  ClipboardList,
  Loader2,
  MessageSquare,
  Users,
  X,
} from "lucide-react";
import { managerFetchWorkspace, managerReviewLeave } from "../services/api";

export default function ManagerPanelPage({ token }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reviewModal, setReviewModal] = useState(null);
  const [decision, setDecision] = useState("approved");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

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
  const attToday = data?.team_attendance_today || [];
  const workLogs = data?.team_work_logs || [];
  const pendingForManager = leaveReviews.filter((l) => l.workflow_stage === "manager_review");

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
          <div className="text-slate-500 font-semibold">Recent Work Updates</div>
          <div className="text-2xl font-extrabold text-brand-600 mt-1">{workLogs.length}</div>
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
        <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-brand-600" /> Team Daily Work Logs
        </h3>
        <div className="grid sm:grid-cols-2 gap-3">
          {workLogs.slice(0, 8).map((w) => (
            <div key={w.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">{w.employee_name}</span>
                <span className="text-[10px] font-bold uppercase text-indigo-700">{w.status}</span>
              </div>
              <div className="font-semibold text-slate-800 mt-0.5">{w.title}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {w.date} • {w.hours_spent} hrs
              </div>
            </div>
          ))}
        </div>
      </div>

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
