import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  BadgeCheck,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Download,
  Edit3,
  Eye,
  File,
  FileImage,
  FileSpreadsheet,
  FileText,
  Flag,
  Layers,
  Loader2,
  Paperclip,
  Play,
  Plus,
  Presentation,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
  createWorkAssignment,
  createWorkLog,
  fetchWorkAttachmentBlob,
  fetchWorkHub,
  updateWorkAssignmentStatus,
  updateWorkLog,
  uploadWorkLogAttachments,
  verifyWorkAttachment,
  verifyWorkLog,
} from "../services/api";

const ALLOWED_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp",
  ".pdf",
  ".doc", ".docx", ".odt", ".rtf",
  ".ppt", ".pptx", ".odp",
  ".xls", ".xlsx", ".csv", ".ods",
  ".txt", ".md", ".json", ".zip",
]);
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_ATTACHMENTS = 10;
const SINGLE_REQUEST_FILE_CAP = 11 * 1024 * 1024;

const PRIORITY_BADGE = {
  critical: "bg-rose-50 text-rose-700 border-rose-200",
  high: "bg-amber-50 text-amber-800 border-amber-200",
  medium: "bg-indigo-50 text-indigo-700 border-indigo-200",
  low: "bg-slate-100 text-slate-600 border-slate-200",
};

const ASSIGN_STATUS_BADGE = {
  assigned: "bg-slate-100 text-slate-700 border-slate-300",
  in_progress: "bg-sky-50 text-sky-700 border-sky-200",
  submitted: "bg-amber-50 text-amber-800 border-amber-200",
  changes_requested: "bg-rose-50 text-rose-700 border-rose-200",
  verified: "bg-emerald-50 text-emerald-700 border-emerald-200",
  blocked: "bg-rose-100 text-rose-800 border-rose-300",
};

const VERIFY_BADGE = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  verified: "bg-emerald-50 text-emerald-700 border-emerald-200",
  needs_revision: "bg-rose-50 text-rose-700 border-rose-200",
  rejected: "bg-rose-100 text-rose-800 border-rose-300",
  flagged: "bg-rose-100 text-rose-800 border-rose-300",
};

const FILE_KIND_META = {
  image: { label: "IMAGE", cls: "bg-sky-50 text-sky-700 border-sky-200", Icon: FileImage },
  pdf: { label: "PDF", cls: "bg-rose-50 text-rose-700 border-rose-200", Icon: FileText },
  word: { label: "WORD", cls: "bg-indigo-50 text-indigo-700 border-indigo-200", Icon: FileText },
  ppt: { label: "PPT", cls: "bg-amber-50 text-amber-800 border-amber-200", Icon: Presentation },
  excel: { label: "SHEET", cls: "bg-emerald-50 text-emerald-700 border-emerald-200", Icon: FileSpreadsheet },
  other: { label: "DOC", cls: "bg-slate-100 text-slate-700 border-slate-200", Icon: File },
};

function formatBytes(bytes) {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function getExt(name = "") {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx).toLowerCase() : "";
}

function classifyClientKind(name = "") {
  const ext = getExt(name);
  if ([".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp"].includes(ext)) return "image";
  if (ext === ".pdf") return "pdf";
  if ([".doc", ".docx", ".odt", ".rtf"].includes(ext)) return "word";
  if ([".ppt", ".pptx", ".odp"].includes(ext)) return "ppt";
  if ([".xls", ".xlsx", ".csv", ".ods"].includes(ext)) return "excel";
  return "other";
}

function parseDeliverableLines(text = "") {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-*•\d.)]+\s*/, "").trim())
    .filter(Boolean);
}

export default function WorkLogsPage({ token, profile, onWorkspaceSync }) {
  const [hub, setHub] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [banner, setBanner] = useState(null); // { type: 'success'|'error', text }

  const canAssign = Boolean(hub?.can_assign);

  // Primary navigation tabs inside Work Hub
  const [activeTab, setActiveTab] = useState("my_work"); // my_work | compose | team_desk
  const [teamSubTab, setTeamSubTab] = useState("verify_queue"); // verify_queue | assignments_board

  // Filters
  const [myTaskFilter, setMyTaskFilter] = useState("all");
  const [myTaskSearch, setMyTaskSearch] = useState("");
  const [teamVerifyFilter, setTeamVerifyFilter] = useState("pending");
  const [teamEmployeeFilter, setTeamEmployeeFilter] = useState("all");
  const [teamAssignFilter, setTeamAssignFilter] = useState("all");
  const [teamSearch, setTeamSearch] = useState("");

  // Selected Report for detail inspection
  const [selectedReportId, setSelectedReportId] = useState(null);

  // Assignment modal (TL / Deputy Manager / Manager)
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignSaving, setAssignSaving] = useState(false);
  const [assignTargetIds, setAssignTargetIds] = useState([]);
  const [assignEmpSearch, setAssignEmpSearch] = useState("");
  const [assignForm, setAssignForm] = useState({
    title: "",
    category: "operations",
    priority: "medium",
    due_date: "",
    estimated_hours: "4.0",
    description: "",
    deliverable_expectations: "",
  });

  // Blocker modal for employee assignment
  const [blockerModalTask, setBlockerModalTask] = useState(null);
  const [blockerReason, setBlockerReason] = useState("");
  const [updatingTaskId, setUpdatingTaskId] = useState(null);

  // Structured Work Report Builder state
  const [editingReportId, setEditingReportId] = useState(null);
  const [reportForm, setReportForm] = useState({
    assignment_id: "",
    work_type: "operations",
    title: "",
    date: new Date().toISOString().slice(0, 10),
    hours_spent: "2.00",
    completion_percent: 100,
    status: "completed",
    description: "",
    challenges_blockers: "",
    next_steps: "",
  });
  const [deliverableItems, setDeliverableItems] = useState([""]);
  const [queuedFiles, setQueuedFiles] = useState([]); // [{ id, file, kind, previewUrl }]
  const [dragActive, setDragActive] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);

  // Supervisor Verification state
  const [verifyDraft, setVerifyDraft] = useState({
    decision: "verified",
    verification_note: "",
    verification_rating: 5,
    verify_all_attachments: true,
  });
  const [verifyingReport, setVerifyingReport] = useState(false);
  const [attachmentActionBusy, setAttachmentActionBusy] = useState(null);
  const [flagModalAtt, setFlagModalAtt] = useState(null);
  const [flagNote, setFlagNote] = useState("");

  // Secure Document Preview Lightbox
  const [previewModal, setPreviewModal] = useState(null); // { attachment, url, contentType }
  const [previewLoadingId, setPreviewLoadingId] = useState(null);

  const notifyBanner = (type, text) => {
    setBanner({ type, text });
  };

  const loadHub = async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await fetchWorkHub(token);
      setHub(data);
      if (data.can_assign && !silent && activeTab === "my_work") {
        // Keep my_work if they have pending assigned work, else default nicely
        const pendingMine = (data.assigned_to_me || []).filter((t) =>
          ["assigned", "in_progress", "changes_requested"].includes(t.status)
        ).length;
        const pendingTeam = (data.team_work_logs || []).filter(
          (l) => l.verification_status === "pending"
        ).length;
        if (pendingTeam > 0 && pendingMine === 0) {
          setActiveTab("team_desk");
        }
      }
    } catch (err) {
      notifyBanner("error", err.message || "Could not load work hub.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadHub(false);
  }, [token]);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      queuedFiles.forEach((q) => {
        if (q.previewUrl) URL.revokeObjectURL(q.previewUrl);
      });
      if (previewModal?.url) URL.revokeObjectURL(previewModal.url);
    };
  }, []);

  const myAssignments = hub?.assigned_works || [];
  const myReports = hub?.work_logs || [];
  const assignableEmployees = hub?.assignable_employees || [];
  const teamAssignments = hub?.team_assignments || [];
  const teamReports = hub?.team_work_logs || [];
  const choices = hub?.choices || {
    assignment_categories: [
      { value: "operations", label: "Operations & Execution" },
      { value: "engineering", label: "Engineering & Development" },
      { value: "catalog", label: "Catalog & Merchandising" },
      { value: "support", label: "Support & Escalations" },
      { value: "analytics", label: "Data & Analytics" },
      { value: "compliance", label: "Compliance & Audit" },
      { value: "documentation", label: "Documentation & Reporting" },
      { value: "other", label: "Other Operational Task" },
    ],
    priorities: [
      { value: "low", label: "Low" },
      { value: "medium", label: "Medium" },
      { value: "high", label: "High" },
      { value: "critical", label: "Critical" },
    ],
    work_types: [
      { value: "implementation", label: "Implementation & Build" },
      { value: "operations", label: "Operations & Execution" },
      { value: "qa_verification", label: "Testing & QA Verification" },
      { value: "coordination", label: "Client / Vendor Coordination" },
      { value: "documentation", label: "Documentation & Presentation" },
      { value: "analytics_audit", label: "Data Analysis & Audit" },
      { value: "incident_fix", label: "Bug Fix / Incident Resolution" },
      { value: "review_planning", label: "Review & Planning" },
    ],
  };

  // KPIs
  const kpis = useMemo(() => {
    const pendingStart = myAssignments.filter((a) => a.status === "assigned").length;
    const workingOnIt = myAssignments.filter((a) => a.status === "in_progress").length;
    const myPendingVerify = myReports.filter((r) => r.verification_status === "pending").length;
    const myVerified = myReports.filter((r) => r.verification_status === "verified").length;

    const teamActive = teamAssignments.filter((a) =>
      ["assigned", "in_progress", "submitted", "changes_requested", "blocked"].includes(a.status)
    ).length;
    const teamWorking = teamAssignments.filter((a) => a.status === "in_progress").length;
    const teamPendingVerify = teamReports.filter((r) => r.verification_status === "pending").length;
    const teamVerified = teamReports.filter((r) => r.verification_status === "verified").length;

    return {
      pendingStart,
      workingOnIt,
      myPendingVerify,
      myVerified,
      teamActive,
      teamWorking,
      teamPendingVerify,
      teamVerified,
    };
  }, [myAssignments, myReports, teamAssignments, teamReports]);

  const filteredMyAssignments = useMemo(() => {
    const q = myTaskSearch.trim().toLowerCase();
    return myAssignments.filter((t) => {
      if (myTaskFilter !== "all" && t.status !== myTaskFilter) return false;
      if (q) {
        const hay = `${t.task_code} ${t.title} ${t.description} ${t.assigned_by_name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [myAssignments, myTaskFilter, myTaskSearch]);

  const filteredTeamReports = useMemo(() => {
    const q = teamSearch.trim().toLowerCase();
    return teamReports.filter((r) => {
      if (teamVerifyFilter !== "all" && r.verification_status !== teamVerifyFilter) return false;
      if (teamEmployeeFilter !== "all" && String(r.employee) !== String(teamEmployeeFilter)) {
        return false;
      }
      if (q) {
        const hay = `${r.report_code || ""} ${r.title} ${r.employee_name} ${r.employee_code} ${
          r.assignment_task_code || ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [teamReports, teamVerifyFilter, teamEmployeeFilter, teamSearch]);

  const filteredTeamAssignments = useMemo(() => {
    const q = teamSearch.trim().toLowerCase();
    return teamAssignments.filter((a) => {
      if (teamAssignFilter !== "all" && a.status !== teamAssignFilter) return false;
      if (teamEmployeeFilter !== "all" && String(a.assigned_to) !== String(teamEmployeeFilter)) {
        return false;
      }
      if (q) {
        const hay = `${a.task_code} ${a.title} ${a.assigned_to_name} ${a.assigned_to_code}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [teamAssignments, teamAssignFilter, teamEmployeeFilter, teamSearch]);

  const selectedAssignmentForReport = useMemo(
    () => myAssignments.find((a) => String(a.id) === String(reportForm.assignment_id)) || null,
    [myAssignments, reportForm.assignment_id]
  );

  // Sync selected report object strictly within the active tab's report pool
  const activeInspectReport = useMemo(() => {
    const pool = activeTab === "team_desk" ? teamReports : myReports;
    if (selectedReportId) {
      const found = pool.find((r) => r.id === selectedReportId);
      if (found) return found;
    }
    return pool[0] || null;
  }, [activeTab, teamReports, myReports, selectedReportId]);

  const isSelectedReportSupervisor = useMemo(() => {
    if (!activeInspectReport || !canAssign) return false;
    return activeInspectReport.employee !== profile?.id || Boolean(profile?.is_high_level);
  }, [activeInspectReport, canAssign, profile]);

  // Actions
  const handleStartAssignedWork = async (task) => {
    setUpdatingTaskId(task.id);
    try {
      const updated = await updateWorkAssignmentStatus(token, task.id, { action: "start_work" });
      setHub((prev) => ({
        ...prev,
        assigned_works: (prev?.assigned_works || []).map((a) =>
          a.id === updated.id ? updated : a
        ),
      }));
      notifyBanner(
        "success",
        `Marked ${updated.task_code} as "Working On It". You can now submit structured work reports for this task.`
      );
      if (onWorkspaceSync) onWorkspaceSync();
    } catch (err) {
      notifyBanner("error", err.message || "Could not start work.");
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const handleConfirmBlocker = async (e) => {
    e.preventDefault();
    if (!blockerModalTask) return;
    setUpdatingTaskId(blockerModalTask.id);
    try {
      const updated = await updateWorkAssignmentStatus(token, blockerModalTask.id, {
        action: "blocked",
        note: blockerReason.trim(),
      });
      setHub((prev) => ({
        ...prev,
        assigned_works: (prev?.assigned_works || []).map((a) =>
          a.id === updated.id ? updated : a
        ),
      }));
      setBlockerModalTask(null);
      setBlockerReason("");
      notifyBanner("success", `Updated ${updated.task_code} status to Blocked.`);
    } catch (err) {
      notifyBanner("error", err.message || "Failed to update blocker.");
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const openReportComposerForTask = (task) => {
    setEditingReportId(null);
    setReportForm((prev) => ({
      ...prev,
      assignment_id: String(task.id),
      title: task.title || prev.title,
      work_type:
        task.category === "engineering"
          ? "implementation"
          : task.category === "documentation"
          ? "documentation"
          : task.category === "analytics"
          ? "analytics_audit"
          : "operations",
      status: "completed",
      completion_percent: 100,
    }));
    setActiveTab("compose");
  };

  const openEditReport = (report) => {
    setEditingReportId(report.id);
    const lines = parseDeliverableLines(report.key_deliverables);
    setDeliverableItems(lines.length > 0 ? lines : [""]);
    setReportForm({
      assignment_id: report.assignment ? String(report.assignment) : "",
      work_type: report.work_type || "operations",
      title: report.title || "",
      date: report.date || new Date().toISOString().slice(0, 10),
      hours_spent: String(report.hours_spent || "2.00"),
      completion_percent: Number(report.completion_percent ?? 100),
      status: report.status || "completed",
      description: report.description || "",
      challenges_blockers: report.challenges_blockers || "",
      next_steps: report.next_steps || "",
    });
    setQueuedFiles([]);
    setActiveTab("compose");
  };

  const handleSelectAssignmentInComposer = (val) => {
    const task = myAssignments.find((a) => String(a.id) === String(val));
    setReportForm((prev) => ({
      ...prev,
      assignment_id: val,
      title: !prev.title || myAssignments.some((a) => a.title === prev.title)
        ? task?.title || ""
        : prev.title,
    }));
  };

  const addFilesToQueue = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;
    const next = [...queuedFiles];
    const errors = [];

    for (const file of incoming) {
      if (next.length >= MAX_ATTACHMENTS) {
        errors.push(`Maximum ${MAX_ATTACHMENTS} files allowed per report.`);
        break;
      }
      const ext = getExt(file.name);
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        errors.push(
          `Blocked '${file.name}': only Images, PDF, Word, PPT, Excel/CSV, TXT/MD/JSON/ZIP are allowed.`
        );
        continue;
      }
      if (file.size <= 0) {
        errors.push(`'${file.name}' is empty (0 bytes).`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        errors.push(`'${file.name}' exceeds the 10 MB per-file limit.`);
        continue;
      }
      const kind = classifyClientKind(file.name);
      const previewUrl = kind === "image" ? URL.createObjectURL(file) : "";
      next.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        kind,
        previewUrl,
      });
    }

    setQueuedFiles(next);
    if (errors.length) {
      notifyBanner("error", errors.join(" "));
    }
  };

  const removeQueuedFile = (id) => {
    setQueuedFiles((prev) => {
      const target = prev.find((q) => q.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((q) => q.id !== id);
    });
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (
      selectedAssignmentForReport &&
      selectedAssignmentForReport.status === "assigned"
    ) {
      notifyBanner(
        "error",
        `Please click "Mark Working On It" on ${selectedAssignmentForReport.task_code} before submitting a work report.`
      );
      return;
    }
    if (!reportForm.title.trim()) {
      notifyBanner("error", "Please enter a clear Work Report Title.");
      return;
    }
    if (reportForm.description.trim().length < 15) {
      notifyBanner(
        "error",
        "Please write a clear, detailed Executive Summary (at least 15 characters) explaining the work performed."
      );
      return;
    }

    const formattedDeliverables = deliverableItems
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item, idx) => `${idx + 1}. ${item}`)
      .join("\n");

    setSubmittingReport(true);
    try {
      // Split attachments if total size exceeds SINGLE_REQUEST_FILE_CAP to stay under 15 MB HTTP body cap
      const firstBatch = [];
      const overflowBatch = [];
      let runningBytes = 0;
      for (const q of queuedFiles) {
        if (runningBytes + q.file.size <= SINGLE_REQUEST_FILE_CAP) {
          firstBatch.push(q.file);
          runningBytes += q.file.size;
        } else {
          overflowBatch.push(q.file);
        }
      }

      const fd = new FormData();
      if (reportForm.assignment_id) fd.append("assignment_id", reportForm.assignment_id);
      fd.append("work_type", reportForm.work_type);
      fd.append("title", reportForm.title.trim());
      fd.append("date", reportForm.date);
      fd.append("hours_spent", reportForm.hours_spent || "1.00");
      fd.append("completion_percent", String(reportForm.completion_percent ?? 100));
      fd.append("status", reportForm.status);
      fd.append("description", reportForm.description.trim());
      fd.append("key_deliverables", formattedDeliverables);
      fd.append("challenges_blockers", reportForm.challenges_blockers.trim());
      fd.append("next_steps", reportForm.next_steps.trim());
      for (const f of firstBatch) {
        fd.append("attachments", f);
      }

      let res;
      if (editingReportId) {
        res = await updateWorkLog(token, editingReportId, fd);
      } else {
        res = await createWorkLog(token, fd);
      }

      let savedLog = res.work_log;
      if (overflowBatch.length > 0 && savedLog?.id) {
        for (const extraFile of overflowBatch) {
          const upRes = await uploadWorkLogAttachments(token, savedLog.id, [extraFile]);
          if (upRes.work_log) savedLog = upRes.work_log;
        }
      }

      queuedFiles.forEach((q) => {
        if (q.previewUrl) URL.revokeObjectURL(q.previewUrl);
      });
      setQueuedFiles([]);
      setEditingReportId(null);
      setDeliverableItems([""]);
      setReportForm({
        assignment_id: "",
        work_type: "operations",
        title: "",
        date: new Date().toISOString().slice(0, 10),
        hours_spent: "2.00",
        completion_percent: 100,
        status: "completed",
        description: "",
        challenges_blockers: "",
        next_steps: "",
      });

      await loadHub(true);
      if (savedLog?.id) setSelectedReportId(savedLog.id);
      setActiveTab("my_work");
      notifyBanner(
        "success",
        `Work report ${savedLog?.report_code || ""} submitted with ${
          savedLog?.attachments?.length || 0
        } verified attachment(s) and queued for supervisor verification.`
      );
      if (onWorkspaceSync) onWorkspaceSync();
    } catch (err) {
      notifyBanner("error", err.message || "Failed to submit work report.");
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleAssignWorkSubmit = async (e) => {
    e.preventDefault();
    if (assignTargetIds.length === 0) {
      notifyBanner("error", "Please select at least one employee to assign this work.");
      return;
    }
    setAssignSaving(true);
    try {
      const res = await createWorkAssignment(token, {
        assigned_to_ids: assignTargetIds,
        title: assignForm.title.trim(),
        category: assignForm.category,
        priority: assignForm.priority,
        due_date: assignForm.due_date || null,
        estimated_hours: assignForm.estimated_hours || null,
        description: assignForm.description.trim(),
        deliverable_expectations: assignForm.deliverable_expectations.trim(),
      });
      setAssignModalOpen(false);
      setAssignTargetIds([]);
      setAssignForm({
        title: "",
        category: "operations",
        priority: "medium",
        due_date: "",
        estimated_hours: "4.0",
        description: "",
        deliverable_expectations: "",
      });
      await loadHub(true);
      setActiveTab("team_desk");
      setTeamSubTab("assignments_board");
      notifyBanner(
        "success",
        `Assigned "${res.assignment?.title}" to ${res.assignments?.length || 1} employee(s).`
      );
    } catch (err) {
      notifyBanner("error", err.message || "Failed to assign work.");
    } finally {
      setAssignSaving(false);
    }
  };

  const handleVerifyReportSubmit = async (decisionOverride = null) => {
    if (!activeInspectReport) return;
    const dec = decisionOverride || verifyDraft.decision;
    if (
      (dec === "needs_revision" || dec === "rejected") &&
      verifyDraft.verification_note.trim().length < 3
    ) {
      notifyBanner(
        "error",
        "Please enter clear verification remarks before requesting revision or rejecting."
      );
      return;
    }
    setVerifyingReport(true);
    try {
      const res = await verifyWorkLog(token, activeInspectReport.id, {
        decision: dec,
        verification_note: verifyDraft.verification_note.trim(),
        verification_rating: dec === "verified" ? verifyDraft.verification_rating : null,
        verify_all_attachments: verifyDraft.verify_all_attachments,
      });
      await loadHub(true);
      if (res.work_log?.id) setSelectedReportId(res.work_log.id);
      setVerifyDraft({
        decision: "verified",
        verification_note: "",
        verification_rating: 5,
        verify_all_attachments: true,
      });
      notifyBanner(
        "success",
        `Report ${activeInspectReport.report_code || ""} marked as ${dec.replace("_", " ").toUpperCase()}.`
      );
    } catch (err) {
      notifyBanner("error", err.message || "Verification failed.");
    } finally {
      setVerifyingReport(false);
    }
  };

  const handleVerifyAttachment = async (att, decision, note = "") => {
    setAttachmentActionBusy(att.id);
    try {
      await verifyWorkAttachment(token, att.id, {
        decision,
        verification_note: note,
      });
      await loadHub(true);
      setFlagModalAtt(null);
      setFlagNote("");
      notifyBanner(
        "success",
        `Document "${att.original_name}" marked ${decision.toUpperCase()}.`
      );
    } catch (err) {
      notifyBanner("error", err.message || "Could not verify document.");
    } finally {
      setAttachmentActionBusy(null);
    }
  };

  const handlePreviewOrDownload = async (att, downloadOnly = false) => {
    setPreviewLoadingId(att.id);
    try {
      const canInline = !downloadOnly && (att.file_kind === "image" || att.file_kind === "pdf");
      const { url, contentType } = await fetchWorkAttachmentBlob(token, att.id, canInline);
      if (!canInline) {
        const a = document.createElement("a");
        a.href = url;
        a.download = att.original_name || "document";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      } else {
        if (previewModal?.url) URL.revokeObjectURL(previewModal.url);
        setPreviewModal({ attachment: att, url, contentType });
      }
    } catch (err) {
      notifyBanner("error", err.message || "Could not open attachment.");
    } finally {
      setPreviewLoadingId(null);
    }
  };

  const handleUploadMoreAttachmentsToExisting = async (reportId, files) => {
    const valid = Array.from(files || []);
    if (!valid.length) return;
    try {
      for (const f of valid) {
        const ext = getExt(f.name);
        if (!ALLOWED_EXTENSIONS.has(ext)) {
          throw new Error(`Unsupported file format for '${f.name}'.`);
        }
        if (f.size > MAX_FILE_BYTES) {
          throw new Error(`'${f.name}' exceeds 10 MB limit.`);
        }
      }
      for (const f of valid) {
        await uploadWorkLogAttachments(token, reportId, [f]);
      }
      await loadHub(true);
      notifyBanner("success", `Uploaded ${valid.length} additional document(s).`);
    } catch (err) {
      notifyBanner("error", err.message || "Failed to upload additional documents.");
    }
  };

  if (loading && !hub) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
        <p className="text-xs font-semibold">Loading Enterprise Work Hub...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 text-xs">
      {/* Banner Notification */}
      {banner && (
        <div
          className={`rounded-2xl border px-4 py-3 flex items-start justify-between gap-3 ${
            banner.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {banner.type === "error" ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            )}
            <span className="font-semibold leading-relaxed">{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="p-1 rounded-lg hover:bg-black/5 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Enterprise Command Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-brand-50 border border-brand-200 text-brand-700 text-[10px] font-extrabold uppercase tracking-wider">
              Enterprise Work Execution &amp; Verification
            </span>
            {canAssign && (
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-[10px] font-extrabold uppercase">
                {profile?.position_label || "Lead"} • Assign &amp; Verify Authority
              </span>
            )}
          </div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Work Assignments, Structured Reports &amp; Document Verification
          </h2>
          <p className="text-[11px] text-slate-500">
            Start assigned work by marking <strong>Working On It</strong>, submit clean structured work reports with verified images, PDF, Word, PPT &amp; spreadsheets, and complete supervisor verification.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => loadHub(true)}
            disabled={refreshing}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-bold text-slate-700 inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingReportId(null);
              setActiveTab("compose");
            }}
            className="px-3.5 py-2 rounded-xl border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-700 font-extrabold inline-flex items-center gap-1.5"
          >
            <Edit3 className="w-3.5 h-3.5" /> New Work Report
          </button>
          {canAssign && (
            <button
              type="button"
              onClick={() => setAssignModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold inline-flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" /> Assign Work
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {(canAssign && activeTab === "team_desk"
          ? [
              {
                label: "Active Team Tasks",
                val: kpis.teamActive,
                sub: `${teamAssignments.length} total assigned`,
                cls: "text-slate-900",
                icon: Briefcase,
                iconCls: "bg-slate-100 text-slate-700",
              },
              {
                label: "Working On It Now",
                val: kpis.teamWorking,
                sub: "In active execution",
                cls: "text-sky-700",
                icon: Play,
                iconCls: "bg-sky-50 text-sky-600",
              },
              {
                label: "Pending Verification",
                val: kpis.teamPendingVerify,
                sub: "Reports awaiting sign-off",
                cls: "text-amber-700",
                icon: ClipboardCheck,
                iconCls: "bg-amber-50 text-amber-600",
              },
              {
                label: "Verified Reports",
                val: kpis.teamVerified,
                sub: "Approved deliverables",
                cls: "text-emerald-700",
                icon: ShieldCheck,
                iconCls: "bg-emerald-50 text-emerald-600",
              },
            ]
          : [
              {
                label: "Assigned (Start Needed)",
                val: kpis.pendingStart,
                sub: "Mark Working On It to begin",
                cls: "text-indigo-700",
                icon: Layers,
                iconCls: "bg-indigo-50 text-indigo-600",
              },
              {
                label: "Working On It",
                val: kpis.workingOnIt,
                sub: "Active tasks in progress",
                cls: "text-sky-700",
                icon: Play,
                iconCls: "bg-sky-50 text-sky-600",
              },
              {
                label: "Awaiting Verification",
                val: kpis.myPendingVerify,
                sub: "Submitted to TL / Manager",
                cls: "text-amber-700",
                icon: Clock,
                iconCls: "bg-amber-50 text-amber-600",
              },
              {
                label: "Verified Reports",
                val: kpis.myVerified,
                sub: "Approved by supervisor",
                cls: "text-emerald-700",
                icon: BadgeCheck,
                iconCls: "bg-emerald-50 text-emerald-600",
              },
            ]
        ).map((k) => {
          const KIcon = k.icon;
          return (
            <div
              key={k.label}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card flex items-start justify-between gap-3"
            >
              <div>
                <div className="text-[11px] font-semibold text-slate-500">{k.label}</div>
                <div className={`text-2xl font-extrabold mt-1 ${k.cls}`}>{k.val}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">{k.sub}</div>
              </div>
              <div className={`p-2.5 rounded-xl ${k.iconCls}`}>
                <KIcon className="w-4 h-4" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Segmented Tab Bar */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-card w-fit">
        <button
          type="button"
          onClick={() => setActiveTab("my_work")}
          className={`px-4 py-2 rounded-xl font-extrabold inline-flex items-center gap-2 transition ${
            activeTab === "my_work"
              ? "bg-slate-900 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <ClipboardList className="w-3.5 h-3.5" />
          My Assigned Work &amp; Reports
          {kpis.pendingStart + kpis.workingOnIt > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                activeTab === "my_work" ? "bg-white/20 text-white" : "bg-brand-50 text-brand-700"
              }`}
            >
              {kpis.pendingStart + kpis.workingOnIt}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("compose")}
          className={`px-4 py-2 rounded-xl font-extrabold inline-flex items-center gap-2 transition ${
            activeTab === "compose"
              ? "bg-brand-600 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Edit3 className="w-3.5 h-3.5" />
          {editingReportId ? "Edit Work Report" : "Write Work Report"}
        </button>

        {canAssign && (
          <button
            type="button"
            onClick={() => setActiveTab("team_desk")}
            className={`px-4 py-2 rounded-xl font-extrabold inline-flex items-center gap-2 transition ${
              activeTab === "team_desk"
                ? "bg-indigo-700 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Team Assign &amp; Verify Desk
            {kpis.teamPendingVerify > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-400 text-slate-950 font-extrabold">
                {kpis.teamPendingVerify} Pending
              </span>
            )}
          </button>
        )}
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: MY ASSIGNED WORK & SUBMITTED REPORTS                           */}
      {/* ===================================================================== */}
      {activeTab === "my_work" && (
        <div className="space-y-6">
          {/* Assigned Work Queue */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-brand-600" />
                  Assigned Work Queue ({filteredMyAssignments.length})
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  When work is assigned by your TL, Deputy Manager, or Manager, click{" "}
                  <strong>Mark Working On It</strong> to start it before submitting your work report.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={myTaskSearch}
                    onChange={(e) => setMyTaskSearch(e.target.value)}
                    placeholder="Search code or title..."
                    className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs w-48"
                  />
                </div>
                <select
                  value={myTaskFilter}
                  onChange={(e) => setMyTaskFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value="all">All Statuses</option>
                  <option value="assigned">Assigned (Not Started)</option>
                  <option value="in_progress">Working On It</option>
                  <option value="submitted">Report Submitted</option>
                  <option value="changes_requested">Revision Requested</option>
                  <option value="verified">Verified &amp; Completed</option>
                  <option value="blocked">Blocked</option>
                </select>
              </div>
            </div>

            {filteredMyAssignments.length === 0 ? (
              <div className="p-10 text-center space-y-2 text-slate-400">
                <Briefcase className="w-8 h-8 mx-auto opacity-40" />
                <div className="font-bold text-slate-600">No assigned work matches this filter</div>
                <p className="text-[11px]">
                  Tasks assigned by your TL, Deputy Manager, or Manager will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredMyAssignments.map((task) => {
                  const isOverdue =
                    task.due_date &&
                    task.status !== "verified" &&
                    task.due_date < new Date().toISOString().slice(0, 10);
                  return (
                    <div
                      key={task.id}
                      className="p-5 hover:bg-slate-50/70 transition flex flex-col lg:flex-row lg:items-start justify-between gap-4"
                    >
                      <div className="space-y-2 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-extrabold text-brand-700 bg-brand-50 border border-brand-200 px-2 py-0.5 rounded-lg">
                            {task.task_code}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold uppercase ${
                              PRIORITY_BADGE[task.priority] || PRIORITY_BADGE.medium
                            }`}
                          >
                            {task.priority_label || task.priority}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                            {task.category_label}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold uppercase ${
                              ASSIGN_STATUS_BADGE[task.status] || ASSIGN_STATUS_BADGE.assigned
                            }`}
                          >
                            {task.status_label}
                          </span>
                          {isOverdue && (
                            <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold uppercase">
                              Overdue
                            </span>
                          )}
                        </div>

                        <h4 className="text-sm font-extrabold text-slate-900">{task.title}</h4>
                        <p className="text-slate-600 leading-relaxed whitespace-pre-line">
                          {task.description}
                        </p>

                        {task.deliverable_expectations && (
                          <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700">
                            <span className="font-extrabold text-slate-900">Expected Deliverables: </span>
                            {task.deliverable_expectations}
                          </div>
                        )}

                        {task.verification_note && (
                          <div
                            className={`p-2.5 rounded-xl border text-[11px] ${
                              task.status === "changes_requested"
                                ? "bg-rose-50 border-rose-200 text-rose-800"
                                : "bg-emerald-50 border-emerald-200 text-emerald-800"
                            }`}
                          >
                            <strong>Supervisor Note:</strong> {task.verification_note}
                          </div>
                        )}

                        {task.blocker_note && task.status === "blocked" && (
                          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-800">
                            <strong>Blocker Logged:</strong> {task.blocker_note}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 pt-1">
                          <span>
                            Assigned by:{" "}
                            <strong className="text-slate-800">
                              {task.assigned_by_name || "Lead"}
                            </strong>{" "}
                            ({task.assigned_by_role || "Supervisor"})
                          </span>
                          {task.due_date && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3 h-3" /> Due: <strong>{task.due_date}</strong>
                            </span>
                          )}
                          {task.estimated_hours && (
                            <span>Est: {task.estimated_hours} hrs</span>
                          )}
                          {task.started_at && (
                            <span className="text-sky-700 font-semibold">
                              Started: {new Date(task.started_at).toLocaleString()}
                            </span>
                          )}
                          <span>Reports: {task.reports_count || 0}</span>
                        </div>
                      </div>

                      {/* Assignment Actions */}
                      <div className="flex flex-wrap lg:flex-col items-stretch gap-2 shrink-0 lg:w-48">
                        {(task.status === "assigned" ||
                          task.status === "blocked" ||
                          task.status === "changes_requested") && (
                          <button
                            type="button"
                            disabled={updatingTaskId === task.id}
                            onClick={() => handleStartAssignedWork(task)}
                            className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50"
                          >
                            {updatingTaskId === task.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Play className="w-3.5 h-3.5" />
                            )}
                            Mark Working On It
                          </button>
                        )}

                        {(task.status === "in_progress" || task.status === "changes_requested") && (
                          <button
                            type="button"
                            onClick={() => openReportComposerForTask(task)}
                            className="px-3.5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm"
                          >
                            <Send className="w-3.5 h-3.5" /> Write Work Report
                          </button>
                        )}

                        {task.status === "in_progress" && (
                          <button
                            type="button"
                            onClick={() => {
                              setBlockerModalTask(task);
                              setBlockerReason("");
                            }}
                            className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold inline-flex items-center justify-center gap-1.5"
                          >
                            <AlertCircle className="w-3.5 h-3.5" /> Report Blocker
                          </button>
                        )}

                        {task.status === "submitted" && (
                          <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-bold text-center">
                            Awaiting Verification
                          </div>
                        )}

                        {task.status === "verified" && (
                          <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold text-center inline-flex items-center justify-center gap-1">
                            <BadgeCheck className="w-4 h-4" /> Verified Done
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* My Submitted Structured Work Reports */}
          <div className="grid lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900">
                  My Work Reports ({myReports.length})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setEditingReportId(null);
                    setActiveTab("compose");
                  }}
                  className="text-xs font-extrabold text-brand-600 hover:underline"
                >
                  + Submit Report
                </button>
              </div>
              <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
                {myReports.length === 0 ? (
                  <div className="p-8 text-center text-slate-400">
                    No structured work reports submitted yet.
                  </div>
                ) : (
                  myReports.map((rep) => {
                    const isSel = activeInspectReport?.id === rep.id;
                    return (
                      <button
                        key={rep.id}
                        type="button"
                        onClick={() => setSelectedReportId(rep.id)}
                        className={`w-full text-left p-4 transition hover:bg-slate-50 space-y-1.5 ${
                          isSel ? "bg-brand-50/70 border-l-4 border-l-brand-600" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-extrabold text-brand-700 text-[11px]">
                            {rep.report_code || `RPT-${rep.id}`}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold uppercase ${
                              VERIFY_BADGE[rep.verification_status] || VERIFY_BADGE.pending
                            }`}
                          >
                            {rep.verification_status_label || rep.verification_status}
                          </span>
                        </div>
                        <div className="font-extrabold text-slate-900 line-clamp-1">
                          {rep.title}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                          {rep.assignment_task_code && (
                            <span className="font-mono text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">
                              {rep.assignment_task_code}
                            </span>
                          )}
                          <span>{rep.date}</span>
                          <span>• {rep.hours_spent}h</span>
                          <span>• {rep.completion_percent}%</span>
                          {rep.attachments?.length > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-slate-700 font-semibold">
                              <Paperclip className="w-3 h-3" /> {rep.attachments.length}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right: Clean Structured Work Report Dossier */}
            <div className="lg:col-span-7">
              <ReportDossierCard
                report={activeInspectReport}
                isOwner={activeInspectReport?.employee === profile?.id}
                isSupervisor={false}
                onEdit={() => openEditReport(activeInspectReport)}
                onPreview={(att) => handlePreviewOrDownload(att, false)}
                onDownload={(att) => handlePreviewOrDownload(att, true)}
                previewLoadingId={previewLoadingId}
                onUploadMore={(files) =>
                  handleUploadMoreAttachmentsToExisting(activeInspectReport.id, files)
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: STRUCTURED ENTERPRISE WORK REPORT COMPOSER                     */}
      {/* ===================================================================== */}
      {activeTab === "compose" && (
        <form onSubmit={handleSubmitReport} className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  {editingReportId
                    ? "Update & Resubmit Enterprise Work Report"
                    : "Enterprise Work Report Builder"}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Structured reporting format — select your assigned work, specify work type, document deliverables, and attach verified evidence.
                </p>
              </div>
              {editingReportId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingReportId(null);
                    setActiveTab("my_work");
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-bold text-slate-600"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="p-6 space-y-6">
              {/* Step 1: Select Assigned Work & Work Type */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-brand-700">
                  <span className="w-5 h-5 rounded-full bg-brand-600 text-white inline-flex items-center justify-center text-[10px]">
                    1
                  </span>
                  Select Assigned Work &amp; Work Classification
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">
                      Assigned Work Order
                    </label>
                    <select
                      value={reportForm.assignment_id}
                      onChange={(e) => handleSelectAssignmentInComposer(e.target.value)}
                      disabled={Boolean(editingReportId)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
                    >
                      <option value="">
                        — General / Operational Work (No Assigned Task) —
                      </option>
                      {myAssignments
                        .filter((a) => a.status !== "verified")
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            [{a.task_code}] {a.title} ({a.status_label})
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">
                      Work Activity / Category *
                    </label>
                    <select
                      value={reportForm.work_type}
                      onChange={(e) =>
                        setReportForm({ ...reportForm, work_type: e.target.value })
                      }
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
                    >
                      {choices.work_types.map((w) => (
                        <option key={w.value} value={w.value}>
                          {w.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Selected Assignment Context Banner & Start Gate */}
                {selectedAssignmentForReport && (
                  <div
                    className={`rounded-2xl border p-4 space-y-2 ${
                      selectedAssignmentForReport.status === "assigned"
                        ? "bg-amber-50 border-amber-300"
                        : "bg-indigo-50/70 border-indigo-200"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-extrabold text-brand-700">
                          {selectedAssignmentForReport.task_code}
                        </span>
                        <span className="font-extrabold text-slate-900">
                          {selectedAssignmentForReport.title}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold uppercase ${
                            ASSIGN_STATUS_BADGE[selectedAssignmentForReport.status]
                          }`}
                        >
                          {selectedAssignmentForReport.status_label}
                        </span>
                      </div>
                      {selectedAssignmentForReport.status === "assigned" && (
                        <button
                          type="button"
                          disabled={updatingTaskId === selectedAssignmentForReport.id}
                          onClick={() => handleStartAssignedWork(selectedAssignmentForReport)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1.5"
                        >
                          <Play className="w-3.5 h-3.5" />
                          Mark Working On It Now
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-700">
                      {selectedAssignmentForReport.description}
                    </p>
                    {selectedAssignmentForReport.status === "assigned" && (
                      <div className="text-[11px] font-bold text-amber-900">
                        Action Required: This task is not started yet. Click &ldquo;Mark Working On It Now&rdquo; above before submitting your work report.
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">
                    Deliverable / Report Subject Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={reportForm.title}
                    onChange={(e) => setReportForm({ ...reportForm, title: e.target.value })}
                    placeholder="e.g., Completed Q4 Vendor SKU Verification & Margin Audit"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold"
                  />
                </div>

                <div className="grid sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Work Date *</label>
                    <input
                      type="date"
                      required
                      value={reportForm.date}
                      onChange={(e) => setReportForm({ ...reportForm, date: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Hours Spent *</label>
                    <input
                      type="number"
                      step="0.25"
                      min="0.25"
                      max="24"
                      required
                      value={reportForm.hours_spent}
                      onChange={(e) =>
                        setReportForm({ ...reportForm, hours_spent: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Completion ({reportForm.completion_percent}%)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={reportForm.completion_percent}
                      onChange={(e) =>
                        setReportForm({
                          ...reportForm,
                          completion_percent: Number(e.target.value),
                        })
                      }
                      className="w-full mt-2 accent-brand-600"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Outcome Status *</label>
                    <select
                      value={reportForm.status}
                      onChange={(e) => setReportForm({ ...reportForm, status: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                    >
                      <option value="completed">Completed (Ready for Verify)</option>
                      <option value="in_progress">In Progress Update</option>
                      <option value="blocked">Blocked / Escalation</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Step 2: Structured Report Sections */}
              <div className="space-y-4 pt-4 border-t border-slate-100">
                <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-brand-700">
                  <span className="w-5 h-5 rounded-full bg-brand-600 text-white inline-flex items-center justify-center text-[10px]">
                    2
                  </span>
                  Structured Report Details (Clear &amp; Clean Format)
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">
                    Executive Summary &amp; Actions Performed *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={reportForm.description}
                    onChange={(e) =>
                      setReportForm({ ...reportForm, description: e.target.value })
                    }
                    placeholder="Clearly summarize the objective, methodology, systems touched, and outcomes achieved..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 leading-relaxed"
                  />
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="font-extrabold text-slate-800">
                      Key Deliverables &amp; Measurable Outputs
                    </label>
                    <button
                      type="button"
                      onClick={() => setDeliverableItems((prev) => [...prev, ""])}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 font-bold text-brand-700 inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Add Deliverable
                    </button>
                  </div>
                  <div className="space-y-2">
                    {deliverableItems.map((item, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-indigo-100 text-indigo-800 font-extrabold text-[11px] flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={item}
                          onChange={(e) =>
                            setDeliverableItems((prev) =>
                              prev.map((v, i) => (i === idx ? e.target.value : v))
                            )
                          }
                          placeholder={`Deliverable #${idx + 1} (e.g., Audited 45 merchant SKUs and exported variance sheet)`}
                          className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white"
                        />
                        {deliverableItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setDeliverableItems((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">
                      Risks, Blockers or Dependencies (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={reportForm.challenges_blockers}
                      onChange={(e) =>
                        setReportForm({
                          ...reportForm,
                          challenges_blockers: e.target.value,
                        })
                      }
                      placeholder="Any pending vendor responses, data gaps, or blockers..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">
                      Next Steps / Handover Plan (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={reportForm.next_steps}
                      onChange={(e) =>
                        setReportForm({ ...reportForm, next_steps: e.target.value })
                      }
                      placeholder="Follow-up milestones or handover actions..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                </div>
              </div>

              {/* Step 3: Evidence & Document Uploads */}
              <div className="space-y-3 pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-brand-700">
                    <span className="w-5 h-5 rounded-full bg-brand-600 text-white inline-flex items-center justify-center text-[10px]">
                      3
                    </span>
                    Supporting Evidence &amp; Documents (Images, PDF, Word, PPT, Excel &amp; Docs)
                  </div>
                  <span className="text-[11px] text-slate-500 font-semibold">
                    {queuedFiles.length} / {MAX_ATTACHMENTS} files
                  </span>
                </div>

                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    addFilesToQueue(e.dataTransfer.files);
                  }}
                  className={`block rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition ${
                    dragActive
                      ? "border-brand-600 bg-brand-50"
                      : "border-slate-300 bg-slate-50 hover:border-brand-400 hover:bg-indigo-50/30"
                  }`}
                >
                  <input
                    type="file"
                    multiple
                    accept=".png,.jpg,.jpeg,.webp,.gif,.bmp,.pdf,.doc,.docx,.odt,.rtf,.ppt,.pptx,.odp,.xls,.xlsx,.csv,.ods,.txt,.md,.json,.zip"
                    className="hidden"
                    onChange={(e) => {
                      addFilesToQueue(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  <Upload className="w-7 h-7 text-brand-600 mx-auto mb-2" />
                  <div className="font-extrabold text-slate-800">
                    Click to attach or drag &amp; drop files here
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Verified formats: <strong>Images</strong> (PNG, JPG, WebP),{" "}
                    <strong>PDF</strong>, <strong>Word</strong> (DOC, DOCX),{" "}
                    <strong>PowerPoint</strong> (PPT, PPTX), <strong>Excel/CSV</strong> &amp;{" "}
                    <strong>TXT/ZIP</strong> • Max 10 MB/file
                  </p>
                </label>

                {queuedFiles.length > 0 && (
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {queuedFiles.map((q) => {
                      const meta = FILE_KIND_META[q.kind] || FILE_KIND_META.other;
                      const FIcon = meta.Icon;
                      return (
                        <div
                          key={q.id}
                          className="p-2.5 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {q.previewUrl ? (
                              <img
                                src={q.previewUrl}
                                alt={q.file.name}
                                className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div
                                className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${meta.cls}`}
                              >
                                <FIcon className="w-5 h-5" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 truncate">
                                {q.file.name}
                              </div>
                              <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                                <span
                                  className={`px-1.5 py-0.5 rounded border font-extrabold ${meta.cls}`}
                                >
                                  {meta.label}
                                </span>
                                <span>{formatBytes(q.file.size)}</span>
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeQueuedFile(q.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab("my_work")}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-50"
                >
                  Back to Queue
                </button>
                <button
                  type="submit"
                  disabled={
                    submittingReport ||
                    (selectedAssignmentForReport &&
                      selectedAssignmentForReport.status === "assigned")
                  }
                  className="px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold inline-flex items-center gap-2 shadow-sm disabled:opacity-50"
                >
                  {submittingReport ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  {submittingReport
                    ? "Verifying & Submitting..."
                    : editingReportId
                    ? "Resubmit for Verification"
                    : "Submit Structured Work Report"}
                </button>
              </div>
            </div>
          </div>

          {/* Right Guidelines & Security Verification Panel */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3">
              <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Enterprise Reporting Standards
              </h4>
              <ul className="space-y-2.5 text-[11px] text-slate-600">
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-indigo-50 text-indigo-700 font-extrabold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    <strong>Start Before Reporting:</strong> Assigned tasks must be marked{" "}
                    <em>Working On It</em> before submitting a report.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-indigo-50 text-indigo-700 font-extrabold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    <strong>Structured Deliverables:</strong> Break work into measurable bullet deliverables instead of unformatted notes.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-5 h-5 rounded-full bg-indigo-50 text-indigo-700 font-extrabold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span>
                    <strong>Cryptographic File Checks:</strong> Every uploaded Image, PDF, Word, PPT, and Spreadsheet undergoes header &amp; SHA-256 integrity verification, followed by TL/Manager document verification.
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </form>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: TEAM ASSIGN & VERIFY DESK (TL / DEPUTY MANAGER / MANAGER)      */}
      {/* ===================================================================== */}
      {activeTab === "team_desk" && canAssign && (
        <div className="space-y-5">
          {/* Sub-navigation + Filter Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setTeamSubTab("verify_queue")}
                className={`px-3.5 py-2 rounded-xl font-extrabold inline-flex items-center gap-1.5 ${
                  teamSubTab === "verify_queue"
                    ? "bg-indigo-700 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                Work Report Verification Queue ({kpis.teamPendingVerify} Pending)
              </button>
              <button
                type="button"
                onClick={() => setTeamSubTab("assignments_board")}
                className={`px-3.5 py-2 rounded-xl font-extrabold inline-flex items-center gap-1.5 ${
                  teamSubTab === "assignments_board"
                    ? "bg-indigo-700 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" />
                Team Assigned Work Board ({teamAssignments.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={teamSearch}
                  onChange={(e) => setTeamSearch(e.target.value)}
                  placeholder="Search employee, task, report..."
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs w-52"
                />
              </div>
              <select
                value={teamEmployeeFilter}
                onChange={(e) => setTeamEmployeeFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="all">All Team Members ({assignableEmployees.length})</option>
                {assignableEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name} ({emp.employee_code})
                  </option>
                ))}
              </select>
              {teamSubTab === "verify_queue" ? (
                <select
                  value={teamVerifyFilter}
                  onChange={(e) => setTeamVerifyFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value="pending">Pending Verification</option>
                  <option value="all">All Reports</option>
                  <option value="verified">Verified</option>
                  <option value="needs_revision">Revision Requested</option>
                  <option value="rejected">Rejected</option>
                </select>
              ) : (
                <select
                  value={teamAssignFilter}
                  onChange={(e) => setTeamAssignFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value="all">All Assignment Statuses</option>
                  <option value="assigned">Assigned (Not Started)</option>
                  <option value="in_progress">Working On It</option>
                  <option value="submitted">Report Submitted</option>
                  <option value="changes_requested">Revision Requested</option>
                  <option value="verified">Verified</option>
                  <option value="blocked">Blocked</option>
                </select>
              )}
            </div>
          </div>

          {/* Subtab A: Verification Queue */}
          {teamSubTab === "verify_queue" && (
            <div className="grid lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 font-extrabold text-slate-900">
                  Team Reports ({filteredTeamReports.length})
                </div>
                <div className="divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
                  {filteredTeamReports.length === 0 ? (
                    <div className="p-8 text-center text-slate-400">
                      No team work reports match this filter.
                    </div>
                  ) : (
                    filteredTeamReports.map((rep) => {
                      const isSel = activeInspectReport?.id === rep.id;
                      return (
                        <button
                          key={rep.id}
                          type="button"
                          onClick={() => setSelectedReportId(rep.id)}
                          className={`w-full text-left p-4 transition hover:bg-slate-50 space-y-1.5 ${
                            isSel ? "bg-indigo-50/70 border-l-4 border-l-indigo-600" : ""
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-extrabold text-brand-700 text-[11px]">
                              {rep.report_code || `RPT-${rep.id}`}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold uppercase ${
                                VERIFY_BADGE[rep.verification_status] || VERIFY_BADGE.pending
                              }`}
                            >
                              {rep.verification_status_label || rep.verification_status}
                            </span>
                          </div>
                          <div className="font-extrabold text-slate-900 line-clamp-1">
                            {rep.title}
                          </div>
                          <div className="text-[11px] font-semibold text-slate-700">
                            {rep.employee_name}{" "}
                            <span className="font-mono text-slate-400">({rep.employee_code})</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                            {rep.assignment_task_code && (
                              <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                                {rep.assignment_task_code}
                              </span>
                            )}
                            <span>{rep.date}</span>
                            <span>• {rep.hours_spent}h</span>
                            <span>• {rep.attachments?.length || 0} file(s)</span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <ReportDossierCard
                  report={activeInspectReport}
                  isOwner={false}
                  isSupervisor={isSelectedReportSupervisor}
                  onPreview={(att) => handlePreviewOrDownload(att, false)}
                  onDownload={(att) => handlePreviewOrDownload(att, true)}
                  previewLoadingId={previewLoadingId}
                  onVerifyAttachment={(att) => handleVerifyAttachment(att, "verified", "Document verified")}
                  onFlagAttachment={(att) => {
                    setFlagModalAtt(att);
                    setFlagNote("");
                  }}
                  attachmentActionBusy={attachmentActionBusy}
                />

                {/* Supervisor Report Verification Controls */}
                {activeInspectReport && isSelectedReportSupervisor && (
                  <div className="bg-white rounded-2xl border border-indigo-200 p-5 shadow-card space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-indigo-600" />
                        Verify Work Report ({activeInspectReport.report_code || activeInspectReport.id})
                      </h4>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((starVal) => (
                          <button
                            key={starVal}
                            type="button"
                            onClick={() =>
                              setVerifyDraft((d) => ({ ...d, verification_rating: starVal }))
                            }
                            className="p-0.5"
                            title={`${starVal} Star Quality Rating`}
                          >
                            <Star
                              className={`w-4 h-4 ${
                                starVal <= verifyDraft.verification_rating
                                  ? "text-amber-400 fill-amber-400"
                                  : "text-slate-300"
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Verification Remarks (Required for Revision / Rejection)
                      </label>
                      <textarea
                        rows={2}
                        value={verifyDraft.verification_note}
                        onChange={(e) =>
                          setVerifyDraft((d) => ({ ...d, verification_note: e.target.value }))
                        }
                        placeholder="Confirm deliverable quality, document checks, or specify changes needed..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>

                    <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={verifyDraft.verify_all_attachments}
                        onChange={(e) =>
                          setVerifyDraft((d) => ({
                            ...d,
                            verify_all_attachments: e.target.checked,
                          }))
                        }
                        className="rounded border-slate-300 text-brand-600"
                      />
                      Auto-verify all pending attachments on approval (unless individually flagged)
                    </label>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={verifyingReport}
                        onClick={() => handleVerifyReportSubmit("verified")}
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Verify &amp; Approve Report
                      </button>
                      <button
                        type="button"
                        disabled={verifyingReport}
                        onClick={() => handleVerifyReportSubmit("needs_revision")}
                        className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <RefreshCw className="w-4 h-4" /> Request Revision
                      </button>
                      <button
                        type="button"
                        disabled={verifyingReport}
                        onClick={() => handleVerifyReportSubmit("rejected")}
                        className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <X className="w-4 h-4" /> Reject
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Subtab B: Team Assigned Work Board */}
          {teamSubTab === "assignments_board" && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                      <th className="py-3 px-4">Task Code &amp; Work</th>
                      <th className="py-3 px-4">Assigned To</th>
                      <th className="py-3 px-4">Assigned By</th>
                      <th className="py-3 px-4">Priority &amp; Due</th>
                      <th className="py-3 px-4">Execution Status</th>
                      <th className="py-3 px-4 text-right">Reports</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTeamAssignments.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-400">
                          No team assignments found. Click &ldquo;Assign Work&rdquo; to create a task.
                        </td>
                      </tr>
                    ) : (
                      filteredTeamAssignments.map((a) => (
                        <tr key={a.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4 max-w-sm">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-extrabold text-brand-700">
                                {a.task_code}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">
                                {a.category_label}
                              </span>
                            </div>
                            <div className="font-extrabold text-slate-900 mt-0.5">{a.title}</div>
                            <div className="text-[11px] text-slate-500 line-clamp-2">
                              {a.description}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-900">{a.assigned_to_name}</div>
                            <div className="text-[11px] text-slate-500">
                              {a.assigned_to_code} • {a.assigned_to_position}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-800">
                              {a.assigned_by_name || "Lead"}
                            </div>
                            <div className="text-[10px] text-slate-500">{a.assigned_by_role}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold uppercase ${
                                PRIORITY_BADGE[a.priority] || PRIORITY_BADGE.medium
                              }`}
                            >
                              {a.priority_label}
                            </span>
                            <div className="text-[11px] text-slate-500 mt-1">
                              {a.due_date ? `Due ${a.due_date}` : "No due date"}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold uppercase ${
                                ASSIGN_STATUS_BADGE[a.status] || ASSIGN_STATUS_BADGE.assigned
                              }`}
                            >
                              {a.status_label}
                            </span>
                            {a.started_at && (
                              <div className="text-[10px] text-sky-700 mt-1">
                                Started {new Date(a.started_at).toLocaleDateString()}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <span className="font-extrabold text-slate-800">
                              {a.reports_count || 0} report(s)
                            </span>
                            <div className="text-[10px] text-emerald-700 font-semibold">
                              {a.verified_reports_count || 0} verified
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: ASSIGN WORK TO EMPLOYEE(S)                                     */}
      {/* ===================================================================== */}
      {assignModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm overflow-y-auto p-4 flex items-start sm:items-center justify-center">
          <form
            onSubmit={handleAssignWorkSubmit}
            className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 my-auto max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Assign Work Order to Team Member(s)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Assigning as {profile?.full_name} ({profile?.position_label})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {assignableEmployees.length === 0 ? (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                No active employees are currently mapped under your TL / Deputy Manager / Manager reporting chain. Ask HR to map team members to your reporting chain.
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-700">
                      Select Employee(s) * ({assignTargetIds.length} selected)
                    </label>
                    <input
                      type="text"
                      value={assignEmpSearch}
                      onChange={(e) => setAssignEmpSearch(e.target.value)}
                      placeholder="Filter team..."
                      className="px-2.5 py-1 rounded-lg border border-slate-300 text-[11px] w-44"
                    />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto p-2 rounded-xl border border-slate-200 bg-slate-50">
                    {assignableEmployees
                      .filter((emp) => {
                        const q = assignEmpSearch.trim().toLowerCase();
                        if (!q) return true;
                        return `${emp.full_name} ${emp.employee_code} ${emp.designation}`
                          .toLowerCase()
                          .includes(q);
                      })
                      .map((emp) => {
                        const checked = assignTargetIds.includes(emp.id);
                        return (
                          <label
                            key={emp.id}
                            className={`p-2 rounded-xl border cursor-pointer flex items-center gap-2 transition ${
                              checked
                                ? "bg-brand-50 border-brand-400 text-brand-900"
                                : "bg-white border-slate-200 hover:bg-slate-100"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setAssignTargetIds((prev) =>
                                  prev.includes(emp.id)
                                    ? prev.filter((id) => id !== emp.id)
                                    : [...prev, emp.id]
                                )
                              }
                              className="rounded border-slate-300 text-brand-600"
                            />
                            <div className="min-w-0">
                              <div className="font-bold truncate">{emp.full_name}</div>
                              <div className="text-[10px] text-slate-500 truncate">
                                {emp.employee_code} • {emp.position_label}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Work Title *</label>
                  <input
                    type="text"
                    required
                    value={assignForm.title}
                    onChange={(e) => setAssignForm({ ...assignForm, title: e.target.value })}
                    placeholder="e.g., Audit Zone-B Store Pricing & Catalog Images"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>

                <div className="grid sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Category</label>
                    <select
                      value={assignForm.category}
                      onChange={(e) => setAssignForm({ ...assignForm, category: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                    >
                      {choices.assignment_categories.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Priority</label>
                    <select
                      value={assignForm.priority}
                      onChange={(e) => setAssignForm({ ...assignForm, priority: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                    >
                      {choices.priorities.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Due Date</label>
                    <input
                      type="date"
                      value={assignForm.due_date}
                      onChange={(e) => setAssignForm({ ...assignForm, due_date: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Est. Hours</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={assignForm.estimated_hours}
                      onChange={(e) =>
                        setAssignForm({ ...assignForm, estimated_hours: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Detailed Work Scope &amp; Instructions *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={assignForm.description}
                    onChange={(e) => setAssignForm({ ...assignForm, description: e.target.value })}
                    placeholder="Specify clear scope, target stores/modules, and quality standards..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Expected Deliverables / Evidence Required (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={assignForm.deliverable_expectations}
                    onChange={(e) =>
                      setAssignForm({
                        ...assignForm,
                        deliverable_expectations: e.target.value,
                      })
                    }
                    placeholder="e.g., Attach PDF audit summary, annotated screenshots, and final Excel sheet"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600"
              >
                Cancel
              </button>
              {assignableEmployees.length > 0 && (
                <button
                  type="submit"
                  disabled={assignSaving}
                  className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold inline-flex items-center gap-1.5"
                >
                  {assignSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  {assignSaving ? "Assigning..." : "Dispatch Work Assignment"}
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: BLOCKER REPORT                                                 */}
      {/* ===================================================================== */}
      {blockerModalTask && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm p-4 flex items-center justify-center">
          <form
            onSubmit={handleConfirmBlocker}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                Report Blocker ({blockerModalTask.task_code})
              </h3>
              <button
                type="button"
                onClick={() => setBlockerModalTask(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={3}
              required
              value={blockerReason}
              onChange={(e) => setBlockerReason(e.target.value)}
              placeholder="Explain what is blocking progress so your TL/Manager can unblock..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBlockerModalTask(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updatingTaskId === blockerModalTask.id}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white font-extrabold"
              >
                Submit Blocker
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: FLAG ATTACHMENT                                                */}
      {/* ===================================================================== */}
      {flagModalAtt && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm p-4 flex items-center justify-center">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleVerifyAttachment(flagModalAtt, "flagged", flagNote.trim());
            }}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                Flag Document for Re-upload
              </h3>
              <button
                type="button"
                onClick={() => setFlagModalAtt(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-[11px] font-bold text-slate-700 truncate">
              File: {flagModalAtt.original_name}
            </div>
            <textarea
              rows={3}
              required
              value={flagNote}
              onChange={(e) => setFlagNote(e.target.value)}
              placeholder="Explain why this document/image failed verification (e.g., blurry screenshot, wrong PPT version)..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFlagModalAtt(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={attachmentActionBusy === flagModalAtt.id}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white font-extrabold"
              >
                Flag Document
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: SECURE DOCUMENT / IMAGE / PDF PREVIEW                          */}
      {/* ===================================================================== */}
      {previewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="w-full max-w-4xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-extrabold text-slate-900 truncate">
                  {previewModal.attachment.original_name}
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  {formatBytes(previewModal.attachment.file_size)} • SHA-256:{" "}
                  {previewModal.attachment.checksum_sha256?.slice(0, 16)}...
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handlePreviewOrDownload(previewModal.attachment, true)}
                  className="px-3 py-1.5 rounded-xl bg-brand-600 text-white font-bold inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </button>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(previewModal.url);
                    setPreviewModal(null);
                  }}
                  className="p-1.5 rounded-lg hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-900/5 p-4 overflow-auto flex items-center justify-center min-h-[420px]">
              {previewModal.attachment.file_kind === "image" ? (
                <img
                  src={previewModal.url}
                  alt={previewModal.attachment.original_name}
                  className="max-w-full max-h-[72vh] rounded-xl shadow-md object-contain"
                />
              ) : (
                <iframe
                  title={previewModal.attachment.original_name}
                  src={previewModal.url}
                  className="w-full h-[72vh] rounded-xl border border-slate-200 bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ReportDossierCard({
  report,
  isOwner,
  isSupervisor,
  onEdit,
  onPreview,
  onDownload,
  previewLoadingId,
  onVerifyAttachment,
  onFlagAttachment,
  attachmentActionBusy,
  onUploadMore,
}) {
  if (!report) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 shadow-card text-center text-slate-400 space-y-2">
        <ClipboardList className="w-8 h-8 mx-auto opacity-40" />
        <div className="font-bold text-slate-600">Select a Work Report to Inspect</div>
        <p className="text-[11px]">
          Click any report on the left to view its structured summary, deliverables, verified documents, and approval trail.
        </p>
      </div>
    );
  }

  const deliverables = parseDeliverableLines(report.key_deliverables);
  const attachments = report.attachments || [];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
      {/* Dossier Header */}
      <div className="p-5 border-b border-slate-200 bg-slate-50/80 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-extrabold text-brand-700 bg-brand-50 border border-brand-200 px-2.5 py-0.5 rounded-lg">
                {report.report_code || `RPT-${report.id}`}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                {report.work_type_label || report.work_type}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold uppercase ${
                  VERIFY_BADGE[report.verification_status] || VERIFY_BADGE.pending
                }`}
              >
                {report.verification_status_label || report.verification_status}
              </span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900">{report.title}</h3>
            <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                By <strong className="text-slate-800">{report.employee_name}</strong> (
                {report.employee_code})
              </span>
              <span>• Date: {report.date}</span>
              <span>• Hours: {report.hours_spent}h</span>
              <span>• Outcome: {report.status_label || report.status}</span>
            </div>
          </div>

          {isOwner && report.verification_status !== "verified" && onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-700 inline-flex items-center gap-1.5 shrink-0"
            >
              <Edit3 className="w-3.5 h-3.5" /> Edit / Resubmit
            </button>
          )}
        </div>

        {/* Linked Assignment Bar + Progress */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {report.assignment_task_code ? (
            <div className="px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-900 font-semibold">
              Linked Work: <span className="font-mono font-extrabold">{report.assignment_task_code}</span>{" "}
              — {report.assignment_title}
              {report.assignment_assigned_by_name && (
                <span className="text-indigo-700">
                  {" "}
                  (Assigned by {report.assignment_assigned_by_name})
                </span>
              )}
            </div>
          ) : (
            <div className="text-[11px] text-slate-500 font-semibold">
              Operational / Unassigned Work Entry
            </div>
          )}

          <div className="flex items-center gap-2 min-w-[140px]">
            <div className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-brand-600 rounded-full"
                style={{ width: `${Math.min(100, Math.max(0, report.completion_percent ?? 100))}%` }}
              />
            </div>
            <span className="font-mono font-extrabold text-[11px] text-slate-700">
              {report.completion_percent ?? 100}%
            </span>
          </div>
        </div>
      </div>

      {/* Structured Sections */}
      <div className="p-5 space-y-5">
        <div className="space-y-1.5">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            Executive Summary
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 leading-relaxed whitespace-pre-line">
            {report.description || "No summary provided."}
          </div>
        </div>

        {deliverables.length > 0 && (
          <div className="space-y-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Key Deliverables Completed ({deliverables.length})
            </div>
            <div className="rounded-xl border border-slate-200 divide-y divide-slate-100">
              {deliverables.map((line, idx) => (
                <div key={idx} className="px-3.5 py-2.5 flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-extrabold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="text-slate-800 leading-relaxed">{line}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {(report.challenges_blockers || report.next_steps) && (
          <div className="grid sm:grid-cols-2 gap-3">
            {report.challenges_blockers && (
              <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 space-y-1">
                <div className="text-[10px] font-extrabold uppercase text-rose-700">
                  Blockers &amp; Risks
                </div>
                <p className="text-rose-900 whitespace-pre-line">{report.challenges_blockers}</p>
              </div>
            )}
            {report.next_steps && (
              <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200 space-y-1">
                <div className="text-[10px] font-extrabold uppercase text-sky-700">
                  Next Steps &amp; Handover
                </div>
                <p className="text-sky-900 whitespace-pre-line">{report.next_steps}</p>
              </div>
            )}
          </div>
        )}

        {/* Attached Evidence & Per-Document Verification */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Paperclip className="w-3.5 h-3.5 text-brand-600" />
              Attached Evidence &amp; Documents ({attachments.length})
              {report.attachment_summary && attachments.length > 0 && (
                <span className="font-normal text-slate-500">
                  • {report.attachment_summary.verified} Verified / {report.attachment_summary.pending} Pending
                  {report.attachment_summary.flagged > 0
                    ? ` / ${report.attachment_summary.flagged} Flagged`
                    : ""}
                </span>
              )}
            </div>

            {isOwner && report.verification_status !== "verified" && onUploadMore && (
              <label className="px-2.5 py-1 rounded-lg border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-700 font-bold cursor-pointer inline-flex items-center gap-1 text-[11px]">
                <Plus className="w-3 h-3" /> Add Files
                <input
                  type="file"
                  multiple
                  accept=".png,.jpg,.jpeg,.webp,.gif,.bmp,.pdf,.doc,.docx,.odt,.rtf,.ppt,.pptx,.odp,.xls,.xlsx,.csv,.ods,.txt,.md,.json,.zip"
                  className="hidden"
                  onChange={(e) => {
                    onUploadMore(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
          </div>

          {attachments.length === 0 ? (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-400 text-[11px]">
              No files attached to this work report.
            </div>
          ) : (
            <div className="space-y-2">
              {attachments.map((att) => {
                const meta = FILE_KIND_META[att.file_kind] || FILE_KIND_META.other;
                const FIcon = meta.Icon;
                const canPreview = att.file_kind === "image" || att.file_kind === "pdf";
                return (
                  <div
                    key={att.id}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${meta.cls}`}
                      >
                        <FIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-bold text-slate-900 truncate">{att.original_name}</div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                          <span className={`px-1.5 py-0.5 rounded border font-extrabold ${meta.cls}`}>
                            {meta.label}
                          </span>
                          <span>{formatBytes(att.file_size)}</span>
                          {att.integrity_verified && att.checksum_sha256 && (
                            <span className="font-mono text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                              SHA256:{att.checksum_sha256.slice(0, 8)}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-full border font-extrabold uppercase ${
                              VERIFY_BADGE[att.verification_status] || VERIFY_BADGE.pending
                            }`}
                          >
                            {att.verification_status}
                          </span>
                        </div>
                        {att.verification_note && (
                          <div className="text-[11px] text-rose-700 font-semibold">
                            Doc Note: {att.verification_note}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {canPreview && (
                        <button
                          type="button"
                          disabled={previewLoadingId === att.id}
                          onClick={() => onPreview(att)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-bold text-slate-700 inline-flex items-center gap-1"
                        >
                          {previewLoadingId === att.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Eye className="w-3 h-3" />
                          )}
                          Preview
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={previewLoadingId === att.id}
                        onClick={() => onDownload(att)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 font-bold text-slate-700 inline-flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" /> Download
                      </button>

                      {isSupervisor && (
                        <>
                          <button
                            type="button"
                            disabled={attachmentActionBusy === att.id}
                            onClick={() => onVerifyAttachment(att)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" /> Verify Doc
                          </button>
                          <button
                            type="button"
                            disabled={attachmentActionBusy === att.id}
                            onClick={() => onFlagAttachment(att)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1"
                          >
                            <Flag className="w-3 h-3" /> Flag
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Verification Audit Trail */}
        {(report.verified_by_name || report.verification_note) && (
          <div
            className={`p-4 rounded-xl border space-y-1 ${
              report.verification_status === "verified"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-rose-50 border-rose-200 text-rose-900"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-extrabold">
              <span>
                Supervisor Review by {report.verified_by_name || "Lead"}{" "}
                {report.verified_by_role ? `(${report.verified_by_role})` : ""}
              </span>
              {report.verification_rating && (
                <span className="inline-flex items-center gap-0.5 text-amber-600">
                  {Array.from({ length: report.verification_rating }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                  ))}
                </span>
              )}
            </div>
            {report.verification_note && <p>{report.verification_note}</p>}
            {report.verified_at && (
              <div className="text-[10px] opacity-75">
                Reviewed on {new Date(report.verified_at).toLocaleString()}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
