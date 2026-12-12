// =============================================
// scenePainters.ts - 320x180 pixel-art atmospheric animation painters for all 6 scenes
// =============================================
// Every painter renders strictly on the 320x180 logical pixel grid using
// CSS palette colors resolved from the active scene root (zero hardcoded hex).

import type { SceneId } from "@/types/lantern";

export const STAGE_W = 320;
export const STAGE_H = 180;

export interface ScenePaintContext {
  ctx: CanvasRenderingContext2D;
  timeSec: number;
  momentum: number;
  sprintProgress: number;
  palette: readonly string[];
}

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  ctx.globalAlpha = Math.min(1, Math.max(0, alpha));
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function pick(palette: readonly string[], index: number): string {
  return palette[Math.min(palette.length - 1, Math.max(0, index))] ?? palette[0] ?? "currentColor";
}

function paintEmberCabin({ ctx, timeSec, momentum, sprintProgress, palette }: ScenePaintContext): void {
  const starColor = pick(palette, 15);
  const emberBright = pick(palette, 15);
  const emberWarm = pick(palette, 14);
  const emberDeep = pick(palette, 13);
  const smokeColor = pick(palette, 5);
  const snowColor = pick(palette, 11);

  // Subtle twinkling night stars across upper sky
  for (let i = 0; i < 18; i++) {
    const sx = 12 + hash(i * 3.1) * 296;
    const sy = 6 + hash(i * 7.3) * 46;
    const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(timeSec * (0.7 + hash(i) * 1.1) + i * 2.1));
    px(ctx, sx, sy, 1, 1, starColor, twinkle * (0.65 + sprintProgress * 0.35));
  }

  // Soft rising chimney smoke puffs
  for (let i = 0; i < 8; i++) {
    const cycle = (timeSec * 0.16 + i / 8) % 1;
    const x = 62 + Math.sin(cycle * 5.2 + i) * 5 + cycle * 9;
    const y = 84 - cycle * 56;
    const size = 2 + Math.floor(cycle * 4);
    const alpha = Math.sin(cycle * Math.PI) * (0.28 + momentum * 0.14);
    px(ctx, x, y, size, Math.max(2, size - 1), smokeColor, alpha);
  }

  // Glowing chimney and hearth embers drifting upward
  const emberCount = 14 + Math.round(momentum * 8);
  for (let i = 0; i < emberCount; i++) {
    const speed = 0.14 + hash(i * 4.7) * 0.18;
    const cycle = (timeSec * speed + hash(i * 9.3)) % 1;
    const originX = i % 3 === 0 ? 58 + hash(i) * 14 : 38 + hash(i * 2.3) * 78;
    const x = originX + Math.sin(timeSec * 1.4 + i * 1.9) * 6 + cycle * 8;
    const y = 128 - cycle * 96;
    const flicker = 0.5 + 0.5 * Math.sin(timeSec * 6 + i * 3);
    const alpha = Math.sin(cycle * Math.PI) * (0.55 + flicker * 0.4);
    const color = i % 3 === 0 ? emberBright : i % 3 === 1 ? emberWarm : emberDeep;
    px(ctx, x, y, i % 4 === 0 ? 2 : 1, 1, color, alpha);
  }

  // Gentle drifting winter forest snow / dust motes
  for (let i = 0; i < 22; i++) {
    const speed = 4 + hash(i * 5.3) * 6;
    const x = (hash(i * 11.1) * STAGE_W + Math.sin(timeSec * 0.7 + i) * 8 + timeSec * 2.5) % STAGE_W;
    const y = (hash(i * 13.7) * STAGE_H + timeSec * speed) % STAGE_H;
    px(ctx, x, y, 1, 1, snowColor, 0.22 + hash(i) * 0.25);
  }

  // Warm cabin window flicker shimmer
  const flicker = 0.12 + 0.12 * Math.sin(timeSec * 3.1) + 0.06 * Math.sin(timeSec * 7.3) + momentum * 0.14;
  const winXs = [44, 60, 79, 104];
  winXs.forEach((wx, idx) => {
    const litBoost = sprintProgress >= (idx + 1) * 0.25 ? 0.22 : 0;
    px(ctx, wx, 117, 9, 13, emberWarm, flicker + litBoost);
    px(ctx, wx + 2, 119, 5, 9, emberBright, (flicker + litBoost) * 0.9);
  });
}

function paintRainyCafe({ ctx, timeSec, momentum, sprintProgress, palette }: ScenePaintContext): void {
  const rainLight = pick(palette, 9);
  const rainDim = pick(palette, 8);
  const lampWarm = pick(palette, 14);
  const steamColor = pick(palette, 15);
  const rainOpacityScale = 1 - momentum * 0.22;

  // Multi-depth diagonal rain streaks on left and right cafe windows
  for (let i = 0; i < 42; i++) {
    const onLeft = i % 2 === 0;
    const bandX = onLeft ? 4 + hash(i * 3.7) * 68 : 246 + hash(i * 3.7) * 68;
    const speed = 55 + hash(i * 5.1) * 65;
    const len = 5 + Math.floor(hash(i * 2.9) * 8);
    const t = (timeSec * speed + hash(i * 17.3) * 140) % 130;
    const y = 8 + t;
    const x = bandX - t * 0.18;
    const isNear = i % 3 === 0;
    px(ctx, x, y, 1, len, isNear ? rainLight : rainDim, (isNear ? 0.58 : 0.34) * rainOpacityScale);

    // Tiny window-sill splash pixel when rain hits sill
    if (y + len > 128 && y < 134) {
      px(ctx, x - 1, 132, 3, 1, rainLight, 0.35 * rainOpacityScale);
    }
  }

  // Slow glass condensation droplets trickling down window panes
  for (let i = 0; i < 12; i++) {
    const onLeft = i < 6;
    const x = onLeft ? 10 + hash(i * 8.3) * 56 : 254 + hash(i * 8.3) * 56;
    const y = 16 + ((timeSec * (3 + hash(i) * 4) + hash(i * 4.1) * 110) % 112);
    px(ctx, x, y, 1, 2, rainLight, 0.48 * rainOpacityScale);
  }

  // Warm pendant lamp shimmer cones
  const lampFlicker = 0.14 + 0.08 * Math.sin(timeSec * 2.4) + momentum * 0.16;
  px(ctx, 32, 26, 20, 6, lampWarm, lampFlicker * 0.65);
  px(ctx, 268, 26, 20, 6, lampWarm, lampFlicker * 0.65);

  // Rising coffee cup steam curls (more cups steam during sprint)
  const cups = [
    { x: 35, y: 144, threshold: 0 },
    { x: 288, y: 144, threshold: 0.25 },
    { x: 56, y: 146, threshold: 0.5 },
    { x: 262, y: 146, threshold: 0.75 },
  ];
  cups.forEach((cup, idx) => {
    if (cup.threshold > 0 && sprintProgress < cup.threshold) return;
    for (let s = 0; s < 5; s++) {
      const cycle = (timeSec * 0.32 + s / 5 + idx * 0.2) % 1;
      const sx = cup.x + Math.sin(cycle * 6 + idx) * 2.2;
      const sy = cup.y - cycle * 22;
      px(ctx, sx, sy, 1, 2, steamColor, Math.sin(cycle * Math.PI) * 0.52);
    }
  });
}

function paintNightForest({ ctx, timeSec, momentum, sprintProgress, palette }: ScenePaintContext): void {
  const glowBright = pick(palette, 15);
  const glowTeal = pick(palette, 10);
  const mistColor = pick(palette, 7);

  // Drifting moonlit mist ribbons across lower clearing
  for (let i = 0; i < 5; i++) {
    const mx = ((timeSec * (2.2 + i * 0.6) + i * 74) % (STAGE_W + 90)) - 90;
    const my = 122 + i * 9;
    px(ctx, mx, my, 64 + i * 10, 3, mistColor, 0.09 + sprintProgress * 0.05);
  }

  // Bioluminescent fireflies with pulsing pixel halos (gather with momentum)
  const fireflyCount = 18 + Math.round(momentum * 14);
  for (let i = 0; i < fireflyCount; i++) {
    const baseX = 14 + hash(i * 4.3) * 292;
    const baseY = 42 + hash(i * 7.9) * 124;
    const fx = baseX + Math.sin(timeSec * (0.45 + hash(i) * 0.5) + i * 1.7) * 14;
    const fy = baseY + Math.cos(timeSec * (0.35 + hash(i * 2) * 0.4) + i * 2.3) * 9;
    const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(timeSec * (1.2 + hash(i * 3) * 1.4) + i));
    // Soft outer halo pixel cross
    px(ctx, fx - 1, fy, 3, 1, glowTeal, pulse * 0.28);
    px(ctx, fx, fy - 1, 1, 3, glowTeal, pulse * 0.28);
    // Crisp bright center pixel
    px(ctx, fx, fy, 1, 1, i % 3 === 0 ? glowBright : glowTeal, pulse * 0.92);
  }

  // Rising bioluminescent fern spores along bottom edges
  const sporeCount = 10 + Math.round(sprintProgress * 12);
  for (let i = 0; i < sporeCount; i++) {
    const cycle = (timeSec * (0.12 + hash(i) * 0.1) + hash(i * 6.1)) % 1;
    const sx = i % 2 === 0 ? 8 + hash(i * 5.7) * 84 : 228 + hash(i * 5.7) * 84;
    const sy = 176 - cycle * 44;
    px(ctx, sx + Math.sin(cycle * 5 + i) * 3, sy, 1, 1, glowTeal, Math.sin(cycle * Math.PI) * 0.55);
  }
}

function paintLamplightField({ ctx, timeSec, momentum, sprintProgress, palette }: ScenePaintContext): void {
  const starColor = pick(palette, 15);
  const lampGold = pick(palette, 14);
  const grassLit = pick(palette, 9);
  const grassDark = pick(palette, 5);

  // Twinkling starry sky (brightens with sprint)
  const starCount = 24 + Math.round(sprintProgress * 18);
  for (let i = 0; i < starCount; i++) {
    const sx = 8 + hash(i * 5.1) * 304;
    const sy = 6 + hash(i * 8.7) * 86;
    const twinkle = 0.2 + 0.75 * (0.5 + 0.5 * Math.sin(timeSec * (0.6 + hash(i) * 1.3) + i * 3.1));
    px(ctx, sx, sy, 1, 1, starColor, twinkle * 0.8);
  }

  // Quiet shooting star every ~14 seconds across upper right sky
  const shootPhase = (timeSec % 14) / 14;
  if (shootPhase < 0.09) {
    const p = shootPhase / 0.09;
    const sx = 220 + p * 70;
    const sy = 14 + p * 26;
    const alpha = Math.sin(p * Math.PI) * 0.85;
    px(ctx, sx, sy, 2, 1, starColor, alpha);
    px(ctx, sx - 4, sy - 1, 4, 1, starColor, alpha * 0.55);
    px(ctx, sx - 9, sy - 3, 5, 1, starColor, alpha * 0.25);
  }

  // Warm moths / light motes orbiting gently around the street lamp (left third)
  const mothCount = 7 + Math.round(momentum * 6);
  for (let i = 0; i < mothCount; i++) {
    const angle = timeSec * (0.8 + hash(i) * 0.9) + i * 1.4;
    const radiusX = 6 + hash(i * 3.3) * (16 + momentum * 8);
    const radiusY = 4 + hash(i * 5.1) * 11;
    const mx = 62 + Math.cos(angle) * radiusX;
    const my = 62 + Math.sin(angle * 1.3) * radiusY;
    px(ctx, mx, my, 1, 1, lampGold, 0.45 + 0.4 * Math.sin(timeSec * 3 + i));
  }

  // Drifting windblown grass seeds across the field
  for (let i = 0; i < 14; i++) {
    const x = (timeSec * (9 + hash(i) * 7) + hash(i * 9.1) * STAGE_W) % STAGE_W;
    const y = 112 + hash(i * 4.7) * 58 + Math.sin(timeSec * 1.5 + i) * 4;
    px(ctx, x, y, 2, 1, lampGold, 0.28);
  }

  // Rolling wind wave across pixel grass tips along bottom edge
  for (let x = 2; x < STAGE_W; x += 6) {
    const gust = Math.sin(timeSec * 1.6 - x * 0.045);
    const tipX = x + gust * 2.5;
    const baseY = 166 + (hash(x) * 8);
    const isNearLamp = x < 115;
    px(ctx, tipX, baseY, 1, 6, isNearLamp ? grassLit : grassDark, 0.42);
  }
}

function paintNeonDesk({ ctx, timeSec, momentum, sprintProgress, palette }: ScenePaintContext): void {
  const neonGreen = pick(palette, 14);
  const neonBright = pick(palette, 15);
  const rainBlue = pick(palette, 9);
  const beaconWarm = pick(palette, 12);

  // Distant rain falling outside the wide city window
  for (let i = 0; i < 34; i++) {
    const rx = 56 + hash(i * 4.1) * 208;
    const speed = 42 + hash(i * 6.3) * 46;
    const t = (timeSec * speed + hash(i * 11.7) * 98) % 98;
    px(ctx, rx - t * 0.14, 10 + t, 1, 5, rainBlue, 0.28);
  }

  // Distant cyberpunk skyscraper blinking roof beacons
  const towers = [
    { x: 88, y: 42 }, { x: 122, y: 34 }, { x: 164, y: 48 },
    { x: 204, y: 36 }, { x: 238, y: 44 },
  ];
  towers.forEach((tower, idx) => {
    const blink = Math.sin(timeSec * (1.2 + idx * 0.35) + idx * 2) > 0.35 ? 0.78 : 0.18;
    px(ctx, tower.x, tower.y, 1, 1, idx % 2 === 0 ? neonGreen : beaconWarm, blink);
  });

  // Moving CRT scanline band on left & right edge monitors
  const scanY = 104 + ((timeSec * 14) % 44);
  px(ctx, 10, scanY, 44, 1, neonBright, 0.22 + momentum * 0.18);
  px(ctx, 266, scanY, 44, 1, neonBright, 0.22 + momentum * 0.18);

  // Scrolling mini pixel code lines on side monitors (speeds up with momentum)
  const scrollSpeed = 4 + momentum * 12;
  for (let row = 0; row < 6; row++) {
    const ry = 108 + ((row * 7 + timeSec * scrollSpeed) % 38);
    const lenL = 8 + Math.floor(hash(row * 7.1) * 24);
    const lenR = 8 + Math.floor(hash(row * 9.3) * 24);
    px(ctx, 14, ry, lenL, 1, neonGreen, 0.32 + momentum * 0.32);
    px(ctx, 270, ry, lenR, 1, neonGreen, 0.28 + sprintProgress * 0.34);
  }

  // Blinking terminal cursor + hardware status LEDs
  if (Math.sin(timeSec * 3.6) > 0) {
    px(ctx, 18, 138, 3, 4, neonBright, 0.72);
  }
  const ledPulse = 0.4 + 0.5 * (0.5 + 0.5 * Math.sin(timeSec * 2.2));
  px(ctx, 56, 152, 2, 1, neonBright, ledPulse);
  px(ctx, 262, 152, 2, 1, neonGreen, 1 - ledPulse * 0.5);
}

function paintFujiWindow({ ctx, timeSec, momentum, sprintProgress, palette }: ScenePaintContext): void {
  const cloudRose = pick(palette, 13);
  const cloudSoft = pick(palette, 11);
  const starColor = pick(palette, 15);
  const lampGlow = pick(palette, 14);
  const birdColor = pick(palette, 3);

  // Slow layered dusk clouds drifting behind Mount Fuji
  for (let i = 0; i < 6; i++) {
    const speed = 1.6 + (i % 3) * 0.8;
    const cx = ((timeSec * speed + i * 62) % (STAGE_W + 70)) - 70;
    const cy = 54 + (i % 3) * 14 + hash(i) * 5;
    const w = 28 + (i % 3) * 14;
    px(ctx, cx, cy, w, 3, i % 2 === 0 ? cloudRose : cloudSoft, 0.24);
    px(ctx, cx + 6, cy - 2, w - 12, 2, cloudRose, 0.18);
  }

  // First evening stars emerging in the upper twilight sky
  const starCount = 12 + Math.round(sprintProgress * 16);
  for (let i = 0; i < starCount; i++) {
    const sx = 36 + hash(i * 4.9) * 248;
    const sy = 10 + hash(i * 6.7) * 44;
    const twinkle = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(timeSec * (0.8 + hash(i)) + i * 2.4));
    px(ctx, sx, sy, 1, 1, starColor, twinkle * (0.45 + sprintProgress * 0.5));
  }

  // Gentle floating evening breeze petals drifting diagonally past the window
  for (let i = 0; i < 12; i++) {
    const speed = 7 + hash(i * 5.7) * 6;
    const pxX = (STAGE_W - ((timeSec * speed + hash(i * 12.1) * STAGE_W) % STAGE_W));
    const pxY = (timeSec * (3.5 + hash(i) * 3) + hash(i * 8.3) * 140) % 148 + 12;
    px(ctx, pxX + Math.sin(timeSec * 2 + i) * 3, pxY, 2, 1, cloudRose, 0.48);
  }

  // Occasional distant bird pair gliding across the dusk horizon
  const birdCycle = (timeSec * 0.07) % 1;
  if (birdCycle < 0.72) {
    const bx = 28 + (birdCycle / 0.72) * 260;
    const by = 78 + Math.sin(timeSec * 2.2) * 2;
    const flap = Math.sin(timeSec * 5.5) > 0 ? -1 : 1;
    px(ctx, bx, by, 2, 1, birdColor, 0.62);
    px(ctx, bx - 2, by + flap, 2, 1, birdColor, 0.55);
    px(ctx, bx + 2, by + flap, 2, 1, birdColor, 0.55);
  }

  // Warm lower-right desk lamp shimmer (warms with momentum)
  const lampPulse = 0.22 + 0.08 * Math.sin(timeSec * 2.1) + momentum * 0.22;
  px(ctx, 276, 134, 14, 10, lampGlow, lampPulse * 0.5);
  px(ctx, 280, 136, 6, 5, starColor, lampPulse * 0.65);
}

const PAINTERS: Record<SceneId, (context: ScenePaintContext) => void> = {
  "ember-cabin": paintEmberCabin,
  "rainy-cafe": paintRainyCafe,
  "night-forest": paintNightForest,
  "lamplight-field": paintLamplightField,
  "neon-desk": paintNeonDesk,
  "fuji-window": paintFujiWindow,
};

export function paintSceneFrame(sceneId: SceneId, context: ScenePaintContext): void {
  context.ctx.clearRect(0, 0, STAGE_W, STAGE_H);
  PAINTERS[sceneId](context);
  context.ctx.globalAlpha = 1;
}
