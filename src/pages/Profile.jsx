import { useEffect, useState } from "react";
import { Bell, Car, CheckCircle2, Edit3, Eye, EyeOff, Home, KeyRound, Mail, Phone, Plus, ShieldCheck, Trash2, Users, X } from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest } from "../services/api";
import { PASSWORD_RULES } from "../utils/validation";
import "./Profile.css";

export default function Profile({ user, onUserUpdate }) {
  const userRole = String(user?.role || "").trim().toLowerCase();
  const isStaff = userRole.includes("staff") || userRole.includes("guard") || userRole.includes("maintenance");
  const isSecurity = userRole.includes("guard");
  const isMaintenance = userRole.includes("maintenance") || userRole.includes("staff");

  const [editing, setEditing] = useState(false);
  const [showMember, setShowMember] = useState(false);
  const [deleteMemberTarget, setDeleteMemberTarget] = useState(null);
  const [showNotifModal, setShowNotifModal] = useState(false);
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [notice, setNotice] = useState("");
  const prefsStorageKey = `smartSociety_notifPrefs_${user?.username || user?.email || user?.flat || "default"}`;
  const [notifPrefs, setNotifPrefs] = useState(() => {
    const defaults = { complaints: true, payments: true, visitors: true, notices: true, emergency: true };
    if (user?.notificationPrefs && typeof user.notificationPrefs === "object") {
      return { ...defaults, ...user.notificationPrefs };
    }
    try {
      const saved = localStorage.getItem(prefsStorageKey);
      if (saved) return { ...defaults, ...JSON.parse(saved) };
    } catch {}
    return defaults;
  });
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [pwShow, setPwShow] = useState({ current: false, next: false, confirm: false });
  const [pwError, setPwError] = useState("");
  const [savingPw, setSavingPw] = useState(false);
  const [profile, setProfile] = useState(() => ({
    name: user?.name || (isStaff ? (isSecurity ? "Security Officer" : "Maintenance Officer") : "Resident"),
    phone: user?.phone || "+91 98765 43210",
    email: user?.email || "",
  }));

  const storageKey = `smartSociety_household_${user?.username || user?.email || user?.flat || "default"}`;

  const [members, setMembers] = useState(() => {
    if (isStaff) return [];
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    // Default household family members for demo/resident flat
    if (user?.name?.toLowerCase().includes("arjun") || user?.flat === "A-1203") {
      return [
        { id: "mem-1", name: "Pooja Mehta", relationship: "Spouse", phone: "+91 98765 43211", verified: true },
        { id: "mem-2", name: "Aarav Mehta", relationship: "Son", phone: "", verified: true },
      ];
    }
    return [];
  });

  useEffect(() => {
    if (isStaff) return;
    apiRequest("/auth/me/members")
      .then((data) => {
        if (data && Array.isArray(data.members) && data.members.length > 0) {
          setMembers(data.members);
          try {
            localStorage.setItem(storageKey, JSON.stringify(data.members));
          } catch {}
        }
      })
      .catch(() => {});
  }, [storageKey, isStaff]);

  const flat = user?.flat || (isStaff ? (isSecurity ? "Security Unit" : "Maintenance Unit") : "Flat pending assignment");
  const initials = (profile.name || "Resident")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  const toast = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2800);
  };

  const handleAddMember = async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") || "").trim();
    const relationship = String(data.get("relationship") || "Family Member").trim();
    const phone = String(data.get("phone") || "").trim();

    if (!name) return;

    const newMember = {
      id: `mem-${Date.now()}`,
      name,
      relationship,
      phone,
      verified: true,
      addedAt: new Date().toISOString(),
    };

    const updated = [...members, newMember];
    setMembers(updated);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch {}

    setShowMember(false);
    toast(`✅ Added ${name} (${relationship}) to household.`);

    // Persist to backend
    apiRequest("/auth/me/members", {
      method: "POST",
      body: JSON.stringify(newMember),
    }).catch(() => {});
  };

  const confirmDeleteMember = async () => {
    if (!deleteMemberTarget) return;
    const target = deleteMemberTarget;
    const updated = members.filter((m) => m.id !== target.id && m.name !== target.name);
    setMembers(updated);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
    } catch {}

    setDeleteMemberTarget(null);
    toast(`🗑️ Removed ${target.name} from household.`);

    apiRequest(`/auth/me/members/${target.id}`, { method: "DELETE" }).catch(() => {});
  };

  const save = async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const updated = {
      name: String(data.get("name") || "").trim(),
      phone: String(data.get("phone") || "").trim(),
      email: String(data.get("email") || "").trim().toLowerCase(),
    };

    try {
      const res = await apiRequest("/auth/me", {
        method: "PATCH",
        body: JSON.stringify(updated),
      });
      const latestUser = res.user || { ...user, ...updated };
      setProfile({
        name: latestUser.name,
        phone: latestUser.phone,
        email: latestUser.email,
      });
      onUserUpdate?.(latestUser);
      setEditing(false);
      toast("Profile details saved to server.");
    } catch (err) {
      toast(err.message);
    }
  };

  const handleSaveNotifPrefs = async (event) => {
    event.preventDefault();
    try {
      localStorage.setItem(prefsStorageKey, JSON.stringify(notifPrefs));
    } catch {}
    setSavingPrefs(true);
    try {
      const res = await apiRequest("/auth/me", {
        method: "PATCH",
        body: JSON.stringify({ notificationPrefs: notifPrefs }),
      });
      if (res?.user) onUserUpdate?.(res.user);
      setShowNotifModal(false);
      toast("Notification preferences saved.");
    } catch (err) {
      toast(err.message || "Could not save notification preferences.");
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleChangePassword = async (event) => {
    event.preventDefault();
    setPwError("");
    const currentPassword = String(pwForm.currentPassword || "");
    const newPassword = String(pwForm.newPassword || "");
    const confirmPassword = String(pwForm.confirmPassword || "");

    if (!currentPassword) {
      setPwError("Enter your current password.");
      return;
    }
    const unmet = PASSWORD_RULES.filter(([, test]) => !test(newPassword)).map(([label]) => label);
    if (unmet.length) {
      setPwError(`New password requires: ${unmet.join(", ")}.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("New password and confirm password do not match.");
      return;
    }

    setSavingPw(true);
    try {
      await apiRequest("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      setShowSecurityModal(false);
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      toast("Password updated successfully.");
    } catch (err) {
      setPwError(err.message || "Could not update password.");
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="profile-page">
      {notice && <div className="profile-toast">{notice}</div>}
      <header className="profile-cover">
        <div className="profile-avatar-large">{initials}</div>
        <div>
          <span>{user?.role ? user.role.toUpperCase() : "RESIDENT"} PROFILE</span>
          <h1>{profile.name}</h1>
          <p>
            <Home size={14} /> Green Valley Residency · {isStaff ? (isSecurity ? "Security Post · Main Gate" : "Maintenance Workshop · Service Bay") : flat}
          </p>
        </div>
        <button className="profile-edit" onClick={() => setEditing(true)}>
          <Edit3 size={16} /> Edit profile
        </button>
      </header>

      <section className="profile-stats">
        {isStaff ? (
          <>
            <PStat icon={<Home />} value={isSecurity ? "Main Gate" : "Workshop"} label="Station" />
            <PStat icon={<ShieldCheck />} value={user?.role || "Staff"} label="Designation" />
            <PStat icon={<Users />} value="Operations" label="Department" />
            <PStat icon={<ShieldCheck />} value="Active" label="Duty status" />
          </>
        ) : (
          <>
            <PStat icon={<Home />} value={flat.replace("Flat ", "")} label="My home" />
            <PStat icon={<Users />} value="Household" label={user?.role || "Resident"} />
            <PStat icon={<Car />} value="Parking" label="Allocated" />
            <PStat icon={<ShieldCheck />} value="Active" label="Account status" />
          </>
        )}
      </section>

      <div className="profile-layout">
        {isStaff ? (
          <section className="profile-card">
            <header>
              <div>
                <span>DUTY & ASSIGNMENT</span>
                <h2>Staff Details</h2>
              </div>
            </header>
            <div className="profile-home-grid">
              <div>
                <small>Designation</small>
                <b>{user?.role || "Staff Member"}</b>
                <p>Society Operations Staff</p>
              </div>
              <div>
                <small>Work Station</small>
                <b>{isSecurity ? "Security Cabin / Main Gate" : "Maintenance Office / Workshop"}</b>
                <p>Green Valley Society</p>
              </div>
              <div>
                <small>Access Level</small>
                <b>{isSecurity ? "Visitor Gate Pass & Logs" : "Maintenance Desk & Work Orders"}</b>
                <p>Authorized personnel</p>
              </div>
              <div>
                <small>Duty Status</small>
                <b>On Active Duty</b>
                <p>Verified staff account</p>
              </div>
            </div>
          </section>
        ) : (
          <section className="profile-card">
            <header>
              <div>
                <span>HOME DETAILS</span>
                <h2>My apartment</h2>
              </div>
              <Link to="/parking">Manage parking</Link>
            </header>
            <div className="profile-home-grid">
              <div>
                <small>Apartment</small>
                <b>{flat}</b>
                <p>{flat === "Flat pending assignment" ? "Contact the administrator for allocation" : "Registered flat"}</p>
              </div>
              <div>
                <small>Ownership</small>
                <b>{user?.role === "Resident" ? "Resident" : user?.role || "Member"}</b>
                <p>Green Valley Society</p>
              </div>
              <div>
                <small>Parking bays</small>
                <b>Active Slot</b>
                <Link to="/parking">View slots →</Link>
              </div>
              <div>
                <small>Maintenance</small>
                <b>Dues &amp; Bills</b>
                <Link to="/payments">View &amp; Pay →</Link>
              </div>
            </div>
          </section>
        )}

        <aside className="profile-card contact-card-profile">
          <header>
            <div>
              <span>CONTACT DETAILS</span>
              <h2>Stay connected</h2>
            </div>
          </header>
          <p>
            <Mail size={16} />
            <span>
              <small>Email</small>
              {profile.email || "No email added"}
            </span>
          </p>
          <p>
            <Phone size={16} />
            <span>
              <small>Mobile</small>
              {profile.phone || "No phone added"}
            </span>
          </p>
          <button onClick={() => setEditing(true)}>Update contact details</button>
        </aside>
      </div>

      <div className="profile-layout profile-bottom" style={isStaff ? { gridTemplateColumns: "1fr" } : undefined}>
        {!isStaff && (
          <section className="profile-card">
            <header>
              <div>
                <span>HOUSEHOLD</span>
                <h2>Household Profile ({1 + members.length} {members.length === 0 ? "Member" : "Members"})</h2>
              </div>
              <button className="profile-add" onClick={() => setShowMember(true)}>
                <Plus size={15} /> Add member
              </button>
            </header>
            <div className="member-list">
              <Member
                initials={initials}
                name={profile.name}
                role={`Primary (${user?.role || "Resident"})`}
                isPrimary
              />
              {members.map((m) => {
                const mInitials = (m.name || "M")
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((part) => part[0].toUpperCase())
                  .join("");
                return (
                  <Member
                    key={m.id || m.name}
                    initials={mInitials}
                    name={m.name}
                    role={`${m.relationship || "Family Member"}${m.phone ? ` · ${m.phone}` : ""}`}
                    onDelete={() => setDeleteMemberTarget(m)}
                  />
                );
              })}
            </div>
          </section>
        )}

        <section className="profile-card preferences">
          <header>
            <div>
              <span>PREFERENCES</span>
              <h2>Account settings</h2>
            </div>
          </header>
          <button type="button" onClick={() => setShowNotifModal(true)}>
            <Bell />
            <span>
              <b>Notifications</b>
              <small>Manage alerts and reminders</small>
            </span>
            <span>›</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
              setPwError("");
              setShowSecurityModal(true);
            }}
          >
            <KeyRound />
            <span>
              <b>Security</b>
              <small>Manage login credentials</small>
            </span>
            <span>›</span>
          </button>
        </section>
      </div>

      {editing && (
        <div className="profile-modal-backdrop" onClick={() => setEditing(false)}>
          <form className="profile-modal" onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <div>
              <h2>Edit profile</h2>
              <button type="button" onClick={() => setEditing(false)}>
                <X size={18} />
              </button>
            </div>
            <label>
              Full name
              <input name="name" defaultValue={profile.name} required />
            </label>
            <label>
              Mobile number
              <input name="phone" defaultValue={profile.phone} required />
            </label>
            <label>
              Email address
              <input name="email" type="email" defaultValue={profile.email} required />
            </label>
            <footer>
              <button type="button" onClick={() => setEditing(false)}>
                Cancel
              </button>
              <button>Save changes</button>
            </footer>
          </form>
        </div>
      )}

      {!isStaff && showMember && (
        <div className="profile-modal-backdrop" onClick={() => setShowMember(false)}>
          <form
            className="profile-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAddMember}
          >
            <div>
              <h2>Add family member</h2>
              <button type="button" onClick={() => setShowMember(false)}>
                <X size={18} />
              </button>
            </div>
            <label>
              Full name
              <input name="name" required placeholder="Member name (e.g. Pooja Mehta)" autoFocus />
            </label>
            <label>
              Relationship
              <select
                name="relationship"
                defaultValue="Spouse"
                style={{
                  width: "100%",
                  height: "37px",
                  marginTop: "6px",
                  padding: "0 9px",
                  border: "1px solid #2d4565",
                  borderRadius: "7px",
                  background: "#0b192e",
                  color: "#edf3fa",
                  fontSize: "12px",
                  outline: "none",
                }}
              >
                <option value="Spouse">Spouse</option>
                <option value="Son">Son</option>
                <option value="Daughter">Daughter</option>
                <option value="Parent">Parent</option>
                <option value="Sibling">Sibling</option>
                <option value="Family Member">Family Member</option>
                <option value="Co-Resident">Co-Resident</option>
              </select>
            </label>
            <label>
              Mobile number (Optional)
              <input name="phone" placeholder="e.g. +91 98765 43210" />
            </label>
            <footer>
              <button type="button" onClick={() => setShowMember(false)}>
                Cancel
              </button>
              <button type="submit">Add member</button>
            </footer>
          </form>
        </div>
      )}

      {/* In-App Remove Member Confirmation Modal */}
      {!isStaff && deleteMemberTarget && (
        <div
          className="profile-modal-backdrop"
          style={{ zIndex: 9999 }}
          onClick={() => setDeleteMemberTarget(null)}
        >
          <div
            className="profile-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "400px" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Trash2 size={20} style={{ color: "#f87171" }} />
                <h2 style={{ margin: 0, fontSize: "17px" }}>Remove Family Member</h2>
              </div>
              <button
                type="button"
                onClick={() => setDeleteMemberTarget(null)}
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

            <p style={{ margin: "12px 0 16px", color: "#94a3b8", fontSize: "12px", lineHeight: "1.5" }}>
              Are you sure you want to remove <b style={{ color: "#f87171" }}>{deleteMemberTarget.name}</b> ({deleteMemberTarget.relationship}) from your household profile?
            </p>

            <footer style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => setDeleteMemberTarget(null)}
                style={{
                  background: "rgba(255, 255, 255, 0.08)",
                  border: "1px solid rgba(255, 255, 255, 0.15)",
                  color: "#cbd5e1",
                  borderRadius: "7px",
                  padding: "8px 14px",
                  cursor: "pointer",
                  fontSize: "12px",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteMember}
                style={{
                  background: "#dc2626",
                  color: "#fff",
                  boxShadow: "0 0 12px rgba(220, 38, 38, 0.4)",
                  padding: "8px 16px",
                  fontSize: "12px",
                  fontWeight: 600,
                  borderRadius: "7px",
                  border: "none",
                  cursor: "pointer",
                }}
              >
                Remove Member
              </button>
            </footer>
          </div>
        </div>
      )}

      {showNotifModal && (
        <div className="profile-modal-backdrop" style={{ zIndex: 9999 }} onClick={() => setShowNotifModal(false)}>
          <form className="profile-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSaveNotifPrefs}>
            <div>
              <h2>Notification preferences</h2>
              <button type="button" onClick={() => setShowNotifModal(false)}>
                <X size={18} />
              </button>
            </div>
            <p className="profile-modal-sub">Choose which real-time alerts and reminders you want to receive.</p>
            <div className="profile-pref-list">
              {[
                ["complaints", "Complaints & Maintenance", "Ticket updates and technician assignments"],
                ["payments", "Bills & Payments", "Due reminders and verified receipt notices"],
                ["visitors", "Visitor Gate Alerts", "Guest approvals, check-ins, and check-outs"],
                ["notices", "Notices & Polls", "Society announcements and community votes"],
                ["emergency", "Emergency Security Alerts", "Urgent SOS broadcasts and safety alerts"],
              ].map(([key, title, desc]) => (
                <label className="profile-pref-row" key={key}>
                  <div>
                    <b>{title}</b>
                    <small>{desc}</small>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(notifPrefs[key])}
                    onChange={(e) => setNotifPrefs((prev) => ({ ...prev, [key]: e.target.checked }))}
                  />
                </label>
              ))}
            </div>
            <footer>
              <button type="button" onClick={() => setShowNotifModal(false)}>
                Cancel
              </button>
              <button type="submit" disabled={savingPrefs}>
                {savingPrefs ? "Saving..." : "Save preferences"}
              </button>
            </footer>
          </form>
        </div>
      )}

      {showSecurityModal && (
        <div className="profile-modal-backdrop" style={{ zIndex: 9999 }} onClick={() => setShowSecurityModal(false)}>
          <form className="profile-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleChangePassword}>
            <div>
              <h2>Security &amp; Login</h2>
              <button type="button" onClick={() => setShowSecurityModal(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="profile-security-meta">
              <span>Account: <b>{user?.username || profile.email || "user"}</b></span>
              <span>Role: <b>{user?.role || "Resident"}</b></span>
            </div>
            {pwError && <div className="profile-modal-error">{pwError}</div>}
            <label>
              Current password
              <div className="profile-pw-input">
                <input
                  type={pwShow.current ? "text" : "password"}
                  value={pwForm.currentPassword}
                  onChange={(e) => setPwForm((f) => ({ ...f, currentPassword: e.target.value }))}
                  placeholder="Enter current password"
                  required
                />
                <button type="button" onClick={() => setPwShow((s) => ({ ...s, current: !s.current }))} aria-label="Toggle current password">
                  {pwShow.current ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </label>
            <label>
              New password
              <div className="profile-pw-input">
                <input
                  type={pwShow.next ? "text" : "password"}
                  value={pwForm.newPassword}
                  onChange={(e) => setPwForm((f) => ({ ...f, newPassword: e.target.value }))}
                  placeholder="Min 8 chars, upper, lower, number, symbol"
                  required
                />
                <button type="button" onClick={() => setPwShow((s) => ({ ...s, next: !s.next }))} aria-label="Toggle new password">
                  {pwShow.next ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </label>
            <label>
              Confirm new password
              <div className="profile-pw-input">
                <input
                  type={pwShow.confirm ? "text" : "password"}
                  value={pwForm.confirmPassword}
                  onChange={(e) => setPwForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                  placeholder="Re-enter new password"
                  required
                />
                <button type="button" onClick={() => setPwShow((s) => ({ ...s, confirm: !s.confirm }))} aria-label="Toggle confirm password">
                  {pwShow.confirm ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </label>
            <footer>
              <button type="button" onClick={() => setShowSecurityModal(false)}>
                Cancel
              </button>
              <button type="submit" disabled={savingPw}>
                {savingPw ? "Updating..." : "Update password"}
              </button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
}

function PStat({ icon, value, label }) {
  return (
    <div className="profile-stat">
      <span>{icon}</span>
      <div>
        <b>{value}</b>
        <small>{label}</small>
      </div>
    </div>
  );
}

function Member({ initials, name, role, isPrimary, onDelete }) {
  return (
    <div className="member">
      <span>{initials}</span>
      <div className="member-info" style={{ flex: 1, minWidth: 0 }}>
        <b>{name}</b>
        <small>{role}</small>
      </div>
      <div
        className="member-actions"
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          marginLeft: "auto",
          flexShrink: 0,
          justifyContent: "flex-end",
        }}
      >
        <CheckCircle2 size={16} style={{ color: "#34d399" }} title={isPrimary ? "Primary Resident" : "Verified Household Member"} />
        {isPrimary ? (
          <div style={{ width: "28px", height: "28px" }} />
        ) : (
          onDelete && (
            <button
              type="button"
              title={`Remove ${name}`}
              onClick={onDelete}
              style={{
                background: "rgba(239, 68, 68, 0.15)",
                border: "1px solid rgba(239, 68, 68, 0.35)",
                borderRadius: "6px",
                color: "#f87171",
                cursor: "pointer",
                width: "28px",
                height: "28px",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 0,
              }}
            >
              <Trash2 size={13} />
            </button>
          )
        )}
      </div>
    </div>
  );
}
