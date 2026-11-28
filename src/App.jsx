import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useEffect, useState } from "react";
import NotificationsProvider from "./context/NotificationsProvider";
import { canOpen } from "./config/access";
import { apiRequest, clearApiCache, prefetchAppData } from "./services/api";
import "./pages/Operations.css";

import Sidebar from "./components/layout/Sidebar";
import Header from "./components/layout/Header";
import Features from "./pages/Features";

import Dashboard from "./pages/Dashboard";
import Residents from "./pages/Residents";
import Complaints from "./pages/Complaints";
import Payments from "./pages/Payments";
import Visitors from "./pages/Visitors";
import Facilities from "./pages/Facilities";
import Notices from "./pages/Notices";
import Profile from "./pages/Profile";
import Community from "./pages/Community";
import Parking from "./pages/Parking";
import Security from "./pages/Security";
import Activity from "./pages/Activity";
import Calendar from "./pages/Calendar";
import Reports from "./pages/Reports";
import Notifications from "./pages/Notifications";
import HelpSupport from "./pages/HelpSupport";
import Login from "./pages/Login";
import Maintenance from "./pages/Maintenance";
import Signup from "./pages/Signup";

// Same shape the Login page saves
const sessionUser = (u) => ({ role: u.role, email: u.email, username: u.username, name: u.name, flat: u.flat || u.role });

// The mobile app opens  https://your-site/#handoff=<one-time-code>&next=/maintenance
const readHandoff = () => {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const code = params.get("handoff");
  const next = params.get("next");
  return code ? { code, next: next && next.startsWith("/") && !next.startsWith("//") ? next : "/" } : null;
};

// A code can be redeemed once, so never send it twice (React StrictMode runs effects twice in dev)
const redeemed = new Set();

// Shows the page only to the roles allowed in config/access.js
function Guard({ user, path, children }) {
  return canOpen(user.role, path) ? children : <Navigate to="/" replace />;
}

function App() {
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [user, setUser] = useState(() => {
    try {
      const savedUser = JSON.parse(localStorage.getItem("smartSocietyUser"));
      return localStorage.getItem("smartSocietyToken") ? savedUser : null;
    } catch {
      return null;
    }
  });

  const [handoff, setHandoff] = useState(readHandoff);
  // Logged-out screens: "login" or "signup" (the URL /signup opens the signup page directly)
  const [authView, setAuthView] = useState(() => (window.location.pathname === "/signup" ? "signup" : "login"));
  const [authNotice, setAuthNotice] = useState({ text: "", login: "" });
  const showAuth = (view, notice = { text: "", login: "" }) => {
    window.history.pushState(null, "", view === "signup" ? "/signup" : "/");
    setAuthNotice(notice);
    setAuthView(view);
  };
  useEffect(() => {
    const onBack = () => setAuthView(window.location.pathname === "/signup" ? "signup" : "login");
    window.addEventListener("popstate", onBack);
    return () => window.removeEventListener("popstate", onBack);
  }, []);
  const [handoffError, setHandoffError] = useState("");

  // Mobile app -> website sign-in (one-time code, see backend routes/auth.js)
  useEffect(() => {
    if (!handoff || redeemed.has(handoff.code)) return;
    redeemed.add(handoff.code);
    window.history.replaceState(null, "", handoff.next); // remove the code from the address bar right away
    apiRequest("/auth/handoff/redeem", { method: "POST", body: JSON.stringify({ code: handoff.code }) })
      .then((data) => {
        localStorage.setItem("smartSocietyToken", data.token);
        const details = sessionUser(data.user);
        localStorage.setItem("smartSocietyUser", JSON.stringify(details));
        setUser(details);
      })
      .catch((err) => setHandoffError(err.message === "Failed to fetch" ? "Cannot reach the server." : err.message))
      .finally(() => setHandoff(null));
  }, [handoff]);

  // Token expired or account removed -> back to the login screen
  useEffect(() => {
    const expired = () => {
      localStorage.removeItem("smartSocietyUser");
      localStorage.removeItem("smartSocietyToken");
      clearApiCache();
      setIsMobileNavOpen(false);
      if (window.location.pathname !== "/" && window.location.pathname !== "/signup") {
        window.history.replaceState(null, "", "/");
      }
      setUser(null);
    };
    window.addEventListener("auth:expired", expired);
    return () => window.removeEventListener("auth:expired", expired);
  }, []);

  // Warm up role-accessible endpoints in background for instant 0ms page switches
  useEffect(() => {
    if (user?.role) prefetchAppData(user.role);
  }, [user?.username, user?.role]);

  const login = (details) => {
    clearApiCache();
    setIsMobileNavOpen(false);
    localStorage.setItem("smartSocietyUser", JSON.stringify(details));
    if (window.location.pathname !== "/") {
      window.history.replaceState(null, "", "/");
    }
    setUser(details);
  };

  const updateUser = (details) => {
    localStorage.setItem("smartSocietyUser", JSON.stringify(details));
    setUser(details);
  };

  const logout = () => {
    localStorage.removeItem("smartSocietyUser");
    localStorage.removeItem("smartSocietyToken");
    clearApiCache();
    setIsMobileNavOpen(false);
    if (window.location.pathname !== "/") {
      window.history.replaceState(null, "", "/");
    }
    setUser(null);
  };

  if (handoff) return <div className="handoff-screen"><div className="handoff-spinner" /><p>Signing you in from the My Apartment app…</p></div>;
  if (!user) {
    if (authView === "signup") {
      return <Signup
        onShowLogin={() => showAuth("login")}
        onRegistered={(email) => showAuth("login", { text: "Registration successful! Log in with your email or mobile number and password.", login: email })}
      />;
    }
    return <>
      {handoffError && <div className="handoff-error" role="alert">{handoffError} Please log in below.</div>}
      <Login key={authNotice.login} onLogin={login} onShowSignup={() => showAuth("signup")} notice={authNotice.text} defaultLogin={authNotice.login} />
    </>;
  }

  const guard = (path, element) => <Guard user={user} path={path}>{element}</Guard>;

  return (
    <BrowserRouter>
      <NotificationsProvider user={user}>
      <div className="app">
        <Sidebar
          isMobileNavOpen={isMobileNavOpen}
          onMobileNavClose={() => setIsMobileNavOpen(false)}
          user={user}
        />

        <main className={`main-content ${isMobileNavOpen ? "mobile-nav-open" : ""}`}>
          <Header
            isMobileNavOpen={isMobileNavOpen}
            onMobileNavToggle={() => setIsMobileNavOpen((isOpen) => !isOpen)}
            user={user}
            onLogout={logout}
          />

          <div className="page-content">
            <Routes>
              <Route path="/" element={<Dashboard user={user} />} />
              <Route path="/dashboard" element={<Dashboard user={user} />} />
              <Route path="/residents" element={guard("/residents", <Residents user={user} />)} />
              <Route path="/complaints" element={guard("/complaints", <Complaints user={user} />)} />
              <Route path="/payments" element={guard("/payments", <Payments user={user} />)} />
              <Route path="/visitors" element={guard("/visitors", <Visitors user={user} />)} />
              <Route path="/facilities" element={guard("/facilities", <Facilities user={user} />)} />
              <Route path="/notices" element={<Notices user={user} />} />
              <Route path="/profile" element={<Profile user={user} onUserUpdate={updateUser} />} />
              <Route path="/community" element={guard("/community", <Community user={user} />)} />
              <Route path="/parking" element={guard("/parking", <Parking user={user} />)} />
              <Route path="/security" element={guard("/security", <Security user={user} />)} />
              <Route path="/maintenance" element={guard("/maintenance", <Maintenance user={user} />)} />
              <Route path="/features" element={<Features />} />
              <Route path="/activity" element={<Activity />} />
              <Route path="/calendar" element={<Calendar user={user} />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/notifications" element={<Notifications />} />
              <Route path="/help-support" element={<HelpSupport />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </main>
      </div>
      </NotificationsProvider>
    </BrowserRouter>
  );
}

export default App;