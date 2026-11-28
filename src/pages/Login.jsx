import { useEffect, useState } from "react";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  Home,
  LockKeyhole,
  Mail,
  Server,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import AuthIntro from "../components/auth/AuthIntro";
import ApartmentLogo from "../components/common/ApartmentLogo";
import ServerConfigModal from "../components/common/ServerConfigModal";
import { DEFAULT_API_URL, apiRequest, getServerLabel, setApiUrl, warmServer } from "../services/api";
import "./Login.css";

const ROLE_OPTIONS = [
  {
    role: "Admin",
    title: "Society Admin",
    tagline: "Full management authority",
    icon: Building2,
    badge: "Admin",
    demoUsername: "admin",
    demoPassword: "Admin@123",
    description: "Manage residents, staff, notices, all complaints & financial records",
  },
  {
    role: "Resident",
    title: "Resident",
    tagline: "Personal flat access",
    icon: Home,
    badge: "Resident",
    demoUsername: "arjun",
    demoPassword: "Resident@123",
    description: "Track complaints, submit visitor requests, pay dues & book facilities",
  },
  {
    role: "Security Guard",
    title: "Security Personnel",
    tagline: "Gate & visitor desk",
    icon: ShieldCheck,
    badge: "Security",
    demoUsername: "guard",
    demoPassword: "Guard@123",
    description: "Verify visitors, record gate entry/exit logs & trigger emergency alerts",
  },
  {
    role: "Maintenance Staff",
    title: "Maintenance Team",
    tagline: "Task-based work orders",
    icon: Wrench,
    badge: "Technician",
    demoUsername: "ravi",
    demoPassword: "Maint@123",
    description: "View assigned repair tasks, update job status & add repair notes",
  },
];

export default function Login({ onLogin, notice = "", defaultLogin = "" }) {
  const [selectedRole, setSelectedRole] = useState(ROLE_OPTIONS[0]);
  const [email, setEmail] = useState(defaultLogin || ROLE_OPTIONS[0].demoUsername);
  const [password, setPassword] = useState(ROLE_OPTIONS[0].demoPassword);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [showServerModal, setShowServerModal] = useState(false);

  // Wake up Render Cloud server while user views the login screen
  useEffect(() => {
    warmServer();
  }, []);

  const selectRole = (item) => {
    setSelectedRole(item);
    setEmail(item.demoUsername);
    setPassword(item.demoPassword);
    setError("");
  };

  const login = async (event) => {
    event.preventDefault();

    if (!email.trim() || !password.trim()) {
      setError("Enter your username or email and your password.");
      return;
    }

    try {
      setError("");
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({ login: email, password }),
      });
      localStorage.setItem("smartSocietyToken", data.token);
      onLogin({
        role: data.user.role,
        email: data.user.email,
        username: data.user.username,
        name: data.user.name,
        flat: data.user.flat || data.user.role,
      });
    } catch (err) {
      setError(err.message === "Failed to fetch" ? "Cannot reach the server. Is the backend running?" : err.message);
    }
  };

  return (
    <main className="login-page">
      <AuthIntro />

      <section className="login-panel">
        <div className="login-panel-topbar">
          <button
            type="button"
            className="login-server-pill-btn"
            onClick={() => setShowServerModal(true)}
            title="Configure Server Connection"
          >
            <Server size={14} />
            <span>Server: <strong>{getServerLabel()}</strong></span>
          </button>
        </div>
        <div className="login-welcome-note-wrap">
          <span className="login-welcome-line" />
          <p className="login-welcome-note">WELCOME TO OUR COMMUNITY</p>
          <span className="login-welcome-line" />
        </div>
        <form className="login-card" onSubmit={login}>
          <div className="login-card-brand" aria-hidden="true">
            <span>
              <ApartmentLogo size={40} />
            </span>
            <strong>
              My <b>Apartment</b>
            </strong>
            <small>A Better Living. Together.</small>
          </div>

          <div className="login-card-heading">
            <h2>Welcome Back</h2>
            <p>Select your role and login to access your portal</p>
          </div>

          <div className="login-server-status-bar">
            <div className="login-server-info">
              <span className="login-server-dot" />
              <span className="login-server-label">Server:</span>
              <strong className="login-server-name">{getServerLabel()}</strong>
            </div>
            <button
              type="button"
              className="login-server-change-btn"
              onClick={() => setShowServerModal(true)}
              title="Change server connection"
            >
              <Server size={12} />
              <span>Configure</span>
            </button>
          </div>

          <div className="login-roles-header">
            <div className="login-roles-label">
              <span>Select Login Role</span>
              <span>4 Authorities</span>
            </div>
            <div className="login-roles-grid">
              {ROLE_OPTIONS.map((item) => {
                const Icon = item.icon;
                const isActive = selectedRole.role === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    className={`login-role-card ${isActive ? "active" : ""}`}
                    onClick={() => selectRole(item)}
                  >
                    <span className="login-role-card-icon">
                      <Icon size={17} />
                    </span>
                    <span className="login-role-card-text">
                      <strong>{item.title}</strong>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {notice && !error && (
            <p className="auth-success" role="status">
              <CheckCircle2 size={17} /> {notice}
            </p>
          )}

          <label className="login-field">
            <span>Email, Mobile or Username</span>
            <span className="login-input">
              <Mail size={18} aria-hidden="true" />
              <input
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                type="text"
                placeholder="Enter your email or mobile"
                required
              />
            </span>
          </label>

          <label className="login-field">
            <span>Password</span>
            <span className="login-input">
              <LockKeyhole size={18} aria-hidden="true" />
              <input
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                required
              />
              <button
                className="password-toggle"
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </span>
          </label>

          {error && (
            <div className="login-error-wrapper">
              <p className="login-error" role="alert">
                {error}
              </p>
              <div className="login-error-actions">
                <button
                  type="button"
                  className="login-error-cloud-btn"
                  onClick={() => {
                    setApiUrl(DEFAULT_API_URL);
                    setError("");
                    window.location.reload();
                  }}
                >
                  <Cloud size={13} />
                  <span>Switch to Cloud Server (Online)</span>
                </button>
                <button
                  type="button"
                  className="login-error-server-btn"
                  onClick={() => setShowServerModal(true)}
                >
                  <Server size={13} />
                  <span>Configure Server</span>
                </button>
              </div>
            </div>
          )}

          <div className="login-row">
            <label className="remember">
              <input type="checkbox" defaultChecked />
              <span>Keep me signed in</span>
            </label>
            <button
              type="button"
              onClick={() =>
                setError(
                  "Please contact your apartment administrator to reset your password.",
                )
              }
            >
              Forgot Password?
            </button>
          </div>

          <button className="login-submit" type="submit">
            Login as {selectedRole.title} <ArrowRight size={18} />
          </button>

          <button
            type="button"
            className="login-server-btn"
            onClick={() => setShowServerModal(true)}
          >
            <Server size={14} /> Server: <strong>{getServerLabel()}</strong> (Change)
          </button>
        </form>
      </section>

      <ServerConfigModal
        isOpen={showServerModal}
        onClose={() => setShowServerModal(false)}
      />
    </main>
  );
}
