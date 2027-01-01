// When a new service worker takes control, reload once to run the new build.
// Never while a song is playing or counting down: wait until it stops or pauses,
// and show a small "Nouvelle version — recharger" / "New version — reload" toast meanwhile.

const RELOAD_FLAG = "b2b-sw-reloaded";

function songBusy(): boolean {
  if (document.querySelector('[data-testid="song-countdown"], [data-lead-in="countdown"]'))
    return true;
  return !!document.querySelector('button[aria-label="Pause"]');
}

function english(): boolean {
  try {
    const q = new URLSearchParams(location.search).get("lang");
    if (q === "en" || q === "fr") return q === "en";
    return (
      localStorage.getItem("piano-hero-lang") === "en" || document.documentElement.lang === "en"
    );
  } catch {
    return false;
  }
}

let toast: HTMLDivElement | null = null;
let pending = false;
let timer = 0;

function hideToast() {
  toast?.remove();
  toast = null;
}

function showToast() {
  if (toast) return;
  const en = english();
  toast = document.createElement("div");
  toast.setAttribute("data-testid", "sw-update-toast");
  toast.setAttribute("role", "status");
  toast.style.cssText =
    "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9998;display:flex;gap:10px;align-items:center;" +
    "padding:8px 10px 8px 14px;border-radius:999px;background:#111827;color:#f9fafb;font:600 14px system-ui,sans-serif;" +
    "box-shadow:0 6px 24px rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.2)";
  const label = document.createElement("span");
  label.textContent = en ? "New version" : "Nouvelle version";
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = en ? "Reload" : "Recharger";
  button.style.cssText =
    "min-height:36px;padding:0 12px;border-radius:999px;border:0;background:#facc15;color:#1f2937;font:700 14px system-ui,sans-serif;cursor:pointer";
  button.addEventListener("click", () => location.reload());
  toast.append(label, button);
  document.body.appendChild(toast);
}

function tryReload() {
  if (!pending) return;
  if (songBusy()) {
    showToast();
    return;
  }
  pending = false;
  window.clearInterval(timer);
  hideToast();
  try {
    sessionStorage.setItem(RELOAD_FLAG, String(Date.now()));
  } catch {
    /* ignore */
  }
  location.reload();
}

function scheduleReload() {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_FLAG) || 0);
    if (Date.now() - last < 15000) return; // never loop
  } catch {
    /* ignore */
  }
  if (pending) return;
  pending = true;
  timer = window.setInterval(tryReload, 1000);
  tryReload();
}

export function setupUpdateReload() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.addEventListener("message", (event: MessageEvent) => {
    if (event.data?.type !== "ph37-sw-updated") return;
    const port = event.ports && event.ports[0];
    port?.postMessage({ fixed: true, busy: songBusy() });
  });
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController) {
      hadController = true;
      return;
    }
    scheduleReload();
  });
  const check = () => {
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => reg?.update())
      .catch(() => undefined);
  };
  window.addEventListener("load", () => window.setTimeout(check, 1000));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") check();
  });
}
