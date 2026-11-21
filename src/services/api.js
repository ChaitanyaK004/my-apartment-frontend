export const DEFAULT_API_URL = "https://my-apartment-backend.onrender.com/api";

export function getApiUrl() {
  if (typeof window === "undefined") return DEFAULT_API_URL;
  let saved = localStorage.getItem("smartSocietyApiUrl");
  if (saved && saved.trim()) {
    // Automatically migrate legacy local addresses (localhost, 192.168, 127.0.0.1, loca.lt) to permanent Render backend
    if (
      saved.includes("localhost") ||
      saved.includes("127.0.0.1") ||
      saved.includes("192.168.") ||
      saved.includes("loca.lt") ||
      saved.includes("10.0.2.2")
    ) {
      saved = DEFAULT_API_URL;
      localStorage.setItem("smartSocietyApiUrl", saved);
    }
    let clean = saved.trim().replace(/\/+$/, "");
    if (!clean.endsWith("/api")) {
      clean = `${clean}/api`;
      localStorage.setItem("smartSocietyApiUrl", clean);
    }
    return clean;
  }
  if (import.meta.env.VITE_API_URL) {
    let clean = import.meta.env.VITE_API_URL.replace(/\/+$/, "");
    return clean.endsWith("/api") ? clean : `${clean}/api`;
  }
  
  return DEFAULT_API_URL;
}

export const API_URL = getApiUrl();

export function setApiUrl(url) {
  if (!url || !url.trim()) {
    localStorage.removeItem("smartSocietyApiUrl");
  } else {
    let clean = url.trim().replace(/\/+$/, "");
    if (!clean.endsWith("/api")) {
      clean = `${clean}/api`;
    }
    localStorage.setItem("smartSocietyApiUrl", clean);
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
  const token = localStorage.getItem("smartSocietyToken");
  const baseUrl = getApiUrl();
  const url = `${baseUrl}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        "Bypass-Tunnel-Reminder": "true",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error(
      `Cannot reach server at ${baseUrl}. Ensure backend is running and your device is on the same network.`
    );
  }

  if (!response.ok) {
    // The backend sends { message: "..." } - show that text to the user
    const body = await response.json().catch(() => null);
    // A stored token that the server no longer accepts -> send the user back to the login screen
    if (response.status === 401 && token) window.dispatchEvent(new Event("auth:expired"));
    const error = new Error(body?.message || "API request failed");
    error.status = response.status;
    error.errors = body?.errors; // per-field messages, e.g. from /auth/register
    throw error;
  }

  return response.json();
}

// Small helper for query strings: qs({ status: "Pending", q: "" }) -> "?status=Pending"
export const qs = (params = {}) => {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "" && !String(v).startsWith("All"));
  return entries.length ? `?${new URLSearchParams(entries)}` : "";
};
