import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame } from "remotion";
import { FPS } from "../edit";
import { SAFE_BOX, SAFE_CENTER_X } from "../safeZones";
import { COLORS, body, display } from "../theme";

// Opening kinetic title: "RIDE" punches in skewed like it's moving fast, a yellow lane
// stripe wipes under it, then everything blasts off to the left. Centered on the safe area.
export const TitleCard: React.FC = () => {
  const frame = useCurrentFrame();
  const inS = spring({ frame, fps: FPS, config: { damping: 12, stiffness: 140 } });
  const outStart = Math.round(1.55 * FPS);
  const out = interpolate(frame, [outStart, outStart + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const stripe = interpolate(frame, [6, 26], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const sub = spring({ frame: frame - 14, fps: FPS, config: { damping: 14 } });
  const cy = SAFE_BOX.y + 520;

  return (
    <AbsoluteFill style={{ opacity: 1 - out * 0.9 }}>
      <div
        style={{
          position: "absolute",
          left: SAFE_CENTER_X,
          top: cy,
          transform: `translate(-50%, -50%) translateX(${(1 - inS) * 700 - out * 1300}px) skewX(${-14 + (1 - inS) * -18}deg)`,
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontFamily: display,
            fontSize: 300,
            lineHeight: 0.9,
            color: COLORS.accent,
            WebkitTextStroke: `14px ${COLORS.ink}`,
            paintOrder: "stroke fill",
            letterSpacing: 6,
            textShadow: `-${18 + (1 - inS) * 60}px 0 0 rgba(255,212,0,0.25), -${36 + (1 - inS) * 120}px 0 0 rgba(255,212,0,0.12)`,
          }}
        >
          RIDE
        </div>
        <div
          style={{
            height: 16,
            width: 640 * stripe,
            margin: "18px auto 0",
            background: `repeating-linear-gradient(90deg, ${COLORS.white} 0 70px, transparent 70px 110px)`,
            backgroundPositionX: -frame * 14,
            boxShadow: "0 4px 12px rgba(0,0,0,0.4)",
          }}
        />
        <div
          style={{
            marginTop: 22,
            fontFamily: body,
            fontWeight: 900,
            fontSize: 48,
            letterSpacing: 14,
            color: COLORS.white,
            WebkitTextStroke: `8px ${COLORS.ink}`,
            paintOrder: "stroke fill",
            opacity: sub,
            transform: `translateY(${(1 - sub) * 20}px)`,
          }}
        >
          PULAU PINANG
        </div>
      </div>
    </AbsoluteFill>
  );
};
