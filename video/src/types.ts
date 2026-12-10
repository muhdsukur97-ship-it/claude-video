// Format script.json. Lihat SKILL.md untuk penerangan penuh setiap blok.

export type Pos = { x: number; y: number; w?: number; h?: number; rotate?: number };

type Base = {
  /** saat (dalam scene) blok muncul. Default: auto stagger */
  at?: number;
  /** saat (dalam scene) blok hilang (pilihan) */
  out?: number;
  /** letak bebas dalam kanvas 1080x1920 */
  pos?: Pos;
  /** bunyi kesan khas bila blok muncul (fail dalam folder projek) */
  sfx?: string;
  /** jarak atas tambahan (px) */
  mt?: number;
  /** kesan "hentakan": zoom kecil + goncang + kilat bila blok muncul */
  impact?: boolean;
};

/** kawasan dalam gambar (pecahan 0..1 lebar/tinggi gambar) */
export type Rect = { x: number; y: number; w: number; h: number };

export type IconName =
  | "x" | "check" | "shield" | "cuffs" | "question" | "mic" | "user" | "users"
  | "arrow" | "flask" | "calendar" | "alert" | "scale" | "doc" | "money"
  | "eye" | "lock" | "flag" | "pin" | "clock" | "chart" | "link" | "star"
  | "sun" | "moon" | "battery" | "bulb" | "solar" | "drop" | "plug" | "factory" | "headset"
  | "zap" | "cart" | "truck" | "remote" | "sparkle" | "gift";

export type Block = Base &
  (
    | { type: "tag"; text: string; variant?: "red" | "outline" | "white" }
    | { type: "headline"; text: string | string[]; size?: "xl" | "lg" | "md" | "sm"; align?: "left" | "center" }
    | { type: "fakta"; number: number | string; label?: string }
    | { type: "point"; text: string; label?: string; icon?: IconName; variant?: "card" | "plain" | "red" }
    | { type: "stat"; value: number; label?: string; icon?: IconName; prefix?: string; suffix?: string; decimals?: number; variant?: "default" | "red" }
    | { type: "quote"; text: string; label?: string; variant?: "default" | "red" }
    | { type: "image"; src: string; caption?: string; width?: number; tilt?: number; align?: "left" | "center" | "right"; style?: "card" | "plain" | "cutout"; height?: number }
    | { type: "timeline"; items: { year: string; label?: string; highlight?: boolean }[] }
    | { type: "vs"; left: VsSide; right: VsSide }
    | { type: "case"; label: string; tag?: string }
    | { type: "text"; text: string; size?: "sm" | "md" | "lg"; align?: "left" | "center"; color?: "muted" | "white" | "red" }
    | { type: "icon"; icon: IconName; size?: number; align?: "left" | "center"; color?: "white" | "red" }
    | { type: "divider"; width?: number }
    | { type: "spacer"; size?: number }
    | { type: "row"; blocks: Block[]; gap?: number; flex?: number[] }
    | {
        type: "product";
        src: string;
        width?: number;
        align?: "left" | "center" | "right";
        glow?: string | false;
        rays?: boolean;
        float?: boolean;
        powerOn?: boolean;
        shine?: boolean;
        panel?: Rect;
        tints?: { color: string; at: number }[];
      }
    | { type: "switcher"; src: string; panel: Rect; items: { label: string; sub?: string; color: string }[]; every?: number; width?: number }
    | { type: "features"; items: { icon: IconName; title: string; sub?: string }[]; cols?: number }
    | { type: "badges"; items: { icon: IconName; text: string }[] }
    | { type: "cta"; text: string; sub?: string; icon?: IconName; arrow?: boolean }
    | { type: "battery"; value: number; label?: string }
  );

export type VsSide = { text?: string; src?: string; color?: string };

export type Transition = "cut" | "zoom" | "slide" | "flash" | "glitch" | "whip";

export type Scene = {
  /** saat. Jika kosong & ada `audio`, render.mjs isi ikut panjang audio */
  duration?: number;
  /** gambar/video latar (dalam folder projek). Kosong = latar navy */
  bg?: string;
  /** kecerahan latar 0..1 (default 0.38) */
  bgBrightness?: number;
  /** tunjuk lencana "ILUSTRASI" */
  illustration?: boolean;
  /** "top" (default), "middle" (tengah menegak, rata kiri) atau "center" (tengah, teks tengah) */
  layout?: "top" | "middle" | "center";
  /** jarak masa auto antara blok (saat), default 0.7 */
  stagger?: number;
  /** peralihan masuk scene: cut | zoom | slide | flash | glitch | whip */
  transition?: Transition;
  /** zarah cahaya terapung di latar (true atau warna) */
  particles?: boolean | string;
  /** kabur latar (px), default 1.5 */
  bgBlur?: number;
  /** suara latar untuk scene ini */
  audio?: string;
  blocks: Block[];
  /** nota untuk editor sahaja (tak dirender) */
  note?: string;
};

export type Script = {
  topic: string;
  brand?: {
    rightLabel?: string;
    logo?: string;
    logoText?: string;
    accent?: string;
    illustrationLabel?: string;
  };
  music?: { src: string; volume?: number; duckTo?: number };
  voiceover?: { src: string; volume?: number };
  sfx?: { pop?: string; whoosh?: string; volume?: number };
  /** peralihan default untuk semua scene */
  transition?: Transition;
  /** bar kemajuan nipis di atas */
  progressBar?: boolean;
  /** bingkai hitam di sekeliling (macam rujukan). default true */
  safeFrame?: boolean;
  scenes: Scene[];
};
