import { apiRequest } from "../../services/api";
import useSubmit from "../../utils/useSubmit";
import Modal from "./Modal";
import { Field } from "./Ops";

// Admin / guard -> notification to every resident (or one flat). POST /api/notifications/announce
export default function AnnounceForm({ security = false, onClose, onSent, onError }) {
  const [busy, run] = useSubmit(onError);
  const submit = (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => onSent(await apiRequest("/notifications/announce", { method: "POST", body: JSON.stringify({ ...d, type: security ? "Security" : d.type }) })));
  };
  return <Modal title={security ? "Security announcement" : "Send announcement"} subtitle="Residents get this in their notification bell instantly." onClose={onClose}>
    <form className="ops-form" onSubmit={submit}>
      <Field label="Title *"><input name="title" required maxLength={120} placeholder={security ? "e.g. Gate 2 closed tonight" : "e.g. Water tank cleaning on Sunday"} /></Field>
      <Field label="Message *"><textarea name="message" required rows={4} maxLength={1000} /></Field>
      <div className="ops-grid">{!security && <Field label="Type"><select name="type"><option>Announcement</option><option>Security</option></select></Field>}<Field label="Only for flat" hint="Leave blank to send to every resident"><input name="flat" placeholder="e.g. A-1203" /></Field></div>
      <div className="ops-form-actions"><button type="button" className="management-secondary" onClick={onClose}>Cancel</button><button className="management-primary" disabled={busy}>{busy ? "Sending…" : "Send notification"}</button></div>
    </form>
  </Modal>;
}
