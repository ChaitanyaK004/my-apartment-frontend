import { useEffect, useState } from "react";
import { Car, CheckCircle2, CircleParking, Clock3, MapPin, Plus, Search, ShieldCheck, Ticket, X } from "lucide-react";
import { apiRequest } from "../services/api";
import { getCachedData, setCachedData } from "../services/cache";
import "./ManagementPages.css";

const slots = ["A-01", "A-02", "A-03", "A-04", "A-05", "A-06", "B-11", "B-12", "B-13", "B-14", "B-15", "B-16"];
const fmt = (d) => {
  if (!d) return "";
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return "";
  return dt.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
};

export function formatVehicleNumber(input) {
  if (!input) return "";
  let val = String(input).toUpperCase().replace(/[^A-Z0-9]/g, "");
  let p1 = "";
  for (let ch of val) {
    if (/[A-Z]/.test(ch) && p1.length < 2) p1 += ch;
    else if (p1.length === 2) break;
  }
  let formatted = p1;
  val = val.slice(p1.length);

  if (p1.length === 2 && val.length > 0) {
    let p2 = "";
    for (let ch of val) {
      if (/[0-9]/.test(ch) && p2.length < 2) p2 += ch;
      else if (p2.length === 2) break;
    }
    if (p2) formatted += " " + p2;
    val = val.slice(p2.length);

    if (p2.length === 2 && val.length > 0) {
      let p3 = "";
      for (let ch of val) {
        if (/[A-Z]/.test(ch) && p3.length < 2) p3 += ch;
        else if (/[0-9]/.test(ch) || p3.length === 2) break;
      }
      if (p3) formatted += " " + p3;
      val = val.slice(p3.length);

      if (p3.length > 0 && val.length > 0) {
        let p4 = "";
        for (let ch of val) {
          if (/[0-9]/.test(ch) && p4.length < 4) p4 += ch;
        }
        if (p4) formatted += " " + p4;
      }
    }
  }
  return formatted;
}

export default function Parking({ user }) {
  const currentUser = user || (() => {
    try {
      return JSON.parse(localStorage.getItem("smartSocietyUser")) || {};
    } catch {
      return {};
    }
  })();

  const [selected, setSelected] = useState("A-03");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [notice, setNotice] = useState("");
  const [reservations, setReservations] = useState(() => getCachedData("parking_reservations", []));
  const [now, setNow] = useState(() => Date.now());

  const isStaff = currentUser?.role === "Admin" || currentUser?.role === "Security Guard";

  const toast = (message) => { setNotice(message); window.setTimeout(() => setNotice(""), 2800); };

  const loadParking = () => {
    apiRequest("/parking", { noCache: true }).then((items) => {
      if (Array.isArray(items)) {
        setReservations(items);
        setCachedData("parking_reservations", items);
        setNow(Date.now());
      }
    }).catch(() => {});
  };

  useEffect(() => {
    loadParking();
    const interval = window.setInterval(() => {
      if (typeof document !== "undefined" && !document.hidden) loadParking();
    }, 5000);
    const onFocus = () => loadParking();
    const onVisible = () => {
      if (typeof document !== "undefined" && !document.hidden) loadParking();
    };
    const onParkingUpdated = (event) => {
      const patch = event?.detail;
      if (patch?.slot && patch?.status) {
        const cleanSlot = String(patch.slot).trim().split(" ")[0].toUpperCase();
        setReservations((list) => {
          let next;
          if (patch.action === "deleted" || patch.status === "Deleted") {
            next = list.filter((x) => x.id !== patch.id);
          } else if (patch.id && list.some((x) => x.id === patch.id)) {
            next = list.map((x) =>
              x.id === patch.id
                ? {
                    ...x,
                    status: patch.status,
                    isCurrentlyOccupied: Boolean(patch.isCurrentlyOccupied),
                  }
                : x
            );
          } else if (patch.status === "Active") {
            const tempIdx = list.findIndex((x) => String(x.id).startsWith("temp-") && String(x.slot || "").toUpperCase() === cleanSlot);
            if (tempIdx >= 0) {
              next = list.map((x, idx) => (idx === tempIdx ? { ...x, id: patch.id || x.id } : x));
            } else {
              next = [
                {
                  id: patch.id || `sse-${cleanSlot}-${Date.now()}`,
                  slot: cleanSlot,
                  status: "Active",
                  isCurrentlyOccupied: true,
                  isOwn: false,
                  residentName: "Resident",
                  flat: "Reserved",
                  vehicleNumber: "",
                  type: "Resident Reserved",
                },
                ...list,
              ];
            }
          } else {
            next = list;
          }
          setCachedData("parking_reservations", next);
          return next;
        });
        setNow(Date.now());
      }
      loadParking();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("parking:updated", onParkingUpdated);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("parking:updated", onParkingUpdated);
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
  const activeReservations = reservations.filter((r) => {
    if (r.status !== "Active") return false;
    if (r.isCurrentlyOccupied) return true;
    if (r.toTime && new Date(r.toTime) >= now) return true;
    return false;
  });

  // Map each slot to its active reservation
  const reservationBySlot = {};
  for (const r of activeReservations) {
    const cleanSlot = String(r.slot || "").trim().split(" ")[0].toUpperCase();
    if (!reservationBySlot[cleanSlot]) {
      reservationBySlot[cleanSlot] = r;
    }
  }

  const busy = new Set(Object.keys(reservationBySlot));
  const active = activeReservations;

  // Check if a reservation belongs to the logged-in resident
  const isOwnReservation = (r) => {
    if (r.isOwn) return true;
    const userFlat = currentUser?.flat?.trim().toLowerCase();
    const userName = currentUser?.name?.trim().toLowerCase();
    if (userFlat && r.flat?.trim().toLowerCase() === userFlat) return true;
    if (userName && r.residentName?.trim().toLowerCase() === userName) return true;
    return false;
  };

  const save = async (event) => {
    event.preventDefault();
    const d = new FormData(event.currentTarget);
    const cleanVehicle = (vehicleNumber || d.get("vehicleNumber") || "").trim().toUpperCase();
    if (!/^[A-Z]{2}\s[0-9]{2}\s[A-Z]{1,2}\s[0-9]{1,4}$/.test(cleanVehicle)) {
      toast("Please enter a valid vehicle number (e.g. MH 01 AB 1000)");
      return;
    }

    const chosenSlot = String(d.get("slot") || selected || "").trim().split(" ")[0].toUpperCase();
    const fromDate = new Date(d.get("fromTime"));
    const toDate = new Date(d.get("toTime"));
    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime()) || toDate <= fromDate) {
      toast("End time must be after start time");
      return;
    }
    const fromIso = fromDate.toISOString();
    const toIso = toDate.toISOString();
    const bookingType = d.get("type") || "Resident Reserved";
    const tempId = `temp-${Date.now()}`;
    const optimisticItem = {
      id: tempId,
      type: bookingType,
      residentName: currentUser?.name || d.get("residentName") || "Resident",
      flat: currentUser?.flat || d.get("flat") || "Society",
      vehicleNumber: cleanVehicle,
      slot: chosenSlot,
      fromTime: fromIso,
      toTime: toIso,
      status: "Active",
      isOwn: true,
      isCurrentlyOccupied: true,
    };

    // Instant optimistic UI update (0ms perceived delay)
    setReservations((list) => {
      const next = [optimisticItem, ...list];
      setCachedData("parking_reservations", next);
      return next;
    });
    setNow(Date.now());
    if (chosenSlot) setSelected(chosenSlot);
    setShowForm(false);
    setVehicleNumber("");
    toast(`Slot ${chosenSlot} reserved successfully.`);

    try {
      const item = await apiRequest("/parking", {
        method: "POST",
        body: JSON.stringify({
          type: bookingType,
          residentName: optimisticItem.residentName,
          flat: optimisticItem.flat,
          vehicleNumber: cleanVehicle,
          slot: chosenSlot,
          fromTime: fromIso,
          toTime: toIso,
        }),
      });
      setReservations((list) => {
        const mapped = list.map((x) => (x.id === tempId || x.id === item.id ? { ...item, isOwn: true } : x));
        const seen = new Set();
        const next = mapped.filter((x) => {
          if (seen.has(x.id)) return false;
          seen.add(x.id);
          return true;
        });
        if (!seen.has(item.id)) next.unshift({ ...item, isOwn: true });
        setCachedData("parking_reservations", next);
        return next;
      });
    } catch (err) {
      // Roll back optimistic item cleanly if server rejects (e.g. slot clash)
      setReservations((list) => {
        const next = list.filter((x) => x.id !== tempId);
        setCachedData("parking_reservations", next);
        return next;
      });
      loadParking();
      toast(err.message);
    }
  };

  const cancel = async (r) => {
    if (String(r.id).startsWith("temp-")) {
      toast("Confirming reservation on server, please wait a moment...");
      return;
    }
    const prevStatus = r.status;
    // Instant optimistic UI revert (0ms perceived delay)
    setReservations((list) => {
      const next = list.map((x) => (x.id === r.id ? { ...x, status: "Cancelled", isCurrentlyOccupied: false } : x));
      setCachedData("parking_reservations", next);
      return next;
    });
    setNow(Date.now());
    toast(`Slot ${r.slot} reservation cancelled.`);

    try {
      const updated = await apiRequest(`/parking/${r.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "Cancelled" }),
      });
      setReservations((list) => {
        const next = list.map((x) => (x.id === r.id ? updated : x));
        setCachedData("parking_reservations", next);
        return next;
      });
    } catch (err) {
      setReservations((list) => {
        const next = list.map((x) => (x.id === r.id ? { ...x, status: prevStatus } : x));
        setCachedData("parking_reservations", next);
        return next;
      });
      loadParking();
      toast(err.message);
    }
  };

  // Only Admins, Security Guards, or the resident who owns the reservation can cancel it
  const canCancel = (r) => {
    if (r.status !== "Active") return false;
    if (isStaff) return true;
    return isOwnReservation(r);
  };

  // Staff sees all reservations; Residents only see their own reservations
  const listToDisplay = isStaff ? reservations : reservations.filter(isOwnReservation);

  const shown = listToDisplay.filter((r) =>
    `${r.residentName || ""} ${r.flat || ""} ${r.vehicleNumber || ""} ${r.slot || ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="management-page parking-page">
      {notice && <div className="management-toast">{notice}</div>}
      <header className="management-title">
        <div>
          <span>MOBILITY CENTRE</span>
          <h1>Parking</h1>
          <p>Reserve parking slots for residents and visitors with a start and end time.</p>
        </div>
        <button className="management-primary" onClick={() => setShowForm(true)}>
          <Plus size={17} /> Reserve parking
        </button>
      </header>

      <section className="parking-stats">
        {isStaff ? (
          <>
            <Stat icon={<CircleParking />} value={active.length} label="Active reservations" />
            <Stat icon={<Car />} value={new Set(active.map((r) => r.vehicleNumber).filter(Boolean)).size} label="Vehicles registered" />
            <Stat icon={<Ticket />} value={slots.length - busy.size} label="Slots free right now" />
            <Stat icon={<Clock3 />} value="24/7" label="Parking access" />
          </>
        ) : (
          <>
            <Stat icon={<Ticket />} value={slots.length - busy.size} label="Slots available right now" />
            <Stat icon={<CircleParking />} value={slots.length} label="Total slots" />
            <Stat icon={<Car />} value={reservations.filter((r) => isOwnReservation(r) && r.status === "Active").length} label="My active bookings" />
            <Stat icon={<Clock3 />} value="24/7" label="Parking access" />
          </>
        )}
      </section>

      <div className="parking-layout">
        <section className="parking-card">
          <div className="side-heading">
            <div>
              <h2>Parking slots</h2>
              <p>Select a free slot, then reserve it.</p>
            </div>
            <span className="availability">{slots.length - busy.size} available</span>
          </div>

          <div className="parking-map">
            {slots.map((slot) => {
              const clean = slot.trim().toUpperCase();
              const res = reservationBySlot[clean];
              const isOccupied = Boolean(res);
              const isChosen = selected === slot;
              const isMine = Boolean(res && isOwnReservation(res));

              let slotTitle = `Slot ${slot} is Available`;
              if (isOccupied) {
                if (isStaff) {
                  slotTitle = `Booked by ${res.residentName} (${res.flat})${res.fromTime ? ` · ${fmt(res.fromTime)} → ${fmt(res.toTime)}` : ""}`;
                } else if (isMine) {
                  slotTitle = `Your Booking · Slot ${slot}${res.fromTime ? ` (${fmt(res.fromTime)} → ${fmt(res.toTime)})` : ""}`;
                } else {
                  slotTitle = `Slot ${slot} is Booked`;
                }
              }

              let tagText = "Free";
              if (isOccupied) {
                tagText = isMine ? "Mine" : "Booked";
              }

              return (
                <button
                  key={slot}
                  type="button"
                  className={`${isOccupied ? "occupied" : ""} ${isChosen ? "selected" : ""} ${isMine ? "my-booking" : ""}`}
                  onClick={() => setSelected(slot)}
                  title={slotTitle}
                >
                  <Car size={17} />
                  <b>{slot}</b>
                  <span className="slot-tag">{tagText}</span>
                </button>
              );
            })}
          </div>

          <div className="parking-legend">
            <span><i style={{ background: "#10b981" }} /> Available</span>
            <span><i className="taken" style={{ background: "#ef4444" }} /> Booked</span>
            {!isStaff && <span><i style={{ background: "#0ea5e9" }} /> Your booking</span>}
            <span><i className="chosen" style={{ background: "#a855f7" }} /> Selected</span>
          </div>

          <footer className="parking-reserve">
            <div>
              <b>Slot {selected}</b>
              {(() => {
                const sel = reservationBySlot[selected.trim().toUpperCase()];
                if (!sel) {
                  return <small style={{ color: "#6ee7b7" }}>Available · Basement parking</small>;
                }
                const isMine = isOwnReservation(sel);
                if (isStaff) {
                  return (
                    <small style={{ color: "#fca5a5" }}>
                      Booked by {sel.residentName} ({sel.flat})
                      {sel.vehicleNumber ? ` · ${sel.vehicleNumber}` : ""}
                      {sel.fromTime && sel.toTime ? ` · ${fmt(sel.fromTime)} → ${fmt(sel.toTime)}` : ""}
                    </small>
                  );
                }
                if (isMine) {
                  return (
                    <small style={{ color: "#38bdf8" }}>
                      Your booking ({sel.vehicleNumber || "Vehicle"})
                      {sel.fromTime && sel.toTime ? ` · ${fmt(sel.fromTime)} → ${fmt(sel.toTime)}` : ""}
                    </small>
                  );
                }
                return (
                  <small style={{ color: "#f87171", fontWeight: 600 }}>
                    ● Booked (Occupied) · Details restricted to Admin &amp; Security Guard
                  </small>
                );
              })()}
            </div>
            {(() => {
              const sel = reservationBySlot[selected.trim().toUpperCase()];
              if (!sel) {
                return (
                  <button className="management-primary" onClick={() => setShowForm(true)}>
                    Reserve this slot
                  </button>
                );
              }
              if (canCancel(sel)) {
                return (
                  <button className="management-secondary" onClick={() => cancel(sel)}>
                    Cancel booking
                  </button>
                );
              }
              return (
                <button
                  className="management-secondary"
                  disabled
                  style={{
                    opacity: 0.85,
                    cursor: "not-allowed",
                    background: "rgba(239, 68, 68, 0.15)",
                    borderColor: "rgba(239, 68, 68, 0.4)",
                    color: "#fca5a5",
                    fontWeight: 600,
                  }}
                >
                  Already Booked
                </button>
              );
            })()}
          </footer>
        </section>

        <aside className="parking-card parking-help">
          <MapPin size={25} />
          <h2>How it works</h2>
          <p>
            {isStaff
              ? "As an Admin or Security Guard, you have full access to view who booked each slot, vehicle numbers, and reservation timings."
              : "Enter your flat, vehicle number, and the time slot needed. Society privacy rules protect resident booking details and timings from other residents."}
          </p>
        </aside>
      </div>

      <section className="parking-card vehicles-card reserve-table">
        <div className="side-heading">
          <div>
            <h2>{isStaff ? "Reserved parking" : "My Parking Reservations"}</h2>
            <p>
              {isStaff
                ? "All society parking records (Admin & Security Guard access)"
                : `Active and upcoming reservations for Flat ${currentUser?.flat || "your account"}`}
            </p>
          </div>
          <label className="compact-search">
            <Search size={15} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isStaff ? "Search resident, flat, vehicle, slot" : "Search your slot or vehicle"}
            />
          </label>
        </div>

        {!isStaff && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              background: "rgba(56, 189, 248, 0.08)",
              border: "1px solid rgba(56, 189, 248, 0.22)",
              borderRadius: "10px",
              padding: "10px 14px",
              margin: "0 0 16px 0",
              fontSize: "12px",
              color: "#94a3b8",
            }}
          >
            <ShieldCheck size={18} style={{ color: "#38bdf8", flexShrink: 0 }} />
            <span>
              <b>Privacy Protection Active:</b> Full parking details (resident names, vehicle numbers, and reservation timings of other slots) are restricted to <b>Society Admin</b> and <b>Security Guards</b> only.
            </span>
          </div>
        )}

        <div className="vehicle-table">
          <div className="vehicle-row table-head">
            <span>{isStaff ? "Resident" : "My Vehicle / Flat"}</span>
            <span>Slot &amp; time</span>
            <span>Status</span>
            <span />
          </div>
          {shown.map((r) => (
            <div className="vehicle-row" key={r.id}>
              <span>
                <i className="vehicle-icon"><Car size={17} /></i>
                <b>
                  {isStaff ? r.residentName : (isOwnReservation(r) ? (currentUser?.name || "My Booking") : "Reserved")}
                  <small>
                    {isStaff
                      ? `${r.flat} · ${r.vehicleNumber || "no vehicle no."} · ${r.type}`
                      : `${currentUser?.flat || r.flat || "Flat"} · ${r.vehicleNumber || "no vehicle no."} · ${r.type}`}
                  </small>
                </b>
              </span>
              <span>
                <b>{r.slot}</b>
                <small>{r.fromTime && r.toTime ? `${fmt(r.fromTime)} → ${fmt(r.toTime)}` : "Active"}</small>
              </span>
              <span>
                <em className={r.status === "Active" ? "success" : "pending"}>
                  <CheckCircle2 size={14} /> {r.status}
                </em>
              </span>
              {canCancel(r) ? (
                <button onClick={() => cancel(r)}>Cancel</button>
              ) : (
                <span />
              )}
            </div>
          ))}
          {!shown.length && (
            <p className="empty-state">
              {isStaff
                ? "No reservations yet."
                : "You have no active parking reservations. Click 'Reserve parking' to book a slot for your vehicle or visitor."}
            </p>
          )}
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
            <div className="modal-heading">
              <h2>Reserve parking</h2>
              <button type="button" onClick={() => setShowForm(false)}><X size={19} /></button>
            </div>
            <label>
              Resident name
              <input
                name="residentName"
                value={currentUser?.name || "Resident"}
                readOnly
                tabIndex={-1}
                style={{
                  backgroundColor: "rgba(15, 23, 42, 0.75)",
                  color: "#94a3b8",
                  cursor: "not-allowed",
                  borderColor: "rgba(255, 255, 255, 0.12)",
                  fontWeight: 600,
                }}
              />
            </label>
            <label>
              Flat number
              <input
                name="flat"
                value={currentUser?.flat || "Society"}
                readOnly
                tabIndex={-1}
                style={{
                  backgroundColor: "rgba(15, 23, 42, 0.75)",
                  color: "#94a3b8",
                  cursor: "not-allowed",
                  borderColor: "rgba(255, 255, 255, 0.12)",
                  fontWeight: 600,
                }}
              />
            </label>
            <label>
              Vehicle number
              <input
                name="vehicleNumber"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(formatVehicleNumber(e.target.value))}
                placeholder="MH 01 AB 1000"
                maxLength={13}
                required
                style={{
                  textTransform: "uppercase",
                  fontFamily: "monospace",
                  letterSpacing: "1px",
                  fontWeight: 600,
                }}
              />
              <small style={{ fontSize: "11px", color: "#64748b", marginTop: "3px", display: "block" }}>
                Format: <b>MH 01 AB 1000</b> (Letters Capital · Digits in Numbers)
              </small>
            </label>
            <label>
              Slot
              <select
                name="slot"
                defaultValue={
                  busy.has(selected.trim().toUpperCase())
                    ? slots.find((s) => !busy.has(s.trim().toUpperCase())) || selected
                    : selected
                }
              >
                {slots.map((s) => {
                  const sClean = s.trim().toUpperCase();
                  const isBusy = busy.has(sClean);
                  return (
                    <option key={s} value={s} disabled={isBusy}>
                      {s} {isBusy ? "(Booked)" : "(Available)"}
                    </option>
                  );
                })}
              </select>
            </label>
            <label>
              Type
              <select name="type">
                <option>Resident Reserved</option>
                <option>Visitor</option>
              </select>
            </label>
            <label>
              From (Start Time)
              <input type="datetime-local" name="fromTime" required defaultValue={defaultFrom} className="parking-datetime-input" />
            </label>
            <label>
              To (End Time)
              <input type="datetime-local" name="toTime" required defaultValue={defaultTo} className="parking-datetime-input" />
            </label>
            <div className="modal-actions">
              <button type="button" className="management-secondary" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button className="management-primary">Save reservation</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function Stat({ icon, value, label }) {
  return (
    <div className="parking-stat">
      <span>{icon}</span>
      <div>
        <b>{value}</b>
        <small>{label}</small>
      </div>
    </div>
  );
}
