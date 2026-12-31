// Keep the screen on while the game is visible (song select, play and pause).
// Unsupported browsers and denied requests are silent no-ops.

export const KEEP_SCREEN_ON_KEY = "b2b-keep-screen-on";

let enabled: boolean | null = null;
let sentinel: WakeLockSentinel | null = null;
let pending = false;
let started = false;
let retryTimer = 0;
let recentSystemReleases = 0;
let recentWindowStart = 0;
const listeners = new Set<() => void>();

export function keepScreenOn(): boolean {
  if (enabled === null) {
    try {
      enabled = localStorage.getItem(KEEP_SCREEN_ON_KEY) !== "0";
    } catch {
      enabled = true;
    }
  }
  return enabled;
}

export function subscribeKeepScreenOn(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function wanted(): boolean {
  return started && keepScreenOn() && document.visibilityState === "visible";
}

function release(lock: WakeLockSentinel) {
  try {
    void Promise.resolve(lock.release()).catch(() => undefined);
  } catch {
    /* ignore */
  }
}

function releaseCurrent() {
  window.clearTimeout(retryTimer);
  retryTimer = 0;
  const lock = sentinel;
  sentinel = null;
  if (lock) release(lock);
}

function requestEarly() {
  // Call the browser API synchronously so that a call made from a user gesture
  // still counts as part of that gesture.
  if (!wanted() || pending) return;
  if (sentinel && !sentinel.released) return;
  pending = true;
  let request: Promise<WakeLockSentinel>;
  try {
    const wakeLock = navigator.wakeLock;
    if (!wakeLock || typeof wakeLock.request !== "function") {
      pending = false;
      return;
    }
    request = wakeLock.request("screen");
  } catch {
    pending = false;
    return;
  }
  void Promise.resolve(request)
    .then((lock) => {
      pending = false;
      if (!wanted()) {
        release(lock);
        return;
      }
      sentinel = lock;
      lock.addEventListener("release", () => {
        // Our own releases clear the sentinel first.
        if (sentinel !== lock) return;
        sentinel = null;
        if (!wanted()) return;
        // The system dropped the lock while the page is still visible.
        // Re-request, but stop if the system keeps dropping it right away.
        const now = Date.now();
        if (now - recentWindowStart > 10000) {
          recentWindowStart = now;
          recentSystemReleases = 0;
        }
        recentSystemReleases++;
        if (recentSystemReleases > 3) return;
        window.clearTimeout(retryTimer);
        retryTimer = window.setTimeout(
          () => {
            retryTimer = 0;
            requestEarly();
          },
          recentSystemReleases === 1 ? 100 : 1000
        );
      });
      // A late successful release check: some browsers may already have dropped it.
      if (lock.released) {
        sentinel = null;
      }
    })
    .catch(() => {
      pending = false;
      // Denied (for example, no user gesture yet): the next gesture tries again.
    });
}

function onGesture() {
  if (!wanted()) return;
  if (sentinel && !sentinel.released) return;
  if (retryTimer) {
    window.clearTimeout(retryTimer);
    retryTimer = 0;
  }
  requestEarly();
}

export function setKeepScreenOn(next: boolean) {
  enabled = next;
  try {
    localStorage.setItem(KEEP_SCREEN_ON_KEY, next ? "1" : "0");
  } catch {
    /* the choice still applies for this visit */
  }
  for (const listener of listeners) listener();
  if (next) {
    recentSystemReleases = 0;
    requestEarly();
  } else {
    releaseCurrent();
  }
}

export function setupScreenWakeLock() {
  if (started || typeof window === "undefined") return;
  started = true;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      recentSystemReleases = 0;
      requestEarly();
    } else {
      releaseCurrent();
    }
  });
  window.addEventListener("pointerdown", onGesture, { capture: true });
  window.addEventListener("keydown", onGesture, { capture: true });
  // Touch browsers grant user activation on pointerup/touchend.
  window.addEventListener("pointerup", onGesture, { capture: true });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) requestEarly();
  });
  window.addEventListener("pagehide", () => releaseCurrent());
  window.addEventListener("storage", (event) => {
    if (event.key !== KEEP_SCREEN_ON_KEY && event.key !== null) return;
    enabled = null;
    for (const listener of listeners) listener();
    if (wanted()) requestEarly();
    else releaseCurrent();
  });
  requestEarly();
}
