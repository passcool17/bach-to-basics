import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { alphaTab } from "@coderline/alphatab-vite";
import { resolve } from "path";

export default defineConfig({
  // GitHub Pages project site lives under /bach-to-basics/; build with PAGES_BASE=/bach-to-basics/
  base: process.env.PAGES_BASE || "/",
  // GitHub Pages builds (PAGES_BASE set) have no backend: the app never calls /api there.
  define: {
    "import.meta.env.VITE_STATIC_HOSTING": JSON.stringify(process.env.PAGES_BASE ? "1" : "0"),
  },
  plugins: [
    // Copies alphaTab's notation font (Bravura) into the build at /font/ and wires
    // its worker. Without it, production builds request a font that doesn't exist,
    // the SPA fallback serves index.html instead, and the sheet renders blank.
    alphaTab(),
    react(),
    tailwindcss(),
    VitePWA({
      // New SW takes over right away (skipWaiting + clientsClaim in src/sw.ts);
      // src/pwa/updateReload.ts reloads the page once, unless a song is playing.
      registerType: "autoUpdate",
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",

      // Off in dev so HMR isn't interfered with by cached responses.
      devOptions: { enabled: false },

      // App icons + display name shown on install / home-screen / dock.
      manifest: {
        name: "Piano Hero 37",
        short_name: "Piano Hero 37",
        description:
          "Piano Hero 37 - beginner piano game for 37 keys (C2-C5) at 432 Hz, Guitar Hero style",
        theme_color: "#9333ea", // matches the purple accent
        background_color: "#0a0a0a",
        display: "standalone",
        orientation: "landscape",
        start_url: (process.env.PAGES_BASE || "/"),
        scope: (process.env.PAGES_BASE || "/"),
        icons: [
          // Reuses existing public/ assets - logo.png is the high-res one,
          // apple-touch-icon and favicon are smaller fallbacks.
          {
            src: (process.env.PAGES_BASE || "/") + "logo.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: (process.env.PAGES_BASE || "/") + "logo.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
          {
            src: (process.env.PAGES_BASE || "/") + "apple-touch-icon.png",
            sizes: "180x180",
            type: "image/png",
          },
          {
            src: (process.env.PAGES_BASE || "/") + "favicon.png",
            sizes: "32x32",
            type: "image/png",
          },
        ],
      },

      injectManifest: {
        // Precache built static assets so the shell loads instantly + works offline.
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff2,musicxml,mid}"],
        // Don't try to precache the soundfont folder (large; fetched lazily by AlphaTab).
        // Bravura.svg is a legacy font format browsers never load (they use .woff2).
        globIgnores: ["**/soundfont/**", "**/font/Bravura.svg"],
        // Bigger than the default 2 MiB so AlphaTab's bundle isn't rejected from precache.
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
  resolve: {
    alias: {
      "@bach-to-basics/shared": resolve(__dirname, "../shared/types/index.ts"),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:8000",
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
  worker: {
    format: "es",
  },
  optimizeDeps: {
    exclude: ["@coderline/alphatab"],
    include: ["pixi.js"],
  },
});
