import React, { useState } from "react";
import {
  AlertTriangle,
  Flame,
  HeartPulse,
  Radio,
  ShieldAlert,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { broadcastEmergencySos } from "../../utils/emergencySync";

const EMERGENCY_TYPES = [
  { id: "Medical Emergency", label: "Medical Emergency", icon: HeartPulse, color: "#f87171" },
  { id: "Fire / Smoke Alert", label: "Fire / Smoke Alert", icon: Flame, color: "#fb923c" },
  { id: "Security Threat", label: "Security / Intruder", icon: ShieldAlert, color: "#60a5fa" },
  { id: "Lift / Infrastructure", label: "Lift / Infrastructure", icon: Zap, color: "#facc15" },
  { id: "Emergency SOS", label: "General SOS Alert", icon: AlertTriangle, color: "#ef4444" },
];

export default function EmergencySosModal({ isOpen, onClose, user, onAlertSent }) {
  const [selectedType, setSelectedType] = useState("Medical Emergency");
  const isGuard = user?.role === "Security Guard" || user?.role === "Guard" || user?.role === "guard";
  const [location, setLocation] = useState(
    user?.flat
      ? `Flat ${user.flat}`
      : isGuard
      ? "Security Gate / Main Desk"
      : "Society Premises"
  );
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!location.trim()) {
      setError("Please specify your location");
      return;
    }
    setError("");
    setConfirmOpen(true);
  };

  const handleConfirmBroadcast = async () => {
    setSending(true);
    setError("");

    try {
      const res = await broadcastEmergencySos({
        emergencyType: selectedType,
        location: location.trim(),
        message:
          message.trim() ||
          `EMERGENCY ALERT: ${selectedType} reported at ${location.trim()} by ${user?.name || "Resident"}!`,
        user,
      });

      if (onAlertSent) onAlertSent(res);
      setConfirmOpen(false);
      onClose();
    } catch (err) {
      setError(err.message || "Failed to broadcast emergency alert");
      setConfirmOpen(false);
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="emergency-modal-backdrop"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 999998,
        background: "rgba(5, 1, 3, 0.85)",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
      onClick={onClose}
    >
      <form
        className="emergency-sos-modal"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        style={{
          width: "100%",
          maxWidth: "480px",
          borderRadius: "18px",
          background: "linear-gradient(165deg, #22080d 0%, #110306 100%)",
          border: "2px solid #ef4444",
          boxShadow: "0 0 35px rgba(239, 68, 68, 0.45)",
          padding: "22px",
          color: "#fff",
          position: "relative",
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span
              style={{
                display: "grid",
                placeItems: "center",
                width: "32px",
                height: "32px",
                borderRadius: "50%",
                background: "#ef4444",
                color: "#fff",
              }}
            >
              <AlertTriangle size={18} />
            </span>
            <div>
              <h2 style={{ margin: 0, fontSize: "17px", fontWeight: 800, color: "#fee2e2" }}>
                TRIGGER EMERGENCY SOS
              </h2>
              <span style={{ fontSize: "10.5px", color: "#fca5a5" }}>
                Broadcasts instantly to all Residents, Maintenance Team, Security &amp; Admins
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            style={{
              background: "rgba(255, 255, 255, 0.1)",
              border: "none",
              borderRadius: "50%",
              width: "30px",
              height: "30px",
              display: "grid",
              placeItems: "center",
              color: "#cbd5e1",
              cursor: "pointer",
            }}
          >
            <X size={16} />
          </button>
        </div>

        {error && (
          <div
            style={{
              margin: "12px 0",
              padding: "8px 12px",
              borderRadius: "8px",
              background: "rgba(239, 68, 68, 0.2)",
              border: "1px solid #ef4444",
              color: "#fca5a5",
              fontSize: "11px",
            }}
          >
            {error}
          </div>
        )}

        <div style={{ margin: "14px 0" }}>
          <label style={{ display: "block", fontSize: "11px", color: "#9ca3af", marginBottom: "6px" }}>
            Select Emergency Category:
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
            {EMERGENCY_TYPES.map((t) => {
              const Icon = t.icon;
              const active = selectedType === t.id;
              return (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => setSelectedType(t.id)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "10px",
                    borderRadius: "10px",
                    background: active ? "rgba(239, 68, 68, 0.25)" : "rgba(30, 10, 15, 0.6)",
                    border: active ? "1.5px solid #ef4444" : "1px solid rgba(148, 163, 184, 0.15)",
                    color: active ? "#fee2e2" : "#94a3b8",
                    cursor: "pointer",
                    textAlign: "left",
                    fontSize: "11.5px",
                    fontWeight: active ? 700 : 500,
                  }}
                >
                  <Icon size={16} style={{ color: t.color, flexShrink: 0 }} />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <label style={{ display: "block", margin: "12px 0 6px" }}>
          <span style={{ fontSize: "11px", color: "#9ca3af", display: "block", marginBottom: "4px" }}>
            Your Location / Flat Number:
          </span>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Flat A-1203, Tower B Lobby, or Clubhouse"
            required
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "9px 12px",
              borderRadius: "8px",
              background: "#140407",
              border: "1px solid #7f1d1d",
              color: "#fff",
              fontSize: "12px",
            }}
          />
        </label>

        <label style={{ display: "block", margin: "12px 0" }}>
          <span style={{ fontSize: "11px", color: "#9ca3af", display: "block", marginBottom: "4px" }}>
            Additional Information (Optional):
          </span>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={2}
            placeholder="Briefly describe the emergency..."
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "9px 12px",
              borderRadius: "8px",
              background: "#140407",
              border: "1px solid #7f1d1d",
              color: "#fff",
              fontSize: "12px",
              resize: "none",
            }}
          />
        </label>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "8px 12px",
            borderRadius: "8px",
            background: "rgba(239, 68, 68, 0.15)",
            border: "1px solid rgba(239, 68, 68, 0.3)",
            fontSize: "10.5px",
            color: "#fca5a5",
            marginBottom: "16px",
          }}
        >
          <Radio size={14} style={{ color: "#ef4444", flexShrink: 0 }} />
          <span>
            This alert sounds an audible siren on all connected society devices and notifies all members immediately.
          </span>
        </div>

        <div style={{ display: "flex", gap: "10px" }}>
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            style={{
              flex: 1,
              padding: "10px",
              borderRadius: "8px",
              background: "rgba(255, 255, 255, 0.1)",
              border: "1px solid rgba(255, 255, 255, 0.2)",
              color: "#cbd5e1",
              fontSize: "12px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={sending}
            style={{
              flex: 2,
              padding: "11px",
              borderRadius: "8px",
              background: "linear-gradient(105deg, #ef4444, #b91c1c)",
              border: "none",
              color: "#fff",
              fontSize: "12px",
              fontWeight: 800,
              cursor: "pointer",
              boxShadow: "0 0 16px rgba(239, 68, 68, 0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
            }}
          >
            <AlertTriangle size={15} />
            {sending ? "Broadcasting..." : "BROADCAST EMERGENCY ALERT"}
          </button>
        </div>
      </form>

      {confirmOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 999999,
            background: "rgba(0, 0, 0, 0.85)",
            backdropFilter: "blur(8px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={() => !sending && setConfirmOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "420px",
              background: "linear-gradient(145deg, #1f0b10, #130306)",
              border: "2px solid #ef4444",
              borderRadius: "16px",
              padding: "24px",
              boxShadow: "0 25px 60px rgba(0, 0, 0, 0.8), 0 0 40px rgba(239, 68, 68, 0.4)",
              color: "#fff",
              textAlign: "center",
            }}
          >
            <div
              style={{
                width: "56px",
                height: "56px",
                borderRadius: "50%",
                background: "rgba(239, 68, 68, 0.2)",
                border: "2px solid #ef4444",
                display: "grid",
                placeItems: "center",
                margin: "0 auto 16px",
                color: "#ef4444",
              }}
            >
              <AlertTriangle size={28} />
            </div>
            <h3 style={{ fontSize: "18px", fontWeight: 700, margin: "0 0 8px", color: "#fecaca" }}>
              Confirm Society-Wide Emergency?
            </h3>
            <p style={{ fontSize: "12px", color: "#cbd5e1", lineHeight: 1.5, margin: "0 0 16px" }}>
              Are you sure you want to broadcast an emergency for <strong>{selectedType}</strong> at <strong>{location}</strong>?
            </p>
            <div
              style={{
                background: "rgba(239, 68, 68, 0.12)",
                border: "1px solid rgba(239, 68, 68, 0.25)",
                borderRadius: "10px",
                padding: "10px 12px",
                fontSize: "11px",
                color: "#fca5a5",
                marginBottom: "20px",
                textAlign: "left",
              }}
            >
              ⚠️ This will sound an audible siren alarm and broadcast an emergency alert to all Residents, Maintenance Team, Security Personnel, and Admins immediately.
            </div>
            <div style={{ display: "flex", gap: "10px" }}>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={sending}
                style={{
                  flex: 1,
                  padding: "11px",
                  borderRadius: "9px",
                  background: "#1e293b",
                  border: "1px solid #334155",
                  color: "#94a3b8",
                  fontWeight: 600,
                  fontSize: "12px",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmBroadcast}
                disabled={sending}
                style={{
                  flex: 1.5,
                  padding: "11px",
                  borderRadius: "9px",
                  background: "linear-gradient(135deg, #ef4444, #b91c1c)",
                  border: "none",
                  color: "#fff",
                  fontWeight: 700,
                  fontSize: "12px",
                  cursor: "pointer",
                  boxShadow: "0 4px 14px rgba(239, 68, 68, 0.4)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                }}
              >
                <AlertTriangle size={14} />
                {sending ? "Broadcasting..." : "YES, BROADCAST NOW"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
