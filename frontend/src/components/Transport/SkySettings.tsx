import type React from "react";
import { useState } from "react";
import { useAppStore } from "../../store/useAppStore";
import { placeFromSettings, useSkyWeather } from "../../hooks/useSkyWeather";
import { currentLang } from "../../i18n";
import {
  SKY_PRESETS,
  bandLabel,
  moodFromCode,
  moodLabel,
  searchPlaces,
  type SkyPlace,
} from "../../utils/skyWeather";

const btn: React.CSSProperties = {
  fontSize: 12.5,
  padding: "6px 10px",
  borderRadius: 8,
  border: "1px solid var(--color-border)",
  background: "var(--color-surface-2)",
  color: "var(--color-text)",
  cursor: "pointer",
};

/** Settings: live sky toggle, place presets, city search, geolocation. */
export function SkySettings() {
  const { settings, updateSettings } = useAppStore();
  const { weather, look } = useSkyWeather();
  const lang = currentLang();
  const fr = lang === "fr";
  const place = placeFromSettings(settings);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SkyPlace[]>([]);
  const [msg, setMsg] = useState("");
  const on = settings.liveSky !== false;

  const choose = (p: SkyPlace) => {
    updateSettings({ skyPlaceName: p.name, skyPlaceLat: p.lat, skyPlaceLon: p.lon });
    setResults([]);
    setQ("");
    setMsg("");
  };
  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    try {
      const r = await searchPlaces(q, lang);
      setResults(r);
      if (r.length === 0) setMsg(fr ? "Aucune ville trouvée." : "No city found.");
    } catch {
      setMsg(fr ? "Recherche indisponible." : "Search unavailable.");
    }
  };
  const locate = () => {
    if (!navigator.geolocation) {
      setMsg(fr ? "Géolocalisation indisponible." : "Geolocation unavailable.");
      return;
    }
    setMsg(fr ? "Localisation…" : "Locating…");
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        choose({
          id: "here",
          name: fr ? "Ma position" : "My location",
          region: "",
          lat: Math.round(pos.coords.latitude * 1e4) / 1e4,
          lon: Math.round(pos.coords.longitude * 1e4) / 1e4,
        }),
      () => setMsg(fr ? "Position refusée ou indisponible." : "Location denied or unavailable."),
      { timeout: 10000 }
    );
  };

  const status =
    weather.source === "offline"
      ? fr
        ? "Hors ligne : heure locale, ciel neutre"
        : "Offline: local time, neutral sky"
      : [
          weather.tempC !== null ? Math.round(weather.tempC) + " °C" : null,
          moodLabel(moodFromCode(weather.code), lang),
          bandLabel(look.band, lang),
        ]
          .filter(Boolean)
          .join(" · ");

  return (
    <div data-testid="sky-settings">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          padding: "10px 0",
        }}
      >
        <div>
          <div style={{ fontSize: 13.5, color: "var(--color-text)" }}>
            {fr ? "Ciel en direct" : "Live sky"}
          </div>
          <div style={{ fontSize: 12, color: "var(--color-text-muted)" }}>
            {fr
              ? "Fond selon l'heure, la température et la météo du lieu"
              : "Backdrop follows the time of day, temperature and weather of the place"}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={fr ? "Ciel en direct" : "Live sky"}
          onClick={() => updateSettings({ liveSky: !on })}
          style={{
            width: 44,
            height: 26,
            borderRadius: 13,
            flexShrink: 0,
            position: "relative",
            cursor: "pointer",
            border: "none",
            background: on ? "var(--color-accent)" : "var(--color-toggle-off)",
          }}
        >
          <span
            style={{
              position: "absolute",
              top: 3,
              left: on ? 21 : 3,
              width: 20,
              height: 20,
              borderRadius: 10,
              background: "#fff",
              transition: "left .15s",
            }}
          />
        </button>
      </div>
      {on && (
        <div style={{ padding: "4px 0 10px", display: "flex", flexDirection: "column", gap: 8 }}>
          <div
            style={{ fontSize: 12.5, color: "var(--color-text-muted)" }}
            data-testid="sky-status"
          >
            {place.name} · {status}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {SKY_PRESETS.map((p) => {
              const sel = Math.abs(p.lat - place.lat) < 0.01 && Math.abs(p.lon - place.lon) < 0.01;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => choose(p)}
                  aria-pressed={sel}
                  style={{
                    ...btn,
                    borderColor: sel ? "var(--color-accent)" : "var(--color-border)",
                    background: sel ? "var(--color-accent-subtle)" : "var(--color-surface-2)",
                  }}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
          <form onSubmit={search} style={{ display: "flex", gap: 6 }}>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={fr ? "Chercher une ville" : "Search a city"}
              aria-label={fr ? "Chercher une ville" : "Search a city"}
              style={{ ...btn, cursor: "text", flex: 1, minWidth: 0 }}
            />
            <button type="submit" style={btn}>
              {fr ? "Chercher" : "Search"}
            </button>
          </form>
          {results.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {results.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => choose(r)}
                  style={{ ...btn, textAlign: "left" }}
                >
                  {r.name}
                  {r.region ? " — " + r.region : ""}
                </button>
              ))}
            </div>
          )}
          <button type="button" onClick={locate} style={{ ...btn, alignSelf: "flex-start" }}>
            {fr ? "Utiliser ma position" : "Use my location"}
          </button>
          {msg && <div style={{ fontSize: 12, color: "var(--color-text-muted)" }}>{msg}</div>}
        </div>
      )}
    </div>
  );
}
