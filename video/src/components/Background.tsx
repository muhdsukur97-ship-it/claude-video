import React from "react";
import { AbsoluteFill, Img, OffthreadVideo, interpolate, useCurrentFrame } from "remotion";
import type { Theme } from "../theme";
import { asset } from "./asset";

const isVideo = (s: string) => /\.(mp4|mov|webm|mkv)$/i.test(s);

/** Latar: gambar/video digelapkan + tint navy + zoom perlahan (Ken Burns). */
export const Background: React.FC<{ src?: string; frames: number; brightness?: number; blur?: number; t: Theme }> = ({ src, frames, brightness = 0.38, blur = 1.5, t }) => {
  const frame = useCurrentFrame();
  const z = interpolate(frame, [0, Math.max(1, frames)], [1.06, 1.16]);
  const media: React.CSSProperties = {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    transform: `scale(${z})`,
    filter: `brightness(${brightness}) saturate(0.75) blur(${blur}px)`,
  };
  return (
    <AbsoluteFill style={{ background: `radial-gradient(120% 80% at 50% 35%, ${t.navy2}, ${t.navy} 70%)` }}>
      {src && (isVideo(src) ? <OffthreadVideo src={asset(src)} muted style={media} /> : <Img src={asset(src)} style={media} />)}
      {/* tint navy + vignette */}
      <AbsoluteFill
        style={{
          background: `linear-gradient(180deg, rgba(11,19,36,0.55) 0%, rgba(11,19,36,0.25) 40%, rgba(11,19,36,0.7) 100%)`,
          mixBlendMode: "normal",
        }}
      />
      <AbsoluteFill style={{ background: "rgba(20,40,90,0.18)", mixBlendMode: "color" }} />
      <AbsoluteFill style={{ boxShadow: "inset 0 0 260px rgba(0,0,0,0.75)" }} />
    </AbsoluteFill>
  );
};
