import { useState } from "react";
import { Server, Wifi, CheckCircle2, AlertCircle, RefreshCw, X } from "lucide-react";
import { getApiUrl, setApiUrl, testApiConnection } from "../../services/api";
import "./ServerConfigModal.css";

export default function ServerConfigModal({ isOpen, onClose }) {
  if (!isOpen) return null;
  return <ServerConfigModalDialog onClose={onClose} />;
}

function ServerConfigModalDialog({ onClose }) {
  const [url, setUrl] = useState(() => getApiUrl());
  const [status, setStatus] = useState(null); // { type: 'success' | 'error' | 'loading', message: '' }
  const [testing, setTesting] = useState(false);

  const handleTest = async (testUrl) => {
    const target = testUrl || url;
    setTesting(true);
    setStatus({ type: "loading", message: "Connecting to server..." });
    const result = await testApiConnection(target);
    setTesting(false);

    if (result.ok) {
      setStatus({
        type: "success",
        message: `Connected successfully! (Database: ${result.data?.db || "online"})`,
      });
    } else {
      setStatus({
        type: "error",
        message: `Connection failed: ${result.error || "No response"}. Make sure the backend is running and reachable.`,
      });
    }
  };

  const handleSave = () => {
    setApiUrl(url);
    setStatus({ type: "success", message: "Saved! Reloading page..." });
    setTimeout(() => {
      window.location.reload();
    }, 700);
  };

  const handleReset = () => {
    setApiUrl("");
    const defaultUrl = getApiUrl();
    setUrl(defaultUrl);
    handleTest(defaultUrl);
  };

  return (
    <div className="server-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="server-modal" onClick={(e) => e.stopPropagation()}>
        <div className="server-modal-header">
          <div className="server-modal-title">
            <Server size={22} className="server-icon" />
            <div>
              <h3>Server Connection Settings</h3>
              <p>Configure backend API address for Web &amp; Mobile App</p>
            </div>
          </div>
          <button className="server-modal-close" onClick={onClose} aria-label="Close modal">
            <X size={20} />
          </button>
        </div>

        <div className="server-modal-body">
          <label className="server-field-label">
            <span>API Server URL</span>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="e.g. http://192.168.1.3:5001/api"
              className="server-input"
            />
          </label>

          <div className="server-quick-buttons">
            <span className="quick-label">Quick select:</span>
            <button
              type="button"
              className="quick-btn"
              onClick={() => {
                const u = "http://192.168.1.3:5001/api";
                setUrl(u);
                handleTest(u);
              }}
            >
              Wi-Fi Phone (192.168.1.3)
            </button>
            <button
              type="button"
              className="quick-btn"
              onClick={() => {
                const u = "https://tough-lamps-yell.loca.lt/api";
                setUrl(u);
                handleTest(u);
              }}
            >
              Cloud Tunnel (4G/5G)
            </button>
            <button
              type="button"
              className="quick-btn"
              onClick={() => {
                const u = "http://10.0.2.2:5001/api";
                setUrl(u);
                handleTest(u);
              }}
            >
              Emulator (10.0.2.2)
            </button>
            <button
              type="button"
              className="quick-btn"
              onClick={() => {
                const u = "http://localhost:5001/api";
                setUrl(u);
                handleTest(u);
              }}
            >
              PC (localhost)
            </button>
          </div>

          {status && (
            <div className={`server-status-box status-${status.type}`}>
              {status.type === "success" && <CheckCircle2 size={18} />}
              {status.type === "error" && <AlertCircle size={18} />}
              {status.type === "loading" && <RefreshCw size={18} className="spinner" />}
              <span>{status.message}</span>
            </div>
          )}

          <div className="server-info-note">
            <Wifi size={16} />
            <span>
              <strong>Mobile Tip:</strong> When using on a mobile phone, connect to Wi-Fi and use <code>http://192.168.1.3:5001/api</code>, or use <strong>Cloud Tunnel</strong> if on mobile data.
            </span>
          </div>
        </div>

        <div className="server-modal-footer">
          <button type="button" className="server-btn-secondary" onClick={handleReset}>
            Reset Default
          </button>
          <div className="server-modal-actions">
            <button
              type="button"
              className="server-btn-test"
              onClick={() => handleTest()}
              disabled={testing}
            >
              {testing ? "Testing..." : "Test Connection"}
            </button>
            <button type="button" className="server-btn-primary" onClick={handleSave}>
              Save &amp; Connect
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
