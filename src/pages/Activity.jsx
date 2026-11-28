import { useEffect, useMemo, useState } from "react";
import {
  BadgeIndianRupee,
  BellRing,
  CarFront,
  CheckCircle2,
  CircleUserRound,
  Dumbbell,
  FileWarning,
  Filter,
  Megaphone,
  UsersRound,
  Wrench,
} from "lucide-react";
import { apiRequest } from "../services/api";
import { getCachedData, setCachedData } from "../services/cache";
import "./Activity.css";

const defaultActivityItems = [
  { category: "Payments", action: "Maintenance paid", detail: "Arjun Mehta paid the monthly maintenance dues", time: "Today, 10:42 AM", icon: BadgeIndianRupee, color: "payments" },
  { category: "Visitors", action: "Visitor checked in", detail: "Rohan Kapoor checked in for Flat A-1203", time: "Today, 9:18 AM", icon: UsersRound, color: "visitors" },
  { category: "Complaints", action: "Complaint resolved", detail: "The lift noise complaint in Tower B was resolved", time: "Today, 8:35 AM", icon: CheckCircle2, color: "complaints" },
  { category: "Facility Bookings", action: "Badminton court booked", detail: "Priya Patel booked Court 2 for 7:00 PM", time: "Yesterday, 6:12 PM", icon: Dumbbell, color: "facilities" },
  { category: "Notices", action: "New notice published", detail: "Scheduled Water Supply Maintenance was published", time: "Yesterday, 3:40 PM", icon: Megaphone, color: "notices" },
  { category: "Parking", action: "Vehicle registered", detail: "A new vehicle was registered for Flat C-502", time: "Yesterday, 1:26 PM", icon: CarFront, color: "parking" },
  { category: "Payments", action: "Bill generated", detail: "July 2026 maintenance invoice generated for Flat A-1203", time: "Yesterday, 11:08 AM", icon: BadgeIndianRupee, color: "payments" },
  { category: "Complaints", action: "Complaint raised", detail: "Water seepage reported in the basement parking", time: "2 days ago", icon: FileWarning, color: "complaints" },
  { category: "Visitors", action: "Visitor checked out", detail: "A visitor checked out from the main gate", time: "2 days ago", icon: CircleUserRound, color: "visitors" },
  { category: "Facility Bookings", action: "Booking approved", detail: "Gym booking approved for Sneha Pillai", time: "3 days ago", icon: Dumbbell, color: "facilities" },
  { category: "Notices", action: "Notice updated", detail: "New Visitor Entry Guidelines was updated", time: "4 days ago", icon: BellRing, color: "notices" },
  { category: "Parking", action: "Parking slot assigned", detail: "Slot P-38 assigned to Flat D-204", time: "5 days ago", icon: CarFront, color: "parking" },
];

const categories = ["All Activity", "Payments", "Complaints", "Facility Bookings", "Visitors", "Notices", "Parking"];

function formatActivityTime(dateStr) {
  if (!dateStr) return "Recently";
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = now - d;
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours < 1) return "Just now";
  if (diffHours < 24) return `Today, ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  if (diffHours < 48) return `Yesterday, ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default function Activity() {
  const [category, setCategory] = useState("All Activity");
  const [liveItems, setLiveItems] = useState(() => getCachedData("activity_raw_notifs", []));

  useEffect(() => {
    apiRequest("/notifications?limit=30")
      .then((data) => {
        const notifs = data?.items || (Array.isArray(data) ? data : []);
        if (notifs.length > 0) {
          setLiveItems(notifs);
          setCachedData("activity_raw_notifs", notifs);
        }
      })
      .catch(() => {});
  }, []);

  const mappedLiveItems = useMemo(() => {
    return (liveItems || []).map((n) => {
      let cat = "Notices";
      let icon = Megaphone;
      let color = "notices";

      if (n.type === "Visitor") {
        cat = "Visitors";
        icon = UsersRound;
        color = "visitors";
      } else if (n.type === "Complaint" || n.type === "Maintenance") {
        cat = "Complaints";
        icon = Wrench;
        color = "complaints";
      } else if (n.type === "System" && (n.title || "").toLowerCase().includes("facility")) {
        cat = "Facility Bookings";
        icon = Dumbbell;
        color = "facilities";
      } else if (n.type === "System" && (n.title || "").toLowerCase().includes("maintenance due")) {
        cat = "Payments";
        icon = BadgeIndianRupee;
        color = "payments";
      } else if (n.type === "Security") {
        cat = "Visitors";
        icon = CircleUserRound;
        color = "visitors";
      }

      return {
        category: cat,
        action: n.title,
        detail: n.message,
        time: formatActivityTime(n.createdAt),
        icon,
        color,
      };
    });
  }, [liveItems]);

  const allItems = mappedLiveItems.length > 0 ? mappedLiveItems : defaultActivityItems;

  const visibleItems = useMemo(
    () => (category === "All Activity" ? allItems : allItems.filter((item) => item.category === category)),
    [allItems, category]
  );

  return (
    <div className="activity-page">
      <header className="activity-page-title">
        <div>
          <span>COMMUNITY LOG</span>
          <h1>Activity</h1>
          <p>Real-time chronological timeline of society and system actions.</p>
        </div>
        <div className="activity-title-mark">
          <Filter size={18} />
          <b>{allItems.length}</b>
          <small>recent updates</small>
        </div>
      </header>

      <div className="activity-category-bar" role="group" aria-label="Filter activity by category">
        {categories.map((item) => (
          <button
            key={item}
            className={category === item ? "active" : ""}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <section className="activity-feed-section">
        <div className="activity-feed-heading">
          <div>
            <h2>{category}</h2>
            <p>Chronological timeline of verified events</p>
          </div>
          <span>{visibleItems.length} updates</span>
        </div>

        <div className="activity-feed">
          {visibleItems.map((item, index) => {
            const Icon = item.icon;
            return (
              <article className="activity-feed-item" key={`${item.action}-${index}`}>
                <div className={`activity-feed-icon ${item.color}`}>
                  <Icon size={17} />
                </div>
                <div className="activity-feed-line" />
                <div className="activity-feed-copy">
                  <div>
                    <span className={`activity-category ${item.color}`}>{item.category}</span>
                    <time>{item.time}</time>
                  </div>
                  <h3>{item.action}</h3>
                  <p>{item.detail}</p>
                </div>
                {index === 0 && <span className="activity-latest">Latest</span>}
              </article>
            );
          })}
        </div>

        {visibleItems.length === 0 && (
          <div className="activity-empty">No activity in this category yet.</div>
        )}
      </section>
    </div>
  );
}
