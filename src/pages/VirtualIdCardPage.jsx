import React, { useMemo, useState } from "react";
import { BadgeCheck, Building2, Download, Phone, RefreshCw, ShieldCheck } from "lucide-react";
import { downloadOfficialIdCardPdf } from "../utils/pdfGenerators";

function buildDeterministicMatrix(seed) {
  const size = 7;
  const cells = [];
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const bit = ((hash >>> ((r * size + c) % 24)) ^ (r * 3 + c * 5)) & 1;
      const isCorner = (r < 2 && c < 2) || (r < 2 && c > 4) || (r > 4 && c < 2);
      cells.push({ r, c, fill: isCorner || bit === 1 });
    }
  }
  return cells;
}

export default function VirtualIdCardPage({ profile }) {
  const [flipped, setFlipped] = useState(false);

  const initials = useMemo(() => {
    const parts = String(profile?.full_name || "GB").trim().split(/\s+/);
    return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || "").join("") || "GB";
  }, [profile?.full_name]);

  const matrix = useMemo(
    () => buildDeterministicMatrix(profile?.verification_code || profile?.employee_code || "GBT"),
    [profile?.verification_code, profile?.employee_code]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Digital Virtual ID Card</h2>
          <p className="text-xs text-slate-500">
            Official verified GramBasket Private Limited personnel credential & verification matrix.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-4 h-4" />
            {flipped ? "Show Front" : "Show Back"}
          </button>
          <button
            type="button"
            onClick={() => downloadOfficialIdCardPdf(profile)}
            className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
          >
            <Download className="w-4 h-4" />
            Download Official ID (PDF)
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        {/* Interactive Front Card */}
        <div
          className={`w-full max-w-sm mx-auto rounded-3xl overflow-hidden shadow-xl border border-slate-200 bg-white ${
            flipped ? "hidden lg:block" : "block"
          }`}
        >
          <div className="bg-gradient-to-br from-slate-900 via-brand-900 to-indigo-700 px-6 py-5 text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img src="/logo.png" alt="GramBasket" className="h-9 w-9 rounded-lg bg-white p-1 object-contain" />
              <div>
                <div className="text-sm font-extrabold tracking-tight">GRAMBASKET PVT. LTD.</div>
                <div className="text-[10px] uppercase tracking-widest text-indigo-200">
                  Authorized Staff ID
                </div>
              </div>
            </div>
            <BadgeCheck className="w-6 h-6 text-emerald-400" />
          </div>

          <div className="p-6 text-center space-y-4">
            <div className="w-24 h-24 rounded-2xl mx-auto overflow-hidden border-4 border-brand-100 bg-brand-600 text-white flex items-center justify-center text-2xl font-extrabold shadow-md">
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

            <div>
              <h3 className="text-xl font-extrabold text-slate-900">{profile?.full_name}</h3>
              <p className="text-xs font-bold text-brand-600 mt-0.5">{profile?.designation}</p>
              <span className="inline-block mt-2 px-3 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold uppercase">
                {profile?.department} • {profile?.role}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-left bg-slate-50 p-3.5 rounded-2xl border border-slate-200 text-xs">
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400">Employee ID</div>
                <div className="font-mono font-extrabold text-slate-900">
                  {profile?.employee_code}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400">Joined On</div>
                <div className="font-bold text-slate-800">{profile?.date_of_joining}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400">Blood Group</div>
                <div className="font-bold text-rose-600">{profile?.blood_group || "Not Set"}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400">Status</div>
                <div className="font-bold text-emerald-600">
                  {profile?.is_active ? "ACTIVE" : "INACTIVE"}
                </div>
              </div>
            </div>
          </div>

          <div className="px-6 py-3 bg-slate-900 text-white text-[11px] font-mono flex items-center justify-between">
            <span>VERIFICATION KEY</span>
            <span className="text-emerald-400 font-bold">{profile?.verification_code}</span>
          </div>
        </div>

        {/* Back Side / Verification Details */}
        <div
          className={`w-full max-w-sm mx-auto rounded-3xl overflow-hidden shadow-xl border border-slate-200 bg-white ${
            flipped ? "block" : "hidden lg:block"
          }`}
        >
          <div className="px-6 py-4 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Identity Verification & Emergency Info
            </span>
            <ShieldCheck className="w-5 h-5 text-brand-600" />
          </div>

          <div className="p-6 space-y-5 text-xs">
            <div className="flex items-center justify-center">
              <div className="p-3 rounded-2xl border-2 border-slate-200 bg-white shadow-sm">
                <svg width="112" height="112" viewBox="0 0 70 70" className="block">
                  {matrix.map((cell, idx) => (
                    <rect
                      key={idx}
                      x={cell.c * 10 + 1}
                      y={cell.r * 10 + 1}
                      width="8"
                      height="8"
                      rx="1.5"
                      fill={cell.fill ? "#0f172a" : "#f1f5f9"}
                    />
                  ))}
                </svg>
              </div>
            </div>

            <div className="text-center">
              <div className="font-mono text-xs font-extrabold text-slate-900">
                {profile?.verification_code}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Scan or match against GramBasket HR Registry
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <div className="flex items-start gap-2">
                <Phone className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[10px] uppercase font-bold text-slate-400">
                    Contact & Emergency
                  </div>
                  <div className="font-semibold text-slate-800">
                    Work Phone: {profile?.phone || "Not updated"}
                  </div>
                  <div className="text-slate-600">
                    Emergency: {profile?.emergency_contact || "Not updated"}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Building2 className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[10px] uppercase font-bold text-slate-400">
                    Registered Office
                  </div>
                  <div className="text-slate-600">
                    GramBasket Private Limited, 37 Machavaram, Sattenapalle, Palnadu, AP 522435
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
