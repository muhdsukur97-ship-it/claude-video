import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { EDIT, FPS, LINE_STARTS } from "../edit";

// Plays only the keep ranges from data/edit.json back to back (silences, fillers and
// retakes are skipped), with a small punch-in on every lyric line for energy.
export const EditedVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const lastLine = [...LINE_STARTS].reverse().find((s) => s <= t) ?? 0;
  const bump = interpolate(t - lastLine, [0, 0.08, 0.6], [1.0, 1.035, 1.0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const drift = interpolate(frame, [0, EDIT.outputDuration * FPS], [1.02, 1.08]);

  let outFrame = 0;
  return (
    <AbsoluteFill style={{ transform: `scale(${drift * bump})`, backgroundColor: "black" }}>
      {EDIT.keep.map((k, i) => {
        const len = Math.round((k.end - k.start) * FPS);
        const from = outFrame;
        outFrame += len;
        return (
          <Sequence key={i} from={from} durationInFrames={len} layout="none">
            <OffthreadVideo
              src={staticFile("source.mp4")}
              trimBefore={Math.round(k.start * FPS)}
              style={{ width: "100%", height: "100%", objectFit: "cover", filter: "contrast(1.08) saturate(1.18)" }}
            />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
