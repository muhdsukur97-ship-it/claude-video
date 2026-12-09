import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { Captions } from "./components/Captions";
import { EditedVideo } from "./components/EditedVideo";
import { SafeZoneGuides } from "./components/SafeZoneGuides";
import { SpeedLines } from "./components/SpeedLines";
import { TitleCard } from "./components/TitleCard";
import { TopHud } from "./components/TopHud";
import { FPS } from "./edit";

export const Ride: React.FC<{ guides?: boolean }> = ({ guides = false }) => (
  <AbsoluteFill style={{ backgroundColor: "black" }}>
    <EditedVideo />
    {/* soft gradients so white text reads against bright sky and road */}
    <AbsoluteFill
      style={{
        background:
          "linear-gradient(180deg, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0) 26%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.45) 100%)",
      }}
    />
    <SpeedLines />
    <Sequence durationInFrames={Math.round(1.9 * FPS)}>
      <TitleCard />
    </Sequence>
    <TopHud />
    <Captions />
    {guides && <SafeZoneGuides />}
  </AbsoluteFill>
);
