import React from "react";
import { AbsoluteFill, interpolate, random, useCurrentFrame } from "remotion";
import type { Transition } from "../types";
import { alpha, H, W, type Theme } from "../theme";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = (x: number) => 1 - Math.pow(1 - x, 3);

/** Gaya CSS untuk peralihan masuk scene (pada frame tempatan scene). */
export const transitionStyle = (kind: Transition, f: number): React.CSSProperties => {
  switch (kind) {
    case "zoom": {
      const p = interpolate(f, [0, 10], [0, 1], { ...clamp, easing: ease });
      return { transform: `scale(${1.25 - 0.25 * p})`, filter: `blur(${(1 - p) * 14}px)`, opacity: Math.min(1, p * 2) };
    }
    case "slide": {
      const p = interpolate(f, [0, 10], [0, 1], { ...clamp, easing: ease });
      return { transform: `translateX(${(1 - p) * W}px)`, filter: `blur(${(1 - p) * 10}px)` };
    }
    case "whip": {
      const p = interpolate(f, [0, 8], [0, 1], { ...clamp, easing: ease });
      return { transform: `translateX(${(1 - p) * -420}px) skewX(${(1 - p) * 12}deg)`, filter: `blur(${(1 - p) * 24}px)`, opacity: Math.min(1, p * 3) };
    }
    case "glitch": {
      if (f > 9) return {};
      const j = (s: string) => (random(`${s}${f}`) - 0.5) * 2;
      return {
        transform: `translate(${j("x") * 34}px, ${j("y") * 12}px) skewX(${j("k") * 8}deg)`,
        filter: f % 2 ? "hue-rotate(80deg) saturate(2.5) contrast(1.3)" : "none",
      };
    }
    default:
      return {};
  }
};

/** Lapisan atas untuk peralihan: kilat putih / jalur glitch. */
export const TransitionOverlay: React.FC<{ kind: Transition; t: Theme }> = ({ kind, t }) => {
  const f = useCurrentFrame();
  if (kind === "flash" || kind === "whip" || kind === "zoom") {
    const peak = kind === "flash" ? 0.9 : kind === "zoom" ? 0.35 : 0.25;
    const o = interpolate(f, [0, kind === "flash" ? 9 : 6], [peak, 0], clamp);
    return o > 0 ? <AbsoluteFill style={{ background: "#fff", opacity: o, pointerEvents: "none" }} /> : null;
  }
  if (kind === "glitch" && f <= 9) {
    return (
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        {Array.from({ length: 6 }).map((_, i) => {
          const y = random(`gy${i}${f}`) * H;
          const h = 8 + random(`gh${i}${f}`) * 60;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: y,
                height: h,
                background: i % 2 ? alpha(t.red, 0.55) : "rgba(80,200,255,0.4)",
                transform: `translateX(${(random(`gx${i}${f}`) - 0.5) * 200}px)`,
                mixBlendMode: "screen",
              }}
            />
          );
        })}
      </AbsoluteFill>
    );
  }
  return null;
};

/** Hentakan: zoom kecil + goncang, dikira dari senarai frame impak. */
export const impactStyle = (f: number, hits: number[]): { style: React.CSSProperties; flash: number } => {
  let s = 0;
  let x = 0;
  let y = 0;
  let flash = 0;
  for (const h of hits) {
    const k = f - h;
    if (k < 0 || k > 24) continue;
    s += 0.045 * Math.exp(-k / 5);
    const amp = 16 * Math.exp(-k / 3.5);
    x += Math.sin(k * 2.7) * amp;
    y += Math.cos(k * 3.1) * amp * 0.6;
    flash = Math.max(flash, 0.22 * Math.exp(-k / 2.5));
  }
  return { style: s ? { transform: `translate(${x}px, ${y}px) scale(${1 + s})` } : {}, flash };
};

/** Zarah cahaya (bokeh) terapung perlahan. */
export const Particles: React.FC<{ color: string; seed: string }> = ({ color, seed }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {Array.from({ length: 34 }).map((_, i) => {
        const r = (k: string) => random(`${seed}-${i}-${k}`);
        const size = 4 + r("s") * 14;
        const speed = 0.6 + r("v") * 1.6;
        const x = r("x") * W + Math.sin((f + r("p") * 200) / 40) * 30;
        const y = ((r("y") * (H + 200) - f * speed) % (H + 200) + H + 200) % (H + 200) - 100;
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin((f + r("t") * 100) / (8 + r("q") * 10)));
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: size,
              height: size,
              borderRadius: size,
              background: color,
              opacity: tw * (0.25 + r("o") * 0.55),
              filter: `blur(${size > 12 ? 3 : 1}px)`,
              boxShadow: `0 0 ${size * 2}px ${color}`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
