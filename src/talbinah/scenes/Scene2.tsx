import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { PRODUCT_IMAGE } from "../config";
import { Barley, DateFruit, HoneyJar, Pomegranate, ProductBox, Sparkles, Sunburst } from "../art/Props";
import { Person } from "../art/Person";
import { blinking, pop, prog } from "../art/kit";
import { PopText } from "../PopText";
import { SAFE, SAFE_BOX } from "../../safeZones";
import { FPS, wordFrame } from "../timeline";
import { spring } from "remotion";

const BOX = { x: 700, y: 860, w: 320, h: 420 };

const Chip: React.FC<{ text: string; at: number; f: number }> = ({ text, at, f }) => {
  const s = spring({ frame: f - at, fps: FPS, config: { damping: 12, stiffness: 200 } });
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, background: "#FFFFFF", border: "5px solid #3B2C4F",
      borderRadius: 999, padding: "8px 26px 8px 10px", boxShadow: "0 6px 0 #3B2C4F", transform: `translateX(${(1 - s) * -600}px)`,
      opacity: f >= at ? 1 : 0, alignSelf: "flex-start" }}>
      <div style={{ width: 52, height: 52, borderRadius: 26, background: "#2EB872", display: "flex", alignItems: "center",
        justifyContent: "center", color: "#fff", fontSize: 36, fontWeight: 700, fontFamily: "Fredoka" }}>✓</div>
      <span style={{ fontFamily: "Fredoka", fontWeight: 600, fontSize: 44, color: "#3B2C4F" }}>{text}</span>
    </div>
  );
};

// Product: mum proudly holds up the box; ingredients float in as the voiceover names them.
export const Scene2: React.FC = () => {
  const f = useCurrentFrame();
  const boxS = pop(f, 2, 18);
  const float = Math.sin(f / 18) * 10;
  const by = BOX.y + float;
  const items = [
    { at: wordFrame("s2", "barli", 0, 2.8), x: 470, y: 640, el: (s: number, r: number) => <Barley x={0} y={0} s={0.9 * s} rot={-18 + r} /> },
    { at: wordFrame("s2", "kurma", 0, 3.5), x: 890, y: 575, el: (s: number, r: number) => <DateFruit x={0} y={0} s={1.05 * s} rot={24 + r} /> },
    { at: wordFrame("s2", "madu", 0, 4.6), x: 900, y: 1185, el: (s: number, r: number) => <HoneyJar x={0} y={0} s={0.85 * s} rot={10 + r} drip={Math.sin(f / 10)} /> },
    { at: wordFrame("s2", "madu", 0, 4.6) + 10, x: 770, y: 1225, el: (s: number, r: number) => <Pomegranate x={0} y={0} s={0.8 * s} rot={r} /> },
  ];
  const wave = Math.sin(f / 6);
  return (
    <AbsoluteFill>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920">
        <Sunburst frame={f} c1="#BFE7FF" c2="#DDF3FF" cx={BOX.x} cy={BOX.y} />
        <Sparkles frame={f} seed="s2" n={16} cx={BOX.x} cy={BOX.y} rx={330} ry={360} />
        {items.map((it, i) => {
          const s = pop(f, it.at, 16);
          if (s <= 0) return null;
          return (
            <g key={i} transform={`translate(${it.x} ${it.y + Math.sin((f + i * 20) / 14) * 14})`}>{it.el(s, Math.sin((f + i * 30) / 20) * 8)}</g>
          );
        })}
        <Person kind="mother" x={300} y={1000 + Math.sin(f / 10) * 4} scale={1.1} expr={f % 90 < 45 ? "delight" : "happy"}
          blink={blinking(f, 2)} tilt={Math.sin(f / 16) * 3} accent="#FF9CC2"
          armR={{ x: BOX.x - BOX.w / 2 + 34, y: by + BOX.h / 2 - 30, bend: 1 }}
          armL={{ x: 150 + wave * 22, y: 820 + Math.abs(wave) * -20, bend: 1, thumb: true }} />
        <g transform={`translate(${BOX.x} ${by}) scale(${boxS}) translate(${-BOX.x} ${-by})`}>
          <ProductBox x={BOX.x} y={by} w={BOX.w} h={BOX.h} rot={Math.sin(f / 24) * 3}
            shine={((f - 20) % 90) / 40} src={PRODUCT_IMAGE ? staticFile(PRODUCT_IMAGE) : undefined} />
        </g>
      </svg>
      <PopText top={280} lines={[
        { segs: [{ t: "Susu Kambing" }], size: 92, at: 4 },
        { segs: [{ t: "+ Kurma Ajwa", color: "#FFD23F" }], size: 92, at: 12 },
        { segs: [{ t: "+ Barli", color: "#FFD23F" }], size: 92, at: 20 },
      ]} />
      <div style={{ position: "absolute", left: SAFE_BOX.x, bottom: SAFE.bottom + 10, display: "flex", flexDirection: "column", gap: 14 }}>
        <Chip text="Halal" at={wordFrame("s2", "halal", 0, 5.2)} f={f} />
        <Chip text="0% Lemak Trans" at={wordFrame("s2", ["kosong", "lemak"], 0, 5.9)} f={f} />
        <Chip text="Tiada Tambahan Gula Putih" at={wordFrame("s2", ["tiada", "gula"], 0, 7.6)} f={f} />
      </div>
    </AbsoluteFill>
  );
};
