import { continueRender, delayRender, staticFile } from "remotion";

// Fonts are vendored in public/fonts (SIL Open Font License) so renders work offline.
const FONTS = [
  { family: "Montserrat", file: "fonts/Montserrat-latin.woff2", weight: "100 900" },
  { family: "Anton", file: "fonts/Anton-latin.woff2", weight: "400" },
  { family: "Fredoka", file: "fonts/Fredoka-latin.woff2", weight: "300 700" },
];

if (typeof document !== "undefined") {
  const handle = delayRender("Loading fonts");
  Promise.all(
    FONTS.map((f) => {
      const face = new FontFace(f.family, `url(${staticFile(f.file)}) format("woff2")`, { weight: f.weight });
      document.fonts.add(face);
      return face.load();
    })
  )
    .then(() => continueRender(handle))
    .catch((err) => {
      console.error(err);
      continueRender(handle);
    });
}

export const body = "Montserrat, sans-serif";
export const display = "Anton, Impact, sans-serif";

export const COLORS = {
  // road-marking yellow, pulled from the lane line in the footage
  accent: "#FFD400",
  white: "#FFFFFF",
  ink: "#0B0F1A",
};
