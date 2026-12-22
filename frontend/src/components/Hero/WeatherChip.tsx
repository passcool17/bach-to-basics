import { useEffect, useState } from "react";
import { useAppStore } from "../../store/useAppStore";
import { useSkyWeather } from "../../hooks/useSkyWeather";
import { currentLang } from "../../i18n";
import { bandLabel, moodFromCode, moodLabel, showWeatherChip } from "../../utils/skyWeather";

// Headless Chrome reports neither fine nor coarse: exclude coarse (touch) rather than require fine
const QUERY = "(min-width: 1024px) and (not (pointer: coarse))";

function useWideDesktop(): boolean {
  const [wide, setWide] = useState(() => !!window.matchMedia?.(QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(QUERY);
    if (!mq) return;
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}

/**
 * Discreet weather chip, e.g. "Québec · -4 °C · Snow". Only on a wide desktop
 * screen (fine pointer) with advanced controls on; phones and tablets never
 * show weather text.
 */
export function WeatherChip() {
  const advanced = useAppStore((s) => s.settings.advancedControls);
  const wide = useWideDesktop();
  const { enabled, place, weather, look } = useSkyWeather();
  if (!enabled || !showWeatherChip(advanced, wide)) return null;
  const lang = currentLang();
  const parts = [place.name];
  if (weather.tempC !== null) parts.push(Math.round(weather.tempC) + " °C");
  parts.push(
    weather.source === "offline"
      ? bandLabel(look.band, lang)
      : moodLabel(moodFromCode(weather.code), lang)
  );
  const text = parts.join(" · ");
  return (
    <span
      data-testid="weather-chip"
      title={lang === "fr" ? "Ciel en direct" : "Live sky"}
      style={{
        fontSize: 12,
        padding: "3px 9px",
        borderRadius: 999,
        whiteSpace: "nowrap",
        color: "var(--color-text-muted)",
        border: "1px solid var(--color-border)",
        background: "color-mix(in srgb, var(--color-surface-2) 80%, transparent)",
      }}
    >
      {text}
    </span>
  );
}
