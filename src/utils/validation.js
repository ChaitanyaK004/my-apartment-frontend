// Same rules as backend/utils/validation.js - the backend checks again, this only gives instant feedback.
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const isValidMobile = (v) => /^[6-9]\d{9}$/.test(String(v || "").replace(/[\s()-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, ""));
export const isValidPhone10 = (v) => /^\d{10}$/.test(String(v || "").replace(/[\s()-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, ""));
export const formatPhone10 = (v) => {
  const digits = String(v || "").replace(/[\s()-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, "");
  return /^\d{10}$/.test(digits) ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : String(v || "").trim();
};

export function formatVehicleNumber(input) {
  if (!input) return "";
  let val = String(input).toUpperCase().replace(/[^A-Z0-9]/g, "");
  let p1 = "";
  for (const ch of val) {
    if (/[A-Z]/.test(ch) && p1.length < 2) p1 += ch;
    else if (p1.length === 2) break;
  }
  let formatted = p1;
  val = val.slice(p1.length);

  if (p1.length === 2 && val.length > 0) {
    let p2 = "";
    for (const ch of val) {
      if (/[0-9]/.test(ch) && p2.length < 2) p2 += ch;
      else if (p2.length === 2) break;
    }
    if (p2) formatted += " " + p2;
    val = val.slice(p2.length);

    if (p2.length === 2 && val.length > 0) {
      let p3 = "";
      for (const ch of val) {
        if (/[A-Z]/.test(ch) && p3.length < 2) p3 += ch;
        else if (/[0-9]/.test(ch) || p3.length === 2) break;
      }
      if (p3) formatted += " " + p3;
      val = val.slice(p3.length);

      if (p3.length > 0 && val.length > 0) {
        let p4 = "";
        for (const ch of val) {
          if (/[0-9]/.test(ch) && p4.length < 4) p4 += ch;
        }
        if (p4) formatted += " " + p4;
      }
    }
  }
  return formatted;
}

export const isValidVehicleNumber = (v, { optional = false } = {}) => {
  const clean = String(v || "").replace(/[\s-]+/g, "").toUpperCase();
  if (!clean || clean === "-") return optional;
  return /^[A-Z]{2}[0-9]{2}[A-Z]{1,2}[0-9]{1,4}$/.test(clean);
};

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
