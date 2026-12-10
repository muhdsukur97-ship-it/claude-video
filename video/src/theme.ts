// Semua warna & saiz gaya "bedah fakta". Ubah di sini untuk tukar rupa keseluruhan.
export const W = 1080;
export const H = 1920;
export const FPS = 30;

export const theme = {
  navy: "#0b1324",
  navy2: "#111c33",
  card: "rgba(22, 33, 58, 0.88)",
  cardBorder: "rgba(255,255,255,0.09)",
  red: "#e3172d",
  redDark: "#7a0c18",
  white: "#ffffff",
  muted: "#aeb6c7",
  dim: "#6f7a90",
  display: "'Anton', 'Bebas Neue', Impact, sans-serif",
  body: "'Inter', 'Helvetica Neue', Arial, sans-serif",
  padX: 64,
  contentTop: 215,
  contentBottom: 300,
};

export type Theme = typeof theme;

export const withAccent = (accent?: string): Theme =>
  accent ? { ...theme, red: accent } : theme;

/** "#rrggbb" -> rgba(r,g,b,a) */
export const alpha = (hex: string, a: number) => {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
