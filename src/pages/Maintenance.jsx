import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, ClipboardList, Clock3, Hammer, Pencil, Phone, Play, Plus, RefreshCw, Trash2, UserPlus, Users, Wrench, X } from "lucide-react";
import { apiRequest } from "../services/api";
import { getCachedData, setCachedData } from "../services/cache";
import { fmtDateTime, resizeImage } from "../utils/image";
import useToast from "../utils/useToast";
import useSubmit from "../utils/useSubmit";
import Modal from "../components/common/Modal";
import { Avatar, Badge, Empty, Field, SearchBox, Select, Stat, Tabs, Toast } from "../components/common/Ops";
import { ROLES } from "../config/access";
import "./ManagementPages.css";

const CATEGORIES = ["Plumbing", "Electrical", "Cleaning", "General Repairs", "Carpentry", "Lift", "Painting"];
const STATUSES = ["Pending", "Assigned", "In Progress", "Completed"];
const WORK = ["Available", "Busy", "Off Duty", "On Leave"];
const PRIORITIES = ["Low", "Medium", "High"];

export default function Maintenance({ user }) {
  const role = user?.role;
  const isAdmin = role === ROLES.ADMIN;
  const isStaff = role === ROLES.MAINTENANCE;
  const isResident = role === ROLES.RESIDENT;

  const [tab, setTab] = useState("requests");
  const [toast, notify] = useToast();
  const [requests, setRequests] = useState(() => getCachedData("maint_requests", []));
  const [staff, setStaff] = useState(() => getCachedData("maint_staff", []));
  const [summary, setSummary] = useState(() => getCachedData("maint_summary", null));
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(
    () => !getCachedData("maint_requests", []).length && !getCachedData("maint_staff", []).length
  );
  const [loadError, setLoadError] = useState("");
  const [modal, setModal] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [deleteStaffTarget, setDeleteStaffTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const [q, setQ] = useState(""); const [statusF, setStatusF] = useState("All Status"); const [prioF, setPrioF] = useState("All Priority"); const [catF, setCatF] = useState("All Categories");
  const [staffQ, setStaffQ] = useState(""); const [staffCat, setStaffCat] = useState("All Categories"); const [staffStatus, setStaffStatus] = useState("All Status");

  const fail = useCallback((err) => notify(err.message === "Failed to fetch" ? "Cannot reach the server. Is the backend running?" : err.message, "error"), [notify]);

  const load = useCallback((isManual = false) => {
    const reqOpts = isManual ? { noCache: true } : {};
    return Promise.all([
      apiRequest("/maintenance/requests", reqOpts),
      apiRequest("/maintenance/staff", reqOpts),
      apiRequest("/maintenance/summary", reqOpts),
    ])
      .then(([r, s, sum]) => {
        setRequests(r);
        setStaff(s);
        setSummary(sum);
        setCachedData("maint_requests", r);
        setCachedData("maint_staff", s);
        setCachedData("maint_summary", sum);
        setLoadError("");
      })
      .catch((err) => setLoadError(err.message === "Failed to fetch" ? "Cannot reach the server. Start the backend and press Refresh." : err.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const refreshMeta = () => Promise.all([apiRequest("/maintenance/staff"), apiRequest("/maintenance/summary")]).then(([s, sum]) => { setStaff(s); setSummary(sum); }).catch(() => {});
  const putRequest = (item) => { setRequests((l) => l.some((x) => x.id === item.id) ? l.map((x) => (x.id === item.id ? item : x)) : [item, ...l]); setSelectedId(item.id); refreshMeta(); };
  const putStaff = (item) => setStaff((l) => l.some((x) => x.id === item.id) ? l.map((x) => (x.id === item.id ? { ...x, ...item } : x)) : [...l, { ...item, openTasks: 0 }]);

  const shown = useMemo(() => requests.filter((r) => `${r.title} ${r.id} ${r.flat} ${r.residentName} ${r.assignedToName || ""} ${r.description}`.toLowerCase().includes(q.toLowerCase()) && (statusF === "All Status" || r.status === statusF) && (prioF === "All Priority" || r.priority === prioF) && (catF === "All Categories" || r.category === catF)), [requests, q, statusF, prioF, catF]);
  const shownStaff = useMemo(() => staff.filter((s) => `${s.name} ${s.id} ${s.jobRole} ${s.phone}`.toLowerCase().includes(staffQ.toLowerCase()) && (staffCat === "All Categories" || s.category === staffCat) && (staffStatus === "All Status" || s.workStatus === staffStatus)), [staff, staffQ, staffCat, staffStatus]);
  const selected = shown.find((r) => r.id === selectedId) || shown[0];
  const myProfile = isStaff ? staff.find((s) => s.username === user.username) : null;

  /* -------------------------------- actions ------------------------------- */
  const setStatus = async (r, status, note) => {
    try { putRequest(await apiRequest(`/maintenance/requests/${r.id}/status`, { method: "PATCH", body: JSON.stringify({ status, note }) })); notify(`${r.id} is now ${status}.`); } catch (err) { fail(err); }
  };
  const cancelRequest = (r) => {
    setCancelTarget(r);
  };
  const confirmCancelRequest = async () => {
    if (!cancelTarget) return;
    const r = cancelTarget;
    setActionLoading(true);
    try { await apiRequest(`/maintenance/requests/${r.id}`, { method: "DELETE" }); setRequests((l) => l.filter((x) => x.id !== r.id)); setSelectedId(null); refreshMeta(); notify(isAdmin ? "Request deleted." : "Request cancelled."); setCancelTarget(null); } catch (err) { fail(err); } finally { setActionLoading(false); }
  };
  const setWork = async (s, workStatus) => {
    try { putStaff(await apiRequest(`/maintenance/staff/${s.id}`, { method: "PATCH", body: JSON.stringify({ workStatus }) })); refreshMeta(); notify(`${s.name} is now ${workStatus}.`); } catch (err) { fail(err); }
  };
  const deleteStaff = (s) => {
    setDeleteStaffTarget(s);
  };
  const confirmDeleteStaff = async () => {
    if (!deleteStaffTarget) return;
    const s = deleteStaffTarget;
    setActionLoading(true);
    try { await apiRequest(`/maintenance/staff/${s.id}`, { method: "DELETE" }); setStaff((l) => l.filter((x) => x.id !== s.id)); refreshMeta(); notify("Staff member removed."); setDeleteStaffTarget(null); } catch (err) { fail(err); } finally { setActionLoading(false); }
  };

  const by = summary?.byStatus || {};
  const title = isResident ? "My Maintenance Requests" : isStaff ? "My Assigned Tasks" : "Maintenance Requests";

  return <div className="management-page ops-page maintenance-page">
    <Toast toast={toast} />
    <header className="management-title"><div><span>MAINTENANCE TEAM</span><h1>{isStaff ? "My Work" : "Maintenance"}</h1><p>{isResident ? "Report a problem at home and follow it until it is fixed." : isStaff ? "See the jobs assigned to you, update progress and mark them completed." : "Assign requests to the right person and keep every job moving."}</p></div>
      <div className="ops-head-actions">
        <button className="management-secondary" onClick={() => { load(true); notify("Refreshed."); }}><RefreshCw size={15} /> Refresh</button>
        {isAdmin && <button className="management-secondary" onClick={() => { setTab("team"); setModal({ kind: "staff" }); }}><UserPlus size={16} /> Add team member</button>}
        {(isResident || isAdmin || isStaff) && <button className="management-primary" onClick={() => setModal({ kind: "request" })}><Plus size={16} /> {isAdmin ? "Log a request" : "New request"}</button>}
      </div>
    </header>

    <section className="security-stats">
      <Stat icon={<Clock3 />} value={by.Pending ?? "–"} label="Pending" color="amber" />
      <Stat icon={<UserPlus />} value={by.Assigned ?? "–"} label="Assigned" color="purple" />
      <Stat icon={<Hammer />} value={by["In Progress"] ?? "–"} label="In progress" color="blue" />
      <Stat icon={<CheckCircle2 />} value={by.Completed ?? "–"} label="Completed" color="green" />
    </section>

    {isStaff && myProfile && <section className="ops-self"><Avatar name={myProfile.name} photo={myProfile.photo} /><div><b>{myProfile.name}</b><small>{myProfile.jobRole} · {myProfile.category}</small></div><span>My status</span><Select value={myProfile.workStatus} onChange={(v) => setWork(myProfile, v)} options={WORK} label="My work status" /></section>}
    {isStaff && !loading && !myProfile && <div className="ops-error">Your login is not linked to a maintenance staff profile yet. Ask the admin to link your username.</div>}
    {loadError && <div className="ops-error" role="alert">{loadError} <button onClick={load}>Retry</button></div>}

    <div className="ops-tabbar"><Tabs tabs={[["requests", title, summary?.open || undefined], ["team", "Maintenance Team", staff.length]]} active={tab} onChange={setTab} />
      <div className="ops-tab-actions">{tab === "team" && isAdmin && <button className="management-primary" onClick={() => setModal({ kind: "staff" })}><Plus size={16} /> Add team member</button>}</div>
    </div>

    {tab === "requests" && <>
      <div className="ops-toolbar ops-card-toolbar"><SearchBox value={q} onChange={setQ} placeholder="Search by issue, flat, resident or ID..." /><Select value={statusF} onChange={setStatusF} options={["All Status", ...STATUSES]} label="Status" /><Select value={prioF} onChange={setPrioF} options={["All Priority", ...PRIORITIES]} label="Priority" /><Select value={catF} onChange={setCatF} options={["All Categories", ...CATEGORIES]} label="Category" /></div>
      <div className="ops-split">
        <section className="security-card ops-card ops-list">
          {loading ? <Empty icon={<ClipboardList />} title="Loading requests…" /> : !shown.length ? <Empty icon={<ClipboardList />} title={isStaff ? "No tasks assigned to you" : "No maintenance requests"} text={isResident ? "Something broken at home? Raise a new request." : "Nothing matches these filters."} /> :
            shown.map((r) => <button key={r.id} className={`ops-request ${selected?.id === r.id ? "active" : ""}`} onClick={() => setSelectedId(r.id)}>
              <span className={`ops-request-icon ${r.category.toLowerCase().replace(/\s+/g, "-")}`}><Wrench size={17} /></span>
              <span className="ops-request-copy"><b>{r.title}</b><small>#{r.id} · {r.category} · {r.flat}{!isResident ? ` · ${r.residentName}` : ""}</small><small>{r.date}{r.assignedToName ? ` · ${r.assignedToName}` : " · Not assigned"}</small></span>
              <span className="ops-badges col"><Badge value={r.status} /><Badge value={r.priority} kind="priority" /></span>
            </button>)}
        </section>

        <aside className="security-card ops-card ops-detail">{!selected ? <Empty icon={<Wrench />} title="Select a request" text="Details and progress appear here." /> : <RequestDetail r={selected} isAdmin={isAdmin} isStaff={isStaff} isResident={isResident} onStatus={setStatus} onAssign={() => setModal({ kind: "assign", item: selected })} onProgress={() => setModal({ kind: "progress", item: selected })} onEdit={() => setModal({ kind: "request", item: selected })} onCancel={() => cancelRequest(selected)} />}</aside>
      </div>
    </>}

    {tab === "team" && <section className="security-card ops-card">
      <div className="ops-toolbar"><SearchBox value={staffQ} onChange={setStaffQ} placeholder="Search name, role, phone..." /><Select value={staffCat} onChange={setStaffCat} options={["All Categories", ...CATEGORIES]} label="Category" /><Select value={staffStatus} onChange={setStaffStatus} options={["All Status", ...WORK]} label="Work status" /></div>
      {loading ? <Empty icon={<Users />} title="Loading team…" /> : !shownStaff.length ? <Empty icon={<Users />} title="No team members found" text={isAdmin ? "Add plumbers, electricians and housekeeping staff here." : "Try another filter."} /> :
        <div className="ops-staff-grid">{shownStaff.map((s) => {
          const own = isStaff && s.username === user.username;
          return <article className={`ops-staff-card ${own ? "own" : ""}`} key={s.id}>
            <div className="ops-staff-top"><Avatar name={s.name} photo={s.photo} size={54} /><div><h3>{s.name}{own && <em> (you)</em>}</h3><small>{s.id} · {s.jobRole}</small></div><Badge value={s.workStatus} /></div>
            <dl><div><dt>Category</dt><dd>{s.category}</dd></div><div><dt>Contact</dt><dd><a href={`tel:${s.phone.replace(/\s/g, "")}`}>{s.phone}</a></dd></div><div><dt>Open tasks</dt><dd>{s.openTasks}</dd></div></dl>
            <div className="ops-card-actions">
              <a className="management-secondary" href={`tel:${s.phone.replace(/\s/g, "")}`}><Phone size={14} /> Call</a>
              {(isAdmin || own) && <Select value={s.workStatus} onChange={(v) => setWork(s, v)} options={WORK} label={`Work status for ${s.name}`} />}
              {isAdmin && <><button className="ops-icon-btn" title="Edit" onClick={() => setModal({ kind: "staff", item: s })}><Pencil size={15} /></button><button className="ops-icon-btn danger" title="Remove" onClick={() => deleteStaff(s)}><Trash2 size={15} /></button></>}
            </div>
          </article>;
        })}</div>}
    </section>}

    {modal?.kind === "request" && <RequestForm item={modal.item} isAdmin={isAdmin} onClose={() => setModal(null)} onSaved={(r) => { putRequest(r); setModal(null); notify(modal.item ? "Request updated." : isAdmin ? `${r.id} logged for ${r.flat}.` : `Request ${r.id} submitted. You'll be notified at every step.`); }} onError={fail} />}
    {modal?.kind === "assign" && <AssignForm item={modal.item} staff={staff} onClose={() => setModal(null)} onSaved={(r) => { putRequest(r); setModal(null); notify(`${r.id} assigned to ${r.assignedToName}.`); }} onError={fail} />}
    {modal?.kind === "progress" && <ProgressForm item={modal.item} isAdmin={isAdmin} onClose={() => setModal(null)} onSaved={(r) => { putRequest(r); setModal(null); notify(`${r.id} updated.`); }} onError={fail} />}
    {modal?.kind === "staff" && <StaffForm item={modal.item} onClose={() => setModal(null)} onSaved={(s) => { putStaff(s); refreshMeta(); setModal(null); notify(modal.item ? "Team member updated." : `${s.name} added to the team.`); }} onError={fail} />}

    {/* In-App Centered Cancel/Delete Request Modal */}
    {cancelTarget && (
      <div
        className="ops-modal-backdrop"
        style={{ zIndex: 99999 }}
        onClick={() => !actionLoading && setCancelTarget(null)}
      >
        <div
          className="ops-modal"
          onClick={(e) => e.stopPropagation()}
          style={{ maxWidth: "420px", textAlign: "center" }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "rgba(239, 68, 68, 0.15)", display: "flex", alignItems: "center", justifyContent: "center", color: "#ef4444" }}>
                <Trash2 size={18} />
              </div>
              <h2 style={{ fontSize: "16px", margin: 0, color: "#f87171" }}>{isAdmin ? "Delete Request" : "Cancel Request"}</h2>
            </div>
            <button type="button" onClick={() => !actionLoading && setCancelTarget(null)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer" }}>
              <X size={18} />
            </button>
          </div>

          <div style={{ margin: "20px 0", color: "#cbd5e1", fontSize: "13px", lineHeight: "1.5" }}>
            <p>{isAdmin ? `Are you sure you want to permanently delete maintenance request #${cancelTarget.id}?` : `Are you sure you want to cancel your maintenance request "${cancelTarget.title}"?`}</p>
            <div style={{ marginTop: "12px", padding: "12px", background: "rgba(15, 23, 42, 0.6)", borderRadius: "8px", border: "1px solid #1e293b", textAlign: "left", fontSize: "12px" }}>
              <strong style={{ color: "#f1f5f9" }}>#{cancelTarget.id} · {cancelTarget.title}</strong>
              <div style={{ color: "#94a3b8", marginTop: "4px" }}>Flat: {cancelTarget.flat} · {cancelTarget.category}</div>
            </div>
          </div>

          <footer style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "16px" }}>
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              disabled={actionLoading}
              style={{ padding: "8px 16px", borderRadius: "8px", border: "1px solid #334155", background: "#1e293b", color: "#f1f5f9", cursor: "pointer", fontSize: "13px" }}
            >
              Back
            </button>
            <button
              type="button"
              onClick={confirmCancelRequest}
              disabled={actionLoading}
              style={{ padding: "8px 16px", borderRadius: "8px", border: "none", background: "#dc2626", color: "#fff", cursor: "pointer", fontSize: "13px", fontWeight: "600" }}
            >
              {actionLoading ? "Processing..." : isAdmin ? "Delete Request" : "Cancel Request"}
            </button>
          </footer>
        </div>
      </div>
    )}

    {/* In-App Centered Remove Staff Modal */}
    {deleteStaffTarget && (
      <div
        className="ops-modal-backdrop"
        style={{ zIndex: 99999 }}
        onClick={() => !actionLoading && setDeleteStaffTarget(null)}
      >
        <div
          className="ops-modal"
          onClick={(e) => e.stopPropagation()}
          style={{ maxWidth: "420px", textAlign: "center" }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "rgba(239, 68, 68, 0.15)", display: "flex", alignItems: "center", justifyContent: "center", color: "#ef4444" }}>
                <Trash2 size={18} />
              </div>
              <h2 style={{ fontSize: "16px", margin: 0, color: "#f87171" }}>Remove Staff Member</h2>
            </div>
            <button type="button" onClick={() => !actionLoading && setDeleteStaffTarget(null)} style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer" }}>
              <X size={18} />
            </button>
          </div>

          <div style={{ margin: "20px 0", color: "#cbd5e1", fontSize: "13px", lineHeight: "1.5" }}>
            <p>Are you sure you want to remove <strong>{deleteStaffTarget.name}</strong> from the maintenance team?</p>
            <div style={{ marginTop: "12px", padding: "12px", background: "rgba(15, 23, 42, 0.6)", borderRadius: "8px", border: "1px solid #1e293b", textAlign: "left", fontSize: "12px" }}>
              <strong style={{ color: "#f1f5f9" }}>{deleteStaffTarget.name}</strong> · {deleteStaffTarget.jobRole}
              <div style={{ color: "#94a3b8", marginTop: "4px" }}>Category: {deleteStaffTarget.category} · Phone: {deleteStaffTarget.phone}</div>
            </div>
          </div>

          <footer style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "16px" }}>
            <button
              type="button"
              onClick={() => setDeleteStaffTarget(null)}
              disabled={actionLoading}
              style={{ padding: "8px 16px", borderRadius: "8px", border: "1px solid #334155", background: "#1e293b", color: "#f1f5f9", cursor: "pointer", fontSize: "13px" }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDeleteStaff}
              disabled={actionLoading}
              style={{ padding: "8px 16px", borderRadius: "8px", border: "none", background: "#dc2626", color: "#fff", cursor: "pointer", fontSize: "13px", fontWeight: "600" }}
            >
              {actionLoading ? "Removing..." : "Remove Staff"}
            </button>
          </footer>
        </div>
      </div>
    )}
  </div>;
}

function RequestDetail({ r, isAdmin, isStaff, isResident, onStatus, onAssign, onProgress, onEdit, onCancel }) {
  const step = STATUSES.indexOf(r.status);
  return <>
    <div className="ops-detail-head"><div><span>Request #{r.id}</span><h2>{r.title}</h2></div><div className="ops-badges"><Badge value={r.status} /><Badge value={`${r.priority} priority`} kind="priority" /></div></div>
    <ol className="ops-steps">{STATUSES.map((s, i) => <li key={s} className={i <= step ? "done" : ""}><i />{s}</li>)}</ol>
    <p className="ops-description">{r.description}</p>
    <dl className="ops-facts">
      <div><dt>Category</dt><dd>{r.category}</dd></div>
      <div><dt>Flat · Resident</dt><dd>{r.flat} · {r.residentName}</dd></div>
      {r.residentPhone && !isResident && <div><dt>Resident phone</dt><dd><a href={`tel:${r.residentPhone.replace(/\s/g, "")}`}>{r.residentPhone}</a></dd></div>}
      <div><dt>Assigned to</dt><dd>{r.assignedToName || "Not assigned yet"}</dd></div>
      <div><dt>Created</dt><dd>{fmtDateTime(r.createdAt)}</dd></div>
      <div><dt>Completed</dt><dd>{r.completedAt ? fmtDateTime(r.completedAt) : "—"}</dd></div>
    </dl>
    <div className="ops-detail-actions">
      {isAdmin && r.status !== "Completed" && <button className="management-primary" onClick={onAssign}><UserPlus size={15} /> {r.assignedTo ? "Reassign" : "Assign staff"}</button>}
      {(isAdmin || isStaff) && r.status === "Assigned" && <button className="management-secondary" onClick={() => onStatus(r, "In Progress")}><Play size={15} /> Start work</button>}
      {(isAdmin || isStaff) && r.assignedTo && r.status !== "Completed" && <button className="management-secondary" onClick={onProgress}><Pencil size={15} /> {isAdmin ? "Update status" : "Update progress"}</button>}
      {(isAdmin || isStaff) && ["Assigned", "In Progress"].includes(r.status) && <button className="ops-btn ok big" onClick={() => onStatus(r, "Completed")}><CheckCircle2 size={15} /> Mark completed</button>}
      {isResident && r.status === "Pending" && <><button className="management-secondary" onClick={onEdit}><Pencil size={15} /> Edit</button><button className="ops-btn danger big" onClick={onCancel}><X size={15} /> Cancel request</button></>}
      {isAdmin && <button className="ops-btn danger big" onClick={onCancel}><Trash2 size={15} /> Delete</button>}
    </div>
    <h3 className="ops-history-title">Activity</h3>
    <ul className="ops-history">{[...(r.history || [])].reverse().map((h, i) => <li key={i}><Badge value={h.status} /><div><b>{h.note}</b><small>{h.by} · {fmtDateTime(h.at)}</small></div></li>)}</ul>
  </>;
}

function RequestForm({ item, isAdmin, onClose, onSaved, onError }) {
  const [busy, run] = useSubmit(onError);
  const submit = (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => onSaved(await apiRequest(item ? `/maintenance/requests/${item.id}` : "/maintenance/requests", { method: item ? "PATCH" : "POST", body: JSON.stringify(d) })));
  };
  return <Modal title={item ? `Edit ${item.id}` : "New maintenance request"} subtitle={isAdmin && !item ? "Log a request on behalf of a resident." : "The admin is notified and will assign the right person."} onClose={onClose}>
    <form className="ops-form" onSubmit={submit}>
      <Field label="What needs fixing? *"><input name="title" required maxLength={120} defaultValue={item?.title} placeholder="e.g. Kitchen tap leaking" /></Field>
      <div className="ops-grid"><Field label="Category"><select name="category" defaultValue={item?.category || "Plumbing"}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field><Field label="Priority"><select name="priority" defaultValue={item?.priority || "Medium"}>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select></Field>
        {isAdmin && !item && <><Field label="Flat number *"><input name="flat" required placeholder="e.g. A-1203" /></Field><Field label="Resident name" hint="Leave blank to look it up from the flat"><input name="residentName" /></Field></>}
        {!item && <Field label="Contact number" hint="So the technician can call you"><input name="residentPhone" pattern="[+0-9 \(\)\-]{7,20}" title="Digits, spaces, + ( ) - only" /></Field>}
      </div>
      <Field label="Describe the issue *"><textarea name="description" required rows={4} maxLength={1000} defaultValue={item?.description} placeholder="Where is it, since when, anything the technician should know?" /></Field>
      <div className="ops-form-actions"><button type="button" className="management-secondary" onClick={onClose}>Cancel</button><button className="management-primary" disabled={busy}>{busy ? "Saving…" : item ? "Save changes" : "Submit request"}</button></div>
    </form>
  </Modal>;
}

function AssignForm({ item, staff, onClose, onSaved, onError }) {
  const [busy, run] = useSubmit(onError);
  // Best matches first: same category and available
  const options = [...staff].filter((s) => s.workStatus !== "On Leave").sort((a, b) => (b.category === item.category) - (a.category === item.category) || (b.available - a.available) || a.openTasks - b.openTasks);
  const submit = (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => onSaved(await apiRequest(`/maintenance/requests/${item.id}/assign`, { method: "PATCH", body: JSON.stringify(d) })));
  };
  return <Modal title={`Assign ${item.id}`} subtitle={`${item.title} · ${item.category} · ${item.flat}`} onClose={onClose}>
    <form className="ops-form" onSubmit={submit}>
      {!options.length ? <p className="ops-note">No staff available. Add team members in the Maintenance Team tab.</p> :
        <div className="ops-assign-list">{options.map((s, i) => <label key={s.id} className="ops-assign"><input type="radio" name="staffId" value={s.id} defaultChecked={item.assignedTo ? s.id === item.assignedTo : i === 0} required /><Avatar name={s.name} photo={s.photo} size={38} /><span><b>{s.name}</b><small>{s.jobRole} · {s.category}{s.category === item.category ? " ✓ match" : ""}</small></span><span className="ops-badges col"><Badge value={s.workStatus} /><small>{s.openTasks} open</small></span></label>)}</div>}
      <Field label="Note for the technician"><input name="note" maxLength={200} placeholder="optional" /></Field>
      <div className="ops-form-actions"><button type="button" className="management-secondary" onClick={onClose}>Cancel</button><button className="management-primary" disabled={busy || !options.length}>{busy ? "Assigning…" : "Assign"}</button></div>
    </form>
  </Modal>;
}

function ProgressForm({ item, isAdmin, onClose, onSaved, onError }) {
  const [busy, run] = useSubmit(onError);
  const allowed = isAdmin ? STATUSES : ["In Progress", "Completed"];
  const submit = (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => onSaved(await apiRequest(`/maintenance/requests/${item.id}/status`, { method: "PATCH", body: JSON.stringify(d) })));
  };
  return <Modal title={isAdmin ? `Update ${item.id}` : "Update work progress"} subtitle={item.title} onClose={onClose}>
    <form className="ops-form" onSubmit={submit}>
      <Field label="Status" hint="Keep the same status to just add a progress note"><select name="status" defaultValue={allowed.includes(item.status) ? item.status : allowed[0]}>{allowed.map((s) => <option key={s}>{s}</option>)}</select></Field>
      <Field label="Progress note" hint="The resident sees this in their notifications"><textarea name="note" rows={3} maxLength={300} placeholder="e.g. Waiting for a spare part, will finish tomorrow" /></Field>
      <div className="ops-form-actions"><button type="button" className="management-secondary" onClick={onClose}>Cancel</button><button className="management-primary" disabled={busy}>{busy ? "Saving…" : "Save update"}</button></div>
    </form>
  </Modal>;
}

function StaffForm({ item, onClose, onSaved, onError }) {
  const [photo, setPhoto] = useState(item?.photo || "");
  const [busy, run] = useSubmit(onError);
  const submit = (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    const body = { name: d.name, phone: d.phone, jobRole: d.jobRole, category: d.category, workStatus: d.workStatus, photo: photo || undefined };
    if (!item && d.username) body.login = { username: d.username, password: d.password, email: d.email };
    run(async () => onSaved(await apiRequest(item ? `/maintenance/staff/${item.id}` : "/maintenance/staff", { method: item ? "PATCH" : "POST", body: JSON.stringify(body) })));
  };
  return <Modal title={item ? `Edit ${item.name}` : "Add maintenance team member"} onClose={onClose} wide>
    <form className="ops-form" onSubmit={submit}>
      <div className="ops-photo-row"><Avatar name={item?.name || "New Member"} photo={photo} size={64} /><div><Field label="Profile photo"><input type="file" accept="image/png,image/jpeg,image/webp" onChange={async (e) => { try { setPhoto(await resizeImage(e.target.files[0])); } catch (err) { onError(err); } }} /></Field>{photo && <button type="button" className="ops-link" onClick={() => setPhoto("")}>Remove photo</button>}</div></div>
      <div className="ops-grid">
        <Field label="Full name *"><input name="name" required defaultValue={item?.name} /></Field>
        <Field label="Contact number *"><input name="phone" required defaultValue={item?.phone} pattern="[+0-9 \(\)\-]{7,20}" title="Digits, spaces, + ( ) - only" /></Field>
        <Field label="Job role *"><input name="jobRole" required defaultValue={item?.jobRole} placeholder="e.g. Senior Plumber" /></Field>
        <Field label="Category"><select name="category" defaultValue={item?.category || "General Repairs"}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Work status"><select name="workStatus" defaultValue={item?.workStatus || "Available"}>{WORK.map((s) => <option key={s}>{s}</option>)}</select></Field>
      </div>
      {!item && <fieldset className="ops-fieldset"><legend>Login account (optional)</legend><p>Create a "Maintenance Staff" login so this person can see and update their tasks.</p><div className="ops-grid"><Field label="Username"><input name="username" pattern="[A-Za-z0-9._\-]{3,30}" /></Field><Field label="Password" hint="At least 8 characters"><input name="password" type="password" minLength={8} autoComplete="new-password" /></Field><Field label="Email"><input name="email" type="email" placeholder="optional" /></Field></div></fieldset>}
      {item?.username && <p className="ops-note">Linked login: <b>{item.username}</b></p>}
      <div className="ops-form-actions"><button type="button" className="management-secondary" onClick={onClose}>Cancel</button><button className="management-primary" disabled={busy}>{busy ? "Saving…" : item ? "Save changes" : "Add member"}</button></div>
    </form>
  </Modal>;
}
