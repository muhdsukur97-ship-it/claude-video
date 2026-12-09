import React from "react";
import { Arm, OL, SKIN, SKIN_SHADE, SW } from "./kit";

export type Expr = "happy" | "delight" | "stressed" | "pout" | "neutral";
export type Kind = "mother" | "father" | "boy" | "girl";

/** Face drawn for a head of radius ~90, centred on 0,0 */
export const Face: React.FC<{ expr: Expr; blink?: boolean; look?: number; talk?: number; milkMoustache?: boolean }> = ({
  expr, blink = false, look = 0, talk = 0, milkMoustache = false,
}) => {
  const ey = -4;
  const eyes =
    expr === "delight" || (blink && expr !== "stressed") ? (
      expr === "delight" ? (
        <g fill="none" stroke={OL} strokeWidth={7} strokeLinecap="round">
          <path d={`M -48 ${ey + 4} Q -34 ${ey - 14} -20 ${ey + 4}`} />
          <path d={`M 20 ${ey + 4} Q 34 ${ey - 14} 48 ${ey + 4}`} />
        </g>
      ) : (
        <g stroke={OL} strokeWidth={6} strokeLinecap="round">
          <path d={`M -46 ${ey} L -22 ${ey}`} />
          <path d={`M 22 ${ey} L 46 ${ey}`} />
        </g>
      )
    ) : (
      <g>
        {[-34, 34].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy={ey} rx={11} ry={blink ? 2 : expr === "pout" ? 11 : 15} fill={OL} />
            {!blink && <circle cx={x + 4} cy={ey - 6} r={4.5} fill="#fff" />}
          </g>
        ))}
      </g>
    );
  const brow = {
    happy: ["M -50 -36 Q -34 -46 -20 -38", "M 20 -38 Q 34 -46 50 -36"],
    delight: ["M -50 -40 Q -34 -52 -20 -42", "M 20 -42 Q 34 -52 50 -40"],
    neutral: ["M -50 -36 Q -34 -42 -20 -36", "M 20 -36 Q 34 -42 50 -36"],
    stressed: ["M -52 -30 Q -38 -34 -20 -48", "M 20 -48 Q 38 -34 52 -30"],
    pout: ["M -52 -44 Q -36 -42 -20 -30", "M 20 -30 Q 36 -42 52 -44"],
  }[expr];
  const open = Math.max(0, talk);
  const mouth = {
    happy: (
      <g>
        <path d={`M -26 28 Q 0 ${52 + open * 12} 26 28 Z`} fill="#8E2A3A" stroke={OL} strokeWidth={5} strokeLinejoin="round" />
        <ellipse cx={0} cy={40 + open * 4} rx={10} ry={5} fill="#F48A9A" />
      </g>
    ),
    delight: (
      <g>
        <path d={`M -32 24 Q 0 ${72 + open * 8} 32 24 Z`} fill="#8E2A3A" stroke={OL} strokeWidth={5} strokeLinejoin="round" />
        <ellipse cx={0} cy={48} rx={14} ry={7} fill="#F48A9A" />
      </g>
    ),
    neutral: <path d="M -20 32 Q 0 46 20 32" fill="none" stroke={OL} strokeWidth={6} strokeLinecap="round" />,
    stressed: (
      <path d="M -26 42 q 6.5 -9 13 0 t 13 0 t 13 0 t 13 0" fill="none" stroke={OL} strokeWidth={6} strokeLinecap="round" />
    ),
    pout: <path d="M -16 46 Q 0 32 16 46" fill="none" stroke={OL} strokeWidth={6} strokeLinecap="round" />,
  }[expr];
  return (
    <g transform={`translate(${look} 0)`}>
      <ellipse cx={-54} cy={22} rx={expr === "pout" ? 20 : 16} ry={expr === "pout" ? 13 : 10} fill="#FF8A80" opacity={0.6} />
      <ellipse cx={54} cy={22} rx={expr === "pout" ? 20 : 16} ry={expr === "pout" ? 13 : 10} fill="#FF8A80" opacity={0.6} />
      {eyes}
      <g fill="none" stroke={OL} strokeWidth={6} strokeLinecap="round">
        <path d={brow[0]} />
        <path d={brow[1]} />
      </g>
      <path d="M -6 10 Q 0 17 6 10" fill="none" stroke={SKIN_SHADE} strokeWidth={5} strokeLinecap="round" />
      {mouth}
      {milkMoustache && (
        <path d="M -34 22 Q -20 12 0 20 Q 20 12 34 22 Q 26 34 14 26 Q 0 34 -14 26 Q -26 34 -34 22 Z" fill="#fff" stroke="#E6E6EE" strokeWidth={2} />
      )}
    </g>
  );
};

type ArmTarget = { x: number; y: number; bend?: number; thumb?: boolean } | null;

const LOOK: Record<Kind, { body: string; trim: string; shoulder: [number, number]; l: [number, number]; arm: number }> = {
  mother: { body: "#4DB6AC", trim: "#2E8C82", shoulder: [128, 196], l: [118, 112], arm: 46 },
  father: { body: "#5C9E5A", trim: "#3E7B3D", shoulder: [128, 186], l: [122, 116], arm: 50 },
  boy: { body: "#FFC83D", trim: "#F2A900", shoulder: [92, 150], l: [92, 86], arm: 40 },
  girl: { body: "#C792EA", trim: "#9C64C7", shoulder: [92, 150], l: [92, 86], arm: 40 },
};

/**
 * A seated cartoon person. (x, y) is the head centre in frame coordinates; arm targets are in
 * frame coordinates too (converted to local space here). Bodies run long so a table can hide them.
 */
export const Person: React.FC<{
  kind: Kind; x: number; y: number; scale?: number; expr: Expr; blink?: boolean; look?: number; tilt?: number;
  talk?: number; armL?: ArmTarget; armR?: ArmTarget; milkMoustache?: boolean; accent?: string;
  front?: React.ReactNode;
}> = ({ kind, x, y, scale = 1, expr, blink, look = 0, tilt = 0, talk, armL, armR, milkMoustache, accent, front }) => {
  const L = LOOK[kind];
  const [shx, shy] = L.shoulder;
  const toLocal = (t: NonNullable<ArmTarget>) => ({ x: (t.x - x) / scale, y: (t.y - y) / scale });
  const arm = (side: -1 | 1, t: ArmTarget) => {
    const tgt = t ? toLocal(t) : { x: side * (shx + 10), y: shy + 200 };
    return (
      <Arm sx={side * shx} sy={shy} tx={tgt.x} ty={tgt.y} l1={L.l[0]} l2={L.l[1]} bend={t?.bend ?? -side}
        sleeve={L.body} width={L.arm} thumb={t?.thumb} />
    );
  };
  const adult = kind === "mother" || kind === "father";
  const bw = adult ? 150 : 104;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {/* torso */}
      <path d={`M ${-bw} ${shy - 30} Q ${-bw - 26} ${shy + 260} ${-bw - 46} ${shy + 900} L ${bw + 46} ${shy + 900} Q ${bw + 26} ${shy + 260} ${bw} ${shy - 30} Q 0 ${shy - 62} ${-bw} ${shy - 30} Z`}
        fill={L.body} stroke={OL} strokeWidth={SW} />
      {kind === "father" && (
        <g>
          <path d={`M -34 ${shy - 52} L 0 ${shy + 40} L 34 ${shy - 52}`} fill="none" stroke={L.trim} strokeWidth={10} strokeLinejoin="round" />
          {[0, 1, 2].map((i) => <circle key={i} cx={0} cy={shy + 70 + i * 50} r={7} fill="#F5D76E" stroke={OL} strokeWidth={3} />)}
        </g>
      )}
      {kind === "boy" && <path d={`M -40 ${shy - 44} Q 0 ${shy - 4} 40 ${shy - 44}`} fill="none" stroke={L.trim} strokeWidth={10} />}
      {kind === "girl" && <path d={`M -50 ${shy - 40} Q 0 ${shy + 10} 50 ${shy - 40}`} fill="#fff" stroke={OL} strokeWidth={4} />}

      <g transform={`rotate(${tilt} 0 60)`}>
        {kind === "mother" ? (
          <>
            {/* tudung framing the face and draping over the shoulders */}
            <path d="M 0 -124 C 84 -124 122 -62 122 2 C 122 64 146 124 168 176 Q 0 236 -168 176 C -146 124 -122 64 -122 2 C -122 -62 -84 -124 0 -124 Z"
              fill={accent ?? "#F48FB1"} stroke={OL} strokeWidth={SW} />
            <path d="M -120 150 Q 0 196 120 150" fill="none" stroke="#E0709A" strokeWidth={6} opacity={0.6} />
            <ellipse cx={0} cy={8} rx={80} ry={90} fill={SKIN} stroke={OL} strokeWidth={SW} />
            <path d="M -80 -20 Q -60 -92 0 -96 Q 60 -92 80 -20 Q 40 -66 0 -68 Q -40 -66 -80 -20 Z" fill={accent ?? "#F48FB1"} />
            <circle cx={70} cy={112} r={8} fill="#FFE082" stroke={OL} strokeWidth={3} />
          </>
        ) : (
          <>
            {kind === "girl" &&
              [-1, 1].map((s) => (
                <g key={s}>
                  <circle cx={s * 98} cy={-30} r={34} fill="#2B1B17" stroke={OL} strokeWidth={SW} />
                  <path d={`M ${s * 72} -58 l ${s * 18} -18 l ${s * 6} 22 Z`} fill="#FF6B8B" stroke={OL} strokeWidth={3} />
                </g>
              ))}
            {[-1, 1].map((s) => (
              <ellipse key={s} cx={s * (adult ? 86 : 78)} cy={14} rx={14} ry={20} fill={SKIN} stroke={OL} strokeWidth={SW} />
            ))}
            <ellipse cx={0} cy={6} rx={adult ? 86 : 80} ry={adult ? 96 : 86} fill={SKIN} stroke={OL} strokeWidth={SW} />
            {/* hair */}
            {kind === "father" && (
              <>
                <path d="M -88 -10 C -92 -70 -50 -100 0 -100 C 52 -100 92 -70 88 -10 C 70 -46 30 -58 0 -56 C -32 -58 -70 -46 -88 -10 Z" fill="#2B1B17" stroke={OL} strokeWidth={SW} />
                {/* songkok */}
                <path d="M -78 -60 L -70 -128 Q 0 -140 70 -128 L 78 -60 Q 0 -74 -78 -60 Z" fill="#1E1A22" stroke={OL} strokeWidth={SW} />
                <path d="M -64 -122 Q 0 -132 64 -122" fill="none" stroke="#3A3242" strokeWidth={6} />
              </>
            )}
            {kind === "boy" && (
              <path d="M -84 -4 C -90 -78 -44 -98 0 -98 C 50 -98 90 -74 84 -6 C 66 -40 30 -52 4 -46 C 10 -60 -6 -62 -12 -44 C -44 -42 -70 -30 -84 -4 Z" fill="#2B1B17" stroke={OL} strokeWidth={SW} />
            )}
            {kind === "girl" && (
              <path d="M -84 4 C -92 -80 -44 -100 0 -100 C 48 -100 92 -80 84 4 C 76 -30 60 -50 30 -56 Q 0 -40 -30 -56 C -60 -50 -76 -30 -84 4 Z" fill="#2B1B17" stroke={OL} strokeWidth={SW} />
            )}
          </>
        )}
        <g transform={adult ? "translate(0 8)" : "translate(0 10) scale(0.92)"}>
          <Face expr={expr} blink={blink} look={look} talk={talk} milkMoustache={milkMoustache} />
          {kind === "father" && !milkMoustache && (
            <path d={`M ${-28 + look} 24 Q ${-12 + look} 14 ${look} 22 Q ${12 + look} 14 ${28 + look} 24 Q ${14 + look} 30 ${look} 26 Q ${-14 + look} 30 ${-28 + look} 24 Z`} fill="#2B1B17" />
          )}
        </g>
      </g>
      {front}
      {arm(-1, armL ?? null)}
      {arm(1, armR ?? null)}
    </g>
  );
};
