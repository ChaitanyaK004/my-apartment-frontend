import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Ban, CheckCircle2, Clock3, Eye, LogIn, LogOut, Megaphone, Pencil, Phone, Plus, RefreshCw, ShieldAlert, ShieldCheck, Trash2, UserCheck, UserRoundCheck, Users } from "lucide-react";
import { apiRequest } from "../services/api";
import { getCachedData, setCachedData } from "../services/cache";
import useSubmit from "../utils/useSubmit";
import AnnounceForm from "../components/common/AnnounceForm";
import { fmtDateTime, localInputValue, resizeImage } from "../utils/image";
import useToast from "../utils/useToast";
import Modal from "../components/common/Modal";
import { Avatar, Badge, Empty, Field, SearchBox, Select, Stat, Tabs, Toast } from "../components/common/Ops";
import { ROLES } from "../config/access";
import { useNotifications } from "../context/notifications";
import { broadcastEmergencySos, resolveSocietyEmergency } from "../utils/emergencySync";
import { formatPhone10, formatVehicleNumber, isValidPhone10, isValidVehicleNumber } from "../utils/validation";
import "./ManagementPages.css";

const SHIFTS = ["Morning", "Evening", "Night", "General"];
const DUTY = ["On Duty", "Off Duty", "On Break", "On Leave"];
const VISITOR_STATUS = ["Pending", "Approved", "Rejected", "Checked In", "Checked Out"];
const PURPOSES = ["Personal Visit", "Delivery", "Service Provider"];
const INCIDENT_TYPES = ["Suspicious Activity", "Theft", "Trespassing", "Fire / Safety", "Vehicle", "Emergency", "Other"];
const INCIDENT_STATUS = ["Open", "Investigating", "Resolved"];
const SHIFT_TIMES = { Morning: ["06:00", "14:00"], Evening: ["14:00", "22:00"], Night: ["22:00", "06:00"], General: ["09:00", "18:00"] };

export default function Security({ user }) {
  const role = user?.role;
  const isAdmin = role === ROLES.ADMIN;
  const isGuard = role === ROLES.GUARD;
  const isResident = role === ROLES.RESIDENT;
  const canRunGate = isAdmin || isGuard;
  const { triggerSos, activeEmergency, openSocietyEmergency, refresh: refreshNotifications } = useNotifications() || {};

  const [tab, setTab] = useState(isAdmin ? "staff" : "visitors");
  const [toast, notify] = useToast();
  const [summary, setSummary] = useState(() => getCachedData("sec_summary", null));
  const [staff, setStaff] = useState(() => getCachedData("sec_staff", []));
  const [visitors, setVisitors] = useState(() => getCachedData("sec_visitors", []));
  const [incidents, setIncidents] = useState(() => getCachedData("sec_incidents", []));
  const openEmergencyIncident =
    incidents.find((i) => i.type === "Emergency" && i.status !== "Resolved") ||
    openSocietyEmergency ||
    activeEmergency;
  const [loading, setLoading] = useState(
    () => !getCachedData("sec_staff", []).length && !getCachedData("sec_visitors", []).length
  );
  const [loadError, setLoadError] = useState("");
  const [modal, setModal] = useState(null); // { kind, item }
  const [deleteVisitorTarget, setDeleteVisitorTarget] = useState(null);
  const [deleteStaffTarget, setDeleteStaffTarget] = useState(null);
  const [deleteIncidentTarget, setDeleteIncidentTarget] = useState(null);
  const [emergencyConfirmTarget, setEmergencyConfirmTarget] = useState(false);
  const [resolveEmergencyTarget, setResolveEmergencyTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // filters
  const [staffQ, setStaffQ] = useState(""); const [shiftF, setShiftF] = useState("All Shifts"); const [dutyF, setDutyF] = useState("All Status");
  const [visQ, setVisQ] = useState(""); const [visF, setVisF] = useState("All Status"); const [visDay, setVisDay] = useState("All Dates");
  const [incQ, setIncQ] = useState(""); const [incF, setIncF] = useState("All Status"); const [sevF, setSevF] = useState("All Severity");

  const fail = useCallback((err) => notify(err.message === "Failed to fetch" ? "Cannot reach the server. Is the backend running?" : err.message, "error"), [notify]);

  const load = useCallback((isManual = false) => {
    const reqOpts = isManual ? { noCache: true } : {};
    return Promise.all([
      apiRequest("/security/summary", reqOpts),
      apiRequest("/security/staff", reqOpts),
      apiRequest("/visitors", reqOpts),
      apiRequest("/security/incidents", reqOpts),
    ])
      .then(([s, st, v, i]) => {
        setSummary(s);
        setStaff(st);
        setVisitors(v);
        setIncidents(i);
        setCachedData("sec_summary", s);
        setCachedData("sec_staff", st);
        setCachedData("sec_visitors", v);
        setCachedData("sec_incidents", i);
        setLoadError("");
        if (isManual) {
          notify("Live security status & desk data refreshed!");
        }
      })
      .catch((err) => {
        const msg = err.message === "Failed to fetch"
          ? "Cannot reach the server. Start the backend and press Refresh."
          : err.message || "Cannot reach server";
        setLoadError(msg);
        if (isManual) {
          notify(msg, "error");
        }
      })
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  }, [notify]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const syncEvents = () => load(false);
    const syncVisitors = () => {
      apiRequest("/visitors", { noCache: true })
        .then((v) => {
          if (Array.isArray(v)) {
            setVisitors(v);
            setCachedData("sec_visitors", v);
          }
        })
        .catch(() => {});
      apiRequest("/security/summary", { noCache: true })
        .then((s) => {
          if (s) {
            setSummary(s);
            setCachedData("sec_summary", s);
          }
        })
        .catch(() => {});
    };
    window.addEventListener("emergency:resolved", syncEvents);
    window.addEventListener("emergency:broadcasted", syncEvents);
    window.addEventListener("visitors:updated", syncVisitors);
    return () => {
      window.removeEventListener("emergency:resolved", syncEvents);
      window.removeEventListener("emergency:broadcasted", syncEvents);
      window.removeEventListener("visitors:updated", syncVisitors);
    };
  }, [load]);

  const handleRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    load(true);
  };

  const refreshSummary = () => apiRequest("/security/summary").then(setSummary).catch(() => {});
  const upsert = (setter) => (item) => setter((list) => list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list]);
  const putStaff = upsert(setStaff), putVisitor = upsert(setVisitors), putIncident = upsert(setIncidents);

  /* ------------------------------- filtering ------------------------------ */
  const shownStaff = useMemo(() => staff.filter((s) => `${s.name} ${s.id} ${s.phone} ${s.post}`.toLowerCase().includes(staffQ.toLowerCase()) && (shiftF === "All Shifts" || s.shift === shiftF) && (dutyF === "All Status" || s.dutyStatus === dutyF)), [staff, staffQ, shiftF, dutyF]);
  const shownVisitors = useMemo(() => {
    const today = new Date().toDateString();
    return visitors.filter((v) => `${v.name} ${v.id} ${v.flat} ${v.resident} ${v.phone}`.toLowerCase().includes(visQ.toLowerCase()) && (visF === "All Status" || v.status === visF) && (visDay === "All Dates" || new Date(v.visitTime).toDateString() === today));
  }, [visitors, visQ, visF, visDay]);
  const shownIncidents = useMemo(() => incidents.filter((i) => `${i.title} ${i.id} ${i.location} ${i.description}`.toLowerCase().includes(incQ.toLowerCase()) && (incF === "All Status" || i.status === incF) && (sevF === "All Severity" || i.severity === sevF)), [incidents, incQ, incF, sevF]);
  const desk = staff.find((s) => s.dutyStatus === "On Duty") || staff[0];

  /* -------------------------------- actions ------------------------------- */
  const visitorStatus = async (v, status) => {
    try {
      putVisitor(await apiRequest(`/visitors/${v.id}`, { method: "PATCH", body: JSON.stringify({ status }) }));
      notify(`${v.name}: ${status}.`); refreshSummary();
    } catch (err) { fail(err); }
  };
  const deleteVisitor = (v) => {
    setDeleteVisitorTarget(v);
  };
  const confirmDeleteVisitor = async () => {
    if (!deleteVisitorTarget) return;
    const v = deleteVisitorTarget;
    setActionLoading(true);
    try { await apiRequest(`/visitors/${v.id}`, { method: "DELETE" }); setVisitors((l) => l.filter((x) => x.id !== v.id)); notify("Visitor record deleted."); refreshSummary(); setDeleteVisitorTarget(null); } catch (err) { fail(err); } finally { setActionLoading(false); }
  };
  const setDuty = async (s, dutyStatus) => {
    try { putStaff(await apiRequest(`/security/staff/${s.id}`, { method: "PATCH", body: JSON.stringify({ dutyStatus }) })); notify(`${s.name} is now ${dutyStatus}.`); refreshSummary(); } catch (err) { fail(err); }
  };
  const deleteStaff = (s) => {
    setDeleteStaffTarget(s);
  };
  const confirmDeleteStaff = async () => {
    if (!deleteStaffTarget) return;
    const s = deleteStaffTarget;
    setActionLoading(true);
    try { await apiRequest(`/security/staff/${s.id}`, { method: "DELETE" }); setStaff((l) => l.filter((x) => x.id !== s.id)); notify("Staff member removed."); refreshSummary(); setDeleteStaffTarget(null); } catch (err) { fail(err); } finally { setActionLoading(false); }
  };
  const deleteIncident = (i) => {
    setDeleteIncidentTarget(i);
  };
  const confirmDeleteIncident = async () => {
    if (!deleteIncidentTarget) return;
    const i = deleteIncidentTarget;
    setActionLoading(true);
    try { await apiRequest(`/security/incidents/${i.id}`, { method: "DELETE" }); setIncidents((l) => l.filter((x) => x.id !== i.id)); notify("Incident deleted."); refreshSummary(); setDeleteIncidentTarget(null); } catch (err) { fail(err); } finally { setActionLoading(false); }
  };
  const emergency = () => {
    if (triggerSos) {
      triggerSos();
    } else {
      setEmergencyConfirmTarget(true);
    }
  };
  const confirmEmergency = () => {
    setActionLoading(true);
    broadcastEmergencySos({ user })
      .then((res) => {
        putIncident(res);
        notify("🚨 Emergency alert broadcast to all users!", "error");
        refreshSummary();
        refreshNotifications?.();
        setEmergencyConfirmTarget(false);
      })
      .catch(fail)
      .finally(() => setActionLoading(false));
  };
  const confirmResolveEmergency = async () => {
    if (!resolveEmergencyTarget) return;
    const i = resolveEmergencyTarget;
    setActionLoading(true);
    try {
      const updated = await resolveSocietyEmergency({ incident: i, user });
      if (updated?.id) putIncident(updated);
      setIncidents((list) =>
        list.map((x) =>
          x.type === "Emergency" && x.status !== "Resolved"
            ? { ...x, status: "Resolved", actionTaken: updated?.actionTaken || x.actionTaken }
            : x
        )
      );
      notify("Emergency resolved. All-clear broadcast sent.");
      refreshSummary();
      refreshNotifications?.();
      setResolveEmergencyTarget(null);
    } catch (e) {
      fail(e);
    } finally {
      setActionLoading(false);
    }
  };

  const tabs = [
    ["visitors", isResident ? "My Visitors" : "Visitor Log", visitors.filter((v) => v.status === "Pending").length || undefined],
    ["staff", "Security Staff", staff.length],
    ["incidents", isResident ? "My Reports" : "Incidents", incidents.filter((i) => i.status !== "Resolved").length || undefined],
  ];

  return <div className="management-page security-page ops-page">
    <Toast toast={toast} />
    <header className="management-title"><div><span>SAFETY CENTRE</span><h1>Security</h1><p>{isResident ? "See who is guarding your community, approve your visitors and report concerns." : isGuard ? "Run the gate: log visitors, check them in and out, and report incidents." : "Manage security staff and monitor all visitor and incident activity."}</p></div>
      <div className="ops-head-actions">
        {canRunGate && <button className="management-secondary" onClick={() => setModal({ kind: "announce" })}><Megaphone size={16} /> Security announcement</button>}
        {(isAdmin || isGuard) && (
          <button
            className="security-emergency"
            onClick={emergency}
            title={isAdmin ? "Broadcast Emergency SOS Alert to all users (Admin Authority)" : "Broadcast Emergency SOS Alert to all users (Security Authority)"}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "9px 16px",
              borderRadius: "10px",
              background: "linear-gradient(135deg, #ef4444, #b91c1c)",
              border: "1px solid #f87171",
              color: "#fff",
              fontWeight: 800,
              fontSize: "12px",
              letterSpacing: "0.4px",
              cursor: "pointer",
              boxShadow: "0 0 14px rgba(239, 68, 68, 0.45)",
              transition: "all 0.2s ease",
            }}
          >
            <AlertTriangle size={16} /> Trigger Emergency SOS
          </button>
        )}
      </div>
    </header>

    {openEmergencyIncident && (
      <div
        className="security-active-emergency-banner"
        style={{
          background: "linear-gradient(135deg, rgba(220, 38, 38, 0.22), rgba(153, 27, 27, 0.35))",
          border: "2px solid #ef4444",
          borderRadius: "14px",
          padding: "14px 18px",
          marginBottom: "18px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          boxShadow: "0 0 25px rgba(239, 68, 68, 0.35)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div
            style={{
              width: "42px",
              height: "42px",
              borderRadius: "50%",
              background: "#ef4444",
              display: "grid",
              placeItems: "center",
              color: "#fff",
              flexShrink: 0,
              boxShadow: "0 0 15px rgba(239, 68, 68, 0.8)",
            }}
          >
            <AlertTriangle size={22} />
          </div>
          <div>
            <strong style={{ color: "#fee2e2", fontSize: "14px", display: "block" }}>
              🚨 ACTIVE EMERGENCY: {openEmergencyIncident.title || "Society SOS Alert"}
            </strong>
            <span style={{ color: "#fca5a5", fontSize: "12px" }}>
              Location: <b>{openEmergencyIncident.location || "Premises"}</b> · {openEmergencyIncident.message || openEmergencyIncident.description || "Active emergency incident in progress."}
            </span>
          </div>
        </div>
        {(isAdmin || isGuard) && (
          <button
            onClick={() => setResolveEmergencyTarget(openEmergencyIncident)}
            style={{
              background: "linear-gradient(135deg, #10b981, #059669)",
              color: "#fff",
              border: "none",
              padding: "10px 18px",
              borderRadius: "8px",
              fontWeight: 700,
              fontSize: "13px",
              cursor: "pointer",
              whiteSpace: "nowrap",
              boxShadow: "0 0 12px rgba(16, 185, 129, 0.4)",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <CheckCircle2 size={16} /> Resolve Emergency
          </button>
        )}
      </div>
    )}

    <section className="security-hero">
      <div className="security-shield"><ShieldCheck size={43} /></div>
      <div>
        <span className="live-dot">LIVE STATUS</span>
        <h2>{summary ? summary.onDuty ? `${summary.onDuty} of ${summary.totalStaff} guards on duty right now` : "No guard is marked on duty" : "Loading security status…"}</h2>
        <p>{summary ? `${summary.visitorsInside} visitor${summary.visitorsInside === 1 ? "" : "s"} inside · ${summary.pendingVisitors} awaiting approval · ${summary.openIncidents} open incident${summary.openIncidents === 1 ? "" : "s"}` : "Fetching the latest data from the security desk."}</p>
      </div>
      <button
        className="armed"
        onClick={handleRefresh}
        disabled={refreshing}
        title="Refresh live security status & desk logs"
        style={{
          cursor: refreshing ? "wait" : "pointer",
          opacity: refreshing ? 0.75 : 1,
          transition: "all 0.2s ease",
        }}
      >
        <RefreshCw
          size={16}
          style={{
            transition: "transform 0.4s ease",
            animation: refreshing ? "securitySpin 0.75s linear infinite" : "none",
          }}
        />
        {refreshing ? "Refreshing…" : "Refresh"}
      </button>
    </section>

    <section className="security-stats">
      <Stat icon={<UserCheck />} value={summary ? `${summary.onDuty} / ${summary.totalStaff}` : "–"} label="Guards on duty" color="green" />
      <Stat icon={<LogIn />} value={summary?.visitorsInside ?? "–"} label={isResident ? "My visitors inside" : "Visitors inside"} color="blue" />
      <Stat icon={<Clock3 />} value={summary?.pendingVisitors ?? "–"} label="Awaiting approval" color="amber" />
      <Stat icon={<ShieldAlert />} value={summary?.openIncidents ?? "–"} label={isResident ? "My open reports" : "Open incidents"} color="pink" />
    </section>

    {loadError && <div className="ops-error" role="alert">{loadError} <button onClick={load}>Retry</button></div>}

    <div className="ops-tabbar"><Tabs tabs={tabs} active={tab} onChange={setTab} />
      <div className="ops-tab-actions">
        {tab === "staff" && isAdmin && <button className="management-primary" onClick={() => setModal({ kind: "staff" })}><Plus size={16} /> Add security staff</button>}
        {tab === "visitors" && <button className="management-primary" onClick={() => setModal({ kind: "visitor" })}><Plus size={16} /> {isResident ? "Pre-approve a guest" : "Log visitor entry"}</button>}
        {tab === "incidents" && <button className="management-primary" onClick={() => setModal({ kind: "incident" })}><Plus size={16} /> Report incident</button>}
      </div>
    </div>

    {/* ------------------------------ STAFF ------------------------------ */}
    {tab === "staff" && <section className="security-card ops-card">
      <div className="ops-toolbar"><SearchBox value={staffQ} onChange={setStaffQ} placeholder="Search name, ID, phone or post..." /><Select value={shiftF} onChange={setShiftF} options={["All Shifts", ...SHIFTS]} label="Shift" /><Select value={dutyF} onChange={setDutyF} options={["All Status", ...DUTY]} label="Duty status" /></div>
      {loading ? <Empty icon={<Users />} title="Loading staff…" /> : !shownStaff.length ? <Empty icon={<Users />} title="No security staff found" text={isAdmin ? "Add your first guard with the button above." : "Try another search or filter."} /> :
        <div className="ops-staff-grid">{shownStaff.map((s) => {
          const own = isGuard && s.username === user.username;
          return <article className={`ops-staff-card ${own ? "own" : ""}`} key={s.id}>
            <div className="ops-staff-top"><Avatar name={s.name} photo={s.photo} size={54} /><div><h3>{s.name}{own && <em> (you)</em>}</h3><small>{s.id} · {s.post}</small></div><Badge value={s.dutyStatus} /></div>
            <dl><div><dt>Shift</dt><dd>{s.shift} · {s.shiftStart}–{s.shiftEnd}</dd></div><div><dt>Contact</dt><dd><a href={`tel:${s.phone.replace(/\s/g, "")}`}>{s.phone}</a></dd></div><div><dt>Availability</dt><dd className={s.available ? "ok" : ""}>{s.available ? "Available now" : "Not available"}</dd></div></dl>
            <div className="ops-card-actions">
              <a className="management-secondary" href={`tel:${s.phone.replace(/\s/g, "")}`}><Phone size={14} /> Call</a>
              {(isAdmin || own) && <Select value={s.dutyStatus} onChange={(v) => setDuty(s, v)} options={DUTY} label={`Duty status for ${s.name}`} />}
              {isAdmin && <><button className="ops-icon-btn" title="Edit" onClick={() => setModal({ kind: "staff", item: s })}><Pencil size={15} /></button><button className="ops-icon-btn danger" title="Remove" onClick={() => deleteStaff(s)}><Trash2 size={15} /></button></>}
            </div>
          </article>;
        })}</div>}
    </section>}

    {/* ----------------------------- VISITORS ----------------------------- */}
    {tab === "visitors" && <section className="security-card ops-card">
      <div className="ops-toolbar"><SearchBox value={visQ} onChange={setVisQ} placeholder="Search visitor, phone, flat or entry ID..." /><Select value={visF} onChange={setVisF} options={["All Status", ...VISITOR_STATUS]} label="Visitor status" /><Select value={visDay} onChange={setVisDay} options={["All Dates", "Today"]} label="Date" /></div>
      {loading ? <Empty icon={<UserRoundCheck />} title="Loading visitors…" /> : !shownVisitors.length ? <Empty icon={<UserRoundCheck />} title="No visitor records" text={isResident ? "Pre-approve a guest so the gate can let them in faster." : "Log a visitor entry to start the register."} /> :
        <div className="ops-table-wrap"><table className="ops-table">
          <thead><tr><th>Visitor</th>{!isResident && <th>Flat / Resident</th>}<th>Purpose</th><th>Expected</th><th>Entry</th><th>Exit</th><th>Status</th><th aria-label="Actions" /></tr></thead>
          <tbody>{shownVisitors.map((v) => <tr key={v.id}>
            <td data-label="Visitor"><b>{v.name}</b><small>{v.id}{v.phone ? ` · ${v.phone}` : ""}{v.vehicle && v.vehicle !== "-" ? ` · ${v.vehicle}` : ""}</small></td>
            {!isResident && <td data-label="Flat"><b>{v.flat}</b><small>{v.resident}</small></td>}
            <td data-label="Purpose">{v.purpose}</td>
            <td data-label="Expected">{v.time}</td>
            <td data-label="Entry">{v.entryTime || "—"}</td>
            <td data-label="Exit">{v.exitTime || "—"}</td>
            <td data-label="Status"><Badge value={v.status} />{v.decidedBy && <small className="ops-sub">by {v.decidedBy}</small>}</td>
            <td className="ops-row-actions">
              {isResident && v.status === "Pending" && <><button className="ops-btn ok" onClick={() => visitorStatus(v, "Approved")}><CheckCircle2 size={14} /> Approve</button><button className="ops-btn danger" onClick={() => visitorStatus(v, "Rejected")}><Ban size={14} /> Reject</button></>}
              {canRunGate && v.status === "Pending" && <button className="ops-btn ok" onClick={() => visitorStatus(v, "Approved")}><CheckCircle2 size={14} /> Approve</button>}
              {canRunGate && ["Approved", "Pending"].includes(v.status) && <button className="ops-btn" onClick={() => visitorStatus(v, "Checked In")}><LogIn size={14} /> Check in</button>}
              {canRunGate && v.status === "Checked In" && <button className="ops-btn" onClick={() => visitorStatus(v, "Checked Out")}><LogOut size={14} /> Check out</button>}
              {canRunGate && <button className="ops-icon-btn" title="Edit entry" onClick={() => setModal({ kind: "visitor", item: v })}><Pencil size={14} /></button>}
              {isAdmin && <button className="ops-icon-btn danger" title="Delete" onClick={() => deleteVisitor(v)}><Trash2 size={14} /></button>}
            </td>
          </tr>)}</tbody>
        </table></div>}
    </section>}

    {/* ----------------------------- INCIDENTS ---------------------------- */}
    {tab === "incidents" && <section className="security-card ops-card">
      <div className="ops-toolbar"><SearchBox value={incQ} onChange={setIncQ} placeholder="Search incidents..." /><Select value={incF} onChange={setIncF} options={["All Status", ...INCIDENT_STATUS]} label="Incident status" /><Select value={sevF} onChange={setSevF} options={["All Severity", "High", "Medium", "Low"]} label="Severity" /></div>
      {loading ? <Empty icon={<ShieldAlert />} title="Loading incidents…" /> : !shownIncidents.length ? <Empty icon={<ShieldAlert />} title="No incidents" text={isResident ? "Anything you report appears here with its progress." : "Nothing matches these filters."} /> :
        <div className="ops-incident-list">{shownIncidents.map((i) => <article className={`ops-incident sev-${i.severity.toLowerCase()}`} key={i.id}>
          <div className="ops-incident-head"><div><h3>{i.title}</h3><small>{i.id} · {i.type} · {i.location}</small></div><div className="ops-badges"><Badge value={i.severity} kind="priority" /><Badge value={i.status} /></div></div>
          <p>{i.description}</p>
          {i.actionTaken && <p className="ops-action-taken"><CheckCircle2 size={14} /> {i.actionTaken}</p>}
          <footer><small>Reported by {i.reportedBy}{i.flat ? ` (${i.flat})` : ""} · {i.time}{i.resolvedAt ? ` · Resolved ${fmtDateTime(i.resolvedAt)}` : ""}</small>
            <div className="ops-row-actions">
              {canRunGate && i.type === "Emergency" && i.status !== "Resolved" && (
                <button
                  className="ops-btn"
                  style={{
                    background: "linear-gradient(105deg, #059669, #10b981)",
                    color: "#fff",
                    border: "none",
                    fontWeight: 700,
                    boxShadow: "0 0 10px rgba(16, 185, 129, 0.4)",
                  }}
                  onClick={() => setResolveEmergencyTarget(i)}
                >
                  <CheckCircle2 size={14} /> Resolve Emergency
                </button>
              )}
              {canRunGate && <button className="ops-btn" onClick={() => setModal({ kind: "incidentUpdate", item: i })}><Eye size={14} /> Update</button>}
              {isAdmin && <button className="ops-icon-btn danger" title="Delete" onClick={() => deleteIncident(i)}><Trash2 size={14} /></button>}
            </div>
          </footer>
        </article>)}</div>}
    </section>}

    {/* Existing desk contact + safety tips, now using the real on-duty guard */}
    <div className="security-layout ops-bottom">
      <section className="security-card safety-tips"><div><h2>Keep your home secure</h2><p>Small habits make a meaningful difference.</p></div><ul><li><CheckCircle2 /> Pre-approve expected visitors before they arrive.</li><li><CheckCircle2 /> Never share gate access codes outside your household.</li><li><CheckCircle2 /> Report unattended packages to the security desk.</li></ul></section>
      <aside className="security-card contact-card"><Phone size={24} /><h2>Security desk</h2><p>{desk ? `${desk.name} · ${desk.post} (${desk.dutyStatus})` : "Available 24 hours for immediate help."}</p><strong>{desk?.phone || "—"}</strong>{desk && <a className="management-primary" href={`tel:${desk.phone.replace(/\s/g, "")}`}>Call security</a>}</aside>
    </div>

    {/* Centered In-App Confirmation Modals */}
    {deleteVisitorTarget && (
      <div
        className="management-modal-backdrop"
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 99999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "rgba(3, 8, 20, 0.8)",
          backdropFilter: "blur(6px)",
          padding: "16px",
        }}
        onClick={() => !actionLoading && setDeleteVisitorTarget(null)}
      >
        <div
          className="management-modal"
          style={{
            maxWidth: "420px",
            width: "100%",
            background: "linear-gradient(145deg, #162238, #0d1726)",
            border: "1px solid #dc2626",
            borderRadius: "14px",
            padding: "22px",
            color: "#fff",
            boxShadow: "0 25px 60px rgba(0,0,0,0.7), 0 0 30px rgba(220, 38, 38, 0.2)",
            textAlign: "center",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            style={{
              width: "50px",
              height: "50px",
              borderRadius: "50%",
              background: "rgba(220, 38, 38, 0.15)",
              border: "1px solid rgba(220, 38, 38, 0.4)",
              color: "#ef4444",
              display: "grid",
              placeItems: "center",
              margin: "0 auto 14px",
            }}
          >
            <Trash2 size={24} />
          </div>
          <h3 style={{ fontSize: "17px", fontWeight: 700, margin: "0 0 8px", color: "#f8fafc" }}>
            Delete Visitor Record?
          </h3>
          <p style={{ fontSize: "12px", color: "#94a3b8", margin: "0 0 16px", lineHeight: 1.5 }}>
            Are you sure you want to delete the visitor entry for <strong>{deleteVisitorTarget.name}</strong> ({deleteVisitorTarget.unit || deleteVisitorTarget.flat || "Flat"} · {deleteVisitorTarget.phone || ""})? This action cannot be undone.
          </p>
          <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
            <button
              className="ops-btn"
              disabled={actionLoading}
              onClick={() => setDeleteVisitorTarget(null)}
              style={{ flex: 1, padding: "10px", borderRadius: "8px", background: "#1e293b", color: "#94a3b8", border: "1px solid #334155" }}
            >
              Cancel
            </button>
            <button
              className="ops-btn"
              disabled={actionLoading}
              onClick={confirmDeleteVisitor}
              style={{
                flex: 1.2,
                padding: "10px",
                borderRadius: "8px",
                background: "linear-gradient(135deg, #ef4444, #dc2626)",
                color: "#fff",
                fontWeight: 700,
                border: "none",
                boxShadow: "0 4px 12px rgba(239, 68, 68, 0.35)",
              }}
            >
              {actionLoading ? "Deleting..." : "Delete Visitor"}
            </button>
          </div>
        </div>
      </div>
    )}

    {deleteStaffTarget && (
      <div
        className="management-modal-backdrop"
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 99999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "rgba(3, 8, 20, 0.8)",
          backdropFilter: "blur(6px)",
          padding: "16px",
        }}
        onClick={() => !actionLoading && setDeleteStaffTarget(null)}
      >
        <div
          className="management-modal"
          style={{
            maxWidth: "420px",
            width: "100%",
            background: "linear-gradient(145deg, #162238, #0d1726)",
            border: "1px solid #dc2626",
            borderRadius: "14px",
            padding: "22px",
            color: "#fff",
            boxShadow: "0 25px 60px rgba(0,0,0,0.7), 0 0 30px rgba(220, 38, 38, 0.2)",
            textAlign: "center",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            style={{
              width: "50px",
              height: "50px",
              borderRadius: "50%",
              background: "rgba(220, 38, 38, 0.15)",
              border: "1px solid rgba(220, 38, 38, 0.4)",
              color: "#ef4444",
              display: "grid",
              placeItems: "center",
              margin: "0 auto 14px",
            }}
          >
            <Trash2 size={24} />
          </div>
          <h3 style={{ fontSize: "17px", fontWeight: 700, margin: "0 0 8px", color: "#f8fafc" }}>
            Remove Security Staff?
          </h3>
          <p style={{ fontSize: "12px", color: "#94a3b8", margin: "0 0 16px", lineHeight: 1.5 }}>
            Are you sure you want to remove <strong>{deleteStaffTarget.name}</strong> ({deleteStaffTarget.post || "Guard"} · Shift: {deleteStaffTarget.shift || "Morning"}) from security roster?
          </p>
          <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
            <button
              className="ops-btn"
              disabled={actionLoading}
              onClick={() => setDeleteStaffTarget(null)}
              style={{ flex: 1, padding: "10px", borderRadius: "8px", background: "#1e293b", color: "#94a3b8", border: "1px solid #334155" }}
            >
              Cancel
            </button>
            <button
              className="ops-btn"
              disabled={actionLoading}
              onClick={confirmDeleteStaff}
              style={{
                flex: 1.2,
                padding: "10px",
                borderRadius: "8px",
                background: "linear-gradient(135deg, #ef4444, #dc2626)",
                color: "#fff",
                fontWeight: 700,
                border: "none",
                boxShadow: "0 4px 12px rgba(239, 68, 68, 0.35)",
              }}
            >
              {actionLoading ? "Removing..." : "Remove Staff"}
            </button>
          </div>
        </div>
      </div>
    )}

    {deleteIncidentTarget && (
      <div
        className="management-modal-backdrop"
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 99999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "rgba(3, 8, 20, 0.8)",
          backdropFilter: "blur(6px)",
          padding: "16px",
        }}
        onClick={() => !actionLoading && setDeleteIncidentTarget(null)}
      >
        <div
          className="management-modal"
          style={{
            maxWidth: "420px",
            width: "100%",
            background: "linear-gradient(145deg, #162238, #0d1726)",
            border: "1px solid #dc2626",
            borderRadius: "14px",
            padding: "22px",
            color: "#fff",
            boxShadow: "0 25px 60px rgba(0,0,0,0.7), 0 0 30px rgba(220, 38, 38, 0.2)",
            textAlign: "center",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            style={{
              width: "50px",
              height: "50px",
              borderRadius: "50%",
              background: "rgba(220, 38, 38, 0.15)",
              border: "1px solid rgba(220, 38, 38, 0.4)",
              color: "#ef4444",
              display: "grid",
              placeItems: "center",
              margin: "0 auto 14px",
            }}
          >
            <Trash2 size={24} />
          </div>
          <h3 style={{ fontSize: "17px", fontWeight: 700, margin: "0 0 8px", color: "#f8fafc" }}>
            Delete Incident Report?
          </h3>
          <p style={{ fontSize: "12px", color: "#94a3b8", margin: "0 0 16px", lineHeight: 1.5 }}>
            Are you sure you want to delete incident report <strong>{deleteIncidentTarget.id}</strong> ({deleteIncidentTarget.title || deleteIncidentTarget.type})? This action cannot be undone.
          </p>
          <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
            <button
              className="ops-btn"
              disabled={actionLoading}
              onClick={() => setDeleteIncidentTarget(null)}
              style={{ flex: 1, padding: "10px", borderRadius: "8px", background: "#1e293b", color: "#94a3b8", border: "1px solid #334155" }}
            >
              Cancel
            </button>
            <button
              className="ops-btn"
              disabled={actionLoading}
              onClick={confirmDeleteIncident}
              style={{
                flex: 1.2,
                padding: "10px",
                borderRadius: "8px",
                background: "linear-gradient(135deg, #ef4444, #dc2626)",
                color: "#fff",
                fontWeight: 700,
                border: "none",
                boxShadow: "0 4px 12px rgba(239, 68, 68, 0.35)",
              }}
            >
              {actionLoading ? "Deleting..." : "Delete Incident"}
            </button>
          </div>
        </div>
      </div>
    )}

    {emergencyConfirmTarget && (
      <div
        className="management-modal-backdrop"
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 99999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "rgba(10, 0, 2, 0.85)",
          backdropFilter: "blur(6px)",
          padding: "16px",
        }}
        onClick={() => !actionLoading && setEmergencyConfirmTarget(false)}
      >
        <div
          className="management-modal"
          style={{
            maxWidth: "420px",
            width: "100%",
            background: "linear-gradient(145deg, #22080d, #130306)",
            border: "2px solid #ef4444",
            borderRadius: "14px",
            padding: "22px",
            color: "#fff",
            boxShadow: "0 25px 60px rgba(0,0,0,0.8), 0 0 35px rgba(239, 68, 68, 0.4)",
            textAlign: "center",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            style={{
              width: "52px",
              height: "52px",
              borderRadius: "50%",
              background: "rgba(239, 68, 68, 0.2)",
              border: "2px solid #ef4444",
              color: "#ef4444",
              display: "grid",
              placeItems: "center",
              margin: "0 auto 14px",
            }}
          >
            <AlertTriangle size={26} />
          </div>
          <h3 style={{ fontSize: "18px", fontWeight: 700, margin: "0 0 8px", color: "#fecaca" }}>
            🚨 Broadcast Emergency Alert?
          </h3>
          <p style={{ fontSize: "12px", color: "#e2e8f0", margin: "0 0 16px", lineHeight: 1.5 }}>
            This will trigger a loud emergency siren on <strong>EVERY device across the society</strong> and alert all roles immediately.
          </p>
          <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
            <button
              className="ops-btn"
              disabled={actionLoading}
              onClick={() => setEmergencyConfirmTarget(false)}
              style={{ flex: 1, padding: "10px", borderRadius: "8px", background: "#1e293b", color: "#94a3b8", border: "1px solid #334155" }}
            >
              Cancel
            </button>
            <button
              className="ops-btn"
              disabled={actionLoading}
              onClick={confirmEmergency}
              style={{
                flex: 1.5,
                padding: "10px",
                borderRadius: "8px",
                background: "linear-gradient(135deg, #ef4444, #dc2626)",
                color: "#fff",
                fontWeight: 700,
                border: "none",
                boxShadow: "0 4px 14px rgba(239, 68, 68, 0.5)",
              }}
            >
              {actionLoading ? "Broadcasting..." : "YES, BROADCAST NOW"}
            </button>
          </div>
        </div>
      </div>
    )}

    {resolveEmergencyTarget && (
      <div
        className="management-modal-backdrop"
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 99999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "rgba(3, 8, 20, 0.8)",
          backdropFilter: "blur(6px)",
          padding: "16px",
        }}
        onClick={() => !actionLoading && setResolveEmergencyTarget(null)}
      >
        <div
          className="management-modal"
          style={{
            maxWidth: "420px",
            width: "100%",
            background: "linear-gradient(145deg, #0d231e, #091714)",
            border: "1px solid #10b981",
            borderRadius: "14px",
            padding: "22px",
            color: "#fff",
            boxShadow: "0 25px 60px rgba(0,0,0,0.7), 0 0 30px rgba(16, 185, 129, 0.25)",
            textAlign: "center",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div
            style={{
              width: "50px",
              height: "50px",
              borderRadius: "50%",
              background: "rgba(16, 185, 129, 0.15)",
              border: "1px solid rgba(16, 185, 129, 0.4)",
              color: "#10b981",
              display: "grid",
              placeItems: "center",
              margin: "0 auto 14px",
            }}
          >
            <CheckCircle2 size={24} />
          </div>
          <h3 style={{ fontSize: "17px", fontWeight: 700, margin: "0 0 8px", color: "#a7f3d0" }}>
            Resolve Emergency Alert?
          </h3>
          <p style={{ fontSize: "12px", color: "#94a3b8", margin: "0 0 16px", lineHeight: 1.5 }}>
            Mark emergency <strong>{resolveEmergencyTarget.id}</strong> as resolved and broadcast an all-clear notification to all residents?
          </p>
          <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
            <button
              className="ops-btn"
              disabled={actionLoading}
              onClick={() => setResolveEmergencyTarget(null)}
              style={{ flex: 1, padding: "10px", borderRadius: "8px", background: "#1e293b", color: "#94a3b8", border: "1px solid #334155" }}
            >
              Cancel
            </button>
            <button
              className="ops-btn"
              disabled={actionLoading}
              onClick={confirmResolveEmergency}
              style={{
                flex: 1.3,
                padding: "10px",
                borderRadius: "8px",
                background: "linear-gradient(135deg, #10b981, #059669)",
                color: "#fff",
                fontWeight: 700,
                border: "none",
                boxShadow: "0 4px 12px rgba(16, 185, 129, 0.35)",
              }}
            >
              {actionLoading ? "Resolving..." : "Mark as Resolved"}
            </button>
          </div>
        </div>
      </div>
    )}

    {modal?.kind === "staff" && <StaffForm item={modal.item} onClose={() => setModal(null)} onSaved={(s) => { putStaff(s); setModal(null); notify(modal.item ? "Staff details updated." : `${s.name} added to security staff.`); refreshSummary(); }} onError={fail} />}
    {modal?.kind === "visitor" && <VisitorForm item={modal.item} isResident={isResident} onClose={() => setModal(null)} onSaved={(v) => { putVisitor(v); setModal(null); notify(modal.item ? "Visitor entry updated." : isResident ? `${v.name} is pre-approved. The gate has been notified.` : `${v.name} logged (${v.status}).`); refreshSummary(); }} onError={fail} />}
    {modal?.kind === "incident" && <IncidentForm onClose={() => setModal(null)} onSaved={(i) => { putIncident(i); setModal(null); notify("Incident reported to the security team."); refreshSummary(); }} onError={fail} />}
    {modal?.kind === "incidentUpdate" && <IncidentUpdate item={modal.item} onClose={() => setModal(null)} onSaved={(i) => { putIncident(i); setModal(null); notify(`${i.id} updated.`); refreshSummary(); }} onError={fail} />}
    {modal?.kind === "announce" && <AnnounceForm security onClose={() => setModal(null)} onSent={(r) => { setModal(null); notify(`Announcement sent to ${r.sent} resident${r.sent === 1 ? "" : "s"}.`); }} onError={fail} />}
  </div>;
}

/* ================================ forms ================================= */

function StaffForm({ item, onClose, onSaved, onError }) {
  const [photo, setPhoto] = useState(item?.photo || "");
  const [shift, setShift] = useState(item?.shift || "Morning");
  const [busy, run] = useSubmit(onError);
  const submit = (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    const body = { name: d.name, phone: d.phone, post: d.post, shift: d.shift, shiftStart: d.shiftStart, shiftEnd: d.shiftEnd, dutyStatus: d.dutyStatus, photo: photo || undefined };
    if (!item && d.username) body.login = { username: d.username, password: d.password, email: d.email };
    run(async () => onSaved(await apiRequest(item ? `/security/staff/${item.id}` : "/security/staff", { method: item ? "PATCH" : "POST", body: JSON.stringify(body) })));
  };
  const [start, end] = SHIFT_TIMES[shift];
  return <Modal title={item ? `Edit ${item.name}` : "Add security staff"} subtitle="Details are saved to the database and shown to residents." onClose={onClose} wide>
    <form className="ops-form" onSubmit={submit}>
      <div className="ops-photo-row"><Avatar name={item?.name || "New Guard"} photo={photo} size={64} /><div><Field label="Profile photo"><input type="file" accept="image/png,image/jpeg,image/webp" onChange={async (e) => { try { setPhoto(await resizeImage(e.target.files[0])); } catch (err) { onError(err); } }} /></Field>{photo && <button type="button" className="ops-link" onClick={() => setPhoto("")}>Remove photo</button>}</div></div>
      <div className="ops-grid">
        <Field label="Full name *"><input name="name" required defaultValue={item?.name} placeholder="e.g. Vikram Rao" /></Field>
        <Field label="Contact number *"><input name="phone" required defaultValue={item?.phone} placeholder="+91 98765 43210" pattern="[+0-9 \(\)\-]{7,20}" title="Digits, spaces, + ( ) - only" /></Field>
        <Field label="Post / gate"><input name="post" defaultValue={item?.post || "Main Gate"} /></Field>
        <Field label="Duty status"><select name="dutyStatus" defaultValue={item?.dutyStatus || "Off Duty"}>{DUTY.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Shift"><select name="shift" value={shift} onChange={(e) => setShift(e.target.value)}>{SHIFTS.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <div className="ops-grid two"><Field label="Starts"><input name="shiftStart" type="time" key={`s${shift}`} defaultValue={item?.shift === shift ? item.shiftStart : start} required /></Field><Field label="Ends"><input name="shiftEnd" type="time" key={`e${shift}`} defaultValue={item?.shift === shift ? item.shiftEnd : end} required /></Field></div>
      </div>
      {!item && <fieldset className="ops-fieldset"><legend>Login account (optional)</legend><p>Create a "Security Guard" login so this person can use the gate tools.</p><div className="ops-grid"><Field label="Username"><input name="username" placeholder="e.g. vikram" pattern="[A-Za-z0-9._\-]{3,30}" /></Field><Field label="Password" hint="At least 8 characters"><input name="password" type="password" minLength={8} autoComplete="new-password" /></Field><Field label="Email"><input name="email" type="email" placeholder="optional" /></Field></div></fieldset>}
      {item?.username && <p className="ops-note">Linked login: <b>{item.username}</b></p>}
      <div className="ops-form-actions"><button type="button" className="management-secondary" onClick={onClose}>Cancel</button><button className="management-primary" disabled={busy}>{busy ? "Saving…" : item ? "Save changes" : "Add staff"}</button></div>
    </form>
  </Modal>;
}

function VisitorForm({ item, isResident, onClose, onSaved, onError }) {
  const [busy, run] = useSubmit(onError);
  const [vehicle, setVehicle] = useState(() => (item?.vehicle && item.vehicle !== "-" ? formatVehicleNumber(item.vehicle) : ""));
  const submit = (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    const rawPhone = String(d.phone || "").trim();
    const rawVehicle = String(vehicle || d.vehicle || "").trim();
    if (!isValidPhone10(rawPhone)) {
      onError(new Error("Please enter a valid 10-digit phone number (e.g. 9876543210)."));
      return;
    }
    if (!isValidVehicleNumber(rawVehicle, { optional: true })) {
      onError(new Error("Invalid car number. Enter a valid format like MH01AB1234 or leave blank."));
      return;
    }
    const cleanVehicle = rawVehicle && rawVehicle !== "-" ? formatVehicleNumber(rawVehicle) : "";
    const body = { name: d.name, phone: formatPhone10(rawPhone), purpose: d.purpose, vehicle: cleanVehicle, visitTime: d.visitTime ? new Date(d.visitTime).toISOString() : undefined };
    if (!isResident) Object.assign(body, { flat: d.flat, resident: d.resident });
    if (!item && !isResident) body.status = d.entry;
    run(async () => onSaved(await apiRequest(item ? `/visitors/${item.id}` : "/visitors", { method: item ? "PATCH" : "POST", body: JSON.stringify(body) })));
  };
  return <Modal title={item ? `Edit entry ${item.id}` : isResident ? "Pre-approve a guest" : "Log visitor entry"} subtitle={isResident ? "The security desk is notified so your guest can walk straight in." : "The resident of the flat is notified straight away."} onClose={onClose}>
    <form className="ops-form" onSubmit={submit}>
      <div className="ops-grid">
        <Field label="Visitor name *"><input name="name" required defaultValue={item?.name} /></Field>
        <Field label="Contact number *"><input name="phone" type="tel" inputMode="tel" required defaultValue={item?.phone} placeholder="10-digit number (e.g. 9876543210)" /></Field>
        <Field label="Purpose"><select name="purpose" defaultValue={item?.purpose || "Personal Visit"}>{PURPOSES.map((p) => <option key={p}>{p}</option>)}</select></Field>
        <Field label="Vehicle number (optional)"><input name="vehicle" value={vehicle} onChange={(e) => setVehicle(formatVehicleNumber(e.target.value))} maxLength={13} placeholder="Optional · MH01AB1234" /></Field>
        {!isResident && <><Field label="Flat number *"><input name="flat" required defaultValue={item?.flat} placeholder="e.g. A-1203" /></Field><Field label="Resident name" hint="Leave blank to look it up from the flat"><input name="resident" defaultValue={item?.resident === "Not specified" ? "" : item?.resident} /></Field></>}
        <Field label={isResident ? "Expected arrival" : "Visit time"}><input name="visitTime" type="datetime-local" defaultValue={localInputValue(item?.visitTime || new Date())} /></Field>
        {!item && !isResident && <Field label="Entry approval"><select name="entry" defaultValue="Pending"><option value="Pending">Ask resident to approve</option><option value="Approved">Already approved</option><option value="Checked In">Approved – check in now</option></select></Field>}
      </div>
      <div className="ops-form-actions"><button type="button" className="management-secondary" onClick={onClose}>Cancel</button><button className="management-primary" disabled={busy}>{busy ? "Saving…" : item ? "Save changes" : isResident ? "Pre-approve" : "Log entry"}</button></div>
    </form>
  </Modal>;
}

function IncidentForm({ onClose, onSaved, onError }) {
  const [busy, run] = useSubmit(onError);
  const submit = (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => onSaved(await apiRequest("/security/incidents", { method: "POST", body: JSON.stringify({ ...d, occurredAt: d.occurredAt ? new Date(d.occurredAt).toISOString() : undefined }) })));
  };
  return <Modal title="Report a security incident" subtitle="The admin and every guard on the team are alerted." onClose={onClose}>
    <form className="ops-form" onSubmit={submit}>
      <Field label="Title *"><input name="title" required maxLength={120} placeholder="e.g. Unknown person near Tower C" /></Field>
      <div className="ops-grid"><Field label="Type"><select name="type">{INCIDENT_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field><Field label="Severity"><select name="severity" defaultValue="Medium"><option>Low</option><option>Medium</option><option>High</option></select></Field><Field label="Location"><input name="location" placeholder="e.g. Basement B2" /></Field><Field label="When"><input name="occurredAt" type="datetime-local" defaultValue={localInputValue()} /></Field></div>
      <Field label="What happened? *"><textarea name="description" required rows={4} maxLength={1000} /></Field>
      <div className="ops-form-actions"><button type="button" className="management-secondary" onClick={onClose}>Cancel</button><button className="management-primary" disabled={busy}>{busy ? "Sending…" : "Report incident"}</button></div>
    </form>
  </Modal>;
}

function IncidentUpdate({ item, onClose, onSaved, onError }) {
  const [busy, run] = useSubmit(onError);
  const submit = (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => onSaved(await apiRequest(`/security/incidents/${item.id}`, { method: "PATCH", body: JSON.stringify(d) })));
  };
  return <Modal title={`Update ${item.id}`} subtitle={item.title} onClose={onClose}>
    <form className="ops-form" onSubmit={submit}>
      <p className="ops-note">{item.description}</p>
      <div className="ops-grid"><Field label="Status"><select name="status" defaultValue={item.status}>{INCIDENT_STATUS.map((s) => <option key={s}>{s}</option>)}</select></Field><Field label="Severity"><select name="severity" defaultValue={item.severity}><option>Low</option><option>Medium</option><option>High</option></select></Field></div>
      <Field label="Action taken" hint="Residents who reported it see this update"><textarea name="actionTaken" rows={3} defaultValue={item.actionTaken} maxLength={500} /></Field>
      <div className="ops-form-actions"><button type="button" className="management-secondary" onClick={onClose}>Cancel</button><button className="management-primary" disabled={busy}>{busy ? "Saving…" : "Save update"}</button></div>
    </form>
  </Modal>;
}
