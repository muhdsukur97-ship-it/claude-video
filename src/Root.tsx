import React from "react";
import { Composition } from "remotion";
import { DURATION_FRAMES, FPS } from "./edit";
import { Ride } from "./Ride";
import { H, W } from "./safeZones";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Ride" component={Ride} durationInFrames={DURATION_FRAMES} fps={FPS} width={W} height={H}
      defaultProps={{ guides: false }} />
    <Composition id="SafeZoneCheck" component={Ride} durationInFrames={DURATION_FRAMES} fps={FPS} width={W} height={H}
      defaultProps={{ guides: true }} />
  </>
);
