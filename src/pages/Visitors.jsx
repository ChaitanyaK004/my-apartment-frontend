import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api";
import { getCachedData, setCachedData } from "../services/cache";
import {
  BadgeCheck,
  CalendarDays,
  Car,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Eye,
  LogIn,
  LogOut,
  Phone,
  Plus,
  Search,
  Trash2,
  UserRoundCheck,
  X,
  XCircle,
} from "lucide-react";

const visitorData = [
  { id: "VIS-501", name: "Rahul Patil", purpose: "Personal Visit", resident: "Arjun Mehta", flat: "A-1203", phone: "+91 98765 10101", vehicle: "MH 09 AB 2345", time: "28 May 2026, 10:30 AM", status: "Checked In" },
  { id: "VIS-500", name: "Amit Shah", purpose: "Delivery", resident: "Priya Patel", flat: "C-502", phone: "+91 98765 10102", vehicle: "-", time: "27 May 2026, 06:15 PM", status: "Checked Out" },
  { id: "VIS-499", name: "Priya Desai", purpose: "Personal Visit", resident: "Rahul Sharma", flat: "B-304", phone: "+91 98765 10103", vehicle: "MH 09 XY 9821", time: "26 May 2026, 11:20 AM", status: "Approved" },
  { id: "VIS-498", name: "Sunil Kumar", purpose: "Service Provider", resident: "Amit Singh", flat: "D-204", phone: "+91 98765 10104", vehicle: "-", time: "25 May 2026, 04:40 PM", status: "Pending" },
  { id: "VIS-497", name: "Kavita Rao", purpose: "Personal Visit", resident: "Sneha Pillai", flat: "A-1102", phone: "+91 98765 10105", vehicle: "MH 09 CD 5577", time: "24 May 2026, 02:10 PM", status: "Checked Out" },
];

const styleStatus = (value) => (value || "").toLowerCase().replaceAll(" ", "-");

function Visitors({ user }) {
  const [visitors, setVisitors] = useState(() => getCachedData("visitors", visitorData));
  const [selected, setSelected] = useState(() => {
    const list = getCachedData("visitors", visitorData);
    return list[0] || null;
  });
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All Status");
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [detailClosed, setDetailClosed] = useState(false);
  const [notice, setNotice] = useState("");

  const role = (user?.role || "").toLowerCase();
  const isResident = role === "resident";
  const isGuardOrAdmin = role === "admin" || role === "security guard" || role === "guard" || role === "secretary";

  const loadVisitors = () => {
    apiRequest("/visitors")
      .then((items) => {
        if (items && items.length) {
          setVisitors(items);
          setCachedData("visitors", items);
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
    loadVisitors();
    const interval = window.setInterval(() => {
      if (typeof document !== "undefined" && !document.hidden) loadVisitors();
    }, 15000);
    const onFocus = () => loadVisitors();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  function notify(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2800);
  }

  const visible = useMemo(
    () =>
      visitors.filter(
        (v) =>
          `${v.name} ${v.id} ${v.flat} ${v.resident}`.toLowerCase().includes(search.toLowerCase()) &&
          (filter === "All Status" || v.status === filter)
      ),
    [visitors, search, filter]
  );

  const changeStatus = async (v, status) => {
    try {
      const updated = await apiRequest(`/visitors/${v.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setVisitors((list) => list.map((item) => (item.id === v.id ? updated : item)));
      setSelected(updated);
      notify(`${v.name} is now ${status}.`);
    } catch (err) {
      notify(err.message || "Failed to update visitor status");
    }
  };

  const updateStatus = async (status) => {
    if (!selected) return;
    try {
      const updated = await apiRequest(`/visitors/${selected.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setVisitors((list) => list.map((v) => (v.id === selected.id ? updated : v)));
      setSelected(updated);
      notify(`${selected.name} has been ${status.toLowerCase()}.`);
    } catch (err) {
      notify(err.message || "Failed to update status");
    }
  };

  const handleDeleteVisitor = (v) => {
    setDeleteTarget(v);
  };

  const confirmDeleteVisitor = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleting(true);
    try {
      await apiRequest(`/visitors/${target.id}`, { method: "DELETE" });
      setVisitors((list) => list.filter((it) => it.id !== target.id));
      setSelected((prev) => {
        if (prev?.id === target.id) {
          return visitors.find((it) => it.id !== target.id) || null;
        }
        return prev;
      });
      setDeleteTarget(null);
      notify(`🗑️ Visitor entry ${target.id} (${target.name}) deleted.`);
      loadVisitors();
    } catch (err) {
      notify(`Failed to delete visitor: ${err.message || "Error"}`);
    } finally {
      setDeleting(false);
    }
  };

  const addVisitor = async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const item = await apiRequest("/visitors", {
        method: "POST",
        body: JSON.stringify({
          name: form.get("name"),
          purpose: form.get("purpose"),
          flat: isResident ? user?.flat : form.get("flat"),
          phone: form.get("phone"),
          resident: isResident ? user?.name : form.get("resident"),
          vehicle: form.get("vehicle"),
          visitTime: form.get("visitTime") ? new Date(form.get("visitTime")).toISOString() : undefined,
        }),
      });
      setVisitors((list) => [item, ...list]);
      setSelected(item);
      setShowForm(false);
      notify("Visitor approved and added to the register.");
    } catch (err) {
      notify(err.message || "Failed to register visitor");
    }
  };

  return (
    <div className="visitors-page">
      {notice && (
        <div className="visitor-notice" role="status">
          {notice}
        </div>
      )}

      <header className="visitor-title">
        <div>
          <h1>Visitor Management</h1>
          <p>Manage visitor approvals, entries and check-outs</p>
        </div>
        <button className="visitor-primary" onClick={() => setShowForm(true)}>
          <Plus size={17} /> Add Visitor
        </button>
      </header>

      <div className="visitor-stats">
        <VStat icon={<UserRoundCheck />} value={visitors.length} label="Today's Visitors" color="purple" />
        <VStat
          icon={<LogIn />}
          value={visitors.filter((v) => v.status === "Checked In").length}
          label="Currently Inside"
          color="green"
        />
        <VStat
          icon={<Clock3 />}
          value={visitors.filter((v) => v.status === "Pending").length}
          label="Pending Approval"
          color="amber"
        />
        <VStat
          icon={<CheckCircle2 />}
          value={visitors.filter((v) => v.status === "Checked Out").length}
          label="Checked Out Today"
          color="blue"
        />
      </div>

      <div className="visitor-layout">
        <section className="visitor-register">
          <div className="visitor-toolbar">
            <label>
              <Search size={17} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search visitor, flat or entry ID..."
              />
            </label>
            <div className="visitor-select">
              <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option>All Status</option>
                <option>Pending</option>
                <option>Approved</option>
                <option>Checked In</option>
                <option>Checked Out</option>
                <option>Rejected</option>
              </select>
              <ChevronDown size={15} />
            </div>
          </div>

          <div className="payment-table-wrap">
            <table className="visitor-register-table">
              <thead>
                <tr>
                  <th>Visitor</th>
                  <th>Purpose</th>
                  <th>Resident / Flat</th>
                  <th>Entry Time</th>
                  <th>Status</th>
                  <th style={{ minWidth: "125px" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((v) => (
                  <tr
                    key={v.id}
                    className={selected?.id === v.id ? "active" : ""}
                    onClick={() => {
                      setSelected(v);
                      setDetailClosed(false);
                    }}
                  >
                    <td>
                      <b>{v.name}</b>
                      <small>{v.id}</small>
                    </td>
                    <td>{v.purpose}</td>
                    <td>
                      <b>{v.resident}</b>
                      <small>{v.flat}</small>
                    </td>
                    <td>{v.time || (v.visitTime ? new Date(v.visitTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "–")}</td>
                    <td>
                      <em className={`visitor-status ${styleStatus(v.status)}`}>{v.status}</em>
                    </td>
                    <td style={{ minWidth: "125px" }}>
                      <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                        <button
                          title="View details"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelected(v);
                            setDetailClosed(false);
                          }}
                        >
                          <Eye size={15} />
                        </button>

                        {/* Actions for Pending */}
                        {v.status === "Pending" && (
                          <>
                            <button
                              title="Approve visitor"
                              style={{ color: "#34d399" }}
                              onClick={(e) => {
                                e.stopPropagation();
                                changeStatus(v, "Approved");
                              }}
                            >
                              <BadgeCheck size={15} />
                            </button>
                            <button
                              title="Deny entry"
                              style={{ color: "#f87171" }}
                              onClick={(e) => {
                                e.stopPropagation();
                                changeStatus(v, "Rejected");
                              }}
                            >
                              <XCircle size={15} />
                            </button>
                          </>
                        )}

                        {/* Guard / Admin Gate Operations */}
                        {isGuardOrAdmin && v.status === "Approved" && (
                          <button
                            title="Check in visitor"
                            style={{ color: "#38bdf8" }}
                            onClick={(e) => {
                              e.stopPropagation();
                              changeStatus(v, "Checked In");
                            }}
                          >
                            <LogIn size={15} />
                          </button>
                        )}

                        {isGuardOrAdmin && v.status === "Checked In" && (
                          <button
                            title="Check out visitor"
                            style={{ color: "#a78bfa" }}
                            onClick={(e) => {
                              e.stopPropagation();
                              changeStatus(v, "Checked Out");
                            }}
                          >
                            <LogOut size={15} />
                          </button>
                        )}

                        {/* Spacer when no gate operation is active so Delete remains aligned in column */}
                        {isGuardOrAdmin && v.status !== "Approved" && v.status !== "Checked In" && v.status !== "Pending" && (
                          <div style={{ width: "32px", height: "32px", flexShrink: 0 }} />
                        )}

                        {/* Delete Visitor Record */}
                        <button
                          type="button"
                          className="btn-delete-visitor"
                          title="Delete visitor record"
                          style={{
                            color: "#f87171",
                            background: "rgba(239, 68, 68, 0.15)",
                            border: "1px solid rgba(239, 68, 68, 0.35)",
                            borderRadius: "7px",
                            cursor: "pointer",
                            width: "32px",
                            height: "32px",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteVisitor(v);
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <footer className="visitor-footer">
            Showing {visible.length} visitors{" "}
            <button onClick={() => notify("Visitor register exported.")}>Export Register</button>
          </footer>
        </section>

        {!detailClosed && selected && (
          <aside className="visitor-detail">
            <div className="visitor-detail-head">
              <div>
                <span>Visitor Details</span>
                <h2>{selected.name}</h2>
                <small>{selected.id}</small>
              </div>
              <button
                type="button"
                title="Close details"
                onClick={() => setDetailClosed(true)}
                style={{
                  background: "rgba(255, 255, 255, 0.08)",
                  border: "1px solid rgba(255, 255, 255, 0.16)",
                  borderRadius: "8px",
                  width: "32px",
                  height: "32px",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#94a3b8",
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div className="visitor-avatar-large">
              {(selected.name || "V")
                .split(" ")
                .map((part) => part[0])
                .join("")
                .slice(0, 2)}
            </div>

            <dl>
              <div>
                <dt>Purpose</dt>
                <dd>{selected.purpose}</dd>
              </div>
              <div>
                <dt>Visiting</dt>
                <dd>
                  {selected.resident} · {selected.flat}
                </dd>
              </div>
              <div>
                <dt>
                  <Phone size={14} /> Mobile
                </dt>
                <dd>{selected.phone || "Not provided"}</dd>
              </div>
              <div>
                <dt>
                  <Car size={14} /> Vehicle
                </dt>
                <dd>{selected.vehicle || "None"}</dd>
              </div>
              <div>
                <dt>
                  <CalendarDays size={14} /> Entry Time
                </dt>
                <dd>{selected.time || (selected.visitTime ? new Date(selected.visitTime).toLocaleString() : "–")}</dd>
              </div>
            </dl>

            <em className={`visitor-status ${styleStatus(selected.status)}`}>{selected.status}</em>

            <div className="visitor-actions" style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "14px" }}>
              {selected.status === "Pending" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                  <button className="visitor-primary" onClick={() => updateStatus("Approved")}>
                    <BadgeCheck size={16} /> Approve
                  </button>
                  <button
                    onClick={() => updateStatus("Rejected")}
                    style={{
                      background: "rgba(220, 38, 38, 0.2)",
                      border: "1px solid #ef4444",
                      color: "#fca5a5",
                      borderRadius: "8px",
                      padding: "8px 12px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "6px",
                      fontWeight: 600,
                      cursor: "pointer",
                      fontSize: "12px",
                    }}
                  >
                    <XCircle size={16} /> Deny
                  </button>
                </div>
              )}

              {isGuardOrAdmin && selected.status === "Approved" && (
                <button className="visitor-primary" onClick={() => updateStatus("Checked In")}>
                  <LogIn size={16} /> Check In
                </button>
              )}

              {isGuardOrAdmin && selected.status === "Checked In" && (
                <button className="visitor-primary" onClick={() => updateStatus("Checked Out")}>
                  <LogOut size={16} /> Check Out
                </button>
              )}

              <button
                className="visitor-secondary"
                onClick={() => notify(`Call request sent to ${selected.resident}.`)}
              >
                <Phone size={16} /> Contact Resident
              </button>

              <button
                type="button"
                className="visitor-delete-btn"
                title="Delete visitor record"
                onClick={() => handleDeleteVisitor(selected)}
                style={{
                  background: "rgba(239, 68, 68, 0.15)",
                  border: "1px solid rgba(239, 68, 68, 0.4)",
                  color: "#f87171",
                  borderRadius: "8px",
                  padding: "9px 14px",
                  fontWeight: 600,
                  fontSize: "12px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  marginTop: "4px",
                }}
              >
                <Trash2 size={15} /> Delete Visitor Record
              </button>
            </div>
          </aside>
        )}
      </div>

      {showForm && (
        <div className="visitor-modal-backdrop" onClick={() => setShowForm(false)}>
          <form className="visitor-modal" onClick={(e) => e.stopPropagation()} onSubmit={addVisitor}>
            <div>
              <h2>{isResident ? "Pre-Approve Guest" : "Add Visitor"}</h2>
              <button type="button" onClick={() => setShowForm(false)}>
                <X size={19} />
              </button>
            </div>

            <label>
              Visitor name
              <input name="name" required placeholder="e.g. Suresh Nair" />
            </label>

            <div className="visitor-form-grid">
              <label>
                Purpose
                <select name="purpose">
                  <option>Personal Visit</option>
                  <option>Delivery</option>
                  <option>Service Provider</option>
                </select>
              </label>
              <label>
                Flat number
                <input
                  name="flat"
                  required
                  defaultValue={isResident ? user?.flat : ""}
                  readOnly={isResident}
                  placeholder="e.g. A-1203"
                  style={isResident ? { opacity: 0.8, cursor: "not-allowed" } : {}}
                />
              </label>
            </div>

            <label>
              Mobile number
              <input name="phone" required placeholder="+91 98765 43210" />
            </label>

            <label>
              Visiting which resident? (who called)
              <input
                name="resident"
                defaultValue={isResident ? user?.name : ""}
                readOnly={isResident}
                placeholder="e.g. Arjun Mehta"
                style={isResident ? { opacity: 0.8, cursor: "not-allowed" } : {}}
              />
            </label>

            <div className="visitor-form-grid">
              <label>
                Vehicle number
                <input name="vehicle" placeholder="MH 09 AB 1234" />
              </label>
              <label>
                Visit time
                <input type="datetime-local" name="visitTime" />
              </label>
            </div>

            <footer>
              <button type="button" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button className="visitor-primary">
                {isResident ? "Pre-Approve Guest" : "Register Visitor"}
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* In-App Visitor Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="visitor-modal-backdrop"
          style={{ zIndex: 9999 }}
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            className="visitor-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "420px" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Trash2 size={20} style={{ color: "#f87171" }} />
                <h2 style={{ margin: 0, fontSize: "17px" }}>Delete Visitor Record</h2>
              </div>
              <button
                type="button"
                onClick={() => !deleting && setDeleteTarget(null)}
                disabled={deleting}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#94a3b8",
                  cursor: "pointer",
                  padding: 4,
                }}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ margin: "12px 0 14px", color: "#94a3b8", fontSize: "12px", lineHeight: "1.5" }}>
              Are you sure you want to delete this visitor entry from the register?
            </p>

            <div
              style={{
                background: "rgba(15, 23, 42, 0.75)",
                border: "1px solid rgba(239, 68, 68, 0.25)",
                borderRadius: "10px",
                padding: "12px 14px",
                marginBottom: "16px",
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "8px 12px",
                fontSize: "11.5px",
              }}
            >
              <div>
                <span style={{ color: "#64748b", display: "block" }}>Entry ID</span>
                <strong style={{ color: "#38bdf8", fontFamily: "monospace" }}>{deleteTarget.id}</strong>
              </div>
              <div>
                <span style={{ color: "#64748b", display: "block" }}>Visitor Name</span>
                <strong style={{ color: "#e2e8f0" }}>{deleteTarget.name}</strong>
              </div>
              <div>
                <span style={{ color: "#64748b", display: "block" }}>Visiting Flat</span>
                <strong style={{ color: "#e2e8f0" }}>{deleteTarget.flat} ({deleteTarget.resident})</strong>
              </div>
              <div>
                <span style={{ color: "#64748b", display: "block" }}>Purpose</span>
                <strong style={{ color: "#cbd5e1" }}>{deleteTarget.purpose}</strong>
              </div>
            </div>

            <p style={{ fontSize: "11px", color: "#fca5a5", margin: "0 0 16px" }}>
              ⚠️ This will permanently remove the entry from the society visitor logs.
            </p>

            <footer style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                style={{
                  background: "rgba(255, 255, 255, 0.08)",
                  border: "1px solid rgba(255, 255, 255, 0.15)",
                  color: "#cbd5e1",
                  borderRadius: "8px",
                  padding: "9px 16px",
                  cursor: "pointer",
                  fontSize: "12px",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteVisitor}
                disabled={deleting}
                style={{
                  background: "#dc2626",
                  color: "#fff",
                  boxShadow: "0 0 14px rgba(220, 38, 38, 0.4)",
                  padding: "9px 18px",
                  fontSize: "12px",
                  fontWeight: 600,
                  borderRadius: "8px",
                  border: "none",
                  cursor: "pointer",
                }}
              >
                {deleting ? "Deleting..." : "Delete Record"}
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}

function VStat({ icon, value, label, color }) {
  return (
    <div className="visitor-stat">
      <span className={color}>{icon}</span>
      <div>
        <strong>{value}</strong>
        <p>{label}</p>
      </div>
    </div>
  );
}

export default Visitors;
