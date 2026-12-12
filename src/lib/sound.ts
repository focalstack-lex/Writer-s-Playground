// =============================================
// sound.ts - Self-contained procedural Web Audio API sound engine
// =============================================
import type { SceneId, TypingPackId } from "@/types/lantern";

export interface KeystrokeEventLike {
  key: string;
  repeat?: boolean;
  isComposing?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}

export interface TypingPackMeta {
  id: TypingPackId;
  label: string;
  description: string;
}

export const TYPING_PACKS: readonly TypingPackMeta[] = [
  { id: "mechanical", label: "Mechanical", description: "Crisp tactile clack with a resonant return." },
  { id: "soft-laptop", label: "Soft Laptop", description: "Quiet, muted low-profile keys." },
  { id: "typewriter", label: "Typewriter", description: "Heavy key strike with carriage bell on Enter." },
  { id: "quill", label: "Quill", description: "Dry, gentle nib scratch across parchment." },
  { id: "pencil", label: "Pencil", description: "Soft graphite grain on textured paper." },
] as const;

const IGNORED_KEYS = new Set<string>([
  "Shift", "Control", "Alt", "AltGraph", "Meta", "CapsLock", "Escape", "Tab",
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
  "Home", "End", "PageUp", "PageDown", "Insert", "ContextMenu",
  "NumLock", "ScrollLock", "Pause", "PrintScreen", "Fn", "FnLock",
  "Process", "Dead", "Unidentified",
  "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12",
]);

const CROSSFADE_SECONDS = 1.5;
const SPACEBAR_GAIN_RATIO = 0.75;
const VARIANT_SPREAD = [0.92, 0.96, 1.0, 1.04, 1.09] as const;

type NoiseKind = "white" | "warm" | "crackle";
type NoiseBank = Record<NoiseKind, AudioBuffer>;
type AudioContextCtor = typeof AudioContext;
type LoopRow = readonly [NoiseKind, BiquadFilterType, number, number, number, number?, number?];
type ToneRow = readonly [number, OscillatorType, number, number?];

const SCENE_AMBIENCE: Record<SceneId, { loops: readonly LoopRow[]; tones?: readonly ToneRow[] }> = {
  "ember-cabin": { loops: [["crackle", "bandpass", 1800, 0.9, 0.24], ["warm", "lowpass", 240, 0.7, 0.28, 0.14, 70], ["white", "bandpass", 420, 1.8, 0.04, 0.08, 120]] },
  "rainy-cafe": { loops: [["white", "bandpass", 2200, 0.6, 0.11, 0.09, 250], ["warm", "lowpass", 380, 0.9, 0.26, 0.18, 90], ["warm", "bandpass", 620, 2.2, 0.08, 0.22, 110]] },
  "night-forest": { loops: [["warm", "bandpass", 360, 1.3, 0.16, 0.07, 90]], tones: [[3920, "sine", 0.012, 2.6], [4180, "sine", 0.009, 1.9]] },
  "lamplight-field": { loops: [["warm", "bandpass", 460, 1.4, 0.22, 0.08, 160], ["white", "bandpass", 1600, 1.2, 0.055, 0.11, 320]] },
  "neon-desk": { loops: [["warm", "lowpass", 180, 0.8, 0.22]], tones: [[110, "sine", 0.032, 0.12], [164.81, "triangle", 0.016, 0.08], [220, "sine", 0.014, 0.06]] },
  "fuji-window": { loops: [["warm", "bandpass", 520, 1.1, 0.18, 0.06, 150], ["white", "highpass", 1200, 0.7, 0.03, 0.05, 180]], tones: [[329.63, "sine", 0.008, 0.07]] },
};

export function clampUnit(value: number, fallback = 0): number {
  if (!Number.isFinite(value)) return Math.min(1, Math.max(0, fallback));
  return Math.min(1, Math.max(0, value));
}

export function shouldPlayKeystroke(event: KeystrokeEventLike): boolean {
  if (!event || typeof event.key !== "string" || event.key.length === 0) return false;
  if (event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return false;
  return !IGNORED_KEYS.has(event.key);
}

function getAudioContextConstructor(): AudioContextCtor | null {
  if (typeof globalThis === "undefined") return null;
  const scope = globalThis as typeof globalThis & { webkitAudioContext?: AudioContextCtor };
  const ctor = scope.AudioContext ?? scope.webkitAudioContext;
  return typeof ctor === "function" ? ctor : null;
}

function createNoiseBank(ctx: AudioContext): NoiseBank {
  const rate = ctx.sampleRate || 44100;
  const fill = (secs: number, fn: () => number): AudioBuffer => {
    const buf = ctx.createBuffer(1, rate * secs, rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = fn();
    return buf;
  };
  let last = 0;
  return {
    white: fill(2, () => Math.random() * 2 - 1),
    warm: fill(4, () => {
      last = (last + 0.03 * (Math.random() * 2 - 1)) / 1.03;
      return Math.max(-1, Math.min(1, last * 4.5));
    }),
    crackle: fill(4, () => {
      const r = Math.random();
      const sign = Math.random() > 0.5 ? 1 : -1;
      return r > 0.9985 ? (Math.random() * 0.9 + 0.1) * sign : r > 0.994 ? Math.random() * 0.25 * sign : (Math.random() * 2 - 1) * 0.015;
    }),
  };
}

function createEnvelope(ctx: AudioContext, start: number, attack: number, dur: number, peak: number): GainNode {
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, start);
  env.gain.linearRampToValueAtTime(Math.max(0.0002, peak), start + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  return env;
}

function safeRelease(node: AudioNode, stoppable = false): void {
  if (stoppable) {
    try {
      (node as AudioScheduledSourceNode).stop();
    } catch {
      // Scheduled source may already have completed.
    }
  }
  try {
    node.disconnect();
  } catch {
    // Node may already be disconnected.
  }
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBank: NoiseBank | null = null;
  private masterGain: GainNode | null = null;
  private keyGain: GainNode | null = null;
  private ambienceBus: GainNode | null = null;
  private activeAmbience: { sceneId: SceneId; gain: GainNode; stop: () => void } | null = null;
  private fadeTimers = new Set<ReturnType<typeof setTimeout>>();

  private unlocked = false;
  private masterMuted = true;
  private keyVolume = 0.65;
  private ambienceVolume = 0.45;
  private typingPack: TypingPackId = "mechanical";
  private sceneId: SceneId = "ember-cabin";
  private lastVariant = -1;

  isSupported(): boolean { return getAudioContextConstructor() !== null; }
  isUnlocked(): boolean { return this.unlocked && this.ctx !== null; }
  getKeyVolume(): number { return this.keyVolume; }
  getAmbienceVolume(): number { return this.ambienceVolume; }
  isMasterMuted(): boolean { return this.masterMuted; }
  getTypingPack(): TypingPackId { return this.typingPack; }
  getScene(): SceneId { return this.sceneId; }

  unlock(): boolean {
    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) return false;
    if (!this.ctx) {
      try {
        const ctx = new AudioCtx();
        const [master, keys, ambience] = [ctx.createGain(), ctx.createGain(), ctx.createGain()];
        master.gain.value = this.masterMuted ? 0 : 1;
        keys.gain.value = this.keyVolume;
        ambience.gain.value = this.ambienceVolume;
        keys.connect(master);
        ambience.connect(master);
        master.connect(ctx.destination);
        this.ctx = ctx;
        this.masterGain = master;
        this.keyGain = keys;
        this.ambienceBus = ambience;
        this.noiseBank = createNoiseBank(ctx);
      } catch (error) {
        console.warn("Unable to initialize Web Audio context:", error);
        return false;
      }
    }
    if (this.ctx.state === "suspended" && typeof this.ctx.resume === "function") {
      void this.ctx.resume().catch((error: unknown) => {
        console.warn("Unable to resume Web Audio context:", error);
      });
    }
    this.unlocked = true;
    this.applyBusGains();
    this.ensureAmbienceRunning(false);
    return true;
  }

  setKeyVolume(volume: number): void {
    this.keyVolume = clampUnit(volume, this.keyVolume);
    this.applyBusGains();
  }

  setAmbienceVolume(volume: number): void {
    this.ambienceVolume = clampUnit(volume, this.ambienceVolume);
    this.applyBusGains();
    this.ensureAmbienceRunning(false);
  }

  setMasterMuted(muted: boolean): void {
    this.masterMuted = Boolean(muted);
    this.applyBusGains();
    this.ensureAmbienceRunning(false);
  }

  setTypingPack(pack: TypingPackId): void {
    this.typingPack = pack;
  }

  setScene(sceneId: SceneId): void {
    const changed = this.sceneId !== sceneId;
    this.sceneId = sceneId;
    if (!this.isUnlocked() || (this.activeAmbience && !changed)) return;
    if (!this.masterMuted && this.ambienceVolume > 0) {
      this.startSceneAmbience(sceneId, Boolean(this.activeAmbience));
    } else if (this.activeAmbience && changed) {
      this.stopActiveAmbience(false);
    }
  }

  playKey(event: KeystrokeEventLike): void {
    if (!this.isUnlocked() || this.masterMuted || this.keyVolume <= 0) return;
    if (!shouldPlayKeystroke(event) || !this.ctx || !this.keyGain || !this.noiseBank) return;

    const { ctx, keyGain: dest, noiseBank: bank } = this;
    const now = ctx.currentTime;
    const isEnter = event.key === "Enter";
    const gainScale = event.key === " " ? SPACEBAR_GAIN_RATIO : 1;
    const jitter = 1 + (Math.random() * 2 - 1) * 0.05;
    let variant = Math.floor(Math.random() * VARIANT_SPREAD.length);
    if (variant === this.lastVariant) variant = (variant + 1) % VARIANT_SPREAD.length;
    this.lastVariant = variant;
    const pitch = (VARIANT_SPREAD[variant] ?? 1) * jitter;

    if (this.typingPack === "mechanical") {
      this.playNoiseBurst(ctx, dest, bank.white, now, isEnter ? 0.036 : 0.024, (isEnter ? 1900 : 2800) * pitch, 2.2, 0.22 * gainScale);
      this.playOscEnvelope(ctx, dest, now, (isEnter ? 155 : 220) * pitch, (isEnter ? 75 : 110) * pitch, isEnter ? 0.065 : 0.042, 0.24 * gainScale, "triangle", 0.004);
      if (isEnter) this.playNoiseBurst(ctx, dest, bank.white, now + 0.02, 0.028, 1450 * pitch, 1.6, 0.18 * gainScale);
    } else if (this.typingPack === "soft-laptop") {
      this.playNoiseBurst(ctx, dest, bank.warm, now, isEnter ? 0.028 : 0.018, (isEnter ? 850 : 1150) * pitch, 1.1, 0.14 * gainScale);
      this.playOscEnvelope(ctx, dest, now, (isEnter ? 140 : 180) * pitch, 80 * pitch, isEnter ? 0.045 : 0.03, 0.11 * gainScale, "sine", 0.004);
    } else if (this.typingPack === "typewriter") {
      this.playNoiseBurst(ctx, dest, bank.white, now, 0.032, 3400 * pitch, 3.0, 0.28 * gainScale);
      this.playOscEnvelope(ctx, dest, now, 420 * pitch, 160 * pitch, 0.045, 0.22 * gainScale, "square", 0.004);
      if (isEnter) {
        this.playOscEnvelope(ctx, dest, now + 0.035, 2140 * jitter, 2140 * jitter, 0.72, 0.16 * gainScale, "sine", 0.008);
        this.playOscEnvelope(ctx, dest, now + 0.035, 4295 * jitter, 4295 * jitter, 0.38, 0.055 * gainScale, "sine", 0.008);
      }
    } else if (this.typingPack === "quill") {
      this.playNoiseBurst(ctx, dest, bank.white, now, isEnter ? 0.085 : 0.052, (isEnter ? 3100 : 4100) * pitch, 3.6, (isEnter ? 0.18 : 0.14) * gainScale);
    } else {
      const dur = isEnter ? 0.075 : 0.045;
      this.playNoiseBurst(ctx, dest, bank.white, now, dur, (isEnter ? 1900 : 2400) * pitch, 1.9, (isEnter ? 0.19 : 0.15) * gainScale);
      this.playNoiseBurst(ctx, dest, bank.warm, now + 0.005, dur * 0.8, 900 * pitch, 1.2, 0.1 * gainScale);
    }
  }

  playSprintChime(): void {
    if (!this.isUnlocked() || this.masterMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    for (const [freq, offset, peak, decay] of [[523.25, 0, 0.14, 1.4], [783.99, 0.24, 0.12, 1.8]] as const) {
      this.playOscEnvelope(this.ctx, this.masterGain, now + offset, freq, freq, decay, peak, "sine", 0.02);
      this.playOscEnvelope(this.ctx, this.masterGain, now + offset, freq * 2, freq * 2, decay * 0.8, peak * 0.18, "triangle", 0.02);
    }
  }

  dispose(): void {
    for (const timer of this.fadeTimers) clearTimeout(timer);
    this.fadeTimers.clear();
    this.stopActiveAmbience(false);
    if (this.ctx) {
      const closing = this.ctx;
      this.ctx = null;
      if (typeof closing.close === "function") {
        void closing.close().catch((error: unknown) => {
          console.warn("Unable to close Web Audio context cleanly:", error);
        });
      }
    }
    this.noiseBank = this.masterGain = this.keyGain = this.ambienceBus = null;
    this.unlocked = false;
  }

  private ensureAmbienceRunning(crossfade: boolean): void {
    if (this.isUnlocked() && !this.masterMuted && this.ambienceVolume > 0 && !this.activeAmbience) {
      this.startSceneAmbience(this.sceneId, crossfade);
    }
  }

  private applyBusGains(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(this.masterMuted ? 0 : 1, now, 0.03);
    this.keyGain?.gain.setTargetAtTime(this.keyVolume, now, 0.02);
    this.ambienceBus?.gain.setTargetAtTime(this.ambienceVolume, now, 0.06);
  }

  private playNoiseBurst(ctx: AudioContext, dest: AudioNode, buffer: AudioBuffer, start: number, dur: number, freq: number, q: number, peak: number): void {
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    src.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(Math.max(120, Math.min(12000, freq)), start);
    filter.Q.setValueAtTime(q, start);
    const env = createEnvelope(ctx, start, Math.min(0.006, dur * 0.25), dur, peak);
    src.connect(filter);
    filter.connect(env);
    env.connect(dest);
    src.start(start, Math.random() * Math.max(0, buffer.duration - dur - 0.05), dur + 0.02);
  }

  private playOscEnvelope(ctx: AudioContext, dest: AudioNode, start: number, f0: number, f1: number, dur: number, peak: number, type: OscillatorType, attack: number): void {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, start);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(30, f1), start + dur);
    const env = createEnvelope(ctx, start, attack, dur, peak);
    osc.connect(env);
    env.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.04);
  }

  private stopActiveAmbience(crossfade: boolean): void {
    const current = this.activeAmbience;
    if (!current) return;
    this.activeAmbience = null;
    if (!crossfade || !this.ctx) {
      current.stop();
      return;
    }
    const now = this.ctx.currentTime;
    current.gain.gain.cancelScheduledValues(now);
    current.gain.gain.setValueAtTime(current.gain.gain.value, now);
    current.gain.gain.linearRampToValueAtTime(0.0001, now + CROSSFADE_SECONDS);
    const timer = setTimeout(() => {
      this.fadeTimers.delete(timer);
      current.stop();
    }, Math.round(CROSSFADE_SECONDS * 1000) + 120);
    this.fadeTimers.add(timer);
  }

  private startSceneAmbience(sceneId: SceneId, crossfade: boolean): void {
    if (!this.ctx || !this.ambienceBus || !this.noiseBank) return;
    const { ctx, noiseBank: bank } = this;
    this.stopActiveAmbience(crossfade);
    const channelGain = ctx.createGain();
    const now = ctx.currentTime;
    channelGain.gain.setValueAtTime(0.0001, now);
    channelGain.gain.linearRampToValueAtTime(1, now + (crossfade ? CROSSFADE_SECONDS : 0.4));
    channelGain.connect(this.ambienceBus);

    const sources: AudioScheduledSourceNode[] = [];
    const nodes: AudioNode[] = [channelGain];
    const spec = SCENE_AMBIENCE[sceneId];
    const attachLfo = (rate: number, depth: number, target: AudioParam): void => {
      const [lfo, lfoGain] = [ctx.createOscillator(), ctx.createGain()];
      lfo.type = "sine";
      lfo.frequency.setValueAtTime(rate, now);
      lfoGain.gain.setValueAtTime(depth, now);
      lfo.connect(lfoGain);
      lfoGain.connect(target);
      lfo.start(now);
      sources.push(lfo);
      nodes.push(lfoGain);
    };

    for (const [noise, filterType, freq, q, level, lfoRate, lfoDepth] of spec.loops) {
      const [src, filter, gain] = [ctx.createBufferSource(), ctx.createBiquadFilter(), ctx.createGain()];
      src.buffer = bank[noise];
      src.loop = true;
      filter.type = filterType;
      filter.frequency.setValueAtTime(freq, now);
      filter.Q.setValueAtTime(q, now);
      gain.gain.setValueAtTime(level, now);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(channelGain);
      src.start(now, Math.random() * 0.5);
      sources.push(src);
      nodes.push(filter, gain);
      if (lfoRate && lfoDepth) attachLfo(lfoRate, lfoDepth, filter.frequency);
    }
    for (const [freq, type, level, modRate] of spec.tones ?? []) {
      const [osc, gain] = [ctx.createOscillator(), ctx.createGain()];
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(level, now);
      osc.connect(gain);
      gain.connect(channelGain);
      osc.start(now);
      sources.push(osc);
      nodes.push(gain);
      if (modRate) attachLfo(modRate, level * 0.45, gain.gain);
    }
    this.activeAmbience = {
      sceneId,
      gain: channelGain,
      stop: () => {
        for (const src of sources) safeRelease(src, true);
        for (const node of nodes) safeRelease(node);
      },
    };
  }
}

export const soundEngine = new SoundEngine();
