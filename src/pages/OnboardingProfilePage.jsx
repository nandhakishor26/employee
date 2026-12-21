import React, { useState } from "react";
import {
  Camera,
  CheckCircle2,
  FileText,
  GraduationCap,
  Loader2,
  LogOut,
  MapPin,
  ShieldCheck,
  Upload,
  UserCheck,
} from "lucide-react";
import { submitEmployeeOnboarding } from "../services/api";

export default function OnboardingProfilePage({ token, profile, onCompleted, onLogout }) {
  const [fullName, setFullName] = useState(profile?.full_name || "");
  const [email, setEmail] = useState(profile?.email || profile?.work_email || "");
  const [phone, setPhone] = useState(profile?.phone || "");
  const [alternatePhone, setAlternatePhone] = useState(profile?.alternate_phone || "");
  const [bloodGroup, setBloodGroup] = useState(profile?.blood_group || "");
  const [emergencyContact, setEmergencyContact] = useState(profile?.emergency_contact || "");

  const [universityName, setUniversityName] = useState(profile?.education_details?.university_name || "");
  const [instituteName, setInstituteName] = useState(profile?.education_details?.institute_name || "");
  const [course, setCourse] = useState(profile?.education_details?.course || "");
  const [specialization, setSpecialization] = useState(profile?.education_details?.specialization || "");
  const [courseStatus, setCourseStatus] = useState(profile?.education_details?.course_status || "completed");
  const [startingYear, setStartingYear] = useState(profile?.education_details?.starting_year || "");
  const [passingYear, setPassingYear] = useState(profile?.education_details?.passing_year || "");

  const [presentAddress, setPresentAddress] = useState(profile?.address || "");
  const [sameAsPresent, setSameAsPresent] = useState(false);
  const [permanentAddress, setPermanentAddress] = useState(profile?.permanent_address || "");

  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(profile?.avatar_url || "");
  const [certFile, setCertFile] = useState(null);

  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [showPolicyDrawer, setShowPolicyDrawer] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    const url = URL.createObjectURL(file);
    setAvatarPreview(url);
  };

  const handleToggleSameAddress = (checked) => {
    setSameAsPresent(checked);
    if (checked) {
      setPermanentAddress(presentAddress);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!avatarFile && !profile?.avatar_url) {
      setError("Please upload your recent profile photograph (for your ID card & profile).");
      return;
    }
    if (!certFile && !profile?.certificate_url) {
      setError("Please upload your latest Marksheet or Provisional Certificate.");
      return;
    }
    if (!acceptedPolicies) {
      setError("You must accept the GramBasket Privacy Policy and Terms & Conditions.");
      return;
    }

    const fd = new FormData();
    fd.append("full_name", fullName.trim());
    fd.append("email", email.trim());
    fd.append("phone", phone.trim());
    fd.append("alternate_phone", alternatePhone.trim());
    fd.append("blood_group", bloodGroup.trim());
    fd.append("emergency_contact", emergencyContact.trim() || alternatePhone.trim());
    fd.append("university_name", universityName.trim());
    fd.append("institute_name", instituteName.trim());
    fd.append("course", course.trim());
    fd.append("specialization", specialization.trim());
    fd.append("course_status", courseStatus);
    fd.append("starting_year", startingYear.trim());
    fd.append("passing_year", passingYear.trim());
    fd.append("present_address", presentAddress.trim());
    fd.append("same_as_present", sameAsPresent ? "true" : "false");
    fd.append(
      "permanent_address",
      (sameAsPresent ? presentAddress : permanentAddress).trim()
    );
    fd.append("accepted_policies", "true");
    if (avatarFile) fd.append("avatar", avatarFile);
    if (certFile) fd.append("certificate_document", certFile);

    setSubmitting(true);
    try {
      const res = await submitEmployeeOnboarding(token, fd);
      onCompleted(res);
    } catch (err) {
      setError(err.message || "Could not complete onboarding submission.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 flex flex-col justify-between overflow-y-auto">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2.5">
          <img src="/logo.png" alt="GramBasket" className="h-9 w-9 rounded-lg object-contain" />
          <div>
            <div className="text-sm font-extrabold text-slate-900">
              Complete Your Employee Onboarding
            </div>
            <div className="text-[11px] text-slate-500">
              Employee ID: <strong className="font-mono text-brand-700">{profile?.employee_code}</strong> • {profile?.designation}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-rose-50 hover:text-rose-600 inline-flex items-center gap-1.5"
        >
          <LogOut className="w-4 h-4" /> Logout
        </button>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              {error}
            </div>
          )}

          {/* 1. Personal Details & Photo Upload */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-card space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-brand-600" />
                <h2 className="text-sm font-extrabold text-slate-900">
                  1. Personal Information & Official Photo
                </h2>
              </div>
              <span className="font-mono text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700">
                {profile?.employee_code}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start">
              <label className="w-28 shrink-0 flex flex-col items-center gap-2 cursor-pointer group">
                <div className="w-28 h-28 rounded-2xl border-2 border-dashed border-brand-400 bg-slate-50 overflow-hidden flex flex-col items-center justify-center text-slate-400 group-hover:border-brand-600">
                  {avatarPreview ? (
                    <img
                      src={avatarPreview}
                      alt="Profile Preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <>
                      <Camera className="w-6 h-6 text-brand-600 mb-1" />
                      <span className="text-[10px] font-bold text-center px-2">
                        Upload Photo *
                      </span>
                    </>
                  )}
                </div>
                <span className="text-[11px] font-bold text-brand-600 group-hover:underline">
                  {avatarPreview ? "Change Photo" : "Choose Image"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatarChange}
                />
              </label>

              <div className="flex-1 grid sm:grid-cols-2 gap-3.5 w-full">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Primary Phone Number *</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Alternate Phone Number *</label>
                  <input
                    type="tel"
                    required
                    value={alternatePhone}
                    onChange={(e) => setAlternatePhone(e.target.value)}
                    placeholder="Parent / secondary mobile"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Blood Group</label>
                  <input
                    type="text"
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    placeholder="O+, A+, B+, AB+"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Emergency Contact Name & Number</label>
                  <input
                    type="text"
                    value={emergencyContact}
                    onChange={(e) => setEmergencyContact(e.target.value)}
                    placeholder="Name - +91 98..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 2. Highest Qualification & Marksheet / Provisional Upload */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-card space-y-4 text-xs">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <GraduationCap className="w-4 h-4 text-brand-600" />
              <h2 className="text-sm font-extrabold text-slate-900">
                2. Highest Qualification & Certificate Upload
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  University / Board Name *
                </label>
                <input
                  type="text"
                  required
                  value={universityName}
                  onChange={(e) => setUniversityName(e.target.value)}
                  placeholder="e.g. JNTU Kakinada / Acharya Nagarjuna Univ"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  College / Institute Name *
                </label>
                <input
                  type="text"
                  required
                  value={instituteName}
                  onChange={(e) => setInstituteName(e.target.value)}
                  placeholder="e.g. RVR & JC College of Engineering"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Course / Degree *</label>
                <input
                  type="text"
                  required
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  placeholder="e.g. B.Tech / MCA / MBA / B.Sc"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Specialization *</label>
                <input
                  type="text"
                  required
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  placeholder="e.g. Computer Science & Engineering"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Course Status *</label>
                <select
                  value={courseStatus}
                  onChange={(e) => setCourseStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value="completed">Completed / Graduated</option>
                  <option value="pursuing">Currently Studying (Pursuing)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Starting Year *</label>
                  <input
                    type="text"
                    required
                    maxLength={4}
                    value={startingYear}
                    onChange={(e) => setStartingYear(e.target.value.replace(/\D/g, ""))}
                    placeholder="2022"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {courseStatus === "pursuing" ? "Expected Passout Year *" : "Passing / Passout Year *"}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={4}
                    value={passingYear}
                    onChange={(e) => setPassingYear(e.target.value.replace(/\D/g, ""))}
                    placeholder={courseStatus === "pursuing" ? "2027" : "2026"}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>
            </div>

            <label className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-4 rounded-xl border-2 border-dashed border-slate-300 hover:border-brand-500 bg-slate-50 cursor-pointer">
              <div className="flex items-center gap-3">
                {certFile ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                ) : (
                  <Upload className="w-6 h-6 text-brand-600 shrink-0" />
                )}
                <div>
                  <div className="font-bold text-slate-900">
                    {certFile
                      ? certFile.name
                      : "Upload Marksheet / Provisional Certificate *"}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {courseStatus === "pursuing"
                      ? "Upload latest semester marksheet or bonafide certificate (PDF / Image)"
                      : "Upload degree provisional certificate or consolidated marksheet (PDF / Image)"}
                  </div>
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-bold text-slate-700 text-center">
                {certFile ? "Change Document" : "Browse File"}
              </span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) => setCertFile(e.target.files?.[0] || null)}
              />
            </label>
          </section>

          {/* 3. Present & Permanent Address */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-card space-y-4 text-xs">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <MapPin className="w-4 h-4 text-brand-600" />
              <h2 className="text-sm font-extrabold text-slate-900">
                3. Present & Permanent Address
              </h2>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Present Address *</label>
              <textarea
                rows={2}
                required
                value={presentAddress}
                onChange={(e) => {
                  setPresentAddress(e.target.value);
                  if (sameAsPresent) setPermanentAddress(e.target.value);
                }}
                placeholder="House No, Street, Area, City, State & PIN Code"
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <label className="inline-flex items-center gap-2 font-bold text-brand-700 cursor-pointer">
              <input
                type="checkbox"
                checked={sameAsPresent}
                onChange={(e) => handleToggleSameAddress(e.target.checked)}
                className="rounded border-slate-300 text-brand-600 focus:ring-brand-600"
              />
              Permanent address is same as present address
            </label>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Permanent Address *</label>
              <textarea
                rows={2}
                required
                disabled={sameAsPresent}
                value={sameAsPresent ? presentAddress : permanentAddress}
                onChange={(e) => setPermanentAddress(e.target.value)}
                placeholder="Permanent residential address"
                className={`w-full px-3 py-2 rounded-xl border border-slate-300 ${
                  sameAsPresent ? "bg-slate-100 text-slate-600" : "bg-white"
                }`}
              />
            </div>
          </section>

          {/* 4. Policies Consent & Submit */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-card space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <h2 className="text-sm font-extrabold text-slate-900">
                  4. GramBasket Privacy Policy & Terms of Employment
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowPolicyDrawer((s) => !s)}
                className="text-xs font-bold text-brand-600 hover:underline inline-flex items-center gap-1"
              >
                <FileText className="w-3.5 h-3.5" />
                {showPolicyDrawer ? "Hide Policy Text" : "Read Policy & Terms"}
              </button>
            </div>

            {showPolicyDrawer && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-2 max-h-44 overflow-y-auto">
                <p>
                  <strong>GramBasket Privacy Policy (Employee Data):</strong> Personal identity records, qualification certificates, attendance logs, and profile photographs are collected strictly for HR verification, Virtual ID issuance, payroll compliance, and workplace security by GramBasket Private Limited.
                </p>
                <p>
                  <strong>Terms & Conditions:</strong> You certify that all details, photographs, and academic documents submitted are genuine and accurate. Misrepresentation or unauthorized disclosure of company credentials or merchant/customer records may lead to disciplinary action. Official HR queries: <strong>hr@grambasket.in</strong>.
                </p>
              </div>
            )}

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedPolicies}
                onChange={(e) => setAcceptedPolicies(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
              />
              <span className="font-semibold text-slate-700 leading-relaxed">
                I declare that the information and documents uploaded are authentic, and I agree to the{" "}
                <strong>GramBasket Private Limited Privacy Policy</strong> and{" "}
                <strong>Terms & Conditions</strong>.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Submit Onboarding Details & Unlock Employee Workspace
            </button>
          </section>
        </form>
      </main>

      <footer className="bg-white border-t border-slate-200 px-4 sm:px-6 py-3.5 text-[11px] text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-1">
        <div>© 2026 GramBasket Private Limited • CIN: U47912AP2025PTC120233</div>
        <div>Official HR: hr@grambasket.in • Made in Palnadu</div>
      </footer>
    </div>
  );
}
