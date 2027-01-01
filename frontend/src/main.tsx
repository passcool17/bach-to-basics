import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { startFrenchUI } from "./i18n";
import { restoreLastDocument } from "./store/useAppStore";
import { setupScreenWakeLock } from "./utils/screenWakeLock";
import { setupUpdateReload } from "./pwa/updateReload";

// StrictMode deliberately double-mounts in dev, which conflicts with Pixi.js's
// async init - Application.destroy() fires before init() resolves.
createRoot(document.getElementById("root")!).render(<App />);

// Reopen the song from the previous visit, if any
restoreLastDocument().catch(console.warn);

// French UI by default, English kept with the EN/FR button or ?lang=en
startFrenchUI();

// Keep the screen on while the game page is visible
setupScreenWakeLock();

// Reload once when a new version's service worker takes over (not while a song plays)
setupUpdateReload();
