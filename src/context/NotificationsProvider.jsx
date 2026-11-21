import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getApiUrl, apiRequest } from "../services/api";
import { NotificationsContext } from "./notifications";
import EmergencyAlertOverlay from "../components/common/EmergencyAlertOverlay";
import EmergencySosModal from "../components/common/EmergencySosModal";
import { playNotificationPing } from "../utils/emergencySound";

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
  const [showSosModal, setShowSosModal] = useState(false);

  const toastTimer = useRef();
  const seenIds = useRef(new Set());
  const dismissedEmergencies = useRef(new Set());
  const activeEmergencyRef = useRef(activeEmergency);
  activeEmergencyRef.current = activeEmergency;

  const refresh = useCallback(() => {
    apiRequest("/notifications?limit=100")
      .then((data) => {
        seenIds.current = new Set(data.items.map((item) => item.id));
        setItems(data.items);
        setUnread(data.unread);
        setError("");

        // Check if there is an unread emergency notification from recent minutes
        const recentEmergency = data.items.find((item) => {
          if (item.read) return false;
          const title = (item.title || "").toUpperCase();
          const isResolved = title.includes("RESOLVED") || title.includes("ALL CLEAR");
          const isEmerg =
            !isResolved &&
            (item.type === "Emergency" ||
              item.isEmergency ||
              title.includes("EMERGENCY") ||
              title.includes("SOS"));
          if (!isEmerg) return false;
          const ageMinutes = (Date.now() - new Date(item.createdAt).getTime()) / 60000;
          return ageMinutes < 30; // within last 30 mins
        });

        if (
          recentEmergency &&
          !activeEmergencyRef.current &&
          !dismissedEmergencies.current.has(recentEmergency.id) &&
          !dismissedEmergencies.current.has(recentEmergency.refId)
        ) {
          setActiveEmergency(recentEmergency);
        }
      })
      .catch((err) =>
        setError(err.message === "Failed to fetch" ? "Cannot reach the server" : err.message)
      )
      .finally(() => setLoading(false));

    // Also check server for active unresolved emergency incident
    apiRequest("/security/emergency/active")
      .then((res) => {
        if (
          res &&
          res.active &&
          !activeEmergencyRef.current &&
          !dismissedEmergencies.current.has(res.active.id)
        ) {
          setActiveEmergency({
            id: res.active.id,
            refId: res.active.id,
            title: `🚨 EMERGENCY ALERT: ${(res.active.title || "SOS").toUpperCase()}`,
            message: res.active.description,
            location: res.active.location,
            reportedBy: res.active.reportedBy,
            flat: res.active.flat,
            isEmergency: true,
          });
        }
      })
      .catch(() => {});
  }, []);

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
        setActiveEmergency(item);
      } else if (isResolved) {
        setActiveEmergency(null);
        setToast(item);
        window.clearTimeout(toastTimer.current);
        toastTimer.current = window.setTimeout(() => setToast(null), 6000);
      } else {
        // Fast real-time alert for new resident requests & updates
        playNotificationPing();
        setToast(item);
        window.clearTimeout(toastTimer.current);
        toastTimer.current = window.setTimeout(() => setToast(null), 6000);
      }
    };

    const onEmergencyBroadcast = (data) => {
      if (data?.id) dismissedEmergencies.current.delete(data.id);
      if (data?.incidentId) dismissedEmergencies.current.delete(data.incidentId);
      if (data?.refId) dismissedEmergencies.current.delete(data.refId);
      setActiveEmergency(data);
    };

    const onEmergencyResolved = (data) => {
      if (data?.id) dismissedEmergencies.current.delete(data.id);
      if (data?.incidentId) dismissedEmergencies.current.delete(data.incidentId);
      if (data?.refId) dismissedEmergencies.current.delete(data.refId);
      setActiveEmergency((curr) => {
        if (curr && (curr.id === data.id || curr.refId === data.id || curr.incidentId === data.id)) {
          return null;
        }
        return curr;
      });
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
    const poll = window.setInterval(refresh, 5000);
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      stopped = true;
      controller?.abort();
      window.clearTimeout(reconnectTimer);
      window.clearTimeout(toastTimer.current);
      window.clearInterval(poll);
      window.removeEventListener("focus", onFocus);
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
        }}
      />
    </NotificationsContext.Provider>
  );
}
