import { getCachedData, setCachedData } from "../services/cache";

export const DEFAULT_WEATHER_LOCATION = {
  city: "Kolhapur",
  latitude: 16.705,
  longitude: 74.2433,
};

const WEATHER_CACHE_KEY = "dashboard_weather";
const WEATHER_TTL_MS = 15 * 60 * 1000;

const WEATHER_CODE_MAP = {
  0: { label: "Clear Sky", dayIcon: "☀️", nightIcon: "🌙" },
  1: { label: "Mostly Clear", dayIcon: "🌤️", nightIcon: "🌙" },
  2: { label: "Partly Cloudy", dayIcon: "⛅", nightIcon: "☁️" },
  3: { label: "Cloudy", dayIcon: "☁️", nightIcon: "☁️" },
  45: { label: "Foggy", dayIcon: "🌫️", nightIcon: "🌫️" },
  48: { label: "Foggy", dayIcon: "🌫️", nightIcon: "🌫️" },
  51: { label: "Light Drizzle", dayIcon: "🌦️", nightIcon: "🌧️" },
  53: { label: "Drizzle", dayIcon: "🌦️", nightIcon: "🌧️" },
  55: { label: "Heavy Drizzle", dayIcon: "🌧️", nightIcon: "🌧️" },
  56: { label: "Freezing Drizzle", dayIcon: "🌧️", nightIcon: "🌧️" },
  57: { label: "Freezing Drizzle", dayIcon: "🌧️", nightIcon: "🌧️" },
  61: { label: "Light Rain", dayIcon: "🌦️", nightIcon: "🌧️" },
  63: { label: "Rain", dayIcon: "🌧️", nightIcon: "🌧️" },
  65: { label: "Heavy Rain", dayIcon: "🌧️", nightIcon: "🌧️" },
  66: { label: "Freezing Rain", dayIcon: "🌧️", nightIcon: "🌧️" },
  67: { label: "Heavy Rain", dayIcon: "🌧️", nightIcon: "🌧️" },
  71: { label: "Light Snow", dayIcon: "🌨️", nightIcon: "🌨️" },
  73: { label: "Snow", dayIcon: "❄️", nightIcon: "❄️" },
  75: { label: "Heavy Snow", dayIcon: "❄️", nightIcon: "❄️" },
  77: { label: "Snow Grains", dayIcon: "❄️", nightIcon: "❄️" },
  80: { label: "Rain Showers", dayIcon: "🌦️", nightIcon: "🌧️" },
  81: { label: "Showers", dayIcon: "🌧️", nightIcon: "🌧️" },
  82: { label: "Heavy Showers", dayIcon: "⛈️", nightIcon: "⛈️" },
  85: { label: "Snow Showers", dayIcon: "🌨️", nightIcon: "🌨️" },
  86: { label: "Snow Showers", dayIcon: "🌨️", nightIcon: "🌨️" },
  95: { label: "Thunderstorm", dayIcon: "⛈️", nightIcon: "⛈️" },
  96: { label: "Thunderstorm", dayIcon: "⛈️", nightIcon: "⛈️" },
  99: { label: "Severe Storm", dayIcon: "⛈️", nightIcon: "⛈️" },
};

function describeWeather(code, isDay) {
  const entry = WEATHER_CODE_MAP[Number(code)] || { label: "Pleasant", dayIcon: "⛅", nightIcon: "☁️" };
  return {
    label: entry.label,
    icon: isDay === 0 ? entry.nightIcon : entry.dayIcon,
  };
}

export function getInitialWeather() {
  return getCachedData(WEATHER_CACHE_KEY, null);
}

export async function fetchWeatherForCoords(latitude, longitude, city = DEFAULT_WEATHER_LOCATION.city) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(latitude)}` +
    `&longitude=${encodeURIComponent(longitude)}&current=temperature_2m,weather_code,is_day&timezone=auto`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Weather API HTTP ${res.status}`);
  const payload = await res.json();
  const current = payload?.current;
  if (!current || typeof current.temperature_2m !== "number") {
    throw new Error("Invalid weather payload");
  }

  const { label, icon } = describeWeather(current.weather_code, current.is_day);
  const data = {
    temp: Math.round(current.temperature_2m),
    label,
    icon,
    city,
    fetchedAt: Date.now(),
  };
  setCachedData(WEATHER_CACHE_KEY, data);
  return data;
}

async function resolveCityName(latitude, longitude) {
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&localityLanguage=en`
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data?.city || data?.locality || data?.principalSubdivision || null;
  } catch {
    return null;
  }
}

export async function loadLiveWeather({ force = false } = {}) {
  const cached = getCachedData(WEATHER_CACHE_KEY, null);
  if (!force && cached && Date.now() - (cached.fetchedAt || 0) < WEATHER_TTL_MS) {
    return cached;
  }

  // Always fetch Kolhapur default immediately so UI never blocks waiting on GPS
  let weather = await fetchWeatherForCoords(
    DEFAULT_WEATHER_LOCATION.latitude,
    DEFAULT_WEATHER_LOCATION.longitude,
    DEFAULT_WEATHER_LOCATION.city
  ).catch(() => cached);

  // If browser geolocation is already granted (or allowed), refine with device coordinates
  if (typeof navigator !== "undefined" && navigator.geolocation) {
    try {
      let shouldCheckGeo = false;
      if (navigator.permissions?.query) {
        const perm = await navigator.permissions.query({ name: "geolocation" });
        shouldCheckGeo = perm.state === "granted";
      }
      if (shouldCheckGeo) {
        const pos = await new Promise((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            timeout: 4500,
            maximumAge: 600_000,
          })
        );
        const { latitude, longitude } = pos.coords;
        const city = (await resolveCityName(latitude, longitude)) || DEFAULT_WEATHER_LOCATION.city;
        weather = await fetchWeatherForCoords(latitude, longitude, city);
      }
    } catch {
      // Keep Kolhapur fallback silently
    }
  }

  return weather;
}
