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
