import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { fetchAvatarDataUrl } from "../services/api";
import { buildVerifyUrl, generateBrandedVerifyQrDataUrl } from "./qrWithLogo";

async function blobToJpegDataUrl(blob) {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0);
  return canvas.toDataURL("image/jpeg", 0.92);
}

async function loadImageDataUrl(url, token = "") {
  if (!url && !token) return null;
  if (token) {
    try {
      const dataUri = await fetchAvatarDataUrl(token);
      if (dataUri && dataUri.startsWith("data:image/")) {
        const res = await fetch(dataUri);
        const blob = await res.blob();
        return await blobToJpegDataUrl(blob);
      }
    } catch {
      // Fall back to direct URL fetch below
    }
  }

  let targetUrl = url;
  if (url) {
    try {
      const parsed = new URL(url, window.location.origin);
      if (
        (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost") &&
        parsed.port === "8000" &&
        parsed.pathname.startsWith("/media/")
      ) {
        targetUrl = `${parsed.pathname}${parsed.search}`;
      }
    } catch {
      // Keep original url
    }
    try {
      const res = await fetch(targetUrl, {
        mode: targetUrl.startsWith("/") ? "same-origin" : "cors",
      });
      if (res.ok) {
        const blob = await res.blob();
        return await blobToJpegDataUrl(blob);
      }
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Generates an official, verifiable Single-Sided GramBasket Employee Virtual ID Card PDF.
 * Embeds the employee photograph and a scannable Level-H QR code (with GramBasket center logo).
 */
export async function downloadOfficialIdCardPdf(profile, token = "") {
  const empCode = profile?.employee_code || "GBT-EMP";
  const verifyUrl = buildVerifyUrl(profile?.verification_code, empCode);
  const [photoDataUrl, qrDataUrl] = await Promise.all([
    loadImageDataUrl(profile?.avatar_url, token),
    generateBrandedVerifyQrDataUrl(verifyUrl, 260),
  ]);

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  // Top Header Strip
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 32, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("GRAMBASKET PRIVATE LIMITED", 16, 15);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(199, 210, 254);
  doc.text("OFFICIAL SINGLE-SIDED DIGITAL PERSONNEL IDENTITY CARD", 16, 22);

  // Single-Sided Card Frame (Centered on A4)
  const cx = 38;
  const cy = 40;
  const cw = 134;
  const ch = 194;

  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(cx, cy, cw, ch, 5, 5, "FD");

  // Card Top Banner
  doc.setFillColor(49, 46, 129);
  doc.roundedRect(cx, cy, cw, 20, 5, 5, "F");
  doc.rect(cx, cy + 12, cw, 8, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("GRAMBASKET • AUTHORIZED STAFF ID", cx + cw / 2, cy + 10, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(199, 210, 254);
  doc.text(profile?.is_active ? "STATUS: ACTIVE" : "STATUS: INACTIVE", cx + cw / 2, cy + 16, {
    align: "center",
  });

  // Photo or Initials
  if (photoDataUrl) {
    doc.addImage(photoDataUrl, "JPEG", cx + 49, cy + 26, 36, 36, undefined, "FAST");
    doc.setDrawColor(79, 70, 229);
    doc.roundedRect(cx + 49, cy + 26, 36, 36, 2, 2, "S");
  } else {
    doc.setFillColor(238, 242, 255);
    doc.roundedRect(cx + 49, cy + 26, 36, 36, 4, 4, "F");
    doc.setTextColor(67, 56, 202);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    const initials = String(profile?.full_name || "GB")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || "")
      .join("");
    doc.text(initials || "GB", cx + cw / 2, cy + 48, { align: "center" });
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(String(profile?.full_name || "Employee"), cx + cw / 2, cy + 71, { align: "center" });

  doc.setTextColor(79, 70, 229);
  doc.setFontSize(10);
  doc.text(String(profile?.designation || "Associate"), cx + cw / 2, cy + 77, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(8.5);
  doc.text(
    `${profile?.position_label || profile?.role || ""} • ${profile?.department || "Operations"}`,
    cx + cw / 2,
    cy + 83,
    { align: "center" }
  );

  autoTable(doc, {
    startY: cy + 88,
    margin: { left: cx + 9 },
    tableWidth: cw - 18,
    theme: "striped",
    styles: { fontSize: 8.2, cellPadding: 1.8, textColor: [30, 41, 59] },
    columnStyles: { 0: { fontStyle: "bold", textColor: [71, 85, 105], cellWidth: 32 } },
    body: [
      ["Employee ID", empCode],
      ["Work Email", String(profile?.email || "—")],
      ["Mobile", String(profile?.phone || "Not Updated")],
      ["Employment", String(profile?.employment_type_label || "Full-Time")],
      ["Work Mode", String(profile?.work_mode_label || "On-Site")],
      ["Shift", String(profile?.shift_label || "General Day")],
      ["Joined On", String(profile?.date_of_joining || "Verified")],
      ["Blood Group", String(profile?.blood_group || "Not Set")],
    ],
  });

  // Real Scannable Branded QR Code
  const qx = cx + cw - 36;
  const qy = cy + ch - 43;
  if (qrDataUrl) {
    doc.addImage(qrDataUrl, "PNG", qx, qy, 28, 28, undefined, "FAST");
    doc.setDrawColor(203, 213, 225);
    doc.rect(qx, qy, 28, 28, "S");
  }

  doc.setFont("courier", "bold");
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text(`VID: ${profile?.verification_code || empCode}`, cx + 10, qy + 7);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text("Scan QR to verify live employment status", cx + 10, qy + 13);
  doc.text("HR Verification: hr@grambasket.in", cx + 10, qy + 18);
  doc.text("GramBasket Private Limited • Palnadu, AP", cx + 10, qy + 23);

  // Dark bottom footer strip inside single card
  doc.setFillColor(15, 23, 42);
  doc.rect(cx, cy + ch - 11, cw, 11, "F");
  doc.setTextColor(52, 211, 153);
  doc.setFont("courier", "bold");
  doc.setFontSize(8.5);
  doc.text(`OFFICIAL ID • ${empCode}`, cx + cw / 2, cy + ch - 4, { align: "center" });

  // Official Footer Statement on A4
  doc.setDrawColor(226, 232, 240);
  doc.line(16, 246, 194, 246);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    "Registered Office: GramBasket Private Limited, 37 Machavaram, Sattenapalle, Palnadu, Andhra Pradesh - 522435",
    16,
    253
  );
  doc.text(
    "CIN: U47912AP2025PTC120233  |  GSTIN: 37AAMCG1884H1Z7  |  HR Verification: hr@grambasket.in",
    16,
    258
  );
  doc.text(
    `Issued electronically on ${new Date().toLocaleDateString()} • Valid only while status is ACTIVE in GramBasket Employee Hub.`,
    16,
    263
  );

  doc.save(`${empCode}_Official_ID_Card.pdf`);
}

/**
 * Generates an official, itemized GramBasket Corporate Salary Payslip PDF
 * covering Attendance Days, Earnings, Statutory PF/ESIC Deductions, UTR & 1st-of-month release date.
 */
export function downloadOfficialPayslipPdf(profile, payout) {
  const empCode = payout?.employee_code || profile?.employee_code || "GBT-EMP";
  const empName = payout?.employee_name || profile?.full_name || "Employee";
  const month = payout?.month || "Statement";
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 34, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("GRAMBASKET PRIVATE LIMITED", 16, 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text("CIN: U47912AP2025PTC120233  •  37 Machavaram, Sattenapalle, Palnadu, AP - 522435", 16, 20);
  doc.text("OFFICIAL SALARY PAYSLIP & STATUTORY STATEMENT (RELEASED 1ST OF MONTH)", 16, 26);

  doc.setFillColor(238, 242, 255);
  doc.roundedRect(148, 8, 46, 18, 2, 2, "F");
  doc.setTextColor(49, 46, 129);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("PAY PERIOD", 171, 14, { align: "center" });
  doc.setFontSize(11);
  doc.text(String(month), 171, 22, { align: "center" });

  // Employee & Statutory Info Table
  autoTable(doc, {
    startY: 40,
    margin: { left: 16, right: 16 },
    theme: "grid",
    styles: { fontSize: 8.2, cellPadding: 2.5 },
    body: [
      ["Employee Name", String(empName), "Employee Code", empCode],
      ["Department", String(payout?.department || profile?.department || "—"), "Designation / Position", String(payout?.designation || profile?.designation || "—")],
      ["Work Email", String(profile?.email || "—"), "Date of Joining", String(profile?.date_of_joining || "—")],
      ["Release Date", String(payout?.release_date || "1st of Month"), "Payment Status", String(payout?.status || "paid").toUpperCase()],
      ["UTR / Bank Ref", String(payout?.payment_reference || "—"), "Bank / PAN", `${payout?.bank_account_masked || profile?.bank_account_masked || "—"} | ${payout?.pan_masked || profile?.pan_masked || "—"}`],
      [
        "PF Applicable / No.",
        payout?.pf_applicable ? `YES (${payout?.pf_number || payout?.uan_number || "Enrolled"})` : "Not Applicable",
        "ESIC Applicable / No.",
        payout?.esic_applicable ? `YES (${payout?.esic_number || "Enrolled"})` : "Not Applicable",
      ],
    ],
  });

  // Monthly Attendance Breakdown Table
  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 6,
    margin: { left: 16, right: 16 },
    theme: "grid",
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold" },
    styles: { fontSize: 8.2, cellPadding: 2.5, halign: "center" },
    head: [["Working Days", "Present Days", "Half Days", "Paid Leaves", "Week Offs", "Absent Days"]],
    body: [
      [
        String(payout?.working_days ?? 30),
        String(payout?.present_days ?? "0"),
        String(payout?.half_days ?? 0),
        String(payout?.paid_leave_days ?? 0),
        String(payout?.week_off_days ?? 0),
        String(payout?.absent_days ?? 0),
      ],
    ],
  });

  const basic = Number(payout?.basic_pay || 0);
  const hra = Number(payout?.hra || 0);
  const conv = Number(payout?.conveyance_allowance || 0);
  const med = Number(payout?.medical_allowance || 0);
  const allow = Number(payout?.allowances || 0);
  const bonus = Number(payout?.bonus || 0);
  const gross = Number(payout?.gross_earnings || basic + hra + conv + med + allow + bonus);

  const pfEmp = Number(payout?.pf_employee || 0);
  const esicEmp = Number(payout?.esic_employee || 0);
  const ptax = Number(payout?.professional_tax || 0);
  const tds = Number(payout?.tds_deduction || 0);
  const otherDed = Number(payout?.deductions || 0);
  const totalDed = Number(payout?.total_deductions || pfEmp + esicEmp + ptax + tds + otherDed);
  const net = Number(payout?.net_payout || Math.max(0, gross - totalDed));

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 6,
    margin: { left: 16, right: 16 },
    theme: "striped",
    headStyles: { fillColor: [49, 46, 129], textColor: [255, 255, 255], fontStyle: "bold" },
    styles: { fontSize: 8.5, cellPadding: 2.8 },
    head: [["Earnings Component", "Amount (INR)", "Deductions Component", "Amount (INR)"]],
    body: [
      ["Basic Pay", `INR ${basic.toFixed(2)}`, "Provident Fund (PF Employee)", `INR ${pfEmp.toFixed(2)}`],
      ["House Rent Allowance (HRA)", `INR ${hra.toFixed(2)}`, "ESIC Contribution (Employee)", `INR ${esicEmp.toFixed(2)}`],
      ["Conveyance Allowance", `INR ${conv.toFixed(2)}`, "Professional Tax (PT)", `INR ${ptax.toFixed(2)}`],
      ["Medical Allowance", `INR ${med.toFixed(2)}`, "TDS / Income Tax", `INR ${tds.toFixed(2)}`],
      ["Special Allowances", `INR ${allow.toFixed(2)}`, "LOP / Other Deductions", `INR ${otherDed.toFixed(2)}`],
      ["Bonus / Incentives", `INR ${bonus.toFixed(2)}`, "Employer PF / ESIC (Info)", `INR ${(Number(payout?.pf_employer || 0) + Number(payout?.esic_employer || 0)).toFixed(2)}`],
      ["TOTAL GROSS EARNINGS", `INR ${gross.toFixed(2)}`, "TOTAL DEDUCTIONS", `INR ${totalDed.toFixed(2)}`],
    ],
  });

  const boxY = doc.lastAutoTable.finalY + 7;
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(16, 185, 129);
  doc.roundedRect(16, boxY, 178, 22, 3, 3, "FD");
  doc.setTextColor(6, 95, 70);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("NET SALARY PAYABLE (CREDITED VIA UTR)", 22, boxY + 9);
  doc.setFontSize(14);
  doc.text(`INR ${net.toFixed(2)}`, 188, boxY + 13, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`UTR: ${payout?.payment_reference || "Pending"}  |  Remarks: ${payout?.remarks || "Monthly Salary Payout"}`, 22, boxY + 17);

  const fy = boxY + 32;
  doc.setDrawColor(226, 232, 240);
  doc.line(16, fy, 194, fy);
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8);
  doc.text(
    "This is an official computer-generated salary payslip issued by GramBasket Private Limited and does not require a physical signature.",
    16,
    fy + 6
  );
  doc.text(
    `Verification Code: ${profile?.verification_code || empCode}  |  For payroll or HR queries, contact official HR at hr@grambasket.in`,
    16,
    fy + 11
  );

  doc.save(`${empCode}_Payslip_${month}.pdf`);
}
