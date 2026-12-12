// =============================================
// SceneStage.tsx - Uniform pixel-art stage with crossfade and Living Scene overlays
// =============================================
import { useEffect, useRef, useState, type ComponentType, type CSSProperties } from "react";
import { getSceneById } from "@/lib/scenes";
import type { SceneId, ThemeMode } from "@/types/lantern";
import { EmberCabinOverlay } from "./overlays/EmberCabinOverlay";
import { FujiWindowOverlay } from "./overlays/FujiWindowOverlay";
import { LamplightFieldOverlay } from "./overlays/LamplightFieldOverlay";
import { NeonDeskOverlay } from "./overlays/NeonDeskOverlay";
import { NightForestOverlay } from "./overlays/NightForestOverlay";
import { RainyCafeOverlay } from "./overlays/RainyCafeOverlay";
import { SceneCanvasLayer } from "./SceneCanvasLayer";

export interface SceneStageProps {
  sceneId: SceneId;
  size?: "full" | "thumb";
  themeMode: ThemeMode;
  momentum?: number;
  sprintProgress?: number;
  livingEnabled?: boolean;
}

const SCENE_OVERLAYS: Record<SceneId, ComponentType> = {
  "ember-cabin": EmberCabinOverlay,
  "rainy-cafe": RainyCafeOverlay,
  "night-forest": NightForestOverlay,
  "lamplight-field": LamplightFieldOverlay,
  "neon-desk": NeonDeskOverlay,
  "fuji-window": FujiWindowOverlay,
};

const CROSSFADE_MS = 1250;

function clampUnit(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function SceneStage({
  sceneId,
  size = "full",
  themeMode,
  momentum = 0,
  sprintProgress = 0,
  livingEnabled = true,
}: SceneStageProps) {
  const isFull = size === "full";
  const isLiving = isFull && livingEnabled;
  const effectiveMomentum = isLiving ? clampUnit(momentum) : 0;
  const effectiveSprint = isLiving ? clampUnit(sprintProgress) : 0;

  const [previousSceneId, setPreviousSceneId] = useState<SceneId | null>(null);
  const [isTabHidden, setIsTabHidden] = useState(false);
  const lastSceneRef = useRef<SceneId>(sceneId);

  // Smooth 1.2s crossfade on scene change when full-stage and motion is allowed
  useEffect(() => {
    if (!isFull) {
      lastSceneRef.current = sceneId;
      return;
    }
    if (lastSceneRef.current === sceneId) return;

    const departing = lastSceneRef.current;
    lastSceneRef.current = sceneId;

    if (prefersReducedMotion()) {
      setPreviousSceneId(null);
      return;
    }

    setPreviousSceneId(departing);
    const timer = window.setTimeout(() => {
      setPreviousSceneId(null);
    }, CROSSFADE_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [sceneId, isFull]);

  // Pause non-essential CSS animations while the browser tab is hidden
  useEffect(() => {
    if (!isFull || typeof document === "undefined") return;
    const handleVisibility = () => {
      setIsTabHidden(document.hidden);
    };
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [isFull]);

  const activeScene = getSceneById(sceneId);
  const previousScene = previousSceneId ? getSceneById(previousSceneId) : null;
  const ActiveOverlay = SCENE_OVERLAYS[sceneId];

  const stageStyle = {
    "--momentum": String(effectiveMomentum),
    "--sprint-progress": String(effectiveSprint),
  } as CSSProperties;

  const stageClass = [
    "lantern-scene-stage",
    isFull ? "lantern-no-print" : "lantern-scene-stage-thumb",
    isTabHidden ? "lantern-scene-paused" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={stageClass}
      style={stageStyle}
      data-scene={sceneId}
      data-theme={themeMode}
      data-size={size}
      data-living={isLiving ? "on" : "off"}
      data-testid={isFull ? "scene-stage" : `scene-thumb-${sceneId}`}
      aria-hidden="true"
    >
      {/* Departing scene layer held underneath during the 1.2s crossfade */}
      {isFull && previousScene && (
        <div
          key={`prev-${previousScene.id}`}
          className="lantern-scene-layer lantern-scene-layer-departing"
          data-scene={previousScene.id}
        >
          <img
            src={previousScene.baseSrc}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="lantern-scene-base-img"
          />
        </div>
      )}

      {/* Active scene base plate and Living Scene overlay */}
      <div
        key={`active-${activeScene.id}`}
        className={
          isFull && previousScene
            ? "lantern-scene-layer lantern-scene-layer-entering"
            : "lantern-scene-layer"
        }
        data-scene={activeScene.id}
      >
        <img
          src={isFull ? activeScene.baseSrc : activeScene.thumbSrc}
          alt=""
          aria-hidden="true"
          decoding="async"
          loading={isFull ? "eager" : "lazy"}
          className="lantern-scene-base-img"
        />
        {isFull && (
          <SceneCanvasLayer
            sceneId={activeScene.id}
            momentum={effectiveMomentum}
            sprintProgress={effectiveSprint}
            paused={isTabHidden}
          />
        )}
        {isFull && <ActiveOverlay />}
      </div>

      {/* Soft ambient accent lift and Paper theme edge scrim */}
      {isFull && <div className="lantern-scene-glow" />}
      <div className="lantern-scene-scrim" />
    </div>
  );
}
