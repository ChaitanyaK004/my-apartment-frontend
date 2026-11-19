import { useState } from "react";
import { ArrowRight, Building2, Check, Eye, EyeOff, Home, LockKeyhole, Mail, Phone, ShieldCheck, UserRound, X } from "lucide-react";
import { apiRequest } from "../services/api";
import AuthIntro from "../components/auth/AuthIntro";
import { EMAIL_RE, isValidFlat, isValidMobile, PASSWORD_RULES, passwordScore } from "../utils/validation";
import "./Login.css";

const EMPTY = { name: "", email: "", mobile: "", flat: "", residenceName: "Green Valley", type: "Owner", password: "", confirmPassword: "" };

function validate(v) {
  const e = {};
  const name = v.name.trim();
  if (name.length < 2 || name.length > 60 || !/^[\p{L} .'-]+$/u.test(name)) e.name = "Enter your full name (letters only, 2-60 characters)";
  if (!EMAIL_RE.test(v.email.trim())) e.email = "Enter a valid email address, e.g. name@gmail.com";
  if (!isValidMobile(v.mobile)) e.mobile = "Enter a valid 10-digit mobile number";
  if (!isValidFlat(v.flat)) e.flat = "Enter your flat number like A-1203";
  if (!v.residenceName.trim()) e.residenceName = "Enter your society name";
  if (PASSWORD_RULES.some(([, test]) => !test(v.password))) e.password = "Password does not meet all the requirements below";
  if (!v.confirmPassword) e.confirmPassword = "Please confirm your password";
  else if (v.confirmPassword !== v.password) e.confirmPassword = "Passwords do not match";
  return e;
}

/** Resident self-registration. Uses POST /api/auth/register; staff/admin accounts are created only by the admin. */
export default function Signup({ onShowLogin, onRegistered }) {
  const [values, setValues] = useState(EMPTY);
  const [touched, setTouched] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [message, setMessage] = useState(null); // { tone: "error" | "success", text }
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  const errors = { ...validate(values), ...serverErrors };
  const show = (field) => (touched[field] || touched._submit) && errors[field];
  const strength = passwordScore(values.password);

  const set = (field) => (event) => {
    setValues((v) => ({ ...v, [field]: event.target.value }));
    setServerErrors(({ [field]: _removed, ...rest }) => rest); // eslint-disable-line no-unused-vars
    setMessage(null);
  };
  const blur = (field) => () => setTouched((t) => ({ ...t, [field]: true }));

  const submit = async (event) => {
    event.preventDefault();
    setTouched((t) => ({ ...t, _submit: true }));
    const clientErrors = validate(values);
    if (Object.keys(clientErrors).length) {
      setMessage({ tone: "error", text: "Please fix the highlighted fields." });
      return;
    }
    setBusy(true);
    try {
      const data = await apiRequest("/auth/register", { method: "POST", body: JSON.stringify({ ...values, role: "Resident" }) });
      setMessage({ tone: "success", text: "Account created! Taking you to the login page…" });
      window.setTimeout(() => onRegistered?.(values.email.trim().toLowerCase(), data.user?.username), 1400);
    } catch (err) {
      if (err.errors) setServerErrors(err.errors);
      setMessage({ tone: "error", text: err.message === "Failed to fetch" ? "Cannot reach the server. Is the backend running?" : err.message });
      setBusy(false);
    }
  };

  const field = (name, label, icon, input) => (
    <label className={`login-field ${show(name) ? "has-error" : ""}`}>
      <span>{label}</span>
      <span className="login-input">{icon}{input}</span>
      {show(name) && <small className="field-error" id={`${name}-error`}>{errors[name]}</small>}
    </label>
  );
  const aria = (name) => ({ "aria-invalid": Boolean(show(name)), "aria-describedby": show(name) ? `${name}-error` : undefined });

  return (
    <main className="login-page">
      <AuthIntro />

      <section className="login-panel">
        <p className="login-welcome-note">Join our community</p>
        <form className="login-card signup-card" onSubmit={submit} noValidate>
          <div className="login-card-brand" aria-hidden="true">
            <span><Building2 size={40} strokeWidth={1.6} /></span>
            <strong>My <b>Apartment</b></strong>
          </div>

          <div className="login-card-heading">
            <h2>Create your account</h2>
            <p>Register as a resident to manage your home</p>
          </div>

          <div className="signup-grid">
            {field("name", "Full name", <UserRound size={18} aria-hidden="true" />,
              <input value={values.name} onChange={set("name")} onBlur={blur("name")} autoComplete="name" placeholder="e.g. Anjali Kapoor" maxLength={60} {...aria("name")} />)}
            {field("email", "Email address", <Mail size={18} aria-hidden="true" />,
              <input type="email" value={values.email} onChange={set("email")} onBlur={blur("email")} autoComplete="email" placeholder="name@gmail.com" maxLength={100} {...aria("email")} />)}
            {field("mobile", "Mobile number", <Phone size={18} aria-hidden="true" />,
              <input type="tel" inputMode="tel" value={values.mobile} onChange={set("mobile")} onBlur={blur("mobile")} autoComplete="tel" placeholder="98765 43210" maxLength={16} {...aria("mobile")} />)}
            {field("flat", "Flat / Apartment number", <Home size={18} aria-hidden="true" />,
              <input value={values.flat} onChange={set("flat")} onBlur={blur("flat")} placeholder="e.g. A-1203" maxLength={10} {...aria("flat")} />)}
            {field("residenceName", "Society name", <Building2 size={18} aria-hidden="true" />,
              <input value={values.residenceName} onChange={set("residenceName")} onBlur={blur("residenceName")} maxLength={80} {...aria("residenceName")} />)}
            <label className="login-field">
              <span>I am a</span>
              <span className="login-input">
                <ShieldCheck size={18} aria-hidden="true" />
                <select value={values.type} onChange={set("type")} aria-label="Resident type">
                  <option value="Owner">Resident – Owner</option>
                  <option value="Tenant">Resident – Tenant</option>
                </select>
              </span>
              <small className="field-hint">Admin, security and maintenance accounts are created by the society admin.</small>
            </label>
          </div>

          {field("password", "Password", <LockKeyhole size={18} aria-hidden="true" />, <>
            <input type={showPassword ? "text" : "password"} value={values.password} onChange={set("password")} onBlur={blur("password")} autoComplete="new-password" placeholder="Create a strong password" maxLength={64} {...aria("password")} />
            <button className="password-toggle" type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </>)}

          {values.password && <div className="password-strength" aria-live="polite">
            <div className={`strength-bar level-${strength.level}`}><i /><i /><i /><i /></div>
            <span>{strength.label}</span>
          </div>}
          <ul className="password-rules" aria-label="Password requirements">
            {PASSWORD_RULES.map(([label, test]) => {
              const met = test(values.password);
              return <li key={label} className={met ? "met" : ""}>{met ? <Check size={13} /> : <X size={13} />} {label}</li>;
            })}
          </ul>

          {field("confirmPassword", "Confirm password", <LockKeyhole size={18} aria-hidden="true" />, <>
            <input type={showConfirm ? "text" : "password"} value={values.confirmPassword} onChange={set("confirmPassword")} onBlur={blur("confirmPassword")} autoComplete="new-password" placeholder="Re-enter your password" maxLength={64} {...aria("confirmPassword")} />
            <button className="password-toggle" type="button" onClick={() => setShowConfirm((v) => !v)} aria-label={showConfirm ? "Hide password" : "Show password"}>{showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </>)}
          {values.confirmPassword && !errors.confirmPassword && <small className="field-ok"><Check size={13} /> Passwords match</small>}

          {message && <p className={message.tone === "success" ? "auth-success" : "login-error"} role={message.tone === "success" ? "status" : "alert"}>
            {message.tone === "success" && <Check size={17} />} {message.text}
          </p>}

          <button className="login-submit" type="submit" disabled={busy}>
            {busy ? "Creating account…" : <>Create account <ArrowRight size={18} /></>}
          </button>

          <p className="auth-switch">
            Already have an account?{" "}
            <a href="/" onClick={(event) => { event.preventDefault(); onShowLogin?.(); }}>Log in</a>
          </p>
        </form>
      </section>
    </main>
  );
}
