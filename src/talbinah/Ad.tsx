import React from "react";
import { AbsoluteFill, Audio, Freeze, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { SafeZoneGuides } from "../components/SafeZoneGuides";
import "../theme";
import { Scene1 } from "./scenes/Scene1";
import { Scene2 } from "./scenes/Scene2";
import { Scene3 } from "./scenes/Scene3";
import { Scene4 } from "./scenes/Scene4";
import { FPS, OVERLAP, SCENES, TOTAL_FRAMES, VO, VO_DELAY, wordFrame } from "./timeline";

const COMPONENTS: Record<string, React.FC> = { s1: Scene1, s2: Scene2, s3: Scene3, s4: Scene4 };

/** Circular iris wipe: the new scene grows out of the centre over the previous one */
const Iris: React.FC<{ children: React.ReactNode; enabled: boolean }> = ({ children, enabled }) => {
  const f = useCurrentFrame();
  const r = enabled ? interpolate(f, [0, OVERLAP], [0, 120], { extrapolateRight: "clamp" }) : 150;
  return <AbsoluteFill style={{ clipPath: r >= 120 ? undefined : `circle(${r}% at 50% 48%)` }}>{children}</AbsoluteFill>;
};

const voWindows = SCENES.map((s) => {
  const a = s.from + Math.round(VO_DELAY * FPS);
  return [a, a + Math.round(VO[s.id].duration * FPS)] as const;
});

export const TalbinahAd: React.FC<{ guides?: boolean }> = ({ guides = false }) => (
  <AbsoluteFill style={{ backgroundColor: "#FFF3DF" }}>
    {SCENES.map((s, i) => {
      const C = COMPONENTS[s.id];
      const lead = i === 0 ? 0 : OVERLAP;
      return (
        <Sequence key={s.id} from={s.from - lead} durationInFrames={s.frames + lead}>
          <Iris enabled={i > 0}>
            <Sequence from={lead} layout="none">
              <C />
            </Sequence>
            {/* hold scene's first frame while the iris opens */}
            {i > 0 && (
              <Sequence durationInFrames={lead} layout="none">
                <Freeze frame={0}>
                  <C />
                </Freeze>
              </Sequence>
            )}
          </Iris>
        </Sequence>
      );
    })}

    {/* music bed, ducked under the voiceover */}
    <Audio src={staticFile("talbinah/audio/music.mp3")}
      volume={(f) => {
        const talking = voWindows.some(([a, b]) => f >= a - 4 && f <= b + 4);
        const fadeOut = interpolate(f, [TOTAL_FRAMES - 30, TOTAL_FRAMES], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        return (talking ? 0.16 : 0.32) * fadeOut;
      }} />
    {SCENES.map((s) => (
      <Sequence key={`vo-${s.id}`} from={s.from + Math.round(VO_DELAY * FPS)}>
        <Audio src={staticFile(`talbinah/vo/${s.id}.mp3`)} volume={1} />
      </Sequence>
    ))}
    {/* sound effects */}
    {SCENES.slice(1).map((s) => (
      <Sequence key={`wh-${s.id}`} from={s.from - OVERLAP}>
        <Audio src={staticFile("talbinah/audio/whoosh.wav")} volume={0.45} />
      </Sequence>
    ))}
    {[
      { at: SCENES[0].from + 4, sfx: "pop", v: 0.4 },
      { at: SCENES[0].from + wordFrame("s1", "cuba", 0, 2.6), sfx: "sparkle", v: 0.35 },
      { at: SCENES[1].from + 2, sfx: "sparkle", v: 0.4 },
      { at: SCENES[1].from + wordFrame("s2", "barli", 0, 2.8), sfx: "pop", v: 0.35 },
      { at: SCENES[1].from + wordFrame("s2", "kurma", 0, 3.5), sfx: "pop", v: 0.35 },
      { at: SCENES[1].from + wordFrame("s2", "madu", 0, 4.6), sfx: "pop", v: 0.35 },
      { at: SCENES[1].from + wordFrame("s2", "halal", 0, 5.2), sfx: "pop", v: 0.3 },
      { at: SCENES[1].from + wordFrame("s2", ["kosong", "lemak"], 0, 5.9), sfx: "pop", v: 0.3 },
      { at: SCENES[1].from + wordFrame("s2", ["tiada", "gula"], 0, 7.6), sfx: "pop", v: 0.3 },
      { at: SCENES[3].from, sfx: "sparkle", v: 0.45 },
      { at: SCENES[3].from + wordFrame("s4", "jimat", 0, 2.8), sfx: "ding", v: 0.35 },
      { at: SCENES[3].from + wordFrame("s4", "tekan", 0, 4.2), sfx: "pop", v: 0.4 },
    ].map((e, i) => (
      <Sequence key={`sfx-${i}`} from={e.at}>
        <Audio src={staticFile(`talbinah/audio/${e.sfx}.wav`)} volume={e.v} />
      </Sequence>
    ))}
    {guides && <SafeZoneGuides />}
  </AbsoluteFill>
);
