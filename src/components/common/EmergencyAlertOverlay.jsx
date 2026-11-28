import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  BellOff,
  Flame,
  HeartPulse,
  Phone,
  ShieldAlert,
  Volume2,
  VolumeX,
  X,
  Radio,
  ExternalLink,
  CheckCircle2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  isAdminOrSecurityRole,
  resolveSocietyEmergency,
} from "../../utils/emergencySync";
import {
  playEmergencySiren,
  stopEmergencySiren,
  isEmergencySirenPlaying,
} from "../../utils/emergencySound";

export default function EmergencyAlertOverlay({ alert, onClose, user }) {
  const [isMuted, setIsMuted] = useState(false);
  const [resolving, setResolving] = useState(false);
  const navigate = useNavigate();

  const isAdminOrGuard = isAdminOrSecurityRole(user?.role);

  useEffect(() => {
    if (alert) {
      // Siren sound plays for all roles when the emergency window opens
      playEmergencySiren();
      setIsMuted(false);
    } else {
      stopEmergencySiren();
      setIsMuted(true);
    }
    return () => {
      stopEmergencySiren();
    };
  }, [alert]);

  const toggleMute = () => {
    if (isEmergencySirenPlaying()) {
      stopEmergencySiren();
      setIsMuted(true);
    } else {
      playEmergencySiren();
      setIsMuted(false);
    }
  };

  const handleClose = () => {
    stopEmergencySiren();
    if (onClose) onClose();
  };

  const handleGoToSecurity = () => {
    handleClose();
    navigate("/security");
  };

  const handleResolveDirectly = async () => {
    setResolving(true);
    try {
      stopEmergencySiren();
      await resolveSocietyEmergency({
        incident: alert,
        user,
        actionTaken: `Emergency resolved and cleared by ${user?.name || "Security Staff"}.`,
      });
      if (onClose) onClose();
    } catch (e) {
      console.error("Resolve emergency error:", e);
      if (onClose) onClose();
    } finally {
      setResolving(false);
    }
  };

  if (!alert) return null;

  return (
    <div
      className="emergency-overlay-backdrop"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 999999,
        background: "rgba(10, 0, 4, 0.88)",
        backdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        animation: "emergencyPulseBg 1.5s infinite alternate",
      }}
    >
      <div
        className="emergency-alert-card"
        style={{
          width: "100%",
          maxWidth: "520px",
          borderRadius: "20px",
          background: "linear-gradient(165deg, #2b060d 0%, #150206 50%, #1a0308 100%)",
          border: "2px solid #ef4444",
          boxShadow: "0 0 50px rgba(239, 68, 68, 0.7), inset 0 0 30px rgba(239, 68, 68, 0.2)",
          padding: "24px",
          color: "#fff",
          position: "relative",
          boxSizing: "border-box",
        }}
      >
        {/* Top Emergency Beacon */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "16px",
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "6px 14px",
              borderRadius: "999px",
              background: "rgba(239, 68, 68, 0.3)",
              border: "1px solid #ef4444",
              color: "#fca5a5",
              fontSize: "11px",
              fontWeight: 800,
              letterSpacing: "1.2px",
            }}
          >
            <Radio size={16} className="emergency-beacon-icon" style={{ color: "#ef4444" }} />
            SOCIETY EMERGENCY BROADCAST
          </div>

          <button
            onClick={handleClose}
            aria-label="Dismiss alert"
            style={{
              background: "rgba(255, 255, 255, 0.1)",
              border: "none",
              borderRadius: "50%",
              width: "32px",
              height: "32px",
              display: "grid",
              placeItems: "center",
              color: "#fca5a5",
              cursor: "pointer",
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Big Alert Title */}
        <div style={{ textAlign: "center", margin: "14px 0" }}>
          <div
            style={{
              display: "inline-grid",
              placeItems: "center",
              width: "68px",
              height: "68px",
              borderRadius: "50%",
              background: "linear-gradient(135deg, #ef4444, #991b1b)",
              boxShadow: "0 0 25px rgba(239, 68, 68, 0.8)",
              marginBottom: "12px",
            }}
          >
            <AlertTriangle size={36} color="#fff" />
          </div>

          <h1
            style={{
              fontSize: "23px",
              fontWeight: 900,
              letterSpacing: "0.5px",
              margin: "0 0 6px",
              color: "#fee2e2",
              textTransform: "uppercase",
            }}
          >
            {alert.title || "EMERGENCY ALERT"}
          </h1>

          <p
            style={{
              fontSize: "14px",
              color: "#fecaca",
              margin: 0,
              lineHeight: "1.4",
              fontWeight: 500,
            }}
          >
            {alert.message}
          </p>
        </div>

        {/* Location & Reporter Info Box */}
        <div
          style={{
            margin: "18px 0",
            padding: "14px 16px",
            borderRadius: "12px",
            background: "rgba(0, 0, 0, 0.45)",
            border: "1px solid rgba(239, 68, 68, 0.35)",
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "10px",
            fontSize: "12px",
          }}
        >
          <div>
            <span style={{ color: "#9ca3af", display: "block", fontSize: "10px", textTransform: "uppercase" }}>
              Location
            </span>
            <strong style={{ color: "#fef08a", fontSize: "13px" }}>
              {alert.location || (alert.flat ? `Flat ${alert.flat}` : "Society Premises")}
            </strong>
          </div>
          <div>
            <span style={{ color: "#9ca3af", display: "block", fontSize: "10px", textTransform: "uppercase" }}>
              Reported By
            </span>
            <strong style={{ color: "#fff", fontSize: "13px" }}>
              {alert.reportedBy || alert.createdBy || "Resident"}
            </strong>
          </div>
        </div>

        {/* Sound Status & Controls */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "10px 14px",
            borderRadius: "10px",
            background: isMuted ? "rgba(55, 65, 81, 0.4)" : "rgba(220, 38, 38, 0.25)",
            border: `1px solid ${isMuted ? "rgba(107, 114, 128, 0.4)" : "rgba(239, 68, 68, 0.5)"}`,
            marginBottom: "16px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {isMuted ? <VolumeX size={18} color="#9ca3af" /> : <Volume2 size={18} color="#ef4444" />}
            <span style={{ fontSize: "12px", fontWeight: 600, color: isMuted ? "#9ca3af" : "#fca5a5" }}>
              {isMuted ? "Siren Muted" : "🚨 Emergency Siren Ringing"}
            </span>
          </div>

          <button
            onClick={toggleMute}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "6px 12px",
              borderRadius: "6px",
              border: "1px solid rgba(255, 255, 255, 0.2)",
              background: "rgba(0, 0, 0, 0.4)",
              color: "#fff",
              fontSize: "11px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {isMuted ? <Volume2 size={14} /> : <VolumeX size={14} />}
            {isMuted ? "Unmute Siren" : "Mute Siren"}
          </button>
        </div>

        {/* Emergency Helpline Quick Dials */}
        <div style={{ marginBottom: "18px" }}>
          <span style={{ fontSize: "10px", color: "#9ca3af", textTransform: "uppercase", display: "block", marginBottom: "6px" }}>
            Emergency First Responders:
          </span>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "6px" }}>
            {[
              { label: "Security", number: "+919876543211", display: "Gate", color: "#38bdf8" },
              { label: "Ambulance", number: "108", display: "108", color: "#f87171" },
              { label: "Police", number: "112", display: "112", color: "#60a5fa" },
              { label: "Fire", number: "101", display: "101", color: "#fb923c" },
            ].map((c) => (
              <a
                key={c.label}
                href={`tel:${c.number}`}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  padding: "6px 4px",
                  borderRadius: "8px",
                  background: "rgba(15, 23, 42, 0.6)",
                  border: "1px solid rgba(148, 163, 184, 0.2)",
                  textDecoration: "none",
                  color: "#fff",
                }}
              >
                <Phone size={13} style={{ color: c.color, marginBottom: "2px" }} />
                <span style={{ fontSize: "9.5px", color: "#cbd5e1" }}>{c.label}</span>
                <strong style={{ fontSize: "11px", color: c.color }}>{c.display}</strong>
              </a>
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button
            onClick={handleClose}
            style={{
              flex: 1,
              padding: "12px",
              borderRadius: "10px",
              background: "rgba(255, 255, 255, 0.12)",
              border: "1px solid rgba(255, 255, 255, 0.25)",
              color: "#fff",
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Acknowledge &amp; Silence
          </button>

          {isAdminOrGuard && (
            <button
              onClick={handleResolveDirectly}
              disabled={resolving}
              style={{
                flex: 1.2,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                padding: "12px",
                borderRadius: "10px",
                background: "linear-gradient(135deg, #10b981, #059669)",
                border: "none",
                color: "#fff",
                fontSize: "13px",
                fontWeight: 800,
                cursor: resolving ? "wait" : "pointer",
                boxShadow: "0 0 15px rgba(16, 185, 129, 0.45)",
              }}
            >
              <CheckCircle2 size={16} />
              {resolving ? "Resolving…" : "Resolve Emergency"}
            </button>
          )}

          {isAdminOrGuard && (
            <button
              onClick={handleGoToSecurity}
              style={{
                padding: "12px 14px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                borderRadius: "10px",
                background: "rgba(255, 255, 255, 0.08)",
                border: "1px solid rgba(255, 255, 255, 0.2)",
                color: "#f87171",
                fontSize: "12px",
                fontWeight: 700,
                cursor: "pointer",
              }}
              title="Open full Security Management page"
            >
              <ExternalLink size={14} /> Console
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
