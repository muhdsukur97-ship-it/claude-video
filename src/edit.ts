import edit from "../data/edit.json";

export const FPS = 60;

export type Word = { text: string; start: number; end: number };
export type Caption = { start: number; end: number; words: Word[] };

export const EDIT = edit as {
  sourceDuration: number;
  outputDuration: number;
  keep: { start: number; end: number }[];
  cuts: { start: number; end: number; reason: string }[];
  lyrics: string[];
  captions: Caption[];
};

export const DURATION_FRAMES = Math.round(EDIT.outputDuration * FPS);

// Output-time starts of each lyric line (first caption chunk of each line), used for accents.
export const LINE_STARTS: number[] = (() => {
  const starts: number[] = [];
  let prevEndsLine = true;
  for (const c of EDIT.captions) {
    if (prevEndsLine) starts.push(c.start);
    prevEndsLine = /[.?!]$/.test(c.words[c.words.length - 1].text);
  }
  return starts;
})();
