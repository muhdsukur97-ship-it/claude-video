import type { Block, Scene, Script } from "./types";
import type { Timed } from "./components/Blocks";
import { countUnits } from "./components/RichText";

export const DEFAULT_SCENE_SEC = 4;

export const sceneFrames = (s: Scene, fps: number) => Math.max(1, Math.round((s.duration ?? DEFAULT_SCENE_SEC) * fps));

export const totalFrames = (script: Script, fps: number) =>
  Math.max(1, script.scenes.reduce((n, s) => n + sceneFrames(s, fps), 0));

const textOf = (b: Block): string | string[] | undefined =>
  "text" in b && b.type !== "tag" ? (b as { text: string | string[] }).text : undefined;

/** Kira frame mula setiap blok dalam scene (auto stagger jika tiada `at`). */
export const layoutTimes = (blocks: Block[], fps: number, stagger = 0.7, startAt = 0.2): Timed[] => {
  let cursor = startAt;
  return blocks.map((b) => {
    const start = b.at ?? cursor;
    const words = textOf(b);
    const extra = b.type === "spacer" || b.type === "divider" ? -stagger * 0.6 : words ? Math.min(1.2, countUnits(words) * 0.06) : 0;
    let children: Timed[] | undefined;
    if (b.type === "row") {
      children = layoutTimes(b.blocks, fps, stagger * 0.6, start);
    }
    const lastChild = children?.length ? children[children.length - 1].start / fps : start;
    cursor = Math.max(cursor, start, lastChild) + stagger + extra;
    return { block: b, start: Math.round(start * fps), children };
  });
};
