import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import clubHouse from "../../assets/club house.jpeg";
import swimmingPool from "../../assets/swimming pool.jpeg";
import communityHall from "../../assets/community hall.jpeg";
import { apiRequest } from "../../services/api";
import { ROLES } from "../../config/access";

function rowInteraction(onOpen) {
  return {
    role: "button",
    tabIndex: 0,
    onClick: onOpen,
    onKeyDown: (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onOpen();
      }
    },
  };
}

function RecentActivity({ user }) {
  const navigate = useNavigate();
  const role = user?.role || ROLES.RESIDENT;

  const [notices, setNotices] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [visitors, setVisitors] = useState([]);
  const [complaints, setComplaints] = useState([]);

  useEffect(() => {
    let active = true;

    apiRequest("/notices")
      .then((data) => active && Array.isArray(data) && setNotices(data.slice(0, 3)))
      .catch(() => {});

    if (role === ROLES.ADMIN || role === ROLES.RESIDENT) {
      apiRequest("/facilities/bookings")
        .then((data) => active && Array.isArray(data) && setBookings(data.slice(0, 3)))
        .catch(() => {});
    }

    if (role !== ROLES.MAINTENANCE) {
      apiRequest("/visitors")
        .then((data) => active && Array.isArray(data) && setVisitors(data.slice(0, 4)))
        .catch(() => {});
    }

    if (role === ROLES.MAINTENANCE || role === ROLES.ADMIN) {
      apiRequest("/complaints")
        .then((data) => active && Array.isArray(data) && setComplaints(data.slice(0, 4)))
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [role]);

  // Helper for amenity images
  const getAmenityImage = (name) => {
    const n = String(name || "").toLowerCase();
    if (n.includes("pool")) return swimmingPool;
    if (n.includes("hall")) return communityHall;
    return clubHouse;
  };

  return (
    <div className="bottom-grid">
      {/* CARD 1: Recent Notices */}
      <div className="activity-card">
        <div className="card-header">
          <h3>Recent Notices</h3>
          <button onClick={() => navigate("/notices")}>View All</button>
        </div>

        {notices.length > 0 ? (
          notices.map((n, idx) => (
            <div
              className="activity-item clickable"
              key={n.id || idx}
              {...rowInteraction(() => navigate("/notices", { state: { selectedId: n.id } }))}
            >
              <div className={`activity-symbol ${idx === 0 ? "purple" : idx === 1 ? "green" : "orange"}`}>
                {n.type === "Urgent" ? "⚡" : n.type === "Event" ? "📅" : "📢"}
              </div>
              <div>
                <strong>{n.title}</strong>
                <p>{n.body ? n.body.slice(0, 60) + (n.body.length > 60 ? "..." : "") : "Notice update"}</p>
                <small>{n.date || "Recent notice"}</small>
              </div>
              {idx === 0 && <span className="status new">New</span>}
            </div>
          ))
        ) : (
          <>
            <div className="activity-item clickable" {...rowInteraction(() => navigate("/notices"))}>
              <div className="activity-symbol purple">📢</div>
              <div>
                <strong>Maintenance Work</strong>
                <p>Water pipeline maintenance on Saturday</p>
                <small>Society Notice • 10:00 AM</small>
              </div>
              <span className="status new">New</span>
            </div>
            <div className="activity-item clickable" {...rowInteraction(() => navigate("/notices"))}>
              <div className="activity-symbol green">📅</div>
              <div>
                <strong>Society Meeting</strong>
                <p>Monthly general body meeting</p>
                <small>Clubhouse • 06:00 PM</small>
              </div>
            </div>
            <div className="activity-item clickable" {...rowInteraction(() => navigate("/notices"))}>
              <div className="activity-symbol orange">⚡</div>
              <div>
                <strong>Power Backup Test</strong>
                <p>Diesel generator testing routine</p>
                <small>Utility Block • 11:00 AM</small>
              </div>
            </div>
          </>
        )}
      </div>

      {/* CARD 2: Role-Tailored Second Card */}
      {role === ROLES.MAINTENANCE ? (
        <div className="activity-card">
          <div className="card-header">
            <h3>Assigned Work Orders</h3>
            <button onClick={() => navigate("/complaints")}>Work Queue</button>
          </div>
          {complaints.length > 0 ? (
            complaints.slice(0, 3).map((c, idx) => (
              <div
                className="activity-item clickable"
                key={c.id || idx}
                {...rowInteraction(() => navigate("/complaints", { state: { selectedId: c.id } }))}
              >
                <div className="activity-symbol orange">🔧</div>
                <div>
                  <strong>{c.title}</strong>
                  <p>{c.flat ? `Flat ${c.flat} · ${c.category || "Repair"}` : c.description?.slice(0, 45)}</p>
                  <small>ID: {c.id} · Priority: {c.urgency || "Normal"}</small>
                </div>
                <span className={`status ${c.status === "Resolved" ? "confirmed" : "pending"}`}>
                  {c.status || "Pending"}
                </span>
              </div>
            ))
          ) : (
            <div className="activity-item clickable" {...rowInteraction(() => navigate("/complaints"))}>
              <div className="activity-symbol green">✅</div>
              <div>
                <strong>All Tasks Caught Up</strong>
                <p>No pending emergency tasks in queue</p>
                <small>Maintenance Desk</small>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="activity-card">
          <div className="card-header">
            <h3>Upcoming Bookings</h3>
            <button onClick={() => navigate("/facilities")}>Facilities</button>
          </div>

          {bookings.length > 0 ? (
            bookings.map((b, idx) => (
              <div
                className="booking-item clickable"
                key={b.id || idx}
                {...rowInteraction(() => navigate("/facilities", { state: { facility: b.facility || b.facilityName } }))}
              >
                <div className="booking-image">
                  <img src={getAmenityImage(b.facility)} alt={b.facility || "Facility"} />
                </div>
                <div>
                  <strong>{b.facility}</strong>
                  <p>{b.date} • {b.slot || "Confirmed slot"}</p>
                </div>
                <span className={`status ${b.status === "Approved" ? "confirmed" : "pending"}`}>
                  {b.status || "Confirmed"}
                </span>
              </div>
            ))
          ) : (
            <>
              <div className="booking-item clickable" {...rowInteraction(() => navigate("/facilities"))}>
                <div className="booking-image">
                  <img src={clubHouse} alt="Club House" />
                </div>
                <div>
                  <strong>Club House</strong>
                  <p>Community Hall • 05:00 PM - 08:00 PM</p>
                </div>
                <span className="status confirmed">Confirmed</span>
              </div>
              <div className="booking-item clickable" {...rowInteraction(() => navigate("/facilities"))}>
                <div className="booking-image">
                  <img src={swimmingPool} alt="Swimming Pool" />
                </div>
                <div>
                  <strong>Swimming Pool</strong>
                  <p>Lap Pool • 07:00 AM - 08:00 AM</p>
                </div>
                <span className="status confirmed">Confirmed</span>
              </div>
              <div className="booking-item clickable" {...rowInteraction(() => navigate("/facilities"))}>
                <div className="booking-image">
                  <img src={communityHall} alt="Community Hall" />
                </div>
                <div>
                  <strong>Badminton Court</strong>
                  <p>Court 1 • 06:00 PM - 07:00 PM</p>
                </div>
                <span className="status pending">Pending</span>
              </div>
            </>
          )}
        </div>
      )}

      {/* CARD 3: Visitors / Gate Log */}
      <div className="activity-card">
        <div className="card-header">
          <h3>{role === ROLES.GUARD ? "Gate Register" : "Visitors Today"}</h3>
          <button onClick={() => navigate("/visitors")}>View All</button>
        </div>

        {visitors.length > 0 ? (
          visitors.map((v, idx) => {
            const initials = (v.name || "Guest")
              .split(" ")
              .map((w) => w[0])
              .slice(0, 2)
              .join("")
              .toUpperCase();
            return (
              <div
                className="visitor-item clickable"
                key={v.id || idx}
                {...rowInteraction(() => navigate("/visitors", { state: { selectedId: v.id } }))}
              >
                <div className="visitor-avatar">{initials}</div>
                <div>
                  <strong>{v.name}</strong>
                  <p>Flat {v.flat} • {v.phone || v.purpose || "Visitor"}</p>
                </div>
                <span className={`status ${v.status === "Inside" || v.status === "Approved" ? "confirmed" : "expected"}`}>
                  {v.status || "Expected"}
                </span>
              </div>
            );
          })
        ) : (
          <>
            <div className="visitor-item clickable" {...rowInteraction(() => navigate("/visitors"))}>
              <div className="visitor-avatar">RS</div>
              <div>
                <strong>Rahul Sharma</strong>
                <p>Flat B-304 • 10:30 AM</p>
              </div>
              <span className="status confirmed">Checked In</span>
            </div>
            <div className="visitor-item clickable" {...rowInteraction(() => navigate("/visitors"))}>
              <div className="visitor-avatar">PP</div>
              <div>
                <strong>Priya Patel</strong>
                <p>Flat C-502 • 11:15 AM</p>
              </div>
              <span className="status confirmed">Checked In</span>
            </div>
            <div className="visitor-item clickable" {...rowInteraction(() => navigate("/visitors"))}>
              <div className="visitor-avatar">AS</div>
              <div>
                <strong>Amit Singh</strong>
                <p>Flat A-1203 • 02:20 PM</p>
              </div>
              <span className="status expected">Expected</span>
            </div>
            <div className="visitor-item clickable" {...rowInteraction(() => navigate("/visitors"))}>
              <div className="visitor-avatar">AM</div>
              <div>
                <strong>Amazon Delivery</strong>
                <p>Flat A-1203 • 03:00 PM</p>
              </div>
              <span className="status expected">Expected</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default RecentActivity;
