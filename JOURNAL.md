# Lantern Development Journal

## [2026-12-12] Spec revision 2

Reviewed `docs/superpowers/specs/2026-12-12-lantern-design.md` with the product owner and added the top three improvements:

- Living scene (new section 7.1): scenes respond to writing through `--momentum` and `--sprint-progress` CSS variables. Momentum counts inserted characters only, uses a 60 second window against a 30 wpm target, eases up over about 10s and decays over about 45s. Idle never dims below the default scene. Toggle in settings, reduced-motion safe. Scheduled in M5.
- Trust: autosave now has a 2s maximum wait plus save on `visibilitychange` and `pagehide` (fixes the continuous-typing gap). Snapshots use tiered retention (hour, day, 30 days, cap 60) and are taken before destructive actions. Added a version history drawer with reversible restore, soft delete with Trash, .md/.txt import with boundary validation, and a full `.lantern` backup with validated merge or replace restore and a gentle library-only reminder. Scheduled in M1.
- Data model: `Doc` gains `projectId`, `order`, `revision`, `deletedAt`, `schemaVersion`; new `Project` interface; `Snapshot` gains `wordCount` and `reason`; settings gain `livingScene` and `backup`. Dexie v1 schema updated so projects (new M8) and sync (M7) need no migration.

Acceptance checklist, tests, milestones, risks, and open questions updated to match.

Verification: no em or en dashes in the spec (Select-String check returned no matches); list numbering in section 11 checked. Spec only, no code yet, so no build or tests to run.

## [2026-12-12] Spec revision 3 and Option A scene prompt alignment

Aligned `docs/superpowers/specs/2026-12-12-lantern-design.md` (Revision 3) and `docs/prompts/scene-creation-prompt.md` on Option A (hybrid pixel-art pipeline) and Severus engineering standards:

- Scene architecture (Option A): generated 16:9 original pixel-art plates quantized via `scripts/pixelize-scenes.mjs` to `320 x 180` 16-color Bayer-dithered lossless WebP base plates (`public/scenes/<id>-base.webp`) plus `160 x 90` thumbnails and optional emissive masks, rendered via `SceneStage` (`image-rendering: pixelated; object-fit: cover;`) with lightweight CSS/SVG Living Scene overlays in `src/styles/scenes.css`.
- Resolved spec vs prompt contradictions: unified stylesheet path to `src/styles/scenes.css`, replaced pure-div pixel matrix approach, added Paper theme scene edge scrim and contrast-checked Night/Paper `--accent-scene` tokens, and added panel opacity floors (0.65 Night, 0.80 Paper) plus subtle backdrop blur.
- Integrated Severus engineering gates into M0 through M6 and section 19: `docs/CODE_MAP.md` (`scripts/generate-code-map.mjs`, `map:code:check`), `docs/FEATURE_MAP.md`, `eslint-rules/lantern-invariants.js` (replacing undefined `design-token-guard`/`svg-optimizer`), `scripts/verify-ui.mjs` visual verification under `reports/ui-verification/`, omnichannel responsiveness, Anti-Pill discipline on scene thumbnails, `/antislop`, `/copyright`, `deploy-checklist`, `/sgm`, and Second Brain registration.
- Rewrote `docs/prompts/scene-creation-prompt.md` as a two-stage pipeline (Stage 1 image generation briefs + quantization rules; Stage 2 `SceneStage`, six Living Scene overlay components, `scenes.css`, `docs/scenes.md`, `docs/licenses/art.md`, and `verify:ui` proof).

Verification: checked all three modified markdown files for em-dashes, en-dashes, and emojis (zero matches); verified consistent section paths across spec and prompt. Spec and prompt only, no code build yet.

## [2026-12-12] M0 Setup complete

Scaffolded the Lantern M0 foundation and Severus quality gates:

- Toolchain: Vite 6, React 18, TypeScript strict, Tailwind CSS v4, Vitest + Testing Library + fake-indexeddb, Playwright, sharp, and five local `@fontsource` families (Literata, Atkinson Hyperlegible, Courier Prime, Nunito Sans, Pixelify Sans) bundled with zero external network calls.
- Frozen contracts (`src/types/lantern.ts`), Dexie v1 schema (`src/lib/db.ts` with `docs`, `projects`, `snapshots`, `settings` and project/soft-delete indexes), Tauri-ready file/clipboard/print adapter (`src/lib/storage.ts`), canonical six-scene registry (`src/lib/scenes.ts`), Night/Paper design tokens (`src/styles/tokens.css`, `src/styles/app.css`, `src/styles/scenes.css`), centralized Lucide icon registry (`src/components/ui/icons.ts`), and responsive M0 shell (`src/app/App.tsx`).
- Severus gates: `eslint-rules/lantern-invariants.js` (zero emoji, zero em/en dashes, no silent catch, no secrets, no hardcoded hex in components, centralized icon imports), `scripts/generate-code-map.mjs` -> `docs/CODE_MAP.md`, `docs/FEATURE_MAP.md`, `scripts/verify-ui.mjs`, `.github/workflows/verify.yml`, and Second Brain registration (`Severus/second-brain/notes/Lantern.md`).

Verification:
- `npm run map:code:check`: PASS (`c1cf689a5cbb`)
- `npm run typecheck`: PASS
- `npm run lint`: PASS
- `npm test`: PASS (1 file, 4/4 tests)
- `npm run build`: PASS (2.03s)
- `npm run verify:ui`: PASS (8/8 checks across 1440x900, 1280x720, 390x844, Night/Paper, scene switcher, mobile drawer, reduced motion, zero console/page errors; evidence in `reports/ui-verification/2026-12-12T12-30-55`).

## [2026-12-12] Wave 1 integrated (Editor core, Data and Trust, Option A Scenes, Settings)

Integrated all 5 parallel Wave 1 agents cleanly into `src/app/App.tsx`:

- Pixel Art + Atmosphere: 6 original 16:9 Nano Banana plates (`1344x756`) quantized via `scripts/pixelize-scenes.mjs` to `320x180` <=16-color Bayer-dithered lossless WebPs (7.48 KB to 14.35 KB) plus `160x90` thumbnails (2.22 KB to 3.89 KB), rendered via `SceneStage`, `ScenePicker` (zero floating pills), 6 Living Scene SVG/CSS overlays, `src/styles/scenes.css`, `docs/scenes.md`, and `docs/licenses/art.md`.
- Editor Core: TipTap `LanternEditor`, Google Docs-style `EditorToolbar`, Reedsy-style `EditorBubbleMenu`, markdown shortcuts, `***` fiction scene breaks, 800ms debounce / 2000ms max-wait autosave with `visibilitychange` and `pagehide` flush, and `src/lib/wordCount.ts`.
- Data and Trust: `useDocuments` store, tiered snapshot retention (`snapshots.ts`), `VersionHistoryDrawer` with reversible restore, `LibraryView`, 30-day soft-delete `TrashView`, `BackupReminder`, `.md`/`.txt` boundary-validated import (`import.ts`), `.md`/`.txt`/`.html`/PDF export (`export.ts`), `.lantern` full backup/restore with merge conflict snapshots (`backup.ts`), and `RestoreBackupModal`.
- Settings and Onboarding: `useSettings` store with Night (0.65) and Paper (0.80) panel opacity floors, `SettingsDrawer` (with typed `"CLEAR"` guard), and skippable `OnboardingCard`.

Verification:
- `npm run map:code:check`: PASS (`45eb7bfb5f09`)
- `npm run typecheck`: PASS
- `npm run lint`: PASS (all `lantern/*` invariants clean)
- `npm test`: PASS (5 files, 39/39 tests)
- `npm run build`: PASS (4.52s)
- `npm run verify:ui`: PASS (12/12 checks across 1440x900, 1280x720, 390x844, quantized 320x180 WebP and 6 160x90 thumbs verified loaded, reload persistence verified, Night/Paper + drawers + zero console/page errors; evidence in `reports/ui-verification/2026-12-12T12-43-51`).

## [2026-12-12] Wave 2 integrated and Lantern v1 verified

Integrated all 3 parallel Wave 2 agents (`Sound Engine`, `Modes & Screenplay`, `Momentum & Sprint`), added offline PWA shell support, split production chunks, and verified the full v1 surface:

- Sound Engine: self-contained procedural Web Audio `SoundEngine` (`src/lib/sound.ts`), 5 typing packs (5 timbre variants + distinct Enter + +/-5% pitch jitter + softer Spacebar + modifier/repeat/IME filtering), 6 procedural seamless scene ambience loops with 1.5s crossfades, sprint completion chime, gesture-gated `useSound` store, `SoundMixerPopover`, and `docs/licenses/audio.md`.
- Modes and Screenplay: canonical 6-mode registry (`src/lib/modes.ts`), starter templates (`src/lib/templates.ts`), `ScreenplayExtension` (`src/components/editor/extensions/screenplay.ts` handling `INT.`/`EXT.`, character, parenthetical, dialogue, transition, and Tab/Shift+Tab cycling), responsive Courier Prime screenplay indents in `src/styles/editor.css`, and `ModeSwitchDialog` with automatic `before-mode-change` snapshot.
- Momentum and Sprint: pure `src/lib/momentum.ts` (inserted-char-only 60s rolling window vs 30 wpm target, ~10s rise / ~45s decay, deletions ignored, 10s sprint hold + 5s ease-back), 2 Hz `useMomentum` hook wired to `SceneStage`, `useSprint` store, and `SprintWidget` with SVG progress ring and chime trigger.
- Offline PWA and chunking: replaced `vite-plugin-pwa` (empirical root cause: upstream `workbox-build` `generateSW` fails on unescaped apostrophes in `Writer's Environment` paths) with a native `public/sw.js` + `public/manifest.webmanifest` caching the shell, fonts, and all 12 scene WebPs; configured function-form `manualChunks` (`index` 43.56 kB gz, `vendor` 83.70 kB gz, `tiptap` 123.83 kB gz).
- Visual polish fix from screenshot inspection: wrapped `.lantern-icon-btn` and component primitives in `@layer components` in `src/styles/app.css` so Tailwind v4 `md:hidden` hides the mobile menu toggle on desktop.

Verification:
- `npm run map:code:check`: PASS (`d0e1a2303f74`)
- `npm run typecheck`: PASS
- `npm run lint`: PASS (all `lantern/*` invariants clean)
- `npm test`: PASS (8 files, 82/82 tests)
- `npm run build`: PASS (2.72s, zero chunk size warnings)
- `npm run verify:ui`: PASS (15/15 checks across desktop 1440x900, laptop 1280x720, mobile 390x844, live `--momentum` rise, SoundMixerPopover, SprintWidget, ModeSwitchDialog -> Screenplay, ScenePicker with 6 160x90 thumbs, Night/Paper, Settings/VersionHistory, reload persistence, reduced motion, zero console/page errors; evidence in `reports/ui-verification/2026-12-12T12-59-44`).

## [2026-12-12] Wave 3 Studio Mode upgrade complete

Implemented the Reedsy Studio-inspired 3-pane Studio layout over Lantern's Living Pixel Scene via 3 parallel agents (`Studio Binder & Rails`, `Goals & Insights`, `Book Editor & Bubble`):

- Schema & contracts: bumped Dexie to v2 adding `dailyLogs` (`DailyLog` store), added `section?: BinderSection` (`front` | `body` | `back`) on `Doc`, added `goals` and `studio` preferences to `Settings`, and expanded `src/components/ui/icons.ts`.
- Left Manuscript Binder & Icon Rails: `ManuscriptBinder.tsx` (collapsible Front/Body/Back matter sections, chapter numbering, Add button, search filter, up/down reorder persisted in `useDocuments.reorderDoc`, total word count footer), `LeftIconRail.tsx`, `RightIconRail.tsx`, and `StudioTopBar.tsx` with `< 1024px` mobile drawer guard so sidebars default open on desktop and stay cleanly tucked on mobile/tablet.
- Right Goals & Insights Panel: `useGoals.ts` (Dexie-backed daily `+added / -removed` tracking, 5-day calm bar strip, persistent Session Check-in note + clean vector mood toggles `Calm`/`Focused`/`Inspired`, zero emojis/red guilt cues) and `GoalsInsightsPanel.tsx` with live Manuscript Goal and Daily Goal circular SVG progress rings and inline goal editing.
- Book Editor, 2-row Bubble Menu & Find/Replace: upgraded `EditorBubbleMenu.tsx` to a 2-row dark floating selection popup with downward caret, added `FindReplaceBar.tsx` (`Ctrl+F` / right rail trigger, literal case-insensitive match stepping + atomic Replace All), made `EditorToolbar` hidden by default with a 1-click toggle, added book-style centered chapter header and Fiction first-line paragraph indents in `src/styles/studio.css`, and added 1-click Focus Mode collapsing both sidebars to reveal the pixel scene.
- Empirical bug caught by `verify:ui` and resolved: TipTap's `<BubbleMenu>` uses Tippy to move its DOM node into `document.body`, so conditionally mounting `<EditorToolbar>` as a sibling before it caused `NotFoundError: insertBefore`. Fixed by isolating `EditorToolbar`, `FindReplaceBar`, and `EditorBubbleMenu` inside dedicated slot containers in `LanternEditor.tsx`. Also removed the double inner focus border in `src/styles/editor.css` caught via screenshot inspection.

Verification:
- `npm run map:code:check`: PASS (`128ba586f740`)
- `npm run typecheck`: PASS
- `npm run lint`: PASS (all `lantern/*` invariants clean)
- `npm test`: PASS (9 files, 88/88 tests)
- `npm run build`: PASS (2.58s)
- `npm run verify:ui`: PASS (10/10 Studio Mode checks across desktop 1440x900, laptop 1280x720, mobile 390x844, Night + Paper Studio, Focus Mode, 2-row Bubble Menu, Toolbar toggle, Find & Replace, Binder chapter add + reload persistence, Goals Check-in, ScenePicker/Sound/Sprint/Screenplay, zero console/page errors; screenshots inspected in `reports/ui-verification/2026-12-12T13-27-48`).

## [2026-12-12] Real per-template page sizes and Binder template picker

Implemented physical per-template paper dimensions, visual page breaks, dynamic `@page` print CSS, Settings override, and Binder template selection:

- `src/lib/pageSizes.ts` (+ `src/lib/__tests__/pageSizes.test.ts`): maps each writing mode to its industry-standard trim size (`screenplay` -> US Letter `8.5 x 11 in` with WGA `1.5 in` left margin and top-right numbering from page 2; `fiction` -> `6 x 9 in` Trade Book; `essay` -> US Letter `1 in` margins; `poem` -> `5.5 x 8.5 in` Digest; `journal` -> `A5` Notebook; `blog` -> `A4`), plus `Pageless` fluid option and exact `@page` print CSS generation.
- `src/components/editor/PageSheetFrame.tsx` + `src/styles/studio.css`: renders true-proportion physical sheets (`width: min(var(--page-width), 100%)`), measures live content height via `ResizeObserver`, renders translucent page-break bands and page numbers, and injects dynamic `@page` print rules.
- Wired `Page 1 of N · <Label> (<Dimensions>)` (plus `~N min` runtime in Screenplay mode) in the footer, added the **Page size** selector in `SettingsDrawer.tsx`, and added a 6-mode **From template** dropdown next to `+ Add` in `ManuscriptBinder.tsx`.

Verification:
- `npm run map:code:check`: PASS (`e7dd8360f3b5`)
- `npm run typecheck`: PASS
- `npm run lint`: PASS
- `npm test`: PASS (10 files, 92/92 tests)
- `npm run build`: PASS (3.17s)
- `npm run verify:ui`: PASS (10/10 checks including Fiction `trade-6x9` and Screenplay `us-letter` visual verification in `reports/ui-verification/2026-12-12T13-38-01`, 0 console/page errors).

## [2026-12-12] Soft iOS tonal UI polish (borderless frosted surfaces)

Refined Lantern's Studio visual language to match the soft iOS / Craft-style references across Night and Paper themes:

- Updated `src/styles/tokens.css` and `src/styles/app.css`: added stepped tonal surface tokens (`--bg-elevated`, `--bg-input`), wider frosted glass blur (`blur(16px-20px) saturate(125%-135%)`), feathered ambient elevation shadows (`--shadow-panel`, `--shadow-float`), and softer squircle radii (`10px`, `16px`, `22px`).
- Removed hard wireframe 1px borders from `StudioTopBar.tsx`, `LeftIconRail.tsx`, `RightIconRail.tsx`, `ManuscriptBinder.tsx`, `GoalsInsightsPanel.tsx`, `App.tsx` footer, and `src/styles/studio.css` `.lantern-page-sheet` / `.lantern-studio-rail`, replacing outlined boxes with soft recessed inputs, borderless rounded tonal cards, and tinted active squircles.

Verification:
- `npm run map:code:check`: PASS (`d3aa88141cd7`)
- `npm run typecheck` & `npm run lint`: PASS
- `npm test`: PASS (10 files, 92/92 tests)
- `npm run build`: PASS (2.66s)
- `npm run verify:ui`: PASS (10/10 checks, 0 console/page errors; Night and Paper soft iOS screenshots visually inspected in `reports/ui-verification/2026-12-12T13-49-37`).

## [2026-12-12] Fixed scrollbars, Paper bubble menu contrast/overflow, and negative word count

Resolved all three UI defects reported from live browser testing:

- Scrollbars (`src/styles/app.css`): replaced thick white default Windows scrollbars with 6px translucent iOS-style pill scrollbars (`scrollbar-width: thin`, transparent track, hidden Windows arrow buttons).
- 2-row Selection Bubble Menu (`src/styles/studio.css`): elevated `.lantern-bubble-menu.lantern-bubble-tworow` specificity so `editor.css` cannot override its `#161922` dark ink surface or `overflow: visible` (eliminating both the washed-out Paper-theme contrast and the internal vertical scrollbar), and added `z-index: 40` on `.lantern-editor-bubble-slot`.
- Daily word count (`src/components/studio/GoalsInsightsPanel.tsx`): clamped the main daily `Word count` readout to `>= 0` so deleting starter template words never shows a negative `-8` while keeping `+added -removed` accurate beside it.
- Isolated `scripts/verify-ui.mjs` to port `5174` so verification runs cleanly alongside a live `npm run dev` on port `5173`.

Verification:
- `npm run map:code:check`: PASS (`6c797a9d3fbe`)
- `npm run typecheck`, `npm run lint`, `npm test` (92/92), `npm run build`: PASS
- `npm run verify:ui` (port `5174`): PASS (10/10 checks, 0 console/page errors; evidence in `reports/ui-verification/2026-12-12T13-55-54`).

## [2026-12-12] Fixed Chromium 121+ scrollbar fallback

Empirical root cause: in Chromium 121+, declaring standard `scrollbar-width: thin` disables `::-webkit-scrollbar` and falls back to native Windows arrow scrollbars. Scoped `scrollbar-width` inside `@supports (-moz-appearance: none)` in `src/styles/app.css` so Chrome/Edge render auto-hiding 5px transparent-track WebKit pill scrollbars and scrollbar-free Studio sidebars.

Verification: `npm run map:code` (`e231c5b9dc9f`), `npm run build` (3.09s), and `npm run verify:ui` (10/10 PASS, 0 console/page errors; evidence in `reports/ui-verification/2026-12-12T13-59-53`).

## [2026-12-12] Real open-source recorded keyboard SFX and scene ambience loops

Replaced procedural oscillator audio with real recorded open-source audio packs under `public/sounds/` and documented full provenance in `docs/licenses/audio.md`:

- Typing packs (`public/sounds/typing/`):
  - `mechanical`: Everglide Oreo sprite sheet (`oreo.ogg` + `config.json`, MIT via `hainguyents13/mechvibes`) with per-key millisecond slicing.
  - `soft-laptop`: recorded soft/medium/firm letter, space, and return keys (CC0-1.0 via `wyzowl/sfx-kit`).
  - `typewriter`: recorded manual typewriter keystrokes, backspace, carriage return, and bell ding (Apache-2.0 via `orhun/daktilo`).
  - `quill`: recorded pen nib ticks and paper touch (CC0-1.0 via `wyzowl/sfx-kit`).
  - `pencil`: recorded pencil ticks, eraser, and paper slide (CC0-1.0 via `wyzowl/sfx-kit`).
- Environment ambience loops (`public/sounds/ambience/`, lazy-loaded per scene with 1.5s crossfades):
  - `ember-cabin` (`fire.mp3`, MIT via `hainguyents13/mechvibes`), `rainy-cafe` (`rain-on-window.mp3`, MIT via `remvze/moodist`), `night-forest` (`cricket.mp3`, MIT via `hainguyents13/mechvibes`), `lamplight-field` (`wind-in-trees.mp3`, MIT via `remvze/moodist`), `neon-desk` (`traffic.mp3`, MIT via `remvze/moodist`), `fuji-window` (`howling-wind.mp3`, MIT via `remvze/moodist`).
- Upgraded `src/lib/sound.ts` to decode and play real `AudioBuffer` samples with subtle `playbackRate` jitter, lazy per-pack/per-scene caching, and smooth 1.5s crossfades, with updated unit tests in `src/lib/__tests__/sound.test.ts`.

Verification:
- `npm run map:code:check`: PASS (`82432672e812`)
- `npm run typecheck`, `npm run lint`, `npm test` (10 files, 87/87), `npm run build` (2.83s), `npm run verify:ui` (10/10, 0 console/page errors): PASS.

## [2026-12-12] Upgraded all 6 background animations with 320x180 pixel-art canvas engine

Added a dedicated 15 FPS `320 x 180` pixelated `<canvas>` atmospheric overlay (`SceneCanvasLayer.tsx` + `scenePainters.ts`) wired into `SceneStage.tsx`, reading each scene's CSS palette tokens (`--c-0` to `--c-15`), pausing on `document.hidden` and `prefers-reduced-motion: reduce`, and responding live to `--momentum` and `--sprint-progress`:

- `ember-cabin`: twinkling night stars, rising chimney smoke puffs, flickering warm embers, drifting forest snow/dust motes, and organic window shimmer.
- `rainy-cafe`: multi-depth diagonal glass rain streaks, window-sill splashes, trickling condensation droplets, pendant lamp shimmer, and rising coffee cup steam curls.
- `night-forest`: drifting moonlit mist ribbons, 18 to 32 pulsing bioluminescent fireflies with pixel halos, and rising fern spores.
- `lamplight-field`: twinkling starry sky, periodic quiet shooting star, warm orbiting streetlamp moths, windblown grass seeds, and rolling wind gusts across grass tips.
- `neon-desk`: rainy city window streaks, blinking distant skyscraper beacons, moving CRT phosphor scanline sweep, scrolling pixel code lines, blinking cursor, and pulsing hardware LEDs.
- `fuji-window`: drifting dusk clouds, emerging twilight stars, floating evening breeze petals, distant gliding bird pair, and warm corner desk lamp pulse.

Verification: `npm run map:code:check` (`02808ea6d343`), `npm run typecheck`, `npm run lint`, `npm test` (10 files, 87/87), `npm run build` (2.68s), and `npm run verify:ui` (10/10 PASS, 0 console/page errors; evidence in `reports/ui-verification/2026-12-12T15-18-21`).
