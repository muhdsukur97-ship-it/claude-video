import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame } from "remotion";
import { EDIT, FPS } from "../edit";
import { H, SAFE, SAFE_BOX } from "../safeZones";
import { COLORS, body } from "../theme";

const LINGER = 0.45; // seconds a chunk stays after its last word if nothing replaces it

// Word-by-word captions: each word pops in at its Whisper timestamp; the word being
// sung is yellow. The block is pinned to the bottom of the safe area so it never
// reaches TikTok's or Reels' caption/username rows or the right-hand button column.
export const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const caps = EDIT.captions;
  const idx = caps.findIndex((c, i) => {
    const until = Math.min(i + 1 < caps.length ? caps[i + 1].start : Infinity, c.end + LINGER);
    return t >= c.start - 0.05 && t < until;
  });
  if (idx === -1) return null;
  const cap = caps[idx];
  const capFrame = frame - Math.round(cap.start * FPS);
  const until = Math.min(idx + 1 < caps.length ? caps[idx + 1].start : Infinity, cap.end + LINGER);
  const exit = interpolate(t, [until - 0.12, until], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const enter = spring({ frame: capFrame + 3, fps: FPS, config: { damping: 14, stiffness: 180 } });
  // last word that has started is the "active" one
  let active = -1;
  cap.words.forEach((w, i) => {
    if (t >= w.start - 0.03) active = i;
  });

  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          left: SAFE_BOX.x,
          width: SAFE_BOX.width,
          bottom: SAFE.bottom + 40,
          maxHeight: 300,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignContent: "flex-end",
          columnGap: 36,
          rowGap: 4,
          opacity: exit,
          transform: `translateY(${(1 - enter) * 30}px)`,
        }}
      >
        {cap.words.map((w, i) => {
          const wf = frame - Math.round((w.start - 0.03) * FPS);
          const pop = spring({ frame: wf, fps: FPS, config: { damping: 11, stiffness: 260, mass: 0.6 } });
          const shown = wf >= 0;
          const isActive = i === active;
          return (
            <span
              key={i}
              style={{
                fontFamily: body,
                fontWeight: 900,
                fontSize: 86,
                lineHeight: 1.12,
                textTransform: "uppercase",
                letterSpacing: 1,
                color: isActive ? COLORS.accent : COLORS.white,
                WebkitTextStroke: `12px ${COLORS.ink}`,
                paintOrder: "stroke fill",
                textShadow: "0 8px 24px rgba(0,0,0,0.45)",
                opacity: shown ? 1 : 0,
                transform: `scale(${shown ? 0.55 + 0.45 * pop + (isActive ? 0.06 : 0) : 0.55}) rotate(${
                  isActive ? -2 : 0
                }deg)`,
                display: "inline-block",
              }}
            >
              {w.text.replace(/[.,!?]+$/, "")}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const CAPTION_TOP_LIMIT = H - SAFE.bottom - 40 - 300;
