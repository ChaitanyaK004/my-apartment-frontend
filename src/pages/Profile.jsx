import { useState } from "react";
import { Bell, Car, CheckCircle2, Edit3, Home, KeyRound, Mail, Phone, Plus, ShieldCheck, Users, X } from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest } from "../services/api";
import "./Profile.css";

export default function Profile({ user, onUserUpdate }) {
  const [editing, setEditing] = useState(false);
  const [showMember, setShowMember] = useState(false);
  const [notice, setNotice] = useState("");
  const [profile, setProfile] = useState(() => ({
    name: user?.name || "Resident",
    phone: user?.phone || "+91 98765 43210",
    email: user?.email || "",
  }));

  const flat = user?.flat || "Flat pending assignment";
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

  return (
    <div className="profile-page">
      {notice && <div className="profile-toast">{notice}</div>}
      <header className="profile-cover">
        <div className="profile-avatar-large">{initials}</div>
        <div>
          <span>{user?.role ? user.role.toUpperCase() : "RESIDENT"} PROFILE</span>
          <h1>{profile.name}</h1>
          <p>
            <Home size={14} /> Green Valley Residency · {flat}
          </p>
        </div>
        <button className="profile-edit" onClick={() => setEditing(true)}>
          <Edit3 size={16} /> Edit profile
        </button>
      </header>

      <section className="profile-stats">
        <PStat icon={<Home />} value={flat.replace("Flat ", "")} label="My home" />
        <PStat icon={<Users />} value="Household" label={user?.role || "Resident"} />
        <PStat icon={<Car />} value="Parking" label="Allocated" />
        <PStat icon={<ShieldCheck />} value="Active" label="Account status" />
      </section>

      <div className="profile-layout">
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

      <div className="profile-layout profile-bottom">
        <section className="profile-card">
          <header>
            <div>
              <span>HOUSEHOLD</span>
              <h2>Household Profile</h2>
            </div>
            <button className="profile-add" onClick={() => setShowMember(true)}>
              <Plus size={15} /> Add member
            </button>
          </header>
          <div className="member-list">
            <Member initials={initials} name={profile.name} role={`Primary (${user?.role || "Resident"})`} />
          </div>
        </section>

        <section className="profile-card preferences">
          <header>
            <div>
              <span>PREFERENCES</span>
              <h2>Account settings</h2>
            </div>
          </header>
          <button onClick={() => toast("Notification preferences opened.")}>
            <Bell />
            <span>
              <b>Notifications</b>
              <small>Manage alerts and reminders</small>
            </span>
            <span>›</span>
          </button>
          <button onClick={() => toast("Contact Admin to change password.")}>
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

      {showMember && (
        <div className="profile-modal-backdrop" onClick={() => setShowMember(false)}>
          <form
            className="profile-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              setShowMember(false);
              toast("Family member added for verification.");
            }}
          >
            <div>
              <h2>Add family member</h2>
              <button type="button" onClick={() => setShowMember(false)}>
                <X size={18} />
              </button>
            </div>
            <label>
              Full name
              <input required placeholder="Member name" />
            </label>
            <label>
              Relationship
              <input required placeholder="e.g. Spouse" />
            </label>
            <footer>
              <button type="button" onClick={() => setShowMember(false)}>
                Cancel
              </button>
              <button>Add member</button>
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

function Member({ initials, name, role }) {
  return (
    <div className="member">
      <span>{initials}</span>
      <div>
        <b>{name}</b>
        <small>{role}</small>
      </div>
      <CheckCircle2 size={16} />
    </div>
  );
}
