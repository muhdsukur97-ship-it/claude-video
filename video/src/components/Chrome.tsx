import React from "react";
import { AbsoluteFill, Img, interpolate, useCurrentFrame } from "remotion";
import type { Theme } from "../theme";
import type { Script } from "../types";
import { asset } from "./Blocks";

/** Bar atas (topik + label kanan) & logo bawah — kekal sepanjang video. */
export const Chrome: React.FC<{ s: Script; t: Theme }> = ({ s, t }) => {
  const frame = useCurrentFrame();
  const pulse = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(frame / 6));
  const intro = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" });
  const brand = s.brand ?? {};
  const label: React.CSSProperties = {
    fontFamily: t.body,
    fontWeight: 800,
    fontSize: 24,
    letterSpacing: "0.2em",
    textTransform: "uppercase",
  };
  return (
    <AbsoluteFill style={{ opacity: intro, pointerEvents: "none" }}>
      <div style={{ position: "absolute", top: 66, left: t.padX, right: t.padX, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 14, height: 14, borderRadius: 14, background: t.red, opacity: pulse, boxShadow: `0 0 14px ${t.red}` }} />
          <div style={{ ...label, color: t.white }}>{s.topic}</div>
        </div>
        <div style={{ ...label, color: t.muted, fontSize: 21 }}>{brand.rightLabel ?? "BEDAH FAKTA"}</div>
      </div>
      <div style={{ position: "absolute", bottom: 56, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        {brand.logo ? (
          <Img src={asset(brand.logo)} style={{ height: 150, objectFit: "contain", filter: "drop-shadow(0 6px 16px rgba(0,0,0,0.6))" }} />
        ) : (
          <div style={{ fontFamily: t.display, fontSize: 58, lineHeight: 0.92, color: t.white, textAlign: "center", textShadow: "0 4px 18px rgba(0,0,0,0.7)" }}>
            {(brand.logoText ?? "LOGO\nANDA").split("\n").map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

export const IllustrationBadge: React.FC<{ t: Theme; text?: string }> = ({ t, text }) => (
  <div
    style={{
      position: "absolute",
      top: 128,
      right: t.padX,
      fontFamily: t.body,
      fontWeight: 800,
      fontSize: 17,
      letterSpacing: "0.2em",
      color: t.white,
      background: "rgba(0,0,0,0.45)",
      border: "1px solid rgba(255,255,255,0.18)",
      padding: "6px 12px 5px",
    }}
  >
    {text ?? "ILUSTRASI"}
  </div>
);
