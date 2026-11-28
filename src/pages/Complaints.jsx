import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api";
import { getCachedData, setCachedData, invalidateCache } from "../services/cache";
import {
  CheckCircle2,
  ChevronDown,
  Clock3,
  Eye,
  MessageSquareWarning,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserRound,
  UsersRound,
  Wrench,
  X,
} from "lucide-react";

const QUICK = {
  "Water Problem": "Water",
  "Electricity Problem": "Electrical",
  "Parking Problem": "Parking",
  "Write your own": "Other",
};

const cls = (value) => (value || "").toLowerCase().replaceAll(" ", "-");

export default function Complaints({ user }) {
  const currentUser = user || (() => {
    try {
      return JSON.parse(localStorage.getItem("smartSocietyUser")) || {};
    } catch {
      return {};
    }
  })();

  const [complaints, setComplaints] = useState(() => getCachedData("complaints", []));
  const [selected, setSelected] = useState(() => {
    const cached = getCachedData("complaints", []);
    return cached.length ? cached[0] : null;
  });
  const [role, setRole] = useState(
    ["Admin", "Security Guard", "Maintenance Staff"].includes(currentUser.role)
      ? currentUser.role
      : "Resident"
  );
  const detailStorageKey = `complaintsDetailClosed_${currentUser?.username || "anon"}_${currentUser?.role || "role"}`;
  const [detailClosed, setDetailClosedState] = useState(() => {
    try {
      return sessionStorage.getItem(detailStorageKey) === "true";
    } catch {
      return false;
    }
  });
  const setDetailClosed = (closed) => {
    setDetailClosedState(closed);
    try {
      if (closed) sessionStorage.setItem(detailStorageKey, "true");
      else sessionStorage.removeItem(detailStorageKey);
    } catch {}
  };
  const openComplaintDetails = (c) => {
    setSelected(c);
    setDetailClosed(false);
  };
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All Status");
  const [showForm, setShowForm] = useState(false);
  const [complaintSection, setComplaintSection] = useState("general"); // "general" | "personal"
  const [comment, setComment] = useState("");
  const [notice, setNotice] = useState("");
  const [quick, setQuick] = useState("Water Problem");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const isStaff =
    currentUser.role === "Maintenance Staff" ||
    currentUser.role === "Security Guard" ||
    role === "Maintenance Staff" ||
    role === "Security Guard";

  const canRaise = !isStaff;

  const loadComplaints = () => {
    apiRequest("/complaints")
      .then((items) => {
        if (Array.isArray(items)) {
          setComplaints(items);
          setCachedData("complaints", items);
          setSelected((prev) => {
            if (prev) {
              const match = items.find((it) => (it.id && it.id === prev.id) || (it._id && it._id === prev._id));
              if (match) return match;
            }
            return items[0] || null;
          });
        }
      })
      .catch((err) => {
        console.error("Failed to load complaints:", err);
      });
  };

  useEffect(() => {
    loadComplaints();
    const interval = window.setInterval(() => {
      if (typeof document !== "undefined" && !document.hidden) loadComplaints();
    }, 15000);
    const onFocus = () => loadComplaints();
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

  // Filter complaints strictly according to confidentiality & role permissions
  const shown = useMemo(
    () =>
      complaints.filter((c) => {
        const matchesSearch = `${c.title} ${c.id} ${c.resident} ${c.flat}`
          .toLowerCase()
          .includes(search.toLowerCase());
        if (!matchesSearch) return false;

        if (filter !== "All Status" && c.status !== filter) return false;

        const isPersonal =
          c.category === "Personal Complaint" ||
          c.category === "Personal" ||
          Boolean(c.isPersonal) ||
          String(c.title || "").startsWith("[Personal]");

        if (role === "Admin") {
          return true; // Admin can see all complaints
        }

        if (role === "Maintenance Staff") {
          // Maintenance Staff must NEVER see personal complaints
          return !isPersonal;
        }

        if (role === "Security Guard") {
          // Security Guard must NEVER see personal complaints
          return (
            !isPersonal &&
            ["Security", "Parking", "Common Area"].includes(c.category)
          );
        }

        if (role === "Resident") {
          // Residents only see their own flat's complaints
          if (!currentUser.flat) return true;
          return (
            String(c.flat || "").trim().toLowerCase() ===
            String(currentUser.flat || "").trim().toLowerCase()
          );
        }

        return false;
      }),
    [complaints, search, filter, role, currentUser.flat]
  );

  const activeSelected =
    shown.find((c) => c.id === selected?.id) || shown[0] || null;

  const isPersonalSelected =
    activeSelected?.category === "Personal Complaint" ||
    activeSelected?.category === "Personal" ||
    Boolean(activeSelected?.isPersonal) ||
    String(activeSelected?.title || "").startsWith("[Personal]");

  // Maintenance staff cannot manage or update personal complaints
  const canManage =
    role === "Admin" || (role === "Maintenance Staff" && !isPersonalSelected);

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
    if (isStaff) {
      notify("Maintenance team and security guards do not have authority to raise complaints. Only residents can raise complaints.");
      setShowForm(false);
      return;
    }
    const d = new FormData(e.currentTarget);
    const isPersonal = complaintSection === "personal";
    const rawTitle = isPersonal
      ? d.get("title")
      : quick === "Write your own"
      ? d.get("title")
      : quick;

    try {
      let item;
      try {
        // Try submitting with category "Personal Complaint"
        item = await apiRequest("/complaints", {
          method: "POST",
          body: JSON.stringify({
            title: rawTitle,
            category: isPersonal ? "Personal Complaint" : QUICK[quick],
            isPersonal,
            priority: d.get("priority"),
            description: d.get("description"),
            resident: currentUser.name || "Resident",
            flat:
              currentUser.flat ||
              (currentUser.role === "Maintenance Staff"
                ? "Maintenance / Common Area"
                : "Society"),
          }),
        });
      } catch (err) {
        // If Render backend is still building the new enum, fallback to category "Other" with isPersonal: true
        if (isPersonal && (err?.message || "").includes("enum")) {
          item = await apiRequest("/complaints", {
            method: "POST",
            body: JSON.stringify({
              title: rawTitle.startsWith("[Personal]") ? rawTitle : `[Personal] ${rawTitle}`,
              category: "Other",
              isPersonal: true,
              priority: d.get("priority"),
              description: d.get("description"),
              resident: currentUser.name || "Resident",
              flat:
                currentUser.flat ||
                (currentUser.role === "Maintenance Staff"
                  ? "Maintenance / Common Area"
                  : "Society"),
            }),
          });
        } else {
          throw err;
        }
      }

      setComplaints((all) => [item, ...all]);
      setSelected(item);
      setShowForm(false);
      setQuick("Water Problem");
      setComplaintSection("general");
      notify(
        isPersonal
          ? "Personal complaint submitted directly to Admin."
          : "Your complaint was raised successfully."
      );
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

  const deleteComplaintComment = async (commentIndex) => {
    if (!selected) return;
    try {
      const updated = await apiRequest(`/complaints/${selected.id}/comments/${commentIndex}`, {
        method: "DELETE",
      });
      setComplaints((all) => all.map((c) => (c.id === updated.id ? updated : c)));
      setSelected(updated);
      notify("Comment deleted permanently.");
    } catch (err) {
      notify(err.message || "Failed to delete comment.");
    }
  };

  const confirmDeleteComplaint = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id || deleteTarget._id;
    setDeleting(true);
    try {
      await apiRequest(`/complaints/${encodeURIComponent(targetId)}`, {
        method: "DELETE",
      });
      setComplaints((all) => {
        const next = all.filter((c) => c.id !== targetId && c._id !== targetId);
        if (selected?.id === targetId || selected?._id === targetId) {
          setSelected(next[0] || null);
        }
        return next;
      });
      notify(`Complaint #${targetId} deleted permanently.`);
      setDeleteTarget(null);
    } catch (err) {
      notify(err.message || "Failed to delete complaint.");
    } finally {
      setDeleting(false);
    }
  };

  const canDelete =
    activeSelected &&
    (role === "Admin" ||
      currentUser.role === "Admin" ||
      (role === "Resident" &&
        (!currentUser.flat ||
          String(activeSelected.flat || "").trim().toLowerCase() ===
            String(currentUser.flat || "").trim().toLowerCase())));

  return (
    <div className="complaints-page">
      {notice && <div className="complaint-notice">{notice}</div>}
      <header className="complaint-title">
        <div>
          <h1>{role === "Resident" ? "My Complaints" : "Complaints Management"}</h1>
          <p>
            {role === "Resident"
              ? "Raise general society repairs or personal complaints directly to Admin."
              : "Review, assign, and manage society repairs and personal resident complaints."}
          </p>
        </div>
        {canRaise && (
          <button
            className="complaint-primary"
            onClick={() => {
              setComplaintSection("general");
              setShowForm(true);
            }}
          >
            <Plus size={17} /> Raise New Complaint
          </button>
        )}
      </header>

      {currentUser.role === "Admin" && (
        <div className="complaint-role-switcher">
          <span>View as</span>
          <button
            className={role === "Resident" ? "active" : ""}
            onClick={() => setRole("Resident")}
          >
            <UserRound size={15} /> Resident
          </button>
          <button
            className={role === "Admin" ? "active" : ""}
            onClick={() => setRole("Admin")}
          >
            <UsersRound size={15} /> Admin
          </button>
          <button
            className={role === "Maintenance Staff" ? "active" : ""}
            onClick={() => setRole("Maintenance Staff")}
          >
            <Wrench size={15} /> Maintenance Staff
          </button>
          <button
            className={role === "Security Guard" ? "active" : ""}
            onClick={() => setRole("Security Guard")}
          >
            <ShieldCheck size={15} /> Security Guard
          </button>
        </div>
      )}

      <div className="complaint-stats">
        <Stat
          icon={<MessageSquareWarning />}
          value={shown.length}
          label={role === "Resident" ? "My complaints" : "Visible complaints"}
          color="purple"
        />
        <Stat
          icon={<Clock3 />}
          value={shown.filter((c) => c.status === "Pending").length}
          label="Pending"
          color="amber"
        />
        <Stat
          icon={<Wrench />}
          value={shown.filter((c) => c.status === "In Progress").length}
          label="In Progress"
          color="blue"
        />
        <Stat
          icon={<CheckCircle2 />}
          value={shown.filter((c) => c.status === "Resolved").length}
          label="Resolved"
          color="green"
        />
      </div>

      <div
        className="complaint-layout"
        style={detailClosed || !activeSelected ? { gridTemplateColumns: "1fr" } : undefined}
      >
        <section className="complaint-list-card">
          <div className="complaint-toolbar">
            <label>
              <Search size={17} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search complaints..."
              />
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
            {shown.map((c) => {
              const isItemPersonal =
                c.category === "Personal Complaint" ||
                c.category === "Personal" ||
                Boolean(c.isPersonal) ||
                String(c.title || "").startsWith("[Personal]");

              const displayTitle = String(c.title || "").replace(/^\[Personal\]\s*/i, "");

              return (
                <button
                  key={c.id}
                  onClick={() => openComplaintDetails(c)}
                  className={`complaint-item ${
                    activeSelected?.id === c.id ? "active" : ""
                  } ${isItemPersonal ? "personal" : ""}`}
                >
                  <span
                    className={`complaint-symbol ${
                      isItemPersonal ? "personal" : cls(c.status)
                    }`}
                  >
                    <MessageSquareWarning size={19} />
                  </span>
                  <span className="complaint-summary">
                    <b style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      {isItemPersonal && (
                        <span className="personal-badge-pill">Personal</span>
                      )}
                      {displayTitle}
                    </b>
                    <small>
                      #{c.id} · {isItemPersonal ? "Personal" : c.category} · {c.flat}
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
                        <small
                          style={{
                            display: "block",
                            fontSize: "9px",
                            opacity: 0.85,
                          }}
                        >
                          {c.resolvedAt
                            ? `${Math.max(
                                0,
                                7 -
                                  Math.floor(
                                    (Date.now() -
                                      new Date(c.resolvedAt).getTime()) /
                                      86400000
                                  )
                              )}d left`
                            : "7d retention"}
                        </small>
                      )}
                    </em>
                    <i className={`priority ${c.priority?.toLowerCase()}`}>
                      {c.priority}
                    </i>
                  </span>
                </button>
              );
            })}
            {!shown.length && (
              <p className="complaint-empty">No complaints match these filters.</p>
            )}
          </div>
        </section>

        {!detailClosed && activeSelected && (
        <aside className="complaint-detail">
          <>
              <div className="detail-heading">
                <div>
                  <span>Complaint #{activeSelected.id}</span>
                  <h2>{String(activeSelected.title || "").replace(/^\[Personal\]\s*/i, "")}</h2>
                </div>
                <button
                  type="button"
                  title="Close Details"
                  aria-label="Close Complaint Details"
                  onClick={() => setDetailClosed(true)}
                >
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
                    <span
                      style={{ marginLeft: "6px", fontSize: "11px", opacity: 0.9 }}
                    >
                      ({activeSelected.resolvedAt
                        ? `${Math.max(
                            0,
                            7 -
                              Math.floor(
                                (Date.now() -
                                  new Date(activeSelected.resolvedAt).getTime()) /
                                  86400000
                              )
                          )} days remaining`
                        : "clears in 7 days"})
                    </span>
                  )}
                </em>
                <i className={`priority ${activeSelected.priority?.toLowerCase()}`}>
                  {activeSelected.priority} Priority
                </i>
                {isPersonalSelected && (
                  <span className="personal-badge-pill">Admin Only</span>
                )}
              </div>

              {isPersonalSelected && (
                <div className="complaint-confidential-banner">
                  <p>This complaint is private between you and the Society Admin.</p>
                </div>
              )}

              <p className="detail-description">{activeSelected.description}</p>

              <dl>
                <div>
                  <dt>Category</dt>
                  <dd>
                    {isPersonalSelected ? (
                      <span style={{ color: "#f59e0b", fontWeight: "600" }}>
                        Personal Complaint (Admin Only)
                      </span>
                    ) : (
                      activeSelected.category
                    )}
                  </dd>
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
                  <dd>
                    {isPersonalSelected ? (
                      <span style={{ color: "#f59e0b", fontWeight: "600" }}>
                        Society Admin
                      </span>
                    ) : activeSelected.category === "Security" ? (
                      "Security Desk"
                    ) : (
                      "Maintenance Team"
                    )}
                  </dd>
                </div>
              </dl>

              {activeSelected.comments && activeSelected.comments.length > 0 && (
                <div
                  style={{
                    marginTop: "12px",
                    borderTop: "1px solid #e2e8f0",
                    paddingTop: "10px",
                  }}
                >
                  <h4
                    style={{
                      fontSize: "13px",
                      fontWeight: "600",
                      marginBottom: "8px",
                    }}
                  >
                    Updates &amp; Notes
                  </h4>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {activeSelected.comments.map((cm, i) => (
                      <div
                        key={i}
                        style={{
                          background: isPersonalSelected ? "#fffbeb" : "#f8fafc",
                          border: isPersonalSelected
                            ? "1px solid #fde68a"
                            : "1px solid #e2e8f0",
                          padding: "8px 10px",
                          borderRadius: "6px",
                          fontSize: "12px",
                          color: isPersonalSelected ? "#92400e" : "#1e293b",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <b>{cm.author}</b> ({cm.role}): {cm.text}
                        </div>
                        {(role === "Admin" || cm.author === user?.name || cm.author === user?.username) && (
                          <button
                            type="button"
                            title="Delete comment"
                            onClick={() => deleteComplaintComment(i)}
                            style={{
                              background: "rgba(239, 68, 68, 0.1)",
                              border: "1px solid rgba(239, 68, 68, 0.25)",
                              borderRadius: "4px",
                              color: "#ef4444",
                              cursor: "pointer",
                              padding: "3px 6px",
                              display: "inline-flex",
                              alignItems: "center",
                              flexShrink: 0,
                            }}
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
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
                {canDelete && (
                  <button
                    className="delete"
                    onClick={() => setDeleteTarget(activeSelected)}
                    title={
                      role === "Admin"
                        ? "Delete complaint permanently"
                        : "Delete complaint filed by mistake"
                    }
                  >
                    <Trash2 size={16} />{" "}
                    {role === "Admin"
                      ? "Delete Complaint"
                      : "Delete Complaint (Mistake)"}
                  </button>
                )}
              </div>

              <div className="complaint-comment">
                <h3>{canManage ? "Update Resident" : "Add a follow-up"}</h3>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={
                    isPersonalSelected
                      ? "Write a private update to the Society Admin..."
                      : "Write an update..."
                  }
                />
                <button className="complaint-primary" onClick={sendComment}>
                  <Send size={15} /> Send Update
                </button>
              </div>
            </>
        </aside>
        )}
      </div>

      {showForm && (
        <div className="complaint-modal-backdrop" onClick={() => setShowForm(false)}>
          <form
            className="complaint-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={submit}
          >
            <div>
              <h2>Raise New Complaint</h2>
              <button type="button" onClick={() => setShowForm(false)}>
                <X size={19} />
              </button>
            </div>

            {/* Dedicated Complaint Section Switcher */}
            <div className="complaint-section-selector">
              <button
                type="button"
                className={`section-btn ${
                  complaintSection === "general" ? "active" : ""
                }`}
                onClick={() => setComplaintSection("general")}
              >
                <Wrench size={15} /> General / Maintenance
              </button>
              <button
                type="button"
                className={`section-btn personal ${
                  complaintSection === "personal" ? "active" : ""
                }`}
                onClick={() => setComplaintSection("personal")}
              >
                Personal Complaint (Admin Only)
              </button>
            </div>

            {complaintSection === "personal" ? (
              <>
                <div className="personal-notice-box">
                  <p>This complaint is private between you and the Society Admin.</p>
                </div>

                <label>
                  Personal Complaint Subject / Concern
                  <input
                    name="title"
                    required
                    placeholder="e.g. Neighbor noise issue, privacy dispute, flatmate matter, staff grievance"
                  />
                </label>
              </>
            ) : (
              <>
                <div className="quick-picks">
                  {Object.keys(QUICK).map((q) => (
                    <button
                      type="button"
                      key={q}
                      className={quick === q ? "active" : ""}
                      onClick={() => setQuick(q)}
                    >
                      {q}
                    </button>
                  ))}
                </div>
                {quick === "Write your own" && (
                  <label>
                    Write your problem
                    <input
                      name="title"
                      required
                      placeholder="e.g. Lift is not working"
                    />
                  </label>
                )}
              </>
            )}

            <div className="form-grid">
              <label>
                Your name
                <input
                  name="resident"
                  value={currentUser.name || "Resident"}
                  readOnly
                  tabIndex={-1}
                  style={{
                    backgroundColor: "rgba(15, 23, 42, 0.75)",
                    color: "#94a3b8",
                    borderColor: "#1e293b",
                    cursor: "not-allowed",
                    userSelect: "none",
                  }}
                />
              </label>
              <label>
                Flat / Location
                <input
                  name="flat"
                  value={
                    currentUser.flat ||
                    (currentUser.role === "Maintenance Staff"
                      ? "Maintenance / Common Area"
                      : "Society")
                  }
                  readOnly
                  tabIndex={-1}
                  style={{
                    backgroundColor: "rgba(15, 23, 42, 0.75)",
                    color: "#94a3b8",
                    borderColor: "#1e293b",
                    cursor: "not-allowed",
                    userSelect: "none",
                  }}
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
              <textarea
                name="description"
                required
                placeholder={
                  complaintSection === "personal"
                    ? "Explain the matter in detail for the Society Admin..."
                    : "Describe the issue..."
                }
              />
            </label>

            <footer>
              <button type="button" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button
                className={`complaint-primary ${
                  complaintSection === "personal" ? "personal-submit" : ""
                }`}
              >
                {complaintSection === "personal"
                  ? "Submit Personal Complaint"
                  : "Submit Complaint"}
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* In-App Centered Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="complaint-modal-backdrop"
          style={{ zIndex: 99999 }}
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            className="complaint-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "420px", textAlign: "center" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "rgba(239, 68, 68, 0.15)", display: "flex", alignItems: "center", justifyContent: "center", color: "#ef4444" }}>
                  <Trash2 size={18} />
                </div>
                <h2 style={{ fontSize: "16px", margin: 0, color: "#f87171" }}>Delete Complaint</h2>
              </div>
              <button type="button" onClick={() => !deleting && setDeleteTarget(null)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer" }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ margin: "20px 0", color: "#cbd5e1", fontSize: "13px", lineHeight: "1.5" }}>
              <p>Are you sure you want to delete this complaint? This cannot be undone.</p>
              <div style={{ marginTop: "12px", padding: "12px", background: "rgba(15, 23, 42, 0.6)", borderRadius: "8px", border: "1px solid #1e293b", textAlign: "left", fontSize: "12px" }}>
                <strong style={{ color: "#f1f5f9" }}>#{deleteTarget.id} · {deleteTarget.title}</strong>
                <div style={{ color: "#94a3b8", marginTop: "4px" }}>Flat: {deleteTarget.flat} · Raised by {deleteTarget.resident}</div>
              </div>
            </div>

            <footer style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "16px" }}>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                style={{ padding: "8px 16px", borderRadius: "8px", border: "1px solid #334155", background: "#1e293b", color: "#f1f5f9", cursor: "pointer", fontSize: "13px" }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteComplaint}
                disabled={deleting}
                style={{ padding: "8px 16px", borderRadius: "8px", border: "none", background: "#dc2626", color: "#fff", cursor: "pointer", fontSize: "13px", fontWeight: "600" }}
              >
                {deleting ? "Deleting..." : "Delete Permanently"}
              </button>
            </footer>
          </div>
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
