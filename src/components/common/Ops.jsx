import { Search, ChevronDown } from "lucide-react";
import { initials } from "../../utils/image";

// Small building blocks shared by the Security and Maintenance pages.

const tone = (value = "") => value.toLowerCase().replace(/[^a-z]+/g, "-").replace(/-$/, "");

export function Badge({ value, kind = "status" }) {
  return <span className={`ops-badge ${kind} ${tone(value)}`}>{value}</span>;
}

export function Avatar({ name, photo, size = 46 }) {
  return photo
    ? <img className="ops-avatar" src={photo} alt={name} style={{ width: size, height: size }} />
    : <span className="ops-avatar initials" style={{ width: size, height: size, fontSize: size / 2.8 }}>{initials(name)}</span>;
}

export function SearchBox({ value, onChange, placeholder }) {
  return <label className="ops-search"><Search size={16} /><input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} /></label>;
}

export function Select({ value, onChange, options, label }) {
  return <label className="ops-select"><select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>{options.map((o) => <option key={o}>{o}</option>)}</select><ChevronDown size={14} /></label>;
}

export function Tabs({ tabs, active, onChange }) {
  return <div className="ops-tabs" role="tablist">{tabs.map(([key, label, count]) => <button key={key} role="tab" aria-selected={active === key} className={active === key ? "active" : ""} onClick={() => onChange(key)}>{label}{count !== undefined && <b>{count}</b>}</button>)}</div>;
}

export function Stat({ icon, value, label, color = "purple" }) {
  return <div className={`ops-stat ${color}`}><span>{icon}</span><div><b>{value}</b><small>{label}</small></div></div>;
}

export function Empty({ icon, title, text }) {
  return <div className="ops-empty">{icon}<h3>{title}</h3>{text && <p>{text}</p>}</div>;
}

export function Toast({ toast }) {
  return toast ? <div className={`management-toast ops-toast ${toast.tone}`} role="status">{toast.message}</div> : null;
}

export function Field({ label, children, hint }) {
  return <label className="ops-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}
