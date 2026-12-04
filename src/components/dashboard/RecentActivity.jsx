import { useCallback, useEffect, useState } from "react";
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
  const [loaded, setLoaded] = useState({ notices: false, bookings: false, visitors: false, complaints: false });

  const loadActivity = useCallback(() => {
    let active = true;

    apiRequest("/notices")
      .then((data) => {
        if (active && Array.isArray(data)) setNotices(data.slice(0, 3));
      })
      .catch(() => {})
      .finally(() => active && setLoaded((s) => ({ ...s, notices: true })));

    if (role === ROLES.ADMIN || role === ROLES.RESIDENT) {
      apiRequest("/facilities/bookings", { noCache: true })
        .then((data) => {
          if (active && Array.isArray(data)) {
            const activeBookings = data.filter(
              (b) => b.status !== "Rejected" && b.status !== "Cancelled"
            );
            setBookings(activeBookings.slice(0, 3));
          }
        })
        .catch(() => {})
        .finally(() => active && setLoaded((s) => ({ ...s, bookings: true })));
    }

    if (role !== ROLES.MAINTENANCE) {
      apiRequest("/visitors", { noCache: true })
        .then((data) => {
          if (active && Array.isArray(data)) setVisitors(data.slice(0, 4));
        })
        .catch(() => {})
        .finally(() => active && setLoaded((s) => ({ ...s, visitors: true })));
    }

    if (role === ROLES.MAINTENANCE || role === ROLES.ADMIN) {
      apiRequest("/complaints")
        .then((data) => {
          if (active && Array.isArray(data)) setComplaints(data.slice(0, 4));
        })
        .catch(() => {})
        .finally(() => active && setLoaded((s) => ({ ...s, complaints: true })));
    }

    return () => {
      active = false;
    };
  }, [role]);

  useEffect(() => {
    const cleanup = loadActivity();
    const onVisitorsUpdated = () => loadActivity();
    window.addEventListener("visitors:updated", onVisitorsUpdated);
    return () => {
      cleanup?.();
      window.removeEventListener("visitors:updated", onVisitorsUpdated);
    };
  }, [loadActivity]);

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
          <div className="activity-empty">
            {loaded.notices ? "No recent notices." : "Loading notices..."}
          </div>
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
            <div className="activity-empty">
              {loaded.complaints ? "No assigned work orders." : "Loading work orders..."}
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
            bookings.map((b, idx) => {
              const facilityName = b.facilityName || b.facility || "Facility";
              const slotLabel = b.timeSlot || b.slot || "Confirmed slot";
              return (
                <div
                  className="booking-item clickable"
                  key={b.id || idx}
                  {...rowInteraction(() => navigate("/facilities", { state: { facility: facilityName } }))}
                >
                  <div className="booking-image">
                    <img src={getAmenityImage(facilityName)} alt={facilityName} />
                  </div>
                  <div>
                    <strong>{facilityName}</strong>
                    <p>{b.date} • {slotLabel}</p>
                  </div>
                  <span className={`status ${b.status === "Approved" || b.status === "Confirmed" ? "confirmed" : "pending"}`}>
                    {b.status || "Confirmed"}
                  </span>
                </div>
              );
            })
          ) : (
            <div className="activity-empty">
              {loaded.bookings ? "No upcoming bookings." : "Loading bookings..."}
            </div>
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
                <span className={`status ${v.status === "Inside" || v.status === "Approved" || v.status === "Checked In" ? "confirmed" : "expected"}`}>
                  {v.status || "Expected"}
                </span>
              </div>
            );
          })
        ) : (
          <div className="activity-empty">
            {loaded.visitors ? "No visitors recorded." : "Loading visitors..."}
          </div>
        )}
      </div>
    </div>
  );
}

export default RecentActivity;
