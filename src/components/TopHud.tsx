import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame } from "remotion";
import { DURATION_FRAMES, FPS } from "../edit";
import { SAFE_BOX } from "../safeZones";
import { COLORS, body } from "../theme";

const Pin: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24">
    <path d="M12 2C8 2 5 5.1 5 9c0 5.3 7 13 7 13s7-7.7 7-13c0-3.9-3-7-7-7z" fill={COLORS.ink} />
    <circle cx="12" cy="9" r="2.8" fill={COLORS.accent} />
  </svg>
);

const Bike: React.FC = () => (
  <svg width="64" height="40" viewBox="0 0 64 40">
    <circle cx="13" cy="28" r="10" fill="none" stroke={COLORS.ink} strokeWidth="5" />
    <circle cx="51" cy="28" r="10" fill="none" stroke={COLORS.ink} strokeWidth="5" />
    <path d="M13 28 L26 14 H40 L51 28 M26 14 L32 28 H44 M40 14 L44 6 H52" fill="none" stroke={COLORS.ink}
      strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const Flag: React.FC = () => (
  <svg width="40" height="48" viewBox="0 0 40 48">
    <rect x="3" y="2" width="4" height="44" rx="2" fill={COLORS.white} stroke={COLORS.ink} strokeWidth="1.5" />
    {[0, 1, 2].map((r) =>
      [0, 1, 2, 3].map((c) => (
        <rect key={`${r}${c}`} x={7 + c * 8} y={3 + r * 8} width="8" height="8"
          fill={(r + c) % 2 ? COLORS.white : COLORS.ink} />
      ))
    )}
  </svg>
);

// Top-of-safe-area HUD: a location chip and a "road" progress bar with a lane line
// scrolling past and a bike riding along it to a finish flag.
export const TopHud: React.FC = () => {
  const frame = useCurrentFrame();
  const appear = spring({ frame: frame - Math.round(1.7 * FPS), fps: FPS, config: { damping: 15 } });
  const progress = interpolate(frame, [0, DURATION_FRAMES - 1], [0, 1], { extrapolateRight: "clamp" });
  const barW = SAFE_BOX.width;
  const barH = 34;
  const finish = spring({ frame: frame - (DURATION_FRAMES - Math.round(0.9 * FPS)), fps: FPS, config: { damping: 9 } });
  const bounce = Math.abs(Math.sin(frame / 5)) * 3;

  return (
    <AbsoluteFill style={{ opacity: appear }}>
      <div
        style={{
          position: "absolute",
          left: SAFE_BOX.x,
          top: SAFE_BOX.y + 10,
          transform: `translateY(${(1 - appear) * -40}px)`,
          display: "flex",
          alignItems: "center",
          gap: 10,
          background: COLORS.accent,
          padding: "10px 24px 10px 14px",
          borderRadius: 999,
          border: `4px solid ${COLORS.ink}`,
          fontFamily: body,
          fontWeight: 900,
          fontSize: 34,
          letterSpacing: 3,
          color: COLORS.ink,
        }}
      >
        <Pin size={40} />
        PULAU PINANG
      </div>

      <div style={{ position: "absolute", left: SAFE_BOX.x, top: SAFE_BOX.y + 118, width: barW, height: barH }}>
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: barH / 2,
            background: "rgba(40,44,52,0.85)",
            border: `3px solid ${COLORS.ink}`,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              bottom: 0,
              width: `${progress * 100}%`,
              background: COLORS.accent,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: barH / 2 - 5,
              height: 4,
              background: `repeating-linear-gradient(90deg, ${COLORS.white} 0 36px, transparent 36px 64px)`,
              backgroundPositionX: -frame * 9,
              opacity: 0.85,
            }}
          />
        </div>
        <div
          style={{
            position: "absolute",
            left: progress * (barW - 64),
            top: -36 - bounce,
            filter: "drop-shadow(0 0 0 #fff) drop-shadow(0 2px 0 #fff)",
          }}
        >
          <div style={{ background: COLORS.white, borderRadius: 12, padding: "2px 4px", border: `3px solid ${COLORS.ink}` }}>
            <Bike />
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            right: -6,
            top: -48,
            transform: `scale(${finish})`,
            transformOrigin: "bottom left",
          }}
        >
          <Flag />
        </div>
      </div>
    </AbsoluteFill>
  );
};
