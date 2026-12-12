#!/usr/bin/env node
// =============================================
// pixelize-scenes.mjs - Deterministic 320x180 16-color Bayer WebP scene pipeline
// =============================================
import { existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { MAX_PALETTE_COLORS, SCENE_IDS, SCENE_PALETTES, hexToRgb } from "./scene-palettes.mjs";

const REPO_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const RAW_DIR = join(REPO_DIR, "assets", "scenes-raw");
const OUT_DIR = join(REPO_DIR, "public", "scenes");

const BASE_W = 320;
const BASE_H = 180;
const THUMB_W = 160;
const THUMB_H = 90;
const MAX_WEBP_BYTES = 60 * 1024;
const DITHER_STRENGTH = 20;

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const clampByte = (n) => (n < 0 ? 0 : n > 255 ? 255 : Math.round(n));

function mixRgb(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

function hash2d(x, y, seed = 1) {
  let n = Math.imul(x + 37, 374761393) + Math.imul(y + 17, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

class Canvas320 {
  constructor() {
    this.data = new Uint8Array(BASE_W * BASE_H * 4);
    for (let i = 3; i < this.data.length; i += 4) this.data[i] = 255;
  }
  set(x, y, rgb, alpha = 1) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= BASE_W || iy < 0 || iy >= BASE_H || alpha <= 0) return;
    const idx = (iy * BASE_W + ix) * 4;
    if (alpha >= 1) {
      this.data[idx] = clampByte(rgb[0]);
      this.data[idx + 1] = clampByte(rgb[1]);
      this.data[idx + 2] = clampByte(rgb[2]);
    } else {
      this.data[idx] = clampByte(this.data[idx] + (rgb[0] - this.data[idx]) * alpha);
      this.data[idx + 1] = clampByte(this.data[idx + 1] + (rgb[1] - this.data[idx + 1]) * alpha);
      this.data[idx + 2] = clampByte(this.data[idx + 2] + (rgb[2] - this.data[idx + 2]) * alpha);
    }
  }
  rect(x, y, w, h, rgb, alpha = 1) {
    for (let dy = 0; dy < h; dy += 1) {
      for (let dx = 0; dx < w; dx += 1) this.set(x + dx, y + dy, rgb, alpha);
    }
  }
  vGrad(y0, y1, topRgb, botRgb, x0 = 0, x1 = BASE_W) {
    const span = Math.max(1, y1 - y0);
    for (let y = y0; y < y1; y += 1) {
      const rgb = mixRgb(topRgb, botRgb, (y - y0) / span);
      for (let x = x0; x < x1; x += 1) this.set(x, y, rgb);
    }
  }
  glow(cx, cy, radius, rgb, maxAlpha) {
    const r2 = radius * radius;
    const x0 = Math.max(0, Math.floor(cx - radius));
    const x1 = Math.min(BASE_W - 1, Math.ceil(cx + radius));
    const y0 = Math.max(0, Math.floor(cy - radius));
    const y1 = Math.min(BASE_H - 1, Math.ceil(cy + radius));
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const d2 = (x - cx) * (x - cx) + (y - cy) * (y - cy);
        if (d2 >= r2) continue;
        const f = 1 - Math.sqrt(d2) / radius;
        this.set(x, y, rgb, f * f * maxAlpha);
      }
    }
  }
  pine(cx, baseY, height, halfW, darkRgb, litRgb) {
    for (let row = 0; row < height; row += 1) {
      const w = Math.max(1, Math.round((1 - row / height) * halfW * (((row % 11) / 11) * 0.35 + 0.65)));
      for (let dx = -w; dx <= w; dx += 1) {
        this.set(cx + dx, baseY - row, dx > w - 2 && row % 3 === 0 ? litRgb : darkRgb);
      }
    }
  }
}

function paintEmberCabin(c, p) {
  c.vGrad(0, 128, p[0], p[2]);
  c.vGrad(128, BASE_H, p[3], p[1]);
  c.glow(168, 108, 72, p[5], 0.28);
  for (const [i, tx] of [10, 32, 54, 78, 102, 224, 248, 270, 294, 312].entries()) {
    c.pine(tx, 136, 52 + (i % 3) * 16, 16, p[3], p[4]);
  }
  c.rect(36, 108, 82, 34, p[7]);
  for (let row = 0; row < 18; row += 1) {
    c.rect(32 + row * 2, 108 - row, 90 - row * 4, 1, row < 2 ? p[10] : p[8]);
  }
  c.rect(61, 84, 7, 14, p[6]);
  for (const wx of [45, 61, 80, 105]) {
    c.rect(wx - 1, 117, 9, 13, p[6]);
    c.rect(wx, 118, 7, 11, p[13]);
    c.rect(wx + 3, 118, 1, 11, p[7]);
    c.rect(wx, 123, 7, 1, p[7]);
  }
  c.glow(76, 126, 52, p[13], 0.34);
  c.rect(275, 118, 7, 34, p[0]);
  c.rect(276, 112, 5, 6, p[0]);
  c.pine(6, 178, 92, 22, p[0], p[3]);
  c.pine(308, 178, 102, 24, p[0], p[3]);
}

function paintRainyCafe(c, p) {
  c.vGrad(0, 130, p[0], p[2]);
  c.vGrad(130, BASE_H, p[3], p[0]);
  for (const wx of [4, 274]) {
    c.rect(wx - 2, 10, 46, 126, p[3]);
    c.vGrad(12, 134, p[6], p[8], wx, wx + 42);
    c.glow(wx + 18, 84, 18, p[12], 0.3);
    c.rect(wx + 20, 12, 3, 122, p[3]);
    c.rect(wx, 68, 42, 3, p[3]);
  }
  c.rect(58, 14, 204, 118, p[1]);
  for (const lx of [51, 269]) {
    c.rect(lx, 0, 2, 30, p[0]);
    c.rect(lx - 8, 30, 18, 6, p[11]);
    c.rect(lx - 5, 36, 12, 3, p[14]);
    c.glow(lx, 38, 44, p[13], 0.42);
  }
  c.rect(4, 148, 86, 32, p[4]);
  c.rect(230, 148, 86, 32, p[4]);
  for (const [cx, cy] of [[31, 143], [287, 143]]) {
    c.rect(cx, cy, 8, 6, p[15]);
  }
}

function paintNightForest(c, p) {
  c.vGrad(0, 126, p[0], p[12]);
  c.vGrad(126, BASE_H, p[2], p[0]);
  c.glow(160, 96, 86, p[13], 0.38);
  for (const [tx, tw] of [[0, 24], [32, 18], [58, 10], [252, 10], [270, 18], [296, 24]]) {
    c.rect(tx, 0, tw, BASE_H, p[1]);
    c.rect(tx + tw - 2, 0, 2, BASE_H, p[3]);
  }
  for (let x = 0; x < BASE_W; x += 6) {
    const edge = Math.abs(x - 160) / 160;
    const h = Math.round(14 + edge * 26 + hash2d(x, 4, 21) * 10);
    c.rect(x, BASE_H - h, 5, h, p[3]);
    c.rect(x + 1, BASE_H - h, 3, 5, p[5]);
    if (edge > 0.32 && x % 12 === 0) c.glow(x + 2, BASE_H - h, 16, p[9], 0.28);
  }
  c.glow(44, 152, 42, p[10], 0.24);
  c.glow(276, 154, 42, p[10], 0.24);
}

function paintLamplightField(c, p) {
  c.vGrad(0, 126, p[0], p[3]);
  for (let x = 0; x < BASE_W; x += 1) {
    const hill = Math.round(124 + Math.sin(x * 0.018) * 5);
    for (let y = hill; y < BASE_H; y += 1) c.set(x, y, y < hill + 10 ? p[5] : p[6]);
  }
  for (let i = 0; i < 30; i += 1) {
    const x = Math.floor(hash2d(i, 3, 33) * BASE_W);
    const y = Math.floor(hash2d(i, 4, 33) * 76);
    if (x > 96 && x < 236 && y > 38) continue;
    c.set(x, y, i % 4 === 0 ? p[15] : p[4], 0.85);
  }
  c.rect(59, 64, 3, 88, p[0]);
  c.rect(54, 50, 13, 12, p[13]);
  c.rect(56, 52, 9, 8, p[15]);
  c.rect(52, 47, 17, 3, p[0]);
  c.glow(60, 56, 58, p[14], 0.44);
  c.glow(64, 150, 62, p[13], 0.34);
  for (let x = 0; x < BASE_W; x += 2) {
    const bh = Math.round(20 + hash2d(x, 7, 33) * 26);
    const col = Math.abs(x - 60) < 46 ? p[10] : p[7];
    c.rect(x, BASE_H - bh, 1, bh, col);
  }
}

function paintNeonDesk(c, p) {
  c.vGrad(0, BASE_H, p[1], p[0]);
  c.rect(36, 20, 248, 100, p[2]);
  c.vGrad(22, 118, p[2], p[5], 38, 282);
  for (let x = 44; x < 276; x += 14) {
    const h = Math.round(24 + hash2d(x, 5, 55) * 44);
    c.rect(x, 118 - h, 11, h, p[3]);
  }
  c.rect(0, 126, BASE_W, 54, p[3]);
  for (const [mx, my, mw, mh] of [[16, 76, 22, 24], [14, 105, 22, 30], [40, 100, 30, 28], [250, 100, 30, 28], [284, 78, 22, 24], [284, 106, 22, 30]]) {
    c.rect(mx, my, mw, mh, p[4]);
    c.rect(mx + 2, my + 2, mw - 4, mh - 4, p[9]);
  }
  c.glow(38, 112, 44, p[12], 0.3);
  c.glow(282, 112, 44, p[12], 0.28);
  c.rect(128, 116, 64, 64, p[0]);
}

function paintFujiWindow(c, p) {
  c.vGrad(24, 96, p[3], p[6], 40, 280);
  c.vGrad(96, 156, p[7], p[11], 40, 280);
  for (let y = 120; y < 156; y += 1) {
    const dy = y - 120;
    const hw = Math.round(5 + dy * 2.1);
    for (let x = 190 - hw; x <= 190 + hw; x += 1) {
      c.set(x, y, dy < 12 ? p[14] : p[12]);
    }
  }
  c.rect(0, 0, BASE_W, 24, p[1]);
  c.rect(0, 24, 40, 134, p[1]);
  c.rect(280, 24, 40, 134, p[1]);
  c.rect(0, 156, BASE_W, 24, p[2]);
  c.rect(270, 138, 18, 14, p[10]);
  c.rect(273, 142, 12, 8, p[15]);
  c.glow(279, 146, 40, p[15], 0.38);
}

const PROCEDURAL_PAINTERS = {
  "ember-cabin": paintEmberCabin,
  "rainy-cafe": paintRainyCafe,
  "night-forest": paintNightForest,
  "lamplight-field": paintLamplightField,
  "neon-desk": paintNeonDesk,
  "fuji-window": paintFujiWindow,
};

function quantizeBayer(rgba, paletteRgb) {
  const out = Buffer.alloc(BASE_W * BASE_H * 4);
  const used = new Set();
  for (let y = 0; y < BASE_H; y += 1) {
    for (let x = 0; x < BASE_W; x += 1) {
      const idx = (y * BASE_W + x) * 4;
      const delta = (BAYER_4X4[y & 3][x & 3] / 16 - 0.5) * DITHER_STRENGTH;
      const r = clampByte(rgba[idx] + delta);
      const g = clampByte(rgba[idx + 1] + delta);
      const b = clampByte(rgba[idx + 2] + delta);
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < paletteRgb.length; i += 1) {
        const dr = r - paletteRgb[i][0];
        const dg = g - paletteRgb[i][1];
        const db = b - paletteRgb[i][2];
        const dist = dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114;
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }
      const chosen = paletteRgb[bestIdx];
      used.add(bestIdx);
      out[idx] = chosen[0];
      out[idx + 1] = chosen[1];
      out[idx + 2] = chosen[2];
      out[idx + 3] = 255;
    }
  }
  return { buffer: out, uniqueCount: used.size };
}

async function loadOrGenerateSceneBuffer(sceneId, paletteRgb) {
  const rawPath = join(RAW_DIR, `${sceneId}.png`);
  if (existsSync(rawPath)) {
    const { data } = await sharp(rawPath)
      .resize(BASE_W, BASE_H, { fit: "cover", position: "center", kernel: sharp.kernel.nearest })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    return { rgba: data, source: "raw-png" };
  }
  const canvas = new Canvas320();
  const painter = PROCEDURAL_PAINTERS[sceneId];
  if (!painter) throw new Error(`No procedural painter defined for scene "${sceneId}"`);
  painter(canvas, paletteRgb);
  return { rgba: canvas.data, source: "procedural-fallback" };
}

async function run() {
  mkdirSync(OUT_DIR, { recursive: true });
  for (const sceneId of SCENE_IDS) {
    const def = SCENE_PALETTES[sceneId];
    if (!def || def.colors.length > MAX_PALETTE_COLORS) {
      throw new Error(`Invalid or >${MAX_PALETTE_COLORS}-color palette for "${sceneId}"`);
    }
    const paletteRgb = def.colors.map((entry) => hexToRgb(entry.hex));
    const { rgba, source } = await loadOrGenerateSceneBuffer(sceneId, paletteRgb);
    const { buffer, uniqueCount } = quantizeBayer(rgba, paletteRgb);
    if (uniqueCount > MAX_PALETTE_COLORS) {
      throw new Error(`Quantized output for "${sceneId}" exceeded ${MAX_PALETTE_COLORS} colors`);
    }

    const basePath = join(OUT_DIR, `${sceneId}-base.webp`);
    const thumbPath = join(OUT_DIR, `${sceneId}-thumb.webp`);
    await sharp(buffer, { raw: { width: BASE_W, height: BASE_H, channels: 4 } })
      .webp({ lossless: true, effort: 6 })
      .toFile(basePath);
    await sharp(buffer, { raw: { width: BASE_W, height: BASE_H, channels: 4 } })
      .resize(THUMB_W, THUMB_H, { kernel: sharp.kernel.nearest })
      .webp({ lossless: true, effort: 6 })
      .toFile(thumbPath);

    const baseBytes = statSync(basePath).size;
    const thumbBytes = statSync(thumbPath).size;
    if (baseBytes > MAX_WEBP_BYTES || thumbBytes > MAX_WEBP_BYTES) {
      throw new Error(`${sceneId} WebP exceeded ${MAX_WEBP_BYTES} bytes`);
    }
    process.stdout.write(
      `[OK] ${sceneId.padEnd(16)} source=${source.padEnd(19)} colors=${uniqueCount}/${def.colors.length} base=${(baseBytes / 1024).toFixed(2)}KB thumb=${(thumbBytes / 1024).toFixed(2)}KB\n`,
    );
  }
}

run().catch((err) => {
  console.error("[pixelize-scenes] Failed:", err);
  process.exit(1);
});
