// Same rules as backend/utils/validation.js - the backend checks again, this only gives instant feedback.
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const isValidMobile = (v) => /^[6-9]\d{9}$/.test(String(v || "").replace(/[\s()-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, ""));
export const isValidFlat = (v) => /^[A-Z]{1,3}-?\d{1,5}$/.test(String(v || "").toUpperCase().replace(/\s+/g, ""));

export const PASSWORD_RULES = [
  ["At least 8 characters", (p) => p.length >= 8 && p.length <= 64],
  ["An uppercase letter", (p) => /[A-Z]/.test(p)],
  ["A lowercase letter", (p) => /[a-z]/.test(p)],
  ["A number", (p) => /\d/.test(p)],
  ["A special character (!@#$…)", (p) => /[^A-Za-z0-9]/.test(p)],
];

export function passwordScore(p = "") {
  const passed = PASSWORD_RULES.filter(([, test]) => test(p)).length;
  if (!p) return { passed, label: "", level: 0 };
  if (passed <= 2) return { passed, label: "Weak", level: 1 };
  if (passed <= 4) return { passed, label: "Fair", level: 2 };
  return { passed, label: p.length >= 12 ? "Strong" : "Good", level: p.length >= 12 ? 4 : 3 };
}
