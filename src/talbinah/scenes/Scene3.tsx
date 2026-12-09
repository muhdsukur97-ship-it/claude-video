import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { PRODUCT_IMAGE } from "../config";
import { Glass, Kitchen, ProductBox, Table } from "../art/Props";
import { Expr, Kind, Person } from "../art/Person";
import { Heart, OL, blinking, clamp, ease, lerp, pop } from "../art/kit";
import { PopText } from "../PopText";

const TOP = 1230;
const FAMILY: { kind: Kind; x: number; y: number; s: number; side: -1 | 1; offset: number }[] = [
  { kind: "father", x: 200, y: 905, s: 1.0, side: -1, offset: 0 },
  { kind: "mother", x: 430, y: 920, s: 0.95, side: -1, offset: 22 },
  { kind: "girl", x: 660, y: 1005, s: 0.82, side: 1, offset: 10 },
  { kind: "boy", x: 870, y: 1010, s: 0.82, side: 1, offset: 32 },
];
const PERIOD = 84;

// The whole family drinking together under a warm lamp; everyone ends up with a milk moustache.
export const Scene3: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920">
        <defs>
          <radialGradient id="lamp" cx="0.5" cy="0.34" r="0.55">
            <stop offset="0" stopColor="#FFD58A" stopOpacity={0.55} />
            <stop offset="1" stopColor="#FF9F43" stopOpacity={0} />
          </radialGradient>
        </defs>
        <Kitchen frame={f} warm />
        {/* hanging lamp */}
        <path d="M 540 0 V 600" stroke={OL} strokeWidth={6} />
        <path d="M 460 680 L 490 600 L 590 600 L 620 680 Z" fill="#FF8C42" stroke={OL} strokeWidth={6} strokeLinejoin="round" />
        <circle cx={540} cy={690} r={22} fill="#FFF3B0" />
        <rect width={1080} height={1920} fill="url(#lamp)" />
        {FAMILY.map((p, i) => {
          const ph = ((f + PERIOD - p.offset) % PERIOD) / PERIOD;
          const cycle = Math.floor((f + PERIOD - p.offset) / PERIOD);
          const up = ph < 0.25 ? ease(ph / 0.25) : ph < 0.55 ? 1 : ph < 0.8 ? 1 - ease((ph - 0.55) / 0.25) : 0;
          const drinking = ph > 0.2 && ph < 0.6 && cycle >= 1;
          const hasSipped = cycle >= 2 || (cycle >= 1 && ph >= 0.55);
          const lift = cycle >= 1 ? up : 0;
          const rest = { x: p.x + p.side * 74 * p.s, y: TOP - 54 };
          const mouth = { x: p.x + p.side * 36 * p.s, y: p.y + 70 * p.s };
          const gx = lerp(rest.x, mouth.x, lift), gy = lerp(rest.y, mouth.y, lift);
          const expr: Expr = drinking ? "neutral" : hasSipped ? (Math.floor(f / 30 + i) % 2 ? "delight" : "happy") : "happy";
          const hand = { x: gx + p.side * 34 * p.s, y: gy + 18, bend: p.side };
          const other = { x: p.x - p.side * 80 * p.s, y: TOP + 6 };
          const level = clamp(0.8 - 0.18 * Math.max(0, cycle - 1) - (drinking ? 0.1 : 0), 0.3, 0.8);
          return (
            <g key={p.kind}>
              <Person kind={p.kind} x={p.x} y={p.y + Math.sin((f + i * 11) / 10) * 3} scale={p.s} expr={expr}
                blink={drinking || blinking(f, i)} tilt={drinking ? -p.side * 6 : Math.sin((f + i * 9) / 18) * 3}
                milkMoustache={hasSipped && !drinking}
                armL={p.side === -1 ? hand : other} armR={p.side === 1 ? hand : other}
                front={<Glass x={(gx - p.x) / p.s} y={(gy - p.y) / p.s} rot={-p.side * 28 * lift} level={level} />} />
            </g>
          );
        })}
        <Table top={TOP} cloth="#FFF8EC" />
        <ProductBox x={540} y={TOP - 74} w={118} h={150} rot={-4} src={PRODUCT_IMAGE ? staticFile(PRODUCT_IMAGE) : undefined} />
        {new Array(8).fill(0).map((_, i) => {
          const t0 = 20 + i * 18;
          const t = (f - t0) / 70;
          if (t < 0 || t > 1) return null;
          return <Heart key={i} x={180 + ((i * 263) % 760) + Math.sin(f / 8 + i) * 14} y={lerp(860, 640, t)} size={30 + (i % 3) * 10}
            opacity={Math.sin(t * Math.PI)} color={i % 2 ? "#FF6B8B" : "#FF9FB5"} />;
        })}
        <rect width={1080} height={1920} fill="rgba(255,150,60,0.08)" opacity={pop(f, 0) > 0 ? 1 : 0} />
      </svg>
      <PopText top={282} lines={[
        { segs: [{ t: "Sesuai untuk" }], size: 76, at: 4 },
        { segs: [{ t: "SEISI KELUARGA", color: "#FFD23F" }], size: 100, at: 12 },
        { segs: [{ t: "👨 👩 👧 👦" }], size: 78, at: 22 },
      ]} />
    </AbsoluteFill>
  );
};
