import { authHeaderFor, secureRequest } from "../utils/networkCrypto";

const API_BASE = import.meta.env.VITE_API_BASE || "/api/v1";

function extractErrMessage(data, fallback) {
  if (!data || typeof data !== "object") return fallback;
  if (data.detail) return Array.isArray(data.detail) ? data.detail.join(" ") : String(data.detail);
  for (const val of Object.values(data)) {
    if (Array.isArray(val) && val.length > 0) return String(val[0]);
    if (typeof val === "string" && val.trim()) return val;
  }
  return fallback;
}

function apiErr(message, status, code = "") {
  const e = new Error(message);
  e.status = status || 0;
  e.code = code || "";
  return e;
}

export async function fetchPublicVerifyId(code) {
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/verify/${encodeURIComponent(code)}/`,
    { apiBase: API_BASE }
  );
  if (!ok) throw apiErr(data.detail || "Credential not found.", status);
  return data;
}

export async function fetchSecurityConfig() {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/auth/security-config/`, {
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Could not load security configuration.", status);
  return data;
}

export async function employeeLogin(email, password, cfTurnstileToken = "") {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/auth/login/`, {
    method: "POST",
    bodyObj: {
      email,
      password,
      ...(cfTurnstileToken ? { cf_turnstile_token: cfTurnstileToken } : {}),
    },
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Invalid employee credentials.", status);
  return data;
}

export async function employeeMfaVerifyInitial(mfaChallengeToken, otp) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/auth/mfa/verify-initial/`, {
    method: "POST",
    bodyObj: { mfa_challenge_token: mfaChallengeToken, otp },
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Invalid 1st authenticator code.", status);
  return data;
}

export async function employeeMfaConfirmSetup(payload) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/auth/mfa/confirm-setup/`, {
    method: "POST",
    bodyObj: payload,
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Could not confirm MFA enrollment.", status);
  return data;
}

export async function employeeMfaVerify(mfaChallengeToken, otp) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/auth/mfa/verify/`, {
    method: "POST",
    bodyObj: { mfa_challenge_token: mfaChallengeToken, otp },
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Invalid authenticator code.", status);
  return data;
}

export async function employeeForgotPassword(email, cfTurnstileToken = "") {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/auth/forgot-password/`, {
    method: "POST",
    bodyObj: {
      email,
      ...(cfTurnstileToken ? { cf_turnstile_token: cfTurnstileToken } : {}),
    },
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Could not send password reset OTP.", status);
  return data;
}

export async function fetchAvatarDataUrl(token) {
  if (!token) return "";
  const { ok, data } = await secureRequest(`${API_BASE}/employees/me/avatar-data/`, {
    token,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) return "";
  return data?.data_url || "";
}

export async function employeeResetPassword(payload) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/auth/reset-password/`, {
    method: "POST",
    bodyObj: payload,
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Password reset failed.", status);
  return data;
}

export async function employeeChangePassword(token, currentPassword, newPassword, confirmPassword) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/auth/change-password/`, {
    method: "POST",
    token,
    bodyObj: {
      current_password: currentPassword,
      new_password: newPassword,
      confirm_password: confirmPassword,
    },
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Could not update password.", status);
  return data;
}

export async function submitEmployeeOnboarding(token, formData) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/onboarding/submit/`, {
    method: "POST",
    token,
    rawBody: formData,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Please complete all required onboarding fields.", status, data?.code);
  return data;
}

export async function fetchEmployeeWorkspace(token) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/me/`, {
    token,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (status === 401) window.dispatchEvent(new CustomEvent("gbt:employee-unauthorized"));
  if (!ok) {
    throw apiErr(data.detail || "Failed to load workspace.", status, data?.code);
  }
  return data;
}

export async function updateMyProfile(token, formDataOrObj) {
  const isFd = formDataOrObj instanceof FormData;
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/me/`, {
    method: "PATCH",
    token,
    ...(isFd ? { rawBody: formDataOrObj } : { bodyObj: formDataOrObj, encryptRequest: true }),
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Could not update profile.", status);
  return data;
}

export function detectClientDeviceType() {
  if (typeof window === "undefined") return { device_type: "desktop", viewport_width: 1280 };
  const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
  const isMobileUa =
    Boolean(typeof navigator !== "undefined" && navigator.userAgentData?.mobile) ||
    /android|iphone|ipad|ipod|mobile|webos|blackberry|iemobile|opera mini/i.test(ua);
  const w = Number(window.innerWidth || 1280);
  return {
    device_type: isMobileUa || w < 768 ? "mobile" : "desktop",
    viewport_width: w,
  };
}

export async function punchAttendance(token, payload) {
  const deviceMeta = detectClientDeviceType();
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/attendance/`, {
    method: "POST",
    token,
    bodyObj: { ...payload, ...deviceMeta },
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Attendance punch failed.", status);
  return data;
}

export async function fetchAttendanceMonth(token, month) {
  const qs = month ? `?month=${encodeURIComponent(month)}` : "";
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/attendance/${qs}`, {
    token,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to fetch attendance calendar.", status);
  return data;
}

export async function submitAttendanceRequest(token, payload) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/attendance/requests/`, {
    method: "POST",
    token,
    bodyObj: payload,
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to submit attendance request.", status);
  return data.request;
}

export async function fetchWorkHub(token) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/work-logs/`, {
    token,
    encryptResponse: true,
    apiBase: API_BASE,
    dedupe: false,
  });
  if (!ok) throw apiErr(extractErrMessage(data, "Failed to load work hub."), status);
  return data;
}

export async function createWorkAssignment(token, payload) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/work-assignments/`, {
    method: "POST",
    token,
    bodyObj: payload,
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(extractErrMessage(data, "Failed to assign work."), status);
  return data;
}

export async function updateWorkAssignmentStatus(token, assignmentId, payload) {
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/work-assignments/${assignmentId}/status/`,
    {
      method: "POST",
      token,
      bodyObj: payload,
      encryptRequest: true,
      encryptResponse: true,
      apiBase: API_BASE,
    }
  );
  if (!ok) throw apiErr(extractErrMessage(data, "Failed to update work status."), status);
  return data.assignment;
}

export async function createWorkLog(token, formDataOrObj) {
  const isFd = formDataOrObj instanceof FormData;
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/work-logs/`, {
    method: "POST",
    token,
    ...(isFd ? { rawBody: formDataOrObj } : { bodyObj: formDataOrObj, encryptRequest: true }),
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(extractErrMessage(data, "Failed to submit work report."), status);
  return data;
}

export async function updateWorkLog(token, logId, formDataOrObj) {
  const isFd = formDataOrObj instanceof FormData;
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/work-logs/${logId}/`, {
    method: "PATCH",
    token,
    ...(isFd ? { rawBody: formDataOrObj } : { bodyObj: formDataOrObj, encryptRequest: true }),
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(extractErrMessage(data, "Failed to update work report."), status);
  return data;
}

export async function uploadWorkLogAttachments(token, logId, files) {
  const fd = new FormData();
  for (const f of files) {
    fd.append("attachments", f);
  }
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/work-logs/${logId}/attachments/`,
    {
      method: "POST",
      token,
      rawBody: fd,
      encryptResponse: true,
      apiBase: API_BASE,
    }
  );
  if (!ok) throw apiErr(extractErrMessage(data, "Failed to upload attachments."), status);
  return data;
}

export async function verifyWorkLog(token, logId, payload) {
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/work-logs/${logId}/verify/`,
    {
      method: "POST",
      token,
      bodyObj: payload,
      encryptRequest: true,
      encryptResponse: true,
      apiBase: API_BASE,
    }
  );
  if (!ok) throw apiErr(extractErrMessage(data, "Failed to verify work report."), status);
  return data;
}

export async function verifyWorkAttachment(token, attachmentId, payload) {
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/work-logs/attachments/${attachmentId}/verify/`,
    {
      method: "POST",
      token,
      bodyObj: payload,
      encryptRequest: true,
      encryptResponse: true,
      apiBase: API_BASE,
    }
  );
  if (!ok) throw apiErr(extractErrMessage(data, "Failed to verify document."), status);
  return data;
}

export async function fetchWorkAttachmentBlob(token, attachmentId, inline = true) {
  const res = await fetch(
    `${API_BASE}/employees/work-logs/attachments/${attachmentId}/download/?inline=${inline ? 1 : 0}`,
    {
      headers: {
        ...authHeaderFor(token),
      },
    }
  );
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw apiErr(extractErrMessage(errData, "Could not load document."), res.status);
  }
  const blob = await res.blob();
  return {
    blob,
    url: URL.createObjectURL(blob),
    contentType: res.headers.get("Content-Type") || blob.type || "application/octet-stream",
  };
}

export async function applyLeave(token, payload) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/leaves/`, {
    method: "POST",
    token,
    bodyObj: payload,
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to apply leave.", status);
  return data;
}

export async function managerFetchWorkspace(token) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/manager/team/`, {
    token,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to fetch team workspace.", status);
  return data;
}

export async function managerReviewLeave(token, pk, decision, comment) {
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/manager/leaves/${pk}/review/`,
    {
      method: "POST",
      token,
      bodyObj: { decision, comment },
      encryptRequest: true,
      encryptResponse: true,
      apiBase: API_BASE,
    }
  );
  if (!ok) throw apiErr(data.detail || "Failed to submit manager review.", status);
  return data.leave;
}

// ==============================================================================
// INTERNAL HR & ADMIN APIs
// ==============================================================================

export async function hrFetchStaffData(token, q = "") {
  const qs = q ? `?q=${encodeURIComponent(q)}` : "";
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/hr/staff/${qs}`, {
    token,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "HR access required.", status);
  return {
    staff: data.staff || [],
    managers: data.managers || [],
    reporting_options: data.reporting_options || {
      tls: [],
      deputy_managers: [],
      managers: [],
      hods: [],
      hrs: [],
    },
  };
}

export async function hrFetchStaff(token, q = "") {
  const res = await hrFetchStaffData(token, q);
  return res.staff;
}

export async function hrCreateStaff(token, payload) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/hr/staff/`, {
    method: "POST",
    token,
    bodyObj: payload,
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Could not onboard staff member.", status);
  return data;
}

export async function hrResendOnboarding(token, pk) {
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/hr/staff/${pk}/resend-onboarding/`,
    {
      method: "POST",
      token,
      encryptResponse: true,
      apiBase: API_BASE,
    }
  );
  if (!ok) throw apiErr(data.detail || "Could not resend onboarding credentials.", status);
  return data;
}

export async function hrDispatchOnboarding(token, pk) {
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/hr/staff/${pk}/dispatch-onboarding/`,
    {
      method: "POST",
      token,
      encryptResponse: true,
      apiBase: API_BASE,
    }
  );
  if (!ok) throw apiErr(data.detail || "Could not check SES & dispatch onboarding mail.", status);
  return data;
}

export async function hrResetEmployeeMfa(token, pk) {
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/hr/staff/${pk}/reset-mfa/`,
    {
      method: "POST",
      token,
      encryptResponse: true,
      apiBase: API_BASE,
    }
  );
  if (!ok) throw apiErr(data.detail || "Could not reset employee MFA.", status);
  return data;
}

export async function hrUpdateStaff(token, pk, payload) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/hr/staff/${pk}/`, {
    method: "PATCH",
    token,
    bodyObj: payload,
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Could not update employee.", status);
  return data.employee;
}

export async function executivePromoteStaff(token, pk, payload) {
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/executive/promote/${pk}/`,
    {
      method: "POST",
      token,
      bodyObj: payload,
      encryptRequest: true,
      encryptResponse: true,
      apiBase: API_BASE,
    }
  );
  if (!ok) throw apiErr(data.detail || "Could not apply promotion or rank change.", status);
  return data;
}

export async function hrFetchLeaves(token, statusFilter = "all") {
  const qs = statusFilter && statusFilter !== "all" ? `?status=${statusFilter}` : "";
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/hr/leaves/${qs}`, {
    token,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to fetch leave requests.", status);
  return data.leaves || [];
}

export async function hrDecideLeave(token, pk, statusVal, reviewNote = "") {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/hr/leaves/${pk}/`, {
    method: "PATCH",
    token,
    bodyObj: { status: statusVal, review_note: reviewNote },
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to update leave decision.", status);
  return data.leave;
}

export async function hrSendLeaveToManager(token, pk, managerId) {
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/hr/leaves/${pk}/send-to-manager/`,
    {
      method: "POST",
      token,
      bodyObj: { manager_id: managerId },
      encryptRequest: true,
      encryptResponse: true,
      apiBase: API_BASE,
    }
  );
  if (!ok) throw apiErr(data.detail || "Could not route leave to manager.", status);
  return data.leave;
}

export async function hrFetchAttendance(token, date = "") {
  const qs = date ? `?date=${encodeURIComponent(date)}` : "";
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/hr/attendance/${qs}`, {
    token,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to load attendance.", status);
  return data.records || [];
}

export async function hrMarkAttendance(token, payload) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/hr/attendance/mark/`, {
    method: "POST",
    token,
    bodyObj: payload,
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to update employee attendance.", status);
  return data.record;
}

export async function hrFetchAttendanceRequests(token) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/hr/attendance-requests/`, {
    token,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to load attendance requests.", status);
  return data.requests || [];
}

export async function hrDecideAttendanceRequest(token, pk, statusVal, reviewNote = "") {
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/hr/attendance-requests/${pk}/`,
    {
      method: "PATCH",
      token,
      bodyObj: { status: statusVal, review_note: reviewNote },
      encryptRequest: true,
      encryptResponse: true,
      apiBase: API_BASE,
    }
  );
  if (!ok) throw apiErr(data.detail || "Failed to process attendance request.", status);
  return data.request;
}

export async function hrFetchHolidays(token) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/hr/holidays/`, {
    token,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to load holidays.", status);
  return data.holidays || [];
}

export async function hrSaveHoliday(token, payload) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/hr/holidays/`, {
    method: "POST",
    token,
    bodyObj: payload,
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to save holiday.", status);
  return data.holiday;
}

export async function hrPreviewPayout(token, employeeId, month) {
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/hr/payouts/preview/?employee_id=${encodeURIComponent(
      employeeId
    )}&month=${encodeURIComponent(month)}`,
    {
      token,
      encryptResponse: true,
      apiBase: API_BASE,
    }
  );
  if (!ok) throw apiErr(data.detail || "Could not preview payroll.", status);
  return data.preview;
}

export async function hrFetchPayouts(token) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/hr/payouts/`, {
    token,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to fetch payouts.", status);
  return data.payouts || [];
}

export async function hrReleasePayout(token, payload) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/hr/payouts/`, {
    method: "POST",
    token,
    bodyObj: payload,
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to release payout.", status);
  return data.payout;
}

export async function hrApproveOvertime(token, recordId, payload) {
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/hr/attendance/${recordId}/overtime/`,
    {
      method: "POST",
      token,
      bodyObj: payload,
      encryptRequest: true,
      encryptResponse: true,
      apiBase: API_BASE,
    }
  );
  if (!ok) throw apiErr(data.detail || "Failed to update overtime approval.", status);
  return data.record;
}

// ==============================================================================
// TICKETS & NOTIFICATIONS APIs
// ==============================================================================

export async function fetchMyTickets(token) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/tickets/`, {
    token,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to load tickets.", status);
  return data.tickets || [];
}

export async function createTicket(token, payload) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/tickets/`, {
    method: "POST",
    token,
    bodyObj: payload,
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Could not submit ticket.", status);
  return data.ticket;
}

export async function replyTicket(token, ticketId, message) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/tickets/${ticketId}/`, {
    method: "POST",
    token,
    bodyObj: { message },
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Could not post reply.", status);
  return data.ticket;
}

export async function hrFetchTickets(token, statusFilter = "all") {
  const qs = statusFilter && statusFilter !== "all" ? `?status=${encodeURIComponent(statusFilter)}` : "";
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/hr/tickets/${qs}`, {
    token,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to load HR ticket queue.", status);
  return data.tickets || [];
}

export async function transferTicket(token, ticketId, payload) {
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/tickets/${ticketId}/transfer/`,
    {
      method: "POST",
      token,
      bodyObj: payload,
      encryptRequest: true,
      encryptResponse: true,
      apiBase: API_BASE,
    }
  );
  if (!ok) throw apiErr(data.detail || "Could not transfer ticket.", status);
  return data.ticket;
}

export async function decideTicket(token, ticketId, payload) {
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/tickets/${ticketId}/decide/`,
    {
      method: "POST",
      token,
      bodyObj: payload,
      encryptRequest: true,
      encryptResponse: true,
      apiBase: API_BASE,
    }
  );
  if (!ok) throw apiErr(data.detail || "Could not update ticket decision.", status);
  return data.ticket;
}

export async function fetchNotifications(token) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/notifications/`, {
    token,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to load notifications.", status);
  return data;
}

export async function markNotificationsRead(token, notificationId = null) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/notifications/`, {
    method: "POST",
    token,
    bodyObj: notificationId ? { notification_id: notificationId } : {},
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to mark read.", status);
  return data;
}

export async function fetchOfficialMails(token) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/mails/`, {
    token,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to load official mails.", status);
  return data.mails || [];
}

export async function replyOfficialMail(token, mailId, body) {
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/mails/${mailId}/reply/`,
    {
      method: "POST",
      token,
      bodyObj: { body },
      encryptRequest: true,
      encryptResponse: true,
      apiBase: API_BASE,
    }
  );
  if (!ok) throw apiErr(data.detail || "Failed to send mail reply.", status);
  return data.mail;
}

export async function hrFetchProfileRequests(token) {
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/hr/profile-requests/`,
    {
      token,
      encryptResponse: true,
      apiBase: API_BASE,
    }
  );
  if (!ok) throw apiErr(data.detail || "Failed to load profile update requests.", status);
  return data.profile_requests || [];
}

export async function hrDecideProfileRequest(token, requestId, statusChoice, reviewNote = "") {
  const { ok, status, data } = await secureRequest(
    `${API_BASE}/employees/hr/profile-requests/${requestId}/`,
    {
      method: "PATCH",
      token,
      bodyObj: { status: statusChoice, review_note: reviewNote },
      encryptRequest: true,
      encryptResponse: true,
      apiBase: API_BASE,
    }
  );
  if (!ok) throw apiErr(data.detail || "Could not update profile request.", status);
  return data.profile_request;
}
