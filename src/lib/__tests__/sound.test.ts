// =============================================
// sound.test.ts - Unit tests for sample-based SoundEngine and useSound store
// =============================================
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AMBIENCE_URLS,
  SoundEngine,
  TYPING_PACKS,
  clampUnit,
  shouldPlayKeystroke,
} from "@/lib/sound";
import { useSettings } from "@/stores/useSettings";
import { useSound } from "@/stores/useSound";

class MockGainNode {
  gain = {
    value: 1,
    setValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  };
  connect = vi.fn();
  disconnect = vi.fn();
}

class MockBufferSourceNode {
  buffer: AudioBuffer | null = null;
  loop = false;
  playbackRate = { value: 1 };
  connect = vi.fn();
  disconnect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
}

class MockOscillatorNode {
  type = "sine";
  frequency = { setValueAtTime: vi.fn() };
  connect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
}

class MockAudioContext {
  currentTime = 1;
  state = "running";
  destination = {};
  sources: MockBufferSourceNode[] = [];
  oscillators: MockOscillatorNode[] = [];
  gains: MockGainNode[] = [];

  createGain = vi.fn(() => {
    const node = new MockGainNode();
    this.gains.push(node);
    return node as unknown as GainNode;
  });

  createBufferSource = vi.fn(() => {
    const node = new MockBufferSourceNode();
    this.sources.push(node);
    return node as unknown as AudioBufferSourceNode;
  });

  createOscillator = vi.fn(() => {
    const node = new MockOscillatorNode();
    this.oscillators.push(node);
    return node as unknown as OscillatorNode;
  });

  decodeAudioData = vi.fn(async () => ({ duration: 10 }) as unknown as AudioBuffer);
  resume = vi.fn(async () => undefined);
  close = vi.fn(async () => undefined);
}

describe("sample-based SoundEngine", () => {
  const originalAudioContext = globalThis.AudioContext;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    Object.defineProperty(globalThis, "AudioContext", {
      value: originalAudioContext,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(globalThis, "fetch", {
      value: originalFetch,
      configurable: true,
      writable: true,
    });
  });

  it("filters modifier keys, repeat events, shortcut chords, and IME composition", () => {
    expect(shouldPlayKeystroke({ key: "a" })).toBe(true);
    expect(shouldPlayKeystroke({ key: " " })).toBe(true);
    expect(shouldPlayKeystroke({ key: "Enter" })).toBe(true);
    expect(shouldPlayKeystroke({ key: "Backspace" })).toBe(true);

    expect(shouldPlayKeystroke({ key: "Shift" })).toBe(false);
    expect(shouldPlayKeystroke({ key: "Control" })).toBe(false);
    expect(shouldPlayKeystroke({ key: "F5" })).toBe(false);
    expect(shouldPlayKeystroke({ key: "a", repeat: true })).toBe(false);
    expect(shouldPlayKeystroke({ key: "a", isComposing: true })).toBe(false);
    expect(shouldPlayKeystroke({ key: "s", ctrlKey: true })).toBe(false);
    expect(shouldPlayKeystroke({ key: "Process" })).toBe(false);
  });

  it("clamps volume values safely and exposes all 5 packs and 6 ambience URLs", () => {
    expect(clampUnit(-0.5, 0.5)).toBe(0);
    expect(clampUnit(1.8, 0.5)).toBe(1);
    expect(clampUnit(Number.NaN, 0.4)).toBe(0.4);
    expect(TYPING_PACKS).toHaveLength(5);
    expect(Object.keys(AMBIENCE_URLS)).toHaveLength(6);
  });

  it("behaves as a safe no-op when AudioContext is unavailable", () => {
    Object.defineProperty(globalThis, "AudioContext", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    const engine = new SoundEngine();
    expect(engine.unlock()).toBe(false);
    expect(() => engine.playKey({ key: "a" })).not.toThrow();
    expect(() => engine.playSprintChime()).not.toThrow();
    engine.dispose();
  });

  it("loads Mechvibes sprite slices and plays real key slices plus looping ambience", async () => {
    const created: MockAudioContext[] = [];
    Object.defineProperty(globalThis, "AudioContext", {
      value: vi.fn(() => {
        const inst = new MockAudioContext();
        created.push(inst);
        return inst;
      }),
      configurable: true,
      writable: true,
    });

    Object.defineProperty(globalThis, "fetch", {
      value: vi.fn(async (url: string) => {
        if (url.endsWith("config.json")) {
          return {
            ok: true,
            json: async () => ({
              definitions: {
                KeyA: { timing: [[1000, 1060], [1060, 1120]] },
                Enter: { timing: [[2000, 2080], [2080, 2160]] },
              },
            }),
          };
        }
        return {
          ok: true,
          arrayBuffer: async () => new ArrayBuffer(16),
        };
      }),
      configurable: true,
      writable: true,
    });

    const engine = new SoundEngine();
    engine.setMasterMuted(false);
    expect(engine.unlock()).toBe(true);

    // Wait for async sample & ambience fetch/decode promises
    await new Promise((resolve) => setTimeout(resolve, 20));

    engine.playKey({ key: "a", code: "KeyA" });
    expect(created.length).toBeGreaterThan(0);
    const ctx = created[0]!;

    // At least one looping ambience source and one sliced keystroke source
    expect(ctx.sources.some((s) => s.loop === true)).toBe(true);
    expect(
      ctx.sources.some(
        (s) => s.start.mock.calls.some((args) => args[1] === 1 && Math.abs((args[2] as number) - 0.12) < 0.001),
      ),
    ).toBe(true);

    // Sprint chime plays harmonic bell
    engine.playSprintChime();
    expect(ctx.oscillators.length).toBe(2);

    engine.dispose();
  });

  it("synchronizes useSound actions with useSettings", async () => {
    await useSettings.getState().updateSound({ typingPack: "mechanical", keyVolume: 0.5 });
    useSound.getState().setTypingPack("typewriter");
    useSound.getState().setKeyVolume(0.8);
    useSound.getState().setAmbienceVolume(0.35);

    expect(useSettings.getState().settings.sound.typingPack).toBe("typewriter");
    expect(useSettings.getState().settings.sound.keyVolume).toBe(0.8);
    expect(useSettings.getState().settings.sound.ambienceVolume).toBe(0.35);
  });
});
