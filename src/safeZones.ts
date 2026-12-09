// Combined TikTok + Instagram Reels safe area for a 1080x1920 frame.
// Each edge takes the stricter of the two platforms:
//  top    250  Reels header / TikTok "Following | For You" tabs
//  bottom 500  TikTok caption, music ticker and Reels username/caption/audio rows
//  right  150  like / comment / share / audio column on both apps
//  left    70  edge padding (TikTok crops slightly on some devices)
export const W = 1080;
export const H = 1920;
export const SAFE = { top: 250, bottom: 500, left: 70, right: 150 } as const;
export const SAFE_BOX = {
  x: SAFE.left,
  y: SAFE.top,
  width: W - SAFE.left - SAFE.right, // 860
  height: H - SAFE.top - SAFE.bottom, // 1170
};
export const SAFE_CENTER_X = SAFE_BOX.x + SAFE_BOX.width / 2; // 500
