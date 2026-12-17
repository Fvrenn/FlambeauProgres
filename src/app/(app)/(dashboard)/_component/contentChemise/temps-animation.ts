const DELTA_MAX = 1 / 30;

export function deltaAnimation(delta: number) {
  return Math.min(delta, DELTA_MAX);
}
