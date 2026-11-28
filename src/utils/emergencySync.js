import { apiRequest, getApiUrl } from "../services/api";

export const SOS_SYNC_PREFIX = "[SOS_EMERGENCY_SYNC]";
export const SOS_RESOLVED_PREFIX = "[SOS_RESOLVED_SYNC]";
export const SOS_NOTICE_MARKER = "[SOS_INCIDENT:";

// Skip repeated 404 round-trips to /security/emergency/active on older backend deployments
const unsupportedActiveEndpointUrls = new Set();

export function isAdminOrSecurityRole(role) {
  const r = String(role || "").toLowerCase();
  return r === "admin" || r === "security guard" || r === "guard" || r.includes("security");
}

export function isEmergencyMarkerText(text) {
  const s = String(text || "");
  return s.startsWith(SOS_SYNC_PREFIX) || s.startsWith(SOS_RESOLVED_PREFIX);
}

function parseSyncMarker(post, prefix) {
  const text = String(post?.text || "");
  if (!text.startsWith(prefix)) return null;
  try {
    const payload = JSON.parse(text.slice(prefix.length).trim());
    return { ...payload, _syncPostId: post.id };
  } catch {
    return null;
  }
}

export async function broadcastEmergencySos({ emergencyType, location, message, user }) {
  const cleanLocation = String(location || "").trim() || (user?.flat ? `Flat ${user.flat}` : "Society Premises");
  const cleanType = String(emergencyType || "Emergency Alert").trim();
  const cleanMessage =
    String(message || "").trim() ||
    `EMERGENCY ALERT: ${cleanType} reported at ${cleanLocation} by ${user?.name || "Security"}!`;

  const doc = await apiRequest("/security/emergency", {
    method: "POST",
    body: JSON.stringify({
      emergencyType: cleanType,
      location: cleanLocation,
      message: cleanMessage,
    }),
  });

  // If connected to an older backend deployment (without broadcastedTo), sync via cross-role endpoints
  // so Resident and Maintenance dashboards also receive the active alert immediately.
  if (!doc?.broadcastedTo) {
    const syncPayload = {
      id: doc.id,
      incidentId: doc.id,
      emergencyType: cleanType,
      title: `🚨 EMERGENCY ALERT: ${cleanType.toUpperCase()}`,
      message: cleanMessage,
      location: cleanLocation,
      reportedBy: user?.name || doc.reportedBy || "Security",
      flat: user?.flat || doc.flat || "",
      isEmergency: true,
      timestamp: new Date().toISOString(),
    };

    try {
      await apiRequest("/community/posts", {
        method: "POST",
        body: JSON.stringify({
          tag: "Community",
          text: `${SOS_SYNC_PREFIX}${JSON.stringify(syncPayload)}`,
        }),
      });
    } catch {
      // Non-fatal
    }

    if (String(user?.role || "").toLowerCase() === "admin") {
      try {
        await apiRequest("/notices", {
          method: "POST",
          body: JSON.stringify({
            type: "Announcement",
            category: "Security",
            title: `🚨 EMERGENCY ALERT: ${cleanType.toUpperCase()}`,
            audience: "All Residents",
            pinned: true,
            body: `${cleanMessage} Location: ${cleanLocation}.`,
          }),
        });
      } catch {
        // Non-fatal
      }
    }
  }

  window.dispatchEvent(new CustomEvent("emergency:broadcasted", { detail: doc }));
  return doc;
}

export async function fetchActiveSocietyEmergency({ user, notifications = [] } = {}) {
  const roleLower = String(user?.role || "").toLowerCase();
  const canReadIncidents =
    roleLower === "admin" ||
    roleLower === "security guard" ||
    roleLower === "guard" ||
    roleLower === "resident" ||
    roleLower.includes("security");

  // 1. Primary endpoint (new backend) - skip if server already returned 404
  const currentApiBase = getApiUrl();
  if (!unsupportedActiveEndpointUrls.has(currentApiBase)) {
    try {
      const res = await apiRequest("/security/emergency/active");
      if (res && res.active) {
        return {
          id: res.active.id,
          incidentId: res.active.id,
          refId: res.active.id,
          emergencyType: res.active.title || "SOS",
          title: `🚨 EMERGENCY ALERT: ${(res.active.title || "SOS").toUpperCase()}`,
          message: res.active.description,
          location: res.active.location || "Society Premises",
          reportedBy: res.active.reportedBy || "Security",
          flat: res.active.flat || "",
          isEmergency: true,
          timestamp: res.active.occurredAt || res.active.createdAt,
        };
      }
      if (res && "active" in res && res.active === null) {
        return null;
      }
    } catch (err) {
      if (err?.status === 404) {
        unsupportedActiveEndpointUrls.add(currentApiBase);
      }
    }
  }

  // 2. Check cross-role incident table (Admin & Security Guard see all; Resident sees own)
  let resolvedIds = new Set();
  let openIncident = null;
  if (canReadIncidents) {
    try {
      const incList = await apiRequest("/security/incidents");
      const list = Array.isArray(incList) ? incList : incList?.items || [];
      for (const inc of list) {
        if (inc.status === "Resolved" && inc.id) resolvedIds.add(inc.id);
      }
      openIncident = list.find(
        (i) => i.status !== "Resolved" && (i.type === "Emergency" || /emergency|sos/i.test(i.title || ""))
      );
    } catch {
      // Ignore if role lacks access
    }
  }

  // 3. Check cross-role sync markers (works for ALL 4 roles including Maintenance & Resident)
  try {
    const posts = await apiRequest("/community/posts");
    if (Array.isArray(posts)) {
      for (const p of posts) {
        const resPayload = parseSyncMarker(p, SOS_RESOLVED_PREFIX);
        if (resPayload?.incidentId) resolvedIds.add(resPayload.incidentId);
      }
      for (const p of posts) {
        const sync = parseSyncMarker(p, SOS_SYNC_PREFIX);
        if (sync && !resolvedIds.has(sync.incidentId || sync.id)) {
          return sync;
        }
      }
    }
  } catch {
    // Ignore
  }

  if (openIncident) {
    return {
      id: openIncident.id,
      incidentId: openIncident.id,
      refId: openIncident.id,
      emergencyType: openIncident.title || "SOS",
      title: `🚨 EMERGENCY ALERT: ${(openIncident.title || "SOS").toUpperCase()}`,
      message: openIncident.description,
      location: openIncident.location || "Society Premises",
      reportedBy: openIncident.reportedBy || "Security",
      flat: openIncident.flat || "",
      isEmergency: true,
      timestamp: openIncident.occurredAt || openIncident.createdAt,
    };
  }

  // 4. Fallback to unread emergency notifications if their incident is not resolved
  const unreadEmerg = (notifications || []).find((item) => {
    if (item.read) return false;
    const title = (item.title || "").toUpperCase();
    const isResolved = title.includes("RESOLVED") || title.includes("ALL CLEAR");
    if (isResolved) return false;
    const incId = item.incidentId || item.refId;
    if (incId && resolvedIds.has(incId)) return false;
    return item.type === "Emergency" || item.isEmergency || title.includes("EMERGENCY") || title.includes("SOS");
  });

  if (unreadEmerg) {
    return {
      ...unreadEmerg,
      incidentId: unreadEmerg.incidentId || unreadEmerg.refId || unreadEmerg.id,
    };
  }

  return null;
}

export async function resolveSocietyEmergency({ incident, user, actionTaken }) {
  const note =
    actionTaken ||
    `Emergency resolved and cleared by ${user?.name || "Security Staff"}.`;

  const resolvedIds = new Set();
  const primaryId = incident?.incidentId || incident?.refId || incident?.id;

  const resolveSingleId = async (targetId) => {
    if (!targetId) return null;
    try {
      return await apiRequest(`/security/emergency/${targetId}/resolve`, {
        method: "PATCH",
        body: JSON.stringify({ actionTaken: note }),
      });
    } catch {
      // Fallback for older backend deployments where /security/emergency/:id/resolve returns 404
      return await apiRequest(`/security/incidents/${targetId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "Resolved", actionTaken: note }),
      });
    }
  };

  let primaryUpdated = null;
  if (primaryId && /^INC-/i.test(String(primaryId))) {
    primaryUpdated = await resolveSingleId(primaryId);
    resolvedIds.add(primaryId);
  }

  // Ensure ALL currently open Emergency incidents are closed cleanly
  try {
    const incList = await apiRequest("/security/incidents");
    const list = Array.isArray(incList) ? incList : incList?.items || [];
    for (const item of list) {
      if (item.status !== "Resolved" && (item.type === "Emergency" || /emergency|sos/i.test(item.title || ""))) {
        const res = await resolveSingleId(item.id).catch(() => null);
        if (!primaryUpdated && res) primaryUpdated = res;
        resolvedIds.add(item.id);
      }
    }
  } catch {
    // Ignore
  }

  // Clean up cross-role sync markers
  try {
    const posts = await apiRequest("/community/posts");
    if (Array.isArray(posts)) {
      const activeMarkers = posts.filter((p) => parseSyncMarker(p, SOS_SYNC_PREFIX));
      for (const p of activeMarkers) {
        const parsed = parseSyncMarker(p, SOS_SYNC_PREFIX);
        const markerIncId = parsed?.incidentId || parsed?.id;
        let deleted = false;
        try {
          await apiRequest(`/community/posts/${p.id}`, { method: "DELETE" });
          deleted = true;
        } catch {
          deleted = false;
        }
        // If Guard couldn't delete Admin's marker (403), write a resolved marker so all roles stop showing it
        if (!deleted && markerIncId) {
          await apiRequest("/community/posts", {
            method: "POST",
            body: JSON.stringify({
              tag: "Community",
              text: `${SOS_RESOLVED_PREFIX}${JSON.stringify({ incidentId: markerIncId, resolvedAt: new Date().toISOString() })}`,
            }),
          }).catch(() => {});
        }
      }
    }
  } catch {
    // Ignore
  }

  // Remove any emergency notice markers created on fallback (Admin)
  if (String(user?.role || "").toLowerCase() === "admin") {
    try {
      const notices = await apiRequest("/notices");
      if (Array.isArray(notices)) {
        for (const n of notices) {
          if (
            String(n.body || "").includes(SOS_NOTICE_MARKER) ||
            (n.pinned && String(n.title || "").startsWith("🚨 EMERGENCY ALERT:"))
          ) {
            await apiRequest(`/notices/${n.id}`, { method: "DELETE" }).catch(() => {});
          }
        }
      }
    } catch {
      // Ignore
    }
  }

  window.dispatchEvent(
    new CustomEvent("emergency:resolved", {
      detail: { id: primaryId, resolvedIds: [...resolvedIds] },
    })
  );

  return primaryUpdated || { id: primaryId, status: "Resolved", actionTaken: note };
}
