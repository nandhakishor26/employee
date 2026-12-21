import React, { useEffect, useState } from "react";
import {
  BadgeCheck,
  Building2,
  Calendar,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { fetchPublicVerifyId } from "../services/api";

export default function PublicVerifyIdPage({ code }) {
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    fetchPublicVerifyId(code)
      .then((res) => {
        if (active) setRecord(res);
      })
      .catch((err) => {
        if (active) setError(err.message || "Employee ID could not be verified.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [code]);

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-slate-950 via-brand-900 to-indigo-950 flex flex-col justify-between">
      <header className="bg-slate-950/70 backdrop-blur border-b border-slate-800 px-4 sm:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="GramBasket"
            className="h-9 w-9 rounded-lg bg-white p-1 object-contain"
          />
          <div>
            <div className="text-sm font-extrabold text-white">GramBasket Private Limited</div>
            <div className="text-[11px] text-indigo-300">Official Digital ID Card Verification</div>
          </div>
        </div>
        <a
          href="/"
          className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition"
        >
          Employee Portal Login
        </a>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
          {loading ? (
            <div className="p-12 flex flex-col items-center gap-3 text-slate-500 text-xs font-semibold">
              <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
              Verifying GramBasket Digital Credential...
            </div>
          ) : error || !record ? (
            <div className="p-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-600 mx-auto flex items-center justify-center">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <h1 className="text-lg font-extrabold text-slate-900">Credential Not Verified</h1>
              <p className="text-xs text-slate-600">
                {error || "No active GramBasket employee record matches this QR code."}
              </p>
              <div className="text-[11px] font-mono text-slate-400">Ref: {code}</div>
            </div>
          ) : (
            <>
              <div
                className={`px-6 py-4 flex items-center justify-between text-white ${
                  record.verified
                    ? "bg-gradient-to-r from-emerald-600 to-teal-600"
                    : "bg-gradient-to-r from-rose-600 to-red-700"
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
                  {record.verified ? (
                    <>
                      <ShieldCheck className="w-5 h-5" /> Official Verified Employee
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="w-5 h-5" /> Credential Inactive / Suspended
                    </>
                  )}
                </div>
                <BadgeCheck className="w-5 h-5" />
              </div>

              <div className="p-6 space-y-5 text-xs">
                <div className="flex items-center gap-4">
                  <div className="w-24 h-24 rounded-2xl overflow-hidden border-4 border-brand-100 bg-brand-600 text-white flex items-center justify-center text-2xl font-extrabold shrink-0 shadow">
                    {record.avatar_url ? (
                      <img
                        src={record.avatar_url}
                        alt={record.full_name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      (record.full_name || "GB").slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900">{record.full_name}</h2>
                    <p className="text-xs font-bold text-brand-600">{record.designation}</p>
                    <span className="inline-flex items-center gap-1 mt-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                      <UserCheck className="w-3 h-3" />
                      {record.position_label} • {record.department}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <div>
                    <div className="text-[10px] uppercase font-bold text-slate-400">Employee ID</div>
                    <div className="font-mono font-extrabold text-slate-900 text-sm">
                      {record.employee_code}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-bold text-slate-400">Employment Type</div>
                    <div className="font-bold text-slate-800">{record.employment_type_label}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-bold text-slate-400">Joined On</div>
                    <div className="font-bold text-slate-800 inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {record.date_of_joining || "Verified"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-bold text-slate-400">Work Mode</div>
                    <div className="font-bold text-slate-800">{record.work_mode_label}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-bold text-slate-400">Blood Group</div>
                    <div className="font-bold text-rose-600">{record.blood_group || "Not Set"}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase font-bold text-slate-400">Status</div>
                    <div
                      className={`font-extrabold ${
                        record.verified ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      {record.verified ? "ACTIVE" : "INACTIVE"}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                  <Building2 className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <div>
                    Authenticated by <strong>GramBasket Private Limited</strong>
                    <br />
                    Verification Key:{" "}
                    <span className="font-mono font-bold text-slate-800">
                      {record.verification_code}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </main>

      <footer className="bg-slate-950/90 border-t border-slate-800 px-4 py-3 text-[11px] text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-1">
        <div>© 2026 GramBasket Private Limited • CIN: U47912AP2025PTC120233</div>
        <div>HR Verification: hr@grambasket.in • Made in Palnadu</div>
      </footer>
    </div>
  );
}
