import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getApiUrl, apiRequest, clearApiCache } from "../services/api";
import { invalidateCache } from "../services/cache";
import { NotificationsContext } from "./notifications";
import EmergencyAlertOverlay from "../components/common/EmergencyAlertOverlay";
import EmergencySosModal from "../components/common/EmergencySosModal";
import { playNotificationPing } from "../utils/emergencySound";
import { fetchActiveSocietyEmergency } from "../utils/emergencySync";

/**
 * Loads the logged-in user's notifications from the backend and keeps them live.
 * Listens to live SSE stream, handles real-time Emergency broadcasts with audible siren,
 * and maintains the society-wide emergency state.
 */
export default function NotificationsProvider({ user, children }) {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [live, setLive] = useState(false);
  const [toast, setToast] = useState(null);
  const [activeEmergency, setActiveEmergency] = useState(null);
  const [openSocietyEmergency, setOpenSocietyEmergency] = useState(null);
  const [showSosModal, setShowSosModal] = useState(false);

  const toastTimer = useRef();
  const seenIds = useRef(new Set());

  const dismissedStorageKey = `smartSocietyDismissedEmergencies_${user?.username || "anon"}_${user?.role || "role"}`;

  // Persistent per-user session dismissed emergencies so reload keeps silenced alerts,
  // while switching user accounts still displays the emergency alert window with sound.
  const getSessionDismissed = useCallback(() => {
    try {
      const saved = sessionStorage.getItem(dismissedStorageKey);
      return new Set(saved ? JSON.parse(saved) : []);
    } catch {
      return new Set();
    }
  }, [dismissedStorageKey]);

  const saveSessionDismissed = useCallback((set) => {
    try {
      sessionStorage.setItem(dismissedStorageKey, JSON.stringify([...set]));
    } catch {}
  }, [dismissedStorageKey]);

  const dismissedEmergencies = useRef(getSessionDismissed());
  const activeEmergencyRef = useRef(activeEmergency);
  activeEmergencyRef.current = activeEmergency;

  const refresh = useCallback(() => {
    apiRequest("/notifications?limit=100")
      .then((data) => {
        seenIds.current = new Set(data.items.map((item) => item.id));
        setItems(data.items);
        setUnread(data.unread);
        setError("");

        fetchActiveSocietyEmergency({ user, notifications: data.items })
          .then((active) => {
            setOpenSocietyEmergency(active || null);
            if (
              active &&
              !activeEmergencyRef.current &&
              !dismissedEmergencies.current.has(active.id) &&
              !dismissedEmergencies.current.has(active.incidentId) &&
              !dismissedEmergencies.current.has(active.refId)
            ) {
              setActiveEmergency(active);
            }
          })
          .catch(() => {});
      })
      .catch((err) => {
        setError(err.message === "Failed to fetch" ? "Cannot reach the server" : err.message);
        fetchActiveSocietyEmergency({ user, notifications: [] })
          .then((active) => setOpenSocietyEmergency(active || null))
          .catch(() => {});
      })
      .finally(() => setLoading(false));
  }, [user]);

  const prevUserKey = useRef(`${user?.username}_${user?.role}`);

  // Reload per-user dismissed state when user account changes
  useEffect(() => {
    const currentKey = `${user?.username}_${user?.role}`;
    if (prevUserKey.current !== currentKey) {
      prevUserKey.current = currentKey;
      dismissedEmergencies.current = getSessionDismissed();
      setActiveEmergency(null);
      setOpenSocietyEmergency(null);
    }
    refresh();
  }, [user?.username, user?.role, getSessionDismissed, refresh]);

  // Live stream + polling fallback
  useEffect(() => {
    if (!user) return undefined;
    let stopped = false;
    let controller;
    let reconnectTimer;
    let retry = 1000;

    const onNotification = (item) => {
      if (seenIds.current.has(item.id)) return;
      seenIds.current.add(item.id);
      setItems((list) => [item, ...list].slice(0, 100));
      if (!item.read) setUnread((count) => count + 1);

      // Check if this incoming notification is an Emergency Alert
      const title = (item.title || "").toUpperCase();
      const isResolved = title.includes("RESOLVED") || title.includes("ALL CLEAR");
      const isEmerg =
        !isResolved &&
        (item.type === "Emergency" ||
          item.isEmergency ||
          title.includes("EMERGENCY") ||
          title.includes("SOS"));

      if (isEmerg) {
        if (item?.id) dismissedEmergencies.current.delete(item.id);
        if (item?.refId) dismissedEmergencies.current.delete(item.refId);
        setActiveEmergency(item);
        setOpenSocietyEmergency(item);
      } else if (isResolved) {
        setActiveEmergency(null);
        setOpenSocietyEmergency(null);
        setToast(item);
        window.clearTimeout(toastTimer.current);
        toastTimer.current = window.setTimeout(() => setToast(null), 6000);
      } else {
        // Fast real-time alert for new resident requests & updates
        if (item?.link === "/parking") {
          invalidateCache("parking_reservations");
          window.dispatchEvent(new CustomEvent("parking:updated", { detail: item }));
        }
        if (item?.type === "Visitor" || item?.link === "/visitors") {
          invalidateCache("visitors");
          invalidateCache("sec_visitors");
          invalidateCache("sec_summary");
          window.dispatchEvent(new CustomEvent("visitors:updated", { detail: item }));
        }
        if (item?.type === "Billing" || item?.link === "/payments") {
          clearApiCache();
          invalidateCache("payments");
          invalidateCache("payments_summary");
          invalidateCache("dashboard_stats");
          window.dispatchEvent(new CustomEvent("payments:updated", { detail: item }));
        }
        playNotificationPing();
        setToast(item);
        window.clearTimeout(toastTimer.current);
        toastTimer.current = window.setTimeout(() => setToast(null), 6000);
      }
    };

    const onParkingUpdated = (data) => {
      invalidateCache("parking_reservations");
      window.dispatchEvent(new CustomEvent("parking:updated", { detail: data }));
    };

    const onVisitorsUpdated = (data) => {
      invalidateCache("visitors");
      invalidateCache("sec_visitors");
      invalidateCache("sec_summary");
      window.dispatchEvent(new CustomEvent("visitors:updated", { detail: data }));
    };

    const onUtilitiesUpdated = (data) => {
      invalidateCache("utilities_metrics");
      window.dispatchEvent(new CustomEvent("utilities:updated", { detail: data }));
    };

    const onPaymentsUpdated = (data) => {
      clearApiCache();
      invalidateCache("payments");
      invalidateCache("payments_summary");
      invalidateCache("dashboard_stats");
      window.dispatchEvent(new CustomEvent("payments:updated", { detail: data }));
    };

    const onEmergencyBroadcast = (data) => {
      if (data?.id) dismissedEmergencies.current.delete(data.id);
      if (data?.incidentId) dismissedEmergencies.current.delete(data.incidentId);
      if (data?.refId) dismissedEmergencies.current.delete(data.refId);
      saveSessionDismissed(dismissedEmergencies.current);
      setActiveEmergency(data);
      setOpenSocietyEmergency(data);
    };

    const onEmergencyResolved = (data) => {
      if (data?.id) dismissedEmergencies.current.delete(data.id);
      if (data?.incidentId) dismissedEmergencies.current.delete(data.incidentId);
      if (data?.refId) dismissedEmergencies.current.delete(data.refId);
      saveSessionDismissed(dismissedEmergencies.current);
      setActiveEmergency((curr) => {
        if (curr && (curr.id === data.id || curr.refId === data.id || curr.incidentId === data.id)) {
          return null;
        }
        return curr;
      });
      setOpenSocietyEmergency(null);
      setToast({
        title: "✅ Emergency Resolved",
        message: "The active emergency has been cleared by security staff.",
        type: "Security",
      });
      window.clearTimeout(toastTimer.current);
      toastTimer.current = window.setTimeout(() => setToast(null), 5000);
    };

    const connect = async () => {
      const token = localStorage.getItem("smartSocietyToken");
      if (!token || stopped) return;
      controller = new AbortController();
      try {
        const response = await fetch(`${getApiUrl()}/notifications/stream`, {
          headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
          signal: controller.signal,
        });
        if (!response.ok || !response.body) throw new Error(`stream ${response.status}`);
        setLive(true);
        retry = 1000;
        refresh();
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true }).replace(/\r\n?/g, "\n");
          let end;
          while ((end = buffer.indexOf("\n\n")) >= 0) {
            const chunk = buffer.slice(0, end);
            buffer = buffer.slice(end + 2);
            const event = /^event:\s*(.+)$/m.exec(chunk)?.[1];
            const data = chunk
              .split("\n")
              .filter((line) => line.startsWith("data:"))
              .map((line) => line.slice(5).trimStart())
              .join("\n");

            if (event === "notification" && data) onNotification(JSON.parse(data));
            if (event === "emergency" && data) onEmergencyBroadcast(JSON.parse(data));
            if (event === "emergency_resolved" && data) onEmergencyResolved(JSON.parse(data));
            if (event === "parking_updated" && data) onParkingUpdated(JSON.parse(data));
            if (event === "visitors_updated" && data) onVisitorsUpdated(JSON.parse(data));
            if (event === "utilities_updated" && data) onUtilitiesUpdated(JSON.parse(data));
            if (event === "payments_updated" && data) onPaymentsUpdated(JSON.parse(data));
          }
        }
      } catch {
        /* network drop / abort -> reconnect below */
      }
      setLive(false);
      if (!stopped) {
        reconnectTimer = window.setTimeout(connect, retry);
        retry = Math.min(retry * 2, 30000);
      }
    };

    refresh();
    connect();
    // Background polling fallback (12s) when visible
    const poll = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      refresh();
    }, 12000);
    const onFocus = () => refresh();
    const onLocalResolved = () => {
      setActiveEmergency(null);
      setOpenSocietyEmergency(null);
      refresh();
    };
    const onLocalBroadcast = (e) => {
      if (e?.detail) {
        setOpenSocietyEmergency(e.detail);
      }
      refresh();
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("emergency:resolved", onLocalResolved);
    window.addEventListener("emergency:broadcasted", onLocalBroadcast);
    return () => {
      stopped = true;
      controller?.abort();
      window.clearTimeout(reconnectTimer);
      window.clearTimeout(toastTimer.current);
      window.clearInterval(poll);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("emergency:resolved", onLocalResolved);
      window.removeEventListener("emergency:broadcasted", onLocalBroadcast);
    };
  }, [user, refresh]);

  const markRead = useCallback(
    async (id) => {
      const target = items.find((n) => n.id === id);
      if (!target || target.read) return;
      setItems((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
      setUnread((n) => Math.max(0, n - 1));
      try {
        await apiRequest(`/notifications/${id}/read`, { method: "PATCH" });
      } catch {
        refresh();
      }
    },
    [items, refresh]
  );

  const markAllRead = useCallback(async () => {
    setItems((list) => list.map((n) => ({ ...n, read: true })));
    setUnread(0);
    try {
      await apiRequest("/notifications/read-all", { method: "PATCH" });
    } catch {
      refresh();
    }
  }, [refresh]);

  const remove = useCallback(
    async (id) => {
      const target = items.find((n) => n.id === id);
      setItems((list) => list.filter((n) => n.id !== id));
      if (target && !target.read) setUnread((n) => Math.max(0, n - 1));
      try {
        await apiRequest(`/notifications/${id}`, { method: "DELETE" });
      } catch {
        refresh();
      }
    },
    [items, refresh]
  );

  const clearAll = useCallback(async () => {
    setItems([]);
    setUnread(0);
    try {
      await apiRequest("/notifications", { method: "DELETE" });
    } catch {
      refresh();
    }
  }, [refresh]);

  const triggerSos = useCallback(() => {
    setShowSosModal(true);
  }, []);

  const value = useMemo(
    () => ({
      items,
      unread,
      loading,
      error,
      live,
      toast,
      activeEmergency,
      setActiveEmergency,
      openSocietyEmergency,
      setOpenSocietyEmergency,
      showSosModal,
      setShowSosModal,
      triggerSos,
      dismissToast: () => setToast(null),
      refresh,
      markRead,
      markAllRead,
      remove,
      clearAll,
    }),
    [
      items,
      unread,
      loading,
      error,
      live,
      toast,
      activeEmergency,
      openSocietyEmergency,
      showSosModal,
      triggerSos,
      refresh,
      markRead,
      markAllRead,
      remove,
      clearAll,
    ]
  );

  return (
    <NotificationsContext.Provider value={value}>
      {children}

      {/* Society-wide Emergency Alarm Overlay with Siren Audio */}
      {activeEmergency && (
        <EmergencyAlertOverlay
          alert={activeEmergency}
          onClose={() => {
            if (activeEmergency?.id) {
              dismissedEmergencies.current.add(activeEmergency.id);
              markRead(activeEmergency.id);
            }
            if (activeEmergency?.refId) {
              dismissedEmergencies.current.add(activeEmergency.refId);
              const match = items.find((n) => n.refId === activeEmergency.refId || n.id === activeEmergency.refId);
              if (match) markRead(match.id);
            }
            if (activeEmergency?.incidentId) {
              dismissedEmergencies.current.add(activeEmergency.incidentId);
            }
            saveSessionDismissed(dismissedEmergencies.current);
            setActiveEmergency(null);
          }}
          user={user}
        />
      )}

      {/* Global Quick SOS Trigger Modal */}
      <EmergencySosModal
        isOpen={showSosModal}
        onClose={() => setShowSosModal(false)}
        user={user}
        onAlertSent={(doc) => {
          setActiveEmergency(doc);
          setOpenSocietyEmergency(doc);
        }}
      />
    </NotificationsContext.Provider>
  );
}
