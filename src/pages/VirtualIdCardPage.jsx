import React, { useEffect, useMemo, useState } from "react";
import { BadgeCheck, Download, ExternalLink, Loader2, ShieldCheck } from "lucide-react";
import { downloadOfficialIdCardPdf } from "../utils/pdfGenerators";
import { buildVerifyUrl, generateBrandedVerifyQrDataUrl } from "../utils/qrWithLogo";

export default function VirtualIdCardPage({ profile, token = "" }) {
  const [downloading, setDownloading] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");

  const initials = useMemo(() => {
    const parts = String(profile?.full_name || "GB").trim().split(/\s+/);
    return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || "").join("") || "GB";
  }, [profile?.full_name]);

  const verifyUrl = useMemo(
    () => buildVerifyUrl(profile?.verification_code, profile?.employee_code),
    [profile?.verification_code, profile?.employee_code]
  );

  useEffect(() => {
    let active = true;
    generateBrandedVerifyQrDataUrl(verifyUrl, 240).then((url) => {
      if (active) setQrDataUrl(url);
    });
    return () => {
      active = false;
    };
  }, [verifyUrl]);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      await downloadOfficialIdCardPdf(profile, token);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Digital Virtual ID Card</h2>
          <p className="text-xs text-slate-500">
            Single-sided official personnel ID with scannable GramBasket verification QR code.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={verifyUrl}
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Test QR Verification Page
          </a>
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadPdf}
            className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-60"
          >
            {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Download Official ID (PDF)
          </button>
        </div>
      </div>

      {/* Single-Sided Official Digital ID Card */}
      <div className="w-full max-w-md mx-auto rounded-3xl overflow-hidden shadow-xl border border-slate-200 bg-white">
        <div className="bg-gradient-to-br from-slate-950 via-brand-900 to-indigo-700 px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="GramBasket"
              className="h-10 w-10 rounded-xl bg-white p-1 object-contain"
            />
            <div>
              <div className="text-sm font-extrabold tracking-tight">GRAMBASKET PVT. LTD.</div>
              <div className="text-[10px] uppercase tracking-widest text-indigo-200">
                Authorized Personnel ID Card
              </div>
            </div>
          </div>
          <BadgeCheck className="w-6 h-6 text-emerald-400 shrink-0" />
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center gap-4">
            <div className="w-24 h-24 rounded-2xl shrink-0 overflow-hidden border-4 border-brand-100 bg-brand-600 text-white flex items-center justify-center text-2xl font-extrabold shadow-md">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.full_name}
                  className="w-full h-full object-cover"
                />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold uppercase mb-1">
                <ShieldCheck className="w-3 h-3" />
                {profile?.is_active ? "Active Employee" : "Inactive"}
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 truncate">
                {profile?.full_name}
              </h3>
              <p className="text-xs font-bold text-brand-600 truncate">
                {profile?.designation}
              </p>
              <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                {profile?.position_label || profile?.role} • {profile?.department}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs">
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-400">Employee ID</div>
              <div className="font-mono font-extrabold text-slate-900 text-sm">
                {profile?.employee_code}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-400">Work Mode</div>
              <div className="font-bold text-slate-800">{profile?.work_mode_label || "On-Site"}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-400">Joined On</div>
              <div className="font-bold text-slate-800">{profile?.date_of_joining || "Verified"}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-400">Blood Group</div>
              <div className="font-bold text-rose-600">{profile?.blood_group || "Not Set"}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-400">Mobile</div>
              <div className="font-bold text-slate-800">{profile?.phone || "Not Updated"}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-bold text-slate-400">Shift</div>
              <div className="font-bold text-slate-800 truncate">
                {profile?.shift_label || "General Day"}
              </div>
            </div>
            <div className="col-span-2">
              <div className="text-[10px] uppercase font-bold text-slate-400">Official Email</div>
              <div className="font-bold text-slate-800 truncate">{profile?.email || "—"}</div>
            </div>
          </div>

          {/* Scannable Branded QR Code with Center Logo */}
          <div className="flex items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <div className="space-y-1 text-[11px] text-slate-500">
              <div className="text-[10px] uppercase font-bold text-slate-400">
                Scan QR to Authenticate
              </div>
              <div className="font-mono font-extrabold text-slate-900">
                {profile?.verification_code}
              </div>
              <div className="leading-relaxed">
                37 Machavaram, Sattenapalle, Palnadu, AP 522435
                <br />
                HR Desk: <strong className="text-slate-700">hr@grambasket.in</strong>
              </div>
            </div>
            <a
              href={verifyUrl}
              target="_blank"
              rel="noreferrer"
              title="Open Public ID Verification Page"
              className="p-1.5 rounded-2xl border-2 border-slate-200 bg-white shrink-0 shadow-sm hover:border-brand-400 transition"
            >
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR Verify ${profile?.employee_code}`}
                  className="w-24 h-24 rounded-lg block"
                />
              ) : (
                <div className="w-24 h-24 flex items-center justify-center">
                  <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
                </div>
              )}
            </a>
          </div>
        </div>

        <div className="px-6 py-3 bg-slate-900 text-white text-[10px] font-mono flex items-center justify-between">
          <span>CIN: U47912AP2025PTC120233</span>
          <span className="text-emerald-400 font-bold">{profile?.employee_code}</span>
        </div>
      </div>
    </div>
  );
}
