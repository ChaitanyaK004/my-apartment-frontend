import { invalidateCache } from "./cache";

export const DEFAULT_API_URL = "https://my-apartment-backend.onrender.com/api";
export const LOCAL_WIFI_API_URL = "http://10.14.3.143:5001/api";
export const LOCAL_PC_API_URL = "http://localhost:5001/api";

// Fast in-memory GET deduplication & response cache to eliminate page-switch delays
const inFlightGets = new Map();
const responseCache = new Map();
const FRESH_GET_TTL_MS = 20_000;
const REALTIME_GET_TTL_MS = 3_500;

function normalizeEndpoint(endpoint) {
  const withSlash = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  // Strip explicit cache-buster query param (_t=...) when keying the dedup/response map
  return withSlash.replace(/([?&])_t=\d+(&?)/g, (_, sep, trail) => (trail ? sep : ""));
}

export function clearApiCache() {
  inFlightGets.clear();
  responseCache.clear();
  invalidateCache();
}

export function isNativePlatform() {
  if (typeof window === "undefined") return false;
  // 1. Capacitor native bridge
  if (typeof window.Capacitor !== "undefined") {
    if (typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform()) {
      return true;
    }
    if (typeof window.Capacitor.getPlatform === "function" && window.Capacitor.getPlatform() !== "web") {
      return true;
    }
  }
  // 2. Capacitor protocol
  if (window.location.protocol === "capacitor:") return true;
  // 3. Android WebView user agent indicators
  const ua = window.navigator?.userAgent || "";
  if (/Android.*wv|Version\/[0-9.]+\s+Chrome\/[0-9.]+\s+Mobile/i.test(ua) && !window.location.port) {
    return true;
  }
  return false;
}

export function getServerLabel(customUrl) {
  const current = (customUrl || getApiUrl()).toLowerCase();
  if (current.includes("onrender.com")) return "☁️ Cloud Server";
  if (current.includes("10.14.3.143") || /192\.168\.|10\.\d+\.\d+\.\d+/.test(current)) return "📶 Local Wi-Fi";
  if (current.includes("localhost") || current.includes("127.0.0.1")) return "💻 Localhost";
  return "⚙️ Custom Server";
}

export function getApiUrl() {
  if (typeof window === "undefined") return DEFAULT_API_URL;

  const custom = localStorage.getItem("smartSocietyApiUrl");

  // If localStorage ever had stale localhost or 127.0.0.1, purge it
  if (custom && (custom.includes("localhost") || custom.includes("127.0.0.1"))) {
    try { localStorage.removeItem("smartSocietyApiUrl"); } catch {}
  } else if (custom && custom.trim()) {
    const clean = custom.trim().replace(/\/+$/, "");
    return clean.endsWith("/api") ? clean : `${clean}/api`;
  }

  // Default everywhere (Mobile APK, WebView, Browser): Render Cloud Server
  return DEFAULT_API_URL;
}

export const API_URL = getApiUrl();

export function setApiUrl(url) {
  if (typeof window !== "undefined") {
    if (!url || !url.trim()) {
      localStorage.removeItem("smartSocietyApiUrl");
    } else {
      const clean = url.trim().replace(/\/+$/, "");
      const formatted = clean.endsWith("/api") ? clean : `${clean}/api`;
      localStorage.setItem("smartSocietyApiUrl", formatted);
    }
  }
}

export async function testApiConnection(customUrl) {
  const base = (customUrl || getApiUrl()).replace(/\/+$/, "");
  const target = base.endsWith("/api") ? `${base}/health` : `${base}/api/health`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(target, {
      signal: controller.signal,
      headers: { "Bypass-Tunnel-Reminder": "true" },
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return { ok: true, data, url: base };
  } catch (err) {
    return { ok: false, error: err.message, url: base };
  }
}

export async function apiRequest(endpoint, options = {}) {
  const { noCache = false, ...fetchOptions } = options;
  const method = String(fetchOptions.method || "GET").toUpperCase();
  const isGet = method === "GET";
  const token = localStorage.getItem("smartSocietyToken");
  const baseUrl = getApiUrl();
  const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const cleanKey = `${baseUrl}${normalizeEndpoint(path)}_${token ? token.slice(-8) : "anon"}`;

  // 1. Return fresh cached GET response immediately (eliminates tab-switch lag)
  const isRealtimeEndpoint = path.startsWith("/notifications") || path.includes("/emergency/");
  const ttl = isRealtimeEndpoint ? REALTIME_GET_TTL_MS : FRESH_GET_TTL_MS;
  if (isGet && !noCache && !/[?&]_t=/.test(path)) {
    const cached = responseCache.get(cleanKey);
    if (cached && Date.now() - cached.ts < ttl) {
      return cached.data;
    }
    if (inFlightGets.has(cleanKey)) {
      return inFlightGets.get(cleanKey);
    }
  }

  const url = `${baseUrl}${path}`;
  const runFetch = async () => {
    let response;
    try {
      response = await fetch(url, {
        ...fetchOptions,
        headers: {
          "Content-Type": "application/json",
          "Bypass-Tunnel-Reminder": "true",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...fetchOptions.headers,
        },
      });
    } catch {
      throw new Error(
        `Cannot reach server at ${baseUrl}. Ensure backend is running and your device is on the same network.`
      );
    }

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      if (response.status === 401 && token) {
        clearApiCache();
        window.dispatchEvent(new Event("auth:expired"));
      }
      const error = new Error(body?.message || "API request failed");
      error.status = response.status;
      error.errors = body?.errors;
      throw error;
    }

    const data = await response.json();
    if (isGet) {
      responseCache.set(cleanKey, { ts: Date.now(), data });
    } else {
      // Any write invalidates cached GET data so next view stays accurate
      responseCache.clear();
      inFlightGets.clear();
    }
    return data;
  };

  if (isGet && !noCache && !/[?&]_t=/.test(path)) {
    const pending = runFetch().finally(() => inFlightGets.delete(cleanKey));
    inFlightGets.set(cleanKey, pending);
    return pending;
  }

  return runFetch();
}

// Wake up sleeping cloud server silently on app open
export function warmServer() {
  if (typeof window === "undefined") return;
  const baseUrl = getApiUrl();
  fetch(`${baseUrl}/health`, { headers: { "Bypass-Tunnel-Reminder": "true" } }).catch(() => {});
}

// Silently warm role-accessible pages right after login so tab switches are instant
export function prefetchAppData(role) {
  if (typeof window === "undefined" || !localStorage.getItem("smartSocietyToken")) return;
  const r = String(role || "").toLowerCase();
  const isAdmin = r === "admin";
  const isGuard = r === "security guard" || r === "guard";
  const isMaint = r === "maintenance staff";

  const endpoints = [
    "/complaints",
    "/notices",
    "/facilities",
    "/facilities/bookings",
    "/parking",
    "/community/posts",
  ];
  if (!isMaint) {
    endpoints.push("/security/summary", "/security/staff", "/visitors");
  }
  if (!isGuard) {
    endpoints.push("/maintenance/summary", "/maintenance/requests", "/maintenance/staff");
  }
  if (isAdmin || isGuard) {
    endpoints.push("/security/incidents");
  }
  if (isAdmin) {
    endpoints.push("/residents", "/payments", "/payments/summary");
  } else if (!isGuard && !isMaint) {
    endpoints.push("/payments");
  }

  // Batch gently so initial Dashboard requests finish first
  window.setTimeout(() => {
    Promise.allSettled(endpoints.map((ep) => apiRequest(ep)));
  }, 450);
}

// Small helper for query strings: qs({ status: "Pending", q: "" }) -> "?status=Pending"
export const qs = (params = {}) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "" && !String(v).startsWith("All"));
  return entries.length ? `?${new URLSearchParams(entries)}` : "";
};
