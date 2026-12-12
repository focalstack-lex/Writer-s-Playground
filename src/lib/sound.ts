// =============================================
// sound.ts - Sample-based Web Audio engine for real keyboard SFX and scene ambience
// =============================================
import type { SceneId, TypingPackId } from "@/types/lantern";

export interface KeystrokeEventLike {
  key: string;
  code?: string;
  repeat?: boolean;
  isComposing?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}

export interface TypingPackInfo {
  id: TypingPackId;
  label: string;
  description: string;
}

export const TYPING_PACKS: readonly TypingPackInfo[] = [
  { id: "mechanical", label: "Mechanical", description: "Real Everglide Oreo tactile switch recordings" },
  { id: "soft-laptop", label: "Soft Laptop", description: "Gentle recorded low-profile laptop keys" },
  { id: "typewriter", label: "Typewriter", description: "Recorded manual typewriter keys with carriage bell" },
  { id: "quill", label: "Quill", description: "Recorded pen nib strokes and paper touch" },
  { id: "pencil", label: "Pencil", description: "Recorded graphite pencil ticks, eraser, and paper slide" },
] as const;

const IGNORED_KEYS = new Set([
  "Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock", "NumLock", "ScrollLock",
  "Escape", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
  "Home", "End", "PageUp", "PageDown", "Insert", "ContextMenu",
  "Process", "Dead", "Unidentified", "Pause", "PrintScreen",
  "AudioVolumeMute", "AudioVolumeDown", "AudioVolumeUp",
]);

const FUNCTION_KEY_RE = /^F(?:[1-9]|1[0-9]|2[0-4])$/;
const CROSSFADE_SECONDS = 1.5;

export const AMBIENCE_URLS: Record<SceneId, string> = {
  "ember-cabin": "/sounds/ambience/ember-cabin.mp3",
  "rainy-cafe": "/sounds/ambience/rainy-cafe.mp3",
  "night-forest": "/sounds/ambience/night-forest.mp3",
  "lamplight-field": "/sounds/ambience/lamplight-field.mp3",
  "neon-desk": "/sounds/ambience/neon-desk.mp3",
  "fuji-window": "/sounds/ambience/fuji-window.mp3",
};

interface SpriteSlice {
  startSec: number;
  durationSec: number;
}

interface SpritePackAssets {
  kind: "sprite";
  buffer: AudioBuffer;
  slices: Record<string, SpriteSlice>;
  fallbackKeys: string[];
}

interface MultiFilePackAssets {
  kind: "files";
  keys: AudioBuffer[];
  space?: AudioBuffer;
  enter?: AudioBuffer;
  enterBell?: AudioBuffer;
  backspace?: AudioBuffer;
}

type LoadedPackAssets = SpritePackAssets | MultiFilePackAssets;

interface ActiveAmbience {
  sceneId: SceneId;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

interface MechvibesConfig {
  definitions?: Record<string, { timing?: Array<[number, number]> }>;
}

export function clampUnit(value: number, fallback = 0.5): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

export function shouldPlayKeystroke(event: KeystrokeEventLike): boolean {
  if (!event || typeof event.key !== "string" || event.key.length === 0) return false;
  if (event.repeat || event.isComposing) return false;
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  if (IGNORED_KEYS.has(event.key) || FUNCTION_KEY_RE.test(event.key)) return false;
  return true;
}

function getAudioContextCtor(): (new () => AudioContext) | null {
  if (typeof globalThis === "undefined") return null;
  const g = globalThis as unknown as {
    AudioContext?: new () => AudioContext;
    webkitAudioContext?: new () => AudioContext;
  };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

function jitterRate(percent: number): number {
  return 1 + (Math.random() * 2 - 1) * percent;
}

function parseMechvibesSlices(config: MechvibesConfig): {
  slices: Record<string, SpriteSlice>;
  fallbackKeys: string[];
} {
  const slices: Record<string, SpriteSlice> = {};
  const fallbackKeys: string[] = [];
  const defs = config.definitions ?? {};

  for (const [code, entry] of Object.entries(defs)) {
    const timing = entry.timing;
    if (!Array.isArray(timing) || timing.length === 0) continue;
    const first = timing[0];
    const last = timing[timing.length - 1];
    if (!first || !last) continue;
    const startSec = first[0] / 1000;
    const endSec = last[1] / 1000;
    const durationSec = Math.max(0.03, endSec - startSec);
    slices[code] = { startSec, durationSec };
    if (code.startsWith("Key")) {
      fallbackKeys.push(code);
    }
  }
  return { slices, fallbackKeys };
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private keyGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;

  private unlocked = false;
  private masterMuted = true;
  private keyVolume = 0.65;
  private ambienceVolume = 0.45;
  private typingPack: TypingPackId = "mechanical";
  private activeScene: SceneId = "ember-cabin";

  private packCache = new Map<TypingPackId, LoadedPackAssets>();
  private packLoading = new Map<TypingPackId, Promise<LoadedPackAssets | null>>();
  private ambienceCache = new Map<SceneId, AudioBuffer>();
  private ambienceLoading = new Map<SceneId, Promise<AudioBuffer | null>>();

  private currentAmbience: ActiveAmbience | null = null;
  private ambienceGeneration = 0;

  public isSupported(): boolean {
    return getAudioContextCtor() !== null;
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  public isMuted(): boolean {
    return this.masterMuted;
  }

  public getKeyVolume(): number {
    return this.keyVolume;
  }

  public getAmbienceVolume(): number {
    return this.ambienceVolume;
  }

  public getTypingPack(): TypingPackId {
    return this.typingPack;
  }

  public getScene(): SceneId {
    return this.activeScene;
  }

  public unlock(): boolean {
    if (!this.ctx) {
      const Ctor = getAudioContextCtor();
      if (!Ctor) return false;
      try {
        this.ctx = new Ctor();
        this.masterGain = this.ctx.createGain();
        this.keyGain = this.ctx.createGain();
        this.ambienceGain = this.ctx.createGain();

        this.keyGain.connect(this.masterGain);
        this.ambienceGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
      } catch (error) {
        console.warn("Web Audio initialization failed:", error);
        this.ctx = null;
        return false;
      }
    }

    if (this.ctx.state === "suspended" && typeof this.ctx.resume === "function") {
      void this.ctx.resume().catch((error) => {
        console.warn("AudioContext resume was rejected:", error);
      });
    }

    this.unlocked = true;
    this.applyVolumes();
    void this.ensurePackLoaded(this.typingPack);
    if (!this.masterMuted) {
      void this.startAmbienceForScene(this.activeScene);
    }
    return true;
  }

  public setKeyVolume(volume: number): void {
    this.keyVolume = clampUnit(volume, this.keyVolume);
    this.applyVolumes();
  }

  public setAmbienceVolume(volume: number): void {
    this.ambienceVolume = clampUnit(volume, this.ambienceVolume);
    this.applyVolumes();
  }

  public setMasterMuted(muted: boolean): void {
    this.masterMuted = Boolean(muted);
    this.applyVolumes();
    if (!this.unlocked) return;
    if (this.masterMuted) {
      this.stopAmbience();
    } else if (!this.currentAmbience || this.currentAmbience.sceneId !== this.activeScene) {
      void this.startAmbienceForScene(this.activeScene);
    }
  }

  public setTypingPack(pack: TypingPackId): void {
    this.typingPack = pack;
    if (this.unlocked) {
      void this.ensurePackLoaded(pack);
    }
  }

  public setScene(sceneId: SceneId): void {
    const changed = this.activeScene !== sceneId;
    this.activeScene = sceneId;
    if (!this.unlocked || this.masterMuted) return;
    if (changed || !this.currentAmbience) {
      void this.startAmbienceForScene(sceneId);
    }
  }

  public playKey(event: KeystrokeEventLike): void {
    if (!this.unlocked || this.masterMuted || this.keyVolume <= 0) return;
    if (!shouldPlayKeystroke(event)) return;
    if (!this.ctx || !this.keyGain) return;

    const loaded = this.packCache.get(this.typingPack);
    if (!loaded) {
      void this.ensurePackLoaded(this.typingPack);
      return;
    }

    const isSpace = event.key === " " || event.code === "Space";
    const isEnter = event.key === "Enter" || event.code === "Enter";
    const isBackspace = event.key === "Backspace" || event.code === "Backspace";
    const gainScale = isSpace ? 0.78 : 1.0;

    if (loaded.kind === "sprite") {
      const code =
        event.code && loaded.slices[event.code]
          ? event.code
          : isSpace && loaded.slices.Space
            ? "Space"
            : isEnter && loaded.slices.Enter
              ? "Enter"
              : isBackspace && loaded.slices.Backspace
                ? "Backspace"
                : loaded.fallbackKeys[Math.floor(Math.random() * loaded.fallbackKeys.length)];
      const slice = code ? loaded.slices[code] : undefined;
      if (!slice) return;
      this.playBuffer(loaded.buffer, gainScale, jitterRate(0.03), slice.startSec, slice.durationSec);
      return;
    }

    if (isEnter && loaded.enter) {
      this.playBuffer(loaded.enter, 1.0, jitterRate(0.02));
      if (loaded.enterBell) {
        this.playBuffer(loaded.enterBell, 0.55, 1.0);
      }
      return;
    }

    if (isBackspace && loaded.backspace) {
      this.playBuffer(loaded.backspace, 0.9, jitterRate(0.04));
      return;
    }

    if (isSpace && loaded.space) {
      this.playBuffer(loaded.space, gainScale, jitterRate(0.04));
      return;
    }

    const variant = loaded.keys[Math.floor(Math.random() * loaded.keys.length)];
    if (variant) {
      const jitter = this.typingPack === "quill" || this.typingPack === "pencil" ? 0.06 : 0.04;
      this.playBuffer(variant, gainScale, jitterRate(jitter));
    }
  }

  public playSprintChime(): void {
    if (!this.unlocked || this.masterMuted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.22;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.1);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 1.15);
    });
  }

  public dispose(): void {
    this.stopAmbience();
    if (this.ctx && typeof this.ctx.close === "function") {
      void this.ctx.close().catch((error) => {
        console.warn("AudioContext close warning:", error);
      });
    }
    this.ctx = null;
    this.masterGain = null;
    this.keyGain = null;
    this.ambienceGain = null;
    this.unlocked = false;
    this.packCache.clear();
    this.packLoading.clear();
    this.ambienceCache.clear();
    this.ambienceLoading.clear();
  }

  private playBuffer(
    buffer: AudioBuffer,
    gainScale: number,
    playbackRate: number,
    offsetSec?: number,
    durationSec?: number,
  ): void {
    if (!this.ctx || !this.keyGain) return;
    const source = this.ctx.createBufferSource();
    const env = this.ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = playbackRate;
    env.gain.value = gainScale;
    source.connect(env);
    env.connect(this.keyGain);
    if (offsetSec !== undefined && durationSec !== undefined) {
      source.start(0, offsetSec, durationSec);
    } else {
      source.start(0);
    }
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.keyGain || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.masterMuted ? 0 : 1, now, 0.03);
    this.keyGain.gain.setTargetAtTime(this.keyVolume, now, 0.03);
    this.ambienceGain.gain.setTargetAtTime(this.ambienceVolume * 0.55, now, 0.05);
  }

  private async fetchAndDecode(url: string): Promise<AudioBuffer | null> {
    if (!this.ctx || typeof fetch !== "function") return null;
    try {
      const response = await fetch(url);
      if (!response.ok) return null;
      const raw = await response.arrayBuffer();
      return await this.ctx.decodeAudioData(raw);
    } catch (error) {
      console.warn(`Audio sample load failed for ${url}:`, error);
      return null;
    }
  }

  private ensurePackLoaded(pack: TypingPackId): Promise<LoadedPackAssets | null> {
    const cached = this.packCache.get(pack);
    if (cached) return Promise.resolve(cached);
    const pending = this.packLoading.get(pack);
    if (pending) return pending;

    const loader = (async (): Promise<LoadedPackAssets | null> => {
      if (pack === "mechanical") {
        const [buffer, configRes] = await Promise.all([
          this.fetchAndDecode("/sounds/typing/mechanical/oreo.ogg"),
          typeof fetch === "function"
            ? fetch("/sounds/typing/mechanical/config.json").catch(() => null)
            : Promise.resolve(null),
        ]);
        if (!buffer || !configRes || !configRes.ok) return null;
        const config = (await configRes.json()) as MechvibesConfig;
        const { slices, fallbackKeys } = parseMechvibesSlices(config);
        const assets: SpritePackAssets = { kind: "sprite", buffer, slices, fallbackKeys };
        this.packCache.set(pack, assets);
        return assets;
      }

      const urlsByPack: Record<
        Exclude<TypingPackId, "mechanical">,
        { keys: string[]; space?: string; enter?: string; enterBell?: string; backspace?: string }
      > = {
        "soft-laptop": {
          keys: [
            "/sounds/typing/soft-laptop/key-1.wav",
            "/sounds/typing/soft-laptop/key-2.wav",
            "/sounds/typing/soft-laptop/key-3.wav",
          ],
          space: "/sounds/typing/soft-laptop/space.wav",
          enter: "/sounds/typing/soft-laptop/enter.wav",
        },
        typewriter: {
          keys: [
            "/sounds/typing/typewriter/key-1.mp3",
            "/sounds/typing/typewriter/key-2.mp3",
            "/sounds/typing/typewriter/key-3.mp3",
          ],
          backspace: "/sounds/typing/typewriter/backspace.mp3",
          enter: "/sounds/typing/typewriter/enter.mp3",
          enterBell: "/sounds/typing/typewriter/ding.mp3",
        },
        quill: {
          keys: ["/sounds/typing/quill/key-1.wav"],
          enter: "/sounds/typing/quill/enter.wav",
        },
        pencil: {
          keys: ["/sounds/typing/pencil/key-1.wav"],
          backspace: "/sounds/typing/pencil/backspace.wav",
          enter: "/sounds/typing/pencil/enter.wav",
        },
      };

      const spec = urlsByPack[pack];
      const keys = (await Promise.all(spec.keys.map((u) => this.fetchAndDecode(u)))).filter(
        (b): b is AudioBuffer => b !== null,
      );
      if (keys.length === 0) return null;

      const [space, enter, enterBell, backspace] = await Promise.all([
        spec.space ? this.fetchAndDecode(spec.space) : Promise.resolve(null),
        spec.enter ? this.fetchAndDecode(spec.enter) : Promise.resolve(null),
        spec.enterBell ? this.fetchAndDecode(spec.enterBell) : Promise.resolve(null),
        spec.backspace ? this.fetchAndDecode(spec.backspace) : Promise.resolve(null),
      ]);

      const assets: MultiFilePackAssets = {
        kind: "files",
        keys,
        space: space ?? undefined,
        enter: enter ?? undefined,
        enterBell: enterBell ?? undefined,
        backspace: backspace ?? undefined,
      };
      this.packCache.set(pack, assets);
      return assets;
    })();

    this.packLoading.set(pack, loader);
    void loader.finally(() => this.packLoading.delete(pack));
    return loader;
  }

  private ensureAmbienceLoaded(sceneId: SceneId): Promise<AudioBuffer | null> {
    const cached = this.ambienceCache.get(sceneId);
    if (cached) return Promise.resolve(cached);
    const pending = this.ambienceLoading.get(sceneId);
    if (pending) return pending;

    const loader = this.fetchAndDecode(AMBIENCE_URLS[sceneId]).then((buffer) => {
      if (buffer) this.ambienceCache.set(sceneId, buffer);
      return buffer;
    });
    this.ambienceLoading.set(sceneId, loader);
    void loader.finally(() => this.ambienceLoading.delete(sceneId));
    return loader;
  }

  private async startAmbienceForScene(sceneId: SceneId): Promise<void> {
    if (!this.ctx || !this.ambienceGain || !this.unlocked || this.masterMuted) return;
    const gen = ++this.ambienceGeneration;
    const buffer = await this.ensureAmbienceLoaded(sceneId);
    if (!buffer || gen !== this.ambienceGeneration || !this.ctx || !this.ambienceGain || this.masterMuted) {
      return;
    }

    const now = this.ctx.currentTime;
    const prev = this.currentAmbience;
    if (prev) {
      prev.gain.gain.cancelScheduledValues(now);
      prev.gain.gain.setValueAtTime(prev.gain.gain.value, now);
      prev.gain.gain.linearRampToValueAtTime(0.0001, now + CROSSFADE_SECONDS);
      window.setTimeout(() => {
        try {
          prev.source.stop();
          prev.source.disconnect();
          prev.gain.disconnect();
        } catch {
          // Source may already be stopped on dispose.
        }
      }, (CROSSFADE_SECONDS + 0.1) * 1000);
    }

    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(1, now + CROSSFADE_SECONDS);
    source.connect(gain);
    gain.connect(this.ambienceGain);
    source.start(now);

    this.currentAmbience = { sceneId, source, gain };
  }

  private stopAmbience(): void {
    this.ambienceGeneration += 1;
    const prev = this.currentAmbience;
    this.currentAmbience = null;
    if (!prev || !this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      prev.gain.gain.cancelScheduledValues(now);
      prev.gain.gain.setTargetAtTime(0.0001, now, 0.08);
      prev.source.stop(now + 0.25);
    } catch {
      // Source may already be stopped.
    }
  }
}

export const soundEngine = new SoundEngine();
