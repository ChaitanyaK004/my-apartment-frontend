import { useMemo, useState } from "react";
import {
  ArrowRight,
  BellRing,
  Building2,
  Check,
  ChevronDown,
  Clock3,
  CreditCard,
  Headphones,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  ShieldCheck,
  Ticket,
  UserRound,
  UsersRound,
  Wrench,
  X,
} from "lucide-react";
import "./HelpSupport.css";
import helpImage from "../assets/help.png";

const categories = [
  { label: "Payments", detail: "Payment related help", icon: CreditCard, tone: "mint" },
  { label: "Facilities", detail: "Booking & cancellations", icon: Building2, tone: "pink" },
  { label: "Visitors", detail: "Visitor entry & approvals", icon: UsersRound, tone: "blue" },
  { label: "Complaints", detail: "How to raise and track", icon: Wrench, tone: "orange" },
  { label: "Account", detail: "Profile & login help", icon: UserRound, tone: "violet" },
  { label: "Security", detail: "Safety & security information", icon: ShieldCheck, tone: "lilac" },
];

const faqs = [
  "How do I pay my maintenance?",
  "How do I book a facility?",
  "How can I register my vehicle?",
  "How do I invite a visitor?",
  "How can I raise a complaint?",
  "How can I download my payment receipt?",
  "How do I update my profile?",
  "Whom do I contact for an emergency?",
];

const supportRequests = [
  { id: "SUP-1024", title: "Payment issue", detail: "Unable to make maintenance payment.", date: "10 May 2024", status: "In Progress", tone: "progress" },
  { id: "SUP-1023", title: "Facility booking issue", detail: "Court booking not showing.", date: "08 May 2024", status: "Resolved", tone: "resolved" },
  { id: "SUP-1022", title: "App login issue", detail: "Unable to log in to my account.", date: "02 May 2024", status: "Resolved", tone: "resolved" },
  { id: "SUP-1021", title: "Visitor approval", detail: "Visitor not receiving OTP.", date: "28 Apr 2024", status: "Closed", tone: "closed" },
];

const supportCategories = {
  "Maintenance & Repairs": ["Plumbing", "Electrical", "Water leakage", "Lift/Elevator", "Common-area maintenance", "Cleaning"],
  "Payment & Maintenance": ["Maintenance payment", "Payment failed", "Payment receipt", "Incorrect charges", "Refund"],
  "Facility Booking": ["Booking issue", "Cancellation", "Availability problem", "Booking payment"],
  "Visitor & Gate Entry": ["Visitor approval", "Visitor pass", "Guest entry issue", "Delivery entry"],
  Parking: ["Parking allocation", "Wrong vehicle parked", "Parking access", "Visitor parking"],
  Security: ["Security concern", "Unauthorized entry", "CCTV issue", "Suspicious activity"],
  Complaints: ["Noise complaint", "Neighbor issue", "Cleanliness", "Common-area issue", "Other complaint"],
  "Account & Profile": ["Login problem", "Password reset", "Profile update", "Flat information", "Family member information"],
  "App / Technical Issue": ["App not working", "Page not loading", "Notification problem", "Error/bug"],
  "Documents & Notices": ["Notice not visible", "Document request", "Society certificate", "Other documents"],
  "Community & Events": ["Event registration", "Community activity", "Event information"],
  Other: ["Any issue that doesn't fit the above categories"],
};

function HelpSupport() {
  const [query, setQuery] = useState("");
  const [openFaq, setOpenFaq] = useState(null);
  const [showRequest, setShowRequest] = useState(false);
  const [notice, setNotice] = useState("");
  const [requestTitle, setRequestTitle] = useState("");
  const [requestMessage, setRequestMessage] = useState("");
  const [requestCategory, setRequestCategory] = useState("");
  const [requestSubCategory, setRequestSubCategory] = useState("");

  const visibleFaqs = useMemo(() => faqs.filter((faq) => faq.toLowerCase().includes(query.toLowerCase())), [query]);

  const submitRequest = (event) => {
    event.preventDefault();
    setShowRequest(false);
    setRequestTitle("");
    setRequestMessage("");
    setRequestCategory("");
    setRequestSubCategory("");
    setNotice("Your support request has been submitted.");
    window.setTimeout(() => setNotice(""), 3200);
  };

  return (
    <div className="help-page">
      {notice && <div className="help-toast"><Check size={16} /> {notice}</div>}

      <section className="help-intro">
        <div className="help-intro-copy">
          <div className="help-title-icon"><MessageCircle size={27} /></div>
          <div>
            <h1>Help &amp; Support</h1>
            <p>We&apos;re here to help you. Find answers, raise a request or contact the society office.</p>
          </div>
        </div>
        <div className="help-hero-art"><img src={helpImage} alt="How can we help you?" /></div>
      </section>

      <section className="help-search-panel">
        <label className="help-search"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search your question..." aria-label="Search help questions" />{query && <button type="button" aria-label="Clear search" onClick={() => setQuery("")}><X size={15} /></button>}</label>
        <button className="help-search-button" type="button">Search</button>
        <div className="popular-searches"><span>Popular searches:</span>{["maintenance payment", "book facility", "add visitor", "raise complaint", "download receipt", "update profile"].map((item) => <button type="button" key={item} onClick={() => setQuery(item)}>{item}</button>)}</div>
      </section>

      <div className="help-category-grid">{categories.map(({ label, detail, icon: Icon, tone }) => <button type="button" className="help-category" key={label} onClick={() => setQuery(label)}><span className={`help-category-icon ${tone}`}><Icon size={24} /></span><span><strong>{label}</strong><small>{detail}</small></span></button>)}</div>

      <div className="help-main-grid">
        <section className="help-panel faq-panel"><div className="help-panel-heading"><div><h2>Frequently Asked Questions</h2><p>{visibleFaqs.length} questions found</p></div><button type="button" onClick={() => setQuery("")}>View All</button></div><div className="faq-list">{visibleFaqs.map((faq) => <div className={`faq-item ${openFaq === faq ? "open" : ""}`} key={faq}><button type="button" onClick={() => setOpenFaq(openFaq === faq ? null : faq)}><span>{faq}</span><ChevronDown size={16} /></button>{openFaq === faq && <p>{faq.replace("How do I", "To")}. Open the relevant section from the sidebar and follow the guided steps. You can also contact the society office if you need a hand.</p>}</div>)}{visibleFaqs.length === 0 && <div className="help-empty">No matching questions. Try another search or raise a support request.</div>}</div></section>

        <section className="help-panel request-panel"><div className="help-panel-heading"><div><h2>My Support Requests</h2><p>Track your recent conversations</p></div><button type="button">View All</button></div><div className="support-list">{supportRequests.map((request) => <article className="support-request" key={request.id}><span className="support-id">#{request.id}</span><div><strong>{request.title}</strong><small>{request.detail}</small></div><div className="support-meta"><time>{request.date}</time><b className={request.tone}>{request.status}</b></div></article>)}</div><button className="create-request" type="button" onClick={() => setShowRequest(true)}><Ticket size={17} /> Create Support Request <ArrowRight size={16} /></button></section>

        <aside className="help-side-column"><section className="help-panel office-panel"><h2>Contact Society Office</h2><div className="contact-item"><span><Phone size={17} /></span><div><strong>+91 98765 43210</strong><small>Society Office</small></div></div><div className="contact-item"><span><Mail size={17} /></span><div><strong>support@smartsociety.com</strong><small>Email Support</small></div></div><div className="contact-item"><span><Clock3 size={17} /></span><div><strong>9:00 AM – 6:00 PM</strong><small>Office Hours (Mon – Sat)</small></div></div><div className="contact-item"><span><MapPin size={17} /></span><div><strong>Tower A, Ground Floor</strong><small>Society Management Office</small></div></div></section><section className="emergency-panel"><div className="emergency-heading"><BellRing size={17} /><strong>Emergency Contacts</strong><small>Always here for you</small></div><p><ShieldCheck size={15} /> Security <b>+91 98765 43211</b></p><p><span className="emergency-symbol">✚</span> Ambulance <b>108</b></p><p><span className="emergency-symbol">✚</span> Police <b>112</b></p><p><span className="emergency-symbol fire">♨</span> Fire <b>101</b></p></section></aside>
      </div>

      <section className="help-bottom"><span className="help-bottom-icon"><Headphones size={27} /></span><div><h2>Still need help?</h2><p>Can&apos;t find what you&apos;re looking for? Our support team is just a message away.</p></div><button type="button" onClick={() => setShowRequest(true)}>Contact Support <ArrowRight size={16} /></button><MessageCircle className="help-bottom-art" size={66} /></section>

      {showRequest && <div className="help-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setShowRequest(false)}><form className="help-modal" onSubmit={submitRequest}><div className="help-modal-heading"><div><span>SUPPORT</span><h2>Create Support Request</h2></div><button type="button" aria-label="Close support request" onClick={() => setShowRequest(false)}><X size={19} /></button></div><div className="help-form-grid"><label>Category<select required value={requestCategory} onChange={(event) => { setRequestCategory(event.target.value); setRequestSubCategory(""); }}><option value="">Select category</option>{Object.keys(supportCategories).map((category) => <option key={category} value={category}>{category}</option>)}</select></label><label>Sub-category<select required value={requestSubCategory} onChange={(event) => setRequestSubCategory(event.target.value)} disabled={!requestCategory}><option value="">{requestCategory ? "Select sub-category" : "Choose category first"}</option>{(supportCategories[requestCategory] || []).map((subCategory) => <option key={subCategory} value={subCategory}>{subCategory}</option>)}</select></label></div><label>Subject<input required value={requestTitle} onChange={(event) => setRequestTitle(event.target.value)} placeholder="What do you need help with?" /></label><label>Message<textarea required value={requestMessage} onChange={(event) => setRequestMessage(event.target.value)} placeholder="Tell us a little more..." rows="4" /></label><div className="help-modal-actions"><button type="button" onClick={() => setShowRequest(false)}>Cancel</button><button type="submit">Submit Request <ArrowRight size={15} /></button></div></form></div>}
    </div>
  );
}

export default HelpSupport;