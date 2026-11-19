import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "../services/api";
import { BadgeCheck, Building2, ChevronDown, Download, Eye, FileText, HeartHandshake, Mail, MapPin, Pencil, Phone, Plus, Search, Trash2, Users, UserRound, WalletCards, X } from "lucide-react";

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
  const [residents, setResidents] = useState(seedResidents);
  const [selected, setSelected] = useState(seedResidents[0]);
  const [showAdd, setShowAdd] = useState(false);
  const [editingResident, setEditingResident] = useState(null);
  const [notice, setNotice] = useState("");

  const notify = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2800);
  };

  useEffect(() => {
    apiRequest("/residents")
      .then((items) => {
        if (items.length) {
          setResidents(items);
          setSelected((prev) => items.find((x) => x.id === prev?.id) || items[0]);
        }
      })
      .catch(() => notify("Using offline resident data while the backend is unavailable."));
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

  const addResident = async (e) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    try {
      const item = await apiRequest("/residents", {
        method: "POST",
        body: JSON.stringify({
          name: d.get("name"),
          flat: d.get("flat"),
          residenceName: d.get("residenceName"),
          mobile: d.get("mobile"),
          email: d.get("email"),
          type: d.get("type"),
        }),
      });
      setResidents((list) => [item, ...list]);
      setSelected(item);
      setShowAdd(false);
      notify("Resident saved to the database.");
    } catch (err) {
      notify(err.message);
    }
  };

  const editResident = async (e) => {
    e.preventDefault();
    if (!editingResident) return;
    const d = new FormData(e.currentTarget);
    try {
      const updated = await apiRequest(`/residents/${editingResident.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: d.get("name"),
          flat: d.get("flat"),
          mobile: d.get("mobile"),
          email: d.get("email"),
          type: d.get("type"),
          status: d.get("status"),
        }),
      });
      setResidents((list) => list.map((r) => (r.id === updated.id ? updated : r)));
      if (selected.id === updated.id) setSelected(updated);
      setEditingResident(null);
      notify("Resident details updated.");
    } catch (err) {
      notify(err.message);
    }
  };

  const deleteResident = async (r) => {
    if (!window.confirm(`Are you sure you want to remove ${r.name} (${r.flat})?`)) return;
    try {
      await apiRequest(`/residents/${r.id}`, { method: "DELETE" });
      setResidents((list) => list.filter((x) => x.id !== r.id));
      if (selected.id === r.id) setSelected(residents.find((x) => x.id !== r.id) || null);
      notify(`${r.name} removed successfully.`);
    } catch (err) {
      notify(err.message);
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
      {notice && (
        <div className="resident-notice" role="status">
          {notice}
        </div>
      )}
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

      <div className="directory-profile-grid">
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
                    onClick={() => setSelected(r)}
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
                            setSelected(r);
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

        {activeSelected && (
          <aside className="resident-profile-card">
            <div className="profile-top">
              <h2>Resident Profile</h2>
              <button onClick={() => setEditingResident(activeSelected)}>
                <Pencil size={16} />
              </button>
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
          <ListRow icon={<UserRound />} color="violet" title={activeSelected.name} sub={`Primary Resident · ${activeSelected.flat}`} tag="Active" />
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
        <div className="resident-modal-backdrop" onClick={() => setShowAdd(false)}>
          <form className="resident-modal" onClick={(e) => e.stopPropagation()} onSubmit={addResident}>
            <h2>Add New Resident</h2>
            <p>Enter the resident details to create a new profile.</p>
            <label>
              Full name
              <input name="name" required placeholder="e.g. Anjali Kapoor" />
            </label>
            <label>
              Residence name
              <input name="residenceName" defaultValue="Green Valley" />
            </label>
            <label>
              Flat number
              <input name="flat" required placeholder="e.g. B-504" />
            </label>
            <label>
              Mobile
              <input name="mobile" placeholder="+91 98765 43210" />
            </label>
            <label>
              Email
              <input name="email" type="email" placeholder="name@gmail.com" />
            </label>
            <label>
              Type
              <select name="type">
                <option>Owner</option>
                <option>Tenant</option>
              </select>
            </label>
            <div className="modal-actions">
              <button type="button" onClick={() => setShowAdd(false)}>
                Cancel
              </button>
              <button className="resident-primary">Save Resident</button>
            </div>
          </form>
        </div>
      )}

      {editingResident && (
        <div className="resident-modal-backdrop" onClick={() => setEditingResident(null)}>
          <form className="resident-modal" onClick={(e) => e.stopPropagation()} onSubmit={editResident}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2>Edit Resident</h2>
              <button type="button" onClick={() => setEditingResident(null)}>
                <X size={18} />
              </button>
            </div>
            <label>
              Full name
              <input name="name" defaultValue={editingResident.name} required />
            </label>
            <label>
              Flat number
              <input name="flat" defaultValue={editingResident.flat} required />
            </label>
            <label>
              Mobile
              <input name="mobile" defaultValue={editingResident.mobile} />
            </label>
            <label>
              Email
              <input name="email" type="email" defaultValue={editingResident.email} />
            </label>
            <label>
              Type
              <select name="type" defaultValue={editingResident.type}>
                <option>Owner</option>
                <option>Tenant</option>
              </select>
            </label>
            <label>
              Status
              <select name="status" defaultValue={editingResident.status}>
                <option>Active</option>
                <option>Inactive</option>
              </select>
            </label>
            <div className="modal-actions">
              <button type="button" onClick={() => setEditingResident(null)}>
                Cancel
              </button>
              <button className="resident-primary">Save Changes</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
