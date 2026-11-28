import { useMemo, useState } from "react";
import { BellRing, Check, CheckCheck, Clock3, Eye, RefreshCw, Trash2, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { TYPE_STYLE, useNotifications } from "../context/notifications";
import { fmtDateTime, timeAgo } from "../utils/image";
import "./Notifications.css";

// Filter chips -> notification "type" saved by the backend
const filters = [
  ["All"], ["Unread"], ["Maintenance", "Maintenance"], ["Visitors", "Visitor"], ["Security", "Security"],
  ["Announcements", "Announcement"], ["Complaints", "Complaint"],
];

function Notifications() {
  const navigate = useNavigate();
  const { items: notifications, unread: unreadCount, loading, error, live, refresh, markRead, markAllRead, remove, clearAll } = useNotifications();
  const [filter, setFilter] = useState("All");
  const [showConfirmClear, setShowConfirmClear] = useState(false);
  const visible = useMemo(() => {
    const type = filters.find(([label]) => label === filter)?.[1];
    return notifications.filter(item => filter === "All" || (filter === "Unread" ? !item.read : item.type === type));
  }, [notifications, filter]);

  const openNotification = (item) => { markRead(item.id); navigate(item.link || "/"); };
  const confirmClear = () => { setShowConfirmClear(true); };

  return <div className="notifications-page">
    <header className="notifications-title"><div><span>INBOX</span><h1>Notifications</h1><p>Stay informed about what is happening in your society.</p></div><div className="notifications-count"><BellRing size={18}/><strong>{unreadCount}</strong><small>unread</small></div></header>
    <div className="notifications-toolbar"><div className="notification-filters">{filters.map(([item]) => <button key={item} className={filter === item ? "active" : ""} onClick={() => setFilter(item)}>{item}{item === "Unread" && unreadCount > 0 && <b>{unreadCount}</b>}</button>)}</div><div className="notification-actions"><button onClick={refresh}><RefreshCw size={15}/> Refresh</button><button onClick={markAllRead} disabled={!unreadCount}><CheckCheck size={15}/> Mark all as read</button><button onClick={confirmClear} disabled={!notifications.length}><Trash2 size={15}/> Clear all</button></div></div>
    <section className="notification-card"><div className="notification-card-heading"><div><h2>Recent notifications</h2><p>{visible.length} notification{visible.length === 1 ? "" : "s"} {filter === "All" ? "in your inbox" : `in ${filter.toLowerCase()}`}</p></div><span><Clock3 size={14}/> {live ? "Live updates on" : "Reconnecting…"}</span></div><div className="notification-list">
      {loading && <div className="notification-empty"><BellRing size={28}/><h3>Loading notifications…</h3></div>}
      {!loading && error && <div className="notification-empty"><BellRing size={28}/><h3>Could not load notifications</h3><p>{error}</p></div>}
      {!loading && visible.map(item => { const style = TYPE_STYLE[item.type] || TYPE_STYLE.System; const Icon = style.icon; return <article className={`notification-item ${item.read ? "" : "unread"}`} key={item.id} onClick={() => openNotification(item)}><div className={`notification-icon ${style.color}`}><Icon size={18}/></div><div className="notification-copy"><div className="notification-meta"><span>{style.label}</span><time dateTime={item.createdAt} title={fmtDateTime(item.createdAt)}>{timeAgo(item.createdAt)} · {fmtDateTime(item.createdAt)}</time></div><h3>{item.title}</h3><p>{item.message}</p><div className="notification-state">{item.read ? <><Check size={13}/> Read</> : <><i/> Unread</>}{item.createdBy && <span className="notification-by">· from {item.createdBy}</span>}</div></div><div className="notification-item-actions"><button title={item.read ? "Read" : "Mark as read"} onClick={event => { event.stopPropagation(); markRead(item.id); }}>{item.read ? <Check size={15}/> : <Eye size={15}/>}</button><button title="Delete notification" onClick={event => { event.stopPropagation(); remove(item.id); }}><X size={15}/></button></div></article>; })}
      {!loading && !error && visible.length === 0 && <div className="notification-empty"><BellRing size={28}/><h3>No notifications here</h3><p>New society updates will appear in this inbox.</p></div>}
    </div></section>

    {/* In-App Centered Clear All Notifications Confirmation Modal */}
    {showConfirmClear && (
      <div
        className="management-modal-backdrop"
        style={{ zIndex: 99999 }}
        onClick={() => setShowConfirmClear(false)}
      >
        <div
          className="management-modal"
          onClick={(e) => e.stopPropagation()}
          style={{ maxWidth: "420px", textAlign: "center" }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "rgba(239, 68, 68, 0.15)", display: "flex", alignItems: "center", justifyContent: "center", color: "#ef4444" }}>
                <Trash2 size={18} />
              </div>
              <h2 style={{ fontSize: "16px", margin: 0, color: "#f87171" }}>Clear All Notifications</h2>
            </div>
            <button type="button" onClick={() => setShowConfirmClear(false)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer" }}>
              <X size={18} />
            </button>
          </div>

          <div style={{ margin: "20px 0", color: "#cbd5e1", fontSize: "13px", lineHeight: "1.5" }}>
            <p>Are you sure you want to delete all notifications from your inbox?</p>
            <p style={{ color: "#94a3b8", fontSize: "12px", marginTop: "6px" }}>This action cannot be undone.</p>
          </div>

          <footer style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "16px" }}>
            <button
              type="button"
              onClick={() => setShowConfirmClear(false)}
              style={{ padding: "8px 16px", borderRadius: "8px", border: "1px solid #334155", background: "#1e293b", color: "#f1f5f9", cursor: "pointer", fontSize: "13px" }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => { setShowConfirmClear(false); clearAll(); }}
              style={{ padding: "8px 16px", borderRadius: "8px", border: "none", background: "#dc2626", color: "#fff", cursor: "pointer", fontSize: "13px", fontWeight: "600" }}
            >
              Clear All
            </button>
          </footer>
        </div>
      </div>
    )}
  </div>;
}

export default Notifications;
