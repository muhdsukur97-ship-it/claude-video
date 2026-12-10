import { interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

/** Progress 0..1 untuk animasi masuk, bermula pada `delay` frame. */
export const useEnter = (delay = 0, opts: { damping?: number; dur?: number } = {}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({
    frame: frame - delay,
    fps,
    config: { damping: opts.damping ?? 16, stiffness: 170, mass: 0.7 },
    durationInFrames: opts.dur,
  });
};

/** Progress linear 0..1 antara frame a dan b (eased). */
export const useRange = (a: number, b: number) => {
  const frame = useCurrentFrame();
  return interpolate(frame, [a, b], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: (t) => 1 - Math.pow(1 - t, 3),
  });
};

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
