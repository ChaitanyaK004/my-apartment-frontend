import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Users,
  MessageCircleWarning,
  Building2,
  Phone,
  ShieldCheck,
  UserCheck,
  Wrench,
  Megaphone,
  CreditCard,
  Car,
  Clock,
  CheckCircle2,
  LogOut,
  X,
} from "lucide-react";
import StatCard from "../components/dashboard/StatCard";
import UsageCard from "../components/dashboard/UsageCard";
import QuickActions from "../components/dashboard/QuickActions";
import RecentActivity from "../components/dashboard/RecentActivity";
import OperationsPanel from "../components/dashboard/OperationsPanel";
import apartmentImage from "../assets/apartment.png";
import { apiRequest } from "../services/api";
import { getCachedData, setCachedData } from "../services/cache";
import { canOpen, ROLES } from "../config/access";
import { useNotifications } from "../context/notifications";
import { isAdminOrSecurityRole, resolveSocietyEmergency } from "../utils/emergencySync";
import { getInitialWeather, loadLiveWeather } from "../utils/weather";

const DEFAULT_UTILITIES = {
  energyPercent: 62,
  energyKwh: 186,
  energyLabel: "Moderate Usage",
  lastMonthEnergyPercent: 58,
  waterPercent: 45,
  waterKl: 8.2,
  waterLabel: "Efficient Usage",
  lastMonthWaterPercent: 49,
};

function getGreeting(date) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "Good Morning";
  if (hour >= 12 && hour < 17) return "Good Afternoon";
  return "Good Evening";
}

export default function Dashboard({ user }) {
  const role = user?.role || ROLES.RESIDENT;
  const navigate = useNavigate();
  const { openSocietyEmergency, setActiveEmergency, refresh: refreshNotifications } = useNotifications() || {};
  const isAdminOrGuard = isAdminOrSecurityRole(role);
  const [resolvingEmergency, setResolvingEmergency] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [weather, setWeather] = useState(() => getInitialWeather());
  const [dutyStatus, setDutyStatus] = useState("Available");
  const [dutyToast, setDutyToast] = useState("");
  const [utilities, setUtilities] = useState(() => getCachedData("utilities_metrics", DEFAULT_UTILITIES));
  const [showUtilityModal, setShowUtilityModal] = useState(false);
  const [utilityForm, setUtilityForm] = useState(DEFAULT_UTILITIES);
  const [savingUtilities, setSavingUtilities] = useState(false);
  const [myBills, setMyBills] = useState(() =>
    role === ROLES.RESIDENT ? getCachedData("payments", []) : []
  );

  const [stats, setStats] = useState(() =>
    getCachedData("dashboard_stats", {
      residentsCount: 3,
      openComplaintsCount: 0,
      collectionRate: 60,
      pendingTotal: 4350,
      myPendingDues: 0,
      myPendingCount: 0,
      latestPendingMonth: "",
      myAwaitingApprovalDues: 0,
      myVisitorsCount: 0,
      pendingVisitorsCount: 0,
      insideVisitorsCount: 0,
      incidentsCount: 0,
      assignedOrdersCount: 0,
      inProgressCount: 0,
      completedCount: 0,
      urgentCount: 0,
    })
  );

  // Keep clock updated
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Load live weather (Kolhapur default, or device location when granted)
  useEffect(() => {
    let active = true;
    const syncWeather = (force = false) => {
      loadLiveWeather({ force }).then((data) => {
        if (active && data) setWeather(data);
      });
    };
    syncWeather(false);
    const weatherTimer = window.setInterval(() => syncWeather(true), 15 * 60_000);
    return () => {
      active = false;
      window.clearInterval(weatherTimer);
    };
  }, []);

  // Fetch real data for stats
  useEffect(() => {
    let active = true;

    const fetchStats = (force = false) => {
      const fetches = [
        apiRequest("/complaints").catch(() => []),
      ];

      if (role === ROLES.ADMIN) {
        fetches.push(apiRequest("/residents").catch(() => []));
        fetches.push(apiRequest("/payments/summary", force ? { noCache: true } : undefined).catch(() => null));
      } else if (role === ROLES.RESIDENT) {
        fetches.push(apiRequest("/payments", { noCache: true }).catch(() => []));
        fetches.push(apiRequest("/visitors").catch(() => []));
      } else if (role === ROLES.GUARD) {
        fetches.push(apiRequest("/visitors").catch(() => []));
        fetches.push(apiRequest("/security/incidents").catch(() => []));
      } else if (role === ROLES.MAINTENANCE) {
        fetches.push(apiRequest("/maintenance/summary").catch(() => null));
      }

      Promise.all(fetches).then(([complaintsData, extra1, extra2]) => {
        if (!active) return;

        const complaintsList = Array.isArray(complaintsData) ? complaintsData : [];
        setCachedData("complaints", complaintsList);
        const openC = complaintsList.filter((c) => c.status !== "Resolved");
        const inProgC = complaintsList.filter((c) => c.status === "In Progress");
        const doneC = complaintsList.filter((c) => c.status === "Resolved");
        const urgentC = complaintsList.filter(
          (c) => (c.priority === "High" || c.urgency === "High") && c.status !== "Resolved"
        );

        let residentsCount = 3;
        let collectionRate = 60;
        let pendingTotal = 4350;
        let myPendingDues = 0;
        let myPendingCount = 0;
        let latestPendingMonth = "";
        let myAwaitingApprovalDues = 0;
        let myVisitorsCount = 0;
        let pendingVisitorsCount = 0;
        let insideVisitorsCount = 0;
        let incidentsCount = 0;

        if (role === ROLES.ADMIN || role?.toLowerCase() === "admin") {
          if (Array.isArray(extra1)) residentsCount = extra1.length;
          if (extra2 && typeof extra2 === "object") {
            collectionRate = extra2.collectionRate ?? 60;
            pendingTotal = extra2.pendingTotal ?? 4350;
          }
        } else if (role === ROLES.RESIDENT || role?.toLowerCase() === "resident") {
          if (Array.isArray(extra1)) {
            setMyBills(extra1);
            setCachedData("payments", extra1);
            const pendingBills = extra1.filter(
              (p) => p.status === "Pending" || p.status === "Overdue" || p.status === "Rejected"
            );
            myPendingCount = pendingBills.length;
            latestPendingMonth = pendingBills[0]?.month || "";
            myPendingDues = pendingBills.reduce((sum, p) => sum + (p.amount || 0), 0);
            myAwaitingApprovalDues = extra1
              .filter((p) => p.status === "Pending Approval" || p.status === "Under Verification")
              .reduce((sum, p) => sum + (p.amount || 0), 0);
          }
          if (Array.isArray(extra2)) {
            myVisitorsCount = extra2.filter((v) => v.status === "Pending").length;
          }
        } else if (role === ROLES.GUARD || role?.toLowerCase() === "security guard" || role?.toLowerCase() === "guard") {
          if (Array.isArray(extra1)) {
            pendingVisitorsCount = extra1.filter((v) => v.status === "Pending").length;
            insideVisitorsCount = extra1.filter(
              (v) => v.status === "Checked In" || v.status === "Inside"
            ).length;
          }
          if (Array.isArray(extra2)) {
            incidentsCount = extra2.filter((i) => i.status !== "Resolved").length;
          }
        }

        const nextStats = {
          residentsCount,
          openComplaintsCount: openC.length,
          collectionRate,
          pendingTotal,
          myPendingDues,
          myPendingCount,
          latestPendingMonth,
          myAwaitingApprovalDues,
          myVisitorsCount,
          pendingVisitorsCount,
          insideVisitorsCount,
          incidentsCount,
          assignedOrdersCount: openC.length,
          inProgressCount: inProgC.length,
          completedCount: doneC.length,
          urgentCount: urgentC.length,
        };
        setStats(nextStats);
        setCachedData("dashboard_stats", nextStats);
      });
    };

    fetchStats();
    const fetchUtilities = () => {
      apiRequest("/utilities")
        .then((u) => {
          if (active && u && typeof u === "object") {
            const next = { ...DEFAULT_UTILITIES, ...u };
            setUtilities(next);
            setCachedData("utilities_metrics", next);
          }
        })
        .catch(() => {});
    };
    fetchUtilities();
    const onUtilitiesUpdated = (e) => {
      if (e?.detail && typeof e.detail === "object") {
        const next = { ...DEFAULT_UTILITIES, ...e.detail };
        setUtilities(next);
        setCachedData("utilities_metrics", next);
      } else {
        fetchUtilities();
      }
    };
    window.addEventListener("utilities:updated", onUtilitiesUpdated);
    const onPaymentsUpdated = () => fetchStats(true);
    window.addEventListener("payments:updated", onPaymentsUpdated);
    const interval = window.setInterval(() => {
      if (typeof document !== "undefined" && !document.hidden) {
        fetchStats();
        fetchUtilities();
      }
    }, 20000);
    const onFocus = () => {
      fetchStats(true);
      fetchUtilities();
    };
    window.addEventListener("focus", onFocus);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("utilities:updated", onUtilitiesUpdated);
      window.removeEventListener("payments:updated", onPaymentsUpdated);
    };
  }, [role]);

  const handleToggleDuty = (status) => {
    setDutyStatus(status);
    setDutyToast(`Duty status updated to: ${status}`);
    setTimeout(() => setDutyToast(""), 3000);
  };

  const openUtilityModal = () => {
    setUtilityForm({ ...DEFAULT_UTILITIES, ...utilities });
    setShowUtilityModal(true);
  };

  const handleSaveUtilities = async (event) => {
    event.preventDefault();
    const energyPercent = Math.max(0, Math.min(100, Math.round(Number(utilityForm.energyPercent) || 0)));
    const waterPercent = Math.max(0, Math.min(100, Math.round(Number(utilityForm.waterPercent) || 0)));
    const payload = {
      energyPercent,
      energyKwh: Math.max(0, Number(utilityForm.energyKwh) || 0),
      energyLabel: String(utilityForm.energyLabel || "").trim() || (energyPercent < 45 ? "Low Usage" : energyPercent <= 75 ? "Moderate Usage" : "High Usage"),
      lastMonthEnergyPercent: Math.max(0, Math.min(100, Math.round(Number(utilityForm.lastMonthEnergyPercent) || 0))),
      waterPercent,
      waterKl: Math.max(0, Number(utilityForm.waterKl) || 0),
      waterLabel: String(utilityForm.waterLabel || "").trim() || (waterPercent < 60 ? "Efficient Usage" : waterPercent <= 80 ? "Moderate Usage" : "High Usage"),
      lastMonthWaterPercent: Math.max(0, Math.min(100, Math.round(Number(utilityForm.lastMonthWaterPercent) || 0))),
    };

    const optimistic = { ...utilities, ...payload };
    setUtilities(optimistic);
    setCachedData("utilities_metrics", optimistic);
    window.dispatchEvent(new CustomEvent("utilities:updated", { detail: optimistic }));
    setShowUtilityModal(false);
    setSavingUtilities(true);
    setDutyToast("Energy & Water usage updated.");
    window.setTimeout(() => setDutyToast(""), 3000);

    try {
      const saved = await apiRequest("/utilities", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      if (saved && typeof saved === "object") {
        const merged = { ...DEFAULT_UTILITIES, ...saved };
        setUtilities(merged);
        setCachedData("utilities_metrics", merged);
        window.dispatchEvent(new CustomEvent("utilities:updated", { detail: merged }));
      }
    } catch (err) {
      setDutyToast(err.message || "Could not save utility settings");
      window.setTimeout(() => setDutyToast(""), 3500);
    } finally {
      setSavingUtilities(false);
    }
  };

  // 1. Role configurations
  let roleBadge;
  let welcomeSubtitle;
  let systemStatus;
  let quickActions;

  if (role === ROLES.ADMIN) {
    roleBadge = "🛡️ SOCIETY ADMIN · FULL MANAGEMENT";
    welcomeSubtitle = "Full management authority for Green Valley Residency";
    systemStatus = "Admin Management Active";
    quickActions = [
      {
        title: "Manage Residents",
        icon: Users,
        color: "purple",
        to: "/residents",
      },
      {
        title: "All Complaints",
        icon: MessageCircleWarning,
        color: "green",
        to: "/complaints",
      },
      {
        title: "Financial Dues",
        icon: CreditCard,
        color: "orange",
        to: "/payments",
      },
      {
        title: "Publish Notice",
        icon: Megaphone,
        color: "blue",
        to: "/notices",
      },
    ];
  } else if (role === ROLES.GUARD) {
    roleBadge = "🛡️ SECURITY PERSONNEL · GATE DESK";
    welcomeSubtitle = "Main Gate Security & Visitor Operations · Green Valley";
    systemStatus = "Gate Desk Operational";
    quickActions = [
      {
        title: "Gate Visitors",
        icon: UserCheck,
        color: "green",
        to: "/visitors",
      },
      {
        title: "Check-Out Log",
        icon: LogOut,
        color: "orange",
        to: "/visitors",
      },
      {
        title: "Report Incident",
        icon: ShieldCheck,
        color: "purple",
        to: "/security",
      },
      {
        title: "Parking Slot",
        icon: Car,
        color: "blue",
        to: "/parking",
      },
    ];
  } else if (role === ROLES.MAINTENANCE) {
    roleBadge = "🔧 MAINTENANCE TEAM · WORK ORDERS";
    welcomeSubtitle = `Work Order Desk · Technician Status: ${dutyStatus}`;
    systemStatus = `Duty Status: ${dutyStatus}`;
    quickActions = [
      {
        title: "My Work Orders",
        icon: Wrench,
        color: "purple",
        to: "/complaints",
      },
      {
        title: "Set Available",
        icon: CheckCircle2,
        color: "green",
        onClick: () => handleToggleDuty("Available"),
      },
      {
        title: "Set Busy",
        icon: Clock,
        color: "orange",
        onClick: () => handleToggleDuty("Busy on Job"),
      },
      {
        title: "Staff Roster",
        icon: Users,
        color: "blue",
        to: "/maintenance",
      },
    ];
  } else {
    // Resident
    roleBadge = `🏡 RESIDENT PORTAL · FLAT ${user?.flat || "A-1203"}`;
    welcomeSubtitle = `Home: Flat ${user?.flat || "A-1203"} · Green Valley Residency`;
    systemStatus = "Resident Services Online";
    quickActions = [
      {
        title: "Raise Complaint",
        icon: MessageCircleWarning,
        color: "purple",
        to: "/complaints",
      },
      {
        title: "Pay Dues",
        icon: CreditCard,
        color: "green",
        to: "/payments",
      },
      {
        title: "Book Facility",
        icon: Building2,
        color: "blue",
        to: "/facilities",
      },
      {
        title: "Invite Visitor",
        icon: UserCheck,
        color: "orange",
        to: "/visitors",
      },
    ];
  }

  const firstName = user?.name?.trim().split(/\s+/)[0] || (role === ROLES.ADMIN ? "Admin" : "Resident");

  const handleResolveFromDashboard = async () => {
    if (!openSocietyEmergency || resolvingEmergency) return;
    setResolvingEmergency(true);
    try {
      await resolveSocietyEmergency({ incident: openSocietyEmergency, user });
      refreshNotifications?.();
      setDutyToast("✅ Emergency marked as resolved. All-clear sent.");
      setTimeout(() => setDutyToast(""), 3500);
    } catch (err) {
      setDutyToast(err.message || "Could not resolve emergency");
      setTimeout(() => setDutyToast(""), 3500);
    } finally {
      setResolvingEmergency(false);
    }
  };

  return (
    <div className="dashboard">
      {dutyToast && (
        <div
          style={{
            position: "fixed",
            top: "70px",
            right: "24px",
            zIndex: 9999,
            background: "#166534",
            color: "#dcfce7",
            padding: "10px 18px",
            borderRadius: "8px",
            fontSize: "13px",
            fontWeight: 600,
            boxShadow: "0 10px 25px rgba(0,0,0,0.4)",
            border: "1px solid #22c55e",
          }}
        >
          {dutyToast}
        </div>
      )}

      {openSocietyEmergency && (
        <div
          className="dashboard-emergency-banner"
          role="alert"
          style={{
            background: "linear-gradient(135deg, rgba(220, 38, 38, 0.25), rgba(127, 29, 29, 0.45))",
            border: "2px solid #ef4444",
            borderRadius: "16px",
            padding: "14px 18px",
            marginBottom: "16px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            boxShadow: "0 0 28px rgba(239, 68, 68, 0.35)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: "220px", flex: 1 }}>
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
                boxShadow: "0 0 14px rgba(239, 68, 68, 0.8)",
              }}
            >
              <AlertTriangle size={22} />
            </div>
            <div>
              <strong style={{ color: "#fee2e2", fontSize: "14px", display: "block", lineHeight: 1.3 }}>
                🚨 {openSocietyEmergency.title || "ACTIVE SOCIETY EMERGENCY"}
              </strong>
              <span style={{ color: "#fecaca", fontSize: "12px", display: "block", marginTop: "3px" }}>
                {openSocietyEmergency.location ? `Location: ${openSocietyEmergency.location} · ` : ""}
                {openSocietyEmergency.message || "Emergency alert active. Please follow safety instructions."}
              </span>
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            {setActiveEmergency && (
              <button
                type="button"
                onClick={() => setActiveEmergency(openSocietyEmergency)}
                style={{
                  background: "rgba(239, 68, 68, 0.35)",
                  color: "#fee2e2",
                  border: "1px solid rgba(248, 113, 113, 0.55)",
                  padding: "9px 14px",
                  borderRadius: "9px",
                  fontWeight: 700,
                  fontSize: "12px",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <AlertTriangle size={15} /> Open Alert
              </button>
            )}
            {canOpen(role, "/security") && (
              <button
                type="button"
                onClick={() => navigate("/security")}
                style={{
                  background: "rgba(255, 255, 255, 0.12)",
                  color: "#fff",
                  border: "1px solid rgba(255, 255, 255, 0.25)",
                  padding: "9px 14px",
                  borderRadius: "9px",
                  fontWeight: 600,
                  fontSize: "12px",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <ShieldCheck size={15} /> Security Desk
              </button>
            )}
            {!isAdminOrGuard && (
              <a
                href="tel:+919876543211"
                style={{
                  background: "rgba(56, 189, 248, 0.2)",
                  color: "#bae6fd",
                  border: "1px solid rgba(56, 189, 248, 0.4)",
                  padding: "9px 14px",
                  borderRadius: "9px",
                  fontWeight: 600,
                  fontSize: "12px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <Phone size={15} /> Call Gate
              </a>
            )}
            {isAdminOrGuard && (
              <button
                type="button"
                disabled={resolvingEmergency}
                onClick={handleResolveFromDashboard}
                style={{
                  background: "linear-gradient(135deg, #10b981, #059669)",
                  color: "#fff",
                  border: "none",
                  padding: "9px 16px",
                  borderRadius: "9px",
                  fontWeight: 700,
                  fontSize: "12px",
                  cursor: resolvingEmergency ? "wait" : "pointer",
                  boxShadow: "0 0 12px rgba(16, 185, 129, 0.4)",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <CheckCircle2 size={15} /> {resolvingEmergency ? "Resolving..." : "Mark as Resolved"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* TOP SECTION: Hero + Quick Actions on Left, Stats + Usage on Right */}
      <div className="dashboard-top">
        <div className="dashboard-hero-column">
          <section
            className="welcome-section"
            style={{ "--apartment-image": `url(${apartmentImage})` }}
          >
            <div>
              <div
                style={{
                  display: "inline-block",
                  background:
                    role === ROLES.ADMIN
                      ? "rgba(99, 102, 241, 0.3)"
                      : role === ROLES.GUARD
                      ? "rgba(16, 185, 129, 0.3)"
                      : role === ROLES.MAINTENANCE
                      ? "rgba(245, 158, 11, 0.3)"
                      : "rgba(16, 185, 129, 0.3)",
                  padding: "4px 12px",
                  borderRadius: "999px",
                  fontSize: "10px",
                  fontWeight: 700,
                  letterSpacing: "0.5px",
                  marginBottom: "10px",
                  border: "1px solid rgba(255, 255, 255, 0.2)",
                  color: "#fff",
                }}
              >
                {roleBadge}
              </div>

              <h1>
                {getGreeting(now)}, {firstName}!
              </h1>
              <p>{welcomeSubtitle}</p>

              <div className="welcome-info">
                <span>
                  📅 {now.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                </span>
                <span title={weather?.city ? `Live weather for ${weather.city}` : "Live weather for Kolhapur"}>
                  {weather
                    ? `${weather.icon} ${weather.temp}°C · ${weather.label} · ${weather.city}`
                    : "⛅ Kolhapur · Loading..."}
                </span>
                <span className="active-system">● {systemStatus}</span>
              </div>
            </div>
          </section>

          {/* Floats docked neatly inside the hero column bottom */}
          <QuickActions actions={quickActions} />
        </div>

        {/* RIGHT COLUMN: 4 StatCards + 2 UsageCards */}
        <div className="dashboard-insights">
          <section className="stats-grid">
            {role === ROLES.ADMIN && (
              <>
                <StatCard
                  type="health"
                  title="Society Health"
                  value="92"
                  subtitle="Excellent • ↑ 4%"
                  color="green"
                  to="/facilities"
                />
                <StatCard
                  type="residents"
                  title="Total Residents"
                  value={stats.residentsCount}
                  subtitle="Verified accounts"
                  color="purple"
                  to="/residents"
                />
                <StatCard
                  type="maintenance"
                  title="Collection Rate"
                  value={`${stats.collectionRate}%`}
                  subtitle={`₹${stats.pendingTotal.toLocaleString("en-IN")} pending`}
                  color="orange"
                  to="/payments"
                />
                <StatCard
                  type="complaints"
                  title="Open Complaints"
                  value={stats.openComplaintsCount}
                  subtitle={stats.openComplaintsCount ? "Needs review →" : "All resolved"}
                  color="pink"
                  to="/complaints"
                />
              </>
            )}

            {role === ROLES.RESIDENT && (
              <>
                <StatCard
                  type="complaints"
                  title="My Complaints"
                  value={stats.openComplaintsCount}
                  subtitle={stats.openComplaintsCount ? "In progress →" : "All resolved"}
                  color="pink"
                  to="/complaints"
                />
                <StatCard
                  type="maintenance"
                  title="Maintenance Due"
                  value={
                    stats.myPendingDues
                      ? `₹${stats.myPendingDues.toLocaleString("en-IN")}`
                      : stats.myAwaitingApprovalDues
                      ? `₹${stats.myAwaitingApprovalDues.toLocaleString("en-IN")}`
                      : "Nil"
                  }
                  subtitle={
                    stats.myPendingDues
                      ? stats.myPendingCount > 0
                        ? `${stats.myPendingCount} bill${stats.myPendingCount > 1 ? "s" : ""} due${stats.latestPendingMonth ? ` · ${stats.latestPendingMonth}` : ""} →`
                        : "Pending payment"
                      : stats.myAwaitingApprovalDues
                      ? "Awaiting Admin approval ⏳"
                      : "All cleared ✅"
                  }
                  color={stats.myPendingDues ? "orange" : stats.myAwaitingApprovalDues ? "blue" : "green"}
                  to="/payments"
                />
                <StatCard
                  type="visitors"
                  title="Visitor Passes"
                  value={stats.myVisitorsCount}
                  subtitle={stats.myVisitorsCount ? "Awaiting arrival" : "Pre-approve guest"}
                  color="purple"
                  to="/visitors"
                />
                <StatCard
                  type="facilities"
                  title="Club & Pool"
                  value="Available"
                  subtitle="Book slot →"
                  color="green"
                  to="/facilities"
                />
              </>
            )}

            {role === ROLES.GUARD && (
              <>
                <StatCard
                  type="visitors"
                  title="Pending Approval"
                  value={stats.pendingVisitorsCount}
                  subtitle="Visitor requests"
                  color="purple"
                  to="/visitors"
                />
                <StatCard
                  type="maintenance"
                  title="Visitors Inside"
                  value={stats.insideVisitorsCount}
                  subtitle="On premises"
                  color="orange"
                  to="/visitors"
                />
                <StatCard
                  type="security"
                  title="Guards On Duty"
                  value="1 / 4"
                  subtitle="Shift operational"
                  color="green"
                  to="/security"
                />
                <StatCard
                  type="complaints"
                  title="Open Incidents"
                  value={stats.incidentsCount}
                  subtitle="Security logs"
                  color="pink"
                  to="/security"
                />
              </>
            )}

            {role === ROLES.MAINTENANCE && (
              <>
                <StatCard
                  type="tasks"
                  title="Assigned Tasks"
                  value={stats.assignedOrdersCount}
                  subtitle="Work orders"
                  color="purple"
                  to="/complaints"
                />
                <StatCard
                  type="time"
                  title="In Progress"
                  value={stats.inProgressCount}
                  subtitle="Under repair"
                  color="orange"
                  to="/complaints"
                />
                <StatCard
                  type="health"
                  title="Completed"
                  value={stats.completedCount}
                  subtitle="Closed tasks"
                  color="green"
                  to="/complaints"
                />
                <StatCard
                  type="complaints"
                  title="Urgent Priority"
                  value={stats.urgentCount}
                  subtitle="High attention"
                  color="pink"
                  to="/complaints"
                />
              </>
            )}
          </section>

          {/* Resource & Operations Usage Metrics */}
          <section className="usage-grid">
            {role === ROLES.MAINTENANCE ? (
              <>
                <UsageCard title="Resolution Rate" percentage={82} description="On track this week" type="energy" />
                <UsageCard title="Tool Inventory" percentage={94} description="Equipment ready" type="water" />
              </>
            ) : role === ROLES.GUARD ? (
              <>
                <UsageCard title="Gate Flow" percentage={76} description="Active gate traffic" type="energy" />
                <UsageCard title="Parking Occupancy" percentage={65} description="Visitor bays open" type="water" />
              </>
            ) : (
              <>
                <UsageCard
                  title="Energy Usage"
                  percentage={utilities.energyPercent}
                  lastMonthPercentage={utilities.lastMonthEnergyPercent}
                  readingText={`${utilities.energyKwh ?? 186} kWh`}
                  description={utilities.energyLabel || "Moderate Usage"}
                  type="energy"
                  canEdit={role === ROLES.ADMIN}
                  onEdit={openUtilityModal}
                />
                <UsageCard
                  title="Water Usage"
                  percentage={utilities.waterPercent}
                  lastMonthPercentage={utilities.lastMonthWaterPercent}
                  readingText={`${utilities.waterKl ?? 8.2} kL`}
                  description={utilities.waterLabel || "Efficient Usage"}
                  type="water"
                  canEdit={role === ROLES.ADMIN}
                  onEdit={openUtilityModal}
                />
              </>
            )}
          </section>
        </div>
      </div>

      {/* RESIDENT MAINTENANCE BILLS: Shows unpaid/active bills generated by Admin */}
      {role === ROLES.RESIDENT && (() => {
        const normFlat = (v) => String(v || "").replace(/[-\s]+/g, "").toUpperCase();
        const myFlatNorm = normFlat(user?.flat);
        const scopedBills = (myFlatNorm
          ? myBills.filter((b) => !b.flat || normFlat(b.flat) === myFlatNorm)
          : myBills
        ).filter((b) => b.status && b.status !== "Paid");
        if (!scopedBills.length) return null;
        return (
        <section className="resident-bills-panel">
          <div className="card-header">
            <div>
              <h3>My Maintenance Bills</h3>
              <p>Active maintenance dues for Flat {user?.flat || "A-1203"}</p>
            </div>
            <button onClick={() => navigate("/payments")}>View All Bills →</button>
          </div>
          <div className="resident-bills-grid">
            {[...scopedBills]
              .sort((a, b) => {
                const rank = (s) =>
                  s === "Overdue" ? 0 : s === "Pending" || s === "Rejected" ? 1 : s === "Pending Approval" || s === "Under Verification" ? 2 : 3;
                return rank(a.status) - rank(b.status);
              })
              .slice(0, 4)
              .map((bill) => {
                const unpaid = bill.status === "Pending" || bill.status === "Overdue" || bill.status === "Rejected";
                const statusCls = String(bill.status || "Pending").toLowerCase().replace(/\s+/g, "-");
                return (
                  <article className="resident-bill-item" key={bill.id}>
                    <div className="resident-bill-top">
                      <div>
                        <strong>{bill.month || "Maintenance Bill"}</strong>
                        <small>
                          {bill.id} · Flat {bill.flat || user?.flat} · Due {bill.date || "-"}
                        </small>
                      </div>
                      <span className={`resident-bill-badge ${statusCls}`}>{bill.status}</span>
                    </div>
                    <div className="resident-bill-bottom">
                      <span className="resident-bill-amount">₹{(bill.amount || 0).toLocaleString("en-IN")}</span>
                      <button
                        type="button"
                        className={`resident-bill-pay ${unpaid ? "" : "secondary"}`}
                        onClick={() => navigate("/payments")}
                      >
                        {unpaid ? "Pay Now →" : "View Details →"}
                      </button>
                    </div>
                  </article>
                );
              })}
          </div>
        </section>
        );
      })()}

      {/* BOTTOM SECTION: Role-Tailored Activity (Notices, Bookings, Visitors/Tasks) */}
      <RecentActivity user={user} />

      {/* OPERATIONS PANEL: Security, Maintenance, and Announcements */}
      <OperationsPanel user={user} />

      {showUtilityModal && role === ROLES.ADMIN && (
        <div className="profile-modal-backdrop" style={{ zIndex: 9999 }} onClick={() => setShowUtilityModal(false)}>
          <form
            className="utility-modal profile-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveUtilities}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h2 style={{ margin: 0 }}>Energy &amp; Water Usage</h2>
                <p style={{ margin: "4px 0 0", fontSize: "11px", color: "#9fb2cc" }}>
                  Configure live society meter metrics shown on Dashboard &amp; Reports
                </p>
              </div>
              <button type="button" onClick={() => setShowUtilityModal(false)}>
                <X size={18} />
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginTop: "10px" }}>
              <label>
                Energy Usage (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={utilityForm.energyPercent}
                  onChange={(e) => setUtilityForm((f) => ({ ...f, energyPercent: e.target.value }))}
                  required
                />
              </label>
              <label>
                Energy Meter (kWh)
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={utilityForm.energyKwh}
                  onChange={(e) => setUtilityForm((f) => ({ ...f, energyKwh: e.target.value }))}
                />
              </label>
              <label>
                Last Month Energy (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={utilityForm.lastMonthEnergyPercent}
                  onChange={(e) => setUtilityForm((f) => ({ ...f, lastMonthEnergyPercent: e.target.value }))}
                />
              </label>
              <label>
                Energy Status Label
                <input
                  type="text"
                  maxLength={40}
                  value={utilityForm.energyLabel}
                  onChange={(e) => setUtilityForm((f) => ({ ...f, energyLabel: e.target.value }))}
                  placeholder="Moderate Usage"
                />
              </label>
              <label>
                Water Usage (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={utilityForm.waterPercent}
                  onChange={(e) => setUtilityForm((f) => ({ ...f, waterPercent: e.target.value }))}
                  required
                />
              </label>
              <label>
                Water Volume (kL)
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={utilityForm.waterKl}
                  onChange={(e) => setUtilityForm((f) => ({ ...f, waterKl: e.target.value }))}
                />
              </label>
              <label>
                Last Month Water (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={utilityForm.lastMonthWaterPercent}
                  onChange={(e) => setUtilityForm((f) => ({ ...f, lastMonthWaterPercent: e.target.value }))}
                />
              </label>
              <label>
                Water Status Label
                <input
                  type="text"
                  maxLength={40}
                  value={utilityForm.waterLabel}
                  onChange={(e) => setUtilityForm((f) => ({ ...f, waterLabel: e.target.value }))}
                  placeholder="Efficient Usage"
                />
              </label>
            </div>

            <footer>
              <button type="button" onClick={() => setShowUtilityModal(false)}>
                Cancel
              </button>
              <button type="submit" disabled={savingUtilities}>
                {savingUtilities ? "Saving..." : "Save usage"}
              </button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
}
