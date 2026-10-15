# NOIR — Final Report

Personal university + project dashboard. Persian RTL PWA. No backend, no auth, no cloud.

---

## 1. Implemented features

### Home / Dashboard
- Persian current date (Jalali, ICU-validated)
- Greeting + NOIR identity
- Incomplete-tasks-due-today count (headline)
- Nearest upcoming deadline
- Today's task list (overdue + today)
- **بدون مهلت** section — incomplete tasks with no deadline, so they are never unreachable
- Compact upcoming-deadlines list
- Completed-tasks section
- Primary quick-add CTA
- Complete / reopen from the dashboard
- Graceful empty states everywhere — no fabricated tasks or statistics

### University
- Create course (title required; instructor / note optional)
- Edit course
- Delete course with explicit confirmation that explains tasks are **detached, not deleted**
- View tasks for a course
- Create a task from a course context (courseId pre-linked)
- No timetable / attendance / grades / semesters

### Projects
- Create project (title required; description / deadline optional)
- Edit project
- Delete project with explicit confirmation that explains tasks are **detached, not deleted**
- View tasks for a project
- Create a task from a project context (projectId pre-linked)
- Progress from completed / total
- **No tasks → neutral empty state** (`کاری ثبت نشده`), never claims completion

### Focus (Pomodoro)
- 25 min focus / 5 min break
- Start / pause / resume / reset / skip
- Clear mode indication (Focus vs Short Break)
- Optional link to course / project / task
- Visible countdown
- **Drift-free**: countdown derived from an absolute `endsAt` epoch timestamp, not per-tick accumulation
- Persisted to `noir.focus.v1` so it recovers across navigation and app reopen
- In-app completion message + next action when a session ends while the app is active
- Does **not** claim background running or iOS notifications
- **Focus Garden** — a plant that grows live with the focus interval (seed → sprout → stem → leaves → bud → full bloom), driven deterministically by `progress`, plus a garden row of one mini-flower per completed session. Purely inline SVG + CSS, no assets; respects `prefers-reduced-motion`; the plant is at the exact stage the timer has reached even after the app is backgrounded and reopened.
- **Milestone rewards (گنجینهٔ تمرکز)** — collectible special plants/flowers unlock at 10, 15, 25 and 50 *genuinely completed* focus sessions (گل طلایی، شکوفهٔ بنفش، درختچهٔ تمرکز، باغ زرین). Unlocks are a pure function of the persisted session count (`unlockedRewards`), so they are idempotent, deterministic, monotonic and survive restarts with no extra persistence or migration. Only earned rewards render — no empty locked placeholders — and a one-line Persian hint shows progress toward the next milestone (<b>N جلسه تا …</b>) or a completion message once all are unlocked. The 8-flower row and `+N` overflow are unchanged.
- **Completion integrity** — `skipFocusState` replaces the old behaviour where skipping an interval counted as a completed session. Skipping (running or idle) no longer increments `completedFocusSessions` or writes a `FocusSessionRecord`; only an interval that genuinely reaches its end is counted. `completedFocusSessions` therefore reflects real work, which the milestone rewards depend on.

### Growth labels
- The `growthStage` boundaries were aligned to the `plantReveals` reveal windows (stem 0.05, leaves 0.40, bud 0.64, bloom 0.84), so the on-screen stage label switches exactly when the matching visual appears; the previous 0.84/0.85 mismatch was removed. Pacing is unchanged.

### Tasks (shared model + shared form)
- Fields: `id`, `title` (required), optional `description`, optional `deadline`, `priority` (low/medium/high), `status`, optional `courseId`, optional `projectId`, `createdAt`, `updatedAt`
- Create / edit / delete / complete / reopen
- Persian validation error messages
- Sorting: overdue incomplete → today → upcoming deadlines → no deadlines → completed
- Confirmation for destructive ops
- Deadline stored as local `YYYY-MM-DD` (`DateValue`) — never `new Date('YYYY-MM-DD')`, so no UTC off-by-one
- Jalali display via a small dependency-free integer algorithm, cross-checked against ICU

### Persistence
- Typed data-access layer (`src/lib/storage/`) — no scattered `localStorage` calls
- Schema version + field-by-field validation + `repairLinks` referential integrity
- Survive malformed / inaccessible storage without crashing
- No writes on every render
- First-timer default is empty — no personal example records
- No claims of backup or sync
- Destructive "clear all data" requires confirmation

### PWA
- Valid manifest: name NOIR, short name NOIR, theme/bg `#0A0E0B`, lang `fa`, dir `rtl`, standalone
- Icons: 192×192, 512×512, maskable-512, apple-touch-icon-180 — all real, original assets in `public/icons/`
- Viewport-fit + safe-area insets
- Restrained dark loading splash (no white flash)
- Service worker via `vite-plugin-pwa` generateSW: precaches the app shell (HTML/JS/CSS/fonts/icons), `navigateFallback: index.html`, no runtime API caching (there is no backend)
- Updates do not discard LocalStorage data

### Mobile / a11y
- Designed and tested at 375–430 CSS px
- No horizontal overflow
- ≥44×44 touch targets
- Safe-area padding above the home indicator
- Scrollable bottom sheets, body scroll lock, focus trap, Escape to close
- Semantic HTML, accessible names on icon-only buttons, visible focus
- `prefers-reduced-motion` respected
- No hover-only functionality

### Localization
- `<html lang="fa" dir="rtl">`
- Persian UI with selected English terminology (Dashboard, University, Projects, Focus, Tasks, Priority, Deadline)
- Persian calendar for all date display
- Eastern Arabic numerals in the Persian UI; Latin/numeric spans for English fragments

---

## 2. Final project structure

```
NOIR/
├── index.html
├── package.json
├── tsconfig.json / tsconfig.app.json / tsconfig.node.json
├── vite.config.ts
├── FINAL_REPORT.md
├── public/
│   ├── icons/
│   │   ├── apple-touch-icon-167.png
│   │   ├── apple-touch-icon-180.png
│   │   ├── favicon-32.png
│   │   ├── favicon.svg
│   │   ├── icon-192.png
│   │   ├── icon-512.png
│   │   ├── icon.svg
│   │   └── maskable-512.png
│   └── manifest.webmanifest
├── scripts/
│   ├── check-jalali.mjs
│   ├── generate-icons.mjs
│   ├── test.mjs
│   ├── test-register.mjs
│   └── test-resolve.mjs
└── src/
    ├── main.tsx
    ├── vite-env.d.ts
    ├── app/
    │   ├── AppShell.tsx / AppShell.module.css
    │   └── BottomNav.tsx / BottomNav.module.css
    ├── components/
    │   ├── Button, Card, ConfirmDialog, EmptyState, Field
    │   ├── Icon, IconButton, PriorityBadge, Progress
    │   ├── Sheet, TaskRow, Toast
    │   └── (each with .module.css)
    ├── features/
    │   ├── dashboard/   Dashboard.tsx / .module.css
    │   ├── focus/       Focus.tsx / focusStore.ts / Growth.tsx / Growth.module.css / .module.css
    │   ├── projects/    Projects.tsx / ProjectForm.tsx / .module.css
    │   ├── settings/    useDataClear.ts
    │   ├── tasks/       TaskForm.tsx / .module.css
    │   └── university/  University.tsx / CourseForm.tsx / .module.css
    ├── lib/
    │   ├── models.ts
    │   ├── growth.ts
    │   ├── dates/       index.ts, jalali.ts
    │   ├── storage/     appDataStore.ts, safeStorage.ts, validation.ts
    │   └── tasks/       taskLogic.ts
    └── styles/
        ├── base.css
        └── tokens.css
```

---

## 3. Exact commands

```bash
# Install
npm install

# Dev server (http://localhost:5173)
npm run dev

# Typecheck only
npm run typecheck

# Unit tests (Node 26 native TS + node:test)
npm test

# Production build → dist/
npm run build

# Preview the production build (http://localhost:4173)
npm run preview

# Regenerate PWA icons from the SVG source (requires sharp)
npm run icons
```

---

## 4. Build / typecheck / test results

| Command | Result |
|---|---|
| `npm run typecheck` | **Pass** — exit 0, no errors |
| `npm run build` | **Pass** — `✓ built in 1.87s`, PWA generated |
| `npm test` | **58 / 58 pass** (0 fail, 0 skip) — includes growth/reward + skip-integrity tests |
| Production precache | 29 entries / 728.83 KiB |
| `dist/` size | 1.2 MB total |

Build output highlights:
- `dist/index.html`
- `dist/manifest.webmanifest`
- `dist/sw.js` + `dist/workbox-*.js`
- `dist/assets/index-*.js` (297 kB / 91 kB gzip)
- `dist/assets/index-*.css` (44.6 kB / 8.2 kB gzip)
- `dist/assets/*.woff2` (Vazirmatn arabic+latin, Inter latin — subset-scoped)
- `dist/icons/*`

---

## 5. Remaining limitations / unverified behavior

**Honest caveats:**

1. **Focus timer is not a background timer.** The countdown is derived from an absolute `endsAt` timestamp, so it is correct after the app is backgrounded and reopened. However, on iOS Safari the web app can be suspended, so no completion event fires while suspended. This is by design and matches the spec. No notification permission is requested.

2. **No unit tests for React components.** The 58 tests cover pure logic (Jalali conversion, DateValue parsing, task sorting/selection, project progress, storage validation, growth/reward derivation, and focus-skip integrity). UI behavior was verified manually in a real browser at 375 px, not with component tests.

3. **Jalali conversion is validated for 1900–2100.** The integer algorithm is correct across that range (verified day-by-day for 60 years against ICU). Years outside that window are not guaranteed.

4. **No cloud sync / backup.** All data lives in LocalStorage on the current device/browser. Clearing browser data, using a private window, or switching browsers will lose it. The UI states this explicitly.

5. **iOS PWA install** requires HTTPS. A local `http://localhost` URL cannot be installed as a home-screen PWA on iOS. The service worker works on localhost for development, but installation requires a real HTTPS origin.

6. **Service worker update flow.** With `registerType: 'autoUpdate'`, a new deploy replaces the SW and claims clients on the next navigation. There is no in-app "new version available" toast — the user just gets the new shell on the next load. LocalStorage is untouched.

7. **Minor Persian copy** ("کار باز امروز نیست" is slightly awkward; University has a redundant identical ternary). Cosmetic only, not a functional issue.

8. **No drag-and-drop, recurrence, subtasks, calendar sync, or advanced filters** — explicitly out of scope per the spec.

---

## 6. Deploy + iPhone PWA install

### Deploy (HTTPS required)

Any static host works. Examples:

**Netlify**
```bash
npm run build
# drag-and-drop dist/ into https://app.netlify.com/drop
# or:
npx netlify-cli deploy --dir=dist --prod
```

**Vercel**
```bash
npm i -g vercel
npm run build
vercel --prod
```

**GitHub Pages**
```bash
npm run build
# push dist/ to a gh-pages branch, or use the actions/upload-pages-artifact action
```

**Any nginx / Apache**
```bash
npm run build
# copy dist/ to the web root; ensure the server:
#  - serves index.html for unknown paths (SPA fallback)
#  - serves sw.js with Cache-Control: no-cache
#  - serves assets/ with long-lived cache headers
#  - is behind HTTPS
```

The app has no API routes, no server functions, and no environment variables. `dist/` is fully static.

### Install on iPhone

1. Deploy `dist/` to an HTTPS origin.
2. Open the URL in **Safari** on the iPhone.
3. Tap the **Share** button (square with up-arrow).
4. Scroll down and tap **Add to Home Screen**.
5. Name it NOIR, tap **Add**.
6. The icon appears on the home screen; tapping it opens the app in standalone mode (no browser chrome).

**Notes:**
- Must be Safari (Chrome on iOS uses WebKit underneath but the Add to Home Screen flow is Safari-first).
- Must be HTTPS — `http://` will not offer install.
- Once installed, the app works fully offline (service worker precaches the shell; LocalStorage holds the data).
- iOS will suspend the web app when backgrounded; the Focus timer recovers its correct remaining time on reopen, but will not fire a completion notification while suspended.

---

## 7. Files / assets needing manual setup

**Nothing is missing.** All required assets are committed:

| Asset | Path | Status |
|---|---|---|
| App icon 192×192 | `public/icons/icon-192.png` | Present, original |
| App icon 512×512 | `public/icons/icon-512.png` | Present, original |
| Maskable 512×512 | `public/icons/maskable-512.png` | Present, original |
| Apple touch icon 180 | `public/icons/apple-touch-icon-180.png` | Present, original |
| Apple touch icon 167 | `public/icons/apple-touch-icon-167.png` | Present, original |
| Favicon SVG | `public/icons/favicon.svg` | Present, original |
| Favicon PNG 32 | `public/icons/favicon-32.png` | Present, original |
| Icon SVG source | `public/icons/icon.svg` | Present, original |
| Mask SVG | `public/icons/mask.svg` | Present, original |
| Vazirmatn (arabic + latin subsets) | `@fontsource/vazirmatn` | Bundled via npm |
| Inter (latin subset) | `@fontsource/inter` | Bundled via npm |

Fonts are **bundled locally** via `@fontsource` — no external font CDN request at runtime.

To regenerate icons from `icon.svg`:
```bash
npm run icons   # requires sharp, already in devDependencies
```

**No API keys, no environment variables, no external services, no manual asset drops.**
