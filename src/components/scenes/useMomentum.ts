// =============================================
// useMomentum.ts - Throttled 500ms React hook driving the Living Scene momentum signal
// =============================================
import { useCallback, useEffect, useRef, useState } from "react";
import {
  createMomentumState,
  recordInsertedChars,
  stepMomentum,
  type MomentumTrackerState,
} from "@/lib/momentum";

const MOMENTUM_TICK_MS = 500;
const MOMENTUM_PRECISION = 1000;

export interface UseMomentumResult {
  momentum: number;
  recordInsertion: (chars: number) => void;
  reset: () => void;
}

function roundMomentum(value: number): number {
  return Math.round(value * MOMENTUM_PRECISION) / MOMENTUM_PRECISION;
}

export function useMomentum(enabled: boolean): UseMomentumResult {
  const [momentum, setMomentum] = useState(0);
  const enabledRef = useRef<boolean>(enabled);
  const stateRef = useRef<MomentumTrackerState>(createMomentumState(Date.now()));

  enabledRef.current = enabled;

  const recordInsertion = useCallback((chars: number): void => {
    if (!enabledRef.current || chars <= 0) {
      return;
    }
    stateRef.current = recordInsertedChars(stateRef.current, chars, Date.now());
  }, []);

  const reset = useCallback((): void => {
    stateRef.current = createMomentumState(Date.now());
    setMomentum(0);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setMomentum(0);
      return;
    }

    // Re-anchor clock when resuming so idle time while paused does not create a dt spike.
    stateRef.current = {
      ...stateRef.current,
      lastTickAt: Date.now(),
    };

    const intervalId = window.setInterval(() => {
      const next = stepMomentum(stateRef.current, Date.now());
      stateRef.current = next;
      const quantized = roundMomentum(next.value);
      setMomentum((prev) => (prev === quantized ? prev : quantized));
    }, MOMENTUM_TICK_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [enabled]);

  return {
    momentum: enabled ? momentum : 0,
    recordInsertion,
    reset,
  };
}
