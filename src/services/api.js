export function getApiUrl() {
  if (typeof window === "undefined") return "http://localhost:5001/api";
  let saved = localStorage.getItem("smartSocietyApiUrl");
  if (saved && saved.trim()) {
    // Automatically migrate legacy port 5000 to active port 5001
    if (saved.includes(":5000")) {
      saved = saved.replace(":5000", ":5001");
      localStorage.setItem("smartSocietyApiUrl", saved);
    }
    // Automatically migrate legacy 192.168.1.10 to active 192.168.1.3
    if (saved.includes("192.168.1.10")) {
      saved = saved.replace("192.168.1.10", "192.168.1.3");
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
  
  // Detect Capacitor Android Native
  const isAndroidNative =
    typeof window !== "undefined" &&
    (window.Capacitor?.isNativePlatform?.() ||
      window.location.protocol === "capacitor:" ||
      (window.location.hostname === "localhost" && /Android/i.test(navigator.userAgent)));

  if (isAndroidNative) {
    return "http://192.168.1.3:5001/api";
  }

  const hostname = window.location.hostname || "localhost";
  return `http://${hostname}:5001/api`;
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
