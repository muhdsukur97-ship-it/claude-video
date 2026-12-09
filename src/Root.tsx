import React from "react";
import { Composition } from "remotion";
import { DURATION_FRAMES, FPS } from "./edit";
import { Ride } from "./Ride";
import { H, W } from "./safeZones";
import { TalbinahAd } from "./talbinah/Ad";
import { FPS as AD_FPS, TOTAL_FRAMES as AD_FRAMES } from "./talbinah/timeline";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Ride" component={Ride} durationInFrames={DURATION_FRAMES} fps={FPS} width={W} height={H}
      defaultProps={{ guides: false }} />
    <Composition id="SafeZoneCheck" component={Ride} durationInFrames={DURATION_FRAMES} fps={FPS} width={W} height={H}
      defaultProps={{ guides: true }} />
    <Composition id="TalbinahAd" component={TalbinahAd} durationInFrames={AD_FRAMES} fps={AD_FPS} width={W} height={H}
      defaultProps={{ guides: false }} />
    <Composition id="TalbinahAdSafeZones" component={TalbinahAd} durationInFrames={AD_FRAMES} fps={AD_FPS} width={W} height={H}
      defaultProps={{ guides: true }} />
  </>
);
