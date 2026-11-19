import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Dumbbell,
  FileText,
  Flower2,
  MapPin,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  Wrench,
  X,
  AlertCircle,
  Hourglass,
} from "lucide-react";
import { apiRequest } from "../services/api";
import "./Calendar.css";

const categories = [
  { name: "All Events", color: "violet", icon: CalendarDays },
  { name: "Facility Bookings", color: "green", icon: Dumbbell },
  { name: "Society Meetings", color: "blue", icon: Users },
  { name: "Maintenance", color: "orange", icon: Wrench },
  { name: "Notices", color: "red", icon: Bell },
];

const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const timeSlotOptions = [
  "07:00 AM", "07:30 AM", "08:00 AM", "08:30 AM", "09:00 AM", "09:30 AM",
  "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM", "12:00 PM", "12:30 PM",
  "01:00 PM", "01:30 PM", "02:00 PM", "02:30 PM", "03:00 PM", "03:30 PM",
  "04:00 PM", "04:30 PM", "05:00 PM", "05:30 PM", "06:00 PM", "06:30 PM",
  "07:00 PM", "07:30 PM", "08:00 PM", "08:30 PM", "09:00 PM", "09:30 PM",
  "10:00 PM"
];

// Helper to reliably parse year, month (0-indexed), and day from any date representation
function parseEventDate(rawDate) {
  if (!rawDate) return null;
  if (typeof rawDate === "string") {
    const isoMatch = rawDate.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (isoMatch) {
      return {
        year: parseInt(isoMatch[1], 10),
        month: parseInt(isoMatch[2], 10) - 1,
        day: parseInt(isoMatch[3], 10),
      };
    }
  }
  const d = new Date(rawDate);
  if (!isNaN(d.getTime())) {
    return {
      year: d.getFullYear(),
      month: d.getMonth(),
      day: d.getDate(),
    };
  }
  return null;
}

export default function Calendar({ user }) {
  const navigate = useNavigate();
  const isAdmin = user?.role === "admin" || user?.role === "Admin" || user?.role === "secretary";
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(() => new Date().getDate());
  const [category, setCategory] = useState("All Events");
  const [bookings, setBookings] = useState([]);
  const [notices, setNotices] = useState([]);
  const [customMeetings, setCustomMeetings] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("smartSocietyCalendarEvents")) || [];
      // Filter out any legacy dummy mock items (like initialEvents: Yoga Class, Water Tank Cleaning etc.)
      return stored.filter((item) => item.type === "meeting" || item.isRealEvent);
    } catch {
      return [];
    }
  });

  const [showMeetingModal, setShowMeetingModal] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Meeting Form State (Admin Only)
  const [meetingTitle, setMeetingTitle] = useState("");
  const [meetingDate, setMeetingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [meetingFromTime, setMeetingFromTime] = useState("07:00 PM");
  const [meetingToTime, setMeetingToTime] = useState("08:30 PM");
  const [meetingVenue, setMeetingVenue] = useState("Clubhouse Main Hall");
  const [meetingAgenda, setMeetingAgenda] = useState("");
  const [meetingAudience, setMeetingAudience] = useState("All Residents");

  const notify = (msg) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(""), 3500);
  };

  // Load real-time bookings & notices from backend
  const loadData = () => {
    setLoading(true);
    Promise.all([
      apiRequest("/facilities/bookings").catch(() => []),
      apiRequest("/notices").catch(() => []),
    ])
      .then(([bookingsData, noticesData]) => {
        setBookings(Array.isArray(bookingsData) ? bookingsData : []);
        setNotices(Array.isArray(noticesData) ? noticesData : []);
        setLoading(false);
      })
      .catch((err) => {
        notify(err.message || "Failed to load calendar events");
        setLoading(false);
      });
  };

  useEffect(() => {
    loadData();
  }, []);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = new Date(year, month, 1).getDay();

  // Combine and normalize real events: Facility Bookings & Society Meetings
  const allEvents = useMemo(() => {
    const list = [];

    // 1. Facility Bookings (Real-time from database)
    bookings.forEach((b) => {
      if (b.status === "Cancelled" || b.status === "Rejected") return;
      const parsed = parseEventDate(b.date);
      if (!parsed) return;

      const isPending = b.status === "Pending";
      list.push({
        id: b.id || `bk-${b._id}`,
        type: "booking",
        title: b.facilityName || "Facility Booking",
        subtitle: `Booked by ${b.residentName || "Resident"}${b.flat ? ` (Flat ${b.flat})` : ""}`,
        time: b.slot || (b.fromTime && b.toTime ? `${b.fromTime} – ${b.toTime}` : "Reserved Slot"),
        category: "Facility Bookings",
        color: isPending ? "orange" : "green",
        year: parsed.year,
        month: parsed.month,
        day: parsed.day,
        status: b.status || "Confirmed",
        fee: b.fee,
        flat: b.flat,
        residentName: b.residentName,
        raw: b,
      });
    });

    // 2. Notices & Meetings (Real-time from backend database)
    notices.forEach((n) => {
      const isMeeting = n.type === "Meeting" || n.title?.toLowerCase().includes("meeting");
      let eventDate = parseEventDate(n.createdAt || n.date);
      let timeStr = isMeeting ? "07:00 PM – 08:30 PM" : "Official Notice";
      let venueStr = "";
      let agendaStr = "";

      // Extract scheduled date/time/venue from body if present
      if (isMeeting && n.body) {
        const dateMatch = n.body.match(/Date:\s*([0-9]{4}-[0-9]{2}-[0-9]{2})/i);
        if (dateMatch && dateMatch[1]) {
          const parsedM = parseEventDate(dateMatch[1]);
          if (parsedM) eventDate = parsedM;
        }
        const timeMatch = n.body.match(/Time:\s*([^\n\r]+)/i);
        if (timeMatch && timeMatch[1]) timeStr = timeMatch[1].trim();

        const venueMatch = n.body.match(/Venue:\s*([^\n\r]+)/i);
        if (venueMatch && venueMatch[1]) venueStr = venueMatch[1].trim();

        const agendaMatch = n.body.match(/Agenda:\s*([\s\S]+)/i);
        if (agendaMatch && agendaMatch[1]) agendaStr = agendaMatch[1].trim();
      }

      if (!eventDate) return;

      list.push({
        id: n.id || `nt-${n._id}`,
        type: isMeeting ? "meeting" : "notice",
        title: n.title,
        subtitle: venueStr ? `📍 ${venueStr}` : n.body ? `${n.body.slice(0, 60)}...` : "",
        time: timeStr,
        category: isMeeting
          ? "Society Meetings"
          : n.category === "Maintenance"
          ? "Maintenance"
          : "Notices",
        color: isMeeting ? "blue" : n.category === "Maintenance" ? "orange" : "red",
        year: eventDate.year,
        month: eventDate.month,
        day: eventDate.day,
        status: n.pinned ? "Pinned Notice" : "Active",
        venue: venueStr,
        agenda: agendaStr || n.body,
        raw: n,
      });
    });

    // 3. Admin Scheduled Meetings (Stored locally with high-fidelity & backed by notice)
    customMeetings.forEach((c) => {
      // Avoid duplicate display if already in notices
      if (list.some((existing) => existing.id === c.id || existing.title === c.title)) return;
      list.push(c);
    });

    return list;
  }, [bookings, notices, customMeetings]);

  // Filter events for the current month & selected category
  const currentMonthEvents = useMemo(() => {
    return allEvents.filter((event) => {
      const matchMonth = event.year === year && event.month === month;
      const matchCategory = category === "All Events" || event.category === category;
      return matchMonth && matchCategory;
    });
  }, [allEvents, year, month, category]);

  // Events on the currently selected day
  const selectedDayEvents = useMemo(
    () => currentMonthEvents.filter((event) => event.day === selectedDay),
    [currentMonthEvents, selectedDay]
  );

  const changeMonth = (amount) => {
    setCurrentDate(new Date(year, month + amount, 1));
    setSelectedDay(1);
  };

  const goToday = () => {
    const today = new Date();
    setCurrentDate(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedDay(today.getDate());
  };

  // Admin Schedule Meeting Handler
  const handleScheduleMeeting = async (e) => {
    e.preventDefault();
    if (!meetingTitle.trim()) {
      notify("Please provide a meeting title");
      return;
    }

    setSubmitting(true);
    const parsed = parseEventDate(meetingDate);
    const mY = parsed ? parsed.year : year;
    const mM = parsed ? parsed.month : month;
    const mD = parsed ? parsed.day : selectedDay;

    const timeFormatted = `${meetingFromTime} – ${meetingToTime}`;
    const bodyContent = `Society Meeting Details:\nDate: ${meetingDate}\nTime: ${timeFormatted}\nVenue: ${meetingVenue}\n\nAgenda:\n${meetingAgenda || "General community updates & resident discussion"}`;

    try {
      // 1. Post to backend notices so every resident sees it in database & mobile app
      const doc = await apiRequest("/notices", {
        method: "POST",
        body: JSON.stringify({
          type: "Meeting",
          title: meetingTitle,
          body: bodyContent,
          category: "Community",
          audience: meetingAudience,
          pinned: true,
        }),
      });

      if (doc) {
        setNotices((prev) => [doc, ...prev]);
      }
    } catch (err) {
      console.warn("Backend notice sync fallback:", err.message);
    }

    // 2. Register as a persistent society calendar meeting
    const newMeetingEvent = {
      id: `mtg-${Date.now()}`,
      type: "meeting",
      isRealEvent: true,
      title: meetingTitle,
      subtitle: `📍 ${meetingVenue}`,
      time: timeFormatted,
      category: "Society Meetings",
      color: "blue",
      year: mY,
      month: mM,
      day: mD,
      status: "Scheduled",
      venue: meetingVenue,
      agenda: meetingAgenda || "General community discussion",
      audience: meetingAudience,
    };

    const updated = [newMeetingEvent, ...customMeetings];
    setCustomMeetings(updated);
    try {
      localStorage.setItem("smartSocietyCalendarEvents", JSON.stringify(updated));
    } catch {}

    // Navigate calendar view to that meeting's month & day
    setCurrentDate(new Date(mY, mM, 1));
    setSelectedDay(mD);
    setShowMeetingModal(false);
    setMeetingTitle("");
    setMeetingAgenda("");
    setSubmitting(false);
    notify(`🎉 Society Meeting "${meetingTitle}" scheduled for ${mD} ${monthNames[mM]} (${timeFormatted})!`);
  };

  // Admin / Resident Cancel Facility Booking
  const handleCancelBooking = async (booking) => {
    if (!window.confirm(`Are you sure you want to cancel the booking for "${booking.facilityName || booking.title}" on ${booking.day} ${monthNames[month]}?`)) {
      return;
    }
    try {
      await apiRequest(`/facilities/bookings/${booking.raw?.id || booking.id}/cancel`, {
        method: "PATCH",
      });
      setBookings((prev) =>
        prev.map((b) => (b.id === (booking.raw?.id || booking.id) ? { ...b, status: "Cancelled" } : b))
      );
      setSelectedEvent(null);
      notify("Facility booking has been cancelled.");
    } catch (err) {
      notify(err.message || "Failed to cancel booking");
    }
  };

  // Admin Approve Facility Booking
  const handleApproveBooking = async (booking) => {
    try {
      await apiRequest(`/facilities/bookings/${booking.raw?.id || booking.id}/approve`, {
        method: "PATCH",
      });
      setBookings((prev) =>
        prev.map((b) => (b.id === (booking.raw?.id || booking.id) ? { ...b, status: "Confirmed" } : b))
      );
      if (selectedEvent) {
        setSelectedEvent({ ...selectedEvent, status: "Confirmed", color: "green" });
      }
      notify(`Booking for ${booking.title} has been APPROVED!`);
    } catch (err) {
      notify(err.message || "Failed to approve booking");
    }
  };

  // Admin Reject Facility Booking
  const handleRejectBooking = async (booking) => {
    const reason = window.prompt("Reason for rejecting booking (optional):", "Slot unavailable / society maintenance");
    if (reason === null) return;
    try {
      await apiRequest(`/facilities/bookings/${booking.raw?.id || booking.id}/reject`, {
        method: "PATCH",
        body: JSON.stringify({ reason }),
      });
      setBookings((prev) =>
        prev.map((b) => (b.id === (booking.raw?.id || booking.id) ? { ...b, status: "Rejected" } : b))
      );
      setSelectedEvent(null);
      notify(`Booking for ${booking.title} marked as Rejected.`);
    } catch (err) {
      notify(err.message || "Failed to reject booking");
    }
  };

  // Delete / Cancel Meeting (Admin)
  const handleDeleteMeeting = async (meeting) => {
    if (!window.confirm(`Are you sure you want to cancel and remove meeting "${meeting.title}"?`)) return;
    const updated = customMeetings.filter((c) => c.id !== meeting.id);
    setCustomMeetings(updated);
    try {
      localStorage.setItem("smartSocietyCalendarEvents", JSON.stringify(updated));
    } catch {}

    if (meeting.raw?.id) {
      apiRequest(`/notices/${meeting.raw.id}`, { method: "DELETE" }).catch(() => {});
      setNotices((prev) => prev.filter((n) => n.id !== meeting.raw.id));
    }

    setSelectedEvent(null);
    notify("Meeting removed from society calendar.");
  };

  // Build the 7-day grid cells
  const dayCells = () => {
    const cells = [];
    const previousMonthDays = new Date(year, month, 0).getDate();

    // Previous month filler cells
    for (let index = 0; index < firstDay; index += 1) {
      const prevDayNum = previousMonthDays - firstDay + index + 1;
      cells.push(
        <div className="cal-cell cal-cell-muted" key={`prev-${index}`}>
          <span className="cal-cell-num muted-num">{prevDayNum}</span>
        </div>
      );
    }

    // Days in current active month
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dayEvts = currentMonthEvents.filter((event) => event.day === day);
      const isSelected = selectedDay === day;
      const isToday =
        new Date().getDate() === day &&
        new Date().getMonth() === month &&
        new Date().getFullYear() === year;

      cells.push(
        <button
          type="button"
          className={`cal-cell ${isSelected ? "cal-selected" : ""} ${isToday ? "cal-today" : ""}`}
          key={day}
          onClick={() => setSelectedDay(day)}
        >
          <div className="cal-cell-header">
            <span className={`cal-cell-num ${isToday ? "num-today" : ""} ${isSelected ? "num-selected" : ""}`}>
              {day}
            </span>
            {dayEvts.length > 0 && <span className="cal-dot-indicator" />}
          </div>

          <div className="cal-cell-events">
            {dayEvts.slice(0, 2).map((event) => (
              <span
                className={`cal-event-pill pill-${event.color}`}
                key={event.id}
                title={`${event.title} (${event.time})`}
              >
                {event.category === "Facility Bookings"
                  ? (event.status === "Pending" ? "⏳ " : "🏸 ")
                  : event.category === "Society Meetings"
                  ? "👥 "
                  : "📢 "}
                {event.title}
              </span>
            ))}
            {dayEvts.length > 2 && (
              <span className="cal-more-tag">+{dayEvts.length - 2} more</span>
            )}
          </div>
        </button>
      );
    }

    return cells;
  };

  return (
    <div className="cal-container">
      {notice && (
        <div className="cal-toast" role="status">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {/* Top Header */}
      <header className="cal-top-header">
        <div className="cal-title-section">
          <div className="cal-title-icon">
            <CalendarDays size={24} />
          </div>
          <div>
            <h1>Society Calendar</h1>
            <p>Live schedule of society meetings, facility bookings &amp; activities.</p>
          </div>
        </div>

        <div className="cal-header-actions">
          {/* Schedule Meeting - Accessible ONLY to Admin */}
          {isAdmin && (
            <button
              type="button"
              className="cal-btn-primary"
              onClick={() => {
                setMeetingDate(
                  `${year}-${String(month + 1).padStart(2, "0")}-${String(selectedDay).padStart(2, "0")}`
                );
                setShowMeetingModal(true);
              }}
            >
              <Users size={16} /> Schedule Meeting
            </button>
          )}

          {/* Book Facility Button - Accessible to all residents & admin */}
          <Link to="/facilities" className="cal-btn-secondary">
            <Dumbbell size={16} /> Book Facility
          </Link>
        </div>
      </header>

      {/* Main Grid & Details Section */}
      <div className="cal-main-layout">
        {/* Left / Top: Month Calendar Grid */}
        <div className="cal-grid-card">
          {/* Month Pagination & Controls */}
          <div className="cal-month-nav">
            <div className="cal-nav-buttons">
              <button
                type="button"
                className="cal-arrow-btn"
                onClick={() => changeMonth(-1)}
                aria-label="Previous month"
              >
                <ChevronLeft size={18} />
              </button>
              <h2 className="cal-month-title">
                {monthNames[month]} {year}
              </h2>
              <button
                type="button"
                className="cal-arrow-btn"
                onClick={() => changeMonth(1)}
                aria-label="Next month"
              >
                <ChevronRight size={18} />
              </button>
            </div>

            <div className="cal-nav-quick">
              <button type="button" className="cal-today-btn" onClick={goToday}>
                Today
              </button>
              <span className="cal-event-counter">
                {currentMonthEvents.length} scheduled event{currentMonthEvents.length === 1 ? "" : "s"}
              </span>
            </div>
          </div>

          {/* Category Filter Chips */}
          <div className="cal-filter-bar">
            {categories.map(({ name, color, icon: Icon }) => (
              <button
                type="button"
                key={name}
                className={`cal-filter-chip ${category === name ? `active chip-${color}` : ""}`}
                onClick={() => setCategory(name)}
              >
                <Icon size={13} />
                <span>{name}</span>
              </button>
            ))}
          </div>

          {/* Weekday Column Headers */}
          <div className="cal-weekdays-grid">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <span key={day} className="cal-weekday-label">
                {day}
              </span>
            ))}
          </div>

          {/* Calendar 7-Column Grid */}
          <div className="cal-days-grid">{dayCells()}</div>
        </div>

        {/* Right / Bottom: Selected Day's Events & Details */}
        <div className="cal-day-card">
          <div className="cal-day-head">
            <div>
              <h3>
                Events on {selectedDay} {monthNames[month]} {year}
              </h3>
              <p>
                {selectedDayEvents.length} scheduled event{selectedDayEvents.length === 1 ? "" : "s"}
              </p>
            </div>

            {isAdmin && (
              <button
                type="button"
                className="cal-btn-mini"
                onClick={() => {
                  setMeetingDate(
                    `${year}-${String(month + 1).padStart(2, "0")}-${String(selectedDay).padStart(2, "0")}`
                  );
                  setShowMeetingModal(true);
                }}
              >
                <Plus size={13} /> Meeting
              </button>
            )}
          </div>

          {/* List of events on this selected day */}
          <div className="cal-day-event-list">
            {selectedDayEvents.map((evt) => {
              const isBooking = evt.type === "booking";
              const isMeeting = evt.type === "meeting";
              const isPending = evt.status === "Pending";
              const canCancelBooking =
                isBooking &&
                (isAdmin || (user?.flat && evt.flat && user.flat.toUpperCase() === evt.flat.toUpperCase()));

              return (
                <div
                  key={evt.id}
                  className={`cal-event-item item-${evt.color}`}
                  onClick={() => setSelectedEvent(evt)}
                >
                  <div className="cal-item-left">
                    <div className={`cal-item-icon bg-${evt.color}`}>
                      {isBooking ? (
                        <Dumbbell size={16} />
                      ) : isMeeting ? (
                        <Users size={16} />
                      ) : (
                        <Bell size={16} />
                      )}
                    </div>
                    <div className="cal-item-info">
                      <div className="cal-item-title-row">
                        <strong>{evt.title}</strong>
                        {isPending ? (
                          <span className="cal-badge-pending">⏳ Pending Approval</span>
                        ) : evt.status === "Confirmed" ? (
                          <span className="cal-badge-confirmed">✅ Confirmed</span>
                        ) : (
                          <span className="cal-badge-active">{evt.status}</span>
                        )}
                      </div>
                      <span className="cal-item-time">
                        <Clock3 size={12} /> {evt.time}
                      </span>
                      {evt.subtitle && <small className="cal-item-sub">{evt.subtitle}</small>}
                      {evt.fee && <small className="cal-item-fee">Fee: {evt.fee}</small>}
                    </div>
                  </div>

                  <div className="cal-item-actions" onClick={(e) => e.stopPropagation()}>
                    {/* Admin Approval Quick Action for Pending Bookings */}
                    {isAdmin && isBooking && isPending && (
                      <div className="cal-inline-approval">
                        <button
                          type="button"
                          className="cal-btn-approve-sm"
                          onClick={() => handleApproveBooking(evt)}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="cal-btn-reject-sm"
                          onClick={() => handleRejectBooking(evt)}
                        >
                          Reject
                        </button>
                      </div>
                    )}

                    {canCancelBooking && !isPending && (
                      <button
                        type="button"
                        className="cal-btn-text-cancel"
                        onClick={() => handleCancelBooking(evt)}
                      >
                        Cancel
                      </button>
                    )}

                    {isAdmin && isMeeting && (
                      <button
                        type="button"
                        className="cal-btn-text-danger"
                        onClick={() => handleDeleteMeeting(evt)}
                        title="Remove Meeting"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Empty State */}
            {selectedDayEvents.length === 0 && (
              <div className="cal-empty-state">
                <CalendarDays size={36} className="cal-empty-icon" />
                <h4>No Events or Bookings</h4>
                <p>
                  There are no facility reservations or meetings scheduled for {selectedDay}{" "}
                  {monthNames[month]}.
                </p>
                <div className="cal-empty-cta">
                  {isAdmin && (
                    <button
                      type="button"
                      className="cal-btn-primary-sm"
                      onClick={() => {
                        setMeetingDate(
                          `${year}-${String(month + 1).padStart(2, "0")}-${String(selectedDay).padStart(2, "0")}`
                        );
                        setShowMeetingModal(true);
                      }}
                    >
                      <Users size={14} /> Schedule Meeting
                    </button>
                  )}
                  <Link to="/facilities" className="cal-btn-secondary-sm">
                    <Dumbbell size={14} /> Book a Facility
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Quick Facility Amenities Promo Card */}
          <div className="cal-amenity-promo">
            <div className="cal-promo-content">
              <Dumbbell size={22} className="cal-promo-icon" />
              <div>
                <strong>Need a Facility?</strong>
                <p>Clubhouse, Badminton Court, Gym &amp; Party Lawn open for booking.</p>
              </div>
            </div>
            <Link to="/facilities" className="cal-promo-link">
              Explore &amp; Book &rarr;
            </Link>
          </div>
        </div>
      </div>

      {/* ====================================================
          ADMIN MODAL: SCHEDULE SOCIETY MEETING (When to When)
      ==================================================== */}
      {showMeetingModal && (
        <div className="cal-modal-backdrop" onClick={() => setShowMeetingModal(false)}>
          <form
            className="cal-modal-card"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleScheduleMeeting}
          >
            <div className="cal-modal-header">
              <div className="cal-modal-title-group">
                <div className="cal-modal-icon-badge">
                  <Users size={20} />
                </div>
                <div>
                  <span className="cal-modal-tag">ADMIN MANAGEMENT</span>
                  <h2 className="cal-modal-title">Schedule Society Meeting</h2>
                </div>
              </div>
              <button
                type="button"
                className="cal-modal-close"
                onClick={() => setShowMeetingModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <p className="cal-modal-desc">
              Schedule an official society meeting or AGM. It will be added to the calendar and announced to all residents.
            </p>

            <label className="cal-form-group">
              <span>Meeting Title / Subject *</span>
              <input
                required
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                placeholder="e.g. Annual General Body Meeting (AGM) 2026"
                className="cal-form-input"
              />
            </label>

            <label className="cal-form-group">
              <span>Meeting Date *</span>
              <input
                required
                type="date"
                value={meetingDate}
                onChange={(e) => setMeetingDate(e.target.value)}
                min={new Date().toISOString().slice(0, 10)}
                className="cal-form-input"
                style={{ colorScheme: "dark" }}
              />
            </label>

            {/* When to When (Start Time to End Time) */}
            <div className="cal-form-row">
              <label className="cal-form-group">
                <span>From (Start Time)</span>
                <select
                  value={meetingFromTime}
                  onChange={(e) => setMeetingFromTime(e.target.value)}
                  className="cal-form-input"
                >
                  {timeSlotOptions.map((t) => (
                    <option key={`mfrom-${t}`} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>

              <label className="cal-form-group">
                <span>To (End Time)</span>
                <select
                  value={meetingToTime}
                  onChange={(e) => setMeetingToTime(e.target.value)}
                  className="cal-form-input"
                >
                  {timeSlotOptions.map((t) => (
                    <option key={`mto-${t}`} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="cal-form-group">
              <span>Venue / Location *</span>
              <input
                required
                value={meetingVenue}
                onChange={(e) => setMeetingVenue(e.target.value)}
                placeholder="e.g. Clubhouse Main Hall / Society Office"
                className="cal-form-input"
              />
            </label>

            <label className="cal-form-group">
              <span>Target Audience</span>
              <select
                value={meetingAudience}
                onChange={(e) => setMeetingAudience(e.target.value)}
                className="cal-form-input"
              >
                <option value="All Residents">All Residents (Owners &amp; Tenants)</option>
                <option value="All Owners">Flat Owners Only</option>
                <option value="Tenants">Tenants Only</option>
              </select>
            </label>

            <label className="cal-form-group">
              <span>Meeting Agenda &amp; Discussion Points</span>
              <textarea
                rows={3}
                value={meetingAgenda}
                onChange={(e) => setMeetingAgenda(e.target.value)}
                placeholder="1. Maintenance audit review&#10;2. Security &amp; CCTV upgrades&#10;3. Upcoming festive celebrations"
                className="cal-form-input"
                style={{ height: "auto", minHeight: "80px", padding: "10px" }}
              />
            </label>

            <div className="cal-modal-actions">
              <button
                type="button"
                className="cal-btn-cancel"
                onClick={() => setShowMeetingModal(false)}
              >
                Cancel
              </button>
              <button type="submit" className="cal-btn-submit" disabled={submitting}>
                {submitting ? "Scheduling..." : "Schedule & Announce Meeting"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ====================================================
          MODAL: EVENT / BOOKING DETAILS VIEW
      ==================================================== */}
      {selectedEvent && (
        <div className="cal-modal-backdrop" onClick={() => setSelectedEvent(null)}>
          <div className="cal-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="cal-modal-header">
              <div>
                <span className={`cal-modal-tag tag-${selectedEvent.color}`}>
                  {selectedEvent.category}
                </span>
                <h2 className="cal-modal-title">{selectedEvent.title}</h2>
              </div>
              <button
                type="button"
                className="cal-modal-close"
                onClick={() => setSelectedEvent(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="cal-details-content">
              <div className="cal-detail-line">
                <CalendarDays size={15} />
                <span>
                  <strong>Date:</strong> {selectedEvent.day} {monthNames[selectedEvent.month]}{" "}
                  {selectedEvent.year}
                </span>
              </div>

              <div className="cal-detail-line">
                <Clock3 size={15} />
                <span>
                  <strong>Time Slot:</strong> {selectedEvent.time}
                </span>
              </div>

              {selectedEvent.venue && (
                <div className="cal-detail-line">
                  <MapPin size={15} />
                  <span>
                    <strong>Venue:</strong> {selectedEvent.venue}
                  </span>
                </div>
              )}

              {selectedEvent.subtitle && !selectedEvent.venue && (
                <div className="cal-detail-line">
                  <FileText size={15} />
                  <span>
                    <strong>Details:</strong> {selectedEvent.subtitle}
                  </span>
                </div>
              )}

              {selectedEvent.status && (
                <div className="cal-detail-line">
                  <ShieldCheck size={15} />
                  <span>
                    <strong>Status:</strong>{" "}
                    <span
                      style={{
                        color:
                          selectedEvent.status === "Confirmed"
                            ? "#4ade80"
                            : selectedEvent.status === "Pending"
                            ? "#fbbf24"
                            : "#38bdf8",
                        fontWeight: 600,
                      }}
                    >
                      {selectedEvent.status}
                    </span>
                  </span>
                </div>
              )}

              {selectedEvent.fee && (
                <div className="cal-detail-line">
                  <span style={{ fontSize: "14px", fontWeight: 700, color: "#38bdf8" }}>
                    Total Fee: {selectedEvent.fee}
                  </span>
                </div>
              )}

              {selectedEvent.agenda && (
                <div className="cal-agenda-box">
                  <strong>Agenda / Notes:</strong>
                  <pre>{selectedEvent.agenda}</pre>
                </div>
              )}
            </div>

            <div className="cal-modal-actions">
              {/* Approval controls for Admin if Booking is Pending */}
              {isAdmin && selectedEvent.type === "booking" && selectedEvent.status === "Pending" && (
                <button
                  type="button"
                  className="cal-btn-approve"
                  onClick={() => handleApproveBooking(selectedEvent)}
                >
                  Approve Booking
                </button>
              )}

              {/* Cancel Facility Booking if Owner or Admin */}
              {selectedEvent.type === "booking" && (isAdmin || user?.flat === selectedEvent.flat) && (
                <button
                  type="button"
                  className="cal-btn-danger"
                  onClick={() => handleCancelBooking(selectedEvent)}
                >
                  Cancel Booking
                </button>
              )}

              {/* Remove Meeting (Admin only) */}
              {isAdmin && selectedEvent.type === "meeting" && (
                <button
                  type="button"
                  className="cal-btn-danger"
                  onClick={() => handleDeleteMeeting(selectedEvent)}
                >
                  <Trash2 size={14} /> Remove Meeting
                </button>
              )}

              <button
                type="button"
                className="cal-btn-cancel"
                onClick={() => setSelectedEvent(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
