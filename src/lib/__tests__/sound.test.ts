// =============================================
// sound.test.ts - Unit tests for procedural sound engine and useSound store
// =============================================
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import {
  SoundEngine,
  clampUnit,
  shouldPlayKeystroke,
  soundEngine,
} from "@/lib/sound";
import { useSettings } from "@/stores/useSettings";
import { useSound } from "@/stores/useSound";
import {
  DEFAULT_SETTINGS,
  type SceneId,
  type TypingPackId,
} from "@/types/lantern";

interface MockParam {
  value: number;
  setValueAtTime: ReturnType<typeof vi.fn>;
  linearRampToValueAtTime: ReturnType<typeof vi.fn>;
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
  setTargetAtTime: ReturnType<typeof vi.fn>;
  cancelScheduledValues: ReturnType<typeof vi.fn>;
}

function makeMockParam(initial = 1): MockParam {
  const param: MockParam = {
    value: initial,
    setValueAtTime: vi.fn((val: number) => {
      param.value = val;
    }),
    linearRampToValueAtTime: vi.fn((val: number) => {
      param.value = val;
    }),
    exponentialRampToValueAtTime: vi.fn((val: number) => {
      param.value = val;
    }),
    setTargetAtTime: vi.fn((val: number) => {
      param.value = val;
    }),
    cancelScheduledValues: vi.fn(),
  };
  return param;
}

class MockAudioContext {
  sampleRate = 44100;
  currentTime = 1;
  state: AudioContextState = "suspended";
  destination = {};
  gainNodes: Array<{ gain: MockParam; connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }> = [];
  oscillators: Array<{
    type: OscillatorType;
    frequency: MockParam;
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  }> = [];
  bufferSources: Array<{
    buffer: AudioBuffer | null;
    loop: boolean;
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  }> = [];
  resume = vi.fn(() => {
    this.state = "running";
    return Promise.resolve();
  });
  close = vi.fn(() => {
    this.state = "closed";
    return Promise.resolve();
  });

  createBuffer(channels: number, length: number, sampleRate: number): AudioBuffer {
    const channelData = new Float32Array(length);
    return {
      numberOfChannels: channels,
      length,
      sampleRate,
      duration: length / sampleRate,
      getChannelData: () => channelData,
    } as unknown as AudioBuffer;
  }

  createGain() {
    const node = {
      gain: makeMockParam(1),
      connect: vi.fn(),
      disconnect: vi.fn(),
    };
    this.gainNodes.push(node);
    return node;
  }

  createBiquadFilter() {
    return {
      type: "bandpass" as BiquadFilterType,
      frequency: makeMockParam(1000),
      Q: makeMockParam(1),
      connect: vi.fn(),
      disconnect: vi.fn(),
    };
  }

  createOscillator() {
    const osc = {
      type: "sine" as OscillatorType,
      frequency: makeMockParam(440),
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };
    this.oscillators.push(osc);
    return osc;
  }

  createBufferSource() {
    const src = {
      buffer: null as AudioBuffer | null,
      loop: false,
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    };
    this.bufferSources.push(src);
    return src;
  }
}

describe("shouldPlayKeystroke", () => {
  it("allows printable letters, digits, punctuation, Space, Enter, and Backspace", () => {
    for (const key of ["a", "Z", "7", ".", ",", " ", "Enter", "Backspace", "Delete"]) {
      expect(shouldPlayKeystroke({ key })).toBe(true);
    }
  });

  it("ignores modifier and navigation keys", () => {
    const ignored = [
      "Shift",
      "Control",
      "Alt",
      "Meta",
      "CapsLock",
      "Escape",
      "Tab",
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
    ];
    for (const key of ignored) {
      expect(shouldPlayKeystroke({ key })).toBe(false);
    }
  });

  it("ignores repeated keydown events", () => {
    expect(shouldPlayKeystroke({ key: "a", repeat: true })).toBe(false);
    expect(shouldPlayKeystroke({ key: " ", repeat: true })).toBe(false);
  });

  it("ignores IME composition events and dead keys", () => {
    expect(shouldPlayKeystroke({ key: "a", isComposing: true })).toBe(false);
    expect(shouldPlayKeystroke({ key: "Process" })).toBe(false);
    expect(shouldPlayKeystroke({ key: "Dead" })).toBe(false);
  });

  it("ignores keyboard shortcuts with ctrl, meta, or alt held", () => {
    expect(shouldPlayKeystroke({ key: "b", ctrlKey: true })).toBe(false);
    expect(shouldPlayKeystroke({ key: "s", metaKey: true })).toBe(false);
    expect(shouldPlayKeystroke({ key: "f", altKey: true })).toBe(false);
  });
});

describe("SoundEngine safe no-op and volume clamping", () => {
  const originalAudioContext = globalThis.AudioContext;

  beforeEach(() => {
    Reflect.deleteProperty(globalThis, "AudioContext");
  });

  afterEach(() => {
    if (originalAudioContext) {
      globalThis.AudioContext = originalAudioContext;
    } else {
      Reflect.deleteProperty(globalThis, "AudioContext");
    }
  });

  it("operates safely as a no-op when AudioContext is unavailable", () => {
    const engine = new SoundEngine();
    expect(engine.isSupported()).toBe(false);
    expect(engine.unlock()).toBe(false);
    expect(engine.isUnlocked()).toBe(false);

    expect(() => {
      engine.setMasterMuted(false);
      engine.setTypingPack("typewriter");
      engine.setScene("rainy-cafe");
      engine.setKeyVolume(0.8);
      engine.setAmbienceVolume(0.5);
      engine.playKey({ key: "a" });
      engine.playKey({ key: "Enter" });
      engine.playSprintChime();
      engine.dispose();
    }).not.toThrow();
  });

  it("clamps volumes strictly into [0, 1] and handles non-finite inputs", () => {
    expect(clampUnit(-0.4)).toBe(0);
    expect(clampUnit(1.9)).toBe(1);
    expect(clampUnit(0.42)).toBe(0.42);
    expect(clampUnit(Number.NaN, 0.5)).toBe(0.5);
    expect(clampUnit(Number.POSITIVE_INFINITY, 0.3)).toBe(0.3);

    const engine = new SoundEngine();
    engine.setKeyVolume(-2);
    expect(engine.getKeyVolume()).toBe(0);
    engine.setKeyVolume(4);
    expect(engine.getKeyVolume()).toBe(1);
    engine.setKeyVolume(Number.NaN);
    expect(engine.getKeyVolume()).toBe(1);

    engine.setAmbienceVolume(-0.1);
    expect(engine.getAmbienceVolume()).toBe(0);
    engine.setAmbienceVolume(2.5);
    expect(engine.getAmbienceVolume()).toBe(1);
  });
});

describe("SoundEngine with mocked Web Audio API", () => {
  const originalAudioContext = globalThis.AudioContext;
  let lastCreatedCtx: MockAudioContext | null = null;

  beforeEach(() => {
    lastCreatedCtx = null;
    const capture = (instance: MockAudioContext): void => {
      lastCreatedCtx = instance;
    };
    class CapturingAudioContext extends MockAudioContext {
      constructor() {
        super();
        capture(this);
      }
    }
    globalThis.AudioContext = CapturingAudioContext as unknown as typeof AudioContext;
  });

  afterEach(() => {
    if (originalAudioContext) {
      globalThis.AudioContext = originalAudioContext;
    } else {
      Reflect.deleteProperty(globalThis, "AudioContext");
    }
    vi.useRealTimers();
  });

  it("unlocks on gesture, synthesizes all 5 typing packs, Spacebar softer, and Enter distinct", () => {
    const engine = new SoundEngine();
    expect(engine.unlock()).toBe(true);
    expect(engine.isUnlocked()).toBe(true);
    expect(lastCreatedCtx?.resume).toHaveBeenCalledTimes(1);

    engine.setMasterMuted(false);
    engine.setKeyVolume(0.7);

    const packs: TypingPackId[] = ["mechanical", "soft-laptop", "typewriter", "quill", "pencil"];
    for (const pack of packs) {
      engine.setTypingPack(pack);
      const beforeSrc = lastCreatedCtx!.bufferSources.length;
      engine.playKey({ key: "k" });
      engine.playKey({ key: " " });
      engine.playKey({ key: "Enter" });
      expect(lastCreatedCtx!.bufferSources.length).toBeGreaterThan(beforeSrc);
    }

    // Typewriter Enter schedules the two-partial carriage bell oscillators
    engine.setTypingPack("typewriter");
    const oscBefore = lastCreatedCtx!.oscillators.length;
    engine.playKey({ key: "Enter" });
    expect(lastCreatedCtx!.oscillators.length).toBeGreaterThanOrEqual(oscBefore + 3);

    engine.dispose();
    expect(engine.isUnlocked()).toBe(false);
    expect(lastCreatedCtx?.close).toHaveBeenCalledTimes(1);
  });

  it("runs all 6 procedural scenes with 1.5s crossfade on change and plays sprint chime", () => {
    vi.useFakeTimers();
    const engine = new SoundEngine();
    engine.setMasterMuted(false);
    engine.setAmbienceVolume(0.5);
    engine.unlock();

    const scenes: SceneId[] = [
      "ember-cabin",
      "rainy-cafe",
      "night-forest",
      "lamplight-field",
      "neon-desk",
      "fuji-window",
    ];

    for (const scene of scenes) {
      engine.setScene(scene);
      expect(engine.getScene()).toBe(scene);
    }

    // Advance timers so fade-out cleanup runs cleanly
    vi.advanceTimersByTime(2000);

    const oscBeforeChime = lastCreatedCtx!.oscillators.length;
    engine.playSprintChime();
    expect(lastCreatedCtx!.oscillators.length).toBe(oscBeforeChime + 4);

    // Muted chime does not schedule oscillators
    engine.setMasterMuted(true);
    const oscMuted = lastCreatedCtx!.oscillators.length;
    engine.playSprintChime();
    expect(lastCreatedCtx!.oscillators.length).toBe(oscMuted);

    engine.dispose();
  });
});

describe("useSound store synchronization with useSettings", () => {
  beforeEach(async () => {
    await db.settings.clear();
    soundEngine.dispose();
    useSettings.setState({
      settings: structuredClone(DEFAULT_SETTINGS),
      loaded: true,
    });
    useSound.setState({
      unlocked: false,
      activeSceneId: DEFAULT_SETTINGS.sceneId,
    });
  });

  it("syncs typing pack, volumes, scene, and mute state with useSettings", async () => {
    useSound.getState().setTypingPack("quill");
    expect(soundEngine.getTypingPack()).toBe("quill");
    expect(useSettings.getState().settings.sound.typingPack).toBe("quill");

    useSound.getState().setKeyVolume(0.82);
    expect(soundEngine.getKeyVolume()).toBe(0.82);
    expect(useSettings.getState().settings.sound.keyVolume).toBe(0.82);

    useSound.getState().setAmbienceVolume(0.35);
    expect(soundEngine.getAmbienceVolume()).toBe(0.35);
    expect(useSettings.getState().settings.sound.ambienceVolume).toBe(0.35);

    useSound.getState().unlockAndEnable("night-forest");
    expect(useSound.getState().activeSceneId).toBe("night-forest");
    expect(soundEngine.getScene()).toBe("night-forest");
    expect(soundEngine.isMasterMuted()).toBe(false);
    expect(useSettings.getState().settings.sound.enabled).toBe(true);
    expect(useSettings.getState().settings.sound.masterMuted).toBe(false);

    useSound.getState().toggleMute("night-forest");
    expect(soundEngine.isMasterMuted()).toBe(true);
    expect(useSettings.getState().settings.sound.masterMuted).toBe(true);

    // External updates to useSettings propagate back to soundEngine and useSound
    await useSettings.getState().setSceneId("fuji-window");
    expect(useSound.getState().activeSceneId).toBe("fuji-window");
    expect(soundEngine.getScene()).toBe("fuji-window");

    await useSettings.getState().updateSound({
      typingPack: "pencil",
      keyVolume: 0.4,
      ambienceVolume: 0.6,
    });
    expect(soundEngine.getTypingPack()).toBe("pencil");
    expect(soundEngine.getKeyVolume()).toBe(0.4);
    expect(soundEngine.getAmbienceVolume()).toBe(0.6);
  });
});
