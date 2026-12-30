<p align="center">
  <a href="https://github.com/gigliof/bach-to-basics">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark-mode.png">
      <img alt="Bach to Basics" src="docs/logo.png" width="340">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://github.com/gigliof/bach-to-basics/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/gigliof/bach-to-basics/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/gigliof/bach-to-basics/blob/main/LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-7c3aed"></a>
  <a href="https://github.com/gigliof/bach-to-basics/issues"><img alt="Issues" src="https://img.shields.io/github/issues/gigliof/bach-to-basics"></a>
  <a href="https://ko-fi.com/gigliof"><img alt="Support on Ko-fi" src="https://img.shields.io/badge/support-ko--fi-FF5E5B?logo=ko-fi&logoColor=white"></a>
</p>

A piano practice app that runs in your browser. Open a **MIDI file**, a **MusicXML score**, a **PDF or photo of sheet music**, or an **audio recording**, and practise it with falling notes, an 88-key piano and the sheet music, all in sync. Connect a MIDI keyboard to play along, and use the practice tools (loops, wait mode, speed trainer, Test Mode) to learn the piece.

[![Bach to Basics demo](docs/demo.gif)](https://raw.githubusercontent.com/gigliof/bach-to-basics/main/docs/demo.gif)

| Sheet music, colour by pitch                                                                                                                                           | All views, dark theme                                                                                                                            | Fingering and live accuracy                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [![Sheet music, colour by pitch and note names](docs/screenshot-sheet.jpg)](https://raw.githubusercontent.com/gigliof/bach-to-basics/main/docs/screenshot-sheet.jpg)   | [![All views in the dark theme](docs/screenshot-all.jpg)](https://raw.githubusercontent.com/gigliof/bach-to-basics/main/docs/screenshot-all.jpg) | [![Falling notes with fingering and live accuracy](docs/screenshot-notes.jpg)](https://raw.githubusercontent.com/gigliof/bach-to-basics/main/docs/screenshot-notes.jpg) |
| **Transposed, with annotations**                                                                                                                                       | **Test Mode**                                                                                                                                    | **Crop a photo before reading it**                                                                                                                                      |
| [![Transposed sheet music with annotations](docs/screenshot-annotate.jpg)](https://raw.githubusercontent.com/gigliof/bach-to-basics/main/docs/screenshot-annotate.jpg) | [![Test Mode results](docs/screenshot-test.jpg)](https://raw.githubusercontent.com/gigliof/bach-to-basics/main/docs/screenshot-test.jpg)         | [![Cropping a photo of sheet music](docs/screenshot-crop.jpg)](https://raw.githubusercontent.com/gigliof/bach-to-basics/main/docs/screenshot-crop.jpg)                  |

## Features

### Open almost anything

- **MIDI** (`.mid`), **MusicXML** (`.musicxml`, `.xml`, `.mxl`) and **ABC** (`.abc`). You can also paste ABC or MusicXML text anywhere in the app.
- **PDF, photo or screenshot of sheet music** (`.pdf`, `.png`, `.jpg`, `.tiff`, iPhone / iPad `.heic`), read by [Audiveris](https://github.com/Audiveris/audiveris). Before a photo is read you can crop it to just the piece, and on the iPad you can take one with the camera. Afterwards the **original** can be shown next to the sheet music, to spot what the reading got wrong.
- **Audio recordings** (`.mp3`, `.wav`, `.m4a`, `.ogg`, `.flac`, `.aac`), turned into notes by [Basic Pitch](https://github.com/spotify/basic-pitch).
- Drag and drop anywhere, or use **Import**; or open the demo piece from the start screen.
- **Library**: every piece you import is kept on your device, with its fingering edits, annotations and practice settings (key, tempo, loop). Each card shows the first bars of the sheet music and an estimated level from 1 to 5. Search, sort (by level too), favourites, rename and delete; **Make it easier** turns a song into a simpler copy (the melody in the right hand, a bass note or a simple chord on the beat or the bar in the left, no wide stretches, no ornaments) and shows the level it will have; the start screen offers the songs you practised last, and importing a piece that's already there opens your copy.

> **Conversions aren't perfect.** Reading printed music (OMR), rebuilding notation from MIDI and detecting notes in audio all lose detail. Photos work best flat, sharp, well lit and in black and white; audio works best with solo piano. A **MusicXML** file gives the cleanest sheet music.

### Four views

- **Falling notes** in hand colours, with measure numbers, beat lines, pedal bands and hit effects.
- **Sheet music** with a cursor that follows playback, optional **note names** on the noteheads and **chord names** above the staff.
- **88-key piano** that lights up what's playing and what you play; tap or drag across it to play.
- **All**: the three together.

Light and dark themes, five colour themes (or your own), and **Colour by pitch** (each note name its own colour, as in MuseScore) on the sheet, or on the falling notes and keys too. **Focus mode** (F) hides everything but the music, full screen.

### Practice

- **Wait mode**: stops until you play the right notes, for either or both hands; optionally only counts notes you hold.
- **Test Mode**: play the piece (or a loop) once and get a score with correct, missed and wrong notes per hand, and your best score per song. **Live accuracy** shows a running score while you play along.
- **A/B loop** and a **speed trainer** that speeds up on each pass.
- **Countdown before every song** (3, 2, 1, Go!), **metronome**, **tempo** 25–200%, **transpose** ±6 semitones (the sheet music and every export follow the new key), **volume per hand**.
- **Stats**: days in a row, minutes per day, a practice calendar and your most practised songs. Time counts while a song plays and while you play with it paused, and stays on your device.
- **Fingering**: generated with [pianoplayer](https://github.com/marcomusy/pianoplayer) when the score has none, kept when it has. Fingers show on the keys ahead of time and on the falling notes. Change any finger by tapping a note with the Pencil or right-clicking it, and revert your edits.

### Sheet music on the iPad

- **Apple Pencil**: hover a note to see its name and light up its key, tap it to set its finger, tap two bars to loop them.
- **Annotations** (**Draw** in the bottom bar): pen and highlighter, music stamps (dynamics, hairpins, accents, fermata, pedal, fingers), text, and shapes. They follow their bar in every view and are saved with the song. Works with the mouse too.

### Sound, MIDI and export

- **Five instruments** (grand piano, bright piano, electric piano, harpsichord, honky-tonk), sampled via [smplr](https://github.com/danigb/smplr). The file's **sustain pedal** is played as on a piano.
- **MIDI keyboards** over USB or Bluetooth, with a pedal light and automatic reconnection.
- **MIDI auto-select** (Piano Hero 37, Dec 29, 2026): on start and whenever a device is plugged in or unplugged, the app connects a real input by itself. It skips "Midi Through", virtual and rtpMIDI ports, and prefers a "Digital Keyboard" / Yamaha / PSS port (the PSS-A50 shows up as "Digital Keyboard MIDI 1" on Linux, after "Midi Through Port-0"). Before, it only reconnected a device chosen earlier, so the button stayed on "No MIDI device". A device chosen by hand in the menu is remembered (id and name) and reused while it is there; if it is gone, the app picks automatically again. When the browser blocks MIDI, the message says to allow it in Brave at `brave://settings/content/midiDevices` and reload (French and English). Checks: `frontend/src/__tests__/MidiAutoSelect.test.ts` (unit) and `node tests/verify-midi-autoselect.mjs [url]` (Playwright, fake Web MIDI).
- **Note stickers on the keys** (Piano Hero 37, Dec 29, 2026): the 37 on-screen keys show the same coloured note stickers as Pascal's Yamaha PSS-A50 set (Amazon B08337LTJ7). Each sticker sits at the bottom of its key, rounded, with a small shadow, and shows only the big letter (Pascal: « les gros caractères seulement »): C D E F G A B on white keys, the sharp only (C#, D#, F#, G#, A#) on black keys, the same in French and English, no solfège and no octave number. Letter colours sampled with PIL from the product sheet photo `images/stickers-5.jpg` in `/workspace/guides/piano-autocollants-pss-a50/` (median of the most saturated half of each big letter's pixels): C red `#d30815`, D purple `#8e5393`, E orange `#df8216`, F green `#17ed1b`, G blue `#0503de`, A turquoise `#18f3f0`, B dark green `#099545`. The real black-key stickers are black with white text, so black keys get a dark rounded sticker (`#1c1c1c`, thin light edge) with a white sharp. While stickers are shown, the plain key labels (C2, C3...) are hidden so they do not overlap; they come back when stickers are off. Settings > Beginner helpers > « Autocollants » / "Stickers" turns them off or on (on by default, saved with the settings). Checks: `frontend/src/__tests__/KeyStickers.test.ts` and `node tests/verify-stickers.mjs [url]`. QA fixes (Dec 29, 2026): on phone landscape (S20 FE, 915x412) the keyboard was 72 px tall but its container ends at the top of the playback bar, so the bottom ~11 px of the keys was hidden under the bar, including the bottom of the white-key stickers (about half the letter when a key is pressed). The phone-landscape cap is now 56 px, so the keyboard ends at the bar and every sticker stays visible, idle and pressed. White-key letters keep the sampled colours and get a thin outline in a darker shade of the same hue (`stickerOutline`, colour x 0.38) so A, F, E and B read clearly. Sharps on black keys are larger (about 13 px font at 915x412, was 9 px). `tests/verify-stickers.mjs` now checks that every sticker, idle and pressed, stays above the playback bar and inside the visible keyboard.
- **Export** to MIDI, MusicXML, PDF (needs LilyPond), MP3 or WAV (played with the instrument you chose, at the same level whatever the instrument). **Print** the sheet music as it is on screen, with your annotations, or save it as a PDF from the print dialog, no LilyPond needed.
- **Installable** as an app (PWA) and usable offline once loaded. **Clear all data** erases everything the app keeps on the device.
- **Private**: your songs, edits and scores stay on your device. Files are only sent to the app's own backend to be converted, and nothing is collected.

## Getting started

### Docker (easiest)

```bash
docker compose up
open http://localhost:5173
```

Stop with `Ctrl+C`. To require an API key, copy `.env.example` to `.env` and set `BACKEND_API_KEY`.

### Native (for development)

Needs **Node.js 22+** with **pnpm**, and **Python 3.11 or 3.12**.

```bash
pnpm install
pnpm backend:setup      # creates backend/.venv with the core dependencies
pnpm dev                # frontend on :5173, backend on :8000, with hot reload
```

### iPad or another device on your network

```bash
pnpm preview:lan        # production build, lighter; best for practising
pnpm dev:lan            # the dev server instead, with hot reload
```

Open `http://<your-computer's-IP>:5173` on the other device (on macOS, `ipconfig getifaddr en0` prints the IP). The backend stays private to your computer.

Safari and Chrome on iPad don't support Web MIDI. For a MIDI keyboard on the iPad, open the app in **MIDIWeb Browser** or **Web MIDI Browser** (App Store) and pair the piano from there.

### Optional extras

The app works without these; each one only enables its own feature. Restart the backend after installing.

| Feature              | Needs                                                                       | How                                                                                                                                                                                     |
| -------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PDF and photo import | [Audiveris](https://github.com/Audiveris/audiveris/releases) + Java 17+     | macOS: install the `.dmg` (found in `/Applications`). Linux: install the `.deb` (`audiveris` on `PATH`). Docker: `WITH_AUDIVERIS=true` in `.env`                                        |
| PDF export           | [LilyPond](https://lilypond.org/)                                           | macOS `brew install lilypond`, Linux `sudo apt install lilypond`, Docker: `WITH_LILYPOND=true` in `.env`                                                                                |
| Audio import         | [Basic Pitch](https://github.com/spotify/basic-pitch) (TensorFlow, ~500 MB) | `pip install -r backend/requirements-transcribe.txt` in the backend venv. On macOS it needs Python **3.11** exactly. Docker: `WITH_TRANSCRIBE=true` and `PYTHON_VERSION=3.11` in `.env` |

## Browser support

Any modern browser runs the app. A **MIDI keyboard** needs Web MIDI: Chrome, Edge, Brave or Arc on a computer, or MIDIWeb / Web MIDI Browser on the iPad. Safari and Firefox don't support it; the on-screen piano still works there.

## Hosting it publicly

Web MIDI needs **HTTPS** outside `localhost`. Before exposing the backend, set:

- **`BACKEND_API_KEY`**: a long random value; requests must send `X-API-Key`.
- **`REQUIRE_AUTH=1`**: refuse to start without that key.
- **`ALLOWED_ORIGINS`**: your exact frontend URL, not `*`.

Otherwise the expensive endpoints (OMR, audio transcription, PDF rendering) are open to anyone.

All backend settings are environment variables (copy `.env.example` to `.env`):

| Variable                   | Default                 | What it does                                              |
| -------------------------- | ----------------------- | --------------------------------------------------------- |
| `ALLOWED_ORIGINS`          | `http://localhost:5173` | Allowed CORS origins, comma-separated                     |
| `BACKEND_API_KEY`          | _(unset = open)_        | Require `X-API-Key: <value>` on every request             |
| `REQUIRE_AUTH`             | _(unset)_               | `1` refuses to start without `BACKEND_API_KEY`            |
| `RATE_LIMIT_PER_MIN`       | `60`                    | Requests per IP per minute (`0` disables)                 |
| `HEAVY_RATE_LIMIT_PER_MIN` | `10`                    | Same, for the expensive `/omr/` and `/youtube/` endpoints |
| `TRUSTED_PROXY_IPS`        | _(unset)_               | Reverse proxies whose `X-Forwarded-For` is trusted        |
| `MUSIC21_TIMEOUT_S`        | `60`                    | Time limit for MIDI ⇄ MusicXML conversion                 |
| `AUDIVERIS_TIMEOUT_S`      | `120`                   | Time limit for reading a PDF or photo                     |

## Troubleshooting

<details>
<summary><strong>No sheet music after opening a MIDI file</strong></summary>

The sheet is made on the backend. Check that it's running (`curl http://localhost:8000/health`) and look at its terminal for `music21` errors. Very dense scores can need a higher `MUSIC21_TIMEOUT_S`.

</details>

<details>
<summary><strong>No sound</strong></summary>

The first click or tap starts the audio. If it stays silent, look in the browser console for errors loading samples from `smpldsnds.github.io` or `gleitz.github.io`; some networks block them.

</details>

<details>
<summary><strong>"OMR engine is not available"</strong></summary>

Audiveris isn't installed where the backend looks (`/Applications/Audiveris.app`, `audiveris` on `PATH`, or `backend/bin/audiveris.jar`), or Java 17+ is missing. See [Optional extras](#optional-extras).

</details>

<details>
<summary><strong>Docker build fails on the frontend</strong></summary>

The frontend image builds from the repository root so it can read `pnpm-workspace.yaml` and `shared/`. If you moved those, update `build.context` in `docker-compose.yml`.

</details>

## How it's built

| Layer          | Technology                                              |
| -------------- | ------------------------------------------------------- |
| Frontend       | React 19, TypeScript, Vite, Tailwind CSS, Zustand       |
| Rendering      | PixiJS 8 (falling notes, piano), alphaTab (sheet music) |
| Audio and MIDI | Tone.js, smplr, Web Audio, WebMidi.js                   |
| Backend        | FastAPI, music21, Audiveris (optional)                  |

```
frontend/src/   components (FallingNotes, PianoKeyboard, SheetMusic, Transport),
                engine (sync, audio), store, utils, views, workers
backend/        routers (omr, transcribe, export, fingering, youtube) and services
shared/         TypeScript types used by both
```

Piano Hero 37 key stickers, second QA pass (2026-12-29): the keyboard height is now limited to the space really visible above the playback bar (parent column height), and the falling-notes pane no longer keeps a 200 px minimum that pushed the keyboard under the bar on short landscape phones such as 851x393. A pressed black key keeps its sharp sticker where it sat at rest, so it no longer covers the neighbouring white stickers. `tests/verify-stickers.mjs` sweeps short landscape viewports (heights 340-430), idle and pressed.

Piano Hero 37 livelier score (Dec 29, 2026): "+points" popups rise from the hit key in that key's sticker colour (pooled elements), grade words Parfait ! / Super ! / Bien / Raté (Perfect! / Great! / Good / Miss) under the score HUD, score roll-up, gentle combo-break feedback, quiet score sounds, and an end tally that counts up and lists hits per grade. `tests/verify-scoring.mjs` checks it.

Piano Hero 37 two new songs (Dec 29, 2026): "He's a Pirate" (Pirates of the Caribbean theme, Klaus Badelt & Hans Zimmer), #14, D minor, 108 BPM, 51 s, and "The NeverEnding Story" (Limahl & Giorgio Moroder), #15, A minor, 84 BPM, 46 s. Both are short beginner (very easy) arrangements written by hand for the 37 keys, melody in the right hand and one bass note per bar in the left, every note within C2-C5. They sit at the end of the very easy group, so songs 14-37 are now numbered 16-39 (39 songs). `tests/verify-songs-pirate-neverending.mjs` checks them.

Piano Hero 37 song fixes after QA (Dec 29, 2026): "He's a Pirate" now opens with the main theme hook (A3 C4 D4 D4, D4 E4 F4 F4, F4 G4 E4 E4, D4 C4 D4), 108 BPM, 53 s; "The NeverEnding Story" now opens with the verse "Turn around, look at what you see" (E4 G3 G3, C4 D4 E4 F4 G4 ...) and then the chorus "never ending story, ah-ah-ah", 96 BPM, 40 s. Both stay hand-written, beginner-easy, within C2-C5. `frontend/src/__tests__/SongHooks.test.ts` compares the first melody intervals with reference interval lists stored with their source URLs. On the song cards the two composer names are shortened to "Badelt & Zimmer" and "Limahl & Moroder" (full credit kept in the song data and the sheet). The song selector button is wider (max 190 -> 226 px) so "15. The NeverEnding Story" is no longer cut.

## Contributing

Bug reports, ideas and pull requests are welcome: open an [issue](https://github.com/gigliof/bach-to-basics/issues), and see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Third-party components keep their own licenses; see [NOTICE](NOTICE). alphaTab is MPL-2.0 (fine as long as its own files aren't modified), and Audiveris is AGPL-3.0 and not bundled: you install it separately.

Piano Hero 37 song levels (Dec 29, 2026): the two beginner songs are replaced in place, and each now has a second level. #14 "He's a Pirate" and #15 "The NeverEnding Story" are the Très facile versions (ids `hes-a-pirate-v2` and `neverending-story-v2`, so a best score saved under the old ids `hes-a-pirate` and `neverending-story` is not shown). The old files `hes-a-pirate.*` and `neverending-story.*` are removed. #16 "He's a Pirate (Facile)" and #17 "The NeverEnding Story (Facile)" are the next level, difficulty Facile, at the start of the easy group, so each pair stays close in "Toutes" while the list stays grouped by difficulty. The two levels of one song are not side by side, because #15 sits between #14 and #16. All four stay within C2-C5, right-hand melody and one left-hand bass note per bar, hand-written.

References used for the openings (intervals only, no copied MIDI or sheet):

- He's a Pirate, Très facile: PACIL, "Pirates of the Caribbean | EASY to EXPERT but...", https://youtu.be/Kym0uCaHTvU, Level 1 EASY 0:00-0:12. Opening A3 C4 D4 D4, D4 E4 F4 F4, F4 G4 E4 E4, D4 C4 D4.
- He's a Pirate, Facile: same video, Level 2 AMATEUR 0:12-0:22. Same hook with eighth-note pickups, then the rising phrase toward Bb4. Hard and Expert ignored. Pietschmann https://youtu.be/2aBtDz87UK0 kept only as a melody check.
- The NeverEnding Story, Très facile: Piano Tutorial Easy, "Never Ending Story - EASY Piano Tutorial - Stranger Things", https://youtu.be/-5fw0STTDKo, labeled falling notes from about 0:09 to 0:25, audio pitch as a check. Verse E4 G3 G3, C4 D4 E4 F4 G4, then the chorus G4 G4 G4 G4 Ab4.
- The NeverEnding Story, Facile: RG PIANO, "Neverending Story Theme Song | Piano Cover", https://youtu.be/i5LUaWb58j0. Same verse and chorus, more eighth notes. That cover is a fuller arrangement, so the Facile version stays simplified.

`frontend/src/__tests__/SongHooks.test.ts` stores those URLs and timestamps with the interval lists. The song list has 41 songs.

Piano Hero 37 intermediate levels (Dec 29, 2026): follow-up adds #31 "He's a Pirate (Intermédiaire)" and #32 "The NeverEnding Story (Intermédiaire)", difficulty Intermédiaire, at the start of the intermediate group. Six entries total for the two songs. Pirate Intermédiaire follows PACIL Level 3 INTERMEDIATE 0:22-0:31 (https://youtu.be/Kym0uCaHTvU): the hook and rising phrase, with octave doubling below the right-hand melody and octave left-hand roots, still within C2-C5. Hard and Expert are not used. Pietschmann https://youtu.be/2aBtDz87UK0 stays a melody check. NeverEnding Intermédiaire follows the fuller RG PIANO cover (https://youtu.be/i5LUaWb58j0, about 0:20-0:45), right-hand melody with eighth notes and a left-hand broken chord per beat. The list has 43 songs.

Intermediate fixes (Dec 29, 2026): He's a Pirate (Intermédiaire) no longer has overlapping notes of the same pitch between the hands; conflicting upper left-hand octaves were removed. The NeverEnding Story (Intermédiaire) now has a fuller right-hand melody and a left-hand broken chord on each beat (root, fifth, octave or third, fifth), ending on a held root and fifth. The overlap check covers both MIDI and MusicXML in frontend/src/**tests**/SongOverlaps.test.ts.

Countdown (Dec 30, 2026): every start, replay and section loop shows a visible countdown — 3, 2, 1, then "Go!" (French: « Partez ! ») — in Play, Demo, practice, one-hand, two-hand and section modes. Each beat lasts one beat at the song's tempo and playback speed, limited to 400–1000 ms. The song clock and scoring begin on "Go!". Resuming after pausing mid-song continues without a countdown; pausing during a countdown starts the countdown again. The soft countdown click (864 Hz; 1153.3 Hz on Go, tuned to A=432) is on by default and can be turned off in Settings → Countdown click (saved). Reduced motion shows the same countdown without animation. This replaces the former advanced count-in bars option. Browser check: `node tests/verify-countdown.mjs [url] [--shots DIR]`.

Crisp falling-note letters (Dec 30, 2026): phone-sized note areas keep the device's full pixel ratio. Letters are larger when the note has room (up to 16 px, previously 12 px), use a thinner solid outline without the blurred drop shadow, and are aligned to device pixels. Browser check: `node tests/verify-crisp-letters.mjs [url] --prefix after [--shots DIR] [--perf]`.

Slow-frame fixes (Dec 30, 2026): the end tally and saved score are created when the transport signals the natural end of a song, even if no recent animation frame was drawn. Key presses (on-screen piano, computer keyboard and MIDI) are judged using the continuous transport clock at the input event's timestamp. On large screens, the note canvas is limited to 1.5 million pixels and lowers its resolution if frames stay slow. On short landscape screens, a sheet heading that would be covered by the song selector moves to the left. Tests: `frontend/src/__tests__/SlowFrames.test.ts` and `node tests/verify-slow-frames.mjs [url] [--shots DIR] [--cpu4]`.

P3 fixes (Dec 30, 2026): a key press is now credited to the oldest unplayed note of the same pitch still within ±320 ms, so late presses on fast repeated notes no longer take the next note (`frontend/src/__tests__/RepeatedNotes.test.ts`). Leveled song titles store a level key and show it in the current language: (Easy) / (Intermediate) in English, (Facile) / (Intermédiaire) in French; titles saved in the other language are still recognized. Long titles in the in-game song selector wrap onto two lines, and scrolling a song card into view keeps its composer line below the sticky filter bar. The French MIDI button and the MIDI-unsupported dialog are fully translated. Browser check: node tests/verify-p3-2026-12-30.mjs [url] [--shots DIR].

## Eternia (piano solo) (Dec 30, 2026)

New song, separate from Eternia #1 (unchanged). Intermediate arrangement of Eternia from Masters of the Universe (2026), music by Daniel Pemberton, piano solo arrangement by rmxmusicprojects, for this personal game. The music is copyrighted.

- #50 `eternia-piano-solo`: Intermédiaire / Intermediate — page 1 of the sheet (21 bars, 4/4), both hands, about 48 s.

The sheet is marked quarter note = 130. This version plays at 104, with the same proportions between notes, to make the two-handed chords easier on a phone. The arrangement is transposed down a perfect fourth (A minor to E minor). Bars 17–21 are folded by an octave where notes would still fall outside C2–C5. The rest of the sheet (pages 2–4) is not included.

Simplified bars: tied notes across bars 1–2, 3–4, 5–6, 7–8, 9–10, 11–12, 19–20 and 21 (continuing to page 2) are sustained or released without being written as ties. Bar 8 shortens the left-hand pickup to one eighth note. Bars 9–21 reduce repeated eighth and sixteenth notes, inner sustained voices and left-hand octaves, mostly to quarter notes, with at most four notes sounding together. The right hand plays a full chord at the start of each bar, then the melody with one chord tone.

Only an Intermediate version was added; Easy and Very Easy versions would need a separate arrangement.

There are 50 built-in songs. Browser check: `node tests/verify-songs-eternia-solo.mjs [url] [--shots DIR] [--only 915x412-fr]`.

## The Lord of the Rings — The Shire (Dec 30, 2026)

Three short, simplified, hand-written arrangements of Howard Shore's Shire theme for this personal game, in C major (4/4), within C2–C5. The music is copyrighted.

- #17 `lotr-the-shire`: Très facile / Very Easy — right-hand melody, one left-hand bass note per bar.
- #34 `lotr-the-shire-facile`: Facile / Easy — fuller melody with dotted rhythm, simple left-hand roots.
- #49 `lotr-the-shire-intermediaire`: Intermédiaire / Intermediate — both hands with a left-hand broken-chord pattern, at most four notes held together.

Reference: Patrik Pietschmann, https://youtu.be/yuboWIBPDvk (The Shire Theme from about 0:02). This video is a listening reference only. The arrangement was written from the well-known melody; no MIDI or sheet music was copied. There are 49 built-in songs. Browser check: `node tests/verify-songs-lotr.mjs [url] [--shots DIR] [--only 915x412-fr] [--song lotr-the-shire]`.

## Carol of the Bells (Dec 30, 2026)

Three hand-written arrangements of Mykola Leontovych's « Shchedryk », in G minor (3/4), within C2–C5:

- #16 `carol-of-the-bells`: Très facile / Very Easy — right-hand ostinato and melody, one left-hand bass note per bar.
- #32 `carol-of-the-bells-facile`: Facile / Easy — quarter, two eighths, quarter ostinato, descending and rising counter-melodies.
- #46 `carol-of-the-bells-intermediaire`: Intermédiaire / Intermediate — left-hand chord patterns and left-hand ostinato, at most four notes held together.

Reference: Rousseau, https://youtu.be/Z3bNAvaQihA (opening ostinato from about 0:05). This video is a listening reference only; no MIDI or sheet music was copied. There are 46 built-in songs. Browser check: `node tests/verify-songs-carol.mjs [url] [--shots DIR] [--only 915x412-fr]`.

Livelier play background (Dec 30, 2026): on the play screen, soft colour fields drift slowly behind the falling notes and a light pulse follows the song beat. A hit adds a small glow in that note's sticker colour (at most 18 particles). The effect grows gently with the combo multiplier (x2, x3, x4) and eases back after a miss. Every 8 hits in a streak that ends on a perfect adds a short stage-light sweep. A darker band keeps the centre lane low-contrast so the notes and letters stay readable. The layer uses CSS transforms and opacity only, and pauses when the tab is hidden. Reduced motion keeps it still. Settings → « Arrière-plan animé » / "Animated background" turns it off (on by default, saved). Browser check: `node tests/verify-background.mjs [url] [--shots DIR] [--prefix before|after] [--perf]`.

## Online version (GitHub Pages) has no backend

Builds made with `PAGES_BASE` set (the GitHub Pages builds) define `VITE_STATIC_HOSTING=1`. In that mode the app never calls `/api`, because static hosting answers those requests with HTTP 405.

- MusicXML import: the notes and falling notes are made in the browser (alphaTab).
- MIDI import: the sheet music is drawn in the browser from the MIDI notes (plain grand staff).
- MusicXML export with Transpose on: the transposition is done in the browser.
- PDF or photo of sheet music, audio recordings (MP3, WAV...), ABC files, PDF export, MP3 export and automatic finger numbers need the server. They show a short message instead, for example "Importing a PDF or photo of sheet music isn't available in the online version. The built-in songs and MIDI / MusicXML files work." Use Export > Print to save the sheet as PDF, and Export > WAV audio instead of MP3.
- Error messages no longer start with "Error:".

Check: `node tests/verify-no-api-405.mjs <url>` (phone size, fresh profile, service workers allowed and blocked, `--portrait` for the PDF/photo path at 412x915). It fails on any non-GET request to the site, any 4xx/5xx response, a raw "Error:"/405 toast, or a console error.

## Song picker at launch

Every launch (first visit, reload, installed PWA) opens the **Songs** (**Chansons**) window. Choose a song to open it, or close the window to go to the normal play view. MIDI auto-select keeps running in the background.

Check: `node tests/verify-start-song-picker.mjs <url> [--shots DIR]`

## Static sky and French photo cropping (Dec 30, 2026)

Turning off **Animated background** also stops the sky behind the notes and leaves it visible as a still image. The photo crop dialog is fully translated to French.

Check: node tests/verify-static-sky-crop-fr.mjs <url> [--shots DIR] [--only sky|crop]

## Sheet music credits

The sheet shows the composer and, when the MusicXML names one, the arranger as "Arrangement : …" in French or "Arrangement: …" in English. Eternia (piano solo): Daniel Pemberton, arrangement by rmxmusicprojects.
Check: node tests/verify-sheet-credits.mjs <url> [--shots DIR] (1340x800 French, 1366x768 English). The no-API test closes the launch song picker before importing files.
