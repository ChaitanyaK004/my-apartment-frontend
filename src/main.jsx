import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App";
import "./index.css";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("App Crash:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: "100vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: "radial-gradient(circle at top, #111e38 0%, #060c18 100%)",
            color: "#fff",
            padding: "24px",
            textAlign: "center",
            fontFamily: "system-ui, sans-serif",
          }}
        >
          <div style={{ fontSize: "48px", marginBottom: "16px" }}>🏢</div>
          <h2 style={{ fontSize: "20px", fontWeight: 700, margin: "0 0 8px", color: "#f87171" }}>
            Something went wrong
          </h2>
          <p
            style={{
              fontSize: "13px",
              color: "#94a3b8",
              maxWidth: "360px",
              margin: "0 0 20px",
              lineHeight: 1.5,
            }}
          >
            {this.state.error?.message || "An unexpected error occurred while loading the application."}
          </p>
          <div style={{ display: "flex", gap: "10px" }}>
            <button
              onClick={() => {
                try {
                  localStorage.removeItem("smartSocietyToken");
                  localStorage.removeItem("smartSocietyUser");
                } catch {}
                window.location.reload();
              }}
              style={{
                padding: "10px 18px",
                borderRadius: "10px",
                border: "1px solid rgba(255,255,255,0.2)",
                background: "rgba(255,255,255,0.1)",
                color: "#fff",
                fontSize: "13px",
                cursor: "pointer",
              }}
            >
              Reset Session
            </button>
            <button
              onClick={() => window.location.reload()}
              style={{
                padding: "10px 18px",
                borderRadius: "10px",
                border: "none",
                background: "linear-gradient(135deg, #0284c7, #0ea5e9)",
                color: "#fff",
                fontSize: "13px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);

// Register service worker for installable PWA web support only (avoid inside native WebView)
if (
  "serviceWorker" in navigator &&
  import.meta.env.PROD &&
  typeof window !== "undefined" &&
  !window.Capacitor &&
  window.location.protocol !== "capacitor:"
) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // SW fallback
    });
  });
}


