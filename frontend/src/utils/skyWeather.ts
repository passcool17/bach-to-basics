/**
 * Live sky theme (Piano Hero 37): time of day + weather of a place, drawn as a
 * dark backdrop behind the falling notes. Data from Open-Meteo (free, no key),
 * same source as Pascal's Yellow Brick Road app. Everything here is pure or
 * storage/network helpers so it can be unit-tested.
 */

export type TimeBand = "dawn" | "day" | "dusk" | "night";
export type Mood = "clear" | "clouds" | "fog" | "drizzle" | "rain" | "snow" | "storm";
export type TempBand = "icy" | "cool" | "warm";

export interface SkyPlace {
  id: string;
  name: string;
  region: string;
  lat: number;
  lon: number;
}

export interface SkyWeather {
  tempC: number | null;
  code: number | null;
  clouds: number | null;
  isDay: boolean | null;
  /** Seconds east of UTC for the place, when known */
  utcOffsetSeconds: number | null;
  source: "open-meteo" | "cache" | "offline";
}

/** Same Québec / Canada presets as Yellow Brick Road, Québec first (default). */
export const SKY_PRESETS: SkyPlace[] = [
  { id: "qc", name: "Québec", region: "Québec", lat: 46.8139, lon: -71.208 },
  { id: "mtl", name: "Montréal", region: "Québec", lat: 45.50884, lon: -73.58781 },
  { id: "ott", name: "Ottawa", region: "Ontario", lat: 45.4215, lon: -75.6972 },
  { id: "chi", name: "Chicoutimi", region: "Québec", lat: 48.4281, lon: -71.065 },
  { id: "mag", name: "Montmagny", region: "Québec", lat: 46.9834, lon: -70.5548 },
];
export const DEFAULT_SKY_PLACE = SKY_PRESETS[0];

export const WEATHER_CACHE_KEY = "piano-hero-sky-weather";
export const WEATHER_TTL_MS = 15 * 60 * 1000;
export const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
export const GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search";

/** WMO weather code -> mood (same mapping as Yellow Brick Road). */
export function moodFromCode(code: number | null | undefined): Mood {
  if (code === null || code === undefined || !Number.isFinite(code)) return "clouds";
  const e = Math.round(code);
  if (e === 0 || e === 1) return "clear";
  if (e === 2 || e === 3) return "clouds";
  if (e === 45 || e === 48) return "fog";
  if (e >= 51 && e <= 57) return "drizzle";
  if ((e >= 61 && e <= 67) || (e >= 80 && e <= 82)) return "rain";
  if ((e >= 71 && e <= 77) || e === 85 || e === 86) return "snow";
  if (e >= 95) return "storm";
  return "clouds";
}

export function tempBand(tempC: number | null | undefined): TempBand {
  if (tempC === null || tempC === undefined || !Number.isFinite(tempC)) return "cool";
  if (tempC < 0) return "icy";
  if (tempC <= 15) return "cool";
  return "warm";
}

/** Local hour (0-24, fractional) at the place. */
export function localHour(now: Date, utcOffsetSeconds: number | null): number {
  if (utcOffsetSeconds === null || !Number.isFinite(utcOffsetSeconds))
    return now.getHours() + now.getMinutes() / 60;
  const utc = now.getTime() / 3600000 + utcOffsetSeconds / 3600;
  return ((utc % 24) + 24) % 24;
}

/**
 * Time-of-day band from the local hour and Open-Meteo's is_day.
 * Dawn 5-8 h, day, dusk 17-20.5 h, night otherwise. is_day corrects the
 * fixed hours for the season (e.g. dark at 16:30 in December -> dusk).
 */
export function timeBand(hour: number, isDay: boolean | null): TimeBand {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5 && h < 8) return isDay === false && h < 6.5 ? "night" : "dawn";
  if (h >= 17 && h < 20.5) return isDay === true && h < 18.5 ? "day" : "dusk";
  if (h >= 8 && h < 17) return isDay === false ? "dusk" : "day";
  // 20.5-5: night, unless the summer sun is still (or already) up
  if (isDay === true) return h >= 20.5 && h < 22 ? "dusk" : "dawn";
  return "night";
}

const MOOD_LABELS: Record<Mood, [string, string]> = {
  clear: ["Clear", "Dégagé"],
  clouds: ["Cloudy", "Nuageux"],
  fog: ["Fog", "Brouillard"],
  drizzle: ["Drizzle", "Bruine"],
  rain: ["Rain", "Pluie"],
  snow: ["Snow", "Neige"],
  storm: ["Storm", "Orage"],
};
export function moodLabel(mood: Mood, lang: "en" | "fr"): string {
  return MOOD_LABELS[mood][lang === "fr" ? 1 : 0];
}

const BAND_LABELS: Record<TimeBand, [string, string]> = {
  dawn: ["Dawn", "Aube"],
  day: ["Day", "Jour"],
  dusk: ["Dusk", "Crépuscule"],
  night: ["Night", "Nuit"],
};
export function bandLabel(band: TimeBand, lang: "en" | "fr"): string {
  return BAND_LABELS[band][lang === "fr" ? 1 : 0];
}

// ── Palette ────────────────────────────────────────────────────────────────

type RGB = [number, number, number];
const hex = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];
const toHex = (c: RGB) =>
  "#" +
  c
    .map((v) =>
      Math.round(Math.max(0, Math.min(255, v)))
        .toString(16)
        .padStart(2, "0")
    )
    .join("");
const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
export function luminance(h: string): number {
  const [r, g, b] = hex(h).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Base gradients [top, middle, horizon], kept dark so notes stay crisp. */
const BASE: Record<TimeBand, [string, string, string]> = {
  night: ["#02030a", "#060a1a", "#0b1230"],
  dawn: ["#070a22", "#1c1a3c", "#3a2740"],
  day: ["#0a1a36", "#10284c", "#17365c"],
  dusk: ["#0a0820", "#221538", "#3c2238"],
};

export interface SkyLook {
  band: TimeBand;
  mood: Mood;
  temp: TempBand;
  colors: [string, string, string];
  stars: number; // 0-1
  sun: boolean;
  moon: boolean;
  clouds: number; // 0-1 opacity of drifting clouds
  fog: boolean;
  rain: number; // 0-1
  snow: number; // 0-1
  storm: boolean;
}

export function skyLook(
  band: TimeBand,
  mood: Mood,
  temp: TempBand,
  cloudCover: number | null = null
): SkyLook {
  let [top, mid, hor] = BASE[band].map(hex) as [RGB, RGB, RGB];
  // Temperature: icy = crisp blue, warm = golden
  if (temp === "icy") {
    const blue: RGB = [40, 90, 170];
    top = mix(top, blue, 0.1);
    mid = mix(mid, blue, 0.14);
    hor = mix(hor, blue, 0.16);
  } else if (temp === "warm") {
    const gold: RGB = band === "night" ? [120, 80, 50] : [200, 130, 60];
    mid = mix(mid, gold, 0.08);
    hor = mix(hor, gold, band === "night" ? 0.1 : 0.18);
  }
  // Weather: grey the sky for clouds / fog / precipitation
  const grey: RGB = band === "day" ? [60, 70, 84] : [40, 44, 54];
  const greyAmt =
    mood === "clear"
      ? 0
      : mood === "clouds"
        ? 0.3
        : mood === "fog"
          ? 0.45
          : mood === "drizzle"
            ? 0.35
            : 0.5;
  top = mix(top, grey, greyAmt * 0.6);
  mid = mix(mid, grey, greyAmt * 0.8);
  hor = mix(hor, grey, greyAmt);

  const cover = cloudCover === null ? (mood === "clear" ? 10 : 70) : cloudCover;
  const obscured = mood !== "clear" && mood !== "clouds";
  return {
    band,
    mood,
    temp,
    colors: [toHex(top), toHex(mid), toHex(hor)],
    stars:
      mood === "clear" || (mood === "clouds" && cover < 60)
        ? band === "night"
          ? 1
          : band === "day"
            ? 0
            : 0.35
        : band === "night"
          ? 0.25
          : 0,
    sun:
      (band === "day" || band === "dawn" || band === "dusk") &&
      !obscured &&
      !(mood === "clouds" && cover >= 80),
    moon: band === "night" && !obscured && !(mood === "clouds" && cover >= 80),
    clouds:
      mood === "clear"
        ? cover > 20
          ? 0.12
          : 0
        : mood === "clouds"
          ? 0.35
          : mood === "fog"
            ? 0.2
            : 0.45,
    fog: mood === "fog",
    rain: mood === "drizzle" ? 0.35 : mood === "rain" ? 0.7 : mood === "storm" ? 0.85 : 0,
    snow: mood === "snow" ? 0.8 : 0,
    storm: mood === "storm",
  };
}

// ── Data ───────────────────────────────────────────────────────────────────

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function parseForecast(json: unknown): SkyWeather | null {
  if (!json || typeof json !== "object") return null;
  const o = json as Record<string, unknown>;
  const c = o.current;
  if (!c || typeof c !== "object") return null;
  const cur = c as Record<string, unknown>;
  const isDayRaw = num(cur.is_day);
  return {
    tempC: num(cur.temperature_2m),
    code: num(cur.weather_code),
    clouds: num(cur.cloud_cover),
    isDay: isDayRaw === null ? null : isDayRaw === 1,
    utcOffsetSeconds: num(o.utc_offset_seconds),
    source: "open-meteo",
  };
}

export function forecastUrl(p: { lat: number; lon: number }): string {
  return (
    FORECAST_URL +
    "?latitude=" +
    p.lat.toFixed(4) +
    "&longitude=" +
    p.lon.toFixed(4) +
    "&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m,is_day,precipitation&timezone=auto"
  );
}

interface CacheEntry {
  lat: number;
  lon: number;
  at: number;
  data: SkyWeather;
}

function readCache(): CacheEntry | null {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const e = JSON.parse(raw) as CacheEntry;
    if (!e || typeof e.at !== "number" || !e.data) return null;
    return e;
  } catch {
    return null;
  }
}

const samePlace = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) =>
  Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lon - b.lon) < 0.01;

/** Cached weather for the place if younger than 15 min (or any age if allowStale). */
export function cachedWeather(
  p: SkyPlace,
  now = Date.now(),
  allowStale = false
): SkyWeather | null {
  const e = readCache();
  if (!e || !samePlace(e, p)) return null;
  if (!allowStale && now - e.at > WEATHER_TTL_MS) return null;
  return { ...e.data, source: "cache" };
}

export function offlineWeather(): SkyWeather {
  return {
    tempC: null,
    code: 2,
    clouds: 50,
    isDay: null,
    utcOffsetSeconds: null,
    source: "offline",
  };
}

/**
 * Weather for a place: fresh cache, else network, else stale cache, else a
 * neutral offline sky (local time of day, partly cloudy).
 */
export async function loadWeather(
  p: SkyPlace,
  fetcher: typeof fetch = fetch,
  now = Date.now()
): Promise<SkyWeather> {
  const fresh = cachedWeather(p, now);
  if (fresh) return fresh;
  try {
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 8000) : null;
    const res = await fetcher(forecastUrl(p), ctl ? { signal: ctl.signal } : undefined);
    if (timer) clearTimeout(timer);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = parseForecast(await res.json());
    if (!data) throw new Error("bad payload");
    try {
      localStorage.setItem(
        WEATHER_CACHE_KEY,
        JSON.stringify({ lat: p.lat, lon: p.lon, at: now, data })
      );
    } catch {
      /* storage unavailable */
    }
    return data;
  } catch {
    return cachedWeather(p, now, true) ?? offlineWeather();
  }
}

export function parseGeocode(json: unknown): SkyPlace[] {
  if (!json || typeof json !== "object") return [];
  const results = (json as Record<string, unknown>).results;
  if (!Array.isArray(results)) return [];
  const out: SkyPlace[] = [];
  for (const r of results) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const lat = num(o.latitude);
    const lon = num(o.longitude);
    if (lat === null || lon === null || typeof o.name !== "string") continue;
    const region = [o.admin1, o.country].filter((x) => typeof x === "string").join(", ");
    out.push({ id: String(o.id ?? lat + "," + lon), name: o.name, region, lat, lon });
  }
  return out;
}

export async function searchPlaces(
  query: string,
  lang: "en" | "fr",
  fetcher: typeof fetch = fetch
) {
  const q = query.trim();
  if (q.length < 2) return [];
  const res = await fetcher(
    GEOCODE_URL + "?name=" + encodeURIComponent(q) + "&count=5&language=" + lang + "&format=json"
  );
  if (!res.ok) throw new Error("HTTP " + res.status);
  return parseGeocode(await res.json());
}

/** The weather chip only shows on a wide desktop screen with advanced controls on. */
export function showWeatherChip(advanced: boolean, wideDesktop: boolean): boolean {
  return advanced && wideDesktop;
}
