import React from "react";
import { AbsoluteFill, interpolate, random, useCurrentFrame } from "remotion";
import { FPS, LINE_STARTS } from "../edit";
import { H, W } from "../safeZones";

const N = 14;
const LIFE = 0.42; // seconds

// White wind streaks that whip across the frame on every new lyric line.
export const SpeedLines: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const start = [...LINE_STARTS].reverse().find((s) => s <= t);
  if (start === undefined || t - start > LIFE) return null;
  const p = (t - start) / LIFE;
  const seed = `line-${start}`;
  return (
    <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "screen" }}>
      {new Array(N).fill(0).map((_, i) => {
        const y = random(`${seed}-y-${i}`) * H;
        const len = 300 + random(`${seed}-l-${i}`) * 600;
        const speed = 0.8 + random(`${seed}-s-${i}`) * 0.6;
        const x = interpolate(p * speed, [0, 1], [W + 100, -len - 200]);
        const op = interpolate(p, [0, 0.15, 0.75, 1], [0, 0.55, 0.4, 0]);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: len,
              height: 3 + random(`${seed}-h-${i}`) * 5,
              borderRadius: 4,
              background: "linear-gradient(90deg, rgba(255,255,255,0.95), rgba(255,255,255,0))",
              opacity: op,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
