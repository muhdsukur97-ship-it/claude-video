import React from "react";
import { Composition } from "remotion";
import { BedahFakta, calcDuration } from "./Video";
import { FPS, H, W } from "./theme";
import type { Script } from "./types";

const fallback: Script = {
  topic: "TOPIK VIDEO",
  scenes: [
    {
      duration: 4,
      blocks: [
        { type: "tag", text: "CONTOH" },
        { type: "headline", text: ["JALANKAN", "*npm run render*"] },
        { type: "text", text: "Guna --props atau scripts/render.mjs" },
      ],
    },
  ],
};

export const RemotionRoot: React.FC = () => (
  <Composition
    id="BedahFakta"
    component={BedahFakta as unknown as React.FC<Record<string, unknown>>}
    width={W}
    height={H}
    fps={FPS}
    durationInFrames={FPS * 4}
    defaultProps={fallback as unknown as Record<string, unknown>}
    calculateMetadata={({ props }) => ({ durationInFrames: calcDuration(props as unknown as Script, FPS) })}
  />
);
