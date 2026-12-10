import React from "react";
import { Img, interpolate, interpolateColors, useCurrentFrame, useVideoConfig } from "remotion";
import type { Block, Rect } from "../types";
import { W, alpha, type Theme } from "../theme";
import { useEnter, useRange } from "../anim";
import { Icon } from "./Icon";
import { asset } from "./asset";

type BP<T extends Block["type"]> = { b: Extract<Block, { type: T }>; d: number; t: Theme };

const label = (t: Theme, size: number, color: string): React.CSSProperties => ({
  fontFamily: t.body,
  fontWeight: 800,
  fontSize: size,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  color,
  lineHeight: 1.2,
});

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Sinar cahaya berputar di belakang produk */
const Rays: React.FC<{ color: string; o: number }> = ({ color, o }) => {
  const frame = useCurrentFrame();
  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        top: "48%",
        width: 1500,
        height: 1500,
        marginLeft: -750,
        marginTop: -750,
        opacity: o * 0.5,
        background: `repeating-conic-gradient(from ${frame * 0.6}deg, ${alpha(color, 0.0)} 0deg, ${alpha(color, 0.35)} 6deg, ${alpha(color, 0)} 14deg, ${alpha(color, 0)} 30deg)`,
        WebkitMaskImage: "radial-gradient(circle, black 0%, rgba(0,0,0,0.6) 30%, transparent 62%)",
        maskImage: "radial-gradient(circle, black 0%, rgba(0,0,0,0.6) 30%, transparent 62%)",
      }}
    />
  );
};

export const Product: React.FC<{
  b: Extract<Block, { type: "product" }>;
  d: number;
  t: Theme;
  /** warna tint semasa (override dari switcher) */
  tintNow?: string;
}> = ({ b, d, t, tintNow }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = useEnter(d, { damping: 12 });
  const o = useRange(d, d + 6);
  const f = frame - d;
  // lebar ikut bekas (lajur penuh atau lajur dalam `row`); px anggaran untuk saiz cahaya
  const pct = b.width ?? 0.9;
  const w = pct * (W - t.padX * 2);

  // kesan "hidupkan lampu": kelip-kelip kemudian terang
  const onAt = 10;
  let bright = 1;
  let lit = 1;
  if (b.powerOn) {
    const seq = [0.35, 0.35, 0.35, 1.15, 0.45, 0.45, 1.2, 1.2, 0.6, 1.1];
    const i = f - onAt;
    bright = i < 0 ? 0.35 : i < seq.length ? seq[i] : 1;
    lit = i < 0 ? 0 : i < seq.length ? (seq[i] > 1 ? 1 : 0.15) : 1;
  }

  // warna tint panel
  let tint = tintNow;
  if (!tint && b.tints?.length) {
    const ts = b.tints.map((x) => d + Math.round(x.at * fps));
    tint = b.tints[0].color;
    for (let i = 1; i < ts.length; i++) {
      if (frame >= ts[i] - 6) tint = interpolateColors(frame, [ts[i] - 6, ts[i]], [b.tints[i - 1].color, b.tints[i].color]);
    }
  }
  const glowColor = b.glow === false ? undefined : tint ?? b.glow ?? "#fff4d6";
  const bob = b.float === false ? 0 : Math.sin(f / 18) * 10;
  const shineX = interpolate((f - 18) % 75, [0, 30], [-60, 160], clamp);
  const mask = `url(${asset(b.src)})`;
  const panel: Rect = b.panel ?? { x: 0.15, y: 0.12, w: 0.7, h: 0.5 };

  return (
    <div
      style={{
        position: "relative",
        width: `${pct * 100}%`,
        alignSelf: b.align === "left" ? "flex-start" : b.align === "right" ? "flex-end" : "center",
        opacity: o,
        transform: `translateY(${(1 - enter) * 120 + bob}px) scale(${0.7 + 0.3 * enter}) rotate(${(1 - enter) * -6}deg)`,
      }}
    >
      {glowColor && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: `${(panel.y + panel.h / 2) * 100}%`,
            width: w * 1.5,
            height: w * 1.2,
            marginLeft: -w * 0.75,
            marginTop: -w * 0.6,
            borderRadius: "50%",
            background: `radial-gradient(closest-side, ${alpha(glowColor.startsWith("#") ? glowColor : "#ffffff", 0.55 * lit)}, transparent)`,
            filter: "blur(20px)",
          }}
        />
      )}
      {b.rays && glowColor && <Rays color={glowColor.startsWith("#") ? glowColor : "#ffffff"} o={lit} />}
      <div style={{ position: "relative", filter: `brightness(${bright}) drop-shadow(0 40px 50px rgba(0,0,0,0.65))` }}>
        <Img src={asset(b.src)} style={{ width: "100%", display: "block" }} />
        {tint && (
          <div
            style={{
              position: "absolute",
              left: `${panel.x * 100}%`,
              top: `${panel.y * 100}%`,
              width: `${panel.w * 100}%`,
              height: `${panel.h * 100}%`,
              background: tint,
              mixBlendMode: "multiply",
              borderRadius: 18,
              opacity: 0.9,
            }}
          />
        )}
        {(tint || b.powerOn) && (
          <div
            style={{
              position: "absolute",
              left: `${panel.x * 100}%`,
              top: `${panel.y * 100}%`,
              width: `${panel.w * 100}%`,
              height: `${panel.h * 100}%`,
              background: `radial-gradient(closest-side, ${alpha(glowColor?.startsWith("#") ? glowColor : "#ffffff", 0.75 * lit)}, transparent)`,
              mixBlendMode: "screen",
              filter: "blur(6px)",
            }}
          />
        )}
        {b.shine !== false && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `linear-gradient(105deg, transparent ${shineX - 12}%, rgba(255,255,255,0.55) ${shineX}%, transparent ${shineX + 12}%)`,
              WebkitMaskImage: mask,
              maskImage: mask,
              WebkitMaskSize: "100% 100%",
              maskSize: "100% 100%",
              mixBlendMode: "screen",
            }}
          />
        )}
      </div>
    </div>
  );
};

export const Switcher: React.FC<BP<"switcher">> = ({ b, d, t }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const every = Math.round((b.every ?? 1.1) * fps);
  const first = d + 18;
  const raw = Math.max(0, frame - first);
  const idx = frame < first ? 0 : Math.min(b.items.length - 1, Math.floor(raw / every));
  const into = raw - idx * every;
  const prev = b.items[Math.max(0, idx - 1)].color;
  const cur = b.items[idx].color;
  const tintNow = idx === 0 || frame < first ? b.items[0].color : interpolateColors(into, [0, 6], [prev, cur]);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 34, width: "100%" }}>
      <Product b={{ type: "product", src: b.src, panel: b.panel, width: b.width ?? 0.85, rays: true }} d={d} t={t} tintNow={tintNow} />
      <div style={{ display: "flex", gap: 16, width: "100%" }}>
        {b.items.map((it, i) => {
          const active = i === idx && frame >= d;
          const o = interpolate(frame, [d + 6 + i * 4, d + 14 + i * 4], [0, 1], clamp);
          const pop = active ? interpolate(into, [0, 4, 9], [1, 1.08, 1.04], clamp) : 1;
          return (
            <div
              key={i}
              style={{
                flex: 1,
                opacity: o * (active ? 1 : 0.55),
                transform: `translateY(${(1 - o) * 30}px) scale(${pop})`,
                padding: "18px 14px 16px",
                borderRadius: 10,
                textAlign: "center",
                background: active ? alpha(it.color, 0.95) : "rgba(255,255,255,0.06)",
                border: `2px solid ${active ? it.color : "rgba(255,255,255,0.15)"}`,
                boxShadow: active ? `0 0 40px ${alpha(it.color, 0.6)}` : "none",
              }}
            >
              <div style={{ fontFamily: t.display, fontSize: 56, lineHeight: 1, color: active ? t.navy : t.white }}>{it.label}</div>
              {it.sub && <div style={{ ...label(t, 22, active ? t.navy : t.muted), marginTop: 6 }}>{it.sub}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const Features: React.FC<BP<"features">> = ({ b, d, t }) => {
  const frame = useCurrentFrame();
  const cols = b.cols ?? 2;
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 18, width: "100%" }}>
      {b.items.map((it, i) => {
        const di = d + i * 6;
        const p = interpolate(frame, [di, di + 10], [0, 1], { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 3) });
        return (
          <div
            key={i}
            style={{
              opacity: p,
              transform: `translateY(${(1 - p) * 50}px) scale(${0.9 + 0.1 * p})`,
              background: t.card,
              border: `1px solid ${t.cardBorder}`,
              borderTop: `4px solid ${t.red}`,
              borderRadius: 10,
              padding: "26px 24px 24px",
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div
              style={{
                width: 76,
                height: 76,
                borderRadius: 76,
                background: alpha(t.red, 0.15),
                border: `2px solid ${alpha(t.red, 0.7)}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name={it.icon} size={42} color={t.red} />
            </div>
            <div style={{ fontFamily: t.display, fontSize: 52, lineHeight: 1.02, color: t.white, textTransform: "uppercase" }}>{it.title}</div>
            {it.sub && <div style={{ fontFamily: t.body, fontWeight: 700, fontSize: 25, color: t.muted, lineHeight: 1.3 }}>{it.sub}</div>}
          </div>
        );
      })}
    </div>
  );
};

export const Badges: React.FC<BP<"badges">> = ({ b, d, t }) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ display: "flex", width: "100%", justifyContent: "space-between", gap: 10 }}>
      {b.items.map((it, i) => {
        const di = d + i * 5;
        const p = interpolate(frame, [di, di + 9], [0, 1], clamp);
        return (
          <div
            key={i}
            style={{
              flex: 1,
              opacity: p,
              transform: `scale(${0.6 + 0.4 * p})`,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 12,
              padding: "20px 8px",
              borderLeft: i ? "1px solid rgba(255,255,255,0.15)" : "none",
            }}
          >
            <Icon name={it.icon} size={64} color={t.white} stroke={1.6} />
            <div style={{ ...label(t, 22, t.white), textAlign: "center" }}>{it.text}</div>
          </div>
        );
      })}
    </div>
  );
};

export const Cta: React.FC<BP<"cta">> = ({ b, d, t }) => {
  const frame = useCurrentFrame();
  const p = useEnter(d, { damping: 10 });
  const f = frame - d;
  const pulse = 1 + 0.035 * Math.sin(f / 5);
  const shine = interpolate(f % 45, [0, 22], [-30, 130], clamp);
  const bounce = Math.abs(Math.sin(f / 7)) * 26;
  const subO = useRange(d + 8, d + 16);
  const arrowO = useRange(d + 12, d + 20);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22, width: "100%" }}>
      <div
        style={{
          position: "relative",
          overflow: "hidden",
          transform: `scale(${(0.5 + 0.5 * p) * pulse})`,
          opacity: Math.min(1, p * 1.5),
          background: t.red,
          borderRadius: 80,
          padding: "26px 56px 24px",
          display: "flex",
          alignItems: "center",
          gap: 22,
          boxShadow: `0 0 ${50 + 20 * Math.sin(f / 5)}px ${alpha(t.red, 0.75)}, 0 20px 40px rgba(0,0,0,0.5)`,
        }}
      >
        <Icon name={b.icon ?? "cart"} size={66} color={t.white} stroke={2.4} />
        <div style={{ fontFamily: t.display, fontSize: 76, color: t.white, lineHeight: 1 }}>{b.text}</div>
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `linear-gradient(105deg, transparent ${shine - 15}%, rgba(255,255,255,0.45) ${shine}%, transparent ${shine + 15}%)`,
          }}
        />
      </div>
      {b.sub && (
        <div style={{ ...label(t, 28, t.white), opacity: subO, textAlign: "center" }}>{b.sub}</div>
      )}
      {b.arrow !== false && (
        <div style={{ transform: `translateY(${bounce}px)`, opacity: arrowO }}>
          <svg width="90" height="90" viewBox="0 0 24 24" fill="none" stroke={t.white} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 4v15M5 12l7 7 7-7" />
          </svg>
        </div>
      )}
    </div>
  );
};

export const Battery: React.FC<BP<"battery">> = ({ b, d, t }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const o = useRange(d, d + 8);
  const p = interpolate(frame, [d + 6, d + 6 + fps * 1.4], [0, 1], { ...clamp, easing: (x) => 1 - Math.pow(1 - x, 3) });
  const v = Math.round(b.value * p);
  const col = interpolateColors(v, [0, 30, 70, 100], ["#e3172d", "#f5a524", "#7bd34f", "#3ddc84"]);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 40, opacity: o, transform: `translateY(${(1 - o) * 30}px)` }}>
      <div style={{ position: "relative", width: 340, height: 170, border: `8px solid ${t.white}`, borderRadius: 26, padding: 12 }}>
        <div style={{ position: "absolute", right: -30, top: 50, width: 20, height: 54, background: t.white, borderRadius: "0 8px 8px 0" }} />
        <div style={{ height: "100%", width: `${v}%`, background: col, borderRadius: 12, boxShadow: `0 0 30px ${col}` }} />
      </div>
      <div>
        <div style={{ fontFamily: t.display, fontSize: 170, lineHeight: 0.95, color: t.white, fontVariantNumeric: "tabular-nums" }}>{v}%</div>
        {b.label && <div style={{ ...label(t, 24, t.muted), maxWidth: 420 }}>{b.label}</div>}
      </div>
    </div>
  );
};
