# Skip Safe

**Know exactly how many classes you can skip — and still stay at or above 75%.**

An offline-first, exception-based attendance risk calculator built as a Progressive Web App (PWA) for BIT Mesra students (IMSc Mathematics & Computing, Semester IX, MO-2026). Mark only what you skip, not what you attend. Built with vanilla HTML5, CSS3, and JavaScript — no framework, no build step, zero JS dependencies.

**[Launch Live App →](https://m3hul-raj.github.io/skip-safe/)**

![Version](https://img.shields.io/badge/version-1.0.9-00599C?style=flat-square)
![PWA Ready](https://img.shields.io/badge/PWA-ready-00C853?style=flat-square)
![Stack](https://img.shields.io/badge/stack-vanilla%20JS-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
[![License: MIT](https://img.shields.io/badge/license-MIT-20232A?style=flat-square)](LICENSE)

> **Note on dates:** The MO-2026 semester ran **Jul 27 – Nov 12, 2026**. When opened outside those dates, the app displays the nearest in-semester day of classes with a status notice instead of an empty screen.

<p align="center">
  <img src="https://github.com/user-attachments/assets/095c57bc-64e2-4900-82b5-0e49957059b5" width="280" alt="Skip Safe Dashboard view showing subject attendance percentages and skips remaining" />
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="https://github.com/user-attachments/assets/2b1c08ba-2ce1-4697-a410-bd3eac5f46db" width="280" alt="Skip Safe custom 42-cell date picker overlay over the Today view" />
</p>

---

## Features

| Feature | Description |
|---------|-------------|
| **Dark Theme** | Pure-black (`#000000`) AMOLED-friendly dark theme with centered layout on desktop. |
| **Skips Remaining** | Per-subject skip budget updated immediately on every change. |
| **Today View** | Scheduled and extra classes for any date with color-coded risk indicators (Safe, Warning, Danger) and quick Skip / Undo actions. |
| **Dashboard** | All subjects sorted by risk level and skips left, plus semester progress bar. |
| **Interactive History** | Tap any class dot in the subject detail sheet to inspect date/status and mark absent, cancel, undo, or remove extra classes. |
| **Custom Date Picker** | Fixed 42-cell calendar grid (no height shift across months) for jumping to any date from the Today header or adding extra classes within semester bounds. |
| **Day Off / Holidays** | Pre-loaded official academic holidays plus custom day-off toggles that auto-adjust calculations. |
| **Haptic Feedback** | Optional 15 ms vibration tap via `navigator.vibrate` on navigation and status changes (Android browsers; silent no-op on iOS and desktop). |
| **Export / Import** | Backup attendance state to JSON and restore on another device, with schema and key-format validation on load and import. |
| **Offline-first (PWA)** | Installable Progressive Web App with network-first caching for app files (with offline navigation fallback) and cache-first caching for fonts. |

---

## How It Works

Skip Safe uses an **exception-based model**: every scheduled class is assumed attended unless you explicitly mark it as skipped. For each subject:

1. **Total classes held (`H`)** = In-semester scheduled classes through today − cancelled − holidays + extra classes *(today's classes are included in held)*.
2. **Classes attended (`A`)** = Held − skipped.
3. **Remaining classes (`R`)** = In-semester scheduled classes from tomorrow through semester end − cancelled − holidays + extra classes.
4. **Must attend** = `max(0, ceil(THRESHOLD × (H + R) − A))` — minimum remaining classes needed to finish at or above `THRESHOLD`.
5. **Skips left** = `max(0, R − must attend − future classes already marked skipped)`.

If you mark more future skips than your budget allows while recovery is still possible (`must attend <= R`), the detail view distinguishes that over-budget warning from true mathematical impossibility (`must attend > R`).

---

## Run Locally & Test

No build step or package installation is required. Serve the repository root with any static HTTP server:

```bash
git clone https://github.com/M3hul-raj/skip-safe.git
cd skip-safe

# Option 1: Python 3
python -m http.server 8000

# Option 2: Node
npx serve .
```

Then open `http://localhost:8000` (opening `index.html` directly over `file://` skips Web App Manifest and Service Worker support).

> **Service worker on localhost:** [app.js](app.js) intentionally unregisters any service worker on `localhost` and `127.0.0.1` so edits aren't masked by stale caches during development. To test offline caching, serve over HTTPS (e.g., GitHub Pages).

### Tests

Zero-dependency unit tests using Node's built-in test runner (Node 18+):

```bash
node --test
```

---

## Install as a Mobile App (iOS / Android)

Skip Safe is a PWA — no App Store or Google Play install required:

1. Open [m3hul-raj.github.io/skip-safe](https://m3hul-raj.github.io/skip-safe/) in **Safari (iOS)** or **Chrome (Android)**.
2. Tap **Share** (iOS) or **⋮ menu** (Android).
3. Select **Add to Home Screen**.

---

## Tech Stack

- **Frontend:** Vanilla HTML5, CSS3, and JavaScript (no framework, zero npm/JS dependencies)
- **Styling:** Custom mobile-first CSS with responsive centering on desktop (`max-width: 560px`)
- **Fonts:** [Inter](https://fonts.google.com/specimen/Inter) and [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) loaded via Google Fonts
- **PWA:** `manifest.json` (v1.0.9) + Service Worker (`sw.js`) with network-first caching for app assets and offline fallback
- **Storage:** Client-side `localStorage` with key-format validation on load and backup import; no backend server
- **Tests:** Node.js built-in `node:test` runner (`tests/app.test.js`)
- **Deployment:** GitHub Pages (auto-deploy on push to `main`)

---

## Project Structure

```text
skip-safe/
├── index.html            # Single-page app shell
├── styles.css            # Design system (dark theme, layout, animations)
├── app.js                # State, validation, calculation engine, rendering, date picker
├── manifest.json         # PWA manifest
├── sw.js                 # Service worker (offline caching)
├── icon-180.png          # Apple touch icon (180×180)
├── icon-192.png          # Standard PWA icon (192×192)
├── icon-512.png          # Standard PWA icon (512×512)
├── icon-maskable-512.png # Adaptive maskable icon (512×512)
├── tests/
│   └── app.test.js       # Zero-dependency Node unit tests
├── LICENSE               # MIT license
├── .gitignore            # Git ignore rules
└── README.md             # Documentation
```

---

## Semester Configuration

The timetable is hardcoded for **BIT Mesra IMSc Maths & Computing — Semester IX (MO-2026)**:

- **Semester:** Jul 27, 2026 – Nov 12, 2026
- **Threshold Bounds:** `< 70%` (Danger), `70–74.9%` (Warning), `>= 75%` (Safe) — derived from `THRESHOLD` (warning band sits 5 percentage points below `THRESHOLD`).
- **Holidays:** Pre-configured official academic calendar holidays (e.g., Pantheon Fest, Durga Puja).

To adapt this for another semester or course, fork the repository and edit the constants at the top of [app.js](app.js):

- `SEMESTER_START` / `SEMESTER_END` — Date range (`YYYY-MM-DD`)
- `THRESHOLD` — Minimum attendance fraction (e.g., `0.75`)
- `SUBJECTS` — Subject definitions
- `TIMETABLE` — Weekly schedule
- `PRESET_HOLIDAYS` — Official holidays

---

## Privacy & Data

- **100% Local State:** All attendance data stays in your browser's `localStorage`; there is no backend server.
- **No Analytics:** No tracking scripts, cookies, or telemetry. Note that the app requests `Inter` and `JetBrains Mono` font files from Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`) on first load.
- **Data loss risk:** Nothing is backed up automatically. Clearing your browser's site data, uninstalling the browser app, or wiping your phone permanently deletes your attendance history with no recovery option. Removing the home-screen shortcut does not delete browser storage, but clearing the browser does.
- **Export regularly:** Use **Export backup** periodically as a real backup habit, not just when switching devices.

---

## License

[MIT](LICENSE)
