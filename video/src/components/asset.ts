import { staticFile } from "remotion";

export const asset = (src: string) => (/^(https?:|data:)/.test(src) ? src : staticFile(src));
