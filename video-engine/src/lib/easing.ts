export type EasingFn = (t: number) => number;

export function clamp(value: number, min: number, max: number): number {
  if (min > max) {
    return Math.min(Math.max(value, max), min);
  }
  return Math.min(Math.max(value, min), max);
}

export function easeOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutQuad(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

export function easeOutQuart(t: number): number {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 4);
}

/**
 * Deterministic damped spring curve mapped over t in [0, 1].
 * Returns 0 at t <= 0, overshoots subtly around t ~ 0.35, and settles cleanly at 1.
 */
export function spring01(t: number, damping = 8, frequency = 11): number {
  const x = clamp(t, 0, 1);
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const decay = Math.exp(-damping * x);
  const raw = 1 - decay * Math.cos(frequency * x);
  const endCorrection = 1 - Math.exp(-damping) * Math.cos(frequency);
  return raw / endCorrection;
}

export function interpolate(
  value: number,
  inputRange: [number, number],
  outputRange: [number, number],
  easing?: EasingFn,
): number {
  const [inStart, inEnd] = inputRange;
  const [outStart, outEnd] = outputRange;
  if (inEnd === inStart) {
    return outEnd;
  }
  const rawProgress = clamp((value - inStart) / (inEnd - inStart), 0, 1);
  const eased = easing ? easing(rawProgress) : rawProgress;
  return outStart + (outEnd - outStart) * eased;
}
