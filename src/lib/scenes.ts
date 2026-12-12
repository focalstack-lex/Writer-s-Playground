// =============================================
// scenes.ts - Canonical six-scene metadata registry
// =============================================
import type { SceneId, SceneMetadata } from "@/types/lantern";

export const SCENES: readonly SceneMetadata[] = [
  {
    id: "ember-cabin",
    name: "Ember Cabin",
    moodLine: "A wooden cabin in a dark clearing, warm windows, a quiet tree line.",
    ambienceLabel: "Fireplace crackle and night wind",
    baseSrc: "/scenes/ember-cabin-base.webp",
    thumbSrc: "/scenes/ember-cabin-thumb.webp",
  },
  {
    id: "rainy-cafe",
    name: "Rainy Cafe",
    moodLine: "A warm cafe interior at dusk with rain running down the windows.",
    ambienceLabel: "Cafe murmur and rain",
    baseSrc: "/scenes/rainy-cafe-base.webp",
    thumbSrc: "/scenes/rainy-cafe-thumb.webp",
  },
  {
    id: "night-forest",
    name: "Night Forest",
    moodLine: "Glowing teal foliage, drifting fireflies, and soft moss shadows.",
    ambienceLabel: "Crickets and soft wind",
    baseSrc: "/scenes/night-forest-base.webp",
    thumbSrc: "/scenes/night-forest-thumb.webp",
  },
  {
    id: "lamplight-field",
    name: "Lamplight Field",
    moodLine: "A single street lamp over tall swaying grass under a starry sky.",
    ambienceLabel: "Wind through grass",
    baseSrc: "/scenes/lamplight-field-base.webp",
    thumbSrc: "/scenes/lamplight-field-thumb.webp",
  },
  {
    id: "neon-desk",
    name: "Neon Desk",
    moodLine: "A quiet cyberpunk workstation with green monitors and distant city haze.",
    ambienceLabel: "Distant city hum and soft synth pad",
    baseSrc: "/scenes/neon-desk-base.webp",
    thumbSrc: "/scenes/neon-desk-thumb.webp",
  },
  {
    id: "fuji-window",
    name: "Fuji Window",
    moodLine: "A quiet wooden window framing a soft dusk sunset over a mountain.",
    ambienceLabel: "Evening breeze",
    baseSrc: "/scenes/fuji-window-base.webp",
    thumbSrc: "/scenes/fuji-window-thumb.webp",
  },
] as const;

export function getSceneById(id: SceneId): SceneMetadata {
  const match = SCENES.find((scene) => scene.id === id);
  return match ?? SCENES[0]!;
}
