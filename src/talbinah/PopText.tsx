import React from "react";
import { spring, useCurrentFrame } from "remotion";
import { SAFE_BOX } from "../safeZones";
import { FPS } from "./timeline";

export const INK = "#3B2C4F";
const EMOJI = /\p{Extended_Pictographic}/u;

export type Seg = { t: string; color?: string };
export type Line = { segs: Seg[]; size: number; at: number };

/**
 * Headline text that pops in word by word, laid out inside the TikTok/Reels safe box.
 * `top` is the y of the first line. Emoji are drawn without the outline stroke.
 */
export const PopText: React.FC<{ lines: Line[]; top: number; align?: "center" | "left"; stagger?: number }> = ({
  lines, top, align = "center", stagger = 3,
}) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ position: "absolute", left: SAFE_BOX.x, width: SAFE_BOX.width, top, display: "flex", flexDirection: "column",
      alignItems: align === "center" ? "center" : "flex-start", gap: 4 }}>
      {lines.map((line, li) => {
        let wi = 0;
        return (
          <div key={li} style={{ display: "flex", flexWrap: "wrap", justifyContent: align === "center" ? "center" : "flex-start",
            columnGap: line.size * 0.26, rowGap: 0 }}>
            {line.segs.flatMap((seg, si) =>
              seg.t.split(" ").filter(Boolean).map((word, k) => {
                const delay = line.at + wi++ * stagger;
                const s = spring({ frame: frame - delay, fps: FPS, config: { damping: 9, stiffness: 220, mass: 0.6 } });
                const isEmoji = EMOJI.test(word);
                return (
                  <span key={`${si}-${k}`} style={{
                    display: "inline-block",
                    fontFamily: isEmoji ? "'Noto Color Emoji'" : "Fredoka, 'Noto Color Emoji', sans-serif",
                    fontWeight: 700,
                    fontSize: line.size,
                    lineHeight: 1.08,
                    color: seg.color ?? "#FFFFFF",
                    WebkitTextStroke: isEmoji ? undefined : `${Math.round(line.size * 0.15)}px ${INK}`,
                    paintOrder: "stroke fill",
                    textShadow: isEmoji ? undefined : `0 ${line.size * 0.08}px 0 ${INK}`,
                    transform: `scale(${s}) rotate(${(1 - s) * -10}deg)`,
                    opacity: frame >= delay ? 1 : 0,
                  }}>
                    {word}
                  </span>
                );
              })
            )}
          </div>
        );
      })}
    </div>
  );
};
