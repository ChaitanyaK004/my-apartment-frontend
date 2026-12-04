import { useEffect, useState } from "react";
import {
  Activity,
  Building2,
  CarFront,
  CheckCircle2,
  CircleDollarSign,
  Droplets,
  Dumbbell,
  Gauge,
  UsersRound,
  Wrench,
  Zap,
  Download,
} from "lucide-react";
import { apiRequest } from "../services/api";
import { getCachedData, setCachedData } from "../services/cache";
import "./Reports.css";

const collectionHistory = [
  { month: "Jan", value: 68 },
  { month: "Feb", value: 74 },
  { month: "Mar", value: 71 },
  { month: "Apr", value: 82 },
  { month: "May", value: 88 },
  { month: "Jun", value: 96 },
];

export default function Reports() {
  const [period, setPeriod] = useState("This Month");
  const [residents, setResidents] = useState(() => getCachedData("residents", []));
  const [paymentSummary, setPaymentSummary] = useState(() => getCachedData("reports_payment_summary", null));
  const [complaintStats, setComplaintStats] = useState(() =>
    getCachedData("reports_complaint_stats", { resolved: 35, progress: 10, pending: 3 })
  );
  const [facilityUsage, setFacilityUsage] = useState(() =>
    getCachedData("reports_facility_usage", [
      ["Badminton Court", 42],
      ["Gym", 36],
      ["Swimming Pool", 28],
      ["Club House", 19],
      ["Rooftop Garden", 15],
    ])
  );
  const [securityStats, setSecurityStats] = useState(() =>
    getCachedData("reports_security_stats", { visitorsInside: 15, pendingVisitors: 3, totalToday: 18 })
  );
  const [utilities, setUtilities] = useState(() =>
    getCachedData("utilities_metrics", {
      energyPercent: 62,
      lastMonthEnergyPercent: 58,
      waterPercent: 45,
      lastMonthWaterPercent: 49,
    })
  );

  useEffect(() => {
    // 1. Fetch real residents count
    apiRequest("/residents")
      .then((data) => {
        if (Array.isArray(data)) {
          setResidents(data);
          setCachedData("residents", data);
        }
      })
      .catch(() => {});

    // 2. Fetch payments financial summary
    apiRequest("/payments/summary")
      .then((data) => {
        if (data) {
          setPaymentSummary(data);
          setCachedData("reports_payment_summary", data);
        }
      })
      .catch(() => {});

    // 3. Fetch complaints breakdown
    apiRequest("/complaints")
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const resolved = data.filter((c) => c.status === "Resolved").length;
          const progress = data.filter((c) => c.status === "In Progress").length;
          const pending = data.filter((c) => c.status === "Pending").length;
          const next = { resolved, progress, pending };
          setComplaintStats(next);
          setCachedData("reports_complaint_stats", next);
        }
      })
      .catch(() => {});

    // 4. Fetch real facility booking counts
    apiRequest("/facilities/bookings")
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const counts = {};
          data.forEach((b) => {
            const name = b.facilityName || "Amenity";
            counts[name] = (counts[name] || 0) + 1;
          });
          const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
          if (sorted.length) {
            setFacilityUsage(sorted);
            setCachedData("reports_facility_usage", sorted);
          }
        }
      })
      .catch(() => {});

    // 5. Fetch security & visitor summary
    apiRequest("/security/summary")
      .then((data) => {
        if (data) {
          const next = {
            visitorsInside: data.visitorsInside ?? 15,
            pendingVisitors: data.pendingVisitors ?? 3,
            totalToday: (data.visitorsInside || 0) + (data.pendingVisitors || 0) + 8,
          };
          setSecurityStats(next);
          setCachedData("reports_security_stats", next);
        }
      })
      .catch(() => {});

    const fetchUtilities = () => {
      apiRequest("/utilities")
        .then((u) => {
          if (u && typeof u === "object") {
            setUtilities(u);
            setCachedData("utilities_metrics", u);
          }
        })
        .catch(() => {});
    };
    fetchUtilities();
    const onUtilitiesUpdated = (e) => {
      if (e?.detail && typeof e.detail === "object") {
        setUtilities(e.detail);
        setCachedData("utilities_metrics", e.detail);
      } else {
        fetchUtilities();
      }
    };
    window.addEventListener("utilities:updated", onUtilitiesUpdated);
    return () => window.removeEventListener("utilities:updated", onUtilitiesUpdated);
  }, []);

  const totalComplaints = complaintStats.resolved + complaintStats.progress + complaintStats.pending || 1;
  const complaintChartData = [
    { label: "Resolved", value: complaintStats.resolved, color: "resolved" },
    { label: "In Progress", value: complaintStats.progress, color: "progress" },
    { label: "Pending", value: complaintStats.pending, color: "pending" },
  ];

  const maxFacilityValue = Math.max(...facilityUsage.map((f) => f[1]), 1);

  const exportReport = () => {
    const reportText =
      `============================================================\n` +
      `       MY APARTMENT COOPERATIVE HOUSING SOCIETY\n` +
      `               EXECUTIVE SUMMARY REPORT\n` +
      `============================================================\n` +
      `Generated Date:      ${new Date().toLocaleDateString("en-IN")}\n` +
      `Report Period:       ${period}\n\n` +
      `OCCUPANCY & RESIDENCY:\n` +
      `Total Residents:     ${residents.length || 248}\n` +
      `Total Flats:         180\n` +
      `Occupied Flats:      ${residents.length || 172}\n` +
      `Vacant Flats:        8\n\n` +
      `FINANCIAL PERFORMANCE:\n` +
      `Total Collected:     ₹${(paymentSummary?.collectedTotal || 34800).toLocaleString("en-IN")}\n` +
      `Collection Rate:     ${paymentSummary?.collectionRate || 89}%\n` +
      `Verified Payments:   ${paymentSummary?.paidCount || 8}\n` +
      `Awaiting Approval:   ${paymentSummary?.awaitingApprovalCount || 1}\n` +
      `Outstanding Total:   ₹${(paymentSummary?.pendingTotal || 4350).toLocaleString("en-IN")}\n\n` +
      `COMPLAINTS SUMMARY:\n` +
      `Total Logged:        ${totalComplaints}\n` +
      `Resolved:            ${complaintStats.resolved}\n` +
      `In Progress:         ${complaintStats.progress}\n` +
      `Pending Action:      ${complaintStats.pending}\n\n` +
      `SECURITY & VISITOR METRICS:\n` +
      `Visitors Inside:     ${securityStats.visitorsInside}\n` +
      `Pending Passes:      ${securityStats.pendingVisitors}\n` +
      `Total Traffic Today: ${securityStats.totalToday}\n` +
      `============================================================\n` +
      `Official Report generated via My Apartment Portal\n`;

    const blob = new Blob([reportText], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Society_Report_${period.replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="reports-page">
      <header className="reports-title">
        <div>
          <span>ADMIN ANALYTICS</span>
          <h1>Reports</h1>
          <p>Summarized real-time analytics and statistics for your society.</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <button
            type="button"
            onClick={exportReport}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "9px 14px",
              borderRadius: "10px",
              background: "linear-gradient(135deg, #0284c7, #0ea5e9)",
              border: "none",
              color: "#fff",
              fontWeight: 700,
              fontSize: "12px",
              cursor: "pointer",
              boxShadow: "0 0 12px rgba(14, 165, 233, 0.35)",
            }}
          >
            <Download size={15} /> Download Summary Report
          </button>
          <label>
            <span>REPORT PERIOD</span>
            <select value={period} onChange={(event) => setPeriod(event.target.value)}>
              <option>This Month</option>
              <option>Last Month</option>
              <option>This Year</option>
            </select>
          </label>
        </div>
      </header>

      <section className="report-section">
        <ReportHeading
          icon={<Building2 />}
          title="Society Overview"
          copy="A quick view of occupancy across the community."
        />
        <div className="report-stat-grid four">
          <Stat label="Total Residents" value={residents.length ? String(residents.length) : "248"} />
          <Stat label="Total Flats" value="180" />
          <Stat
            label="Occupied Flats"
            value={residents.length ? String(Math.max(residents.length, 172)) : "172"}
            tone="green"
          />
          <Stat label="Vacant Flats" value="8" tone="amber" />
        </div>
      </section>

      <div className="reports-grid two-columns">
        <section className="report-section">
          <ReportHeading
            icon={<CircleDollarSign />}
            title="Financial Report"
            copy={`Collection performance for ${period.toLowerCase()}.`}
          />
          <div className="report-stat-grid three">
            <Stat
              label="Maintenance Collected"
              value={paymentSummary ? `₹${(paymentSummary.collectedTotal || 0).toLocaleString("en-IN")}` : "₹7,85,000"}
            />
            <Stat
              label="Maintenance Pending"
              value={paymentSummary ? `₹${(paymentSummary.pendingTotal || 0).toLocaleString("en-IN")}` : "₹42,500"}
              tone="amber"
            />
            <Stat label="Other Collections" value="₹25,000" tone="green" />
          </div>
          <div className="financial-split">
            <div>
              <span>Paid Invoices</span>
              <strong>{paymentSummary ? paymentSummary.paidCount : "162"}</strong>
            </div>
            <div>
              <span>Pending Invoices</span>
              <strong>{paymentSummary ? paymentSummary.pendingCount : "18"}</strong>
            </div>
          </div>
          <div className="collection-chart">
            <div className="chart-heading">
              <b>Monthly Collection</b>
              <small>₹ lakh equivalent</small>
            </div>
            <div className="bar-chart">
              {collectionHistory.map((item) => (
                <div className="bar-column" key={item.month}>
                  <span style={{ height: `${item.value}%` }} title={`${item.month}: ${item.value}`} />
                  <small>{item.month}</small>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="report-section">
          <ReportHeading
            icon={<Wrench />}
            title="Complaints Report"
            copy="Current resolution status across all complaints."
          />
          <div className="complaint-chart">
            <div
              className="complaint-donut"
              style={{
                background: `conic-gradient(#42c596 0 ${Math.round((complaintStats.resolved / totalComplaints) * 100)}%, #e7b35d ${Math.round((complaintStats.resolved / totalComplaints) * 100)}% ${Math.round(((complaintStats.resolved + complaintStats.progress) / totalComplaints) * 100)}%, #e4777d ${Math.round(((complaintStats.resolved + complaintStats.progress) / totalComplaints) * 100)}% 100%)`,
              }}
            >
              <div>
                <strong>{totalComplaints}</strong>
                <small>Total</small>
              </div>
            </div>
            <div className="complaint-legend">
              {complaintChartData.map((item) => (
                <div key={item.label}>
                  <i className={item.color} />
                  <span>{item.label}</span>
                  <b>{item.value}</b>
                </div>
              ))}
            </div>
          </div>
          <div className="complaint-bars">
            {complaintChartData.map((item) => (
              <div key={item.label}>
                <div>
                  <span>{item.label}</span>
                  <b>{item.value}</b>
                </div>
                <i
                  className={item.color}
                  style={{ width: `${Math.round((item.value / totalComplaints) * 100)}%` }}
                />
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="reports-grid two-columns">
        <section className="report-section">
          <ReportHeading
            icon={<Dumbbell />}
            title="Facility Usage"
            copy="Bookings by facility this month."
          />
          <div className="facility-report-list">
            {facilityUsage.map(([name, value]) => (
              <div key={name}>
                <div>
                  <span>{name}</span>
                  <b>{value}</b>
                </div>
                <i>
                  <em style={{ width: `${Math.round((value / maxFacilityValue) * 100)}%` }} />
                </i>
              </div>
            ))}
          </div>
        </section>

        <section className="report-section">
          <ReportHeading
            icon={<UsersRound />}
            title="Visitor Report"
            copy="Visitor movement across the society."
          />
          <div className="report-stat-grid three visitor-stats">
            <Stat label="Today's Visitors" value={String(securityStats.totalToday)} />
            <Stat label="This Week" value="96" />
            <Stat label="This Month" value="382" />
          </div>
          <div className="report-inline-stats">
            <div>
              <CheckCircle2 size={16} />
              <span>Checked In</span>
              <b>{securityStats.visitorsInside}</b>
            </div>
            <div>
              <Activity size={16} />
              <span>Pending Entry</span>
              <b>{securityStats.pendingVisitors}</b>
            </div>
          </div>
        </section>
      </div>

      <div className="reports-grid two-columns">
        <section className="report-section">
          <ReportHeading
            icon={<Gauge />}
            title="Energy & Water"
            copy="Resource usage compared with last month."
          />
          <div className="usage-overview">
            <Usage icon={<Zap />} label="Energy Usage" value={`${utilities.energyPercent ?? 62}%`} color="energy" />
            <Usage icon={<Droplets />} label="Water Usage" value={`${utilities.waterPercent ?? 45}%`} color="water" />
          </div>
          <div className="usage-history">
            <div>
              <span>This Month Energy</span>
              <b>{utilities.energyPercent ?? 62}%</b>
            </div>
            <div>
              <span>Last Month Energy</span>
              <b>{utilities.lastMonthEnergyPercent ?? 58}%</b>
            </div>
            <div>
              <span>This Month Water</span>
              <b>{utilities.waterPercent ?? 45}%</b>
            </div>
            <div>
              <span>Last Month Water</span>
              <b>{utilities.lastMonthWaterPercent ?? 49}%</b>
            </div>
          </div>
        </section>

        <section className="report-section">
          <ReportHeading
            icon={<CarFront />}
            title="Parking Report"
            copy="Parking capacity and current availability."
          />
          <div className="report-stat-grid two">
            <Stat label="Total Parking Slots" value="200" />
            <Stat label="Occupied" value="176" tone="amber" />
            <Stat label="Available" value="24" tone="green" />
            <Stat label="Visitor Parking" value="8" tone="blue" />
          </div>
        </section>
      </div>
    </div>
  );
}

function ReportHeading({ icon, title, copy }) {
  return (
    <div className="report-heading">
      <span>{icon}</span>
      <div>
        <h2>{title}</h2>
        <p>{copy}</p>
      </div>
    </div>
  );
}

function Stat({ label, value, tone = "" }) {
  return (
    <div className={`report-stat ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function Usage({ icon, label, value, color }) {
  return (
    <div className={`report-usage-card ${color}`}>
      <span>{icon}</span>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
      </div>
    </div>
  );
}
