import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api";
import { CheckCircle2, ChevronDown, Clock3, Eye, MessageSquareWarning, Plus, Search, Send, ShieldCheck, UserRound, UsersRound, Wrench, X } from "lucide-react";

const seed = [
  { id: "C001", title: "Water Leakage in Bathroom", category: "Plumbing", resident: "Arjun Mehta", flat: "A-1203", date: "23 May 2026", priority: "High", status: "Resolved", description: "Water is leaking from the bathroom ceiling near the shower area." },
  { id: "C002", title: "Parking Slot Issue", category: "Parking", resident: "Priya Patel", flat: "C-502", date: "21 May 2026", priority: "Medium", status: "In Progress", description: "Another vehicle is frequently using my allocated parking slot." },
  { id: "C003", title: "Lift Maintenance Request", category: "Common Area", resident: "Rahul Sharma", flat: "B-304", date: "20 May 2026", priority: "High", status: "Pending", description: "The lift makes a loud noise and stops briefly between floors." },
  { id: "C004", title: "Street Light Not Working", category: "Electrical", resident: "Amit Singh", flat: "D-204", date: "18 May 2026", priority: "Low", status: "Pending", description: "The street light near the D wing entrance has not been working." },
  { id: "C005", title: "Unknown person near Tower C", category: "Security", resident: "Arjun Mehta", flat: "A-1203", date: "Today", priority: "High", status: "Pending", description: "An unknown person was noticed near the Tower C service entrance." },
];

const QUICK = { "Water Problem": "Water", "Electricity Problem": "Electrical", "Parking Problem": "Parking", "Write your own": "Other" };
const cls = (value) => (value || "").toLowerCase().replaceAll(" ", "-");

export default function Complaints({ user }) {
  const currentUser = user || (() => {
    try {
      return JSON.parse(localStorage.getItem("smartSocietyUser")) || {};
    } catch {
      return {};
    }
  })();

  const [complaints, setComplaints] = useState(seed);
  const [selected, setSelected] = useState(seed[0]);
  const [role, setRole] = useState(
    ["Admin", "Security Guard", "Maintenance Staff"].includes(currentUser.role)
      ? currentUser.role
      : "Resident"
  );
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All Status");
  const [showForm, setShowForm] = useState(false);
  const [comment, setComment] = useState("");
  const [notice, setNotice] = useState("");
  const [quick, setQuick] = useState("Water Problem");

  const loadComplaints = () => {
    apiRequest("/complaints")
      .then((items) => {
        if (items && items.length) {
          setComplaints(items);
          setSelected((prev) => {
            if (prev) {
              const match = items.find((it) => it.id === prev.id);
              if (match) return match;
            }
            return items[0];
          });
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadComplaints();
    const interval = window.setInterval(loadComplaints, 6000);
    const onFocus = () => loadComplaints();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  function notify(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2600);
  }

  const canManage = role !== "Resident";

  const shown = useMemo(
    () =>
      complaints.filter(
        (c) =>
          `${c.title} ${c.id} ${c.resident} ${c.flat}`.toLowerCase().includes(search.toLowerCase()) &&
          (filter === "All Status" || c.status === filter) &&
          (role === "Admin" ||
            role === "Maintenance Staff" ||
            (role === "Resident" && (!currentUser.flat || c.flat === currentUser.flat)) ||
            (role === "Security Guard" && ["Security", "Parking", "Common Area"].includes(c.category)))
      ),
    [complaints, search, filter, role, currentUser.flat]
  );

  const update = async (status) => {
    try {
      const item = await apiRequest(`/complaints/${selected.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setComplaints((all) => all.map((c) => (c.id === item.id ? item : c)));
      setSelected(item);
      notify(`${selected.id} marked ${status}.`);
    } catch (err) {
      notify(err.message);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    try {
      const item = await apiRequest("/complaints", {
        method: "POST",
        body: JSON.stringify({
          title: quick === "Write your own" ? d.get("title") : quick,
          category: QUICK[quick],
          priority: d.get("priority"),
          description: d.get("description"),
          resident: d.get("resident") || currentUser.name,
          flat: d.get("flat") || currentUser.flat,
        }),
      });
      setComplaints((all) => [item, ...all]);
      setSelected(item);
      setShowForm(false);
      setQuick("Water Problem");
      notify("Your complaint was raised successfully.");
    } catch (err) {
      notify(err.message);
    }
  };

  const sendComment = async () => {
    if (!comment.trim()) return notify("Please write an update first.");
    try {
      const updated = await apiRequest(`/complaints/${selected.id}/comments`, {
        method: "POST",
        body: JSON.stringify({ text: comment }),
      });
      setComplaints((all) => all.map((c) => (c.id === updated.id ? updated : c)));
      setSelected(updated);
      setComment("");
      notify("Update sent successfully.");
    } catch (err) {
      notify(err.message);
    }
  };

  const activeSelected = selected || shown[0] || seed[0];

  return (
    <div className="complaints-page">
      {notice && <div className="complaint-notice">{notice}</div>}
      <header className="complaint-title">
        <div>
          <h1>{role === "Resident" ? "My Complaints" : "Complaints Management"}</h1>
          <p>
            {role === "Resident"
              ? "Raise and follow up on concerns for your home."
              : "Review, assign and resolve society complaints efficiently."}
          </p>
        </div>
        <button className="complaint-primary" onClick={() => setShowForm(true)}>
          <Plus size={17} /> Raise New Complaint
        </button>
      </header>

      {currentUser.role === "Admin" && (
        <div className="complaint-role-switcher">
          <span>View as</span>
          <button className={role === "Resident" ? "active" : ""} onClick={() => setRole("Resident")}>
            <UserRound size={15} /> Resident
          </button>
          <button className={role === "Admin" ? "active" : ""} onClick={() => setRole("Admin")}>
            <UsersRound size={15} /> Admin
          </button>
          <button className={role === "Security Guard" ? "active" : ""} onClick={() => setRole("Security Guard")}>
            <ShieldCheck size={15} /> Security Guard
          </button>
        </div>
      )}

      <div className="complaint-stats">
        <Stat icon={<MessageSquareWarning />} value={shown.length} label={role === "Resident" ? "My complaints" : "Visible complaints"} color="purple" />
        <Stat icon={<Clock3 />} value={shown.filter((c) => c.status === "Pending").length} label="Pending" color="amber" />
        <Stat icon={<Wrench />} value={shown.filter((c) => c.status === "In Progress").length} label="In Progress" color="blue" />
        <Stat icon={<CheckCircle2 />} value={shown.filter((c) => c.status === "Resolved").length} label="Resolved" color="green" />
      </div>

      <div className="complaint-layout">
        <section className="complaint-list-card">
          <div className="complaint-toolbar">
            <label>
              <Search size={17} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search complaints..." />
            </label>
            <div className="complaint-select">
              <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option>All Status</option>
                <option>Pending</option>
                <option>In Progress</option>
                <option>Resolved</option>
              </select>
              <ChevronDown size={15} />
            </div>
          </div>
          <div className="complaint-list">
            {shown.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelected(c)}
                className={`complaint-item ${activeSelected.id === c.id ? "active" : ""}`}
              >
                <span className={`complaint-symbol ${cls(c.status)}`}>
                  <MessageSquareWarning size={19} />
                </span>
                <span className="complaint-summary">
                  <b>{c.title}</b>
                  <small>
                    #{c.id} · {c.category} · {c.flat}
                  </small>
                  <small>{c.date}</small>
                </span>
                <span>
                  <em
                    className={`complaint-tag ${cls(c.status)}`}
                    title={
                      c.status === "Resolved"
                        ? "Resolved complaints auto-archive 7 days after resolution"
                        : "Unresolved complaint: stored permanently in database"
                    }
                  >
                    {c.status}
                    {c.status === "Resolved" && (
                      <small style={{ display: "block", fontSize: "9px", opacity: 0.85 }}>
                        {c.resolvedAt
                          ? `${Math.max(0, 7 - Math.floor((Date.now() - new Date(c.resolvedAt).getTime()) / 86400000))}d left`
                          : "7d retention"}
                      </small>
                    )}
                  </em>
                  <i className={`priority ${c.priority.toLowerCase()}`}>{c.priority}</i>
                </span>
              </button>
            ))}
            {!shown.length && <p className="complaint-empty">No complaints match these filters.</p>}
          </div>
        </section>

        <aside className="complaint-detail">
          <div className="detail-heading">
            <div>
              <span>Complaint #{activeSelected.id}</span>
              <h2>{activeSelected.title}</h2>
            </div>
            <button onClick={() => notify("Details remain open.")}>
              <X size={18} />
            </button>
          </div>
          <div className="detail-chips">
            <em
              className={`complaint-tag ${cls(activeSelected.status)}`}
              title={
                activeSelected.status === "Resolved"
                  ? "Resolved complaints auto-archive 7 days after resolution"
                  : "Unresolved complaint: remains permanently in database"
              }
            >
              {activeSelected.status}
              {activeSelected.status === "Resolved" && (
                <span style={{ marginLeft: "6px", fontSize: "11px", opacity: 0.9 }}>
                  ({activeSelected.resolvedAt
                    ? `${Math.max(0, 7 - Math.floor((Date.now() - new Date(activeSelected.resolvedAt).getTime()) / 86400000))} days remaining`
                    : "clears in 7 days"})
                </span>
              )}
            </em>
            <i className={`priority ${activeSelected.priority?.toLowerCase()}`}>{activeSelected.priority} Priority</i>
          </div>
          <p className="detail-description">{activeSelected.description}</p>
          <dl>
            <div>
              <dt>Category</dt>
              <dd>{activeSelected.category}</dd>
            </div>
            <div>
              <dt>Resident</dt>
              <dd>
                {activeSelected.resident} · {activeSelected.flat}
              </dd>
            </div>
            <div>
              <dt>Raised on</dt>
              <dd>{activeSelected.date}</dd>
            </div>
            <div>
              <dt>Assigned to</dt>
              <dd>{activeSelected.category === "Security" ? "Security Desk" : "Maintenance Team"}</dd>
            </div>
          </dl>

          {activeSelected.comments && activeSelected.comments.length > 0 && (
            <div style={{ marginTop: "12px", borderTop: "1px solid #e2e8f0", paddingTop: "10px" }}>
              <h4 style={{ fontSize: "13px", fontWeight: "600", marginBottom: "8px" }}>Updates &amp; Notes</h4>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {activeSelected.comments.map((cm, i) => (
                  <div key={i} style={{ background: "#f8fafc", padding: "8px", borderRadius: "6px", fontSize: "12px" }}>
                    <b>{cm.author}</b> ({cm.role}): {cm.text}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="complaint-actions">
            <button onClick={() => notify(`History for ${activeSelected.id} opened.`)}>
              <Eye size={16} /> View History
            </button>
            {canManage && activeSelected.status !== "In Progress" && (
              <button onClick={() => update("In Progress")}>
                <Wrench size={16} /> Start Work
              </button>
            )}
            {canManage && activeSelected.status !== "Resolved" && (
              <button className="resolve" onClick={() => update("Resolved")}>
                <CheckCircle2 size={16} /> Mark Resolved
              </button>
            )}
          </div>

          <div className="complaint-comment">
            <h3>{canManage ? "Update Resident" : "Add a follow-up"}</h3>
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write an update..." />
            <button className="complaint-primary" onClick={sendComment}>
              <Send size={15} /> Send Update
            </button>
          </div>
        </aside>
      </div>

      {showForm && (
        <div className="complaint-modal-backdrop" onClick={() => setShowForm(false)}>
          <form className="complaint-modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
            <div>
              <h2>Raise New Complaint</h2>
              <button type="button" onClick={() => setShowForm(false)}>
                <X size={19} />
              </button>
            </div>
            <div className="quick-picks">
              {Object.keys(QUICK).map((q) => (
                <button type="button" key={q} className={quick === q ? "active" : ""} onClick={() => setQuick(q)}>
                  {q}
                </button>
              ))}
            </div>
            {quick === "Write your own" && (
              <label>
                Write your problem
                <input name="title" required placeholder="e.g. Lift is not working" />
              </label>
            )}
            <div className="form-grid">
              <label>
                Your name
                <input name="resident" required defaultValue={currentUser.name || "Staff"} />
              </label>
              <label>
                Flat / Location
                <input
                  name="flat"
                  required
                  defaultValue={currentUser.flat || (currentUser.role === "Maintenance Staff" ? "Maintenance / Common Area" : "")}
                  placeholder="e.g. A-1203 or Clubhouse"
                />
              </label>
            </div>
            <label>
              Priority
              <select name="priority">
                <option>Medium</option>
                <option>High</option>
                <option>Low</option>
              </select>
            </label>
            <label>
              Description
              <textarea name="description" required placeholder="Describe the issue..." />
            </label>
            <footer>
              <button type="button" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button className="complaint-primary">Submit Complaint</button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
}

function Stat({ icon, value, label, color }) {
  return (
    <div className="complaint-stat">
      <span className={color}>{icon}</span>
      <div>
        <strong>{value}</strong>
        <p>{label}</p>
      </div>
    </div>
  );
}
