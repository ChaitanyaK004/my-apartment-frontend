import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BellRing, Megaphone, ShieldCheck, Wrench } from "lucide-react";
import { apiRequest } from "../../services/api";
import { useNotifications } from "../../context/notifications";
import { ROLES } from "../../config/access";
import AnnounceForm from "../common/AnnounceForm";
import { Badge, Toast } from "../common/Ops";
import useToast from "../../utils/useToast";

// Live security + maintenance overview on the dashboard, different for each role.
export default function OperationsPanel({ user }) {
  const role = user?.role;
  const { unread, items } = useNotifications();
  const [security, setSecurity] = useState(null);
  const [maintenance, setMaintenance] = useState(null);
  const [latest, setLatest] = useState([]);
  const [showAnnounce, setShowAnnounce] = useState(false);
  const [toast, notify] = useToast();
  const seeSecurity = role !== ROLES.MAINTENANCE;
  const seeMaintenance = role !== ROLES.GUARD;

  useEffect(() => {
    let on = true;
    if (seeSecurity) apiRequest("/security/summary").then((d) => on && setSecurity(d)).catch(() => {});
    if (seeMaintenance) {
      apiRequest("/maintenance/summary").then((d) => on && setMaintenance(d)).catch(() => {});
      apiRequest("/maintenance/requests").then((d) => on && setLatest(d.filter((r) => r.status !== "Completed").slice(0, 3))).catch(() => {});
    }
    return () => { on = false; };
  }, [seeSecurity, seeMaintenance, unread]); // refresh when a new notification arrives

  const by = maintenance?.byStatus || {};
  return <section className="ops-dashboard">
    <Toast toast={toast} />
    {seeSecurity && <Link to="/security" className="ops-dash-card security">
      <header><span><ShieldCheck size={18} /></span><h3>Security</h3><ArrowRight size={15} /></header>
      <div className="ops-dash-nums">
        <div><b>{security ? `${security.onDuty}/${security.totalStaff}` : "–"}</b><small>Guards on duty</small></div>
        <div><b>{security?.pendingVisitors ?? "–"}</b><small>{role === ROLES.RESIDENT ? "Visitors to approve" : "Pending visitors"}</small></div>
        <div><b>{security?.visitorsInside ?? "–"}</b><small>Visitors inside</small></div>
        <div><b>{security?.openIncidents ?? "–"}</b><small>{role === ROLES.RESIDENT ? "My open reports" : "Open incidents"}</small></div>
      </div>
    </Link>}
    {seeMaintenance && <Link to="/maintenance" className="ops-dash-card maintenance">
      <header><span><Wrench size={18} /></span><h3>{role === ROLES.RESIDENT ? "My maintenance" : role === ROLES.MAINTENANCE ? "My tasks" : "Maintenance"}</h3><ArrowRight size={15} /></header>
      <div className="ops-dash-nums">
        <div><b>{by.Pending ?? "–"}</b><small>Pending</small></div>
        <div><b>{by.Assigned ?? "–"}</b><small>Assigned</small></div>
        <div><b>{by["In Progress"] ?? "–"}</b><small>In progress</small></div>
        <div><b>{maintenance?.highOpen ?? "–"}</b><small>High priority open</small></div>
      </div>
      {latest.length > 0 && <ul>{latest.map((r) => <li key={r.id}><span>{r.title}<small>{r.id} · {r.flat}</small></span><Badge value={r.status} /></li>)}</ul>}
    </Link>}
    <div className="ops-dash-card notices">
      <header><span><BellRing size={18} /></span><h3>Notifications</h3><Link to="/notifications" aria-label="Open notifications"><ArrowRight size={15} /></Link></header>
      <div className="ops-dash-nums single"><div><b>{unread}</b><small>Unread</small></div></div>
      {items[0] && <p className="ops-dash-latest"><b>{items[0].title}</b>{items[0].message}</p>}
      {role === ROLES.ADMIN && <button className="management-primary" onClick={() => setShowAnnounce(true)}><Megaphone size={15} /> Send announcement</button>}
    </div>
    {showAnnounce && <AnnounceForm onClose={() => setShowAnnounce(false)} onSent={(r) => { setShowAnnounce(false); notify(`Announcement sent to ${r.sent} resident${r.sent === 1 ? "" : "s"}.`); }} onError={(e) => notify(e.message, "error")} />}
  </section>;
}
