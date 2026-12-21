export function getPasswordChecks(pw = "") {
  return [
    { key: "len", label: "At least 8 characters", ok: pw.length >= 8 },
    { key: "upper", label: "Uppercase letter (A-Z)", ok: /[A-Z]/.test(pw) },
    { key: "lower", label: "Lowercase letter (a-z)", ok: /[a-z]/.test(pw) },
    { key: "digit", label: "Number (0-9)", ok: /[0-9]/.test(pw) },
    { key: "symbol", label: "Special symbol (@#$!%&*...)", ok: /[^A-Za-z0-9]/.test(pw) },
  ];
}

export function isStrongPassword(pw = "") {
  return getPasswordChecks(pw).every((c) => c.ok);
}
