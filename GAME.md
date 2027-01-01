# Piano Hero 37

## Concept
A browser piano game with falling notes and sheet music, based on gigliof/bach-to-basics. Play a song or watch the demo.

Live: https://passcool17.github.io/bach-to-basics/

## Controls
- Space: play / pause.
- On-screen piano, computer keyboard (optional in Settings) or a MIDI keyboard.
- Choose a song from the song picker at launch.

## Current state
Published on GitHub Pages. Build from frontend/: `PAGES_BASE=/bach-to-basics/ pnpm build`, and publish frontend/dist to gh-pages. Verify with `bash tests/verify-live-assets.sh`.

## Resources
- Engine and original app: gigliof/bach-to-basics, MIT licence (see LICENSE and NOTICE).
- Built-in songs and their sources: see README.md.

## Keep screen on (2026-12-31)
While the game page is visible (song select, play and pause), the Screen Wake Lock API keeps the screen from sleeping. The lock is released when the page is hidden and requested again when it becomes visible or when the system drops it. Settings → Interface → « Garder l'écran allumé » / "Keep screen on" is on by default and saved in localStorage as `b2b-keep-screen-on`. Browsers without the API, and denied requests, are silently ignored.

Check: `node tests/verify-wakelock.mjs <url> [--shots DIR] [--prefix NAME] [--real-only|--live]`

## Fixed countdown (2026-12-31)
The countdown 3, 2, 1 shows each number for a fixed 2 seconds (6 seconds in total), with a soft click on each number, whatever the song tempo or playback speed. The song starts right after "1". This applies to Play, Demo, Replay, restarting a paused countdown, sections and section loops. Resuming after a pause in the middle of a song still continues without a countdown.

Check: `node tests/verify-fixed-countdown.mjs <url> [--shots DIR] [--prefix NAME]`

## Notes fall from the top (2026-12-31)
During the countdown, the notes already fall on a visual clock that runs before the start of the song, so the first notes enter from the very top of the highway and the first note lands on its beat. This applies to Play, Demo, Replay, sections and loops. If the fall takes longer than the countdown (slow playback speeds or a long view window), the notes start falling before "3"; the countdown itself stays at 2 seconds per number.

Check: `node tests/verify-notes-from-top.mjs <url> [--shots DIR] [--prefix NAME] [--quick]`

## Song list and hand choice (2026-12-31)
The « Plus de chansons » / "More songs" hint was removed from the song list.
A large three-way choice « Main gauche / Deux mains / Main droite » (Left hand / Both hands / Right hand) is shown in the header of the song list, on the home screen, and in a panel above the keyboard before a song starts and while it is paused. It disappears during playback and the countdown. The choice is saved separately for Pascal and Camille (b2b-hands, b2b-hands:camille) and stays in sync with the existing hand controls and the saved setting.

Check: node tests/verify-hands-hint.mjs <url> [--shots DIR] [--prefix NAME]

## Compact hand choice in the bottom bar (2026-12-31)

Before playing and while paused, the hand choice is a compact pill in the middle of the bottom control bar, to the left of Play/Demo. Each of the three labeled buttons is at least 44 px tall and changes the hands in one tap. In full-screen mode it appears below the keyboard. The larger choices in the song list and on the home screen are unchanged.

Check: node tests/verify-hands-panel.mjs <url> [--shots DIR] [--prefix NAME]

## Service worker updates (2026-12-31)

The service worker is now frontend/src/sw.ts (vite-plugin-pwa injectManifest). It keeps the Workbox precache format.

- Navigations are network-first (HTTP cache bypassed). A cached index.html is only used if the bundles it references belong to the current build.
- If a new service worker would precache an index.html from another build (stale CDN copy), it tries a cache-busted fetch. If that is still stale, the install fails and the previous consistent service worker stays in control, so the page is never blank.
- The page checks for updates on load and when it becomes visible again.
- When a new service worker takes over, the page reloads once automatically. If a song is playing or counting down, it waits until the song stops or pauses, and shows a small toast « Nouvelle version — Recharger » / "New version — Reload".
- Pages still on the previous service worker are reloaded once by the new service worker when it activates.
- Piano samples are kept in a runtime cache (piano-samples) for offline play. Songs stay precached.

Check: node tests/verify-sw-update.mjs <fromDir> <toDir> [--saved] [--library] [--stale-index] [--shots DIR] [--label NAME]
