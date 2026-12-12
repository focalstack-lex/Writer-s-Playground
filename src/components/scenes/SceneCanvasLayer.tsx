// =============================================
// SceneCanvasLayer.tsx - 15 FPS 320x180 pixelated atmospheric canvas overlay
// =============================================
import { useEffect, useRef } from "react";
import type { SceneId } from "@/types/lantern";
import { paintSceneFrame, STAGE_H, STAGE_W } from "./scenePainters";

export interface SceneCanvasLayerProps {
  sceneId: SceneId;
  momentum: number;
  sprintProgress: number;
  paused: boolean;
}

const TARGET_FRAME_MS = 1000 / 15; // Cozy 15 FPS pixel-art cadence

function readScenePalette(element: HTMLElement): string[] {
  const styles = getComputedStyle(element);
  const colors: string[] = [];
  for (let i = 0; i < 16; i++) {
    const val = styles.getPropertyValue(`--c-${i}`).trim();
    if (val) colors.push(val);
  }
  if (colors.length === 0) {
    const fallback = styles.getPropertyValue("--accent-scene").trim() || "currentColor";
    colors.push(fallback);
  }
  return colors;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function SceneCanvasLayer({
  sceneId,
  momentum,
  sprintProgress,
  paused,
}: SceneCanvasLayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const momentumRef = useRef(momentum);
  const sprintRef = useRef(sprintProgress);
  momentumRef.current = momentum;
  sprintRef.current = sprintProgress;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    const palette = readScenePalette(canvas);

    // Draw one calm static frame immediately when reduced motion or paused.
    if (paused || prefersReducedMotion()) {
      paintSceneFrame(sceneId, {
        ctx,
        timeSec: 3.5,
        momentum: momentumRef.current,
        sprintProgress: sprintRef.current,
        palette,
      });
      return;
    }

    let rafId = 0;
    let lastDraw = 0;
    const startMs = performance.now();

    const tick = (now: number) => {
      if (now - lastDraw >= TARGET_FRAME_MS) {
        lastDraw = now;
        paintSceneFrame(sceneId, {
          ctx,
          timeSec: (now - startMs) / 1000,
          momentum: momentumRef.current,
          sprintProgress: sprintRef.current,
          palette,
        });
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [sceneId, paused]);

  return (
    <canvas
      ref={canvasRef}
      width={STAGE_W}
      height={STAGE_H}
      className="lantern-scene-canvas"
      data-testid="scene-canvas"
      aria-hidden="true"
    />
  );
}
