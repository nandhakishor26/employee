import { secureRequest } from "../utils/networkCrypto";

const API_BASE = import.meta.env.VITE_API_BASE || "/api/v1";

function apiErr(message, status) {
  const e = new Error(message);
  e.status = status || 0;
  return e;
}

export async function employeeLogin(email, password) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/auth/login/`, {
    method: "POST",
    bodyObj: { email, password },
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Invalid employee credentials.", status);
  return data;
}

export async function employeeChangePassword(token, currentPassword, newPassword) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/auth/change-password/`, {
    method: "POST",
    token,
    bodyObj: { current_password: currentPassword, new_password: newPassword },
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Could not update password.", status);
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
    const err = apiErr(data.detail || "Failed to load workspace.", status);
    err.code = data?.code || "";
    throw err;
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
  return data.profile;
}

export async function punchAttendance(token, payload) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/attendance/`, {
    method: "POST",
    token,
    bodyObj: payload,
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Attendance punch failed.", status);
  return data.record;
}

export async function createWorkLog(token, payload) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/work-logs/`, {
    method: "POST",
    token,
    bodyObj: payload,
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to save work log.", status);
  return data.work_log;
}

export async function updateWorkLog(token, logId, payload) {
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/work-logs/${logId}/`, {
    method: "PATCH",
    token,
    bodyObj: payload,
    encryptRequest: true,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "Failed to update work log.", status);
  return data.work_log;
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
  return data.leave;
}

// ==============================================================================
// INTERNAL HR & SUPERUSER ADMIN APIs
// ==============================================================================

export async function hrFetchStaff(token, q = "") {
  const qs = q ? `?q=${encodeURIComponent(q)}` : "";
  const { ok, status, data } = await secureRequest(`${API_BASE}/employees/hr/staff/${qs}`, {
    token,
    encryptResponse: true,
    apiBase: API_BASE,
  });
  if (!ok) throw apiErr(data.detail || "HR access required.", status);
  return data.staff || [];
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
  if (!ok) throw apiErr(data.detail || "Could not create staff login.", status);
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
