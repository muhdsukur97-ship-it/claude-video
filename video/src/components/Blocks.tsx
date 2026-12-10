import React from "react";
import { Img, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { Block, VsSide } from "../types";
import type { Theme } from "../theme";
import { W, alpha } from "../theme";
import { useEnter, useRange } from "../anim";
import { RichText } from "./RichText";
import { Icon } from "./Icon";

export { asset } from "./asset";
import { asset } from "./asset";
import { Badges, Battery, Cta, Features, Product, Switcher } from "./ProductBlocks";

export type Timed = { block: Block; start: number; children?: Timed[] };
type BP<T extends Block["type"]> = { b: Extract<Block, { type: T }>; d: number; t: Theme };

const CONTENT_W = (t: Theme) => W - t.padX * 2;

const labelStyle = (t: Theme, size = 20, color = t.muted): React.CSSProperties => ({
  fontFamily: t.body,
  fontWeight: 800,
  fontSize: size,
  letterSpacing: "0.16em",
  textTransform: "uppercase",
  color,
  lineHeight: 1.25,
});

/** Animasi masuk generik: naik + fade */
const Rise: React.FC<{ d: number; children: React.ReactNode; y?: number; x?: number; scale?: number; style?: React.CSSProperties }> = ({
  d, children, y = 36, x = 0, scale = 1, style,
}) => {
  const p = useEnter(d);
  const o = useRange(d, d + 6);
  return (
    <div
      style={{
        opacity: o,
        transform: `translate(${(1 - p) * x}px, ${(1 - p) * y}px) scale(${scale + (1 - scale) * p})`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

const Wipe: React.FC<{ d: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ d, children, style }) => {
  const p = useRange(d, d + 9);
  return (
    <div style={{ clipPath: `inset(-10% ${(1 - p) * 100}% -10% 0)`, ...style }}>{children}</div>
  );
};

// ---------- blok ----------

const Tag: React.FC<BP<"tag">> = ({ b, d, t }) => {
  const v = b.variant ?? "red";
  const style: React.CSSProperties =
    v === "red"
      ? { background: t.red, color: t.white }
      : v === "white"
      ? { background: t.white, color: t.navy }
      : { background: "rgba(20,36,72,0.7)", color: t.white, border: "2px solid rgba(110,145,220,0.6)" };
  return (
    <Wipe d={d} style={{ display: "inline-block", alignSelf: "flex-start" }}>
      <div style={{ ...labelStyle(t, 22, style.color as string), ...style, padding: "7px 14px 6px" }}>{b.text}</div>
    </Wipe>
  );
};

const HEAD = { xl: 168, lg: 132, md: 100, sm: 74 } as const;

const Headline: React.FC<BP<"headline">> = ({ b, d, t }) => (
  <RichText text={b.text} t={t} delay={d} fontSize={HEAD[b.size ?? "lg"]} align={b.align} stagger={3} />
);

const Fakta: React.FC<BP<"fakta">> = ({ b, d, t }) => {
  const line = useRange(d + 6, d + 22);
  const pop = useEnter(d + 4, { damping: 10 });
  return (
    <div style={{ width: "100%" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 34 }}>
        <RichText text={b.label ?? "FAKTA"} t={t} delay={d} fontSize={104} />
        <div
          style={{
            fontFamily: t.display,
            fontSize: 160,
            lineHeight: 1,
            color: t.red,
            opacity: Math.min(1, pop * 1.5),
            transform: `scale(${0.6 + 0.4 * pop}) rotate(${(1 - pop) * -8}deg)`,
            transformOrigin: "left bottom",
          }}
        >
          #{b.number}
        </div>
      </div>
      <div
        style={{
          height: 4,
          marginTop: 18,
          background: `linear-gradient(90deg, ${t.red}, ${t.red} 55%, ${alpha(t.red,0)})`,
          transform: `scaleX(${line})`,
          transformOrigin: "left",
        }}
      />
    </div>
  );
};

const IconBubble: React.FC<{ icon: NonNullable<import("../types").IconName>; t: Theme; size: number; red?: boolean }> = ({ icon, t, size, red }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: size,
      flex: "none",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: red ? t.red : "rgba(255,255,255,0.06)",
      border: red ? "none" : "2.5px solid rgba(160,185,235,0.55)",
      boxShadow: red ? `0 0 28px ${t.red}66` : "none",
    }}
  >
    <Icon name={icon} size={size * 0.52} color={t.white} stroke={red ? 3 : 2} />
  </div>
);

const Point: React.FC<BP<"point">> = ({ b, d, t }) => {
  const v = b.variant ?? "card";
  const icon = b.icon ?? "x";
  const red = icon === "x" || icon === "alert" || v === "red";
  const bg =
    v === "plain"
      ? "transparent"
      : v === "red"
      ? `linear-gradient(90deg, ${alpha(t.red,0.28)}, ${alpha(t.red,0.04)})`
      : `linear-gradient(90deg, ${t.card}, rgba(22,33,58,0.15))`;
  return (
    <Rise d={d} x={-40} y={0} style={{ width: "100%" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 26,
          padding: v === "plain" ? "6px 0" : "22px 28px",
          background: bg,
          borderLeft: v === "plain" ? "none" : `1px solid ${t.cardBorder}`,
          borderTop: v === "plain" ? "none" : `1px solid ${t.cardBorder}`,
        }}
      >
        <IconBubble icon={icon} t={t} size={64} red={red} />
        <div>
          {b.label && <div style={{ ...labelStyle(t, 19), marginBottom: 6 }}>{b.label}</div>}
          <RichText text={b.text} t={t} delay={d + 4} fontSize={b.label ? 70 : 52} stagger={2} />
        </div>
      </div>
    </Rise>
  );
};

const Stat: React.FC<BP<"stat">> = ({ b, d, t }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const red = b.variant === "red";
  const labelO = useRange(d + 10, d + 18);
  const p = interpolate(frame, [d + 4, d + 4 + fps * 1.3], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: (x) => 1 - Math.pow(1 - x, 4),
  });
  const val = (b.value * p).toLocaleString("en-US", {
    minimumFractionDigits: b.decimals ?? 0,
    maximumFractionDigits: b.decimals ?? 0,
  });
  return (
    <Rise d={d} style={{ width: "100%" }}>
      <div
        style={{
          padding: "30px 40px 32px",
          background: red ? alpha(t.red,0.22) : t.card,
          border: `2px solid ${red ? alpha(t.red,0.65) : t.cardBorder}`,
          borderRadius: 8,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
          <IconBubble icon={b.icon ?? "chart"} t={t} size={96} red={red} />
          <div
            style={{
              fontFamily: t.display,
              fontSize: 168,
              lineHeight: 1,
              color: red ? t.red : t.white,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {b.prefix ?? ""}
            {val}
            {b.suffix ?? ""}
          </div>
        </div>
        {b.label && (
          <div style={{ ...labelStyle(t, 26, t.white), marginTop: 14, paddingLeft: 136, opacity: labelO }}>
            {b.label}
          </div>
        )}
      </div>
    </Rise>
  );
};

const Quote: React.FC<BP<"quote">> = ({ b, d, t }) => {
  const red = b.variant === "red";
  return (
    <Rise d={d} style={{ width: "100%" }}>
      <div
        style={{
          padding: "24px 34px 28px",
          background: red ? alpha(t.red,0.22) : t.card,
          border: `2px solid ${red ? alpha(t.red,0.6) : t.cardBorder}`,
          borderRadius: 6,
        }}
      >
        {b.label && <div style={{ ...labelStyle(t, 21, red ? t.red : t.muted), marginBottom: 6 }}>{b.label}</div>}
        <RichText text={b.text} t={t} delay={d + 5} fontSize={104} stagger={3} />
      </div>
    </Rise>
  );
};

const ImageBlock: React.FC<BP<"image">> = ({ b, d, t }) => {
  const p = useEnter(d, { damping: 13 });
  const o = useRange(d, d + 5);
  const style = b.style ?? "card";
  const w = (b.width ?? 0.62) * CONTENT_W(t);
  const tilt = b.tilt ?? 0;
  const align = b.align ?? "left";
  const img = (
    <Img
      src={asset(b.src)}
      style={{
        width: "100%",
        height: b.height ?? "auto",
        objectFit: "cover",
        display: "block",
      }}
    />
  );
  return (
    <div
      style={{
        width: b.pos ? "100%" : w,
        alignSelf: align === "left" ? "flex-start" : align === "right" ? "flex-end" : "center",
        opacity: o,
        transform: `translateY(${(1 - p) * 70}px) scale(${0.82 + 0.18 * p}) rotate(${tilt + (1 - p) * 5}deg)`,
      }}
    >
      {style === "cutout" ? (
        <div style={{ filter: "drop-shadow(0 30px 40px rgba(0,0,0,0.55))" }}>{img}</div>
      ) : (
        <div
          style={{
            background: style === "card" ? t.white : "transparent",
            padding: style === "card" ? 8 : 0,
            borderRadius: style === "card" ? 4 : 0,
            boxShadow: "0 34px 70px rgba(0,0,0,0.6)",
            position: "relative",
            overflow: "hidden",
          }}
        >
          {img}
          {b.caption && (
            <div
              style={{
                position: "absolute",
                left: style === "card" ? 8 : 0,
                right: style === "card" ? 8 : 0,
                bottom: style === "card" ? 8 : 0,
                padding: "34px 18px 12px",
                background: "linear-gradient(180deg, rgba(8,12,24,0), rgba(8,12,24,0.92))",
                ...labelStyle(t, 18, t.white),
              }}
            >
              {b.caption}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const Timeline: React.FC<BP<"timeline">> = ({ b, d, t }) => {
  const n = b.items.length;
  const per = 20;
  const line = useRange(d + 4, d + 4 + per * Math.max(1, n - 1));
  const frame = useCurrentFrame();
  return (
    <div style={{ width: "100%", position: "relative" }}>
      <div style={{ position: "absolute", left: 18, right: 18, top: 16, height: 4, background: "rgba(120,150,210,0.2)" }} />
      <div
        style={{
          position: "absolute",
          left: 18,
          right: 18,
          top: 16,
          height: 4,
          background: `linear-gradient(90deg, #5b7cc4, ${t.red})`,
          transform: `scaleX(${n > 1 ? line : 0})`,
          transformOrigin: "left",
        }}
      />
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        {b.items.map((it, i) => {
          const di = d + i * per;
          const o = interpolate(frame, [di, di + 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          const last = i === n - 1 && n > 1;
          const hl = it.highlight ?? last;
          return (
            <div key={i} style={{ opacity: o, textAlign: last ? "right" : "left", display: "flex", flexDirection: "column", alignItems: last ? "flex-end" : "flex-start" }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 36,
                  background: hl ? t.red : t.navy,
                  border: `4px solid ${hl ? t.red : "#7d97d0"}`,
                  boxShadow: hl ? `0 0 30px ${t.red}` : "none",
                  transform: `scale(${0.4 + 0.6 * o})`,
                }}
              />
              <div style={{ fontFamily: t.display, fontSize: 132, lineHeight: 1.05, marginTop: 18, color: hl ? t.red : t.white }}>{it.year}</div>
              {it.label && <div style={{ ...labelStyle(t, 21, t.muted), maxWidth: 380 }}>{it.label}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
};

const VsBox: React.FC<{ s: VsSide; t: Theme; d: number; from: number }> = ({ s, t, d, from }) => (
  <Rise d={d} x={from} y={0}>
    <div
      style={{
        width: 380,
        height: 240,
        background: s.color ?? t.navy2,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxShadow: "0 24px 50px rgba(0,0,0,0.5)",
        borderRadius: 6,
        overflow: "hidden",
      }}
    >
      {s.src ? (
        <Img src={asset(s.src)} style={{ width: "86%", height: "86%", objectFit: "contain" }} />
      ) : (
        <div style={{ fontFamily: t.display, fontSize: 84, color: t.white, textAlign: "center", lineHeight: 1 }}>{s.text}</div>
      )}
    </div>
  </Rise>
);

const Vs: React.FC<BP<"vs">> = ({ b, d, t }) => {
  const p = useEnter(d + 8, { damping: 9 });
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 20, width: "100%" }}>
      <VsBox s={b.left} t={t} d={d} from={-120} />
      <div style={{ fontFamily: t.display, fontSize: 104, color: t.white, transform: `scale(${p})` }}>VS</div>
      <VsBox s={b.right} t={t} d={d + 4} from={120} />
    </div>
  );
};

const Case: React.FC<BP<"case">> = ({ b, d, t }) => (
  <Wipe d={d} style={{ display: "flex", gap: 12, alignSelf: "flex-start" }}>
    <div style={{ ...labelStyle(t, 24, t.white), border: "2px solid rgba(255,255,255,0.85)", padding: "5px 12px 4px" }}>{b.label}</div>
    {b.tag && <div style={{ ...labelStyle(t, 24, t.white), background: t.red, padding: "7px 14px 6px" }}>{b.tag}</div>}
  </Wipe>
);

const TEXT = { sm: 22, md: 28, lg: 38 } as const;
const Text: React.FC<BP<"text">> = ({ b, d, t }) => (
  <RichText
    text={b.text}
    t={t}
    delay={d}
    font="body"
    weight={800}
    fontSize={TEXT[b.size ?? "md"]}
    letterSpacing="0.15em"
    lineHeight={1.35}
    align={b.align}
    color={b.color === "white" ? t.white : b.color === "red" ? t.red : "#c9d1e1"}
    reveal="fade"
  />
);

const IconBlock: React.FC<BP<"icon">> = ({ b, d, t }) => {
  const p = useEnter(d, { damping: 11 });
  return (
    <div style={{ alignSelf: b.align === "left" ? "flex-start" : "center", opacity: Math.min(1, p * 1.4), transform: `scale(${0.5 + 0.5 * p})` }}>
      <Icon name={b.icon} size={b.size ?? 190} color={b.color === "red" ? t.red : t.white} stroke={1.3} />
    </div>
  );
};

const Divider: React.FC<BP<"divider">> = ({ b, d, t }) => {
  const p = useRange(d, d + 14);
  return (
    <div
      style={{
        width: `${(b.width ?? 1) * 100}%`,
        height: 4,
        background: `linear-gradient(90deg, ${t.red}, ${t.red} 60%, ${alpha(t.red,0.1)})`,
        transform: `scaleX(${p})`,
        transformOrigin: "left",
      }}
    />
  );
};

export const BlockView: React.FC<{ item: Timed; t: Theme }> = ({ item, t }) => {
  const { block: b, start: d } = item;
  switch (b.type) {
    case "tag": return <Tag b={b} d={d} t={t} />;
    case "headline": return <Headline b={b} d={d} t={t} />;
    case "fakta": return <Fakta b={b} d={d} t={t} />;
    case "point": return <Point b={b} d={d} t={t} />;
    case "stat": return <Stat b={b} d={d} t={t} />;
    case "quote": return <Quote b={b} d={d} t={t} />;
    case "image": return <ImageBlock b={b} d={d} t={t} />;
    case "timeline": return <Timeline b={b} d={d} t={t} />;
    case "vs": return <Vs b={b} d={d} t={t} />;
    case "case": return <Case b={b} d={d} t={t} />;
    case "text": return <Text b={b} d={d} t={t} />;
    case "icon": return <IconBlock b={b} d={d} t={t} />;
    case "divider": return <Divider b={b} d={d} t={t} />;
    case "product": return <Product b={b} d={d} t={t} />;
    case "switcher": return <Switcher b={b} d={d} t={t} />;
    case "features": return <Features b={b} d={d} t={t} />;
    case "badges": return <Badges b={b} d={d} t={t} />;
    case "cta": return <Cta b={b} d={d} t={t} />;
    case "battery": return <Battery b={b} d={d} t={t} />;
    case "spacer": return <div style={{ height: b.size ?? 40 }} />;
    case "row":
      return (
        <div style={{ display: "flex", gap: b.gap ?? 28, width: "100%", alignItems: "flex-start" }}>
          {(item.children ?? []).map((c, i) => (
            <div key={i} style={{ flex: b.flex?.[i] ?? 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
              <BlockShell item={c} t={t} />
            </div>
          ))}
        </div>
      );
    default:
      return null;
  }
};

/** Bungkus: kedudukan bebas, margin, & animasi keluar (out). */
export const BlockShell: React.FC<{ item: Timed; t: Theme }> = ({ item, t }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const b = item.block;
  if (frame < item.start - 1 && b.type !== "spacer" && b.type !== "row") {
    // belum muncul — simpan ruang supaya susun atur tak melompat
    return (
      <div style={{ visibility: "hidden", ...(b.pos ? posStyle(b.pos) : {}), marginTop: b.mt }}>
        <BlockView item={item} t={t} />
      </div>
    );
  }
  const outF = b.out !== undefined ? Math.round(b.out * fps) : undefined;
  const outO = outF !== undefined ? interpolate(frame, [outF - 6, outF], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
  if (outO <= 0) return b.pos ? null : <div style={{ display: "none" }} />;
  return (
    <div
      style={{
        opacity: outO,
        marginTop: b.mt,
        display: "flex",
        flexDirection: "column",
        ...(b.pos ? posStyle(b.pos) : {}),
      }}
    >
      <BlockView item={item} t={t} />
    </div>
  );
};

const posStyle = (p: NonNullable<Block["pos"]>): React.CSSProperties => ({
  position: "absolute",
  left: p.x,
  top: p.y,
  width: p.w,
  height: p.h,
  transform: p.rotate ? `rotate(${p.rotate}deg)` : undefined,
});
