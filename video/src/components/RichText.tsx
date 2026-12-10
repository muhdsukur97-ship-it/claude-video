import React from "react";
import { interpolate, interpolateColors, useCurrentFrame } from "remotion";
import type { Theme } from "../theme";

// Markup ringkas dalam teks:
//   *kata*   -> teks merah
//   [kata]   -> kotak merah (teks putih)
//   {kata}   -> kotak putih (teks gelap)
//   \n atau array -> baris baru
type Kind = "plain" | "red" | "redbox" | "whitebox";
type Seg = { kind: Kind; text: string };

export const parseMarkup = (src: string): Seg[] => {
  const segs: Seg[] = [];
  const re = /\*([^*]+)\*|\[([^\]]+)\]|\{([^}]+)\}/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m.index > last) segs.push({ kind: "plain", text: src.slice(last, m.index) });
    if (m[1] !== undefined) segs.push({ kind: "red", text: m[1] });
    else if (m[2] !== undefined) segs.push({ kind: "redbox", text: m[2] });
    else segs.push({ kind: "whitebox", text: m[3] });
    last = m.index + m[0].length;
  }
  if (last < src.length) segs.push({ kind: "plain", text: src.slice(last) });
  return segs;
};

export const stripMarkup = (s: string) => s.replace(/[*[\]{}]/g, "");

type Unit = { kind: Kind; text: string; spaceAfter: boolean };

const toUnits = (line: string): Unit[] => {
  const units: Unit[] = [];
  for (const seg of parseMarkup(line)) {
    if (seg.kind === "redbox" || seg.kind === "whitebox") {
      const trimmed = seg.text.trim();
      if (trimmed) units.push({ kind: seg.kind, text: trimmed, spaceAfter: false });
      continue;
    }
    const parts = seg.text.split(/(\s+)/);
    for (const p of parts) {
      if (!p) continue;
      if (/^\s+$/.test(p)) {
        if (units.length) units[units.length - 1].spaceAfter = true;
      } else units.push({ kind: seg.kind, text: p, spaceAfter: false });
    }
  }
  return units;
};

export const RichText: React.FC<{
  text: string | string[];
  t: Theme;
  delay: number;
  fontSize: number;
  font?: "display" | "body";
  color?: string;
  align?: "left" | "center";
  lineHeight?: number;
  letterSpacing?: string;
  weight?: number;
  /** frame antara perkataan */
  stagger?: number;
  uppercase?: boolean;
  reveal?: "words" | "fade";
}> = ({
  text,
  t,
  delay,
  fontSize,
  font = "display",
  color = t.white,
  align = "left",
  lineHeight = 1.02,
  letterSpacing = "0.005em",
  weight = 400,
  stagger = 2,
  uppercase = true,
  reveal = "words",
}) => {
  const frame = useCurrentFrame();
  const lines = (Array.isArray(text) ? text : [text]).flatMap((l) => l.split("\n"));
  let idx = 0;

  return (
    <div
      style={{
        fontFamily: font === "display" ? t.display : t.body,
        fontSize,
        lineHeight,
        letterSpacing,
        fontWeight: weight,
        textAlign: align,
        textTransform: uppercase ? "uppercase" : "none",
        color,
      }}
    >
      {lines.map((line, li) => (
        <div key={li} style={{ whiteSpace: "pre-wrap" }}>
          {toUnits(line).map((u, ui) => {
            const d = delay + (reveal === "words" ? idx++ * stagger : 0);
            const p = interpolate(frame, [d, d + 7], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: (x) => 1 - Math.pow(1 - x, 3),
            });
            const settle = interpolate(frame, [d + 3, d + 14], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
            const isBox = u.kind === "redbox" || u.kind === "whitebox";
            const finalColor =
              u.kind === "red" ? t.red : u.kind === "whitebox" ? t.navy : u.kind === "redbox" ? t.white : color;
            const c = isBox ? finalColor : interpolateColors(settle, [0, 1], [t.dim, finalColor]);
            const inner = (
              <span
                style={{
                  display: "inline-block",
                  opacity: p,
                  transform: `translateY(${(1 - p) * 0.25}em)`,
                  color: c,
                  position: "relative",
                  padding: isBox ? "0.04em 0.12em 0" : 0,
                  margin: isBox ? "0.03em 0" : 0,
                }}
              >
                {isBox && (
                  <span
                    style={{
                      position: "absolute",
                      inset: 0,
                      background: u.kind === "redbox" ? t.red : t.white,
                      transformOrigin: "left center",
                      transform: `scaleX(${p})`,
                      zIndex: 0,
                    }}
                  />
                )}
                <span style={{ position: "relative", zIndex: 1 }}>{u.text}</span>
              </span>
            );
            return (
              <React.Fragment key={ui}>
                {inner}
                {u.spaceAfter ? " " : ""}
              </React.Fragment>
            );
          })}
        </div>
      ))}
    </div>
  );
};

/** Bilangan unit (perkataan/kotak) – untuk kira bila animasi teks habis. */
export const countUnits = (text: string | string[]) =>
  (Array.isArray(text) ? text : [text]).flatMap((l) => l.split("\n")).reduce((n, l) => n + toUnits(l).length, 0);
