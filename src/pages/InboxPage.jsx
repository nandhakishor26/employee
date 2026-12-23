import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, Loader2, Mail, MailCheck, Reply, Send } from "lucide-react";
import { markNotificationsRead, replyOfficialMail } from "../services/api";

export default function InboxPage({
  token,
  notifications = [],
  mails = [],
  unreadCount = 0,
  onNotificationsChange,
}) {
  const navigate = useNavigate();
  const [tab, setTab] = useState("notifications");
  const [busy, setBusy] = useState(false);
  const [mailList, setMailList] = useState(mails);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [sendingMailId, setSendingMailId] = useState(null);

  useEffect(() => {
    setMailList(mails);
  }, [mails]);

  const handleMarkAll = async () => {
    setBusy(true);
    try {
      await markNotificationsRead(token);
      if (onNotificationsChange) onNotificationsChange();
    } catch {
      // ignore
    } finally {
      setBusy(false);
    }
  };

  const handleOpenNotif = async (n) => {
    if (!n.is_read) {
      try {
        await markNotificationsRead(token, n.id);
        if (onNotificationsChange) onNotificationsChange();
      } catch {
        // ignore
      }
    }
    if (n.link_path && n.link_path.startsWith("/")) {
      navigate(n.link_path);
    }
  };

  const handleReplyMail = async (e, mailId) => {
    e.preventDefault();
    const text = String(replyDrafts[mailId] || "").trim();
    if (text.length < 2) return;
    setSendingMailId(mailId);
    try {
      const updatedMail = await replyOfficialMail(token, mailId, text);
      setMailList((prev) => prev.map((m) => (m.id === updatedMail.id ? updatedMail : m)));
      setReplyDrafts((prev) => ({ ...prev, [mailId]: "" }));
      if (onNotificationsChange) onNotificationsChange();
    } catch (err) {
      alert(err.message || "Could not send mail reply.");
    } finally {
      setSendingMailId(null);
    }
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("notifications")}
            className={`px-4 py-2 rounded-xl font-bold inline-flex items-center gap-1.5 transition ${
              tab === "notifications"
                ? "bg-brand-600 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Bell className="w-4 h-4" /> Notifications ({unreadCount} unread)
          </button>
          <button
            type="button"
            onClick={() => setTab("mails")}
            className={`px-4 py-2 rounded-xl font-bold inline-flex items-center gap-1.5 transition ${
              tab === "mails"
                ? "bg-brand-600 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Mail className="w-4 h-4" /> Official Mails ({mailList.length})
          </button>
        </div>

        {tab === "notifications" && unreadCount > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={handleMarkAll}
            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 font-bold text-slate-700 inline-flex items-center gap-1.5"
          >
            <CheckCheck className="w-4 h-4 text-emerald-600" />
            Mark All as Read
          </button>
        )}
      </div>

      {tab === "notifications" ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-card divide-y divide-slate-100">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-slate-400">
              No portal notifications yet.
            </div>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => handleOpenNotif(n)}
                className={`w-full text-left p-4 flex items-start justify-between gap-3 hover:bg-slate-50 transition ${
                  n.is_read ? "" : "bg-indigo-50/40"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {!n.is_read && (
                      <span className="w-2 h-2 rounded-full bg-brand-600 shrink-0" />
                    )}
                    <span className="font-extrabold text-slate-900">{n.title}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-bold uppercase">
                      {n.notif_type}
                    </span>
                  </div>
                  <p className="text-slate-600">{n.message}</p>
                </div>
                <span className="text-[10px] text-slate-400 whitespace-nowrap shrink-0">
                  {new Date(n.created_at).toLocaleString()}
                </span>
              </button>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {mailList.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-8 text-center text-slate-400">
              No official email dispatches recorded yet.
            </div>
          ) : (
            mailList.map((m) => (
              <div
                key={m.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-card p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                    <MailCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    {m.subject}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {m.category && (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold uppercase">
                        {String(m.category).replace(/_/g, " ")}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase">
                      {m.status}
                    </span>
                  </div>
                </div>
                <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-2">
                  <span>
                    From: <span className="font-mono font-semibold">{m.sender_email}</span>
                  </span>
                  <span>→</span>
                  <span>
                    To: <span className="font-mono font-semibold">{m.recipient_email}</span>
                    {m.recipient_name ? ` (${m.recipient_name} • ${m.recipient_code || ""})` : ""}
                  </span>
                  <span>• {new Date(m.created_at).toLocaleString()}</span>
                </div>
                <div className="text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-200 whitespace-pre-wrap leading-relaxed">
                  {m.body || m.body_preview}
                </div>

                {/* Reply Conversation Thread */}
                {(m.replies || []).length > 0 && (
                  <div className="pl-3 sm:pl-5 border-l-2 border-brand-200 space-y-2">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Mail Thread Replies ({m.replies.length})
                    </div>
                    {m.replies.map((r) => (
                      <div
                        key={r.id}
                        className="p-3 rounded-xl bg-indigo-50/40 border border-indigo-100 space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-slate-900 inline-flex items-center gap-1">
                            <Reply className="w-3 h-3 text-brand-600" />
                            {r.sender_name} ({r.sender_role}) •{" "}
                            <span className="font-mono text-slate-500">{r.sender_email}</span>
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(r.created_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-slate-700 whitespace-pre-wrap">{r.body}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Inline Reply Form */}
                <form onSubmit={(e) => handleReplyMail(e, m.id)} className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={replyDrafts[m.id] || ""}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [m.id]: e.target.value }))
                    }
                    placeholder="Write an official reply to HR / sender..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingMailId === m.id || !(replyDrafts[m.id] || "").trim()}
                    className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {sendingMailId === m.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    Reply
                  </button>
                </form>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
