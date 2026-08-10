'use client';

import { useEffect, useState } from 'react';

/** How long one generation of branches takes to extend. */
export const LIMB_GROW_MS = 620;
/** Generations overlap slightly so the tree unfurls as one motion. */
export const GENERATION_STEP_MS = 460;
export const TRUNK_GROW_MS = 780;
export const ROOT_GROW_MS = 620;
export const FOLIAGE_GROW_MS = 520;

export interface GrowthWindow {
  start: number;
  duration: number;
}

export function limbWindow(depth: number, seed: number): GrowthWindow {
  return {
    start: TRUNK_GROW_MS + depth * GENERATION_STEP_MS + seed * 90,
    duration: LIMB_GROW_MS,
  };
}

export function foliageWindow(depth: number, seed: number): GrowthWindow {
  const limb = limbWindow(depth, seed);
  return { start: limb.start + limb.duration * 0.75, duration: FOLIAGE_GROW_MS };
}

export function totalGrowthDuration(maxDepth: number): number {
  const last = foliageWindow(maxDepth, 1);
  return last.start + last.duration + 150;
}

/** Eased 0..1 progress of a window at time `elapsed`. */
export function progressAt(elapsed: number, window: GrowthWindow): number {
  const raw = (elapsed - window.start) / window.duration;
  if (raw <= 0) return 0;
  if (raw >= 1) return 1;
  return 1 - Math.pow(1 - raw, 3); // easeOutCubic
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  );
}

/**
 * Drives the grow-in animation. Returns elapsed milliseconds, stopping the
 * rAF loop once the tree is fully grown so idle pages cost nothing.
 * Restarts whenever `resetKey` changes.
 */
export function useGrowthClock(duration: number, resetKey: string): number {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const reduced = prefersReducedMotion();
    const startedAt = performance.now();
    let frame = 0;

    // All state updates happen inside the frame callback: the first frame also
    // serves as the reset, so a changed resetKey restarts the growth.
    const tick = (now: number) => {
      if (reduced) {
        setElapsed(duration);
        return;
      }
      const next = now - startedAt;
      setElapsed(Math.min(next, duration));
      if (next < duration) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [duration, resetKey]);

  return elapsed;
}
