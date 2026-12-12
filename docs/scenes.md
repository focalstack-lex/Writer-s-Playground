# Lantern Scenes Reference

Lantern ships six original pixel-art writing rooms built on the Option A hybrid pipeline:

- **Base plates:** `320 x 180` lossless WebP (`public/scenes/<id>-base.webp`), quantized to an explicit 16-color palette with deterministic 4x4 Bayer ordered dithering (`scripts/pixelize-scenes.mjs`).
- **Thumbnails:** `160 x 90` nearest-neighbor lossless WebP (`public/scenes/<id>-thumb.webp`) rendered statically inside `ScenePicker` with zero floating pill badges.
- **Living Scene overlays:** lightweight CSS and crisp-edged `320 x 180` SVG overlay components in `src/components/scenes/overlays/` driven by `--momentum` (0 to 1) and `--sprint-progress` (0 to 1).
- **Readability contract:** central 60% width and 50% height remain calm and low-contrast; maximum Living Scene overlay opacity delta is capped at `0.25`; transitions run for `2.4s` to `2.8s`; idle (`0`) never dims below the resting state; `prefers-reduced-motion: reduce` halts all motion and keeps glow shifts as static opacity only.

## Accent Contrast Summary (WCAG 2.1)

Measured against the Night writing panel base (`#0e1220`) and the Paper writing panel base (`#fffbf2`). All twelve pairings exceed both the 3:1 UI component floor and the 4.5:1 normal-text AA threshold.

| Scene | Night `--accent-scene` | Night Contrast | Paper `--accent-scene` | Paper Contrast |
| --- | --- | --- | --- | --- |
| `ember-cabin` | `#f5b85c` | 10.56:1 | `#9a5d0c` | 5.15:1 |
| `rainy-cafe` | `#e8a87c` | 9.17:1 | `#9c4a32` | 5.91:1 |
| `night-forest` | `#6ee7c8` | 12.37:1 | `#156e5c` | 5.95:1 |
| `lamplight-field` | `#f2c66d` | 11.61:1 | `#8c620a` | 5.26:1 |
| `neon-desk` | `#5cff9d` | 14.43:1 | `#136e3b` | 6.12:1 |
| `fuji-window` | `#f2a3a0` | 9.34:1 | `#9b3d4a` | 6.43:1 |

---

## 1. Ember Cabin (`ember-cabin`)

- **Mood line:** A wooden cabin in a dark clearing, warm windows, a quiet tree line.
- **Ambience pairing:** Fireplace crackle and night wind.
- **Overlay component:** `src/components/scenes/overlays/EmberCabinOverlay.tsx`
- **Ambient layers (6s to 20s):** soft candle pulse on cabin hearth (`8s`), six slow rising chimney embers (`10s` to `16s`), faint pine branch sway along outer margins (`15s` / `18s`).
- **Momentum response (`--momentum`):** cabin hearth and window radial glow warms smoothly (max delta `0.24`, `2.4s` transition).
- **Sprint response (`--sprint-progress`):** four pre-placed cabin windows brighten one by one at thresholds `0.25`, `0.50`, `0.75`, `1.0`.

| Token | Hex | Role |
| --- | --- | --- |
| `--c-0` | `#070a14` | Deep night sky zenith |
| `--c-1` | `#0b1020` | Night indigo sky (anchor) |
| `--c-2` | `#10182a` | Mid night sky |
| `--c-3` | `#162030` | Pine shadow (anchor) |
| `--c-4` | `#1e2c3c` | Pine needle highlight |
| `--c-5` | `#263547` | Clearing horizon mist |
| `--c-6` | `#1c1412` | Cabin deep shadow |
| `--c-7` | `#2a1e18` | Dark timber wall |
| `--c-8` | `#3a2a22` | Cabin timber brown (anchor) |
| `--c-9` | `#523b2e` | Warm lit timber |
| `--c-10` | `#704c34` | Eaves and roof edge |
| `--c-11` | `#9a5d0c` | Deep ember / Paper accent |
| `--c-12` | `#c97b22` | Hearth spill midtone |
| `--c-13` | `#e39a3b` | Window outer glow |
| `--c-14` | `#f5b85c` | Window amber (anchor) |
| `--c-15` | `#fce2a6` | Candle core highlight |

---

## 2. Rainy Cafe (`rainy-cafe`)

- **Mood line:** A warm cafe interior at dusk with rain running down the windows.
- **Ambience pairing:** Cafe murmur and rain.
- **Overlay component:** `src/components/scenes/overlays/RainyCafeOverlay.tsx`
- **Ambient layers (6s to 20s):** two staggered diagonal rain-streak layers confined to the left and right glass (`7s` / `11s`), gentle pendant lamp flicker (`11s`), slow resting cup steam curl (`10s`).
- **Momentum response (`--momentum`):** interior pendant lamps warm (`0.23` max delta) while the rain glass layer softens slightly (`0.36` resting down to `0.20`).
- **Sprint response (`--sprint-progress`):** four additional pre-placed steam curls appear across the corner tables by quarter (`0.25`, `0.50`, `0.75`, `1.0`).

| Token | Hex | Role |
| --- | --- | --- |
| `--c-0` | `#0d0a10` | Interior corner shadow |
| `--c-1` | `#141018` | Deep plum backdrop (anchor) |
| `--c-2` | `#1d1622` | Dusk plaster wall |
| `--c-3` | `#2b1e28` | Cafe wood (anchor) |
| `--c-4` | `#3e2a34` | Tabletop mahogany |
| `--c-5` | `#573b42` | Warm wood trim |
| `--c-6` | `#242f36` | Wet street twilight |
| `--c-7` | `#394f56` | Dusk window pane |
| `--c-8` | `#597578` | Streetlight glass mist |
| `--c-9` | `#8fb3a9` | Rain glass highlight (anchor) |
| `--c-10` | `#9c4a32` | Terracotta / Paper accent |
| `--c-11` | `#b86848` | Brass lamp shade |
| `--c-12` | `#d4875e` | Warm amber bounce |
| `--c-13` | `#e8a87c` | Lamp glow (anchor) |
| `--c-14` | `#f4cca6` | Bulb inner halo |
| `--c-15` | `#f8ead8` | Ceramic cup and steam |

---

## 3. Night Forest (`night-forest`)

- **Mood line:** Glowing teal foliage, drifting fireflies, and soft moss shadows.
- **Ambience pairing:** Crickets and soft wind.
- **Overlay component:** `src/components/scenes/overlays/NightForestOverlay.tsx`
- **Ambient layers (6s to 20s):** four slow drifting fireflies along outer trunks (`12s` to `17s`), faint teal canopy glow breathing (`14s`).
- **Momentum response (`--momentum`):** four extra pre-placed fireflies fade in progressively at thresholds `0.2`, `0.4`, `0.6`, `0.8`.
- **Sprint response (`--sprint-progress`):** bioluminescent moss and fern glow spreads softly outward along the lower edge (`0.24` max delta, `2.6s` transition).

| Token | Hex | Role |
| --- | --- | --- |
| `--c-0` | `#040b09` | Deep forest void |
| `--c-1` | `#071410` | Forest black (anchor) |
| `--c-2` | `#0b1e19` | Conifer trunk shadow |
| `--c-3` | `#102822` | Canopy shade (anchor) |
| `--c-4` | `#16382e` | Mid undergrowth |
| `--c-5` | `#1f4d3d` | Moss (anchor) |
| `--c-6` | `#156e5c` | Deep teal / Paper accent |
| `--c-7` | `#2b6b56` | Moonlit fern leaf |
| `--c-8` | `#3d8c74` | Bioluminescent edge |
| `--c-9` | `#52b89c` | Foliage glow spread |
| `--c-10` | `#6ee7c8` | Glow teal (anchor) |
| `--c-11` | `#b4f7e4` | Firefly halo |
| `--c-12` | `#13222b` | Clearing mist shadow |
| `--c-13` | `#1e3640` | Moonlit clearing mist |
| `--c-14` | `#2f505c` | Distant canopy haze |
| `--c-15` | `#dffaf2` | Firefly core spark |

---

## 4. Lamplight Field (`lamplight-field`)

- **Mood line:** A single street lamp over tall swaying grass under a starry sky.
- **Ambience pairing:** Wind through grass.
- **Overlay component:** `src/components/scenes/overlays/LamplightFieldOverlay.tsx`
- **Ambient layers (6s to 20s):** staggered foreground grass silhouette sway (`9s` / `13s`), street lamp halo breathing (`10s`), rare star twinkle (`13s` to `19s`).
- **Momentum response (`--momentum`):** street lamp golden halo expands subtly (`scale` up to `1.08`, max opacity delta `0.23`, `2.6s` transition).
- **Sprint response (`--sprint-progress`):** pre-placed stars brighten across the upper sky by quarter (`0.25`, `0.50`, `0.75`, `1.0`).

| Token | Hex | Role |
| --- | --- | --- |
| `--c-0` | `#060812` | Zenith night sky |
| `--c-1` | `#0a0e1c` | Starry indigo (anchor) |
| `--c-2` | `#11182e` | Mid starry sky |
| `--c-3` | `#1b2542` | Horizon night blue |
| `--c-4` | `#293556` | Distant ridge haze |
| `--c-5` | `#151a12` | Deep meadow shadow |
| `--c-6` | `#232a1c` | Grass dark (anchor) |
| `--c-7` | `#313b25` | Meadow mid grass |
| `--c-8` | `#3e4a2f` | Lit grass (anchor) |
| `--c-9` | `#59643c` | Warm grass blade |
| `--c-10` | `#7c7d44` | Golden grass tip |
| `--c-11` | `#8c620a` | Aged iron / Paper accent |
| `--c-12` | `#bd8c2d` | Lantern brass rim |
| `--c-13` | `#dbab4c` | Lamp outer pool |
| `--c-14` | `#f2c66d` | Lamp gold (anchor) |
| `--c-15` | `#fcf0c8` | Filament and starlight |

---

## 5. Neon Desk (`neon-desk`)

- **Mood line:** A quiet cyberpunk workstation with green monitors and distant city haze.
- **Ambience pairing:** Distant city hum and soft synth pad.
- **Overlay component:** `src/components/scenes/overlays/NeonDeskOverlay.tsx`
- **Ambient layers (6s to 20s):** subtle monitor scanline sweep (`12s`), blinking cursor block (`6s`), slow distant city haze drift (`18s`), hardware status LED pulse (`8s`).
- **Momentum response (`--momentum`):** monitor phosphor green glow intensifies (`0.23` max delta) and a faint scrolling pixel code-line layer fades in (`0.24` max delta).
- **Sprint response (`--sprint-progress`):** four secondary edge monitors switch on progressively at `0.25`, `0.50`, `0.75`, `1.0`.

| Token | Hex | Role |
| --- | --- | --- |
| `--c-0` | `#030608` | Chair silhouette black |
| `--c-1` | `#05090b` | Room black (anchor) |
| `--c-2` | `#091117` | Wall panel shadow |
| `--c-3` | `#0e1b24` | Desk steel (anchor) |
| `--c-4` | `#152936` | Monitor bezel steel |
| `--c-5` | `#1a3a4a` | City haze (anchor) |
| `--c-6` | `#244f63` | Rainy skyline towers |
| `--c-7` | `#346b82` | Window mist sheen |
| `--c-8` | `#0c291b` | CRT dark glass |
| `--c-9` | `#104728` | Phosphor shadow |
| `--c-10` | `#136e3b` | Phosphor mid / Paper accent |
| `--c-11` | `#239c58` | Dim terminal line |
| `--c-12` | `#36cf78` | Active terminal code |
| `--c-13` | `#5cff9d` | Monitor green (anchor) |
| `--c-14` | `#b2ffd0` | Cursor block highlight |
| `--c-15` | `#488ba3` | Distant skyline light |

---

## 6. Fuji Window (`fuji-window`)

- **Mood line:** A quiet wooden window framing a soft dusk sunset over a mountain.
- **Ambience pairing:** Evening breeze.
- **Overlay component:** `src/components/scenes/overlays/FujiWindowOverlay.tsx`
- **Ambient layers (6s to 20s):** two slow sunset cloud wisps (`16s` / `20s`), occasional distant bird silhouette glide (`19s`), soft curtain breath along left and right edges (`12s`).
- **Momentum response (`--momentum`):** small lower-right desk lamp warms smoothly (`0.24` max delta, `2.4s` transition).
- **Sprint response (`--sprint-progress`):** twilight sky deepens subtly (`0.22` max delta, `2.8s` transition) and first evening stars appear across the upper window sky at `0.25`, `0.50`, `0.75`, `1.0`.

| Token | Hex | Role |
| --- | --- | --- |
| `--c-0` | `#100914` | Deep curtain shadow |
| `--c-1` | `#170e1c` | Room shadow (anchor) |
| `--c-2` | `#211326` | Window frame timber |
| `--c-3` | `#2a1730` | Dusk plum sky (anchor) |
| `--c-4` | `#3d2142` | Upper twilight sky |
| `--c-5` | `#582c52` | Evening cloud shadow |
| `--c-6` | `#7a3958` | Horizon mauve |
| `--c-7` | `#9b3d4a` | Deep rose / Paper accent |
| `--c-8` | `#c25f6c` | Sunset coral band |
| `--c-9` | `#db8284` | Warm dusk peach |
| `--c-10` | `#f2a3a0` | Sunset rose (anchor) |
| `--c-11` | `#f7c5b8` | Horizon light rim |
| `--c-12` | `#362944` | Mountain silhouette base |
| `--c-13` | `#594866` | Mountain ridge midtone |
| `--c-14` | `#d8cfc0` | Mountain snow (anchor) |
| `--c-15` | `#f5e2c4` | Desk lamp warm glow |
