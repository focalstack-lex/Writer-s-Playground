# Art Asset Provenance and Licenses

All visual scene assets shipped in `public/scenes/` are original compositions produced for Lantern under the Option A hybrid pixel-art pipeline (`docs/prompts/scene-creation-prompt.md`). No third-party stock artwork, ripped game sprites, or copyrighted reference images are shipped in this repository.

## Quantization Pipeline Parameters

- **Script:** `scripts/pixelize-scenes.mjs`
- **Palette Registry:** `scripts/scene-palettes.mjs` (enforced cap of 16 colors per scene)
- **Resize Kernel:** `sharp.kernel.nearest` (`fit: "cover"`, `position: "center"`)
- **Base Dimensions:** `320 x 180` px, lossless WebP (`effort: 6`, max 60 KB per file)
- **Thumbnail Dimensions:** `160 x 90` px, nearest-neighbor downscale of the quantized base, lossless WebP (`effort: 6`)
- **Dithering:** deterministic 4x4 Bayer ordered dithering (`DITHER_STRENGTH = 20`) with perceptual luminance-weighted RGB nearest-color matching (`0.299 R / 0.587 G / 0.114 B`)
- **Procedural Fallback:** when a raw PNG is absent from `assets/scenes-raw/<id>.png`, `scripts/pixelize-scenes.mjs` deterministically renders an original `320 x 180` procedural fallback plate using the same 16-color palette and Bayer quantizer

## Shipped Asset Inventory

| Scene ID | Raw Source | Palette Colors Used | Base Plate (`320x180`) | Thumb (`160x90`) | License / Origin |
| --- | --- | --- | --- | --- | --- |
| `ember-cabin` | `assets/scenes-raw/ember-cabin.png` | 16 / 16 | `public/scenes/ember-cabin-base.webp` (10.39 KB) | `public/scenes/ember-cabin-thumb.webp` (2.96 KB) | Original project asset generated from Lantern Stage 1 brief |
| `rainy-cafe` | `assets/scenes-raw/rainy-cafe.png` | 16 / 16 | `public/scenes/rainy-cafe-base.webp` (8.22 KB) | `public/scenes/rainy-cafe-thumb.webp` (2.52 KB) | Original project asset generated from Lantern Stage 1 brief |
| `night-forest` | `assets/scenes-raw/night-forest.png` | 14 / 16 | `public/scenes/night-forest-base.webp` (14.35 KB) | `public/scenes/night-forest-thumb.webp` (3.89 KB) | Original project asset generated from Lantern Stage 1 brief |
| `lamplight-field` | `assets/scenes-raw/lamplight-field.png` | 16 / 16 | `public/scenes/lamplight-field-base.webp` (7.94 KB) | `public/scenes/lamplight-field-thumb.webp` (2.22 KB) | Original project asset generated from Lantern Stage 1 brief |
| `neon-desk` | `assets/scenes-raw/neon-desk.png` | 16 / 16 | `public/scenes/neon-desk-base.webp` (9.44 KB) | `public/scenes/neon-desk-thumb.webp` (2.82 KB) | Original project asset generated from Lantern Stage 1 brief |
| `fuji-window` | `assets/scenes-raw/fuji-window.png` | 16 / 16 | `public/scenes/fuji-window-base.webp` (7.48 KB) | `public/scenes/fuji-window-thumb.webp` (2.35 KB) | Original project asset generated from Lantern Stage 1 brief |

## UI Icon Provenance

All UI vector icons are provided by `lucide-react` (ISC License) and imported exclusively through the centralized registry in `src/components/ui/icons.ts`.

## Regenerating Scene Plates

To swap or regenerate any scene plate while preserving pixel fidelity and palette discipline:

1. Place an original 16:9 PNG in `assets/scenes-raw/<id>.png` (never shipped directly to `public/`).
2. Run `node scripts/pixelize-scenes.mjs`.
3. Update this inventory table with the new file sizes and confirm visual quality via `npm run verify:ui`.
