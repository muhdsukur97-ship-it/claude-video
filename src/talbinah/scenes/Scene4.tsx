import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { PRODUCT_IMAGE } from "../config";
import { Confetti, ProductBox, Sparkles, Sunburst } from "../art/Props";
import { OL, Sparkle, pop } from "../art/kit";
import { INK, PopText } from "../PopText";
import { SAFE, SAFE_BOX } from "../../safeZones";
import { wordFrame } from "../timeline";

const Cart: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 64 64">
    <path d="M 4 10 H 14 L 22 44 H 52 L 58 20 H 17" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M 18 20 H 57 L 52 40 H 22 Z" fill="#FFFFFF" />
    <circle cx={26} cy={54} r={5} fill={INK} />
    <circle cx={48} cy={54} r={5} fill={INK} />
  </svg>
);

const starPath = (r1: number, r2: number, n: number) =>
  new Array(n * 2).fill(0).map((_, i) => {
    const r = i % 2 ? r2 : r1, a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    return `${i ? "L" : "M"} ${r * Math.cos(a)} ${r * Math.sin(a)}`;
  }).join(" ") + " Z";

// CTA: hero box, confetti, the bundle price, a "jimat" burst, and a pointer to TikTok's yellow cart.
export const Scene4: React.FC = () => {
  const f = useCurrentFrame();
  const boxS = pop(f, 0, 20);
  const bob = Math.sin(f / 14) * 10;
  const lima = wordFrame("s4", "box", 0, 0.6);
  const jimat = wordFrame("s4", "jimat", 0, 2.8);
  const tekan = wordFrame("s4", "tekan", 0, 4.2);
  const badge = pop(f, jimat, 14);
  const cta = pop(f, tekan, 14);
  const pulse = 1 + Math.max(0, Math.sin((f - tekan) / 4)) * 0.05;
  return (
    <AbsoluteFill>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920">
        <Sunburst frame={f} c1="#FFB938" c2="#FFCF5C" cx={540} cy={860} />
        <Sparkles frame={f} seed="s4" n={22} cx={540} cy={860} rx={420} ry={460} />
        <g transform={`translate(540 ${860 + bob}) scale(${boxS}) rotate(${Math.sin(f / 10) * 3})`}>
          <ProductBox x={0} y={0} w={380} h={500} shine={((f - 10) % 75) / 35} src={PRODUCT_IMAGE ? staticFile(PRODUCT_IMAGE) : undefined} />
        </g>
        {[0, 1, 2, 3, 4].map((i) => {
          const s = pop(f, lima + i * 4, 12);
          return s > 0 ? (
            <g key={i}>
              <ProductBox x={280 + i * 110} y={1205} w={84} h={110} rot={(i - 2) * 4} src={PRODUCT_IMAGE ? staticFile(PRODUCT_IMAGE) : undefined} />
              <circle cx={280 + i * 110 + 34} cy={1148} r={22 * s} fill="#FF5C8A" stroke={OL} strokeWidth={4} />
              <text x={280 + i * 110 + 34} y={1157} textAnchor="middle" fontFamily="Fredoka" fontWeight={700} fontSize={26 * s} fill="#fff">{i + 1}</text>
            </g>
          ) : null;
        })}
        {badge > 0 && (
          <g transform={`translate(800 655) scale(${badge}) rotate(${-12 + Math.sin(f / 6) * 4})`}>
            <path d={starPath(118, 96, 16)} fill="#E53935" stroke={OL} strokeWidth={6} strokeLinejoin="round" />
            <text y={-8} textAnchor="middle" fontFamily="Fredoka" fontWeight={700} fontSize={40} fill="#FFFFFF">JIMAT</text>
            <text y={38} textAnchor="middle" fontFamily="Fredoka" fontWeight={700} fontSize={46} fill="#FFE36E">RM100!</text>
          </g>
        )}
        <Sparkle x={300} y={640} size={30 * Math.abs(Math.sin(f / 9))} color="#FFFFFF" />
        <Confetti frame={f} start={4} />
      </svg>
      <PopText top={272} lines={[
        { segs: [{ t: "5 BOX" }, { t: "=" }, { t: "RM150", color: "#FFE36E" }], size: 112, at: 3 },
        { segs: [{ t: "(RM30/box)" }, { t: "🔥" }], size: 66, at: 12 },
      ]} />
      {cta > 0 && (
        <div style={{ position: "absolute", left: SAFE_BOX.x, width: SAFE_BOX.width, bottom: SAFE.bottom + 6, display: "flex", justifyContent: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, background: "#FFD400", border: `6px solid ${INK}`, borderRadius: 999,
            padding: "12px 34px 12px 22px", boxShadow: `0 8px 0 ${INK}`, transform: `scale(${cta * pulse})` }}>
            <Cart size={68} />
            <span style={{ fontFamily: "Fredoka", fontWeight: 700, fontSize: 60, color: INK }}>Tekan troli kuning</span>
            <span style={{ fontFamily: "'Noto Color Emoji'", fontSize: 58, display: "inline-block", transform: `translateY(${Math.abs(Math.sin(f / 5)) * 14}px)` }}>👇</span>
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
