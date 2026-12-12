# PlantCare (working name) — project guide for Claude Code

> Read this file fully before every task. It is the source of truth for scope, architecture and rules.
> "PlantCare" is a placeholder name; keep it in one place (`app.json` name + `src/config/app.ts`) so it is easy to rename.

## 1. What we are building

A **web app (installable PWA, used mainly on iPhone via Safari → Add to Home Screen) that keeps houseplants alive for people who are lazy and know little about plants.**
The original user wants to look after an orchid but has killed most plants from lack of knowledge.
The app covers **all common houseplants**, not only orchids.

Core promise: **"Take a photo, get one simple task a day."**

Three non‑negotiables:
1. **All user data stays on the device.** No accounts, no backend, no analytics. Photos never leave the phone. The only network traffic is static files: the app itself (Vercel), the recognition model (Hugging Face CDN) and its runtime, all cached after first use. Never send user data anywhere. **One opt-in exception (decided 2026-12-06):** with *Pl@ntNet* recognition switched on (Settings, or "Use Pl@ntNet" on Add plant), the photo of a new plant is sent through our Vercel function `api/identify.js` to Pl@ntNet. Second opt-in exception: with *Smart answers* on (Settings → Chat assistant, or "Turn on" in Ask), chat questions plus a text summary of the user's plants go through `api/chat.js` to Google Gemini (free tier; Google may use free-tier content to improve its products). Pet-safety questions are never sent. Third opt-in exception (decided 2026-12-12): with *Weather* on (Calendar → Weather → "Use my location"), the location rounded to ~10 km is sent straight from the phone to Open-Meteo (free, no key, CORS) for a 7-day forecast; no plant data. Nothing else ever leaves the device.
2. **AI runs on-device.** Plant identification, photo health checks and the chat assistant all run locally.
3. **Minimum effort for the user.** One daily reminder, one tap to mark tasks done, the app does the thinking.

A clickable prototype of every screen exists (Claude Design canvas). Match its flows and feel; this file describes them in text.

## 2. Development environment (important)

- Development happens on **Windows 11**. There is **no Mac**: Xcode, `xcodebuild` and the iOS Simulator are not available locally.
- **Free accounts only** (decided 2026-12-06): no paid Apple Developer Program. So the app ships as a **web app on Vercel** (decided 2026-12-06), shared by link; users add it to their Home Screen.
- Web is the primary target. The same code still runs in **Expo Go** for quick native checks; platform-specific code uses `.web.ts` files or `Platform.OS`.
- Day-to-day web testing: `npx expo start --web`, or `npx expo export --platform web` and serve `dist/` with the COOP/COEP headers from `vercel.json`. On the iPhone, open the Vercel URL in Safari.
- SQLite on web needs cross-origin isolation: `Cross-Origin-Embedder-Policy: require-corp` (not `credentialless`, which Safari lacks) + `Cross-Origin-Opener-Policy: same-origin`, set in `metro.config.js` (dev) and `vercel.json` (prod). Any cross-origin resource must be CORS-enabled.
- On web only one tab can hold the database; `src/app/_layout.tsx` retries opening and then asks the user to close other tabs.
- Claude Code cannot see the phone. At the end of each step, give the developer a short **"check on your iPhone"** list.
- Expo SDK is **58**. Expo APIs change every SDK: check the versioned docs (`https://docs.expo.dev/versions/v58.0.0/`) or the package's `.d.ts` files instead of trusting memory.
- Install packages with `npx expo install <pkg>` (picks SDK-compatible versions), never plain `npm install <pkg>`.

### Checks to run after every meaningful change (all work on Windows)
```
npx tsc --noEmit        # type check
npx expo lint           # lint
npm test                # jest-expo unit tests
npx expo-doctor         # dependency/SDK compatibility (run after adding packages)
```
Fix every error and warning you introduce before moving on.

## 3. Tech stack (fixed — ask before changing)

| Area | Choice |
|---|---|
| Framework | **Expo** (React Native) with **TypeScript** (strict). Use the SDK version that the App Store version of Expo Go supports. |
| Navigation | **Expo Router** (file-based), JS bottom tabs (`Tabs`) |
| State | React hooks + **Zustand** for app state; data lives in SQLite |
| Persistence | **expo-sqlite** (WebAssembly + OPFS on web) with a small typed repository layer and versioned migrations (`PRAGMA user_version`) |
| Photos | Web: live back-camera preview in the guided camera via `getUserMedia` (`src/components/liveCamera.web.ts`), falling back to **expo-image-picker** (the iPhone camera sheet) when blocked; stored shrunk to 1280 px in **IndexedDB** (`photoStore.web.ts`). Native: **expo-camera** + **expo-file-system**. DB stores file names only. **expo-image** for display. |
| Reminders | Web: a repeating Calendar event (static `.ics` files in `public/reminders/`, one per `DIGEST_TIMES`). Native: **expo-notifications** local digest. |
| Backup | Export/import one `.plantbackup` JSON file (photos embedded as base64) via **expo-sharing** + **expo-document-picker**. Not a zip, to avoid an extra package. |
| Care knowledge | Bundled `careBook.json` + a TypeScript rules engine |
| Plant ID (online, opt-in) | **Pl@ntNet API v2** via `api/identify.js` (Vercel function; key in env `PLANTNET_API_KEY`, never in the app; same-origin only; 4 MB max; 404 = no plant). Free: 500/day. Results map to the care book through each species' `latin` names (species > genus > family) in `src/services/ai/plantnet.ts`. Falls back to CLIP when offline/unconfigured/over quota. |
| Plant ID (on-phone) | Zero-shot **CLIP** (`Xenova/clip-vit-base-patch32`, q8) via **@huggingface/transformers** in a module Web Worker (`public/plant-id/worker.js`). Text embeddings per species are precomputed (`npm run plant-embeddings` → `public/plant-id/embeddings.json`). The runtime is copied into `public/plant-id/vendor/` on install (not committed). Tested: ~8/14 right first, ~13/14 in top 3. |
| Plant-or-not | Same CLIP pass compares 'plant' vs ~35 everyday prompts; < 45% plant = rejected. Tested: 78/78 everyday photos rejected, 14/14 houseplants accepted. |
| Symptoms | Hybrid. Photo (CLIP, one-to-one vs "healthy", ≥ 95%): pests, leaf spots/mildew only (what it detects reliably). Quick one-tap questions (`src/services/care/checkInQuestions.ts`): yellow leaves, drooping, brown tips, soil, roots. Both feed `evaluateHealth`. No mock health analysis anywhere. |
| Chat assistant (online, opt-in) | **Google Gemini** free tier via `api/chat.js` (Interactions API `POST /v1beta/interactions`, header `Api-Revision: 2026-05-20`, models `gemini-3.8-flash` then `gemini-3.5-flash-lite`, key in env `GEMINI_API_KEY`, optional `GEMINI_MODEL`). Safety rules live in the server's system instruction. The app sends the question, last 8 messages and FACTS built by `src/services/assistant/smartChat.ts` (care guide + the user's plants). Pet questions bypass the AI. Any error falls back to the rule-based answer with a note. |
| Chat assistant (built-in) | Rule-based (`src/services/assistant/rulesAssistant.ts`): keyword intents (pets, symptoms, water, light, repot, feed, today, status, settings, add) answered from the care book + the user's plants, schedule, care log and check-ins, with action buttons. Pet answers come only from the care book and end with the vet line. Messages saved in `chat_messages`. Optional later: an on-device small LLM (WebGPU) layered on top, never for pet-safety facts. |
| Motion | **react-native-reanimated** (already a dependency; use `.get()`/`.set()` on shared values, the React Compiler lint requires it). Shared helpers in `src/components/motion.tsx`. |
| Tests | **jest-expo** + **@testing-library/react-native** |

Allowed packages are the ones above plus their required peers. **Ask before adding anything else.**

## 4. Folder structure

Routes live in `src/app/` (Expo Router's default when a `src/` folder exists). The `@/` import alias points to `src/`.

```
src/
  app/                         Expo Router routes (only routes in here)
    _layout.tsx                root: DB init, onboarding gate, theme
    onboarding/                welcome, how-it-works, permissions, ready
    (tabs)/_layout.tsx         Today · Garden · Calendar · Ask · Settings (check-in has no button)
    (tabs)/index.tsx           Today
    (tabs)/garden.tsx
    (tabs)/calendar.tsx        Calendar | Weather sub-tabs
    (tabs)/check-in.tsx        pick a plant
    (tabs)/ask.tsx
    (tabs)/settings.tsx
    plant/[id].tsx             plant detail
    check-in/[plantId].tsx     guided camera → analyzing → result
    add-plant.tsx              camera → identify → confirm
  config/                      app name, constants
  theme/                       tokens (light/dark), typography, spacing
  components/                  StatusPill, TaskRow, PlantCard, Chip, PrimaryButton, ...
  db/                          schema, migrations, repositories
  services/
    photos/  scheduling/  notifications/  backup/  care/  weather/
    ai/                        interfaces + mock / tflite / foundation-models implementations
  store/                       Zustand stores
  data/                        careBook.json, sampleData.json
assets/plants/                 plant illustrations (SVG)
public/                        served as-is: index.html template (PWA tags), manifest, icons, reminders/*.ics, plant-id/ (worker, embeddings)
scripts/                       build-plant-embeddings.mjs, copy-plant-id-runtime.mjs
vercel.json                    build, headers (COOP/COEP), SPA rewrite
co-located *.test.ts           unit tests (never inside src/app/)
```

## 5. Data model (SQLite tables)

- **plants**: id, nickname, species_key (→ careBook), location, status (`healthy|watch|attention`), photo_file, added_at, water_interval_days, next_water_date, recovered (0/1), archived (0/1)
- **check_ins**: id, plant_id, date, plant_photo_file, root_photo_file, result_status, title, body, confidence (0–1), symptom_tags (JSON), follow_up_answer
- **care_tasks**: id, plant_id, kind (`water|plan_step|feed|rotate`), title, step_index, due_date, done_at
- **plan_steps**: id, plant_id, ord, text, done
- **care_log**: id, plant_id, date, text (auto-created when tasks are completed or check-ins saved)
- **chat_messages**: id, date, role (`user|assistant`), text, plant_context, action (JSON)
- **settings** (key/value): onboarding_done, camera_allowed, notifications_allowed, digest_time, care_days (JSON weekdays), check_in_cadence (`weekly|every3days|daily`), vacation_until, online_recognition, smart_chat, appearance (`system|light|dark`), weather_location (`{lat, lon}` rounded, or null = weather off)

Transactions: always `inTransaction(db, fn)` from `src/db/transaction.ts`, never `db.withTransactionAsync` (lint enforces it). It queues transactions so quick taps can't overlap; never nest one inside another.

Dates: day-level fields (`next_water_date`, `due_date`, `vacation_until`) are local day keys `YYYY-MM-DD`; event times (`added_at`, check-in/log `date`, `done_at`) are local timestamps `YYYY-MM-DDTHH:mm:ss` (no zone, from `toLocalStamp`), so the first 10 characters are the local day key.

`careBook.json` entry per species: key, commonName, scientificName, category (`tropical|succulent|herb|fern|flowering|orchid`), waterIntervalDays, waterText, lightText, petSafety (`safe|mild|toxic`), petText, notes. Plus `looksLike` (short visual description used for on-phone recognition) and `latin` (scientific names Pl@ntNet may return; include old names, e.g. Sansevieria/Dracaena trifasciata). 24 species now. **After adding or editing species, run `npm run plant-embeddings`** (a test fails otherwise). Category defaults cover unknown species.

## 6. Screens and flows (match the prototype)

Bottom tabs: **Today · Garden · Calendar · Ask · Settings** (5 max; Settings uses the gear icon). The Check-in picker is a tab route without a button, opened from Today's Check-in tile, "Photo check-ins due" and plant pages. Today is the default tab.

1. **Onboarding** (first launch only): Welcome ("Keep your plants alive, even when you forget", buttons *Get started* / *Explore with sample plants*) → How it works (3 steps) → Permissions (Camera, Notifications + reminder time chips) → Add first plant (camera, *Skip* allowed) → Care plan ready (water schedule, reminder, first check-in) → Today.
   *Explore with sample plants* loads `sampleData.json` (6 plants with history) for demos.
2. **Today**: date header, summary ("3 tasks left · about 2 min"), tasks grouped by action (*Water*, *Plan steps*), tap the circle to toggle done (writes to the care log), **Mark all done**, a *Photo check-in due* card, empty state when there are no plants, vacation-mode banner.
3. **Garden**: count + "need attention" summary, cross-plant insight card, filter chips (All / Needs attention), adaptive grid of plant cards (photo, name, species, status pill, next task), *Add* button.
4. **Plant detail**: back to Garden, horizontal **plant switcher** (avatars), photo, name + status, latest AI finding with confidence, care plan steps, care schedule (next water, next photo check-in), *Take photos* and *Ask the AI* buttons, photo timeline (per check-in, colored by status), care basics (light, water, pets), care log.
5. **Check-in**: pick a plant → guided camera (photo 1: whole plant, photo 2: roots or soil; progress dots) → analyzing (`AnalyzingScreen`: the photo with a sweeping scan line, corner brackets, points lighting up and a step checklist; shown at least 2.4 s; also used while Add plant identifies) → result (status, confidence, title, explanation, optional follow-up question chips that adjust confidence, numbered steps) → *Add steps to Today* or *Done*; *Retake photos*.
6. **Add plant**: camera → identifying → "Is this your plant?" (AI match + confidence, *Show the next match*, light chips, drainage chips) → *Create care plan* → Garden (or Care plan ready during onboarding).
7. **Ask** (chat): full screen with a back arrow, no nav bar (the tab bar hides on Ask and while the keyboard is up). Context chips (All plants + each plant), greeting, message bubbles, assistant messages may carry an action button (*Open Today*, *Check Aloe vera*, *Open Settings*, *Add a plant*), suggestion chips, text input + send, typing indicator, keyboard-avoiding layout.
8. **Calendar** tab (also Today's Calendar tile and Overview link), with a *Calendar | Weather* segmented control. Calendar: month grid with markers per day (small colored icons: blue drop = water, purple camera = check-in, green check = done), tap a day to list each plant's care (one row per plant, Overdue tag) or, for past days, what was logged. Future days come from `projectCare` in `src/services/care/calendar.ts` (same rules as Today: intervals, care-day snapping, check-in cadence by status). *Add to iPhone Calendar* (web) builds an `.ics` on the phone for the next 8 weeks (one event per care day at the digest time, alert at start) and hands it to Safari; nothing is uploaded. It is a copy, so re-add after the schedule changes (shown as "Sync to iPhone Calendar" under the month grid). Weather (`src/components/WeatherPanel.tsx`, `src/services/weather/weather.ts`): opt-in card, then current conditions, up to 4 plain indoor-plant tips from the next 3 days (heat, cold, dry air, grey days, strong sun), 7-day list, Open-Meteo attribution and *Turn off weather*. °F for US locales.
9. **Settings**: care days (multi-select weekdays), photo check-in cadence, daily digest time, vacation mode, privacy note ("Stored only on this iPhone"), export / import backup, start over.

## 7. Core logic rules

- **Check-in cadence**: healthy plants follow the setting (default weekly); `watch` plants are due again in 2 days; `attention` plants are due daily until a healthy result. A check-in can always be started manually.
- **Care days**: watering tasks snap to the chosen care days within a safe tolerance per category (succulents may slip later; herbs and ferns may not).
- **Notifications**: one daily digest at the chosen time, only on days with tasks ("3 plants need water today"); none during vacation mode; never one per plant. Reschedule whenever tasks or settings change.
- **Health result flow**: symptom tags from the photos + species care profile + recent care log → `careRulesEngine` → status, explanation, plan steps. When all plan steps are done, the next check-in can return "Recovering well".
- **Confidence**: always shown; below a threshold, ask one follow-up question instead of guessing.
- **Pet safety** answers come only from `careBook.json`; toxic answers end with "If your pet ate some, call your vet."
- Put all date/scheduling logic in pure functions with unit tests (inject "now").

## 8. AI layer (interfaces first, real models later)

```ts
interface PlantIdentifier { identify(photo: string): Promise<SpeciesMatch[]>; prepare(onProgress?): Promise<void>; real: boolean } // photo = stored file name
interface HealthAnalyzer  { analyze(plantPhoto: string, rootPhoto?: string): Promise<SymptomTag[]> }
interface CareAssistant   { reply(message: string, ctx: AssistantContext): Promise<AssistantReply> }
```
- `src/services/ai/identifier.web.ts` (CLIP worker) vs `identifier.ts` (mock, Expo Go, `real: false`). The UI never shows mock results as findings: in Expo Go add-plant goes straight to the list and check-ins use the questions only.
- One worker call returns `{ isPlant, plantScore, matches, symptoms }`.
- Add-plant shows the top 3 matches + "choose from list"; below 30% it says it is unsure.
- Better accuracy later: train a houseplant classifier (Colab, transfer learning, TF.js) and swap it in behind the same interface.
- The app must work fully when recognition fails or is still downloading (fall back to the list).

## 9. Design system: plain and clean (decided 2026-12-12, replaces the glass and game looks)

Simple, clean, flat UI: plain background, white (or dark grey) cards with hairline borders, one calm green accent, large system type. No gradients, glows, blur or decorative backdrops. Light and dark.

- **Colors** live in `src/theme/palettes.ts` (one palette, `light` + `dark`). Settings → Appearance: System / Light / Dark (`appearance` setting); `useIsDark()` / `useColors()` in `src/theme`. Never hard-code hex in screens.
- Tokens: background, surface, `glass`/`glassStrong`/`glassBorder` (flat card fill and border; names kept from the glass look), `shadow` (floating things only), border, text, textSecondary, brand (calm green; text and icons on it use `onBrand`), `brandSoft`, `brandText`, `header` (+ `onHeader`, `onHeaderSecondary`), ai (+ Soft/Text, `onAi`), watch/attention/water (Text + Soft).
- `palettes.test.ts` checks every text/background pair at 4.5:1 in light and dark (glass is checked as `surface`). Add pairs when you put text on a new color.
- `glass(c, strong?)` = flat card: surface fill + 1px border; `strong` adds a light shadow (tab bar, sheets, toasts). `Backdrop` is just the plain background color; `Screen` includes it.
- Type: Apple system font (SF Pro on iPhone). Large title 30/36 bold, title 20/26 semibold, headline 16/22 semibold, body 16/23, caption 13/18 (size/line height); page blocks 24 apart; respect font scaling.
- Navigation: floating glass pill of round icon buttons (`src/app/(tabs)/_layout.tsx`, custom `tabBar`), centred above the home indicator; compact: 44pt buttons with 4px spacing (52pt tall); the active tab is a solid green circle. Tab pages pad the bottom by `TAB_BAR_SPACE` so content scrolls clear. Content width is capped at 640px on wide screens.
- Today (dashboard): date eyebrow + greeting title + one-line summary, round add button; KPI card (plants, need care, tasks done + progress); quick-action tiles; Today's tasks; check-ins due; Overview charts (plant health segment bar, watering next 7 days, care activity last 7 days). Charts are plain Views in `src/components/charts.tsx` (single series, tap/hover a bar to read its value, every bar has a spoken label); numbers come from `src/services/care/insights.ts`.
- Headers: `Screen` takes `eyebrow` (small uppercase line above), `title`, `subtitle` (one line below). `SectionTitle` takes an optional `caption` and `action` link.
- Shapes: `radius` tokens only: cards 14, tiles/buttons/chips/inputs/images 10, status tags 6; circles only for icon buttons, avatars and checks; round 44pt icon buttons, `StatTile` for numbers (icon top-right, value, label). Touch targets ≥ 44pt. Use safe-area insets.
- Splash (`SplashIntro`): app-icon mark settles in with the leaf turning into place, name and tagline rise, a thin loading line slides until the DB is ready, then a fade with slight grow.
- Motion (subtle): pages fade and rise on focus (`useFocusEntrance`), blocks fade in staggered (`PopIn`), presses scale (`Bouncy`), task checks pop, progress fills smoothly. Everything honors Reduce Motion.
- Icons: `@expo/vector-icons` (Ionicons), outline style, filled for the active tab. App icons: `public/icon-*.png`, `public/apple-touch-icon.png`. No emoji in the UI.

## 10. Rules for Claude Code

- Work in small steps; stop at the end of each with a summary and a "check on your iPhone" list.
- Run the checks in §2 after each meaningful change.
- No network code that sends user data, no analytics, accounts or remote config.
- Accessibility: every control has an `accessibilityLabel`/role; status is never shown by color alone.
- Keep screens thin; logic lives in `src/services` with unit tests.
- Commit after each completed step with a clear message.
- If something here is unclear or conflicts with Expo/iOS reality, ask instead of guessing.

## 11. Roadmap

- **Phase 1 – Foundation**: scaffold Expo + TypeScript + Expo Router, theme + components, SQLite schema/migrations/repositories, careBook + sample data loading, tab bar, Today, Garden, Plant detail (sample data), Settings shell. Unit tests for scheduling helpers.
- **Phase 2 – Daily loop**: task generation, toggle / mark all done, care log, care days, notification digest, vacation mode, onboarding flow, empty states.
- **Phase 3 – Camera & check-ins (mock AI)**: guided camera, photo storage, Add plant flow, check-in flow, results, plan steps to Today, timeline, cadence rules.
- **Phase 4 – On-device vision**: *deferred* (needs a paid account for a dev build). Low-confidence follow-ups are done; mocks in `src/services/ai/index.ts` are the swap point.
- **Phase 5 – Ask**: rule-based assistant done (context chips, saved chat, suggestions, action buttons, "Ask about it" on plant pages).
- **Phase 6 – Polish**: backup export/import, dark mode pass, accessibility audit done. Still open: app icon and splash art. TestFlight needs a paid account.

Status (2026-12-06): Phases 1–3 and 6 done; moved to web (PWA on Vercel) with real plant recognition via CLIP. Open: deploy, test on iPhone Safari, real health check.
