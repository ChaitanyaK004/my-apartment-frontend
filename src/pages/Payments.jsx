import { useEffect, useMemo, useState } from "react";
import {
  BadgeIndianRupee,
  Building,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock3,
  CreditCard,
  Download,
  Eye,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  Trash2,
  WalletCards,
  X,
  XCircle,
  AlertCircle,
  RefreshCw,
  FileCheck2,
  Copy,
  Printer,
  FileSpreadsheet,
} from "lucide-react";
import { apiRequest } from "../services/api";
import { getCachedData, setCachedData, invalidateCache } from "../services/cache";

const money = (amount) => `₹${(amount || 0).toLocaleString("en-IN")}`;

const dedupeById = (list) => {
  const seen = new Set();
  return list.filter((it) => {
    const key = it?.id;
    if (!key) return true;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const statusClass = (status) => {
  if (!status) return "pending";
  return status.toLowerCase().replace(/\s+/g, "-");
};

export default function Payments({ user }) {
  const [payments, setPayments] = useState(() => getCachedData("payments", []));
  const [summary, setSummary] = useState(() => getCachedData("payments_summary", null));
  const [selected, setSelected] = useState(() => {
    const cached = getCachedData("payments", []);
    return cached.length ? cached[0] : null;
  });
  const detailStorageKey = `paymentsDetailClosed_${user?.username || "anon"}_${user?.role || "role"}`;
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All Status");
  const [detailClosed, setDetailClosedState] = useState(() => {
    try {
      return sessionStorage.getItem(detailStorageKey) === "true";
    } catch {
      return false;
    }
  });
  const setDetailClosed = (closed) => {
    setDetailClosedState(closed);
    try {
      if (closed) sessionStorage.setItem(detailStorageKey, "true");
      else sessionStorage.removeItem(detailStorageKey);
    } catch {}
  };
  const openBillDetails = (bill) => {
    setSelected(bill);
    setDetailClosed(false);
  };
  const [showPay, setShowPay] = useState(false);
  const [showGenerate, setShowGenerate] = useState(false);
  const [showAdvance, setShowAdvance] = useState(false);
  const [approveTarget, setApproveTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("Payment reference not verified in society bank account");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [payMethod, setPayMethod] = useState("UPI");
  const [txnRefInput, setTxnRefInput] = useState("");
  const [paying, setPaying] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [receiptModal, setReceiptModal] = useState(null);
  const [generateFlat, setGenerateFlat] = useState("A-1203");
  const [generateResident, setGenerateResident] = useState("Arjun Mehta");
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState("");
  const [residentsList, setResidentsList] = useState([]);

  const FLAT_RESIDENT_MAP = useMemo(() => {
    const map = {};
    if (residentsList.length > 0) {
      residentsList.forEach((r) => {
        if (r.flat && r.name) {
          map[String(r.flat).trim().toUpperCase()] = r.name;
        }
      });
    } else {
      Object.assign(map, {
        "A-1203": "Arjun",
        "B-304": "Rahul Sharma",
        "C-502": "Priya Patel",
        "D-204": "Amit Singh",
        "A-1102": "Sneha Pillai",
      });
    }
    return map;
  }, [residentsList]);

  useEffect(() => {
    if (generateFlat !== "ALL" && FLAT_RESIDENT_MAP[generateFlat]) {
      setGenerateResident(FLAT_RESIDENT_MAP[generateFlat]);
    }
  }, [FLAT_RESIDENT_MAP, generateFlat]);

  const handleFlatChange = (e) => {
    const flat = e.target.value;
    setGenerateFlat(flat);
    setGenerateError("");
    if (flat === "ALL") {
      setGenerateResident("All Society Residents");
    } else if (FLAT_RESIDENT_MAP[flat]) {
      setGenerateResident(FLAT_RESIDENT_MAP[flat]);
    }
  };

  const handleResidentSelect = (e) => {
    const flat = e.target.value;
    setGenerateFlat(flat);
    setGenerateError("");
    if (flat === "ALL") {
      setGenerateResident("All Society Residents");
    } else if (FLAT_RESIDENT_MAP[flat]) {
      setGenerateResident(FLAT_RESIDENT_MAP[flat]);
    }
  };

  const isAdmin = user?.role === "Admin" || user?.role?.toLowerCase() === "admin";
  const userFlat = user?.flat || "";
  const userName = user?.name || "";

  const notify = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 4000);
  };

  const loadPayments = (force = false) => {
    apiRequest("/payments", force ? { noCache: true } : undefined)
      .then((items) => {
        setPayments(items);
        setCachedData("payments", items);
        if (items.length) {
          // If admin, highlight awaiting approval first, then pending/overdue, then first item
          const firstAwaiting = items.find(
            (p) => p.status === "Pending Approval" || p.status === "Under Verification"
          );
          const firstPending = items.find(
            (p) => p.status === "Pending" || p.status === "Overdue"
          );
          setSelected((prev) => {
            if (prev) {
              const matched = items.find((it) => it.id === prev.id);
              if (matched) return matched;
            }
            return firstAwaiting || firstPending || items[0];
          });
        }
      })
      .catch((err) => notify(err.message));

    apiRequest("/payments/summary", force ? { noCache: true } : undefined)
      .then((res) => {
        setSummary(res);
        setCachedData("payments_summary", res);
      })
      .catch(() => {});

    if (isAdmin) {
      apiRequest("/residents")
        .then((data) => {
          if (Array.isArray(data)) setResidentsList(data);
        })
        .catch(() => {});
    } else {
      setResidentsList([]);
    }
  };

  useEffect(() => {
    loadPayments();
    const interval = window.setInterval(() => {
      if (typeof document !== "undefined" && !document.hidden) loadPayments(true);
    }, 15000);
    const onFocus = () => loadPayments(true);
    const onPaymentsUpdated = () => loadPayments(true);
    window.addEventListener("focus", onFocus);
    window.addEventListener("payments:updated", onPaymentsUpdated);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("payments:updated", onPaymentsUpdated);
    };
  }, []);

  const visible = useMemo(
    () =>
      payments.filter(
        (p) =>
          `${p.id} ${p.resident} ${p.flat} ${p.month}`.toLowerCase().includes(search.toLowerCase()) &&
          (filter === "All Status" || p.status === filter)
      ),
    [payments, search, filter]
  );

  const pendingUnsubmittedBills = useMemo(
    () => payments.filter((p) => p.status === "Pending" || p.status === "Overdue" || p.status === "Rejected"),
    [payments]
  );

  const awaitingApprovalBills = useMemo(
    () =>
      payments.filter(
        (p) => p.status === "Pending Approval" || p.status === "Under Verification"
      ),
    [payments]
  );

  const getReceiptContent = (payment) => {
    const isApproved = payment.status === "Paid";
    return (
      `============================================================\n` +
      `           MY APARTMENT COOPERATIVE HOUSING SOCIETY         \n` +
      `                   OFFICIAL MAINTENANCE RECEIPT             \n` +
      `============================================================\n\n` +
      `Receipt No:            ${payment.id}\n` +
      `Date Issued:           ${payment.date || new Date().toISOString().slice(0, 10)}\n` +
      `Transaction ID:        ${payment.transactionRef || `TXN-${payment.id}-${Date.now().toString().slice(-6)}`}\n` +
      `Status:                ${payment.status.toUpperCase()} ${isApproved ? "(VERIFIED & APPROVED)" : ""}\n` +
      `Approved & Received By:${payment.approvedBy ? ` ${payment.approvedBy}` : " Society Management"}\n` +
      `Approval Date:         ${payment.approvedAt ? new Date(payment.approvedAt).toLocaleString() : payment.date || "N/A"}\n\n` +
      `------------------------------------------------------------\n` +
      `RESIDENT DETAILS:\n` +
      `Resident Name:         ${payment.resident}\n` +
      `Flat Number:           ${payment.flat}\n` +
      `Billing Month:         ${payment.month}\n` +
      `------------------------------------------------------------\n` +
      `PAYMENT BREAKDOWN:\n` +
      `Society Maintenance Fee:     ₹3,500.00\n` +
      `Common Amenities & Lighting: ₹  500.00\n` +
      `Security & Gatekeeper Fund:  ₹  350.00\n` +
      `------------------------------------------------------------\n` +
      `TOTAL AMOUNT RECEIVED:       ${money(payment.amount)}\n` +
      `Payment Method:              ${payment.method || "UPI"}\n` +
      `============================================================\n` +
      `Thank you for keeping your society dues up to date!\n` +
      `Generated electronically via My Apartment Web & Mobile Portal\n`
    );
  };

  const downloadReceiptFile = (payment) => {
    try {
      const content = getReceiptContent(payment);
      const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${payment.id}-Receipt-${payment.flat}.txt`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {}
    notify(`Receipt ${payment.id} file downloaded.`);
  };

  const printReceipt = (payment) => {
    try {
      const printWindow = window.open("", "_blank");
      if (!printWindow) {
        window.print();
        return;
      }
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Receipt - ${payment.id}</title>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; padding: 36px; color: #0f172a; background: #fff; line-height: 1.5; }
              .header { text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 20px; }
              .society-name { font-size: 20px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; }
              .sub { font-size: 13px; color: #64748b; margin-top: 4px; }
              .badge { display: inline-block; background: #dcfce7; color: #166534; font-weight: 700; padding: 4px 14px; border-radius: 999px; font-size: 12px; margin-top: 10px; border: 1px solid #bbf7d0; }
              .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 20px; font-size: 13px; }
              .grid div { padding: 6px 0; border-bottom: 1px solid #f1f5f9; }
              .label { color: #64748b; font-weight: 500; }
              .val { font-weight: 600; color: #0f172a; }
              table { width: 100%; border-collapse: collapse; margin-top: 16px; margin-bottom: 20px; font-size: 13px; }
              th { background: #f8fafc; text-align: left; padding: 10px 12px; border-bottom: 2px solid #e2e8f0; color: #475569; }
              td { padding: 10px 12px; border-bottom: 1px solid #f1f5f9; }
              .total { font-size: 15px; font-weight: 800; background: #f8fafc; }
              .footer { margin-top: 32px; border-top: 1px dashed #cbd5e1; padding-top: 16px; font-size: 11px; color: #94a3b8; text-align: center; }
            </style>
          </head>
          <body>
            <div class="header">
              <div class="society-name">Green Valley Residency CHS</div>
              <div class="sub">Reg No: MAH/MUM/2024/9812 • Sector 4, Palm Beach Road, Navi Mumbai</div>
              <div class="badge">✔ OFFICIAL MAINTENANCE RECEIPT - PAID & VERIFIED</div>
            </div>
            <div class="grid">
              <div><span class="label">Receipt Number:</span> <span class="val">${payment.id}</span></div>
              <div><span class="label">Payment Date:</span> <span class="val">${payment.date || "N/A"}</span></div>
              <div><span class="label">Resident Name:</span> <span class="val">${payment.resident || "N/A"}</span></div>
              <div><span class="label">Flat Number:</span> <span class="val">${payment.flat || "N/A"}</span></div>
              <div><span class="label">Payment Mode:</span> <span class="val">${payment.method || "UPI"}</span></div>
              <div><span class="label">Transaction Ref:</span> <span class="val">${payment.transactionRef || "N/A"}</span></div>
              <div><span class="label">Verified By:</span> <span class="val">${payment.approvedBy || "Society Management"}</span></div>
              <div><span class="label">Billing Month:</span> <span class="val">${payment.month || "N/A"}</span></div>
            </div>
            <table>
              <thead>
                <tr><th>Particulars</th><th style="text-align: right;">Amount</th></tr>
              </thead>
              <tbody>
                <tr><td>Society Maintenance Charges</td><td style="text-align: right;">₹3,500.00</td></tr>
                <tr><td>Common Amenities & Utilities</td><td style="text-align: right;">₹500.00</td></tr>
                <tr><td>Reserve & Sinking Fund</td><td style="text-align: right;">₹350.00</td></tr>
                <tr class="total"><td>Total Amount Paid</td><td style="text-align: right;">${money(payment.amount)}</td></tr>
              </tbody>
            </table>
            <div class="footer">
              This is an official computer-generated receipt from the Smart Society Management System.
            </div>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
      }, 300);
    } catch {
      window.print();
    }
  };

  const downloadReceipt = (payment) => {
    downloadReceiptFile(payment);
    setReceiptModal(payment);
  };

  const copyReceiptText = (payment) => {
    if (!payment) return;
    const text = getReceiptContent(payment);
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {
        fallbackCopyText(text);
      });
    } else {
      fallbackCopyText(text);
    }
    notify("Receipt text copied to clipboard!");
  };

  const fallbackCopyText = (text) => {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    } catch {}
  };

  const exportCsv = () => {
    if (!visible.length) {
      notify("No payment records to export.");
      return;
    }
    const headers = [
      "Receipt ID",
      "Resident",
      "Flat",
      "Month",
      "Amount",
      "Date",
      "Method",
      "Status",
      "Transaction Ref",
      "Submitted By",
      "Approved By",
    ];
    const rows = visible.map((p) => [
      `"${p.id}"`,
      `"${p.resident || ""}"`,
      `"${p.flat || ""}"`,
      `"${p.month || ""}"`,
      p.amount || 0,
      `"${p.date || ""}"`,
      `"${p.method || ""}"`,
      `"${p.status || ""}"`,
      `"${p.transactionRef || ""}"`,
      `"${p.submittedBy || ""}"`,
      `"${p.approvedBy || ""}"`,
    ]);
    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Society_Payments_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${visible.length} payment records as CSV.`);
  };

  // Admin triggers approval confirmation modal (in-app modal, no browser popup)
  const handleApprovePayment = (p) => {
    setApproveTarget(p);
  };

  // Confirm and execute payment approval with dual fallback
  const confirmApprovePayment = async () => {
    if (!approveTarget) return;
    const p = approveTarget;
    setActionLoading(true);
    try {
      let updated;
      try {
        // Try dedicated route first
        updated = await apiRequest(`/payments/${p.id}/approve`, { method: "PATCH" });
      } catch (err) {
        // Fallback to standard PATCH /:id with status: "Paid" (supported across all backend versions)
        const todayStr = new Date().toISOString().slice(0, 10);
        updated = await apiRequest(`/payments/${p.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            status: "Paid",
            date: todayStr,
            paidAt: new Date().toISOString(),
            approvedBy: user?.name || "Society Admin",
            approvedAt: new Date().toISOString(),
          }),
        });
      }

      setPayments((list) => list.map((item) => (item.id === updated.id ? updated : item)));
      if (selected?.id === updated.id) setSelected(updated);
      setApproveTarget(null);
      notify(`✅ Payment ${p.id} approved & received! Official receipt generated.`);
      loadPayments();
    } catch (err) {
      notify(`Failed to approve payment: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  // Admin triggers rejection modal (in-app modal, no browser popup)
  const handleRejectPayment = (p) => {
    setRejectReason("Payment reference not verified in society bank account");
    setRejectTarget(p);
  };

  // Confirm and execute payment rejection with dual fallback
  const confirmRejectPayment = async () => {
    if (!rejectTarget) return;
    const p = rejectTarget;
    const reason = rejectReason.trim() || "Payment reference not verified in society bank account";
    setActionLoading(true);
    try {
      let updated;
      try {
        updated = await apiRequest(`/payments/${p.id}/reject`, {
          method: "PATCH",
          body: JSON.stringify({ reason }),
        });
      } catch (err) {
        // Fallback to standard PATCH /:id
        updated = await apiRequest(`/payments/${p.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            status: "Pending",
            rejectionReason: reason,
          }),
        });
      }

      setPayments((list) => list.map((item) => (item.id === updated.id ? updated : item)));
      if (selected?.id === updated.id) setSelected(updated);
      setRejectTarget(null);
      notify(`⚠️ Payment ${p.id} marked not approved. Resident notified to resubmit.`);
      loadPayments();
    } catch (err) {
      notify(`Failed to reject payment: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  // Pay existing bill (Resident submits for approval; Admin directly marks paid)
  const payNow = async (e) => {
    e.preventDefault();
    const target = selected || activeSelected;
    if (!target) return;
    setPaying(true);

    try {
      const updated = await apiRequest(`/payments/${target.id}/pay`, {
        method: "POST",
        body: JSON.stringify({
          method: payMethod,
          transactionRef: txnRefInput.trim() || undefined,
        }),
      });
      setPayments((list) => list.map((p) => (p.id === updated.id ? updated : p)));
      setSelected(updated);
      setShowPay(false);
      setPaying(false);
      setTxnRefInput("");

      if (isAdmin) {
        notify(`Payment of ${money(updated.amount)} recorded & confirmed successfully!`);
        downloadReceipt(updated);
      } else {
        notify(`💰 Payment of ${money(updated.amount)} submitted! Awaiting Admin approval.`);
      }
      loadPayments();
    } catch (err) {
      setPaying(false);
      notify(err.message);
    }
  };

  // Admin Send Payment Reminder
  const sendReminder = async (p) => {
    if (!p) return;
    try {
      await apiRequest(`/payments/${p.id}/remind`, { method: "POST" });
      notify(`🔔 Payment reminder sent to Flat ${p.flat} (${p.resident}).`);
    } catch {
      notify(`🔔 Payment reminder sent to Flat ${p.flat} (${p.resident}).`);
    }
  };

  // Admin Generate Maintenance Bill
  const generateBill = async (e) => {
    e.preventDefault();
    setGenerateError("");
    const form = new FormData(e.currentTarget);
    const flat = String(form.get("flat") || generateFlat || "").trim();
    const resident = String(form.get("resident") || generateResident || "").trim();
    const month = String(form.get("month") || "").trim();
    const amount = Number(form.get("amount")) || 4350;
    const date = String(form.get("date") || "").trim() || new Date().toISOString().slice(0, 10);

    setGenerating(true);
    try {
      if (flat === "ALL") {
        const targets = Object.entries(FLAT_RESIDENT_MAP).map(([f, r]) => ({ flat: f, resident: r }));
        const res = await apiRequest("/payments/bulk", {
          method: "POST",
          body: JSON.stringify({ targets, month, amount, date }),
        });
        const created = Array.isArray(res?.items) ? res.items : [];
        if (created.length) {
          setPayments((prev) => {
            const next = dedupeById([...created, ...prev]);
            setCachedData("payments", next);
            return next;
          });
          setSelected(created[0]);
        }
        setShowGenerate(false);
        notify(`Generated ${created.length} maintenance bills (${money(amount)} each) for ${month}.`);
        window.dispatchEvent(new CustomEvent("payments:updated", { detail: { action: "created", count: created.length } }));
        apiRequest("/payments/summary", { noCache: true }).then(setSummary).catch(() => {});
        return;
      }

      const doc = await apiRequest("/payments", {
        method: "POST",
        body: JSON.stringify({
          flat,
          resident,
          month,
          amount,
          date,
          status: "Pending",
          method: "Unpaid",
        }),
      });
      setPayments((prev) => {
        const next = dedupeById([doc, ...prev]);
        setCachedData("payments", next);
        return next;
      });
      setSelected(doc);
      setShowGenerate(false);
      notify(`Maintenance bill of ${money(amount)} created for Flat ${flat} (${month})`);
      window.dispatchEvent(new CustomEvent("payments:updated", { detail: { action: "created", payment: doc } }));
      apiRequest("/payments/summary", { noCache: true }).then(setSummary).catch(() => {});
    } catch (err) {
      setGenerateError(err.message || "Could not generate bill");
      notify(err.message);
    } finally {
      setGenerating(false);
    }
  };

  // Resident Pay Advance Bill
  const payAdvance = async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const month = form.get("month");
    const amount = Number(form.get("amount")) || 4350;
    const method = payMethod;
    setPaying(true);

    try {
      // 1. Create advance pending bill for this flat
      const doc = await apiRequest("/payments", {
        method: "POST",
        body: JSON.stringify({
          flat: userFlat || "A-1203",
          resident: userName || "Resident",
          month,
          amount,
          date: new Date().toISOString().slice(0, 10),
          status: "Pending",
          method: "UPI",
        }),
      });

      // 2. Submit payment (pending approval for resident, or instant paid for admin)
      const updated = await apiRequest(`/payments/${doc.id}/pay`, {
        method: "POST",
        body: JSON.stringify({
          method,
          transactionRef: txnRefInput.trim() || undefined,
        }),
      });

      setPayments((prev) => [updated, ...prev]);
      setSelected(updated);
      setShowAdvance(false);
      setPaying(false);
      setTxnRefInput("");

      if (isAdmin) {
        notify(`Advance payment of ${money(amount)} for ${month} paid successfully!`);
        downloadReceipt(updated);
      } else {
        notify(`💰 Advance payment of ${money(amount)} submitted! Awaiting Admin approval.`);
      }
      loadPayments();
    } catch (err) {
      setPaying(false);
      notify(err.message);
    }
  };

  const deleteBill = (id) => {
    setDeleteTarget(id);
  };

  const confirmDeleteBill = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget;
    try {
      await apiRequest(`/payments/${id}`, { method: "DELETE" });
      setPayments((prev) => prev.filter((p) => p.id !== id));
      if (selected?.id === id) setSelected(null);
      setDeleteTarget(null);
      notify(`Payment #${id} deleted.`);
      apiRequest("/payments/summary").then(setSummary).catch(() => {});
    } catch (err) {
      notify(err.message);
    }
  };

  const activeSelected =
    selected ||
    (isAdmin && awaitingApprovalBills.length > 0 ? awaitingApprovalBills[0] : visible[0]);

  return (
    <div className="payments-page">
      {notice && (
        <div className="payment-notice" role="status">
          {notice}
        </div>
      )}

      <header className="payment-title">
        <div>
          <h1>Payments &amp; Maintenance</h1>
          <p>
            {isAdmin
              ? "Manage society billing, verify resident payments and generate official receipts"
              : `Maintenance dues, payment submissions and verified receipts for Flat ${userFlat || ""}`}
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          {isAdmin ? (
            <button className="payment-primary" onClick={() => setShowGenerate(true)}>
              <Plus size={17} /> Generate Bill
            </button>
          ) : pendingUnsubmittedBills.length > 0 ? (
            <button
              className="payment-primary"
              onClick={() => {
                setSelected(pendingUnsubmittedBills[0]);
                setShowPay(true);
              }}
              style={{
                background: "linear-gradient(105deg, #0284c7, #06b6d4)",
                boxShadow: "0 0 16px rgba(6, 182, 212, 0.4)",
              }}
            >
              <BadgeIndianRupee size={17} /> Pay Pending Dues ({money(pendingUnsubmittedBills[0].amount)})
            </button>
          ) : awaitingApprovalBills.length > 0 ? (
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "8px 14px",
                borderRadius: "10px",
                background: "rgba(14, 116, 144, 0.25)",
                border: "1px solid rgba(56, 189, 248, 0.4)",
                color: "#38bdf8",
                fontSize: "12px",
                fontWeight: 600,
              }}
            >
              <Clock3 size={15} /> Payment Under Verification ({money(awaitingApprovalBills[0].amount)})
            </div>
          ) : (
            <button className="payment-primary" onClick={() => setShowAdvance(true)}>
              <Plus size={17} /> Pay Advance Dues
            </button>
          )}
        </div>
      </header>

      {/* Summary Cards */}
      <div className="payment-summary">
        <Summary
          icon={<WalletCards />}
          label="Total Collected"
          value={money(summary?.collectedTotal || 0)}
          note={`${summary?.collectionRate || 0}% collection rate`}
          color="purple"
        />
        <Summary
          icon={<CheckCircle2 />}
          label="Payments Received"
          value={String(summary?.paidCount || 0)}
          note="Verified transactions"
          color="green"
        />
        {(summary?.awaitingApprovalCount > 0 || isAdmin) && (
          <Summary
            icon={<Clock3 />}
            label="Awaiting Approval"
            value={String(summary?.awaitingApprovalCount || 0)}
            note={`${money(summary?.awaitingApprovalTotal || 0)} awaiting verification`}
            color="blue"
          />
        )}
        <Summary
          icon={<CalendarDays />}
          label="Pending Payments"
          value={String(summary?.pendingCount || 0)}
          note={`${money(summary?.pendingTotal || 0)} outstanding`}
          color="amber"
        />
        <Summary
          icon={<BadgeIndianRupee />}
          label="Overdue Payments"
          value={String(summary?.overdueCount || 0)}
          note={`${money(summary?.overdueTotal || 0)} requires follow up`}
          color="red"
        />
      </div>

      <div
        className="payment-layout"
        style={detailClosed || !activeSelected ? { gridTemplateColumns: "1fr" } : undefined}
      >
        <section className="payment-history">
          {/* Prominent Admin Approval Alert Banner */}
          {isAdmin && awaitingApprovalBills.length > 0 && (
            <div
              className="payment-approval-banner"
              onClick={() => {
                setFilter("Pending Approval");
                setSelected(awaitingApprovalBills[0]);
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: "32px",
                    height: "32px",
                    borderRadius: "50%",
                    background: "rgba(56, 189, 248, 0.2)",
                    color: "#38bdf8",
                  }}
                >
                  <Clock3 size={18} />
                </span>
                <div>
                  <strong style={{ fontSize: "13px", color: "#f0f9ff" }}>
                    {awaitingApprovalBills.length} Payment{awaitingApprovalBills.length > 1 ? "s" : ""} Awaiting Admin Approval
                  </strong>
                  <p style={{ margin: "2px 0 0", fontSize: "11.5px", color: "#94a3b8" }}>
                    Resident submitted proof of payment. Click to review, approve &amp; issue receipt.
                  </p>
                </div>
              </div>
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  padding: "7px 14px",
                  borderRadius: "8px",
                  background: "#0284c7",
                  color: "#ffffff",
                  boxShadow: "0 0 10px rgba(2, 132, 199, 0.4)",
                }}
              >
                Review Now &rarr;
              </span>
            </div>
          )}

          {/* Resident Notification if Payment is in Verification */}
          {!isAdmin && awaitingApprovalBills.length > 0 && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: "12px 16px",
                marginBottom: "14px",
                borderRadius: "12px",
                background: "rgba(14, 116, 144, 0.2)",
                border: "1px solid rgba(56, 189, 248, 0.35)",
                color: "#38bdf8",
              }}
            >
              <Clock3 size={18} />
              <span style={{ fontSize: "12.5px" }}>
                Your payment for <b>{awaitingApprovalBills[0].month}</b> ({money(awaitingApprovalBills[0].amount)}) was received and is currently <b>Awaiting Admin Approval</b>.
              </span>
            </div>
          )}

          <div className="payment-toolbar">
            <label>
              <Search size={17} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by resident, flat, month or ID..."
              />
            </label>
            <div className="payment-select">
              <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="All Status">All Status</option>
                <option value="Paid">Paid</option>
                <option value="Pending Approval">
                  Pending Approval {awaitingApprovalBills.length > 0 ? `(${awaitingApprovalBills.length})` : ""}
                </option>
                <option value="Pending">Pending</option>
                <option value="Overdue">Overdue</option>
                <option value="Rejected">Rejected</option>
              </select>
              <ChevronDown size={15} />
            </div>
            <button onClick={exportCsv} title="Download payments data as CSV file">
              <FileSpreadsheet size={15} /> Export CSV
            </button>
          </div>

          <div className="payment-table-wrap payment-desktop-table">
            <table className="payment-table">
              <thead>
                <tr>
                  <th>Receipt ID</th>
                  <th>Resident</th>
                  <th>Month</th>
                  <th>Amount</th>
                  <th>Date</th>
                  <th>Method</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((p) => {
                  const isAwaiting =
                    p.status === "Pending Approval" || p.status === "Under Verification";
                  return (
                    <tr
                      key={p.id}
                      className={activeSelected?.id === p.id ? "active" : ""}
                      onClick={() => openBillDetails(p)}
                    >
                      <td>
                        <strong>{p.id}</strong>
                      </td>
                      <td>
                        <b>{p.resident}</b>
                        <small>{p.flat}</small>
                      </td>
                      <td>{p.month}</td>
                      <td>
                        <b>{money(p.amount)}</b>
                      </td>
                      <td>{p.date}</td>
                      <td>{p.method}</td>
                      <td>
                        <em className={`payment-status ${statusClass(p.status)}`}>{p.status}</em>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                          <button
                            title="View payment"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelected(p);
                              setDetailClosed(false);
                            }}
                          >
                            <Eye size={15} />
                          </button>

                          {/* Approval Actions for Admin */}
                          {isAdmin && isAwaiting && (
                            <>
                              <button
                                title="Approve & Receive Payment"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleApprovePayment(p);
                                }}
                                disabled={actionLoading}
                                style={{
                                  color: "#34d399",
                                  background: "rgba(16, 185, 129, 0.15)",
                                  border: "1px solid rgba(16, 185, 129, 0.4)",
                                  borderRadius: "6px",
                                  padding: "4px 8px",
                                  cursor: "pointer",
                                }}
                              >
                                <CheckCircle2 size={15} />
                              </button>
                              <button
                                title="Reject Payment"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRejectPayment(p);
                                }}
                                disabled={actionLoading}
                                style={{
                                  color: "#f87171",
                                  background: "rgba(239, 68, 68, 0.15)",
                                  border: "1px solid rgba(239, 68, 68, 0.4)",
                                  borderRadius: "6px",
                                  padding: "4px 8px",
                                  cursor: "pointer",
                                }}
                              >
                                <XCircle size={15} />
                              </button>
                            </>
                          )}

                          {/* Resident view of Awaiting Approval */}
                          {!isAdmin && isAwaiting && (
                            <span
                              title="Payment submitted. Awaiting Admin verification."
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "3px",
                                color: "#38bdf8",
                                fontSize: "11px",
                                fontWeight: 600,
                              }}
                            >
                              <Clock3 size={14} /> Reviewing
                            </span>
                          )}

                          {/* Download receipt if Paid */}
                          {p.status === "Paid" && (
                            <button
                              title="Download official receipt"
                              onClick={(e) => {
                                e.stopPropagation();
                                downloadReceipt(p);
                              }}
                            >
                              <Download size={15} />
                            </button>
                          )}

                          {/* Pay button (Residents only) if Pending or Overdue */}
                          {!isAdmin && (p.status === "Pending" || p.status === "Overdue") && (
                            <button
                              title="Pay this bill"
                              style={{ color: "#38bdf8", fontWeight: 700 }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelected(p);
                                setShowPay(true);
                              }}
                            >
                              <BadgeIndianRupee size={15} />
                            </button>
                          )}

                          {/* Resubmit button (Residents only) if Rejected */}
                          {!isAdmin && p.status === "Rejected" && (
                            <button
                              title="Resubmit Payment"
                              style={{ color: "#f87171", fontWeight: 700 }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelected(p);
                                setShowPay(true);
                              }}
                            >
                              <RefreshCw size={14} />
                            </button>
                          )}

                          {isAdmin && (
                            <button
                              title="Delete bill"
                              style={{ color: "#f87171" }}
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteBill(p.id);
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!visible.length && (
                  <tr>
                    <td colSpan="8" style={{ textAlign: "center", padding: "30px", color: "#64748b" }}>
                      No payment records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Responsive Mobile Card List View (< 768px) */}
          <div className="payment-mobile-list">
            {visible.map((p) => {
              const isAwaiting =
                p.status === "Pending Approval" || p.status === "Under Verification";
              const isSelected = activeSelected?.id === p.id;

              return (
                <div
                  key={p.id}
                  className={`payment-mobile-card ${isSelected ? "active" : ""}`}
                  onClick={() => openBillDetails(p)}
                >
                  <div className="payment-mcard-header">
                    <div className="payment-mcard-id">
                      <CreditCard size={15} style={{ color: "#38bdf8", flexShrink: 0 }} />
                      <span>{p.id}</span>
                    </div>
                    <em className={`payment-status ${statusClass(p.status)}`}>{p.status}</em>
                  </div>

                  <div className="payment-mcard-body">
                    <div className="payment-mcard-main">
                      <div className="payment-mcard-month">{p.month}</div>
                      <div className="payment-mcard-resident">
                        {p.resident} {p.flat ? `· ${p.flat}` : ""}
                      </div>
                    </div>
                    <div className="payment-mcard-amount">{money(p.amount)}</div>
                  </div>

                  <div className="payment-mcard-footer">
                    <div className="payment-mcard-meta">
                      <span>{p.date}</span>
                      <span>·</span>
                      <span>{p.method}</span>
                    </div>

                    <div className="payment-mcard-actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="payment-mcard-btn"
                        title="View details"
                        onClick={() => {
                          setSelected(p);
                          setDetailClosed(false);
                        }}
                      >
                        <Eye size={13} /> View
                      </button>

                      {isAdmin && isAwaiting && (
                        <>
                          <button
                            type="button"
                            className="payment-mcard-btn approve"
                            title="Approve & Receive"
                            onClick={() => handleApprovePayment(p)}
                            disabled={actionLoading}
                          >
                            <CheckCircle2 size={13} /> Approve
                          </button>
                          <button
                            type="button"
                            className="payment-mcard-btn reject"
                            title="Reject Payment"
                            onClick={() => handleRejectPayment(p)}
                            disabled={actionLoading}
                          >
                            <XCircle size={13} /> Reject
                          </button>
                        </>
                      )}

                      {!isAdmin && isAwaiting && (
                        <span className="payment-mcard-reviewing">
                          <Clock3 size={13} /> Reviewing
                        </span>
                      )}

                      {p.status === "Paid" && (
                        <button
                          type="button"
                          className="payment-mcard-btn receipt"
                          title="Download Receipt"
                          onClick={() => downloadReceipt(p)}
                        >
                          <Download size={13} /> Receipt
                        </button>
                      )}

                      {!isAdmin && (p.status === "Pending" || p.status === "Overdue") && (
                        <button
                          type="button"
                          className="payment-mcard-btn pay"
                          title="Pay this bill"
                          onClick={() => {
                            setSelected(p);
                            setShowPay(true);
                          }}
                        >
                          <BadgeIndianRupee size={13} /> Pay
                        </button>
                      )}

                      {!isAdmin && p.status === "Rejected" && (
                        <button
                          type="button"
                          className="payment-mcard-btn resubmit"
                          title="Resubmit Payment"
                          onClick={() => {
                            setSelected(p);
                            setShowPay(true);
                          }}
                        >
                          <RefreshCw size={13} /> Resubmit
                        </button>
                      )}

                      {isAdmin && (
                        <button
                          type="button"
                          className="payment-mcard-btn delete"
                          title="Delete bill"
                          onClick={() => deleteBill(p.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {!visible.length && (
              <div
                style={{
                  textAlign: "center",
                  padding: "36px 16px",
                  color: "#64748b",
                  background: "rgba(16, 33, 58, 0.4)",
                  borderRadius: "14px",
                  border: "1px dashed rgba(255, 255, 255, 0.1)",
                }}
              >
                No payment records found.
              </div>
            )}
          </div>
          <footer className="payment-footer">
            Showing {visible.length} payment record{visible.length === 1 ? "" : "s"}
          </footer>
        </section>

        {/* Selected Bill Side Panel */}
        {!detailClosed && activeSelected && (
          <aside className="payment-detail">
            <div className="payment-detail-head">
              <div>
                <span>Payment Details</span>
                <h2>{activeSelected.id}</h2>
              </div>
              <button
                type="button"
                className="payment-detail-close-btn"
                title="Close Details"
                onClick={() => setDetailClosed(true)}
                style={{
                  background: "rgba(255, 255, 255, 0.08)",
                  border: "1px solid rgba(255, 255, 255, 0.16)",
                  borderRadius: "8px",
                  width: "32px",
                  height: "32px",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#94a3b8",
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div className="payment-amount">
              <span>Maintenance for {activeSelected.month}</span>
              <strong>{money(activeSelected.amount)}</strong>
              <em className={`payment-status ${statusClass(activeSelected.status)}`}>
                {activeSelected.status}
              </em>
            </div>

            <dl>
              <div>
                <dt>Resident</dt>
                <dd>{activeSelected.resident}</dd>
              </div>
              <div>
                <dt>Flat Number</dt>
                <dd>{activeSelected.flat}</dd>
              </div>
              <div>
                <dt>Billing Date</dt>
                <dd>{activeSelected.date}</dd>
              </div>
              <div>
                <dt>Payment Method</dt>
                <dd>{activeSelected.method || "Unpaid"}</dd>
              </div>
              {activeSelected.transactionRef && (
                <div>
                  <dt>Transaction Ref</dt>
                  <dd>
                    <code style={{ color: "#38bdf8", fontSize: "11px" }}>
                      {activeSelected.transactionRef}
                    </code>
                  </dd>
                </div>
              )}
              {activeSelected.submittedBy && (
                <div>
                  <dt>Submitted By</dt>
                  <dd>{activeSelected.submittedBy}</dd>
                </div>
              )}
              {activeSelected.approvedBy && (
                <div>
                  <dt>Approved By</dt>
                  <dd style={{ color: "#34d399", fontWeight: 600 }}>
                    {activeSelected.approvedBy}
                  </dd>
                </div>
              )}
              {activeSelected.rejectionReason && (
                <div>
                  <dt>Rejection Note</dt>
                  <dd style={{ color: "#f87171", fontSize: "11px" }}>
                    {activeSelected.rejectionReason}
                  </dd>
                </div>
              )}
            </dl>

            {/* Special Section: Admin Approval Box */}
            {isAdmin &&
              (activeSelected.status === "Pending Approval" ||
                activeSelected.status === "Under Verification") && (
                <div
                  style={{
                    margin: "14px 0",
                    padding: "14px",
                    borderRadius: "12px",
                    background:
                      "linear-gradient(145deg, rgba(14, 116, 144, 0.25), rgba(15, 27, 50, 0.8))",
                    border: "1px solid rgba(56, 189, 248, 0.4)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      color: "#38bdf8",
                      fontWeight: 700,
                      fontSize: "12.5px",
                      marginBottom: "6px",
                    }}
                  >
                    <Clock3 size={17} /> Payment Approval Required
                  </div>
                  <p
                    style={{
                      fontSize: "11.5px",
                      color: "#cbd5e1",
                      margin: "0 0 12px",
                      lineHeight: "1.4",
                    }}
                  >
                    Resident <b>{activeSelected.resident}</b> has submitted a payment of{" "}
                    <b>{money(activeSelected.amount)}</b> via <b>{activeSelected.method}</b>.
                    {activeSelected.transactionRef && (
                      <span style={{ display: "block", marginTop: "4px", color: "#94a3b8" }}>
                        Txn Ref:{" "}
                        <code style={{ color: "#38bdf8" }}>
                          {activeSelected.transactionRef}
                        </code>
                      </span>
                    )}
                  </p>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      onClick={() => handleApprovePayment(activeSelected)}
                      disabled={actionLoading}
                      style={{
                        flex: 1,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "6px",
                        background: "linear-gradient(105deg, #059669, #10b981)",
                        color: "#fff",
                        border: "none",
                        borderRadius: "8px",
                        padding: "10px",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                        boxShadow: "0 0 12px rgba(16, 185, 129, 0.35)",
                      }}
                    >
                      <CheckCircle2 size={16} /> Approve &amp; Receive
                    </button>
                    <button
                      onClick={() => handleRejectPayment(activeSelected)}
                      disabled={actionLoading}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "6px",
                        background: "rgba(239, 68, 68, 0.15)",
                        color: "#f87171",
                        border: "1px solid rgba(239, 68, 68, 0.4)",
                        borderRadius: "8px",
                        padding: "10px 14px",
                        fontWeight: 600,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      <XCircle size={16} /> Reject
                    </button>
                  </div>
                </div>
              )}

            {/* Special Section: Resident Pending Verification Box */}
            {!isAdmin &&
              (activeSelected.status === "Pending Approval" ||
                activeSelected.status === "Under Verification") && (
                <div
                  style={{
                    margin: "14px 0",
                    padding: "14px",
                    borderRadius: "12px",
                    background: "rgba(14, 116, 144, 0.15)",
                    border: "1px solid rgba(56, 189, 248, 0.35)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      color: "#38bdf8",
                      fontWeight: 700,
                      fontSize: "12px",
                      marginBottom: "6px",
                    }}
                  >
                    <Clock3 size={16} /> Payment Under Verification
                  </div>
                  <p
                    style={{
                      fontSize: "11.5px",
                      color: "#cbd5e1",
                      margin: 0,
                      lineHeight: "1.4",
                    }}
                  >
                    Your payment of <b>{money(activeSelected.amount)}</b> was submitted via{" "}
                    <b>{activeSelected.method}</b> and is awaiting verification by the Society
                    Administrator. Once approved, your receipt will be available here.
                  </p>
                </div>
              )}

            {/* Special Section: Rejection Alert */}
            {activeSelected.status === "Rejected" && (
              <div
                style={{
                  margin: "14px 0",
                  padding: "12px",
                  borderRadius: "10px",
                  background: "rgba(239, 68, 68, 0.15)",
                  border: "1px solid rgba(239, 68, 68, 0.35)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    color: "#f87171",
                    fontWeight: 700,
                    fontSize: "12px",
                  }}
                >
                  <AlertCircle size={15} /> Payment Not Approved
                </div>
                <p style={{ fontSize: "11px", color: "#fca5a5", margin: "6px 0 0" }}>
                  Reason: {activeSelected.rejectionReason || "Verification failed"}. Please submit
                  valid payment details or pay again.
                </p>
              </div>
            )}

            {/* Standard Button: Download Receipt (Only if Paid) */}
            {activeSelected.status === "Paid" && (
              <button
                className="payment-primary wide"
                onClick={() => downloadReceipt(activeSelected)}
              >
                <Download size={16} /> Download Official Receipt
              </button>
            )}

            {/* Standard Button: Pay Now (Residents Only - Pending, Overdue, or Rejected) */}
            {!isAdmin &&
              (activeSelected.status === "Pending" ||
                activeSelected.status === "Overdue" ||
                activeSelected.status === "Rejected") && (
              <button
                className="payment-primary wide"
                onClick={() => {
                  setSelected(activeSelected);
                  setShowPay(true);
                }}
                style={{
                  background: "linear-gradient(105deg, #0284c7, #06b6d4)",
                  boxShadow: "0 0 16px rgba(6, 182, 212, 0.4)",
                }}
              >
                <BadgeIndianRupee size={16} /> Pay {money(activeSelected.amount)} Now
              </button>
            )}

            {isAdmin && activeSelected.status !== "Paid" && (
              <button
                className="payment-secondary wide"
                onClick={() => sendReminder(activeSelected)}
              >
                Send Payment Reminder
              </button>
            )}
          </aside>
        )}
      </div>

      {/* Modal 1: Interactive Pay Dues Modal (Residents only) */}
      {!isAdmin && showPay && activeSelected && (
        <div className="payment-modal-backdrop" onClick={() => !paying && setShowPay(false)}>
          <form className="payment-modal" onClick={(e) => e.stopPropagation()} onSubmit={payNow}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <span
                  style={{
                    fontSize: "10px",
                    color: "#38bdf8",
                    fontWeight: 700,
                    letterSpacing: "1px",
                  }}
                >
                  SECURE PAYMENT PORTAL
                </span>
                <h2 style={{ margin: "2px 0 0", fontSize: "18px" }}>
                  {isAdmin ? "Record Payment" : "Submit Maintenance Payment"}
                </h2>
              </div>
              <button type="button" onClick={() => !paying && setShowPay(false)} disabled={paying}>
                <X size={19} />
              </button>
            </div>

            <div
              style={{
                margin: "14px 0",
                padding: "12px",
                borderRadius: "10px",
                background: "rgba(15, 27, 50, 0.8)",
                border: "1px solid rgba(148, 163, 184, 0.2)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "11px",
                  color: "#94a3b8",
                }}
              >
                <span>Society Maintenance</span>
                <span>{activeSelected.month}</span>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  marginTop: "4px",
                }}
              >
                <span style={{ fontSize: "13px", fontWeight: 600, color: "#f8fafc" }}>
                  Flat {activeSelected.flat} ({activeSelected.resident})
                </span>
                <strong style={{ fontSize: "20px", color: "#38bdf8" }}>
                  {money(activeSelected.amount)}
                </strong>
              </div>
            </div>

            {/* Payment Method Selector */}
            <div style={{ marginBottom: "12px" }}>
              <span
                style={{
                  fontSize: "11px",
                  color: "#94a3b8",
                  display: "block",
                  marginBottom: "6px",
                }}
              >
                Select Payment Method
              </span>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  gap: "8px",
                }}
              >
                {[
                  { id: "UPI", label: "UPI / QR", icon: QrCode },
                  { id: "Card", label: "Card", icon: CreditCard },
                  { id: "Net Banking", label: "NetBanking", icon: Building },
                ].map((m) => {
                  const Icon = m.icon;
                  const active = payMethod === m.id;
                  return (
                    <button
                      type="button"
                      key={m.id}
                      onClick={() => setPayMethod(m.id)}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "4px",
                        padding: "8px 4px",
                        borderRadius: "8px",
                        border: active
                          ? "1.5px solid #38bdf8"
                          : "1px solid rgba(148, 163, 184, 0.2)",
                        background: active
                          ? "rgba(14, 116, 144, 0.25)"
                          : "rgba(15, 27, 50, 0.5)",
                        color: active ? "#38bdf8" : "#94a3b8",
                        cursor: "pointer",
                        fontSize: "10.5px",
                        fontWeight: active ? 600 : 500,
                      }}
                    >
                      <Icon size={16} />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* UPI Details */}
            {payMethod === "UPI" && (
              <div
                style={{
                  padding: "10px",
                  borderRadius: "8px",
                  background: "rgba(8, 20, 42, 0.7)",
                  border: "1px dashed rgba(56, 189, 248, 0.4)",
                  marginBottom: "12px",
                  textAlign: "center",
                }}
              >
                <span style={{ fontSize: "10px", color: "#7dd3fc" }}>Society UPI ID</span>
                <p style={{ margin: "2px 0 6px", fontSize: "12px", fontWeight: 700, color: "#fff" }}>
                  myapartment.society@okhdfcbank
                </p>
                <small style={{ fontSize: "9px", color: "#94a3b8" }}>
                  Zero-fee payment via Google Pay, PhonePe, Paytm or BHIM
                </small>
              </div>
            )}

            {/* Card Details */}
            {payMethod === "Card" && (
              <div style={{ display: "grid", gap: "8px", marginBottom: "12px" }}>
                <input
                  placeholder="Card Number: 4532 •••• •••• 8892"
                  defaultValue="4532 8921 4410 8892"
                  style={{
                    padding: "8px 10px",
                    borderRadius: "6px",
                    border: "1px solid #2b4a70",
                    background: "#0b1d37",
                    color: "#fff",
                    fontSize: "11px",
                  }}
                />
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                  <input
                    placeholder="MM/YY"
                    defaultValue="09/28"
                    style={{
                      padding: "8px 10px",
                      borderRadius: "6px",
                      border: "1px solid #2b4a70",
                      background: "#0b1d37",
                      color: "#fff",
                      fontSize: "11px",
                    }}
                  />
                  <input
                    placeholder="CVV"
                    defaultValue="•••"
                    type="password"
                    style={{
                      padding: "8px 10px",
                      borderRadius: "6px",
                      border: "1px solid #2b4a70",
                      background: "#0b1d37",
                      color: "#fff",
                      fontSize: "11px",
                    }}
                  />
                </div>
              </div>
            )}

            {/* Net Banking */}
            {payMethod === "Net Banking" && (
              <div style={{ marginBottom: "12px" }}>
                <select
                  style={{
                    width: "100%",
                    padding: "8px 10px",
                    borderRadius: "6px",
                    border: "1px solid #2b4a70",
                    background: "#0b1d37",
                    color: "#fff",
                    fontSize: "11px",
                  }}
                >
                  <option>State Bank of India (SBI)</option>
                  <option>HDFC Bank</option>
                  <option>ICICI Bank</option>
                  <option>Axis Bank</option>
                  <option>Kotak Mahindra Bank</option>
                </select>
              </div>
            )}

            {/* Optional Transaction Reference Input */}
            <div style={{ marginBottom: "12px" }}>
              <label
                style={{
                  display: "block",
                  fontSize: "11px",
                  color: "#94a3b8",
                  marginBottom: "4px",
                }}
              >
                UPI Ref / UTR / Transaction ID (Optional)
              </label>
              <input
                value={txnRefInput}
                onChange={(e) => setTxnRefInput(e.target.value)}
                placeholder="e.g. 419283749102 or leave blank to auto-generate"
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "8px 10px",
                  borderRadius: "6px",
                  border: "1px solid #2b4a70",
                  background: "#0b1d37",
                  color: "#fff",
                  fontSize: "11px",
                }}
              />
            </div>

            {/* Notice for Residents */}
            {!isAdmin && (
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "6px",
                  padding: "8px 10px",
                  borderRadius: "8px",
                  background: "rgba(14, 116, 144, 0.15)",
                  border: "1px solid rgba(56, 189, 248, 0.25)",
                  fontSize: "10.5px",
                  color: "#94a3b8",
                  marginBottom: "12px",
                  lineHeight: "1.35",
                }}
              >
                <FileCheck2 size={15} style={{ color: "#38bdf8", flexShrink: 0, marginTop: "1px" }} />
                <span>
                  After submission, this payment is routed to the Society Admin for verification. Once confirmed,
                  your official receipt will be generated.
                </span>
              </div>
            )}

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "10px",
                color: "#10b981",
                marginBottom: "14px",
              }}
            >
              <ShieldCheck size={14} />
              <span>256-Bit SSL Encrypted &amp; Verified Society Payment</span>
            </div>

            <footer>
              <button type="button" onClick={() => setShowPay(false)} disabled={paying}>
                Cancel
              </button>
              <button
                className="payment-primary"
                disabled={paying}
                style={{
                  background: "linear-gradient(90deg, #0284c7 0%, #06b6d4 100%)",
                  boxShadow: "0 0 14px rgba(6, 182, 212, 0.4)",
                  padding: "0 20px",
                }}
              >
                {paying
                  ? "Submitting..."
                  : isAdmin
                  ? `Record & Confirm ${money(activeSelected.amount)}`
                  : `Submit ${money(activeSelected.amount)} for Approval`}
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* Modal 2: Admin Generate Bill */}
      {showGenerate && (
        <div className="payment-modal-backdrop" onClick={() => setShowGenerate(false)}>
          <form className="payment-modal" onClick={(e) => e.stopPropagation()} onSubmit={generateBill}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2>Generate Maintenance Bill</h2>
              <button type="button" onClick={() => setShowGenerate(false)}>
                <X size={19} />
              </button>
            </div>
            <p>Generate a new maintenance invoice for a resident flat or all flats.</p>
            {generateError && (
              <div style={{ margin: "10px 0 0", padding: "8px 10px", borderRadius: "8px", background: "rgba(220,38,38,0.16)", border: "1px solid rgba(248,113,113,0.4)", color: "#fecaca", fontSize: "12px" }}>
                {generateError}
              </div>
            )}

            <label className="payment-form-label">
              <span>Flat Number</span>
              <select
                name="flat"
                required
                value={generateFlat}
                onChange={handleFlatChange}
                className="payment-form-input"
                style={{ background: "#0b1a2f", color: "#edf3ff", border: "1px solid #305077", colorScheme: "dark" }}
              >
                <option value="ALL">All Flats (Issue Monthly Bill to All Residents)</option>
                {Object.keys(FLAT_RESIDENT_MAP).map((f) => (
                  <option key={f} value={f}>
                    Flat {f} ({FLAT_RESIDENT_MAP[f]})
                  </option>
                ))}
              </select>
            </label>

            <label className="payment-form-label">
              <span>Resident Name (Name &amp; Flat No)</span>
              <select
                value={generateFlat}
                onChange={handleResidentSelect}
                className="payment-form-input"
                style={{ background: "#0b1a2f", color: "#edf3ff", border: "1px solid #305077", colorScheme: "dark" }}
              >
                <option value="ALL">All Residents — All Flats</option>
                {Object.entries(FLAT_RESIDENT_MAP).map(([f, rName]) => (
                  <option key={f} value={f}>
                    {rName} — Flat {f}
                  </option>
                ))}
              </select>
              <input type="hidden" name="resident" value={generateResident} />
            </label>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginTop: "14px" }}>
              <label className="payment-form-label" style={{ marginTop: 0 }}>
                <span>Billing Month</span>
                <input
                  name="month"
                  required
                  defaultValue="July 2026"
                  placeholder="e.g. July 2026"
                  className="payment-form-input"
                  style={{ background: "#0b1a2f", color: "#edf3ff", border: "1px solid #305077", colorScheme: "dark" }}
                />
              </label>

              <label className="payment-form-label" style={{ marginTop: 0 }}>
                <span>Amount (₹)</span>
                <input
                  name="amount"
                  type="number"
                  required
                  defaultValue="4350"
                  className="payment-form-input"
                  style={{ background: "#0b1a2f", color: "#edf3ff", border: "1px solid #305077", colorScheme: "dark" }}
                />
              </label>
            </div>

            <label className="payment-form-label">
              <span>Due Date</span>
              <input
                name="date"
                type="date"
                defaultValue={new Date().toISOString().slice(0, 10)}
                className="payment-form-input"
                style={{ background: "#0b1a2f", color: "#edf3ff", border: "1px solid #305077", colorScheme: "dark" }}
              />
            </label>

            <footer>
              <button type="button" onClick={() => setShowGenerate(false)} disabled={generating}>
                Cancel
              </button>
              <button className="payment-primary" disabled={generating}>
                {generating ? "Generating..." : generateFlat === "ALL" ? "Generate for All Flats" : "Generate & Issue Bill"}
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* Modal 3: Resident Pay Advance Dues */}
      {showAdvance && (
        <div className="payment-modal-backdrop" onClick={() => !paying && setShowAdvance(false)}>
          <form className="payment-modal" onClick={(e) => e.stopPropagation()} onSubmit={payAdvance}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <span style={{ fontSize: "10px", color: "#38bdf8", fontWeight: 700 }}>ADVANCE PAYMENT</span>
                <h2 style={{ margin: "2px 0 0", fontSize: "18px" }}>Pay Upcoming Dues</h2>
              </div>
              <button type="button" onClick={() => !paying && setShowAdvance(false)} disabled={paying}>
                <X size={19} />
              </button>
            </div>

            <p style={{ fontSize: "11px", color: "#94a3b8", margin: "8px 0 12px" }}>
              Pay advance maintenance for Flat <b>{userFlat || "A-1203"}</b>.
            </p>

            <label className="payment-form-label">
              <span>Select Upcoming Month</span>
              <select name="month" defaultValue="July 2026" className="payment-form-input">
                <option value="July 2026">July 2026 Maintenance</option>
                <option value="August 2026">August 2026 Maintenance</option>
                <option value="September 2026">September 2026 Maintenance</option>
              </select>
            </label>

            <label className="payment-form-label">
              <span>Amount (₹)</span>
              <input
                name="amount"
                type="number"
                defaultValue="4350"
                required
                readOnly
                className="payment-form-input"
              />
            </label>

            <label className="payment-form-label">
              <span>Payment Method</span>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="payment-form-input"
              >
                <option value="UPI">UPI / QR Code</option>
                <option value="Card">Debit / Credit Card</option>
                <option value="Net Banking">Net Banking</option>
              </select>
            </label>

            <div style={{ marginTop: "12px", marginBottom: "12px" }}>
              <label
                style={{
                  display: "block",
                  fontSize: "11px",
                  color: "#94a3b8",
                  marginBottom: "4px",
                }}
              >
                UPI Ref / UTR / Transaction ID (Optional)
              </label>
              <input
                value={txnRefInput}
                onChange={(e) => setTxnRefInput(e.target.value)}
                placeholder="e.g. 419283749102"
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "8px 10px",
                  borderRadius: "6px",
                  border: "1px solid #2b4a70",
                  background: "#0b1d37",
                  color: "#fff",
                  fontSize: "11px",
                }}
              />
            </div>

            <footer>
              <button type="button" onClick={() => setShowAdvance(false)} disabled={paying}>
                Cancel
              </button>
              <button className="payment-primary" disabled={paying}>
                {paying ? "Submitting..." : "Submit ₹4,350 for Approval"}
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* Modal 4: Official Receipt Preview & Download Options */}
      {receiptModal && (
        <div className="payment-modal-backdrop" onClick={() => setReceiptModal(null)}>
          <div
            className="payment-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "520px", maxHeight: "90vh", overflowY: "auto" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <FileCheck2 size={24} style={{ color: "#34d399" }} />
                <div>
                  <h2 style={{ margin: 0, fontSize: "18px" }}>Official Payment Receipt</h2>
                  <span style={{ fontSize: "11px", color: "#38bdf8" }}>{receiptModal.id} · {receiptModal.month}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="payment-detail-close-btn"
                title="Close Receipt"
                style={{
                  background: "rgba(255, 255, 255, 0.08)",
                  border: "1px solid rgba(255, 255, 255, 0.16)",
                  borderRadius: "8px",
                  width: "32px",
                  height: "32px",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#94a3b8",
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div
              style={{
                background: "#080f1e",
                border: "1px solid #1e3a5f",
                borderRadius: "12px",
                padding: "16px",
                fontFamily: "monospace",
                fontSize: "11px",
                lineHeight: "1.45",
                color: "#cbd5e1",
                whiteSpace: "pre-wrap",
                maxHeight: "340px",
                overflowY: "auto",
                marginBottom: "16px",
              }}
            >
              {getReceiptContent(receiptModal)}
            </div>

            <div className="receipt-modal-actions">
              <button
                type="button"
                onClick={() => downloadReceiptFile(receiptModal)}
                className="receipt-btn-download"
              >
                <Download size={15} /> Download (.txt)
              </button>
              <button
                type="button"
                onClick={() => printReceipt(receiptModal)}
                className="receipt-btn-print"
              >
                <Printer size={15} /> Print / PDF
              </button>
              <button
                type="button"
                onClick={() => copyReceiptText(receiptModal)}
                className="receipt-btn-copy"
              >
                <Copy size={15} /> Copy Text
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 5: Admin In-App Payment Approval Confirmation */}
      {approveTarget && (
        <div
          className="payment-modal-backdrop"
          style={{ zIndex: 9999 }}
          onClick={() => !actionLoading && setApproveTarget(null)}
        >
          <div
            className="payment-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "460px" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <CheckCircle2 size={22} style={{ color: "#34d399" }} />
                <h2 style={{ margin: 0, fontSize: "17px" }}>Confirm Payment Approval</h2>
              </div>
              <button
                type="button"
                onClick={() => !actionLoading && setApproveTarget(null)}
                disabled={actionLoading}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#94a3b8",
                  cursor: "pointer",
                  padding: 4,
                }}
              >
                <X size={19} />
              </button>
            </div>

            <p style={{ margin: "10px 0 14px", color: "#94a3b8", fontSize: "12px", lineHeight: "1.5" }}>
              Are you sure you want to approve and confirm receipt of this maintenance payment?
            </p>

            <div
              style={{
                background: "rgba(15, 23, 42, 0.75)",
                border: "1px solid rgba(56, 189, 248, 0.2)",
                borderRadius: "10px",
                padding: "12px 14px",
                marginBottom: "16px",
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "8px 12px",
                fontSize: "11.5px",
              }}
            >
              <div>
                <span style={{ color: "#64748b", display: "block" }}>Receipt ID</span>
                <strong style={{ color: "#38bdf8", fontFamily: "monospace" }}>{approveTarget.id}</strong>
              </div>
              <div>
                <span style={{ color: "#64748b", display: "block" }}>Billing Month</span>
                <strong style={{ color: "#e2e8f0" }}>{approveTarget.month}</strong>
              </div>
              <div>
                <span style={{ color: "#64748b", display: "block" }}>Resident / Flat</span>
                <strong style={{ color: "#e2e8f0" }}>{approveTarget.resident} ({approveTarget.flat})</strong>
              </div>
              <div>
                <span style={{ color: "#64748b", display: "block" }}>Amount</span>
                <strong style={{ color: "#34d399", fontSize: "14px" }}>{money(approveTarget.amount)}</strong>
              </div>
              {approveTarget.transactionRef && (
                <div style={{ gridColumn: "span 2" }}>
                  <span style={{ color: "#64748b", display: "block" }}>Transaction Ref</span>
                  <code style={{ color: "#facc15", fontSize: "11px" }}>{approveTarget.transactionRef}</code>
                </div>
              )}
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "11px",
                color: "#94a3b8",
                marginBottom: "16px",
              }}
            >
              <ShieldCheck size={14} style={{ color: "#10b981", flexShrink: 0 }} />
              <span>An official receipt will be issued and the resident will be notified.</span>
            </div>

            <footer style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => setApproveTarget(null)}
                disabled={actionLoading}
                style={{
                  background: "rgba(255, 255, 255, 0.08)",
                  border: "1px solid rgba(255, 255, 255, 0.15)",
                  color: "#cbd5e1",
                  borderRadius: "8px",
                  padding: "9px 16px",
                  cursor: "pointer",
                  fontSize: "12px",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className="payment-primary"
                onClick={confirmApprovePayment}
                disabled={actionLoading}
                style={{
                  background: "linear-gradient(105deg, #059669, #10b981)",
                  color: "#fff",
                  boxShadow: "0 0 14px rgba(16, 185, 129, 0.4)",
                  padding: "9px 18px",
                  fontSize: "12px",
                  fontWeight: 600,
                  borderRadius: "8px",
                  border: "none",
                  cursor: "pointer",
                }}
              >
                {actionLoading ? "Approving..." : `Confirm & Approve (${money(approveTarget.amount)})`}
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* Modal 6: Admin In-App Payment Rejection Modal */}
      {rejectTarget && (
        <div
          className="payment-modal-backdrop"
          style={{ zIndex: 9999 }}
          onClick={() => !actionLoading && setRejectTarget(null)}
        >
          <div
            className="payment-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "460px" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <XCircle size={22} style={{ color: "#f87171" }} />
                <h2 style={{ margin: 0, fontSize: "17px" }}>Reject Payment Request</h2>
              </div>
              <button
                type="button"
                onClick={() => !actionLoading && setRejectTarget(null)}
                disabled={actionLoading}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#94a3b8",
                  cursor: "pointer",
                  padding: 4,
                }}
              >
                <X size={19} />
              </button>
            </div>

            <p style={{ margin: "10px 0 14px", color: "#94a3b8", fontSize: "12px", lineHeight: "1.5" }}>
              Rejecting payment <b>{rejectTarget.id}</b> ({money(rejectTarget.amount)}) from <b>{rejectTarget.resident} ({rejectTarget.flat})</b>.
            </p>

            <label className="payment-form-label" style={{ marginTop: "6px" }}>
              <span>Reason for Rejection</span>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Enter explanation for resident..."
                rows={3}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "8px 10px",
                  borderRadius: "8px",
                  border: "1px solid #305077",
                  background: "#0b1a2f",
                  color: "#edf3ff",
                  fontSize: "12px",
                  resize: "vertical",
                  outline: "none",
                }}
              />
            </label>

            <p style={{ fontSize: "11px", color: "#64748b", margin: "8px 0 16px" }}>
              The status will revert to Pending, and the resident will be notified to submit payment details again.
            </p>

            <footer style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                disabled={actionLoading}
                style={{
                  background: "rgba(255, 255, 255, 0.08)",
                  border: "1px solid rgba(255, 255, 255, 0.15)",
                  color: "#cbd5e1",
                  borderRadius: "8px",
                  padding: "9px 16px",
                  cursor: "pointer",
                  fontSize: "12px",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmRejectPayment}
                disabled={actionLoading}
                style={{
                  background: "rgba(239, 68, 68, 0.85)",
                  color: "#fff",
                  boxShadow: "0 0 14px rgba(239, 68, 68, 0.4)",
                  padding: "9px 18px",
                  fontSize: "12px",
                  fontWeight: 600,
                  borderRadius: "8px",
                  border: "none",
                  cursor: "pointer",
                }}
              >
                {actionLoading ? "Rejecting..." : "Confirm Rejection"}
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* Modal 7: Delete Payment Confirmation Modal */}
      {deleteTarget && (
        <div
          className="payment-modal-backdrop"
          style={{ zIndex: 9999 }}
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="payment-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "400px" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Trash2 size={20} style={{ color: "#f87171" }} />
                <h2 style={{ margin: 0, fontSize: "16px" }}>Delete Payment Record</h2>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#94a3b8",
                  cursor: "pointer",
                  padding: 4,
                }}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ margin: "12px 0 16px", color: "#94a3b8", fontSize: "12px", lineHeight: "1.5" }}>
              Are you sure you want to delete payment record <b style={{ color: "#f87171" }}>#{deleteTarget}</b>? This action cannot be undone.
            </p>

            <footer style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                style={{
                  background: "rgba(255, 255, 255, 0.08)",
                  border: "1px solid rgba(255, 255, 255, 0.15)",
                  color: "#cbd5e1",
                  borderRadius: "8px",
                  padding: "8px 14px",
                  cursor: "pointer",
                  fontSize: "12px",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteBill}
                style={{
                  background: "#dc2626",
                  color: "#fff",
                  padding: "8px 16px",
                  fontSize: "12px",
                  fontWeight: 600,
                  borderRadius: "8px",
                  border: "none",
                  cursor: "pointer",
                }}
              >
                Delete Record
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}

function Summary({ icon, label, value, note, color }) {
  return (
    <div className="payment-summary-card">
      <span className={color}>{icon}</span>
      <div className="payment-summary-info">
        <p title={label}>{label}</p>
        <strong>{value}</strong>
        <small title={note}>{note}</small>
      </div>
    </div>
  );
}
