import { useState } from "react";
import {
  Server,
  Wifi,
  Cloud,
  Monitor,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  X,
} from "lucide-react";
import {
  DEFAULT_API_URL,
  LOCAL_WIFI_API_URL,
  LOCAL_PC_API_URL,
  getApiUrl,
  setApiUrl,
  testApiConnection,
  getServerLabel,
} from "../../services/api";
import "./ServerConfigModal.css";

export default function ServerConfigModal({ isOpen, onClose }) {
  if (!isOpen) return null;
  return <ServerConfigModalDialog onClose={onClose} />;
}

function ServerConfigModalDialog({ onClose }) {
  const [url, setUrl] = useState(() => getApiUrl());
  const [status, setStatus] = useState(null); // { type: 'success' | 'error' | 'loading', message: '' }
  const [testing, setTesting] = useState(false);

  const presets = [
    {
      id: "render",
      title: "Render Cloud Server",
      badge: "Permanent / Online",
      badgeColor: "#a855f7",
      icon: Cloud,
      url: DEFAULT_API_URL,
      note: "Online 24/7. Works on Mobile Data, Wi-Fi & anywhere.",
    },
    {
      id: "wifi",
      title: "Local PC Wi-Fi",
      badge: "Fast Local",
      badgeColor: "#10b981",
      icon: Wifi,
      url: LOCAL_WIFI_API_URL,
      note: "Connect to PC backend when phone and laptop share the same Wi-Fi.",
    },
    {
      id: "localhost",
      title: "PC Localhost",
      badge: "Browser Only",
      badgeColor: "#3b82f6",
      icon: Monitor,
      url: LOCAL_PC_API_URL,
      note: "For direct web browser development on PC.",
    },
  ];

  const handleTest = async (testUrl) => {
    const target = testUrl || url;
    setTesting(true);
    setStatus({ type: "loading", message: `Connecting to ${target}...` });
    const result = await testApiConnection(target);
    setTesting(false);

    if (result.ok) {
      setStatus({
        type: "success",
        message: `Connected successfully! (Database: ${result.data?.database || result.data?.db || "connected"}, Version: ${result.data?.version || "2.0.0"})`,
      });
    } else {
      setStatus({
        type: "error",
        message: `Connection failed: ${result.error || "No response"}. Ensure backend is running and URL is reachable.`,
      });
    }
  };

  const handleSelectPreset = (presetUrl) => {
    setUrl(presetUrl);
    handleTest(presetUrl);
  };

  const handleSave = () => {
    setApiUrl(url);
    setStatus({ type: "success", message: "Saved! Connecting to server..." });
    setTimeout(() => {
      window.location.reload();
    }, 600);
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
              <p>Configure backend API address for Mobile App &amp; Web</p>
            </div>
          </div>
          <button className="server-modal-close" onClick={onClose} aria-label="Close modal">
            <X size={20} />
          </button>
        </div>

        <div className="server-modal-body">
          <div className="server-current-pill">
            <span>Current Active:</span>
            <strong>{getServerLabel(url)}</strong>
            <code>{url}</code>
          </div>

          <div className="server-presets-section">
            <span className="server-section-label">Select Server Preset:</span>
            <div className="server-preset-grid">
              {presets.map((preset) => {
                const Icon = preset.icon;
                const isSelected = url.trim().replace(/\/+$/, "") === preset.url.replace(/\/+$/, "");
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className={`server-preset-card ${isSelected ? "selected" : ""}`}
                    onClick={() => handleSelectPreset(preset.url)}
                  >
                    <div className="preset-card-left">
                      <span className="preset-icon-wrap" style={{ background: `${preset.badgeColor}22`, color: preset.badgeColor }}>
                        <Icon size={18} />
                      </span>
                      <div className="preset-card-text">
                        <div className="preset-card-title-row">
                          <strong>{preset.title}</strong>
                          <span className="preset-badge" style={{ borderColor: preset.badgeColor, color: preset.badgeColor }}>
                            {preset.badge}
                          </span>
                        </div>
                        <p>{preset.note}</p>
                        <code className="preset-url">{preset.url}</code>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="server-field-label">
            <span>Or Enter Custom API Server URL:</span>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="e.g. http://10.104.19.183:5001/api or https://..."
              className="server-input"
            />
          </label>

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
              <strong>Mobile Tip:</strong> On phone mobile data (4G/5G), select <strong>Render Cloud Server</strong>. If phone is on home Wi-Fi with your PC, you can also select <strong>Local PC Wi-Fi</strong>.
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
