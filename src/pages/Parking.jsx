import { useEffect, useState } from "react";
import { Car, CheckCircle2, CircleParking, Clock3, MapPin, Plus, Search, Ticket, X } from "lucide-react";
import { apiRequest } from "../services/api";
import "./ManagementPages.css";

const slots = ["A-01", "A-02", "A-03", "A-04", "A-05", "A-06", "B-11", "B-12", "B-13", "B-14", "B-15", "B-16"];
const fmt = (d) => new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

export default function Parking({ user }) {
  const [selected, setSelected] = useState("A-03");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState("");
  const [reservations, setReservations] = useState([]);
  const [now, setNow] = useState(() => Date.now());

  const toast = (message) => { setNotice(message); window.setTimeout(() => setNotice(""), 2800); };

  const loadParking = () => {
    apiRequest("/parking").then(setReservations).catch(() => {});
  };

  useEffect(() => {
    loadParking();
    const interval = window.setInterval(loadParking, 6000);
    const onFocus = () => loadParking();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 30000); return () => window.clearInterval(t); }, []);

  const toLocalInput = (date) => {
    const d = new Date(date);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const defaultFrom = toLocalInput(now);
  const defaultTo = toLocalInput(now + 24 * 60 * 60 * 1000);

  // A slot is booked if it has an Active reservation that hasn't expired yet
  const activeReservations = reservations.filter((r) => r.status === "Active" && new Date(r.toTime) >= now);

  // Map each slot to its active reservation
  const reservationBySlot = {};
  for (const r of activeReservations) {
    if (!reservationBySlot[r.slot]) {
      reservationBySlot[r.slot] = r;
    }
  }

  const busy = new Set(Object.keys(reservationBySlot));
  const active = activeReservations;

  const save = async (event) => {
    event.preventDefault();
    const d = new FormData(event.currentTarget);
    try {
      const item = await apiRequest("/parking", {
        method: "POST",
        body: JSON.stringify({
          type: d.get("type"),
          residentName: d.get("residentName"),
          flat: d.get("flat"),
          vehicleNumber: d.get("vehicleNumber"),
          slot: d.get("slot"),
          fromTime: new Date(d.get("fromTime")).toISOString(),
          toTime: new Date(d.get("toTime")).toISOString(),
        }),
      });
      setReservations((list) => [item, ...list]);
      setShowForm(false);
      toast(`Slot ${item.slot} reserved for ${item.residentName}.`);
    } catch (err) {
      toast(err.message);
    }
  };

  const cancel = async (r) => {
    try {
      const updated = await apiRequest(`/parking/${r.id}`, { method: "PATCH", body: JSON.stringify({ status: "Cancelled" }) });
      setReservations((list) => list.map((x) => (x.id === r.id ? updated : x)));
      toast(`Slot ${r.slot} reservation cancelled.`);
    } catch (err) {
      toast(err.message);
    }
  };

  // Only Admins or the resident who owns the reservation can cancel it
  const canCancel = (r) => {
    if (r.status !== "Active") return false;
    if (user?.role === "Admin") return true;
    return Boolean(user?.flat && r.flat?.trim().toLowerCase() === user.flat?.trim().toLowerCase());
  };

  const shown = reservations.filter((r) => `${r.residentName} ${r.flat} ${r.vehicleNumber} ${r.slot}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="management-page parking-page">
      {notice && <div className="management-toast">{notice}</div>}
      <header className="management-title">
        <div><span>MOBILITY CENTRE</span><h1>Parking</h1><p>Reserve parking slots for residents and visitors with a start and end time.</p></div>
        <button className="management-primary" onClick={() => setShowForm(true)}><Plus size={17} /> Reserve parking</button>
      </header>

      <section className="parking-stats">
        <Stat icon={<CircleParking />} value={active.length} label="Active reservations" />
        <Stat icon={<Car />} value={new Set(active.map((r) => r.vehicleNumber).filter(Boolean)).size} label="Vehicles registered" />
        <Stat icon={<Ticket />} value={slots.length - busy.size} label="Slots free right now" />
        <Stat icon={<Clock3 />} value="24/7" label="Parking access" />
      </section>

      <div className="parking-layout">
        <section className="parking-card">
          <div className="side-heading"><div><h2>Parking slots</h2><p>Select a free slot, then reserve it.</p></div><span className="availability">{slots.length - busy.size} available</span></div>
          <div className="parking-map">
            {slots.map((slot) => {
              const res = reservationBySlot[slot];
              const isOccupied = Boolean(res);
              const isChosen = selected === slot;
              return (
                <button
                  key={slot}
                  type="button"
                  className={`${isOccupied ? "occupied" : ""} ${isChosen ? "selected" : ""}`}
                  onClick={() => setSelected(slot)}
                  title={res ? `Booked by ${res.residentName} (${res.flat})` : `Slot ${slot} is Available`}
                >
                  <Car size={17} />
                  <b>{slot}</b>
                  <span className="slot-tag">{isOccupied ? "Booked" : "Free"}</span>
                </button>
              );
            })}
          </div>
          <div className="parking-legend">
            <span><i style={{ background: "#10b981" }} /> Available</span>
            <span><i className="taken" style={{ background: "#e11d48" }} /> Booked</span>
            <span><i className="chosen" style={{ background: "#a855f7" }} /> Selected</span>
          </div>
          <footer className="parking-reserve">
            <div>
              <b>Slot {selected}</b>
              {reservationBySlot[selected] ? (
                <small style={{ color: "#fca5a5" }}>
                  Booked by {reservationBySlot[selected].residentName} ({reservationBySlot[selected].flat})
                  {" · "}
                  {fmt(reservationBySlot[selected].fromTime)} → {fmt(reservationBySlot[selected].toTime)}
                </small>
              ) : (
                <small style={{ color: "#6ee7b7" }}>Available · Basement parking</small>
              )}
            </div>
            {reservationBySlot[selected] ? (
              canCancel(reservationBySlot[selected]) ? (
                <button className="management-secondary" onClick={() => cancel(reservationBySlot[selected])}>
                  Cancel booking
                </button>
              ) : (
                <button className="management-secondary" disabled style={{ opacity: 0.6, cursor: "not-allowed" }}>
                  Already booked
                </button>
              )
            ) : (
              <button className="management-primary" onClick={() => setShowForm(true)}>
                Reserve this slot
              </button>
            )}
          </footer>
        </section>
        <aside className="parking-card parking-help">
          <MapPin size={25} />
          <h2>How it works</h2>
          <p>Enter the resident, flat, vehicle number and the time the slot is needed (from – to). Two reservations can't share a slot at the same time.</p>
        </aside>
      </div>

      <section className="parking-card vehicles-card reserve-table">
        <div className="side-heading">
          <div><h2>Reserved parking</h2><p>Saved in the database</p></div>
          <label className="compact-search"><Search size={15} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search resident, flat, slot" /></label>
        </div>
        <div className="vehicle-table">
          <div className="vehicle-row table-head"><span>Resident</span><span>Slot &amp; time</span><span>Status</span><span /></div>
          {shown.map((r) => (
            <div className="vehicle-row" key={r.id}>
              <span><i className="vehicle-icon"><Car size={17} /></i><b>{r.residentName}<small>{r.flat} · {r.vehicleNumber || "no vehicle no."} · {r.type}</small></b></span>
              <span><b>{r.slot}</b><small>{fmt(r.fromTime)} → {fmt(r.toTime)}</small></span>
              <span><em className="success"><CheckCircle2 size={14} /> {r.status}</em></span>
              {canCancel(r) ? (
                <button onClick={() => cancel(r)}>Cancel</button>
              ) : r.status === "Active" ? (
                <span style={{ fontSize: "10px", color: "#8da1b9", fontStyle: "italic" }}>
                  {r.flat === "Admin" || r.residentName?.toLowerCase().includes("admin") ? "Admin reserved" : ""}
                </span>
              ) : (
                <span />
              )}
            </div>
          ))}
          {!shown.length && <p className="empty-state">No reservations yet.</p>}
        </div>
      </section>

      {showForm && (
        <div className="management-modal-backdrop" onClick={() => setShowForm(false)}>
          <style>{`
            .parking-datetime-input {
              color-scheme: dark !important;
              color: #ffffff !important;
            }
            .parking-datetime-input::-webkit-calendar-picker-indicator {
              cursor: pointer !important;
              background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 24 24' fill='%23ffffff'%3E%3Cpath d='M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11zM5 7V6h14v1H5z'/%3E%3C/svg%3E") !important;
              background-position: center !important;
              background-repeat: no-repeat !important;
              background-size: 18px 18px !important;
              background-color: rgba(255, 255, 255, 0.18) !important;
              border-radius: 6px !important;
              padding: 4px !important;
              filter: none !important;
              opacity: 1 !important;
              display: inline-block !important;
              width: 26px !important;
              height: 26px !important;
            }
            .parking-datetime-input::-webkit-calendar-picker-indicator:hover {
              background-color: rgba(255, 255, 255, 0.35) !important;
            }
            .parking-datetime-input::-webkit-datetime-edit,
            .parking-datetime-input::-webkit-datetime-edit-text,
            .parking-datetime-input::-webkit-datetime-edit-fields-wrapper {
              color: #ffffff !important;
            }
          `}</style>
          <form className="management-modal" onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <div className="modal-heading"><h2>Reserve parking</h2><button type="button" onClick={() => setShowForm(false)}><X size={19} /></button></div>
            <label>Resident name<input name="residentName" required defaultValue={user?.name || ""} placeholder="Your name" /></label>
            <label>Flat number<input name="flat" required defaultValue={user?.flat || ""} placeholder="e.g. A-1203" /></label>
            <label>Vehicle number<input name="vehicleNumber" placeholder="MH 12 AB 1234" /></label>
            <label>Slot<select name="slot" defaultValue={selected}>{slots.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label>Type<select name="type"><option>Resident Reserved</option><option>Visitor</option></select></label>
            <label>From (Start Time)<input type="datetime-local" name="fromTime" required defaultValue={defaultFrom} className="parking-datetime-input" /></label>
            <label>To (End Time)<input type="datetime-local" name="toTime" required defaultValue={defaultTo} className="parking-datetime-input" /></label>
            <div className="modal-actions"><button type="button" className="management-secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="management-primary">Save reservation</button></div>
          </form>
        </div>
      )}
    </div>
  );
}

function Stat({ icon, value, label }) {
  return <div className="parking-stat"><span>{icon}</span><div><b>{value}</b><small>{label}</small></div></div>;
}
