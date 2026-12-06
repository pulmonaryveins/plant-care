# PlantCare (working name) — project guide for Claude Code

> Read this file fully before every task. It is the source of truth for scope, architecture and rules.
> "PlantCare" is a placeholder name; keep it in one place (`app.json` name + `src/config/app.ts`) so it is easy to rename.

## 1. What we are building

An **iPhone app that keeps houseplants alive for people who are lazy and know little about plants.**
The original user wants to look after an orchid but has killed most plants from lack of knowledge.
The app covers **all common houseplants**, not only orchids.

Core promise: **"Take a photo, get one simple task a day."**

Three non‑negotiables:
1. **All user data stays on the device.** No accounts, no backend, no analytics, no network calls at runtime. Photos never leave the phone. (EAS is only used to *build* the app, never to store user data.)
2. **AI runs on-device.** Plant identification, photo health checks and the chat assistant all run locally.
3. **Minimum effort for the user.** One daily notification, one tap to mark tasks done, the app does the thinking.

A clickable prototype of every screen exists (Claude Design canvas). Match its flows and feel; this file describes them in text.

## 2. Development environment (important)

- Development happens on **Windows 11**. There is **no Mac**: Xcode, `xcodebuild` and the iOS Simulator are not available locally.
- Day-to-day testing: `npx expo start` → open in **Expo Go** on the developer's iPhone (same Wi-Fi, or `npx expo start --tunnel`).
- **Free accounts only** (decided 2026-12-06): no paid Apple Developer Program, so no EAS device builds and no TestFlight. Everything must run inside **Expo Go**. Do not add native modules that Expo Go lacks.
- The developer must be signed in to the same Expo account in Expo Go and the CLI (`npx expo login`).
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
| Navigation | **Expo Router** (file-based), native bottom tabs (`expo-router/native-tabs`) |
| State | React hooks + **Zustand** for app state; data lives in SQLite |
| Persistence | **expo-sqlite** with a small typed repository layer and versioned migrations (`PRAGMA user_version`) |
| Photos | **expo-camera** (guided capture), **expo-image-picker** fallback, **expo-file-system** (files in the app's document directory; DB stores file names only), **expo-image** for display (also renders the SVG illustrations) |
| Notifications | **expo-notifications**, local scheduled notifications only |
| Backup | Export/import one `.plantbackup` JSON file (photos embedded as base64) via **expo-sharing** + **expo-document-picker**. Not a zip, to avoid an extra package. |
| Care knowledge | Bundled `careBook.json` + a TypeScript rules engine |
| Plant ID & symptoms (Phase 4) | On-device image models via **react-native-fast-tflite** (TensorFlow Lite / LiteRT), trained separately in Google Colab. Requires an EAS development build. |
| Chat assistant (Phase 5) | Rule-based assistant first; then Apple **Foundation Models** through Expo's **expo-ai** package (check its current docs before using). Requires an EAS development build. |
| Tests | **jest-expo** + **@testing-library/react-native** |

Allowed packages are the ones above plus their required peers. **Ask before adding anything else.** During Phases 1–3 only use packages that run inside **Expo Go**; check before installing.

## 4. Folder structure

Routes live in `src/app/` (Expo Router's default when a `src/` folder exists). The `@/` import alias points to `src/`.

```
src/
  app/                         Expo Router routes (only routes in here)
    _layout.tsx                root: DB init, onboarding gate, theme
    onboarding/                welcome, how-it-works, permissions, ready
    (tabs)/_layout.tsx         Today · Garden · Check-in · Ask · Settings
    (tabs)/index.tsx           Today
    (tabs)/garden.tsx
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
    photos/  scheduling/  notifications/  backup/  care/
    ai/                        interfaces + mock / tflite / foundation-models implementations
  store/                       Zustand stores
  data/                        careBook.json, sampleData.json
assets/plants/                 plant illustrations (SVG)
co-located *.test.ts           unit tests (never inside src/app/)
```

## 5. Data model (SQLite tables)

- **plants**: id, nickname, species_key (→ careBook), location, status (`healthy|watch|attention`), photo_file, added_at, water_interval_days, next_water_date, recovered (0/1), archived (0/1)
- **check_ins**: id, plant_id, date, plant_photo_file, root_photo_file, result_status, title, body, confidence (0–1), symptom_tags (JSON), follow_up_answer
- **care_tasks**: id, plant_id, kind (`water|plan_step|feed|rotate`), title, step_index, due_date, done_at
- **plan_steps**: id, plant_id, ord, text, done
- **care_log**: id, plant_id, date, text (auto-created when tasks are completed or check-ins saved)
- **chat_messages**: id, date, role (`user|assistant`), text, plant_context, action (JSON)
- **settings** (key/value): onboarding_done, camera_allowed, notifications_allowed, digest_time, care_days (JSON weekdays), check_in_cadence (`weekly|every3days|daily`), vacation_until

Dates: day-level fields (`next_water_date`, `due_date`, `vacation_until`) are local day keys `YYYY-MM-DD`; event times (`added_at`, check-in/log `date`, `done_at`) are local timestamps `YYYY-MM-DDTHH:mm:ss` (no zone, from `toLocalStamp`), so the first 10 characters are the local day key.

`careBook.json` entry per species: key, commonName, scientificName, category (`tropical|succulent|herb|fern|flowering|orchid`), waterIntervalDays, waterText, lightText, petSafety (`safe|mild|toxic`), petText, notes. Start with: orchid (Phalaenopsis), basil, pothos, snake plant, monstera, aloe vera, peace lily, Boston fern; room for 30–50 later. Category defaults cover unknown species.

## 6. Screens and flows (match the prototype)

Bottom tabs: **Today · Garden · Check-in · Ask · Settings**. Today is the default tab.

1. **Onboarding** (first launch only): Welcome ("Keep your plants alive, even when you forget", buttons *Get started* / *Explore with sample plants*) → How it works (3 steps) → Permissions (Camera, Notifications + reminder time chips) → Add first plant (camera, *Skip* allowed) → Care plan ready (water schedule, reminder, first check-in) → Today.
   *Explore with sample plants* loads `sampleData.json` (6 plants with history) for demos.
2. **Today**: date header, summary ("3 tasks left · about 2 min"), tasks grouped by action (*Water*, *Plan steps*), tap the circle to toggle done (writes to the care log), **Mark all done**, a *Photo check-in due* card, empty state when there are no plants, vacation-mode banner.
3. **Garden**: count + "need attention" summary, cross-plant insight card, filter chips (All / Needs attention), adaptive grid of plant cards (photo, name, species, status pill, next task), *Add* button.
4. **Plant detail**: back to Garden, horizontal **plant switcher** (avatars), photo, name + status, latest AI finding with confidence, care plan steps, care schedule (next water, next photo check-in), *Take photos* and *Ask the AI* buttons, photo timeline (per check-in, colored by status), care basics (light, water, pets), care log.
5. **Check-in**: pick a plant → guided camera (photo 1: whole plant, photo 2: roots or soil; progress dots) → analyzing ("Running on your iPhone…") → result (status, confidence, title, explanation, optional follow-up question chips that adjust confidence, numbered steps) → *Add steps to Today* or *Done*; *Retake photos*.
6. **Add plant**: camera → identifying → "Is this your plant?" (AI match + confidence, *Show the next match*, light chips, drainage chips) → *Create care plan* → Garden (or Care plan ready during onboarding).
7. **Ask** (chat): context chips (All plants + each plant), greeting, message bubbles, assistant messages may carry an action button (*Open Today*, *Check Aloe vera*, *Open Settings*, *Add a plant*), suggestion chips, text input + send, typing indicator, keyboard-avoiding layout.
8. **Settings**: care days (multi-select weekdays), photo check-in cadence, daily digest time, vacation mode, privacy note ("Stored only on this iPhone"), export / import backup, start over.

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
interface PlantIdentifier { identify(photoUri: string): Promise<SpeciesMatch[]> }            // ranked, with confidence
interface HealthAnalyzer  { analyze(plantUri: string, rootUri?: string): Promise<SymptomTag[]> }
interface CareAssistant   { reply(message: string, ctx: AssistantContext): Promise<AssistantReply> }
```
- Phases 1–3: **mock implementations** with deterministic results (like the prototype), selected in one provider file.
- Phase 4: `TfliteIdentifier` and `TfliteHealthAnalyzer` (react-native-fast-tflite). Model training (Colab notebook) is a separate task; until models exist, keep the mocks.
- Phase 5: `RulesAssistant` (keyword rules, as in the prototype), then `FoundationModelsAssistant` via expo-ai with tools (`getPlants`, `getTasksToday`, `getPlantDetail`, `getCareBookEntry`). Check availability at runtime and fall back to `RulesAssistant` on unsupported devices. Keep prompts short (small context window).
- The app must work fully when the real models are unavailable (Expo Go, older iPhones).

## 9. Design tokens (from the prototype)

Colors (light): background `#F6F7F2`, surface `#FFFFFF`, border `#E4E7DD`, text `#1C2A1E`, secondary text `#5E6858`, brand green `#2F7D4A` (soft `#E3F1E6`, dark text `#24603A`), AI purple `#5145B8` (soft `#ECEAFB`, text `#4B3FB0`), watch amber text `#7D5209` on `#FBF0DC`, attention red text `#9E3522` on `#FBE6E1`. Provide dark variants via `useColorScheme`.
Type: system font; large title 30 bold, title 20–24 semibold, headline 16 semibold, body 15, caption 12–13; respect the user's font scaling.
Shapes: card radius 14–16, chips fully rounded, buttons 52pt tall, touch targets ≥ 44pt. Use safe-area insets.
Plant illustrations are SVGs in `assets/plants/` (render with expo-image). Icons: `@expo/vector-icons` outline set (Ionicons `*-outline`); the native tab bar uses SF Symbols. No emoji in the UI.

## 10. Rules for Claude Code

- Work **one phase at a time**; stop at the end of each phase with a summary and a "check on your iPhone" list.
- Run the checks in §2 after each meaningful change.
- No network code, analytics, accounts or remote config.
- Accessibility: every control has an `accessibilityLabel`/role; status is never shown by color alone.
- Keep screens thin; logic lives in `src/services` with unit tests.
- Commit after each completed step with a clear message.
- If something here is unclear or conflicts with Expo/iOS reality, ask instead of guessing.

## 11. Roadmap

- **Phase 1 – Foundation**: scaffold Expo + TypeScript + Expo Router, theme + components, SQLite schema/migrations/repositories, careBook + sample data loading, tab bar, Today, Garden, Plant detail (sample data), Settings shell. Unit tests for scheduling helpers.
- **Phase 2 – Daily loop**: task generation, toggle / mark all done, care log, care days, notification digest, vacation mode, onboarding flow, empty states.
- **Phase 3 – Camera & check-ins (mock AI)**: guided camera, photo storage, Add plant flow, check-in flow, results, plan steps to Today, timeline, cadence rules.
- **Phase 4 – On-device vision**: *deferred* (needs a paid account for a dev build). Low-confidence follow-ups are done; mocks in `src/services/ai/index.ts` are the swap point.
- **Phase 5 – Ask**: *skipped for now* at the developer's request. The Ask tab is a placeholder.
- **Phase 6 – Polish**: backup export/import, dark mode pass, accessibility audit done. Still open: app icon and splash art. TestFlight needs a paid account.

Status (2026-12-06): Phases 1–3 and the Expo Go parts of Phase 6 are implemented.
