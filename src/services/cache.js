// Global in-memory & session storage data cache for instant zero-latency page transitions
const memoryCache = new Map();

export function getCachedData(key, fallback = []) {
  if (memoryCache.has(key)) {
    return memoryCache.get(key);
  }
  if (typeof window !== "undefined") {
    try {
      const stored = sessionStorage.getItem(`app_cache_${key}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        memoryCache.set(key, parsed);
        return parsed;
      }
    } catch {}
  }
  return fallback;
}

export function setCachedData(key, data) {
  memoryCache.set(key, data);
  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(`app_cache_${key}`, JSON.stringify(data));
    } catch {}
  }
}

export function invalidateCache(keyPrefix = "") {
  for (const k of memoryCache.keys()) {
    if (!keyPrefix || k.startsWith(keyPrefix)) {
      memoryCache.delete(k);
    }
  }
  if (typeof window !== "undefined") {
    try {
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith("app_cache_")) {
          const subKey = k.replace("app_cache_", "");
          if (!keyPrefix || subKey.startsWith(keyPrefix)) {
            sessionStorage.removeItem(k);
          }
        }
      }
    } catch {}
  }
}
