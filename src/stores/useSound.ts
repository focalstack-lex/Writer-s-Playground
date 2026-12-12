// =============================================
// useSound.ts - Zustand audio controller synced with persistent settings
// =============================================
import { create } from "zustand";
import {
  clampUnit,
  soundEngine,
  type KeystrokeEventLike,
} from "@/lib/sound";
import { useSettings } from "@/stores/useSettings";
import type { SceneId, Settings, TypingPackId } from "@/types/lantern";

export interface SoundStoreState {
  unlocked: boolean;
  activeSceneId: SceneId;
  unlockAndEnable: (sceneId?: SceneId) => boolean;
  toggleMute: (sceneId?: SceneId) => void;
  setTypingPack: (pack: TypingPackId) => void;
  setKeyVolume: (volume: number) => void;
  setAmbienceVolume: (volume: number) => void;
  syncScene: (sceneId: SceneId) => void;
  playKey: (event: KeystrokeEventLike) => void;
  playChime: () => void;
}

function applySettingsToEngine(settings: Settings): void {
  soundEngine.setTypingPack(settings.sound.typingPack);
  soundEngine.setKeyVolume(settings.sound.keyVolume);
  soundEngine.setAmbienceVolume(settings.sound.ambienceVolume);
  soundEngine.setMasterMuted(settings.sound.masterMuted);
  soundEngine.setScene(settings.sceneId);
}

const initialSettings = useSettings.getState().settings;
applySettingsToEngine(initialSettings);

export const useSound = create<SoundStoreState>((set, get) => ({
  unlocked: soundEngine.isUnlocked(),
  activeSceneId: initialSettings.sceneId,

  unlockAndEnable: (sceneId) => {
    const settings = useSettings.getState().settings;
    const targetScene = sceneId ?? get().activeSceneId ?? settings.sceneId;

    soundEngine.setTypingPack(settings.sound.typingPack);
    soundEngine.setKeyVolume(settings.sound.keyVolume);
    soundEngine.setAmbienceVolume(settings.sound.ambienceVolume);
    soundEngine.setMasterMuted(false);
    soundEngine.setScene(targetScene);

    const unlocked = soundEngine.unlock();
    set({ unlocked, activeSceneId: targetScene });
    void useSettings.getState().updateSound({
      enabled: true,
      masterMuted: false,
    });
    return unlocked;
  },

  toggleMute: (sceneId) => {
    const { unlocked, activeSceneId } = get();
    const { sound, sceneId: settingsScene } = useSettings.getState().settings;
    const targetScene = sceneId ?? activeSceneId ?? settingsScene;

    const needsUnlockOrUnmute =
      sound.masterMuted || (!unlocked && soundEngine.isSupported());

    if (needsUnlockOrUnmute) {
      get().unlockAndEnable(targetScene);
      return;
    }

    soundEngine.setMasterMuted(true);
    void useSettings.getState().updateSound({ masterMuted: true });
  },

  setTypingPack: (pack) => {
    soundEngine.setTypingPack(pack);
    void useSettings.getState().updateSound({ typingPack: pack });
  },

  setKeyVolume: (volume) => {
    const clamped = clampUnit(volume, soundEngine.getKeyVolume());
    soundEngine.setKeyVolume(clamped);
    void useSettings.getState().updateSound({ keyVolume: clamped });
  },

  setAmbienceVolume: (volume) => {
    const clamped = clampUnit(volume, soundEngine.getAmbienceVolume());
    soundEngine.setAmbienceVolume(clamped);
    void useSettings.getState().updateSound({ ambienceVolume: clamped });
  },

  syncScene: (sceneId) => {
    soundEngine.setScene(sceneId);
    if (get().activeSceneId !== sceneId) {
      set({ activeSceneId: sceneId });
    }
  },

  playKey: (event) => {
    soundEngine.playKey(event);
  },

  playChime: () => {
    soundEngine.playSprintChime();
  },
}));

// Keep soundEngine and activeSceneId synchronized whenever settings load or change.
useSettings.subscribe((state, prevState) => {
  if (state.settings.sound !== prevState.settings.sound) {
    soundEngine.setTypingPack(state.settings.sound.typingPack);
    soundEngine.setKeyVolume(state.settings.sound.keyVolume);
    soundEngine.setAmbienceVolume(state.settings.sound.ambienceVolume);
    soundEngine.setMasterMuted(state.settings.sound.masterMuted);
  }
  if (state.settings.sceneId !== prevState.settings.sceneId) {
    soundEngine.setScene(state.settings.sceneId);
    if (useSound.getState().activeSceneId !== state.settings.sceneId) {
      useSound.setState({ activeSceneId: state.settings.sceneId });
    }
  }
});
