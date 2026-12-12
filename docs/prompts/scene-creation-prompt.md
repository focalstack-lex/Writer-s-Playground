# Scene Creation Prompt for Coding Models

Copy the section "The Prompt" into a fresh session with a strong coding model (Claude Opus 5.5, Gemini 4 Neon, or similar). It is self-contained, but if the session has repository access, it should also read `docs/superpowers/specs/2026-12-12-lantern-design.md` first.

Context: language models like Claude Opus 5.5 and Gemini 4 Neon produce code, not image files. This prompt asks the model to build the six animated pixel scenes as layered React plus CSS art, which is exactly how the design spec ships them.

---

## The Prompt

You are a senior creative technologist and pixel artist. You are building the atmosphere layer for Lantern, a cozy pixel-art writing app. Your job: create six original animated pixel-art scenes as production-ready React components with layered CSS animation.

### Product context

Lantern is a calm writing environment for aspiring creatives. The writer sees a full-screen pixel scene behind a translucent text panel. The scene must feel like a quiet place to disappear into, never like a game HUD. Text readability always wins over spectacle.

### Deliverables

1. Six scene components in `src/components/scenes/art/`:
   - `EmberCabin.tsx`
   - `RainyCafe.tsx`
   - `NightForest.tsx`
   - `LamplightField.tsx`
   - `NeonDesk.tsx`
   - `FujiWindow.tsx`
2. One shared stylesheet `src/components/scenes/scenes.css` with all palettes, layers, and keyframes.
3. `docs/scenes.md`: for each scene, a mood line, its palette table, its animation layers, and its ambience pairing.
4. A thumbnail mode: each component accepts `size?: 'full' | 'thumb'` and renders the same art scaled for the scene picker.

### Technical constraints

- Logical canvas: 320 x 180 pixels, upscaled with `image-rendering: pixelated`. All art is expressed on this pixel grid using layered divs or absolutely positioned elements with pixel-aligned sizes.
- Palette: maximum 16 colors per scene, declared as CSS custom properties on the scene root, for example `--c-sky-1: #0b1020;`. No hardcoded hex values inside layer rules.
- Composition: keep the central 60 percent width and 50 percent height calm and low contrast, because the writing panel sits there. Put busy detail at the edges.
- Every scene is night or dusk. Average luminance stays low. Cream text (`#f2ead9`) must remain readable over the panel area.
- Layers per scene, back to front: sky, far, mid, near, foreground, particles. Each layer is its own element with a comment naming it.
- Animation: slow loops between 6 and 20 seconds, transform and opacity only (no layout animation). Examples: fireflies drifting, rain streaks, lamp flicker, monitor scanlines, grass sway, cloud drift, window rain, candle pulse.
- Respect `prefers-reduced-motion: reduce`: stop all animation and show the static frame.
- No text, no logos, no UI. No faces. Silhouettes are fine and welcome.
- Original art only. The mood references below are for feeling, never for copying.
- TypeScript strict. Functional components. No external animation libraries. No images, no canvas, no SVG sprites: CSS layers only.
- House style: no emojis, no em-dashes or en-dashes in comments or docs.

### The six scenes

1. Ember Cabin
   - Mood: a wooden cabin in a dark clearing, warm windows, a tall friendly silhouette at the tree line.
   - Palette anchors: `#0b1020` night indigo, `#f5b85c` window amber, `#3a2a22` cabin brown.
   - Ambience: fireplace crackle and night wind.
   - Motion: candle pulse in the windows, slow ember particles rising, faint tree sway.
2. Rainy Cafe
   - Mood: a warm cafe interior at dusk, rain running down the windows, empty tables, hanging lamps.
   - Palette anchors: `#141018` deep plum, `#e8a87c` lamp glow, `#8fb3a9` rain glass.
   - Ambience: cafe murmur and rain.
   - Motion: rain streaks on glass, lamp flicker, steam curls rising from a cup.
3. Night Forest
   - Mood: glowing teal foliage, fireflies, a path of soft light between dark trunks.
   - Palette anchors: `#071410` forest black, `#6ee7c8` glow teal, `#1f4d3d` moss.
   - Ambience: crickets and soft wind.
   - Motion: fireflies drifting on different speeds, glow breathing, canopy sway.
4. Lamplight Field
   - Mood: a single street lamp in tall grass under a starry sky, warm pool of light.
   - Palette anchors: `#0a0e1c` sky, `#f2c66d` lamp gold, `#232a1c` grass dark.
   - Ambience: wind through grass.
   - Motion: grass sway in staggered rows, lamp halo breathing, a few stars twinkling slowly.
5. Neon Desk
   - Mood: a cyberpunk workstation, green monitors, cables, a chair silhouette, city glow outside.
   - Palette anchors: `#05090b` room black, `#5cff9d` monitor green, `#1a3a4a` city haze.
   - Ambience: distant city hum and a soft synth pad.
   - Motion: monitor scanlines, blinking cursor blocks, slow city light drift, a pulsing status LED.
6. Fuji Window
   - Mood: a room window framing a pink sunset over a mountain, quiet interior edges.
   - Palette anchors: `#2a1730` dusk plum, `#f2a3a0` sunset rose, `#d8cfc0` mountain snow.
   - Ambience: evening breeze.
   - Motion: slow cloud drift, a bird crossing now and then, curtain breathing.

### Quality bar

- Each scene reads as a distinct place at a glance, even as a 160 x 90 thumbnail.
- No animation distracts from typing: nothing flashes, nothing moves fast, nothing loops shorter than 6 seconds.
- Palettes feel cohesive across the set: shared deep blacks, warm light sources, restrained saturation.
- The code is readable: layer comments, named keyframes, no magic numbers without a CSS variable.

### Output format

Output complete files, never placeholders or "rest of the code" comments. Start with `scenes.css`, then one component per scene, then `docs/scenes.md`. End with a short checklist confirming: six scenes, 16 colors max each, reduced motion handled, no hardcoded colors in layer rules, central area calm.
