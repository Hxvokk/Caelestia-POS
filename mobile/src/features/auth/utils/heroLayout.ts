export const HERO_MIN_HEIGHT = 110;

export type HeroFrame = { width: number; height: number };
export type HeroArt = { visible: boolean; size: number; left: number; top: number };

/** The art is only drawn when the space left by the form is tall enough to show the whole hole. */
export function heroVisible(frame: HeroFrame): boolean {
  return frame.width > 0 && frame.height >= HERO_MIN_HEIGHT;
}

/**
 * Places the illustration so its hole is centered in the free space above the form. The image is scaled
 * to fit that space (never stretched or cropped through the hole), capped at 760 and at 1.25 x the width.
 */
export function heroArtLayout(frame: HeroFrame, hole: { x: number; y: number }): HeroArt {
  const size = Math.min(frame.width * 1.25, frame.height * 2, 760);
  return {
    visible: heroVisible(frame),
    size,
    left: frame.width / 2 - hole.x * size,
    top: frame.height / 2 - hole.y * size,
  };
}
