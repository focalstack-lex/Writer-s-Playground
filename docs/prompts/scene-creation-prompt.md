# Scene Creation Prompt (Option A: Quantized Pixel Base Plates + Living Scene Overlays)

Use this prompt to produce Lantern's six animated pixel-art scenes using the Option A hybrid pipeline defined in `docs/superpowers/specs/2026-12-12-lantern-design.md` (Revision 3).

How it runs:

- **Stage 1 (Art + Quantization):** generate six original 16:9 pixel-art base plates (using the `image-generator` subagent / Nano Banana or an equivalent image model), then run `scripts/pixelize-scenes.mjs` to nearest-neighbor downscale each plate to `320 x 180`, quantize it to its declared 16-color palette with subtle 4x4 Bayer dithering, and emit lossless WebP base plates (`public/scenes/<id>-base.webp`) plus `160 x 90` thumbnails (`public/scenes/<id>-thumb.webp`) and optional emissive masks (`public/scenes/<id>-emissive.webp`).
- **Stage 2 (Stage + Living Overlays + Verification):** hand the prompt below to a coding model to build `SceneStage.tsx`, the six lightweight CSS/SVG Living Scene overlay components, `src/styles/scenes.css`, `src/lib/scenes.ts`, `docs/scenes.md`, `docs/licenses/art.md`, and the `verify:ui` visual verification pass.

If the session has repository access, read these files first:

1. `docs/superpowers/specs/2026-12-12-lantern-design.md` (sections 6, 7, 7.1, 12, 16, 17, 19)
2. `docs/CODE_MAP.md` and `docs/FEATURE_MAP.md` (if M0 is scaffolded)

---

## Stage 1: Image Generation Briefs and Quantization Rules

Generate one original 16:9 image per scene into `assets/scenes-raw/<id>.png` (never shipped directly; raw plates are processed by `scripts/pixelize-scenes.mjs`).

Shared art-direction rules for all six briefs:

- Style: cozy 16-bit atmospheric indie pixel art (similar in mood to quiet lo-fi nocturnal scenes, strictly original composition). Crisp pixel clusters, gentle dithering, restrained saturation, deep night/dusk luminance.
- Composition: keep the central 60 percent width and 50 percent height calm, darker, and low-contrast so the translucent writing panel sits comfortably over it. Push architectural framing, silhouettes, lamps, foliage, and interesting details toward the outer edges and corners.
- Strict exclusions: no text, no letters, no logos, no UI elements, no watermarks, no human faces (distant friendly silhouettes are fine), no bright harsh blooms in the center.
- After generation, run `node scripts/pixelize-scenes.mjs` to produce:
  - `public/scenes/<id>-base.webp` (`320 x 180`, lossless WebP, 16-color palette quantized with 4x4 Bayer dithering, target 15 to 40 KB)
  - `public/scenes/<id>-thumb.webp` (`160 x 90`, nearest-neighbor downscale of the quantized base)
  - Optional `public/scenes/<id>-emissive.webp` (`320 x 180`, transparent WebP isolating glowing windows, lamp cores, or monitor screens for smooth glow modulation)

### The six scene briefs

1. **Ember Cabin (`ember-cabin`)**
   - Scene: a wooden cabin tucked in a dark forest clearing at night, four small warm-lit windows positioned off-center left/right so the dark pine clearing and night sky stay calm in the middle, a tall friendly silhouette standing quietly near the far tree line.
   - Palette anchors (max 16 colors): `#0b1020` night indigo, `#f5b85c` window amber, `#3a2a22` cabin timber brown, `#162030` pine shadow.
   - Ambience pairing: fireplace crackle and night wind.
   - Accent tokens: Night `--accent-scene: #f5b85c`, Paper `--accent-scene: #9a5d0c` (>= 3:1 contrast on `#fffbf2`).

2. **Rainy Cafe (`rainy-cafe`)**
   - Scene: a quiet warm cafe interior at dusk viewed from a corner table; tall rain-streaked windows along the left and right edges looking out onto dim dusk street reflections, hanging warm pendant lamps near the top corners, dark moody central backdrop wall/glass for writing readability, quiet empty tables with ceramic cups along the lower edges.
   - Palette anchors (max 16 colors): `#141018` deep plum, `#e8a87c` lamp glow, `#8fb3a9` rain glass, `#2b1e28` cafe wood.
   - Ambience pairing: cafe murmur and rain.
   - Accent tokens: Night `--accent-scene: #e8a87c`, Paper `--accent-scene: #9c4a32`.

3. **Night Forest (`night-forest`)**
   - Scene: tall dark conifer and moss-draped trunks framing the left and right margins, opening onto a calm dark clearing and soft distant moonlit mist in the center, faint bioluminescent teal ferns along the lower edge.
   - Palette anchors (max 16 colors): `#071410` forest black, `#6ee7c8` glow teal, `#1f4d3d` moss, `#102822` canopy shade.
   - Ambience pairing: crickets and soft wind.
   - Accent tokens: Night `--accent-scene: #6ee7c8`, Paper `--accent-scene: #156e5c`.

4. **Lamplight Field (`lamplight-field`)**
   - Scene: a single vintage iron street lamp standing in the left third over a field of tall swaying grass under a calm deep starry sky; warm golden pool of light around the lamp post while the central sky and distant horizon stay quiet and dark.
   - Palette anchors (max 16 colors): `#0a0e1c` starry indigo, `#f2c66d` lamp gold, `#232a1c` grass dark, `#3e4a2f` lit grass.
   - Ambience pairing: wind through grass.
   - Accent tokens: Night `--accent-scene: #f2c66d`, Paper `--accent-scene: #8c620a`.

5. **Neon Desk (`neon-desk`)**
   - Scene: a quiet cyberpunk workstation at night seen from behind a dark chair silhouette at the bottom edge; green phosphor monitors clustered on the left and right edges, coiled cables, a wide rainy window showing soft distant blue-teal city haze across the calm center.
   - Palette anchors (max 16 colors): `#05090b` room black, `#5cff9d` monitor green, `#1a3a4a` city haze, `#0e1b24` desk steel.
   - Ambience pairing: distant city hum and a soft synth pad.
   - Accent tokens: Night `--accent-scene: #5cff9d`, Paper `--accent-scene: #136e3b`.

6. **Fuji Window (`fuji-window`)**
   - Scene: a quiet wooden room interior framing a wide window; dark interior curtains, wooden sill, and a small desk lamp tucked at the lower-right edge, framing a soft muted dusk-pink sunset and silhouetted snow-capped mountain low along the horizon with a calm dark twilight sky across the upper center.
   - Palette anchors (max 16 colors): `#2a1730` dusk plum, `#f2a3a0` sunset rose, `#d8cfc0` mountain snow, `#170e1c` room shadow.
   - Ambience pairing: evening breeze.
   - Accent tokens: Night `--accent-scene: #f2a3a0`, Paper `--accent-scene: #9b3d4a`.

---

## Stage 2: Coding Prompt (Stage, Living Overlays, Quantizer, and Verification)

Copy everything below into a coding session once M0 is ready (or together with Stage 1).

---

### Role and context

You are a senior creative technologist and frontend engineer building the atmosphere layer for Lantern, a cozy local-first writing app. The writer sees a full-bleed pixel-art scene behind a translucent writing panel. Text readability always wins over spectacle.

Read `docs/superpowers/specs/2026-12-12-lantern-design.md` before writing code. Follow all Severus conventions in section 19.

### Deliverables

1. **Quantization script** `scripts/pixelize-scenes.mjs`:
   - Reads `assets/scenes-raw/<id>.png` (or generates deterministic gradient/pixel fallback plates if raw PNGs are not yet present, clearly marked in `docs/licenses/art.md`).
   - Nearest-neighbor downscales to `320 x 180`, applies 4x4 Bayer dithering against each scene's explicit 16-color palette (defined in `scripts/scene-palettes.mjs`), and writes lossless WebP files:
     - `public/scenes/<id>-base.webp` (`320 x 180`)
     - `public/scenes/<id>-thumb.webp` (`160 x 90`)
   - Fails loudly if a palette exceeds 16 colors or an output file exceeds 60 KB.
2. **Scene registry** `src/lib/scenes.ts`:
   - Typed metadata for all 6 scenes (`id`, `name`, `moodLine`, `ambienceLabel`, `baseSrc`, `thumbSrc`, `emissiveSrc?`, `accentNight`, `accentPaper`, `overlayComponent`).
3. **Uniform stage** `src/components/scenes/SceneStage.tsx`:
   - Props: `sceneId: SceneId`, `size?: 'full' | 'thumb'`, `themeMode: 'night' | 'paper'`, `momentum?: number` (0 to 1), `sprintProgress?: number` (0 to 1), `livingEnabled?: boolean`.
   - Renders the base plate `<img>` with `image-rendering: pixelated; object-fit: cover; width: 100%; height: 100%;` inside a clipped stage container (`aria-hidden="true"`).
   - Exposes `--momentum` and `--sprint-progress` on the stage root (updated at most twice per second by `useMomentum`, never per keystroke). When `livingEnabled` is false, pins both to `0`.
   - Applies the Paper theme soft edge scrim (`--bg-scene-scrim-paper`) when `themeMode === 'paper'`.
   - Crossfades scene switches over `1.2s` (disabled under `prefers-reduced-motion: reduce`).
   - In `size="thumb"`, uses `<id>-thumb.webp` and renders a lightweight static preview (no continuous animation loops in the picker grid).
4. **Six lightweight Living Scene overlay components** in `src/components/scenes/overlays/`:
   - `EmberCabinOverlay.tsx`
   - `RainyCafeOverlay.tsx`
   - `NightForestOverlay.tsx`
   - `LamplightFieldOverlay.tsx`
   - `NeonDeskOverlay.tsx`
   - `FujiWindowOverlay.tsx`
   - Each overlay uses semantic CSS/SVG layers aligned to the `320 x 180` viewBox (`preserveAspectRatio="xMidYMid slice"`, `shape-rendering="crispEdges"` for pixel sprites/particles) rather than hundreds of `div`s.
5. **Single shared stylesheet** `src/styles/scenes.css`:
   - Declares every scene's 16-color palette as CSS custom properties under `[data-scene="<id>"]` plus Night and Paper `--accent-scene` values.
   - Contains all ambient keyframes (6s to 20s loops, transform and opacity only) and Living Scene transitions (>= 2s duration).
   - Zero hardcoded hex values in TSX components or overlay rules outside token declarations (must pass `eslint-rules/lantern-invariants.js`).
6. **Documentation and provenance**:
   - `docs/scenes.md`: for each scene, mood line, 16-color palette table, ambient and Living Scene overlay layers, Night/Paper accent contrast ratios, and ambience pairing.
   - `docs/licenses/art.md`: provenance record for every generated plate, script parameters, and confirmation of original assets.
   - Update `docs/CODE_MAP.md` (`npm run map:code`) and `docs/FEATURE_MAP.md`.

### Living Scene contract (mandatory per scene)

Idle (`--momentum: 0`, `--sprint-progress: 0`) is the scene's normal resting state. Never dim below resting brightness or show any negative/punitive visual when the writer pauses. Overlay opacity delta stays at or below `0.25`; transitions are `2s` or longer. Pre-place all thresholded elements in the DOM and fade them in by threshold rather than spawning elements dynamically.

| Scene | Ambient loop (6s to 20s) | Momentum response (`--momentum` 0 to 1) | Sprint response (`--sprint-progress` 0 to 1) |
|---|---|---|---|
| `ember-cabin` | Soft candle pulse, slow rising embers, faint tree sway | Window and hearth glow warm and brighten | Four cabin windows light one by one (thresholds 0.25, 0.50, 0.75, 1.0) |
| `rainy-cafe` | Diagonal rain streaks on glass, gentle lamp flicker, slow cup steam | Interior lamps warm, rain overlay softens slightly | Additional steam curls appear on tables by quarter |
| `night-forest` | Slow drifting fireflies, faint canopy glow breathing | Extra pre-placed fireflies fade in at 0.2, 0.4, 0.6, 0.8 | Moss and foliage glow spreads softly outward |
| `lamplight-field` | Staggered grass silhouette sway, lamp halo breathing, rare star twinkle | Street lamp halo expands subtly | Additional pre-placed stars brighten across the upper sky |
| `neon-desk` | Subtle monitor scanlines, blinking cursor block, slow city haze drift, status LED pulse | Monitor glow intensifies, faint code-line scroll layer fades in | Secondary monitors switch on progressively |
| `fuji-window` | Slow cloud drift, occasional distant bird silhouette, soft curtain breath | Small desk lamp warms | Twilight sky deepens subtly and first stars appear |

### Technical, responsive, and Severus constraints

- **Omnichannel responsiveness:** verified across mobile (`390 x 844`), tablet (`768 x 1024`), laptop (`1280 x 720`), and widescreen (`1440 x 900`) with zero horizontal overflow and crisp `object-fit: cover` scaling.
- **Anti-pill discipline:** in `ScenePicker`, place each scene's name and mood line in clean typography below the `160 x 90` thumbnail. Never stamp floating pill badges on top of scene artwork.
- **Reduced motion:** under `@media (prefers-reduced-motion: reduce)`, halt all keyframe loops and crossfades; Living Scene glow shifts apply only as slow static opacity changes, with all particle motion disabled.
- **Performance:** transform and opacity only, target 60fps on an integrated GPU, pause non-essential animation when `document.hidden` is true.
- **Code hygiene:** TypeScript strict, no `any` without a comment, components under 400 lines, zero emojis, zero em-dashes or en-dashes in code, comments, or docs.
- **Invariant lint gate:** must pass `npm run lint` (including `eslint-rules/lantern-invariants.js`) and `npm run map:code:check`.

### Verification (evidence, not a self-reported checklist)

Do not sign off with a manual checklist alone. Run and report real command outputs:

1. `node scripts/pixelize-scenes.mjs` (verify 6 base WebPs + 6 thumb WebPs exist, dimensions `320x180` / `160x90`, <= 16 colors, <= 60 KB each).
2. `npm run lint` and `npm run typecheck` and `npm test`.
3. `npm run map:code:check`.
4. `npm run verify:ui` (Playwright drive script saving screenshots, `summary.json`, and `console.log` into `reports/ui-verification/<timestamp>/`):
   - All 6 scenes in Night theme and Paper theme
   - `size="thumb"` scene picker grid (confirming zero floating pills and legible typography)
   - `--momentum: 0` vs `--momentum: 1` and `--sprint-progress: 0` vs `--sprint-progress: 1`
   - `prefers-reduced-motion: reduce`
   - Desktop (`1440x900`), laptop (`1280x720`), and mobile (`390x844`) viewports
   - Zero uncaught console or page errors
5. Append a concise dated entry with verification outputs to `JOURNAL.md`.
