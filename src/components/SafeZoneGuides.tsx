import React from "react";
import { AbsoluteFill } from "remotion";
import { H, SAFE, W } from "../safeZones";

// Debug overlay (SafeZoneCheck composition only): red = platform UI, green = safe area.
export const SafeZoneGuides: React.FC = () => {
  const red = "rgba(255,0,60,0.35)";
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: SAFE.top, background: red }} />
      <div style={{ position: "absolute", left: 0, bottom: 0, width: W, height: SAFE.bottom, background: red }} />
      <div style={{ position: "absolute", right: 0, top: SAFE.top, width: SAFE.right, height: H - SAFE.top - SAFE.bottom, background: red }} />
      <div style={{ position: "absolute", left: 0, top: SAFE.top, width: SAFE.left, height: H - SAFE.top - SAFE.bottom, background: red }} />
      <div style={{ position: "absolute", left: SAFE.left, top: SAFE.top, right: SAFE.right, bottom: SAFE.bottom, border: "4px dashed #00ff88" }} />
    </AbsoluteFill>
  );
};
