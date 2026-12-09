import React from "react";
import { random } from "remotion";
import { OL, SW, Sparkle } from "./kit";

/** Glass of milk; (x, y) is the centre of the glass */
export const Glass: React.FC<{ x: number; y: number; rot?: number; level?: number; scale?: number }> = ({
  x, y, rot = 0, level = 0.78, scale = 1,
}) => {
  const h = 120, tw = 84, bw = 66;
  const top = -h / 2, bot = h / 2;
  const my = bot - (h - 10) * level;
  const wAt = (yy: number) => bw + ((tw - bw) * (bot - yy)) / h;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${scale})`}>
      <path d={`M ${-wAt(my) / 2 + 4} ${my} L ${wAt(my) / 2 - 4} ${my} L ${bw / 2 - 4} ${bot - 6} L ${-bw / 2 + 4} ${bot - 6} Z`} fill="#FFFDF7" />
      <ellipse cx={0} cy={my} rx={wAt(my) / 2 - 4} ry={6} fill="#FFFFFF" stroke="#EDE6DA" strokeWidth={2} />
      <path d={`M ${-tw / 2} ${top} L ${-bw / 2} ${bot} L ${bw / 2} ${bot} L ${tw / 2} ${top}`} fill="rgba(200,235,255,0.25)" stroke={OL} strokeWidth={SW} strokeLinejoin="round" />
      <path d={`M ${-tw / 2 + 14} ${top + 14} L ${-bw / 2 + 12} ${bot - 14}`} stroke="#fff" strokeWidth={6} strokeLinecap="round" opacity={0.85} />
    </g>
  );
};

/**
 * Placeholder pack: dark blue carton of "Susu Kambing Talbinah".
 * (x, y) is the centre of the front face. Replaced by PRODUCT_IMAGE when one is configured.
 */
export const ProductBox: React.FC<{
  x: number; y: number; w: number; h: number; rot?: number; shine?: number; image?: string | null; src?: string;
}> = ({ x, y, w, h, rot = 0, shine = -1, src }) => {
  const d = w * 0.22; // depth
  const id = `pb${Math.round(x)}${Math.round(y)}${Math.round(w)}`;
  if (src) {
    return (
      <g transform={`translate(${x} ${y}) rotate(${rot})`}>
        <image href={src} x={-w * 0.62} y={-h * 0.56} width={w * 1.24} height={h * 1.12} preserveAspectRatio="xMidYMid meet"
          style={{ filter: "drop-shadow(0 18px 18px rgba(0,0,0,0.35))" }} />
      </g>
    );
  }
  const fx = -w / 2, fy = -h / 2;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1E4FA8" />
          <stop offset="1" stopColor="#0B2559" />
        </linearGradient>
        <clipPath id={`${id}c`}>
          <rect x={fx} y={fy} width={w} height={h} rx={10} />
        </clipPath>
      </defs>
      <ellipse cx={d / 2} cy={h / 2 + 14} rx={w * 0.62} ry={16} fill="rgba(0,0,0,0.22)" />
      {/* side and top faces */}
      <path d={`M ${w / 2} ${fy} L ${w / 2 + d} ${fy - d * 0.6} L ${w / 2 + d} ${h / 2 - d * 0.6} L ${w / 2} ${h / 2} Z`} fill="#0A1C45" stroke={OL} strokeWidth={SW} strokeLinejoin="round" />
      <path d={`M ${fx} ${fy} L ${fx + d} ${fy - d * 0.6} L ${w / 2 + d} ${fy - d * 0.6} L ${w / 2} ${fy} Z`} fill="#2C63C4" stroke={OL} strokeWidth={SW} strokeLinejoin="round" />
      <rect x={fx} y={fy} width={w} height={h} rx={10} fill={`url(#${id}f)`} stroke={OL} strokeWidth={SW} />
      <g clipPath={`url(#${id}c)`}>
        {/* gold top band */}
        <rect x={fx} y={fy + h * 0.06} width={w} height={h * 0.13} fill="#F2C14E" />
        <text x={0} y={fy + h * 0.155} textAnchor="middle" fontFamily="Fredoka" fontWeight={700} fontSize={h * 0.075} fill="#0B2559" letterSpacing={2}>
          SUSU KAMBING
        </text>
        <text x={0} y={fy + h * 0.34} textAnchor="middle" fontFamily="Fredoka" fontWeight={700} fontSize={h * 0.125} fill="#F7D774" stroke="#0B2559" strokeWidth={2} letterSpacing={1}>
          TALBINAH
        </text>
        {/* goat badge */}
        <g transform={`translate(0 ${fy + h * 0.56}) scale(${w / 330})`}>
          <circle r={78} fill="#FFFFFF" opacity={0.95} />
          <circle r={78} fill="none" stroke="#F2C14E" strokeWidth={8} />
          <path d="M -30 -40 Q -52 -70 -28 -84 Q -36 -62 -18 -46 Z M 30 -40 Q 52 -70 28 -84 Q 36 -62 18 -46 Z" fill="#B08850" stroke={OL} strokeWidth={4} />
          <ellipse cx={-46} cy={-22} rx={24} ry={11} fill="#F5F0E6" stroke={OL} strokeWidth={4} transform="rotate(-24 -46 -22)" />
          <ellipse cx={46} cy={-22} rx={24} ry={11} fill="#F5F0E6" stroke={OL} strokeWidth={4} transform="rotate(24 46 -22)" />
          <path d="M -32 -40 Q 0 -60 32 -40 Q 40 10 18 44 Q 0 56 -18 44 Q -40 10 -32 -40 Z" fill="#F5F0E6" stroke={OL} strokeWidth={4} />
          <circle cx={-14} cy={-12} r={5} fill={OL} />
          <circle cx={14} cy={-12} r={5} fill={OL} />
          <ellipse cx={0} cy={30} rx={14} ry={9} fill="#F4B6B6" stroke={OL} strokeWidth={3} />
          <path d="M -8 50 Q 0 70 8 50" fill="#F5F0E6" stroke={OL} strokeWidth={3} />
        </g>
        {/* ingredient line */}
        <rect x={fx} y={fy + h * 0.79} width={w} height={h * 0.13} fill="rgba(255,255,255,0.12)" />
        <text x={0} y={fy + h * 0.875} textAnchor="middle" fontFamily="Fredoka" fontWeight={600} fontSize={h * 0.055} fill="#FFFFFF">
          Kurma Ajwa • Barli • Madu
        </text>
        {shine >= 0 && shine <= 1 && (
          <rect x={fx - w + shine * (w * 3)} y={fy - h * 0.2} width={w * 0.28} height={h * 1.4} fill="rgba(255,255,255,0.35)" transform={`rotate(20 0 0)`} />
        )}
      </g>
    </g>
  );
};

export const DateFruit: React.FC<{ x: number; y: number; s?: number; rot?: number }> = ({ x, y, s = 1, rot = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    <ellipse rx={30} ry={52} fill="#6B2E14" stroke={OL} strokeWidth={SW} />
    <path d="M -14 -30 Q -22 0 -12 30" stroke="#8C4422" strokeWidth={6} fill="none" strokeLinecap="round" />
    <ellipse cx={-10} cy={-22} rx={7} ry={14} fill="#A0592F" opacity={0.8} />
    <path d="M -10 -50 Q 0 -60 10 -50 L 6 -44 L -6 -44 Z" fill="#C79A5B" stroke={OL} strokeWidth={4} />
  </g>
);

export const Barley: React.FC<{ x: number; y: number; s?: number; rot?: number }> = ({ x, y, s = 1, rot = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    <path d="M 0 90 Q 4 20 0 -70" stroke="#B88A2E" strokeWidth={7} fill="none" strokeLinecap="round" />
    {[-60, -36, -12, 12, 36].map((yy, i) =>
      [-1, 1].map((side) => (
        <g key={`${i}${side}`} transform={`translate(${side * 12} ${yy}) rotate(${side * 28})`}>
          <ellipse rx={11} ry={20} fill="#F0C14B" stroke={OL} strokeWidth={4} />
          <path d={`M 0 -20 L ${side * 6} -54`} stroke="#D9A93A" strokeWidth={3} />
        </g>
      ))
    )}
    <ellipse cx={0} cy={-80} rx={10} ry={18} fill="#F0C14B" stroke={OL} strokeWidth={4} />
  </g>
);

export const HoneyJar: React.FC<{ x: number; y: number; s?: number; rot?: number; drip?: number }> = ({ x, y, s = 1, rot = 0, drip = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    <path d="M -50 -40 Q -62 20 -48 56 Q 0 74 48 56 Q 62 20 50 -40 Z" fill="#F5A623" stroke={OL} strokeWidth={SW} />
    <path d="M -36 -20 Q -44 18 -34 44" stroke="#FFD27A" strokeWidth={10} fill="none" strokeLinecap="round" opacity={0.8} />
    <rect x={-54} y={-62} width={108} height={26} rx={8} fill="#C0392B" stroke={OL} strokeWidth={SW} />
    <path d={`M -54 -40 Q -40 ${-24 + drip * 10} -28 -40 Q -12 ${-12 + drip * 14} 4 -40 Q 22 ${-22 + drip * 8} 40 -40 L 54 -40 L -54 -40 Z`} fill="#F5A623" stroke={OL} strokeWidth={4} />
    <rect x={-30} y={0} width={60} height={30} rx={6} fill="#FFF3D6" stroke={OL} strokeWidth={3} />
    <text x={0} y={22} textAnchor="middle" fontFamily="Fredoka" fontWeight={700} fontSize={18} fill="#8A4B0F">MADU</text>
  </g>
);

export const Pomegranate: React.FC<{ x: number; y: number; s?: number; rot?: number }> = ({ x, y, s = 1, rot = 0 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    <path d="M -16 -50 L -22 -72 L -8 -62 L 0 -78 L 8 -62 L 22 -72 L 16 -50 Z" fill="#B71C1C" stroke={OL} strokeWidth={4} strokeLinejoin="round" />
    <circle r={56} fill="#D84343" stroke={OL} strokeWidth={SW} />
    <ellipse cx={-20} cy={-22} rx={14} ry={20} fill="#F28C8C" opacity={0.8} transform="rotate(30 -20 -22)" />
    <path d="M 20 30 Q 32 14 30 -4" stroke="#A32626" strokeWidth={5} fill="none" strokeLinecap="round" />
  </g>
);

/** Warm kitchen backdrop, full frame */
export const Kitchen: React.FC<{ frame: number; warm?: boolean }> = ({ frame, warm }) => (
  <g>
    <defs>
      <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={warm ? "#FFE3B8" : "#FFF3DF"} />
        <stop offset="1" stopColor={warm ? "#FFD49A" : "#FFE6C2"} />
      </linearGradient>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={warm ? "#FF9E6D" : "#7FD3FF"} />
        <stop offset="1" stopColor={warm ? "#FFD08A" : "#C9EEFF"} />
      </linearGradient>
      <pattern id="tiles" width="90" height="60" patternUnits="userSpaceOnUse">
        <rect width="90" height="60" fill="#BFE6DF" />
        <rect x="2" y="2" width="86" height="56" rx="6" fill="#D4F0EA" />
      </pattern>
    </defs>
    <rect width={1080} height={1920} fill="url(#wall)" />
    {/* window */}
    <g transform="translate(110 620)">
      <rect x={-12} y={-12} width={344} height={404} rx={18} fill="#FFFFFF" stroke={OL} strokeWidth={SW} />
      <rect width={320} height={380} rx={10} fill="url(#sky)" />
      {!warm && (
        <g transform={`translate(${(frame * 0.6) % 420 - 80} 0)`}>
          <ellipse cx={60} cy={110} rx={56} ry={24} fill="#fff" />
          <ellipse cx={92} cy={96} rx={36} ry={24} fill="#fff" />
        </g>
      )}
      {warm && <circle cx={230} cy={250} r={52} fill="#FFE08A" opacity={0.9} />}
      <path d="M 160 0 V 380 M 0 190 H 320" stroke="#FFFFFF" strokeWidth={12} />
      <path d="M -30 -24 Q 40 160 10 410 L -30 410 Z" fill="#FF8FA3" stroke={OL} strokeWidth={5} />
      <path d="M 350 -24 Q 280 160 310 410 L 350 410 Z" fill="#FF8FA3" stroke={OL} strokeWidth={5} />
      <rect x={-50} y={-40} width={420} height={26} rx={13} fill="#C68B59" stroke={OL} strokeWidth={5} />
    </g>
    {/* shelf with jars and a plant */}
    <g transform="translate(600 840)">
      <rect x={0} y={0} width={330} height={20} rx={8} fill="#C68B59" stroke={OL} strokeWidth={5} />
      <rect x={24} y={-86} width={60} height={86} rx={12} fill="#FFCC80" stroke={OL} strokeWidth={5} />
      <rect x={20} y={-100} width={68} height={20} rx={6} fill="#E57373" stroke={OL} strokeWidth={5} />
      <rect x={106} y={-64} width={52} height={64} rx={10} fill="#A5D6A7" stroke={OL} strokeWidth={5} />
      <rect x={102} y={-76} width={60} height={18} rx={6} fill="#4FC3F7" stroke={OL} strokeWidth={5} />
      <path d="M 220 0 L 210 -60 L 290 -60 L 280 0 Z" fill="#E07A5F" stroke={OL} strokeWidth={5} />
      {[-30, -8, 14, 36].map((a, i) => (
        <ellipse key={i} cx={250 + a} cy={-96 - Math.abs(a) * 0.3} rx={14} ry={34} fill="#66BB6A" stroke={OL} strokeWidth={4}
          transform={`rotate(${a + Math.sin(frame / 20 + i) * 3} ${250 + a} -60)`} />
      ))}
    </g>
    {/* clock */}
    <g transform="translate(860 680)">
      <circle r={54} fill="#fff" stroke={OL} strokeWidth={SW} />
      <path d={`M 0 0 L 0 -34`} stroke={OL} strokeWidth={6} strokeLinecap="round" transform={`rotate(${frame * 0.5})`} />
      <path d="M 0 0 L 22 0" stroke={OL} strokeWidth={6} strokeLinecap="round" />
    </g>
    <rect y={1060} width={1080} height={260} fill="url(#tiles)" />
    <rect y={1600} width={1080} height={320} fill={warm ? "#B9774A" : "#C98C5A"} />
  </g>
);

/** Kitchen table; top surface at `top` */
export const Table: React.FC<{ top: number; cloth?: string }> = ({ top, cloth = "#FFFFFF" }) => (
  <g>
    <rect x={-20} y={top} width={1120} height={60} rx={10} fill="#D99A5F" stroke={OL} strokeWidth={SW} />
    <rect x={-20} y={top + 60} width={1120} height={900} fill="#B9773F" stroke={OL} strokeWidth={SW} />
    <path d={`M -20 ${top + 60} H 1100 V ${top + 150} Q 1000 ${top + 200} 900 ${top + 150} Q 800 ${top + 200} 700 ${top + 150} Q 600 ${top + 200} 500 ${top + 150} Q 400 ${top + 200} 300 ${top + 150} Q 200 ${top + 200} 100 ${top + 150} Q 40 ${top + 180} -20 ${top + 150} Z`}
      fill={cloth} stroke={OL} strokeWidth={5} opacity={0.95} />
    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
      <circle key={i} cx={i * 110 - 10} cy={top + 110} r={12} fill="#FF8FA3" opacity={0.7} />
    ))}
  </g>
);

export const Sunburst: React.FC<{ frame: number; c1: string; c2: string; cx?: number; cy?: number }> = ({ frame, c1, c2, cx = 540, cy = 900 }) => {
  const rays = 20;
  return (
    <g>
      <rect width={1080} height={1920} fill={c1} />
      <g transform={`translate(${cx} ${cy}) rotate(${frame * 0.4})`}>
        {new Array(rays).fill(0).map((_, i) => {
          const a0 = (i / rays) * Math.PI * 2, a1 = ((i + 0.5) / rays) * Math.PI * 2, R = 2000;
          return <path key={i} d={`M 0 0 L ${R * Math.cos(a0)} ${R * Math.sin(a0)} L ${R * Math.cos(a1)} ${R * Math.sin(a1)} Z`} fill={c2} />;
        })}
      </g>
      <defs>
        <radialGradient id="glow" cx={cx / 1080} cy={cy / 1920} r="0.6">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity={0.85} />
          <stop offset="0.45" stopColor="#FFFFFF" stopOpacity={0.15} />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect width={1080} height={1920} fill="url(#glow)" />
    </g>
  );
};

export const Sparkles: React.FC<{ frame: number; seed: string; n: number; cx: number; cy: number; rx: number; ry: number; color?: string }> = ({
  frame, seed, n, cx, cy, rx, ry, color = "#FFFFFF",
}) => (
  <g>
    {new Array(n).fill(0).map((_, i) => {
      const a = random(`${seed}a${i}`) * Math.PI * 2;
      const r = 0.55 + random(`${seed}r${i}`) * 0.45;
      const ph = random(`${seed}p${i}`) * 60;
      const tw = Math.max(0, Math.sin(((frame + ph) / 22) * Math.PI));
      return (
        <Sparkle key={i} x={cx + Math.cos(a) * rx * r} y={cy + Math.sin(a) * ry * r} size={10 + 26 * random(`${seed}s${i}`) * tw}
          color={i % 3 === 0 ? "#FFE36E" : color} rot={frame * 2} opacity={tw} />
      );
    })}
  </g>
);

export const Confetti: React.FC<{ frame: number; n?: number; start?: number }> = ({ frame, n = 70, start = 0 }) => {
  const colors = ["#FF5C8A", "#FFD23F", "#3BCEAC", "#4D8BFF", "#B57BFF", "#FF8C42"];
  const f = frame - start;
  if (f < 0) return null;
  return (
    <g>
      {new Array(n).fill(0).map((_, i) => {
        const x0 = random(`cx${i}`) * 1080;
        const speed = 5 + random(`cs${i}`) * 7;
        const delay = random(`cd${i}`) * 50;
        const y = -60 + (f - delay) * speed;
        if (f < delay) return null;
        const yy = y % 2040;
        const x = x0 + Math.sin((f + i * 13) / 14) * 30;
        const rot = (f + i * 20) * (4 + random(`cr${i}`) * 6);
        const flip = Math.abs(Math.cos((f + i * 7) / 8));
        return (
          <rect key={i} x={-10} y={-6} width={20} height={12} rx={3} fill={colors[i % colors.length]}
            transform={`translate(${x} ${yy}) rotate(${rot}) scale(1 ${0.3 + flip * 0.7})`} />
        );
      })}
    </g>
  );
};
