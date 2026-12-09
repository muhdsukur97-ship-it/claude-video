import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { PRODUCT_IMAGE } from "../config";
import { Glass, Kitchen, ProductBox, Sparkles, Table } from "../art/Props";
import { Person } from "../art/Person";
import { OL, blinking, lerp, pop, prog } from "../art/kit";
import { PopText } from "../PopText";
import { staticFile } from "remotion";
import { wordFrame } from "../timeline";

const TOP = 1240; // table surface

// Hook: stressed mum, child shoves the glass of milk away; the box peeks in on "cuba yang ni!"
export const Scene1: React.FC = () => {
  const f = useCurrentFrame();
  const reach = prog(f, 14, 30);
  const push = prog(f, 32, 52);
  const back = prog(f, 66, 82);
  const glassX = lerp(430, 590, push);
  const wobble = push > 0 && push < 1 ? Math.sin(f * 1.3) * 10 : Math.sin(f * 0.9) * 8 * Math.max(0, 1 - (f - 52) / 25) * (f > 52 ? 1 : 0);
  const handX = lerp(lerp(392, 378, reach), glassX - 52, push > 0 ? 1 : 0);
  const childHand = {
    x: lerp(handX, 400, back),
    y: lerp(lerp(TOP + 6, TOP - 66, reach), TOP + 6, back),
  };
  const turned = prog(f, 40, 50);
  const angry = pop(f, 46);
  const handUp = prog(f, 34, 50);
  const teaser = wordFrame("s1", "cuba", 0, 2.6);
  const boxIn = pop(f, teaser, 16);
  const sweat = ((f - 40) % 40) / 40;

  return (
    <AbsoluteFill>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920">
        <Kitchen frame={f} />
        <Person kind="mother" x={720} y={860 + Math.sin(f / 9) * 3} scale={1.08} expr="stressed" blink={blinking(f, 1)}
          tilt={Math.sin(f / 14) * 2}
          armL={{ x: 610, y: TOP + 8 }}
          armR={{ x: lerp(850, 790, handUp), y: lerp(TOP + 8, 770, handUp), bend: 1 }} />
        {/* stress scribble + sweat */}
        <g transform={`translate(720 640) rotate(${f * 6})`} opacity={prog(f, 30, 40)}>
          <path d="M -40 0 C -40 -30 30 -30 30 0 C 30 24 -24 24 -24 2 C -24 -14 16 -14 16 2 C 16 12 -8 12 -8 2" fill="none" stroke={OL} strokeWidth={6} strokeLinecap="round" />
        </g>
        {f > 40 && (
          <path transform={`translate(${805} ${780 + sweat * 60})`} d="M 0 -18 Q 14 4 0 12 Q -14 4 0 -18 Z" fill="#7FD3FF" stroke={OL} strokeWidth={4} opacity={1 - sweat} />
        )}
        <Person kind="boy" x={320} y={1020 + Math.sin(f / 7) * 2} scale={1.05} expr={f > 36 ? "pout" : "neutral"} blink={blinking(f, 3)}
          look={-14 * turned} tilt={-8 * turned}
          armL={{ x: 250, y: TOP + 8 }} armR={{ x: childHand.x, y: childHand.y }} />
        {/* anger mark */}
        <g transform={`translate(205 905) scale(${angry})`}>
          {[0, 90, 180, 270].map((a) => (
            <path key={a} d="M 6 -26 Q 6 -6 26 -6" fill="none" stroke="#E53935" strokeWidth={9} strokeLinecap="round" transform={`rotate(${a})`} />
          ))}
        </g>
        <Table top={TOP} />
        <Glass x={glassX} y={TOP - 50} rot={wobble} />
        {/* teaser: the box slides in from the right */}
        <g opacity={boxIn > 0 ? 1 : 0}>
          <ProductBox x={lerp(1260, 925, Math.min(1, boxIn))} y={1080} w={200} h={262} rot={14 - 4 * boxIn}
            shine={prog(f, teaser + 10, teaser + 28)} src={PRODUCT_IMAGE ? staticFile(PRODUCT_IMAGE) : undefined} />
          <Sparkles frame={f} seed="s1box" n={7} cx={925} cy={1080} rx={170} ry={200} />
        </g>
      </svg>
      <PopText top={290} lines={[
        { segs: [{ t: "ANAK" }, { t: "TOLAK", color: "#FFD23F" }], size: 118, at: 4 },
        { segs: [{ t: "SUSU?", color: "#FFD23F" }, { t: "😩" }], size: 118, at: 10 },
      ]} />
    </AbsoluteFill>
  );
};
