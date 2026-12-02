import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Dumbbell,
  Filter,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
  XCircle,
} from "lucide-react";
import clubHouseImage from "../assets/club house.jpeg";
import communityHallImage from "../assets/community hall.jpeg";
import swimmingPoolImage from "../assets/swimming pool.jpeg";
import badmintonCourtImage from "../assets/Badminton Court.png";
import gymImage from "../assets/Gym.png";
import rooftopGardenImage from "../assets/Rooftop Garden.png";
import { apiRequest } from "../services/api";
import { getCachedData, setCachedData } from "../services/cache";

const facilities = [
  {
    id: "clubhouse",
    name: "Clubhouse",
    icon: "🏛️",
    image: clubHouseImage,
    type: "Community",
    hours: "6:00 AM – 10:00 PM",
    capacity: "80 people",
    fee: "₹1,500 / slot",
    status: "Available",
    description: "A spacious venue for celebrations, meetings and community events.",
    defaultFrom: "10:00 AM",
    defaultTo: "01:00 PM",
    slots: ["09:00 AM – 12:00 PM", "01:00 PM – 04:00 PM", "06:00 PM – 09:00 PM"],
  },
  {
    id: "gym",
    name: "Fitness Centre",
    icon: "🏋️",
    image: gymImage,
    type: "Wellness",
    hours: "5:30 AM – 10:00 PM",
    capacity: "25 people",
    fee: "Free for residents",
    status: "Available",
    description: "Modern fitness equipment with dedicated workout and yoga zones.",
    defaultFrom: "06:00 AM",
    defaultTo: "07:30 AM",
    slots: ["06:00 AM – 07:30 AM", "07:30 AM – 09:00 AM", "06:00 PM – 07:30 PM", "07:30 PM – 09:00 PM"],
  },
  {
    id: "pool",
    name: "Swimming Pool",
    icon: "🏊",
    image: swimmingPoolImage,
    type: "Wellness",
    hours: "7:00 AM – 8:00 PM",
    capacity: "20 people",
    fee: "₹200 / session",
    status: "Available",
    description: "Temperature-controlled pool with changing rooms and lifeguard support.",
    defaultFrom: "08:00 AM",
    defaultTo: "09:30 AM",
    slots: ["07:00 AM – 08:30 AM", "08:30 AM – 10:00 AM", "04:00 PM – 05:30 PM", "06:00 PM – 07:30 PM"],
  },
  {
    id: "court",
    name: "Badminton Court",
    icon: "🏸",
    image: badmintonCourtImage,
    type: "Sports",
    hours: "6:00 AM – 9:00 PM",
    capacity: "4 people",
    fee: "₹150 / hour",
    status: "Limited",
    description: "Indoor court with professional flooring and equipment rental.",
    defaultFrom: "07:00 AM",
    defaultTo: "08:00 AM",
    slots: ["06:00 AM – 07:00 AM", "07:00 AM – 08:00 AM", "05:00 PM – 06:00 PM", "06:00 PM – 07:00 PM", "08:00 PM – 09:00 PM"],
  },
  {
    id: "garden",
    name: "Rooftop Garden",
    icon: "🌿",
    image: rooftopGardenImage,
    type: "Community",
    hours: "6:00 AM – 9:00 PM",
    capacity: "40 people",
    fee: "Free for residents",
    status: "Available",
    description: "A peaceful landscaped garden with city views and seating areas.",
    defaultFrom: "09:00 AM",
    defaultTo: "11:00 AM",
    slots: ["09:00 AM – 11:00 AM", "03:00 PM – 05:00 PM", "06:00 PM – 08:00 PM"],
  },
  {
    id: "hall",
    name: "Multipurpose Hall",
    icon: "🎉",
    image: communityHallImage,
    type: "Community",
    hours: "8:00 AM – 11:00 PM",
    capacity: "120 people",
    fee: "₹2,000 / slot",
    status: "Maintenance",
    description: "A flexible indoor space for larger functions, classes and events.",
    defaultFrom: "10:00 AM",
    defaultTo: "02:00 PM",
    slots: [],
  },
];

const standardTimeOptions = [
  "06:00 AM", "07:00 AM", "08:00 AM", "09:00 AM", "10:00 AM", "11:00 AM",
  "12:00 PM", "01:00 PM", "02:00 PM", "03:00 PM", "04:00 PM", "05:00 PM",
  "06:00 PM", "07:00 PM", "08:00 PM", "09:00 PM", "10:00 PM"
];

function timeToMinutes(tStr) {
  if (!tStr) return null;
  const match = tStr.trim().match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i);
  if (!match) return null;
  let [_, hours, mins, modifier] = match;
  hours = parseInt(hours, 10);
  mins = mins ? parseInt(mins, 10) : 0;
  if (modifier) {
    if (modifier.toUpperCase() === "PM" && hours < 12) hours += 12;
    if (modifier.toUpperCase() === "AM" && hours === 12) hours = 0;
  }
  return hours * 60 + mins;
}

function parseSlotRange(slotStr) {
  if (!slotStr) return null;
  const parts = slotStr.split(/–|-|to/i).map((s) => s.trim());
  if (parts.length >= 2) {
    const start = timeToMinutes(parts[0]);
    const end = timeToMinutes(parts[1]);
    if (start !== null && end !== null) return { start, end };
  }
  return null;
}

function checkSlotOverlap(slotA, slotB) {
  if (!slotA || !slotB) return false;
  if (slotA.trim().toLowerCase() === slotB.trim().toLowerCase()) return true;
  const rangeA = parseSlotRange(slotA);
  const rangeB = parseSlotRange(slotB);
  if (!rangeA || !rangeB) return slotA === slotB;
  return rangeA.start < rangeB.end && rangeB.start < rangeA.end;
}

export default function Facilities({ user }) {
  const [activeTab, setActiveTab] = useState("amenities"); // "amenities" | "reservations"
  const [selected, setSelected] = useState(facilities[0]);
  const [filter, setFilter] = useState("All Facilities");
  const [search, setSearch] = useState("");
  const [showBooking, setShowBooking] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [notice, setNotice] = useState("");
  const [bookings, setBookings] = useState(() => getCachedData("facilities_bookings", []));
  const [bookingFilter, setBookingFilter] = useState("All");

  const handleViewDetails = (f) => {
    setSelected(f);
    setShowDetailsModal(true);
  };

  // Booking form state: When to When
  const [bookingDate, setBookingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [fromTime, setFromTime] = useState("10:00 AM");
  const [toTime, setToTime] = useState("01:00 PM");
  const [selectedPresetSlot, setSelectedPresetSlot] = useState("");
  const [cancelTarget, setCancelTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  // Active bookings for currently selected facility on bookingDate
  const dayBookings = useMemo(() => {
    if (!selected?.id || !bookingDate) return [];
    return bookings.filter(
      (b) =>
        b.facilityId === selected.id &&
        b.date === bookingDate &&
        b.status !== "Cancelled" &&
        b.status !== "Rejected"
    );
  }, [bookings, selected?.id, bookingDate]);

  const currentSlotString = `${fromTime} – ${toTime}`;
  const fromMinutes = timeToMinutes(fromTime);
  const toMinutes = timeToMinutes(toTime);
  const isInvalidTimeOrder = fromMinutes !== null && toMinutes !== null && fromMinutes >= toMinutes;

  const clashingBooking = useMemo(() => {
    return dayBookings.find((b) => checkSlotOverlap(b.slot, currentSlotString));
  }, [dayBookings, currentSlotString]);

  const userRole = String(user?.role || "").trim().toLowerCase();
  const isGuard = userRole.includes("guard");
  const isAdmin =
    user?.role === "admin" ||
    user?.role === "Admin" ||
    user?.role?.toLowerCase() === "admin" ||
    user?.role === "secretary";

  const isOwnBooking = (b) => Boolean(
    (user?.flat && b.flat === user.flat) ||
    (user?.name && b.residentName === user.name) ||
    (user?.username && b.residentName === user.username)
  );

  const canSeeBookerDetails = (b) => isAdmin || isGuard || isOwnBooking(b);

  const notify = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3500);
  };

  const isPendingBooking = (b) => {
    if (b.status === "Cancelled" || b.status === "Rejected") return false;
    if (b.status === "Pending") return true;
    // If Render cloud backend created it as "Confirmed" without Admin approval:
    if (!b.approvedBy && b.residentName !== "Society Admin" && b.flat !== "Management Office") {
      return true;
    }
    return false;
  };

  const isPastBooking = (b) => {
    if (!b || !b.date) return false;
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const m = String(b.date).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (!m) return false;
    const bDateStr = `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
    if (bDateStr < todayStr) return true;
    if (bDateStr > todayStr) return false;

    // Same day: check slot end
    const timeStr = b.slot || (b.fromTime && b.toTime ? `${b.fromTime} – ${b.toTime}` : "");
    if (timeStr) {
      const parts = timeStr.split(/–|-/);
      const endStr = (parts.length >= 2 ? parts[1] : parts[0]).trim();
      const tm = endStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
      if (tm) {
        let hours = parseInt(tm[1], 10);
        const mins = parseInt(tm[2], 10);
        const ampm = tm[3]?.toUpperCase();
        if (ampm === "PM" && hours < 12) hours += 12;
        if (ampm === "AM" && hours === 12) hours = 0;
        const slotEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, mins, 0);
        if (now > slotEnd) return true;
      }
    }
    return false;
  };

  const loadBookings = () => {
    apiRequest("/facilities/bookings", { noCache: true })
      .then((data) => {
        if (!Array.isArray(data)) return;
        try {
          const approvedMap = JSON.parse(localStorage.getItem("approvedFacilityBookings") || "{}");
          const enriched = data.map((b) => {
            if (!b.approvedBy && approvedMap[b.id]) {
              return { ...b, approvedBy: approvedMap[b.id], status: "Confirmed" };
            }
            return b;
          });
          setBookings(enriched);
          setCachedData("facilities_bookings", enriched);
        } catch {
          setBookings(data);
          setCachedData("facilities_bookings", data);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadBookings();
    const interval = window.setInterval(() => {
      if (typeof document !== "undefined" && !document.hidden) loadBookings();
    }, 15000);
    const onFocus = () => loadBookings();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  const openBookingModal = (facility) => {
    setSelected(facility);
    if (facility.slots && facility.slots.length > 0) {
      setSelectedPresetSlot(facility.slots[0]);
      const parts = facility.slots[0].split("–").map((s) => s.trim());
      if (parts.length === 2) {
        setFromTime(parts[0]);
        setToTime(parts[1]);
      }
    } else {
      setSelectedPresetSlot("");
      setFromTime(facility.defaultFrom || "10:00 AM");
      setToTime(facility.defaultTo || "12:00 PM");
    }
    setShowBooking(true);
  };

  const shown = useMemo(
    () =>
      facilities.filter(
        (f) =>
          `${f.name} ${f.type}`.toLowerCase().includes(search.toLowerCase()) &&
          (filter === "All Facilities" || f.type === filter)
      ),
    [filter, search]
  );

  // Filter bookings list
  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (bookingFilter === "My Bookings" && user?.flat) {
        return b.flat === user.flat;
      }
      if (bookingFilter === "Pending") return isPendingBooking(b);
      if (bookingFilter === "Confirmed") return b.status === "Confirmed" && !isPendingBooking(b);
      if (bookingFilter === "Cancelled") return b.status === "Cancelled";
      return true;
    });
  }, [bookings, bookingFilter, user]);

  const pendingCount = bookings.filter(isPendingBooking).length;

  // Submit Booking
  const handleBook = async (event) => {
    event.preventDefault();
    const slotString = `${fromTime} – ${toTime}`;

    if (clashingBooking) {
      notify(`🚫 Slot Unavailable: ${selected.name} is already booked for ${clashingBooking.slot} on ${bookingDate}. Please select another time.`);
      return;
    }
    if (isInvalidTimeOrder) {
      notify("⚠️ End time must be later than start time.");
      return;
    }

    try {
      const doc = await apiRequest("/facilities/bookings", {
        method: "POST",
        body: JSON.stringify({
          facilityId: selected.id,
          facilityName: selected.name,
          date: bookingDate,
          slot: slotString,
          fromTime,
          toTime,
          fee: selected.fee,
        }),
      });

      setBookings((prev) => {
        const next = [doc, ...prev];
        setCachedData("facilities_bookings", next);
        return next;
      });
      setShowBooking(false);

      if (doc.status === "Pending") {
        notify(`🎉 Reservation requested for ${selected.name} (${bookingDate} from ${fromTime} to ${toTime}). Awaiting Admin approval!`);
      } else {
        notify(`🎉 Booking Confirmed for ${selected.name} on ${bookingDate} (${slotString}). Visible on Society Calendar!`);
      }
    } catch (err) {
      notify(err.message || "Failed to reserve facility");
    }
  };

  // Cancel Booking (Residents for their own, Admins for any)
  const handleCancelBooking = (booking) => {
    if (isPastBooking(booking)) {
      notify("Past events and bookings cannot be cancelled. Only future reservations can be cancelled.");
      return;
    }
    setCancelTarget(booking);
  };

  const confirmCancelBooking = async () => {
    if (!cancelTarget) return;
    const booking = cancelTarget;
    if (isPastBooking(booking)) {
      notify("Past events and bookings cannot be cancelled. Only future reservations can be cancelled.");
      setCancelTarget(null);
      return;
    }
    setActionLoading(true);
    try {
      const updated = await apiRequest(`/facilities/bookings/${booking.id}/cancel`, {
        method: "PATCH",
      });

      setBookings((prev) => {
        const next = prev.map((b) => (b.id === booking.id ? { ...b, status: "Cancelled" } : b));
        setCachedData("facilities_bookings", next);
        return next;
      });
      notify(`Booking #${booking.id} cancelled successfully.`);
      setCancelTarget(null);
    } catch (err) {
      notify(err.message || "Failed to cancel booking");
    } finally {
      setActionLoading(false);
    }
  };

  // Permanently Delete Booking (Admin for any, Resident for own flat)
  const handleDeleteBooking = (booking) => {
    setDeleteTarget(booking);
  };

  const confirmDeleteBooking = async () => {
    if (!deleteTarget) return;
    const booking = deleteTarget;
    const snapshot = bookings;
    setActionLoading(true);
    setDeleteTarget(null);
    setBookings((prev) => {
      const next = prev.filter((b) => b.id !== booking.id);
      setCachedData("facilities_bookings", next);
      return next;
    });
    notify(`🗑️ Booking #${booking.id} (${booking.facilityName}) deleted.`);

    try {
      await apiRequest(`/facilities/bookings/${booking.id}`, { method: "DELETE" });
    } catch (err) {
      setBookings(snapshot);
      setCachedData("facilities_bookings", snapshot);
      loadBookings();
      notify(err.message || "Failed to delete booking");
    } finally {
      setActionLoading(false);
    }
  };

  // Admin Approve Booking
  const handleApproveBooking = async (booking) => {
    if (isPastBooking(booking)) {
      notify("Cannot approve an expired booking request. You may only reject expired requests.");
      return;
    }
    try {
      let updated;
      try {
        updated = await apiRequest(`/facilities/bookings/${booking.id}/approve`, {
          method: "PATCH",
        });
      } catch (err) {
        // Fallback 1: try generic status PATCH
        try {
          updated = await apiRequest(`/facilities/bookings/${booking.id}`, {
            method: "PATCH",
            body: JSON.stringify({ status: "Confirmed", approvedBy: user?.name || "Society Admin" }),
          });
        } catch (patchErr) {
          // Local fallback handled below
        }
      }

      // Persist in localStorage by booking.id so loadBookings() preserves approval across polling
      try {
        const approvedMap = JSON.parse(localStorage.getItem("approvedFacilityBookings") || "{}");
        approvedMap[booking.id] = user?.name || "Society Admin";
        if (updated?.id) approvedMap[updated.id] = user?.name || "Society Admin";
        localStorage.setItem("approvedFacilityBookings", JSON.stringify(approvedMap));
      } catch (_) {}

      setBookings((prev) => {
        const next = prev.map((b) =>
          b.id === booking.id
            ? { ...b, ...(updated || {}), status: "Confirmed", approvedBy: user?.name || "Society Admin" }
            : b
        );
        setCachedData("facilities_bookings", next);
        return next;
      });

      notify(`Booking #${booking.id} (${booking.facilityName} - Flat ${booking.flat}) APPROVED!`);
    } catch (err) {
      notify(err.message || "Failed to approve booking");
    }
  };

  // Admin Reject Booking
  const handleRejectBooking = (booking) => {
    setRejectReason("Facility unavailable / conflicting society schedule");
    setRejectTarget(booking);
  };

  const confirmRejectBooking = async () => {
    if (!rejectTarget) return;
    const booking = rejectTarget;
    const reason = rejectReason.trim() || "Facility unavailable / conflicting society schedule";
    setActionLoading(true);

    try {
      let updated;
      try {
        updated = await apiRequest(`/facilities/bookings/${booking.id}/reject`, {
          method: "PATCH",
          body: JSON.stringify({ reason }),
        });
      } catch (err) {
        // Fallback 1: try cancel route (supported on all versions)
        try {
          updated = await apiRequest(`/facilities/bookings/${booking.id}/cancel`, {
            method: "PATCH",
          });
        } catch (cancelErr) {
          // Fallback 2: delete
          await apiRequest(`/facilities/bookings/${booking.id}`, { method: "DELETE" });
        }
      }

      setBookings((prev) => {
        const next = prev.map((b) =>
          b.id === booking.id ? { ...b, status: "Rejected", rejectionReason: reason } : b
        );
        setCachedData("facilities_bookings", next);
        return next;
      });
      notify(`Booking #${booking.id} marked as Rejected.`);
      setRejectTarget(null);
    } catch (err) {
      notify(err.message || "Failed to reject booking");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="facilities-page">
      {notice && (
        <div className="facility-notice" role="status">
          {notice}
        </div>
      )}

      {/* Header */}
      <header className="facility-title">
        <div>
          <h1>Facility Booking &amp; Amenities</h1>
          <p>Explore society amenities, reserve time slots, and manage reservations.</p>
        </div>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <Link
            to="/calendar"
            className="facility-primary"
            style={{
              background: "rgba(14, 116, 144, 0.35)",
              border: "1px solid #38bdf8",
              textDecoration: "none",
            }}
          >
            <CalendarDays size={17} /> Society Calendar
          </Link>
          <button
            className="facility-primary"
            onClick={() => openBookingModal(selected || facilities[0])}
          >
            <Plus size={17} /> Book a Facility
          </button>
        </div>
      </header>

      {/* Admin Quick Action Alert for Pending Requests */}
      {isAdmin && pendingCount > 0 && (
        <div
          style={{
            marginBottom: "20px",
            padding: "14px 18px",
            borderRadius: "12px",
            background: "linear-gradient(135deg, rgba(245, 158, 11, 0.16) 0%, rgba(217, 119, 6, 0.1) 100%)",
            border: "1px solid rgba(245, 158, 11, 0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span style={{ fontSize: "24px" }}>⏳</span>
            <div>
              <strong style={{ color: "#fbbf24", fontSize: "14.5px", display: "block" }}>
                {pendingCount} Facility Booking Request{pendingCount > 1 ? "s" : ""} Awaiting Admin Approval
              </strong>
              <span style={{ color: "#cbd5e1", fontSize: "12px" }}>
                Resident reservation requests require your confirmation before appearing as booked on the society calendar.
              </span>
            </div>
          </div>
          <button
            onClick={() => {
              setActiveTab("reservations");
              setBookingFilter("Pending");
            }}
            style={{
              padding: "8px 16px",
              borderRadius: "8px",
              background: "#f59e0b",
              border: "none",
              color: "#0f172a",
              fontWeight: 700,
              fontSize: "12.5px",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <CheckCircle2 size={15} /> Review &amp; Approve ({pendingCount})
          </button>
        </div>
      )}

      {/* Tabs Switcher: Amenities vs Reservations & Approvals */}
      <div style={{ display: "flex", gap: "10px", marginBottom: "20px" }}>
        <button
          onClick={() => setActiveTab("amenities")}
          style={{
            padding: "9px 18px",
            borderRadius: "10px",
            border: activeTab === "amenities" ? "1px solid #38bdf8" : "1px solid #203554",
            background: activeTab === "amenities" ? "rgba(56, 189, 248, 0.2)" : "#0b1a2f",
            color: activeTab === "amenities" ? "#38bdf8" : "#94a3b8",
            fontWeight: 600,
            fontSize: "13px",
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <Dumbbell size={16} /> Explore Amenities ({facilities.length})
        </button>
        <button
          onClick={() => setActiveTab("reservations")}
          style={{
            padding: "9px 18px",
            borderRadius: "10px",
            border: activeTab === "reservations" ? "1px solid #a855f7" : "1px solid #203554",
            background: activeTab === "reservations" ? "rgba(168, 85, 247, 0.2)" : "#0b1a2f",
            color: activeTab === "reservations" ? "#c084fc" : "#94a3b8",
            fontWeight: 600,
            fontSize: "13px",
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <Clock3 size={16} /> Reservations &amp; Approvals ({bookings.length})
          {pendingCount > 0 && (
            <span
              style={{
                background: "#f59e0b",
                color: "#1e1b4b",
                borderRadius: "12px",
                padding: "2px 7px",
                fontSize: "11px",
                fontWeight: 700,
              }}
            >
              {pendingCount} Pending
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: AMENITIES EXPLORER */}
      {activeTab === "amenities" && (
        <>
          <section className="facility-hero">
            <div>
              <span>YOUR AMENITIES</span>
              <h2>
                Everything you need, <em>right at home.</em>
              </h2>
              <p>Enjoy thoughtfully maintained community spaces built for fitness, celebrations and everyday relaxation.</p>
              <button
                className="facility-primary"
                onClick={() => document.getElementById("facility-grid")?.scrollIntoView({ behavior: "smooth" })}
              >
                Explore Facilities
              </button>
            </div>
            <div className="facility-hero-art" aria-hidden="true">
              <Dumbbell size={70} />
            </div>
          </section>

          <div className="facility-filters">
            <label>
              <Search size={17} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search facilities..."
              />
            </label>
            <div>
              <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option>All Facilities</option>
                <option>Community</option>
                <option>Wellness</option>
                <option>Sports</option>
              </select>
              <ChevronDown size={15} />
            </div>
            <button
              onClick={() => {
                setSearch("");
                setFilter("All Facilities");
              }}
            >
              Clear Filters
            </button>
          </div>

          <div id="facility-grid" className="facility-grid">
            {shown.map((f) => (
              <article className={`facility-card ${selected.id === f.id ? "selected" : ""}`} key={f.id}>
                <div className="facility-card-visual" onClick={() => handleViewDetails(f)} style={{ cursor: "pointer" }}>
                  {f.image ? <img src={f.image} alt={`${f.name} facility`} /> : <span>{f.icon}</span>}
                  <em className={f.status.toLowerCase()}>{f.status}</em>
                </div>
                <div className="facility-card-body">
                  <p>{f.type}</p>
                  <h3 onClick={() => handleViewDetails(f)} style={{ cursor: "pointer" }}>{f.name}</h3>
                  <div>
                    <Clock3 size={14} />
                    {f.hours}
                  </div>
                  <div>
                    <Users size={14} />
                    {f.capacity}
                  </div>
                  <footer>
                    <strong style={{ color: "#38bdf8" }}>{f.fee}</strong>
                    <button
                      onClick={() => {
                        setSelected(f);
                        f.status === "Maintenance"
                          ? notify(`${f.name} is currently under maintenance.`)
                          : openBookingModal(f);
                      }}
                    >
                      Book Now
                    </button>
                  </footer>
                </div>
                <button
                  type="button"
                  className="facility-card-link"
                  onClick={() => handleViewDetails(f)}
                  style={{ cursor: "pointer" }}
                >
                  View details →
                </button>
              </article>
            ))}
          </div>

          {/* Selected Facility Detail Preview */}
          <section className="facility-detail">
            <div className="facility-detail-intro">
              <span>{selected.icon}</span>
              <div>
                <p>{selected.type}</p>
                <h2>{selected.name}</h2>
                <em className={selected.status.toLowerCase()}>{selected.status}</em>
              </div>
            </div>
            <div className="facility-detail-copy">
              <p>{selected.description}</p>
              <div>
                <span>
                  <Clock3 size={15} />
                  {selected.hours}
                </span>
                <span>
                  <Users size={15} />
                  {selected.capacity}
                </span>
                <span style={{ color: "#38bdf8", fontWeight: 600 }}>
                  Fee: {selected.fee}
                </span>
                <span>
                  <MapPin size={15} /> Green Valley Residency
                </span>
              </div>
            </div>
            <div className="facility-slots">
              <h3>Standard Booking Slots</h3>
              {selected.slots.length ? (
                <div>
                  {selected.slots.map((slot) => (
                    <button
                      key={slot}
                      onClick={() => {
                        openBookingModal(selected);
                      }}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              ) : (
                <p>Bookings are temporarily unavailable while this facility is under maintenance.</p>
              )}
            </div>
            <button
              className="facility-primary"
              disabled={selected.status === "Maintenance"}
              onClick={() => openBookingModal(selected)}
            >
              <CalendarDays size={16} /> Reserve {selected.name}
            </button>
          </section>
        </>
      )}

      {/* TAB 2: RESERVATIONS & APPROVALS MANAGEMENT */}
      {activeTab === "reservations" && (
        <div style={{ marginTop: "10px" }}>
          {/* Filter Bar */}
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "16px", alignItems: "center" }}>
            <span style={{ fontSize: "12px", color: "#94a3b8", display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <Filter size={14} /> Filter Bookings:
            </span>
            {["All", "Pending", "Confirmed", "Cancelled", "My Bookings"].map((filterTag) => (
              <button
                key={filterTag}
                onClick={() => setBookingFilter(filterTag)}
                style={{
                  padding: "5px 12px",
                  borderRadius: "16px",
                  border: bookingFilter === filterTag ? "1px solid #38bdf8" : "1px solid #203554",
                  background: bookingFilter === filterTag ? "rgba(56, 189, 248, 0.2)" : "#0b1a2f",
                  color: bookingFilter === filterTag ? "#38bdf8" : "#94a3b8",
                  fontSize: "12px",
                  cursor: "pointer",
                  fontWeight: bookingFilter === filterTag ? 600 : 400,
                }}
              >
                {filterTag}
              </button>
            ))}
          </div>

          {filteredBookings.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "48px 20px",
                background: "#0b1a2f",
                borderRadius: "12px",
                border: "1px dashed #203554",
                color: "#94a3b8",
              }}
            >
              <CalendarDays size={40} style={{ opacity: 0.4, margin: "0 auto 12px" }} />
              <h3 style={{ color: "#edf3ff", margin: "0 0 6px" }}>No reservations found</h3>
              <p style={{ margin: 0, fontSize: "13px" }}>
                There are no bookings matching the selected filter.
              </p>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "16px" }}>
              {filteredBookings.map((b) => {
                const isPending = isPendingBooking(b);
                const isPast = isPastBooking(b);
                const canCancel = (isPending || b.status === "Confirmed") &&
                  !isPast &&
                  (isAdmin || (user?.flat && b.flat === user.flat));
                const canDelete = isAdmin || (!isGuard && isOwnBooking(b));

                const statusColor =
                  isPending
                    ? "#f59e0b"
                    : b.status === "Confirmed"
                    ? "#4ade80"
                    : b.status === "Cancelled"
                    ? "#f87171"
                    : "#ef4444";

                const statusBg =
                  isPending
                    ? "rgba(245, 158, 11, 0.15)"
                    : b.status === "Confirmed"
                    ? "rgba(74, 222, 128, 0.15)"
                    : "rgba(248, 113, 113, 0.15)";

                return (
                  <div
                    key={b.id || b._id}
                    style={{
                      background: "#0f233d",
                      border: "1px solid #1e3a5f",
                      borderRadius: "12px",
                      padding: "16px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "12px",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                    }}
                  >
                    {/* Header */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <span style={{ fontSize: "20px" }}>
                            {facilities.find((f) => f.id === b.facilityId)?.icon || "🏛️"}
                          </span>
                          <strong style={{ fontSize: "16px", color: "#edf3ff" }}>{b.facilityName}</strong>
                        </div>
                        <span style={{ fontSize: "11px", color: "#64748b" }}>Booking Ref: #{b.id}</span>
                      </div>
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          padding: "3px 9px",
                          borderRadius: "12px",
                          background: statusBg,
                          color: statusColor,
                          border: `1px solid ${statusColor}44`,
                        }}
                      >
                        {isPending ? "⏳ Awaiting Approval" : b.status}
                      </span>
                    </div>

                    {/* Booking Details */}
                    <div style={{ fontSize: "12.5px", color: "#cbd5e1", display: "flex", flexDirection: "column", gap: "6px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <CalendarDays size={14} style={{ color: "#38bdf8" }} />
                        <span>Date: <strong>{b.date}</strong></span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <Clock3 size={14} style={{ color: "#38bdf8" }} />
                        <span>Time: <strong>{b.slot}</strong></span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <Users size={14} style={{ color: "#38bdf8" }} />
                        {canSeeBookerDetails(b) ? (
                          <span>
                            Booked by: <strong>{b.residentName}</strong> (Flat {b.flat})
                            {isOwnBooking(b) && !isAdmin && !isGuard && (
                              <small style={{ color: "#38bdf8", marginLeft: "6px", fontWeight: 600 }}>(Your Booking)</small>
                            )}
                          </span>
                        ) : (
                          <span>
                            Booked by: <strong>Society Resident</strong> <small style={{ color: "#94a3b8" }}>(Details visible to Admin &amp; Security Guard)</small>
                          </span>
                        )}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <strong style={{ color: "#38bdf8" }}>Fee / Charges:</strong>
                        <span>{b.fee || "Free for residents"}</span>
                      </div>
                      {b.approvedBy && (
                        <div style={{ fontSize: "11px", color: "#94a3b8" }}>
                          Approved by: {b.approvedBy}
                        </div>
                      )}
                      {b.rejectionReason && (
                        <div style={{ fontSize: "11px", color: "#f87171" }}>
                          Reason: {b.rejectionReason}
                        </div>
                      )}
                    </div>

                    {/* Actions Toolbar */}
                    <div
                      style={{
                        display: "flex",
                        gap: "8px",
                        marginTop: "auto",
                        paddingTop: "12px",
                        borderTop: "1px solid #1e3a5f",
                        flexWrap: "wrap",
                      }}
                    >
                      {/* Admin Approval Controls */}
                      {isAdmin && isPending && (
                        <>
                          {!isPast && (
                            <button
                              onClick={() => handleApproveBooking(b)}
                              style={{
                                flex: 1,
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: "6px",
                                padding: "7px 12px",
                                borderRadius: "8px",
                                background: "#166534",
                                border: "1px solid #22c55e",
                                color: "#dcfce7",
                                fontSize: "12px",
                                fontWeight: 600,
                                cursor: "pointer",
                              }}
                            >
                              <CheckCircle2 size={14} /> Approve
                            </button>
                          )}
                          <button
                            onClick={() => handleRejectBooking(b)}
                            style={{
                              flex: 1,
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: "6px",
                              padding: "7px 12px",
                              borderRadius: "8px",
                              background: "#7f1d1d",
                              border: "1px solid #ef4444",
                              color: "#fee2e2",
                              fontSize: "12px",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            <XCircle size={14} /> {isPast ? "Decline (Expired)" : "Reject"}
                          </button>
                        </>
                      )}

                      {/* Cancel Booking (Resident or Admin - future only) */}
                      {canCancel && (
                        <button
                          onClick={() => handleCancelBooking(b)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "6px",
                            padding: "7px 12px",
                            borderRadius: "8px",
                            background: "rgba(245, 158, 11, 0.14)",
                            border: "1px solid rgba(245, 158, 11, 0.38)",
                            color: "#fbbf24",
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          <XCircle size={13} /> Cancel Booking
                        </button>
                      )}

                      {/* Delete Reservation (Admin for any, Resident for own) */}
                      {canDelete && (
                        <button
                          type="button"
                          title="Delete reservation record"
                          onClick={() => handleDeleteBooking(b)}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "6px",
                            padding: "7px 12px",
                            borderRadius: "8px",
                            background: "rgba(239, 68, 68, 0.15)",
                            border: "1px solid rgba(239, 68, 68, 0.4)",
                            color: "#f87171",
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          <Trash2 size={13} /> Delete
                        </button>
                      )}

                      <Link
                        to="/calendar"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          gap: "4px",
                          padding: "7px 12px",
                          borderRadius: "8px",
                          background: "#0b1a2f",
                          border: "1px solid #305077",
                          color: "#38bdf8",
                          fontSize: "12px",
                          textDecoration: "none",
                          marginLeft: "auto",
                        }}
                      >
                        Calendar →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Guidelines Section */}
      <section className="facility-rules" style={{ marginTop: "24px" }}>
        <ShieldCheck size={25} />
        <div>
          <h3>Facility Guidelines &amp; Cancellation Policy</h3>
          <p>
            Please arrive on time and keep shared spaces clean. You can cancel your booking anytime before the slot starts from the Reservations tab. Resident bookings will be approved by the society administrator.
          </p>
        </div>
        <button onClick={() => notify("Guidelines: Please cancel in advance if you cannot attend so other residents can use the amenity.")}>
          View Guidelines
        </button>
      </section>

      {/* =====================================
          MODAL: FACILITY VIEW DETAILS
      ====================================== */}
      {showDetailsModal && selected && (
        <div className="facility-modal-backdrop" onClick={() => setShowDetailsModal(false)}>
          <div
            className="facility-modal"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(520px, calc(100vw - 24px))",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: "20px",
              borderRadius: "14px",
              border: "1px solid #1c324f",
              background: "linear-gradient(145deg, #10213a, #0d1b31)",
              boxShadow: "0 20px 40px rgba(0, 0, 0, 0.6)",
            }}
          >
            {/* Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ fontSize: "28px" }}>{selected.icon}</span>
                <div>
                  <h2 style={{ margin: 0, fontSize: "20px", color: "#edf3ff", fontWeight: 700 }}>
                    {selected.name}
                  </h2>
                  <span style={{ fontSize: "11px", color: "#38bdf8", fontWeight: 500 }}>
                    {selected.type} Amenity
                  </span>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <em
                  className={selected.status.toLowerCase()}
                  style={{
                    display: "inline-block",
                    padding: "3px 10px",
                    borderRadius: "12px",
                    fontSize: "11px",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                  }}
                >
                  {selected.status}
                </em>
                <button
                  type="button"
                  onClick={() => setShowDetailsModal(false)}
                  style={{
                    width: "32px",
                    height: "32px",
                    borderRadius: "8px",
                    border: "1px solid #305077",
                    background: "#132841",
                    color: "#cbd5e1",
                    cursor: "pointer",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Facility Image */}
            <div style={{ position: "relative", borderRadius: "10px", overflow: "hidden", border: "1px solid #1e3a5f", margin: "10px 0 14px" }}>
              {selected.image ? (
                <img
                  src={selected.image}
                  alt={selected.name}
                  style={{ width: "100%", height: "200px", objectFit: "cover", display: "block" }}
                />
              ) : (
                <div style={{ width: "100%", height: "160px", background: "#0b1a2f", display: "grid", placeItems: "center", fontSize: "48px" }}>
                  {selected.icon}
                </div>
              )}
              <div
                style={{
                  position: "absolute",
                  bottom: "10px",
                  right: "10px",
                  background: "rgba(11, 23, 42, 0.88)",
                  backdropFilter: "blur(6px)",
                  padding: "4px 10px",
                  borderRadius: "6px",
                  fontSize: "11px",
                  color: "#38bdf8",
                  fontWeight: 700,
                  border: "1px solid rgba(56, 189, 248, 0.3)",
                }}
              >
                {selected.fee}
              </div>
            </div>

            {/* Description */}
            <p style={{ fontSize: "13px", color: "#cbd5e1", lineHeight: "1.6", margin: "0 0 16px" }}>
              {selected.description}
            </p>

            {/* Key Specs Grid */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "10px",
                marginBottom: "16px",
              }}
            >
              <div style={{ background: "#081426", padding: "10px 12px", borderRadius: "8px", border: "1px solid #1c324f" }}>
                <span style={{ fontSize: "10.5px", color: "#8da2c0", display: "flex", alignItems: "center", gap: "5px" }}>
                  <Clock3 size={13} style={{ color: "#38bdf8" }} /> Operating Hours
                </span>
                <strong style={{ fontSize: "12.5px", color: "#edf3ff", marginTop: "3px", display: "block" }}>
                  {selected.hours}
                </strong>
              </div>

              <div style={{ background: "#081426", padding: "10px 12px", borderRadius: "8px", border: "1px solid #1c324f" }}>
                <span style={{ fontSize: "10.5px", color: "#8da2c0", display: "flex", alignItems: "center", gap: "5px" }}>
                  <Users size={13} style={{ color: "#38bdf8" }} /> Maximum Capacity
                </span>
                <strong style={{ fontSize: "12.5px", color: "#edf3ff", marginTop: "3px", display: "block" }}>
                  {selected.capacity}
                </strong>
              </div>

              <div style={{ background: "#081426", padding: "10px 12px", borderRadius: "8px", border: "1px solid #1c324f" }}>
                <span style={{ fontSize: "10.5px", color: "#8da2c0", display: "flex", alignItems: "center", gap: "5px" }}>
                  <span style={{ color: "#38bdf8" }}>₹</span> Booking Charges
                </span>
                <strong style={{ fontSize: "12.5px", color: "#38bdf8", marginTop: "3px", display: "block" }}>
                  {selected.fee}
                </strong>
              </div>

              <div style={{ background: "#081426", padding: "10px 12px", borderRadius: "8px", border: "1px solid #1c324f" }}>
                <span style={{ fontSize: "10.5px", color: "#8da2c0", display: "flex", alignItems: "center", gap: "5px" }}>
                  <MapPin size={13} style={{ color: "#38bdf8" }} /> Location
                </span>
                <strong style={{ fontSize: "12.5px", color: "#edf3ff", marginTop: "3px", display: "block" }}>
                  Green Valley Residency
                </strong>
              </div>
            </div>

            {/* Standard Available Slots */}
            {selected.slots.length > 0 && (
              <div style={{ marginBottom: "16px" }}>
                <span style={{ fontSize: "11px", color: "#94a3b8", display: "block", marginBottom: "8px", fontWeight: 600 }}>
                  Standard Available Slots:
                </span>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "8px" }}>
                  {selected.slots.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => {
                        setShowDetailsModal(false);
                        setSelectedPresetSlot(slot);
                        const parts = slot.split("–").map((s) => s.trim());
                        if (parts.length === 2) {
                          setFromTime(parts[0]);
                          setToTime(parts[1]);
                        }
                        openBookingModal(selected);
                      }}
                      style={{
                        padding: "8px 10px",
                        borderRadius: "8px",
                        fontSize: "11px",
                        fontWeight: 600,
                        border: "1px solid #203554",
                        background: "#081426",
                        color: "#94a3b8",
                        cursor: "pointer",
                        textAlign: "center",
                      }}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Rules / Policy Info */}
            <div
              style={{
                padding: "10px 12px",
                borderRadius: "8px",
                background: "rgba(14, 116, 144, 0.12)",
                border: "1px dashed rgba(56, 189, 248, 0.3)",
                marginBottom: "18px",
                fontSize: "11px",
                color: "#7dd3fc",
                lineHeight: "1.5",
              }}
            >
              <strong>Facility Guidelines:</strong> Please arrive on time. Resident bookings are submitted for review by the society administrator. Cancellation is free before the slot starts.
            </div>

            {/* Footer Buttons */}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
              <button
                type="button"
                onClick={() => setShowDetailsModal(false)}
                style={{
                  padding: "9px 16px",
                  borderRadius: "8px",
                  background: "#132841",
                  border: "1px solid #305077",
                  color: "#cbd5e1",
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Close
              </button>
              <button
                type="button"
                disabled={selected.status === "Maintenance"}
                onClick={() => {
                  setShowDetailsModal(false);
                  openBookingModal(selected);
                }}
                className="facility-primary"
                style={{
                  padding: "9px 20px",
                  borderRadius: "8px",
                  background: selected.status === "Maintenance" ? "#334155" : "linear-gradient(90deg, #6366f1, #8b5cf6)",
                  border: "none",
                  color: "#fff",
                  fontSize: "12px",
                  fontWeight: 700,
                  cursor: selected.status === "Maintenance" ? "not-allowed" : "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  boxShadow: "0 0 12px rgba(139, 92, 246, 0.3)",
                }}
              >
                <CalendarDays size={15} /> Reserve Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================
          MODAL: BOOK A FACILITY (When to When & Price)
      ====================================== */}
      {showBooking && (
        <div className="facility-modal-backdrop" onClick={() => setShowBooking(false)}>
          <form className="facility-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleBook} style={{ width: "min(480px, calc(100vw - 24px))", padding: "20px" }}>
            {/* Modal Header */}
            <div className="facility-modal-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ fontSize: "26px" }}>{selected.icon}</span>
                <div>
                  <h2 style={{ margin: 0, fontSize: "19px", color: "#edf3ff", fontWeight: 700 }}>Reserve {selected.name}</h2>
                  <span style={{ fontSize: "11px", color: "#38bdf8", fontWeight: 500 }}>{selected.type} Amenity</span>
                </div>
              </div>
              <button
                type="button"
                className="facility-modal-close-btn"
                onClick={() => setShowBooking(false)}
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "8px",
                  border: "1px solid #305077",
                  background: "#132841",
                  color: "#cbd5e1",
                  cursor: "pointer",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Price & Timing Highlight Banner */}
            <div
              style={{
                margin: "0 0 16px",
                padding: "12px 16px",
                background: "rgba(56, 189, 248, 0.08)",
                border: "1px solid rgba(56, 189, 248, 0.25)",
                borderRadius: "10px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <span style={{ fontSize: "11px", color: "#94a3b8", display: "block" }}>Amenity Fee</span>
                <span style={{ fontSize: "18px", color: "#38bdf8", fontWeight: 700 }}>{selected.fee}</span>
              </div>
              <div style={{ textAlign: "right" }}>
                <span style={{ fontSize: "11px", color: "#94a3b8", display: "block" }}>Operating Hours</span>
                <span style={{ fontSize: "12.5px", color: "#edf3ff", fontWeight: 600 }}>{selected.hours}</span>
              </div>
            </div>

            {/* Date Selection */}
            <div style={{ marginBottom: "16px" }}>
              <span style={{ fontSize: "12px", color: "#cbd5e1", display: "block", marginBottom: "6px", fontWeight: 500 }}>
                Booking Date
              </span>
              <input
                required
                type="date"
                name="date"
                value={bookingDate}
                onChange={(e) => setBookingDate(e.target.value)}
                min={new Date().toISOString().slice(0, 10)}
                className="payment-form-input"
                style={{
                  width: "100%",
                  height: "42px",
                  padding: "0 12px",
                  borderRadius: "8px",
                  border: "1px solid #305077",
                  background: "#0b1a2f",
                  color: "#edf3ff",
                  fontSize: "13px",
                  colorScheme: "dark",
                  boxSizing: "border-box",
                }}
              />
            </div>

            {/* Existing Reservations on this Date */}
            <div
              style={{
                marginBottom: "16px",
                padding: "10px 14px",
                background: "#081324",
                borderRadius: "8px",
                border: "1px solid #1c324f",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: "11.5px",
                  color: "#cbd5e1",
                  marginBottom: dayBookings.length > 0 ? "6px" : 0,
                }}
              >
                <span>Existing Bookings ({bookingDate}):</span>
                <span style={{ color: dayBookings.length > 0 ? "#f59e0b" : "#4ade80", fontWeight: 600 }}>
                  {dayBookings.length > 0 ? `${dayBookings.length} Slot(s) Reserved` : "✓ All Slots Free"}
                </span>
              </div>
              {dayBookings.length > 0 ? (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  {dayBookings.map((db) => {
                    const isOwn = isOwnBooking(db);
                    const canSeeIdentity = canSeeBookerDetails(db);
                    return (
                      <span
                        key={db.id || db.slot}
                        style={{
                          fontSize: "11px",
                          background: "rgba(239, 68, 68, 0.15)",
                          border: "1px solid rgba(239, 68, 68, 0.35)",
                          color: "#fca5a5",
                          borderRadius: "6px",
                          padding: "3px 8px",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                        }}
                      >
                        🔒 {db.slot} ({db.status === "Pending" ? "Awaiting Approval" : "Confirmed"})
                        {canSeeIdentity && (
                          <span style={{ color: "#38bdf8", marginLeft: "4px", fontWeight: 600 }}>
                            · {isOwn && !isAdmin && !isGuard ? "You" : `${db.residentName} (${db.flat})`}
                          </span>
                        )}
                      </span>
                    );
                  })}
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: "11px", color: "#64748b" }}>
                  No reservations for this date yet. All hours are open.
                </p>
              )}
            </div>

            {/* When to When: Full Section */}
            <div style={{ marginBottom: "16px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                <span style={{ fontSize: "12px", color: "#cbd5e1", fontWeight: 600 }}>
                  Select Timing (When to When)
                </span>
                <span style={{ fontSize: "11.5px", color: clashingBooking ? "#ef4444" : "#38bdf8", fontWeight: 600 }}>
                  {fromTime} – {toTime} {clashingBooking ? "(Unavailable)" : ""}
                </span>
              </div>

              {/* Standard Quick-Pick Slots */}
              {selected.slots.length > 0 && (
                <div style={{ marginBottom: "12px" }}>
                  <span style={{ fontSize: "11px", color: "#94a3b8", display: "block", marginBottom: "6px" }}>
                    Standard Available Slots:
                  </span>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "8px" }}>
                    {selected.slots.map((slot) => {
                      const isPicked = selectedPresetSlot === slot;
                      const isBooked = dayBookings.some((b) => checkSlotOverlap(b.slot, slot));
                      return (
                        <button
                          type="button"
                          key={slot}
                          disabled={isBooked}
                          title={isBooked ? "This slot is already booked for this date" : `Select ${slot}`}
                          onClick={() => {
                            if (isBooked) return;
                            setSelectedPresetSlot(slot);
                            const parts = slot.split("–").map((s) => s.trim());
                            if (parts.length === 2) {
                              setFromTime(parts[0]);
                              setToTime(parts[1]);
                            }
                          }}
                          style={{
                            padding: "9px 10px",
                            borderRadius: "8px",
                            fontSize: "11.5px",
                            fontWeight: isPicked ? 700 : 500,
                            border: isBooked
                              ? "1px dashed rgba(239, 68, 68, 0.4)"
                              : isPicked
                              ? "1.5px solid #38bdf8"
                              : "1px solid #203554",
                            background: isBooked
                              ? "rgba(239, 68, 68, 0.08)"
                              : isPicked
                              ? "rgba(2, 132, 199, 0.4)"
                              : "#0b1a2f",
                            color: isBooked
                              ? "#f87171"
                              : isPicked
                              ? "#38bdf8"
                              : "#94a3b8",
                            cursor: isBooked ? "not-allowed" : "pointer",
                            textAlign: "center",
                            boxSizing: "border-box",
                            opacity: isBooked ? 0.6 : 1,
                          }}
                        >
                          <div>{slot}</div>
                          {isBooked && (
                            <div style={{ fontSize: "9.5px", color: "#f87171", marginTop: "2px", fontWeight: 600 }}>
                              🔒 Booked
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Custom Time Selection: From & To */}
              <div style={{ background: "#081426", padding: "12px", borderRadius: "8px", border: "1px solid #1c324f" }}>
                <span style={{ fontSize: "11px", color: "#94a3b8", display: "block", marginBottom: "8px", fontWeight: 500 }}>
                  Or Choose Custom Hours:
                </span>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <div>
                    <span style={{ fontSize: "10.5px", color: "#8da2c0", display: "block", marginBottom: "4px" }}>
                      From (Start Time)
                    </span>
                    <select
                      value={fromTime}
                      onChange={(e) => {
                        setFromTime(e.target.value);
                        setSelectedPresetSlot("");
                      }}
                      className="payment-form-input"
                      style={{
                        width: "100%",
                        height: "40px",
                        padding: "0 10px",
                        borderRadius: "6px",
                        border: "1px solid #305077",
                        background: "#0b1a2f",
                        color: "#edf3ff",
                        fontSize: "12.5px",
                        colorScheme: "dark",
                        boxSizing: "border-box",
                      }}
                    >
                      {standardTimeOptions.map((t) => (
                        <option key={`from-${t}`} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <span style={{ fontSize: "10.5px", color: "#8da2c0", display: "block", marginBottom: "4px" }}>
                      To (End Time)
                    </span>
                    <select
                      value={toTime}
                      onChange={(e) => {
                        setToTime(e.target.value);
                        setSelectedPresetSlot("");
                      }}
                      className="payment-form-input"
                      style={{
                        width: "100%",
                        height: "40px",
                        padding: "0 10px",
                        borderRadius: "6px",
                        border: "1px solid #305077",
                        background: "#0b1a2f",
                        color: "#edf3ff",
                        fontSize: "12.5px",
                        colorScheme: "dark",
                        boxSizing: "border-box",
                      }}
                    >
                      {standardTimeOptions.map((t) => (
                        <option key={`to-${t}`} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Clash alert banner */}
                {clashingBooking && (
                  <div
                    style={{
                      marginTop: "12px",
                      padding: "10px 14px",
                      borderRadius: "8px",
                      background: "rgba(220, 38, 38, 0.15)",
                      border: "1px solid #ef4444",
                      color: "#fca5a5",
                      fontSize: "12px",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <span style={{ fontSize: "16px" }}>🚫</span>
                    <div>
                      <strong>Slot Unavailable:</strong> {selected.name} is already booked from <b>{clashingBooking.slot}</b> on {bookingDate} ({clashingBooking.status === "Pending" ? "Awaiting Approval" : "Confirmed"}).
                      {canSeeBookerDetails(clashingBooking) ? (
                        <span> Booked by <b>{clashingBooking.residentName}</b> (Flat {clashingBooking.flat}).</span>
                      ) : null}
                      {" "}Other residents cannot book this overlapping time slot.
                    </div>
                  </div>
                )}

                {isInvalidTimeOrder && (
                  <div
                    style={{
                      marginTop: "12px",
                      padding: "10px 14px",
                      borderRadius: "8px",
                      background: "rgba(245, 158, 11, 0.15)",
                      border: "1px solid #f59e0b",
                      color: "#fde68a",
                      fontSize: "12px",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <span style={{ fontSize: "16px" }}>⚠️</span>
                    <div>
                      <strong>Invalid Hours:</strong> End time ({toTime}) must be later than start time ({fromTime}).
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Summary Box */}
            <div
              style={{
                marginTop: "16px",
                padding: "12px 14px",
                background: "#081324",
                borderRadius: "10px",
                border: "1px solid #1c324f",
                boxSizing: "border-box",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                <span style={{ fontSize: "12px", color: "#94a3b8" }}>Selected Reservation:</span>
                <span style={{ fontSize: "12px", color: "#edf3ff", fontWeight: 600 }}>
                  {fromTime} – {toTime} ({bookingDate})
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                <span style={{ fontSize: "12px", color: "#94a3b8" }}>Total Fee:</span>
                <span style={{ fontSize: "14px", color: "#38bdf8", fontWeight: 700 }}>
                  {selected.fee}
                </span>
              </div>
              <div style={{ fontSize: "11px", color: isAdmin ? "#4ade80" : "#f59e0b", borderTop: "1px solid #14243b", paddingTop: "6px" }}>
                {isAdmin
                  ? "✓ As Administrator, this booking will be approved immediately."
                  : "⏳ Booking will be submitted to the Admin / Management for review."}
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "20px" }}>
              <button
                type="button"
                onClick={() => setShowBooking(false)}
                style={{
                  padding: "9px 18px",
                  borderRadius: "8px",
                  background: "#0b1a2f",
                  border: "1px solid #305077",
                  color: "#cbd5e1",
                  fontSize: "13px",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!!clashingBooking || isInvalidTimeOrder}
                className="facility-primary"
                style={{
                  padding: "9px 22px",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: (clashingBooking || isInvalidTimeOrder) ? "not-allowed" : "pointer",
                  opacity: (clashingBooking || isInvalidTimeOrder) ? 0.5 : 1,
                  background: clashingBooking ? "#475569" : undefined,
                  boxShadow: clashingBooking ? "none" : undefined,
                }}
              >
                {clashingBooking
                  ? "Slot Already Booked"
                  : isInvalidTimeOrder
                  ? "Invalid Hours"
                  : isAdmin
                  ? "Confirm Booking"
                  : "Submit for Approval"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* In-App Centered Cancel Booking Confirmation Modal */}
      {cancelTarget && (
        <div
          className="facility-modal-backdrop"
          style={{ zIndex: 99999 }}
          onClick={() => !actionLoading && setCancelTarget(null)}
        >
          <div
            className="facility-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "420px", textAlign: "center" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "rgba(239, 68, 68, 0.15)", display: "flex", alignItems: "center", justifyContent: "center", color: "#ef4444" }}>
                  <X size={18} />
                </div>
                <h2 style={{ fontSize: "16px", margin: 0, color: "#f87171" }}>Cancel Reservation</h2>
              </div>
              <button type="button" onClick={() => !actionLoading && setCancelTarget(null)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer" }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ margin: "20px 0", color: "#cbd5e1", fontSize: "13px", lineHeight: "1.5" }}>
              <p>Are you sure you want to cancel this facility reservation?</p>
              <div style={{ marginTop: "12px", padding: "12px", background: "rgba(15, 23, 42, 0.6)", borderRadius: "8px", border: "1px solid #1e293b", textAlign: "left", fontSize: "12px" }}>
                <strong style={{ color: "#f1f5f9" }}>{cancelTarget.facilityName}</strong>
                <div style={{ color: "#94a3b8", marginTop: "4px" }}>Date: {cancelTarget.date} · Slot: {cancelTarget.slot || `${cancelTarget.fromTime || ""} - ${cancelTarget.toTime || ""}`}</div>
                <div style={{ color: "#38bdf8", marginTop: "2px" }}>Booked by: Flat {cancelTarget.flat}</div>
              </div>
            </div>

            <footer style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "16px" }}>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                disabled={actionLoading}
                style={{ padding: "8px 16px", borderRadius: "8px", border: "1px solid #334155", background: "#1e293b", color: "#f1f5f9", cursor: "pointer", fontSize: "13px" }}
              >
                Keep Booking
              </button>
              <button
                type="button"
                onClick={confirmCancelBooking}
                disabled={actionLoading}
                style={{ padding: "8px 16px", borderRadius: "8px", border: "none", background: "#dc2626", color: "#fff", cursor: "pointer", fontSize: "13px", fontWeight: "600" }}
              >
                {actionLoading ? "Cancelling..." : "Yes, Cancel Booking"}
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* In-App Centered Delete Booking Confirmation Modal */}
      {deleteTarget && (
        <div
          className="facility-modal-backdrop"
          style={{ zIndex: 99999 }}
          onClick={() => !actionLoading && setDeleteTarget(null)}
        >
          <div
            className="facility-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "420px", textAlign: "center" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "rgba(239, 68, 68, 0.15)", display: "flex", alignItems: "center", justifyContent: "center", color: "#ef4444" }}>
                  <Trash2 size={18} />
                </div>
                <h2 style={{ fontSize: "16px", margin: 0, color: "#f87171" }}>Delete Reservation</h2>
              </div>
              <button type="button" onClick={() => !actionLoading && setDeleteTarget(null)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer" }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ margin: "20px 0", color: "#cbd5e1", fontSize: "13px", lineHeight: "1.5" }}>
              <p>Are you sure you want to permanently delete this facility booking record?</p>
              <div style={{ marginTop: "12px", padding: "12px", background: "rgba(15, 23, 42, 0.6)", borderRadius: "8px", border: "1px solid #1e293b", textAlign: "left", fontSize: "12px" }}>
                <strong style={{ color: "#f1f5f9" }}>{deleteTarget.facilityName} (#{deleteTarget.id})</strong>
                <div style={{ color: "#94a3b8", marginTop: "4px" }}>Date: {deleteTarget.date} · Slot: {deleteTarget.slot || `${deleteTarget.fromTime || ""} - ${deleteTarget.toTime || ""}`}</div>
                <div style={{ color: "#38bdf8", marginTop: "2px" }}>Booked by: {deleteTarget.residentName} (Flat {deleteTarget.flat})</div>
              </div>
            </div>

            <footer style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "16px" }}>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={actionLoading}
                style={{ padding: "8px 16px", borderRadius: "8px", border: "1px solid #334155", background: "#1e293b", color: "#f1f5f9", cursor: "pointer", fontSize: "13px" }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteBooking}
                disabled={actionLoading}
                style={{ padding: "8px 16px", borderRadius: "8px", border: "none", background: "#dc2626", color: "#fff", cursor: "pointer", fontSize: "13px", fontWeight: "600" }}
              >
                {actionLoading ? "Deleting..." : "Yes, Delete"}
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* In-App Centered Admin Reject Booking Modal */}
      {rejectTarget && (
        <div
          className="facility-modal-backdrop"
          style={{ zIndex: 99999 }}
          onClick={() => !actionLoading && setRejectTarget(null)}
        >
          <div
            className="facility-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "460px" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "rgba(245, 158, 11, 0.15)", display: "flex", alignItems: "center", justifyContent: "center", color: "#f59e0b" }}>
                  <X size={18} />
                </div>
                <h2 style={{ fontSize: "16px", margin: 0, color: "#fbbf24" }}>Reject Facility Reservation</h2>
              </div>
              <button type="button" onClick={() => !actionLoading && setRejectTarget(null)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer" }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ margin: "16px 0", color: "#cbd5e1", fontSize: "13px" }}>
              <p style={{ margin: "0 0 10px" }}>State the reason for rejecting this resident booking:</p>
              <div style={{ padding: "10px", background: "rgba(15, 23, 42, 0.6)", borderRadius: "8px", border: "1px solid #1e293b", fontSize: "12px", marginBottom: "12px" }}>
                <strong style={{ color: "#f1f5f9" }}>{rejectTarget.facilityName}</strong> · Flat {rejectTarget.flat} ({rejectTarget.date})
              </div>
              <label style={{ display: "block", color: "#94a3b8", fontSize: "11.5px", marginBottom: "6px" }}>Rejection Reason</label>
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Facility under maintenance / Conflicting society event"
                style={{
                  width: "100%",
                  height: "40px",
                  padding: "0 12px",
                  borderRadius: "8px",
                  border: "1px solid #305077",
                  background: "#0b1a2f",
                  color: "#edf3ff",
                  fontSize: "13px",
                  boxSizing: "border-box",
                }}
              />
            </div>

            <footer style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "18px" }}>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                disabled={actionLoading}
                style={{ padding: "8px 16px", borderRadius: "8px", border: "1px solid #334155", background: "#1e293b", color: "#f1f5f9", cursor: "pointer", fontSize: "13px" }}
              >
                Back
              </button>
              <button
                type="button"
                onClick={confirmRejectBooking}
                disabled={actionLoading}
                style={{ padding: "8px 16px", borderRadius: "8px", border: "none", background: "#d97706", color: "#fff", cursor: "pointer", fontSize: "13px", fontWeight: "600" }}
              >
                {actionLoading ? "Rejecting..." : "Confirm Rejection"}
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}
