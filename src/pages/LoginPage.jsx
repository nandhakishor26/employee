import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Smartphone,
  Timer,
  XCircle,
} from "lucide-react";
import TurnstileWidget from "../components/TurnstileWidget";
import {
  employeeForgotPassword,
  employeeLogin,
  employeeMfaConfirmSetup,
  employeeMfaVerify,
  employeeMfaVerifyInitial,
  employeeResetPassword,
  fetchSecurityConfig,
} from "../services/api";
import { getPasswordChecks, isStrongPassword } from "../utils/passwordPolicy";

export default function LoginPage({ onSuccess }) {
  // "login" | "mfa_setup" | "mfa_verify" | "forgot_email" | "forgot_reset"
  const [mode, setMode] = useState("login");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Security Config / Cloudflare Turnstile
  const [securityCfg, setSecurityCfg] = useState({
    turnstile_enabled: false,
    turnstile_site_key: "",
  });
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  // MFA Setup & Verification states
  const [mfaChallenge, setMfaChallenge] = useState(null);
  const [mfaQrDataUrl, setMfaQrDataUrl] = useState("");
  const [mfaOtp1, setMfaOtp1] = useState("");
  const [mfaOtp2, setMfaOtp2] = useState("");
  const [mfaStepToken, setMfaStepToken] = useState("");
  const [mfaLoginOtp, setMfaLoginOtp] = useState("");
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(30);

  // Forgot password states
  const [resetEmail, setResetEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  const checks = getPasswordChecks(newPassword);

  useEffect(() => {
    let active = true;
    fetchSecurityConfig()
      .then((cfg) => {
        if (active) setSecurityCfg(cfg || {});
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Generate local QR code whenever MFA setup payload changes
  useEffect(() => {
    let mounted = true;
    if (mode === "mfa_setup" && mfaChallenge?.otpauth_uri) {
      QRCode.toDataURL(mfaChallenge.otpauth_uri, {
        width: 220,
        margin: 1,
        color: { dark: "#0f172a", light: "#ffffff" },
      })
        .then((url) => {
          if (mounted) setMfaQrDataUrl(url);
        })
        .catch(() => {
          if (mounted) setMfaQrDataUrl("");
        });
    } else {
      setMfaQrDataUrl("");
    }
    return () => {
      mounted = false;
    };
  }, [mode, mfaChallenge?.otpauth_uri]);

  // Live 30s TOTP countdown ring indicator while on MFA screen
  useEffect(() => {
    if (mode !== "mfa_setup" && mode !== "mfa_verify") return undefined;
    const tick = () => {
      const rem = 30 - (Math.floor(Date.now() / 1000) % 30);
      setSecondsLeft(rem || 30);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [mode]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setInfoMsg("");
    if (securityCfg.turnstile_enabled && !turnstileToken) {
      setError("Please complete Cloudflare security verification before signing in.");
      return;
    }
    setLoading(true);
    try {
      const data = await employeeLogin(identifier.trim(), password, turnstileToken);
      if (data?.token) {
        onSuccess(data);
        return;
      }
      if (data?.mfa_setup_required) {
        setMfaChallenge(data);
        setMfaOtp1("");
        setMfaOtp2("");
        setMfaStepToken("");
        setCopiedSecret(false);
        setMode("mfa_setup");
        return;
      }
      if (data?.mfa_required) {
        setMfaChallenge(data);
        setMfaLoginOtp("");
        setMode("mfa_verify");
        return;
      }
      onSuccess(data);
    } catch (err) {
      setError(err.message || "Invalid employee portal credentials.");
      setTurnstileToken("");
      setTurnstileResetKey((k) => k + 1);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyFirstSetupOtp = async (e) => {
    e.preventDefault();
    setError("");
    setInfoMsg("");
    setLoading(true);
    try {
      const res = await employeeMfaVerifyInitial(mfaChallenge?.mfa_challenge_token, mfaOtp1.trim());
      setMfaStepToken(res.mfa_step_token);
      setInfoMsg(
        res.detail ||
          "1st OTP verified! Enter the next rotating 6-digit code from Google Authenticator to confirm sync."
      );
    } catch (err) {
      setError(err.message || "Could not verify 1st OTP code.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmSetupOtp2 = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await employeeMfaConfirmSetup({
        mfa_challenge_token: mfaChallenge?.mfa_challenge_token,
        mfa_step_token: mfaStepToken,
        otp_2: mfaOtp2.trim(),
      });
      onSuccess(res);
    } catch (err) {
      setError(err.message || "Invalid 2nd confirmation OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmWithSingleOtp = async () => {
    setError("");
    setLoading(true);
    try {
      const res = await employeeMfaConfirmSetup({
        mfa_challenge_token: mfaChallenge?.mfa_challenge_token,
        mfa_step_token: mfaStepToken,
        otp_1: mfaOtp1.trim(),
        confirm_single: true,
      });
      onSuccess(res);
    } catch (err) {
      setError(err.message || "Could not complete MFA registration.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyLoginMfa = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await employeeMfaVerify(mfaChallenge?.mfa_challenge_token, mfaLoginOtp.trim());
      onSuccess(res);
    } catch (err) {
      setError(err.message || "Invalid Google Authenticator code.");
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError("");
    setInfoMsg("");
    if (securityCfg.turnstile_enabled && !turnstileToken) {
      setError("Please complete Cloudflare security verification first.");
      return;
    }
    setLoading(true);
    try {
      const res = await employeeForgotPassword(resetEmail.trim(), turnstileToken);
      setResetEmail(res.email || resetEmail.trim());
      setInfoMsg(res.detail || "6-digit OTP sent to your email.");
      setMode("forgot_reset");
      setTurnstileToken("");
      setTurnstileResetKey((k) => k + 1);
    } catch (err) {
      setError(err.message || "Could not send password reset OTP.");
      setTurnstileToken("");
      setTurnstileResetKey((k) => k + 1);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError("");
    if (newPassword !== confirmPassword) {
      setError("New password and confirm password do not match.");
      return;
    }
    if (!isStrongPassword(newPassword)) {
      setError(
        "Password must be at least 8 characters and include uppercase, lowercase, number, and special symbol."
      );
      return;
    }
    setLoading(true);
    try {
      const res = await employeeResetPassword({
        email: resetEmail.trim(),
        otp: otp.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
        ...(turnstileToken ? { cf_turnstile_token: turnstileToken } : {}),
      });
      setInfoMsg(res.detail || "Password reset successfully! Sign in below.");
      setMode("login");
      setIdentifier(resetEmail.trim());
      setPassword("");
      setOtp("");
      setNewPassword("");
      setConfirmPassword("");
      setTurnstileToken("");
      setTurnstileResetKey((k) => k + 1);
    } catch (err) {
      setError(err.message || "Could not reset password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-slate-950 via-brand-900 to-indigo-950 flex flex-col justify-between">
      <div className="flex-1 flex items-center justify-center p-4 py-8">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
          {/* Header */}
          <div className="px-6 py-5 bg-slate-50 border-b border-slate-200 flex items-center gap-3">
            <img
              src="/logo.png"
              alt="GramBasket"
              className="h-11 w-11 rounded-xl object-contain bg-white border border-slate-200 p-1"
            />
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">
                GramBasket <span className="text-brand-600">Employee Hub</span>
              </h1>
              <p className="text-xs text-slate-500">
                Single Portal • Role, Position &amp; Department Based Access
              </p>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {mode === "login" && (
              <>
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] font-semibold text-indigo-950 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-brand-600 shrink-0" />
                  Sign in with your registered email &amp; password + MFA to open your role-based dashboard.
                </div>

                {infoMsg && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                    {infoMsg}
                  </div>
                )}

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                    {error}
                  </div>
                )}

                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Registered Work Email or Employee ID
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="GBT1001 or name@grambasket.in"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-bold text-slate-700">Password</label>
                      <button
                        type="button"
                        onClick={() => {
                          setMode("forgot_email");
                          setResetEmail(identifier);
                          setError("");
                          setInfoMsg("");
                        }}
                        className="text-xs font-bold text-brand-600 hover:underline"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <TurnstileWidget
                    enabled={securityCfg.turnstile_enabled}
                    siteKey={securityCfg.turnstile_site_key}
                    resetKey={turnstileResetKey}
                    onVerify={(tok) => setTurnstileToken(tok)}
                    onExpire={() => setTurnstileToken("")}
                  />

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition disabled:opacity-60"
                  >
                    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                    Sign In &amp; Verify MFA
                  </button>
                </form>
              </>
            )}

            {mode === "mfa_setup" && (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError("");
                    setInfoMsg("");
                  }}
                  className="text-xs font-bold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                </button>

                <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-indigo-950">
                    <Smartphone className="w-4 h-4 text-brand-600 shrink-0" />
                    Register Authenticator App (Required)
                  </div>
                  <p className="text-[11px] text-indigo-900 leading-relaxed">
                    Open <strong>Google Authenticator</strong> (recommended) on your phone, tap{" "}
                    <strong>+</strong> → <strong>Scan QR code</strong>, and confirm with 1–2 initial OTP codes.
                  </p>
                </div>

                <div className="flex flex-col items-center gap-2 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  {mfaQrDataUrl ? (
                    <img
                      src={mfaQrDataUrl}
                      alt="Google Authenticator QR Code"
                      className="w-44 h-44 rounded-xl border border-slate-200 bg-white p-2 shadow-sm"
                    />
                  ) : (
                    <div className="w-44 h-44 flex items-center justify-center">
                      <Loader2 className="w-6 h-6 animate-spin text-brand-600" />
                    </div>
                  )}
                  <div className="text-[11px] text-slate-500 text-center">
                    Account: <strong className="text-slate-800">{mfaChallenge?.account_label}</strong>{" "}
                    ({mfaChallenge?.employee_code})
                  </div>
                  <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 text-[11px] font-mono font-bold text-slate-800">
                    <span className="break-all">{mfaChallenge?.manual_secret}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(
                          String(mfaChallenge?.manual_secret || "").replace(/\s+/g, "")
                        );
                        setCopiedSecret(true);
                      }}
                      className="text-brand-600 hover:text-brand-800 shrink-0"
                      title="Copy Manual Setup Key"
                    >
                      {copiedSecret ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] px-1 text-slate-500">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Timer className="w-3.5 h-3.5 text-brand-600" />
                    Google Authenticator refreshes every 30s
                  </span>
                  <span className="font-mono font-bold text-brand-700">{secondsLeft}s left</span>
                </div>

                {infoMsg && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                    {infoMsg}
                  </div>
                )}

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                    {error}
                  </div>
                )}

                {!mfaStepToken ? (
                  <form onSubmit={handleVerifyFirstSetupOtp} className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Step 1: Enter 1st 6-Digit Code from Google Authenticator
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        maxLength={6}
                        value={mfaOtp1}
                        onChange={(e) => setMfaOtp1(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        placeholder="000000"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 font-mono text-lg tracking-[0.35em] text-center focus:ring-2 focus:ring-brand-600 focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading || mfaOtp1.length !== 6}
                      className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                      Verify 1st OTP Code
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleConfirmSetupOtp2} className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Step 2: Enter Next Refreshed 6-Digit Code ({secondsLeft}s)
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        maxLength={6}
                        value={mfaOtp2}
                        onChange={(e) => setMfaOtp2(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        placeholder="000000"
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-300 font-mono text-lg tracking-[0.35em] text-center focus:ring-2 focus:ring-brand-600 focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading || mfaOtp2.length !== 6}
                      className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                      Confirm 2nd OTP &amp; Complete Setup
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleConfirmWithSingleOtp}
                      className="w-full py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-xs"
                    >
                      Confirm with Verified 1st OTP &amp; Sign In Now
                    </button>
                  </form>
                )}
              </div>
            )}

            {mode === "mfa_verify" && (
              <form onSubmit={handleVerifyLoginMfa} className="space-y-4">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError("");
                  }}
                  className="text-xs font-bold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                </button>

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between text-xs font-extrabold text-slate-900">
                    <span className="inline-flex items-center gap-1.5">
                      <Smartphone className="w-4 h-4 text-brand-600" />
                      Google Authenticator Verification
                    </span>
                    <span className="font-mono text-brand-700">{secondsLeft}s</span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Signed in as <strong>{mfaChallenge?.full_name || mfaChallenge?.email}</strong> (
                    {mfaChallenge?.employee_code}). Enter your current 6-digit code.
                  </p>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    6-Digit Authenticator OTP
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={mfaLoginOtp}
                      onChange={(e) => setMfaLoginOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="123456"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 font-mono text-lg tracking-[0.35em] text-center focus:ring-2 focus:ring-brand-600 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || mfaLoginOtp.length !== 6}
                  className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Verify &amp; Enter Portal
                </button>
              </form>
            )}

            {mode === "forgot_email" && (
              <form onSubmit={handleRequestOtp} className="space-y-4">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError("");
                  }}
                  className="text-xs font-bold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                </button>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">Reset Your Password</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Enter your registered work email or Employee ID to receive a 6-digit verification OTP.
                  </p>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Work Email or Employee Code
                  </label>
                  <input
                    type="text"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="employee@grambasket.in or GBT1001"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-brand-600 focus:outline-none"
                  />
                </div>

                <TurnstileWidget
                  enabled={securityCfg.turnstile_enabled}
                  siteKey={securityCfg.turnstile_site_key}
                  resetKey={turnstileResetKey}
                  onVerify={(tok) => setTurnstileToken(tok)}
                  onExpire={() => setTurnstileToken("")}
                />

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm flex items-center justify-center gap-2"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Send 6-Digit Reset OTP
                </button>
              </form>
            )}

            {mode === "forgot_reset" && (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError("");
                  }}
                  className="text-xs font-bold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                </button>

                {infoMsg && (
                  <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold">
                    {infoMsg}
                  </div>
                )}

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    6-Digit OTP (sent to {resetEmail})
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="123456"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 font-mono text-base tracking-[0.3em] text-center"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    New Strong Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showNewPw ? "text" : "password"}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 8 chars (A-z, 0-9, symbol)"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showConfirmPw ? "text" : "password"}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 gap-1 text-[11px]">
                  {checks.map((c) => (
                    <div
                      key={c.key}
                      className={`flex items-center gap-1.5 font-semibold ${
                        c.ok ? "text-emerald-700" : "text-slate-400"
                      }`}
                    >
                      {c.ok ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 shrink-0" />
                      )}
                      {c.label}
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm flex items-center justify-center gap-2"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Update Password &amp; Sign In
                </button>
              </form>
            )}

            <div className="pt-3 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                End-to-end encrypted + Google Authenticator MFA. HR:{" "}
                <strong className="text-slate-700">hr@grambasket.in</strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      <footer className="bg-slate-950/90 border-t border-slate-800 px-4 py-3 text-[11px] text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-1">
        <div>© 2026 GramBasket Private Limited • CIN: U47912AP2025PTC120233</div>
        <div>Official HR: hr@grambasket.in • Made in Palnadu</div>
      </footer>
    </div>
  );
}
