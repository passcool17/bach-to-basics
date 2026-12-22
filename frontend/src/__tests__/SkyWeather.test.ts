import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  SKY_PRESETS,
  DEFAULT_SKY_PLACE,
  WEATHER_CACHE_KEY,
  moodFromCode,
  tempBand,
  timeBand,
  localHour,
  skyLook,
  luminance,
  parseForecast,
  parseGeocode,
  loadWeather,
  offlineWeather,
  showWeatherChip,
  moodLabel,
} from "../utils/skyWeather";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
});

describe("live sky theme", () => {
  beforeEach(() => store.clear());

  it("defaults to Québec and offers the Yellow Brick Road presets", () => {
    expect(DEFAULT_SKY_PLACE.name).toBe("Québec");
    expect(DEFAULT_SKY_PLACE.lat).toBeCloseTo(46.8139);
    expect(SKY_PRESETS.map((p) => p.name)).toEqual([
      "Québec",
      "Montréal",
      "Ottawa",
      "Chicoutimi",
      "Montmagny",
    ]);
  });

  it("maps WMO weather codes to moods", () => {
    expect(moodFromCode(0)).toBe("clear");
    expect(moodFromCode(3)).toBe("clouds");
    expect(moodFromCode(45)).toBe("fog");
    expect(moodFromCode(53)).toBe("drizzle");
    expect(moodFromCode(63)).toBe("rain");
    expect(moodFromCode(81)).toBe("rain");
    expect(moodFromCode(73)).toBe("snow");
    expect(moodFromCode(86)).toBe("snow");
    expect(moodFromCode(95)).toBe("storm");
    expect(moodFromCode(null)).toBe("clouds");
  });

  it("bands the temperature", () => {
    expect(tempBand(-4)).toBe("icy");
    expect(tempBand(0)).toBe("cool");
    expect(tempBand(15)).toBe("cool");
    expect(tempBand(22)).toBe("warm");
    expect(tempBand(null)).toBe("cool");
  });

  it("picks the time-of-day band from local hour and is_day", () => {
    expect(timeBand(7, true)).toBe("dawn");
    expect(timeBand(12, true)).toBe("day");
    expect(timeBand(18, false)).toBe("dusk");
    expect(timeBand(23, false)).toBe("night");
    expect(timeBand(3, false)).toBe("night");
    // December in Québec: dark at 16:30 -> dusk, not day
    expect(timeBand(16.5, false)).toBe("dusk");
    expect(timeBand(16.5, true)).toBe("day");
  });

  it("computes the local hour from the UTC offset", () => {
    const noon = new Date(Date.UTC(2026, 11, 22, 17, 0));
    expect(localHour(noon, -5 * 3600)).toBeCloseTo(12);
    expect(localHour(noon, 2 * 3600)).toBeCloseTo(19);
  });

  it("keeps night dark and makes the day sky bright (v2); dawn/dusk in between", () => {
    const moods = ["clear", "clouds", "fog", "drizzle", "rain", "snow", "storm"] as const;
    const temps = ["icy", "cool", "warm"] as const;
    for (const m of moods)
      for (const t of temps) {
        for (const c of skyLook("night", m, t).colors) expect(luminance(c)).toBeLessThan(0.08);
        if (m === "clear") {
          const day = skyLook("day", m, t).colors;
          expect(luminance(day[0])).toBeGreaterThan(0.12);
        }
      }
  });

  it("gives dawn and dusk a warm horizon and icy weather a frost accent (v2)", () => {
    expect(skyLook("dusk", "clear", "cool").horizon).toContain("255,170,90");
    expect(skyLook("dawn", "clear", "cool").horizon).toContain("255,170,90");
    expect(luminance(skyLook("dusk", "clear", "cool").colors[2])).toBeGreaterThan(
      luminance(skyLook("dusk", "clear", "cool").colors[0])
    );
    expect(skyLook("day", "clear", "icy").accent).toBe("#bfe8ff");
    expect(skyLook("day", "clear", "warm").accent).toBe("#ffc46a");
  });

  it("shows weather effects per mood", () => {
    expect(skyLook("night", "snow", "icy").snow).toBeGreaterThan(0);
    expect(skyLook("day", "rain", "cool").rain).toBeGreaterThan(0);
    expect(skyLook("day", "storm", "warm").storm).toBe(true);
    expect(skyLook("day", "fog", "cool").fog).toBe(true);
    expect(skyLook("night", "clear", "cool").stars).toBe(1);
    expect(skyLook("night", "clear", "cool").moon).toBe(true);
    expect(skyLook("day", "clear", "warm").sun).toBe(true);
  });

  it("parses an Open-Meteo forecast and geocoding results", () => {
    const w = parseForecast({
      utc_offset_seconds: -18000,
      current: { temperature_2m: -4.2, weather_code: 73, cloud_cover: 100, is_day: 1 },
    });
    expect(w).toMatchObject({
      tempC: -4.2,
      code: 73,
      clouds: 100,
      isDay: true,
      utcOffsetSeconds: -18000,
    });
    expect(parseForecast({})).toBeNull();
    const places = parseGeocode({
      results: [
        {
          id: 1,
          name: "Lévis",
          latitude: 46.8,
          longitude: -71.18,
          admin1: "Québec",
          country: "Canada",
        },
      ],
    });
    expect(places[0].name).toBe("Lévis");
    expect(parseGeocode({})).toEqual([]);
  });

  it("uses the network, then the 15 min cache, then falls back offline", async () => {
    const ok = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        utc_offset_seconds: -18000,
        current: { temperature_2m: -4, weather_code: 71, cloud_cover: 90, is_day: 0 },
      }),
    })) as unknown as typeof fetch;
    const a = await loadWeather(DEFAULT_SKY_PLACE, ok, 1000);
    expect(a.source).toBe("open-meteo");
    expect(a.tempC).toBe(-4);
    expect(store.get(WEATHER_CACHE_KEY)).toBeTruthy();

    const b = await loadWeather(DEFAULT_SKY_PLACE, ok, 1000 + 5 * 60 * 1000);
    expect(b.source).toBe("cache");
    expect(ok).toHaveBeenCalledTimes(1);

    const fail = vi.fn(async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    // stale cache kept when the network fails
    const c = await loadWeather(DEFAULT_SKY_PLACE, fail, 1000 + 60 * 60 * 1000);
    expect(c.source).toBe("cache");
    expect(c.tempC).toBe(-4);

    store.clear();
    const d = await loadWeather(DEFAULT_SKY_PLACE, fail, 1000);
    expect(d).toEqual(offlineWeather());
    expect(d.source).toBe("offline");
    expect(d.tempC).toBeNull();
  });

  it("does not reuse the cache of another place", async () => {
    const ok = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ current: { temperature_2m: 1, weather_code: 0, is_day: 1 } }),
    })) as unknown as typeof fetch;
    await loadWeather(DEFAULT_SKY_PLACE, ok, 1000);
    await loadWeather(SKY_PRESETS[1], ok, 2000);
    expect(ok).toHaveBeenCalledTimes(2);
  });

  it("shows the weather chip only on desktop with advanced controls", () => {
    expect(showWeatherChip(false, true)).toBe(false);
    expect(showWeatherChip(true, false)).toBe(false);
    expect(showWeatherChip(false, false)).toBe(false);
    expect(showWeatherChip(true, true)).toBe(true);
  });

  it("labels moods in English and French", () => {
    expect(moodLabel("snow", "en")).toBe("Snow");
    expect(moodLabel("snow", "fr")).toBe("Neige");
  });
});
