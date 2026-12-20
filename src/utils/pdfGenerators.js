import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Generates an official, verifiable GramBasket Employee Virtual ID Card PDF.
 * Saved directly as `<EmployeeCode>_Official_ID_Card.pdf`.
 */
export function downloadOfficialIdCardPdf(profile) {
  const empCode = profile?.employee_code || "GBT-EMP";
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
  doc.text("OFFICIAL DIGITAL PERSONNEL IDENTITY CARD & AUTHENTICATION", 16, 22);

  // Card Container Box (Front + Back Side by Side)
  const drawCardOutline = (x, y, w, h, title) => {
    doc.setDrawColor(203, 213, 225);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(x, y, w, h, 4, 4, "FD");
    doc.setFillColor(49, 46, 129);
    doc.roundedRect(x, y, w, 16, 4, 4, "F");
    doc.rect(x, y + 10, w, 6, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text(title, x + 5, y + 10);
  };

  // FRONT CARD
  drawCardOutline(16, 42, 86, 126, "GRAMBASKET • AUTHORIZED STAFF");
  doc.setFillColor(238, 242, 255);
  doc.roundedRect(44, 65, 30, 30, 4, 4, "F");
  doc.setTextColor(67, 56, 202);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  const initials = String(profile?.full_name || "GB")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
  doc.text(initials || "GB", 59, 83, { align: "center" });

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.text(String(profile?.full_name || "Employee"), 59, 105, { align: "center" });

  doc.setTextColor(79, 70, 229);
  doc.setFontSize(9);
  doc.text(String(profile?.designation || "Associate"), 59, 111, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(8);
  doc.text(`${profile?.department || "Operations"} • ${String(profile?.role || "employee").toUpperCase()}`, 59, 116, { align: "center" });

  autoTable(doc, {
    startY: 122,
    margin: { left: 21 },
    tableWidth: 76,
    theme: "plain",
    styles: { fontSize: 7.5, cellPadding: 1.5, textColor: [30, 41, 59] },
    columnStyles: { 0: { fontStyle: "bold", textColor: [100, 116, 139], cellWidth: 30 } },
    body: [
      ["Employee ID:", empCode],
      ["Date of Joining:", String(profile?.date_of_joining || "Verified")],
      ["Blood Group:", String(profile?.blood_group || "Not Provided")],
      ["Account Status:", profile?.is_active ? "ACTIVE" : "INACTIVE"],
    ],
  });

  doc.setFillColor(15, 23, 42);
  doc.rect(16, 157, 86, 11, "F");
  doc.setTextColor(52, 211, 153);
  doc.setFont("courier", "bold");
  doc.setFontSize(8);
  doc.text(`VID: ${profile?.verification_code || "GBT-VID"}`, 59, 164, { align: "center" });

  // BACK CARD
  drawCardOutline(108, 42, 86, 126, "IDENTITY VERIFICATION & HR");
  const vcode = String(profile?.verification_code || empCode);
  let h = 2166136261;
  for (let i = 0; i < vcode.length; i += 1) {
    h ^= vcode.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const qx = 135;
  const qy = 65;
  for (let r = 0; r < 7; r += 1) {
    for (let c = 0; c < 7; c += 1) {
      const bit = ((h >>> ((r * 7 + c) % 24)) ^ (r * 3 + c * 5)) & 1;
      const isCorner = (r < 2 && c < 2) || (r < 2 && c > 4) || (r > 4 && c < 2);
      if (isCorner || bit === 1) {
        doc.setFillColor(15, 23, 42);
      } else {
        doc.setFillColor(241, 245, 249);
      }
      doc.rect(qx + c * 4.5, qy + r * 4.5, 4, 4, "F");
    }
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont("courier", "bold");
  doc.setFontSize(8.5);
  doc.text(vcode, 151, 103, { align: "center" });

  autoTable(doc, {
    startY: 110,
    margin: { left: 113 },
    tableWidth: 76,
    theme: "plain",
    styles: { fontSize: 7.5, cellPadding: 1.5, textColor: [30, 41, 59] },
    columnStyles: { 0: { fontStyle: "bold", textColor: [100, 116, 139], cellWidth: 26 } },
    body: [
      ["Work Email:", String(profile?.email || "—")],
      ["Mobile:", String(profile?.phone || "Not Updated")],
      ["Emergency:", String(profile?.emergency_contact || "Not Updated")],
      ["HR Contact:", "hr@grambasket.in"],
    ],
  });

  // Official Footer Statement
  doc.setDrawColor(226, 232, 240);
  doc.line(16, 182, 194, 182);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    "Registered Office: GramBasket Private Limited, 37 Machavaram, Sattenapalle, Palnadu, Andhra Pradesh - 522435",
    16,
    189
  );
  doc.text(
    "CIN: U47912AP2025PTC120233  |  GSTIN: 37AAMCG1884H1Z7  |  HR Verification: hr@grambasket.in",
    16,
    194
  );
  doc.text(
    `Issued electronically on ${new Date().toLocaleDateString()} • Valid only while status is ACTIVE in GramBasket Employee Hub.`,
    16,
    199
  );

  doc.save(`${empCode}_Official_ID_Card.pdf`);
}

/**
 * Generates an official, itemized GramBasket Corporate Salary Payslip PDF.
 * Saved directly as `<EmployeeCode>_Payslip_<Month>.pdf`.
 */
export function downloadOfficialPayslipPdf(profile, payout) {
  const empCode = profile?.employee_code || "GBT-EMP";
  const month = payout?.month || "Statement";
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  // Company Banner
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
  doc.text("OFFICIAL SALARY PAYSLIP & EARNINGS STATEMENT", 16, 26);

  doc.setFillColor(238, 242, 255);
  doc.roundedRect(148, 8, 46, 18, 2, 2, "F");
  doc.setTextColor(49, 46, 129);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("PAY PERIOD", 171, 14, { align: "center" });
  doc.setFontSize(11);
  doc.text(String(month), 171, 22, { align: "center" });

  // Employee Details Table
  autoTable(doc, {
    startY: 42,
    margin: { left: 16, right: 16 },
    theme: "grid",
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold" },
    styles: { fontSize: 8.5, cellPadding: 3 },
    body: [
      ["Employee Name", String(profile?.full_name || "—"), "Employee Code", empCode],
      ["Department", String(profile?.department || "—"), "Designation", String(profile?.designation || "—")],
      ["Work Email", String(profile?.email || "—"), "Date of Joining", String(profile?.date_of_joining || "—")],
      ["UTR / Reference", String(payout?.payment_reference || "—"), "Payment Status", String(payout?.status || "paid").toUpperCase()],
    ],
  });

  const basic = Number(payout?.basic_pay || 0);
  const hra = Number(payout?.hra || 0);
  const allow = Number(payout?.allowances || 0);
  const bonus = Number(payout?.bonus || 0);
  const gross = basic + hra + allow + bonus;
  const deduct = Number(payout?.deductions || 0);
  const net = Number(payout?.net_payout || 0);

  // Earnings & Deductions Table
  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 8,
    margin: { left: 16, right: 16 },
    theme: "striped",
    headStyles: { fillColor: [49, 46, 129], textColor: [255, 255, 255], fontStyle: "bold" },
    styles: { fontSize: 9, cellPadding: 3.5 },
    head: [["Salary Component", "Category", "Amount (INR)"]],
    body: [
      ["Basic Pay", "Earnings", `INR ${basic.toFixed(2)}`],
      ["House Rent Allowance (HRA)", "Earnings", `INR ${hra.toFixed(2)}`],
      ["Special & Conveyance Allowances", "Earnings", `INR ${allow.toFixed(2)}`],
      ["Performance Bonus / Incentives", "Earnings", `INR ${bonus.toFixed(2)}`],
      ["Gross Earnings", "Subtotal", `INR ${gross.toFixed(2)}`],
      ["Statutory Deductions (PF / TDS / Other)", "Deductions", `- INR ${deduct.toFixed(2)}`],
    ],
  });

  // Net Salary Summary Box
  const boxY = doc.lastAutoTable.finalY + 8;
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(16, 185, 129);
  doc.roundedRect(16, boxY, 178, 22, 3, 3, "FD");
  doc.setTextColor(6, 95, 70);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("NET SALARY PAYABLE (CREDITED)", 22, boxY + 9);
  doc.setFontSize(14);
  doc.text(`INR ${net.toFixed(2)}`, 188, boxY + 13, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`Remarks: ${payout?.remarks || "Monthly Salary Payout"}`, 22, boxY + 17);

  // Official Footer Disclaimer
  const fy = boxY + 34;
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
