import { useEffect, useState, useSyncExternalStore } from "react";
import { useAppStore } from "../store/useAppStore";
import {
  DEFAULT_SKY_PLACE,
  SKY_PRESETS,
  loadWeather,
  localHour,
  moodFromCode,
  offlineWeather,
  skyLook,
  tempBand,
  timeBand,
  type SkyLook,
  type SkyPlace,
  type SkyWeather,
} from "../utils/skyWeather";

export function placeFromSettings(s: {
  skyPlaceName: string;
  skyPlaceLat: number;
  skyPlaceLon: number;
}): SkyPlace {
  if (!Number.isFinite(s.skyPlaceLat) || !Number.isFinite(s.skyPlaceLon)) return DEFAULT_SKY_PLACE;
  const preset = SKY_PRESETS.find(
    (p) => Math.abs(p.lat - s.skyPlaceLat) < 0.01 && Math.abs(p.lon - s.skyPlaceLon) < 0.01
  );
  return {
    id: preset?.id ?? "custom",
    name: s.skyPlaceName || preset?.name || DEFAULT_SKY_PLACE.name,
    region: preset?.region ?? "",
    lat: s.skyPlaceLat,
    lon: s.skyPlaceLon,
  };
}

// One shared weather state for the backdrop, the chip and the settings.
let current: SkyWeather = offlineWeather();
let currentKey = "";
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

async function refresh(place: SkyPlace) {
  const key = place.lat.toFixed(3) + "," + place.lon.toFixed(3);
  currentKey = key;
  const w = await loadWeather(place);
  if (currentKey !== key) return; // place changed meanwhile
  current = w;
  emit();
}

let started = false;
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
const getSnapshot = () => current;

export interface SkyState {
  enabled: boolean;
  place: SkyPlace;
  weather: SkyWeather;
  look: SkyLook;
}

export function useSkyWeather(): SkyState {
  const settings = useAppStore((s) => s.settings);
  const weather = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const place = placeFromSettings(settings);
  const enabled = settings.liveSky !== false;
  const lat = place.lat;
  const lon = place.lon;

  useEffect(() => {
    if (!enabled) return;
    void refresh({ ...DEFAULT_SKY_PLACE, lat, lon });
    if (started) return;
    started = true;
    // Refresh every 15 min and when the tab comes back
    window.setInterval(
      () => {
        const s = useAppStore.getState().settings;
        if (s.liveSky !== false) void refresh(placeFromSettings(s));
      },
      15 * 60 * 1000
    );
  }, [enabled, lat, lon]);

  // Re-evaluate the time band every minute
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 60 * 1000);
    return () => window.clearInterval(id);
  }, []);

  const hour = localHour(new Date(), weather.utcOffsetSeconds);
  const band = timeBand(hour, weather.isDay);
  const look = skyLook(band, moodFromCode(weather.code), tempBand(weather.tempC), weather.clouds);
  return { enabled, place, weather, look };
}

/** Tell the falling-notes renderer to hide its own black starry sky. */
export function applyLiveSkyToDocument(enabled: boolean) {
  if (enabled) document.documentElement.dataset.liveSky = "1";
  else delete document.documentElement.dataset.liveSky;
}
