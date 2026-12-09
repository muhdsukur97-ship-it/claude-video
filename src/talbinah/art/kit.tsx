import React from "react";

export const OL = "#3B2C4F"; // outline ink
export const SW = 6;
export const SKIN = "#EDB98A";
export const SKIN_SHADE = "#D9996B";

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (t: number) => {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0..1 progress between two frames, eased */
export const prog = (f: number, a: number, b: number) => ease((f - a) / (b - a));
/** springy overshoot 0 -> 1 */
export const pop = (f: number, start: number, dur = 14) => {
  const t = clamp((f - start) / dur);
  if (t <= 0) return 0;
  return 1 + Math.sin(t * Math.PI * 1.25) * (1 - t) * 0.35 - (1 - t) * (1 - t) * (1 - t);
};
/** natural-looking blinks: closed for 4 frames roughly every `every` frames */
export const blinking = (f: number, seed = 0, every = 78) => (f + seed * 37) % every < 4;

/** two-bone inverse kinematics: shoulder -> elbow -> hand reaching for a target */
export function ik(sx: number, sy: number, tx: number, ty: number, l1: number, l2: number, bend = 1) {
  const dx = tx - sx, dy = ty - sy;
  let d = Math.hypot(dx, dy);
  d = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(l1 + l2 - 0.01, d));
  const a = Math.atan2(dy, dx);
  const b = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const a1 = a + bend * b;
  return { ex: sx + l1 * Math.cos(a1), ey: sy + l1 * Math.sin(a1), hx: sx + d * Math.cos(a), hy: sy + d * Math.sin(a) };
}

export const Arm: React.FC<{
  sx: number; sy: number; tx: number; ty: number; l1: number; l2: number; bend?: number;
  sleeve: string; width?: number; thumb?: boolean;
}> = ({ sx, sy, tx, ty, l1, l2, bend = 1, sleeve, width = 46, thumb }) => {
  const { ex, ey, hx, hy } = ik(sx, sy, tx, ty, l1, l2, bend);
  const path = `M ${sx} ${sy} L ${ex} ${ey} L ${hx} ${hy}`;
  return (
    <g>
      <path d={path} fill="none" stroke={OL} strokeWidth={width + SW * 2} strokeLinecap="round" strokeLinejoin="round" />
      <path d={path} fill="none" stroke={sleeve} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={hx} cy={hy} r={width * 0.52} fill={SKIN} stroke={OL} strokeWidth={SW} />
      {thumb && (
        <ellipse cx={hx} cy={hy - width * 0.6} rx={width * 0.18} ry={width * 0.34} fill={SKIN} stroke={OL} strokeWidth={SW - 1} />
      )}
    </g>
  );
};

/** four-point twinkle star */
export const Sparkle: React.FC<{ x: number; y: number; size: number; color?: string; rot?: number; opacity?: number }> = ({
  x, y, size, color = "#FFFFFF", rot = 0, opacity = 1,
}) => {
  const s = size, k = size * 0.22;
  return (
    <path
      transform={`translate(${x} ${y}) rotate(${rot})`}
      d={`M 0 ${-s} Q ${k} ${-k} ${s} 0 Q ${k} ${k} 0 ${s} Q ${-k} ${k} ${-s} 0 Q ${-k} ${-k} 0 ${-s} Z`}
      fill={color}
      opacity={opacity}
    />
  );
};

export const Heart: React.FC<{ x: number; y: number; size: number; color?: string; opacity?: number }> = ({
  x, y, size, color = "#FF6B8B", opacity = 1,
}) => (
  <path
    transform={`translate(${x} ${y}) scale(${size / 40})`}
    d="M 0 14 C -22 -2 -30 -14 -20 -24 C -12 -32 -2 -28 0 -20 C 2 -28 12 -32 20 -24 C 30 -14 22 -2 0 14 Z"
    fill={color}
    stroke={OL}
    strokeWidth={4}
    opacity={opacity}
  />
);
