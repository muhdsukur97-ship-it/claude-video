import vo from "../../public/talbinah/vo/vo.json";

export const FPS = 30;
export const VO_DELAY = 0.3; // seconds into a scene before its line starts
export const OVERLAP = 12; // frames of iris transition between scenes

type VoLine = { text: string; duration: number; words?: { text: string; start: number; end: number }[] };
export const VO = vo as Record<string, VoLine>;

// Storyboard lengths (5 / 8 / 6 / 6 s). A scene stretches if its voiceover needs more room.
const BASE: Record<string, number> = { s1: 5, s2: 8, s3: 6, s4: 6 };
const TAIL: Record<string, number> = { s1: 0.4, s2: 0.45, s3: 0.45, s4: 1.0 };

export const SCENES = (() => {
  let t = 0;
  return (["s1", "s2", "s3", "s4"] as const).map((id) => {
    const secs = Math.max(BASE[id], VO_DELAY + VO[id].duration + TAIL[id]);
    const frames = Math.round(secs * FPS);
    const scene = { id, from: t, frames };
    t += frames;
    return scene;
  });
})();
export const TOTAL_FRAMES = SCENES.reduce((a, s) => a + s.frames, 0);

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
/**
 * Frame (relative to the scene start) where the nth voiceover word starting with `prefix` is spoken.
 * `prefix` may list alternatives (formal and casual scripts word things differently); the first found wins.
 */
export const wordFrame = (scene: string, prefix: string | string[], nth = 0, fallbackSec = 0): number => {
  const words = VO[scene].words ?? [];
  const w = (Array.isArray(prefix) ? prefix : [prefix])
    .map((p) => words.filter((x) => norm(x.text).startsWith(norm(p)))[nth])
    .find(Boolean);
  return Math.round(((w ? w.start : fallbackSec) + VO_DELAY) * FPS);
};
