import React, { useMemo } from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, useVideoConfig } from "remotion";
import type { Scene, Script } from "./types";
import { H, W, withAccent, type Theme } from "./theme";
import { waitForFonts } from "./fonts";
import { layoutTimes, sceneFrames, totalFrames } from "./timing";
import { Background } from "./components/Background";
import { Chrome, IllustrationBadge } from "./components/Chrome";
import { BlockShell, asset, type Timed } from "./components/Blocks";

waitForFonts();

const SceneView: React.FC<{ scene: Scene; t: Theme; s: Script; frames: number }> = ({ scene, t, s, frames }) => {
  const { fps } = useVideoConfig();
  const timed = useMemo(() => layoutTimes(scene.blocks, fps, scene.stagger), [scene, fps]);
  const flow = timed.filter((x) => !x.block.pos);
  const free = timed.filter((x) => x.block.pos);
  const center = scene.layout === "center";
  const popSrc = s.sfx?.pop;
  const sfxVol = s.sfx?.volume ?? 0.5;

  const flat: Timed[] = timed.flatMap((x) => (x.children ? [x, ...x.children] : [x]));

  return (
    <AbsoluteFill>
      {scene.illustration && <IllustrationBadge t={t} text={s.brand?.illustrationLabel} />}
      <div
        style={{
          position: "absolute",
          top: t.contentTop,
          bottom: t.contentBottom,
          left: t.padX,
          right: t.padX,
          display: "flex",
          flexDirection: "column",
          gap: 26,
          justifyContent: center ? "center" : "flex-start",
          alignItems: center ? "center" : "stretch",
          textAlign: center ? "center" : "left",
        }}
      >
        {flow.map((x, i) => (
          <BlockShell key={i} item={x} t={t} />
        ))}
      </div>
      {free.map((x, i) => (
        <BlockShell key={`f${i}`} item={x} t={t} />
      ))}
      {scene.audio && <Audio src={asset(scene.audio)} />}
      {flat.map((x, i) => {
        const src = x.block.sfx ?? (["spacer", "divider", "row", "text"].includes(x.block.type) ? undefined : popSrc);
        if (!src || x.start >= frames) return null;
        return (
          <Sequence key={`sfx${i}`} from={x.start} durationInFrames={Math.round(fps * 1.5)} layout="none">
            <Audio src={asset(src)} volume={sfxVol} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

export const BedahFakta: React.FC<Script> = (s) => {
  const { fps, durationInFrames } = useVideoConfig();
  const t = withAccent(s.brand?.accent);
  const safe = s.safeFrame ?? true;
  const hasVo = !!s.voiceover || s.scenes.some((x) => x.audio);

  // kumpul scene berturut yang guna latar sama supaya zoom latar tak "reset"
  const starts: number[] = [];
  let acc = 0;
  for (const sc of s.scenes) {
    starts.push(acc);
    acc += sceneFrames(sc, fps);
  }
  const bgRuns: { src?: string; from: number; len: number; brightness?: number }[] = [];
  s.scenes.forEach((sc, i) => {
    const len = sceneFrames(sc, fps);
    const prev = bgRuns[bgRuns.length - 1];
    if (prev && prev.src === sc.bg && prev.brightness === sc.bgBrightness) prev.len += len;
    else bgRuns.push({ src: sc.bg, from: starts[i], len, brightness: sc.bgBrightness });
  });

  const musicVol = (s.music?.volume ?? 0.35) * (hasVo ? s.music?.duckTo ?? 0.45 : 1);
  const inner = (
    <AbsoluteFill style={{ background: t.navy, overflow: "hidden" }}>
      {bgRuns.map((r, i) => (
        <Sequence key={`bg${i}`} from={r.from} durationInFrames={r.len}>
          <Background src={r.src} frames={r.len} brightness={r.brightness} t={t} />
        </Sequence>
      ))}
      {s.scenes.map((sc, i) => (
        <Sequence key={`sc${i}`} from={starts[i]} durationInFrames={sceneFrames(sc, fps)} name={`Scene ${i + 1}`}>
          <SceneView scene={sc} t={t} s={s} frames={sceneFrames(sc, fps)} />
        </Sequence>
      ))}
      {s.sfx?.whoosh &&
        starts.slice(1).map((f, i) => (
          <Sequence key={`wh${i}`} from={Math.max(0, f - 4)} durationInFrames={Math.round(fps * 1.2)} layout="none">
            <Audio src={asset(s.sfx!.whoosh!)} volume={(s.sfx?.volume ?? 0.5) * 0.7} />
          </Sequence>
        ))}
      <Chrome s={s} t={t} />
    </AbsoluteFill>
  );

  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {safe ? (
        <AbsoluteFill style={{ transform: "scale(0.86)", transformOrigin: "50% 50%" }}>{inner}</AbsoluteFill>
      ) : (
        inner
      )}
      {s.music?.src && (
        <Audio
          src={asset(s.music.src)}
          loop
          volume={(f) =>
            musicVol *
            interpolate(f, [0, fps * 0.6, durationInFrames - fps * 1.5, durationInFrames], [0, 1, 1, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          }
        />
      )}
      {s.voiceover?.src && <Audio src={asset(s.voiceover.src)} volume={s.voiceover.volume ?? 1} />}
    </AbsoluteFill>
  );
};

export const calcDuration = (s: Script, fps: number) => totalFrames(s, fps);
export const SIZE = { W, H };
