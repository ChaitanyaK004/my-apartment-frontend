import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api";
import { getCachedData, setCachedData } from "../services/cache";
import { BadgeCheck, Building2, ChevronDown, Download, Eye, FileText, HeartHandshake, Mail, MapPin, Pencil, Phone, Plus, Search, Trash2, Users, UserRound, WalletCards, X } from "lucide-react";
import Modal from "../components/common/Modal";
import { Field, Toast } from "../components/common/Ops";
import useToast from "../utils/useToast";
import useSubmit from "../utils/useSubmit";

const seedResidents = [
  { initials: "AM", name: "Arjun Mehta", flat: "A-1203", wing: "A Wing", mobile: "+91 98765 43210", email: "arjun@myapartment.com", type: "Owner", status: "Active", date: "15 Jan 2025", color: "orange" },
  { initials: "PP", name: "Priya Patel", flat: "C-502", wing: "C Wing", mobile: "+91 98765 43211", email: "priya@myapartment.com", type: "Tenant", status: "Active", date: "10 Feb 2025", color: "purple" },
  { initials: "RS", name: "Rahul Sharma", flat: "B-304", wing: "B Wing", mobile: "+91 98765 43212", email: "rahul@gmail.com", type: "Owner", status: "Active", date: "05 Dec 2024", color: "green" },
  { initials: "AS", name: "Amit Singh", flat: "D-204", wing: "D Wing", mobile: "+91 98765 43213", email: "amit@gmail.com", type: "Tenant", status: "Inactive", date: "20 Mar 2025", color: "pink" },
  { initials: "SP", name: "Sneha Pillai", flat: "A-1102", wing: "A Wing", mobile: "+91 98765 43214", email: "sneha@gmail.com", type: "Owner", status: "Active", date: "01 Apr 2025", color: "teal" },
];

function Filter({ value, setValue, options }) {
  return (
    <label className="resident-filter">
      <select value={value} onChange={(e) => setValue(e.target.value)}>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
      <ChevronDown size={15} />
    </label>
  );
}

function Detail({ icon: Icon, label, value, valueClass = "" }) {
  return (
    <div>
      <dt>
        <Icon size={15} />
        {label}
      </dt>
      <dd className={valueClass}>{value}</dd>
    </div>
  );
}

function MiniCard({ title, children, className = "", onView }) {
  return (
    <section className={`resident-mini-card ${className}`}>
      <div className="mini-head">
        <h3>{title}</h3>
        <button onClick={onView}>View All</button>
      </div>
      {children}
    </section>
  );
}

function ListRow({ icon, color, title, sub, right, tag }) {
  return (
    <div className="list-row">
      <span className={`list-icon ${color}`}>{icon}</span>
      <div>
        <b>{title}</b>
        <small>{sub}</small>
      </div>
      {right && <span className="row-right">{right}</span>}
      {tag && <em className="tag active">{tag}</em>}
    </div>
  );
}

function Document({ title, sub, onDownload }) {
  return (
    <div className="document-row">
      <span>
        <FileText size={16} />
      </span>
      <b>{title}</b>
      <small>{sub}</small>
      <button title={`Download ${title}`} onClick={() => onDownload?.(title)}>
        <Download size={15} />
      </button>
    </div>
  );
}

export default function Residents() {
  const [search, setSearch] = useState("");
  const [wing, setWing] = useState("All Wings");
  const [type, setType] = useState("All Types");
  const [status, setStatus] = useState("All Status");
  const [residents, setResidents] = useState(() => getCachedData("residents", seedResidents));
  const [selected, setSelected] = useState(() => {
    const list = getCachedData("residents", seedResidents);
    return list[0] || null;
  });
  const [profileClosed, setProfileClosedState] = useState(() => {
    try {
      return sessionStorage.getItem("residentsProfileClosed") === "true";
    } catch {
      return false;
    }
  });
  const setProfileClosed = (closed) => {
    setProfileClosedState(closed);
    try {
      if (closed) sessionStorage.setItem("residentsProfileClosed", "true");
      else sessionStorage.removeItem("residentsProfileClosed");
    } catch {}
  };
  const openResidentProfile = (resident) => {
    setSelected(resident);
    setProfileClosed(false);
  };
  const [showAdd, setShowAdd] = useState(false);
  const [editingResident, setEditingResident] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, notify] = useToast();

  useEffect(() => {
    apiRequest("/residents")
      .then((items) => {
        if (items?.length) {
          setResidents(items);
          setCachedData("residents", items);
          setSelected((prev) => items.find((x) => x.id === prev?.id) || items[0]);
        }
      })
      .catch(() => notify("Using offline resident data while the backend is unavailable.", "error"));
  }, []);

  const filtered = useMemo(
    () =>
      residents.filter(
        (r) =>
          `${r.name} ${r.flat} ${r.mobile} ${r.email}`.toLowerCase().includes(search.toLowerCase()) &&
          (wing === "All Wings" || r.wing === wing) &&
          (type === "All Types" || r.type === type) &&
          (status === "All Status" || r.status === status)
      ),
    [residents, search, wing, type, status]
  );

  const handleAddResident = async (d) => {
    const body = {
      name: d.name,
      flat: d.flat,
      wing: d.wing || (d.flat ? `${d.flat[0]} Wing` : undefined),
      residenceName: d.residenceName || "Green Valley",
      mobile: d.mobile,
      email: d.email,
      type: d.type || "Owner",
    };
    if (d.username) {
      body.login = {
        username: d.username,
        password: d.password,
        email: d.email,
      };
    }
    const item = await apiRequest("/residents", {
      method: "POST",
      body: JSON.stringify(body),
    });
    setResidents((list) => [item, ...list]);
    setSelected(item);
    setShowAdd(false);
    notify(`${item.name} added to the directory.`);
  };

  const handleEditResident = async (d) => {
    if (!editingResident) return;
    const body = {
      name: d.name,
      flat: d.flat,
      wing: d.wing || (d.flat ? `${d.flat[0]} Wing` : undefined),
      residenceName: d.residenceName,
      mobile: d.mobile,
      email: d.email,
      type: d.type,
      status: d.status,
    };
    const updated = await apiRequest(`/residents/${editingResident.id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
    setResidents((list) => list.map((r) => (r.id === updated.id ? updated : r)));
    if (selected?.id === updated.id) setSelected(updated);
    setEditingResident(null);
    notify("Resident details updated.");
  };

  const deleteResident = (r) => {
    setDeleteTarget(r);
  };

  const confirmDeleteResident = async () => {
    if (!deleteTarget) return;
    const r = deleteTarget;
    setDeleting(true);
    try {
      await apiRequest(`/residents/${r.id}`, { method: "DELETE" });
      setResidents((list) => list.filter((x) => x.id !== r.id));
      if (selected?.id === r.id) setSelected(residents.find((x) => x.id !== r.id) || null);
      notify(`${r.name} removed successfully.`);
      setDeleteTarget(null);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setDeleting(false);
    }
  };

  const exportDirectory = (format) => {
    if (format === "Excel") {
      const body = [
        "Name,Flat,Wing,Mobile,Email,Type,Status",
        ...filtered.map((r) => [r.name, r.flat, r.wing, r.mobile, r.email, r.type, r.status].join(",")),
      ].join("\n");
      const url = URL.createObjectURL(new Blob([body], { type: "text/csv" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "resident-directory.csv";
      link.click();
      URL.revokeObjectURL(url);
    }
    notify(`${format} export is ready.`);
  };

  const activeSelected = selected || filtered[0] || seedResidents[0];

  const ownersCount = residents.filter((r) => r.type === "Owner").length;
  const tenantsCount = residents.filter((r) => r.type === "Tenant").length;
  const activeCount = residents.filter((r) => r.status === "Active").length;

  const overview = [
    [Users, "Total Residents", String(residents.length), "Registered accounts", "violet"],
    [UserRound, "Owners", String(ownersCount), `${residents.length ? Math.round((ownersCount / residents.length) * 100) : 0}% of total`, "green"],
    [UserRound, "Tenants", String(tenantsCount), `${residents.length ? Math.round((tenantsCount / residents.length) * 100) : 0}% of total`, "blue"],
    [Building2, "Flats Managed", String(new Set(residents.map((r) => r.flat).filter(Boolean)).size), "Active residences", "amber"],
    [BadgeCheck, "Active Residents", String(activeCount), `${residents.length ? Math.round((activeCount / residents.length) * 100) : 0}% Active`, "emerald"],
    [Users, "Directory Count", String(filtered.length), "Current query view", "violet"],
  ];

  return (
    <div className="residents-page">
      <Toast toast={toast} />
      <div className="resident-page-title">
        <div>
          <h1>Residents Management</h1>
          <p>Manage, view and organize all residents information</p>
        </div>
        <div className="resident-controls">
          <label className="resident-search">
            <Search size={18} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search resident by name, flat no., mobile, email..."
            />
          </label>
          <Filter value={wing} setValue={setWing} options={["All Wings", "A Wing", "B Wing", "C Wing", "D Wing"]} />
          <Filter value={type} setValue={setType} options={["All Types", "Owner", "Tenant"]} />
          <Filter value={status} setValue={setStatus} options={["All Status", "Active", "Inactive"]} />
          <button className="resident-primary" onClick={() => setShowAdd(true)}>
            <Plus size={17} /> Add New Resident
          </button>
        </div>
      </div>

      <div className="resident-overview">
        {overview.map(([Icon, title, value, note, tone]) => (
          <div className="resident-stat" key={title}>
            <span className={`resident-stat-icon ${tone}`}>
              <Icon size={28} />
            </span>
            <div>
              <p>{title}</p>
              <strong>{value}</strong>
              <small className={note.includes("↑") || note.includes("Active") ? "positive" : ""}>{note}</small>
            </div>
          </div>
        ))}
      </div>

      <div
        className="directory-profile-grid"
        style={profileClosed || !activeSelected ? { gridTemplateColumns: "1fr" } : undefined}
      >
        <section className="resident-directory">
          <div className="directory-head">
            <h2>Resident Directory</h2>
            <div>
              <button className="export excel" onClick={() => exportDirectory("Excel")}>
                <Download size={14} /> Export Excel
              </button>
              <button className="export pdf" onClick={() => exportDirectory("PDF")}>
                <FileText size={14} /> Export PDF
              </button>
            </div>
          </div>
          <div className="resident-table-wrap">
            <table className="resident-table">
              <thead>
                <tr>
                  <th>Resident</th>
                  <th>Flat No.</th>
                  <th>Wing</th>
                  <th>Mobile</th>
                  <th>Email</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Move-in Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr
                    className={activeSelected?.id === r.id ? "selected" : ""}
                    key={r.id || r.name}
                    onClick={() => openResidentProfile(r)}
                  >
                    <td>
                      <span className={`initials ${r.color || "orange"}`}>{r.initials || "R"}</span>
                      <b>{r.name}</b>
                    </td>
                    <td>{r.flat}</td>
                    <td>{r.wing || `${r.flat?.[0] || "A"} Wing`}</td>
                    <td>{r.mobile}</td>
                    <td>{r.email}</td>
                    <td>
                      <span className={`tag ${(r.type || "owner").toLowerCase()}`}>{r.type}</span>
                    </td>
                    <td>
                      <span className={`tag ${(r.status || "active").toLowerCase()}`}>{r.status}</span>
                    </td>
                    <td>{r.date || "Active"}</td>
                    <td>
                      <div className="table-actions">
                        <button
                          title="View Profile"
                          onClick={(e) => {
                            e.stopPropagation();
                            openResidentProfile(r);
                          }}
                        >
                          <Eye size={15} />
                        </button>
                        <button
                          title="Edit Details"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingResident(r);
                          }}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          title="Delete Resident"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteResident(r);
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <footer className="directory-foot">
            <span>
              Showing {filtered.length} of {residents.length} residents
            </span>
          </footer>
        </section>

        {!profileClosed && activeSelected && (
          <aside className="resident-profile-card">
            <div className="profile-top">
              <h2>Resident Profile</h2>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <button
                  className="profile-top-edit"
                  title="Edit Details"
                  onClick={() => setEditingResident(activeSelected)}
                >
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  className="profile-top-edit"
                  title="Close Profile"
                  aria-label="Close Resident Profile"
                  onClick={() => setProfileClosed(true)}
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="profile-main">
              <div className="profile-photo">{activeSelected.initials || "R"}</div>
              <div className="profile-name">
                <h3>{activeSelected.name}</h3>
                <span className="tag active">{activeSelected.status}</span>
                <p>{activeSelected.type}</p>
              </div>
            </div>
            <dl className="resident-details">
              <Detail icon={MapPin} label="Flat Number" value={activeSelected.flat} />
              <Detail icon={Building2} label="Wing" value={activeSelected.wing || `${activeSelected.flat?.[0]} Wing`} />
              <Detail icon={Phone} label="Mobile" value={activeSelected.mobile || "N/A"} />
              <Detail icon={Mail} label="Email" value={activeSelected.email || "N/A"} />
              <Detail icon={WalletCards} label="Role" value={activeSelected.type || "Resident"} />
              <Detail icon={HeartHandshake} label="Move-in Date" value={activeSelected.date || "Active"} />
              <Detail icon={Users} label="Residency" value={activeSelected.residenceName || "Green Valley"} />
              <Detail icon={BadgeCheck} label="Account" value={activeSelected.username ? `@${activeSelected.username}` : "Self"} valueClass="paid" />
            </dl>
          </aside>
        )}
      </div>

      <div className="resident-widgets">
        <MiniCard title="Household Information">
          {activeSelected && (
            <ListRow icon={<UserRound />} color="violet" title={activeSelected.name} sub={`Primary Resident · ${activeSelected.flat}`} tag="Active" />
          )}
        </MiniCard>
        <MiniCard title="Society Contact Information">
          <ListRow icon={<Phone />} color="blue" title="Emergency Contact" sub="+91 99887 76655 · Security Desk" />
          <ListRow icon={<Building2 />} color="green" title="Society Office" sub="Clubhouse Level 1 · 9 AM - 6 PM" />
        </MiniCard>
        <MiniCard title="Society Guidelines">
          <Document title="Society By-Laws 2026" sub="Updated Community Guidelines" onDownload={() => notify("By-Laws downloaded.")} />
          <Document title="Parking Regulations" sub="Allocated Bays & Rules" onDownload={() => notify("Parking regulations downloaded.")} />
        </MiniCard>
      </div>

      {showAdd && (
        <ResidentForm
          onClose={() => setShowAdd(false)}
          onSave={handleAddResident}
          onError={(err) => notify(err.message, "error")}
        />
      )}

      {editingResident && (
        <ResidentForm
          resident={editingResident}
          onClose={() => setEditingResident(null)}
          onSave={handleEditResident}
          onError={(err) => notify(err.message, "error")}
        />
      )}

      {/* In-App Centered Delete Resident Confirmation Modal */}
      {deleteTarget && (
        <div
          className="ops-modal-backdrop"
          style={{ zIndex: 99999 }}
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            className="ops-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "420px", textAlign: "center" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "rgba(239, 68, 68, 0.15)", display: "flex", alignItems: "center", justifyContent: "center", color: "#ef4444" }}>
                  <Trash2 size={18} />
                </div>
                <h2 style={{ fontSize: "16px", margin: 0, color: "#f87171" }}>Remove Resident</h2>
              </div>
              <button type="button" onClick={() => !deleting && setDeleteTarget(null)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer" }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ margin: "20px 0", color: "#cbd5e1", fontSize: "13px", lineHeight: "1.5" }}>
              <p>Are you sure you want to remove this resident from the society directory?</p>
              <div style={{ marginTop: "12px", padding: "12px", background: "rgba(15, 23, 42, 0.6)", borderRadius: "8px", border: "1px solid #1e293b", textAlign: "left", fontSize: "12px" }}>
                <strong style={{ color: "#f1f5f9" }}>{deleteTarget.name}</strong>
                <div style={{ color: "#94a3b8", marginTop: "4px" }}>Flat: {deleteTarget.flat} · {deleteTarget.wing || ""}</div>
                <div style={{ color: "#38bdf8", marginTop: "2px" }}>{deleteTarget.type || "Resident"} · {deleteTarget.mobile || ""}</div>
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
                onClick={confirmDeleteResident}
                disabled={deleting}
                style={{ padding: "8px 16px", borderRadius: "8px", border: "none", background: "#dc2626", color: "#fff", cursor: "pointer", fontSize: "13px", fontWeight: "600" }}
              >
                {deleting ? "Removing..." : "Remove Resident"}
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}

function ResidentForm({ resident, onClose, onSave, onError }) {
  const [busy, run] = useSubmit(onError);
  const isEdit = Boolean(resident);

  const handleSubmit = (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    run(() => onSave(d));
  };

  return (
    <Modal
      title={isEdit ? `Edit Resident: ${resident.name}` : "Add New Resident"}
      subtitle={
        isEdit
          ? `Update profile information for flat ${resident.flat}.`
          : "Enter resident details to register them in the society directory."
      }
      onClose={onClose}
      wide
    >
      <form className="ops-form" onSubmit={handleSubmit}>
        <div className="ops-grid">
          <Field label="Full name *">
            <input name="name" required defaultValue={resident?.name} placeholder="e.g. Anjali Kapoor" />
          </Field>
          <Field label="Flat number *">
            <input name="flat" required defaultValue={resident?.flat} placeholder="e.g. B-504" />
          </Field>
          <Field label="Wing">
            <select name="wing" defaultValue={resident?.wing || "A Wing"}>
              <option value="A Wing">A Wing</option>
              <option value="B Wing">B Wing</option>
              <option value="C Wing">C Wing</option>
              <option value="D Wing">D Wing</option>
            </select>
          </Field>
          <Field label="Residence name">
            <input name="residenceName" defaultValue={resident?.residenceName || "Green Valley"} />
          </Field>
          <Field label="Mobile number">
            <input name="mobile" defaultValue={resident?.mobile} placeholder="+91 98765 43210" />
          </Field>
          <Field label="Email address">
            <input name="email" type="email" defaultValue={resident?.email} placeholder="name@gmail.com" />
          </Field>
          <Field label="Resident type">
            <select name="type" defaultValue={resident?.type || "Owner"}>
              <option value="Owner">Owner</option>
              <option value="Tenant">Tenant</option>
            </select>
          </Field>
          {isEdit && (
            <Field label="Status">
              <select name="status" defaultValue={resident?.status || "Active"}>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </Field>
          )}
        </div>

        {!isEdit && (
          <fieldset className="ops-fieldset">
            <legend>Portal Login Account (optional)</legend>
            <p>Create a Resident login account so they can sign in to the portal and app.</p>
            <div className="ops-grid">
              <Field label="Username">
                <input name="username" placeholder="e.g. anjali.k" pattern="[A-Za-z0-9._\-]{3,30}" />
              </Field>
              <Field label="Password" hint="At least 8 characters">
                <input name="password" type="password" minLength={8} placeholder="Min 8 characters" autoComplete="new-password" />
              </Field>
            </div>
          </fieldset>
        )}

        {isEdit && resident?.username && (
          <p className="ops-note">
            Linked login account: <b>@{resident.username}</b>
          </p>
        )}

        <div className="ops-form-actions">
          <button type="button" className="management-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="management-primary" type="submit" disabled={busy}>
            {busy ? "Saving…" : isEdit ? "Save Changes" : "Save Resident"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
