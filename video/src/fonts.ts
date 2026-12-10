import "@fontsource/anton/400.css";
import "@fontsource/inter/700.css";
import "@fontsource/inter/800.css";
import "@fontsource/inter/900.css";
import { continueRender, delayRender } from "remotion";

let done = false;
export const waitForFonts = () => {
  if (done || typeof document === "undefined") return;
  done = true;
  const handle = delayRender("Memuatkan font");
  Promise.all([
    document.fonts.load("400 100px Anton"),
    document.fonts.load("700 30px Inter"),
    document.fonts.load("800 30px Inter"),
    document.fonts.load("900 30px Inter"),
  ])
    .then(() => continueRender(handle))
    .catch(() => continueRender(handle));
};
