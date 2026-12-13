/**
 * A picture that develops as its bytes arrive. It stands in upright strips with open cuts between them, pale at first, and each
 * strip gets its colour from the top down, one after another, as far as the bytes have got. When the last byte is in the cuts
 * close. Nothing is moved or stretched: the stylesheet lays the pale picture over the one in colour and takes it away strip by strip.
 */

export const STRIPS = 8;
/** How wide an open cut is, in px, before it is rounded to whole pixels of the screen. */
const SEAM = 3;

/** How many strips stand, 0 to 8, and how far the next one has come, 0 to 1. */
export function developed(share: number): { readonly strips: number; readonly reach: number } {
  const come = Math.min(1, Math.max(0, share)) * STRIPS;
  const strips = Math.floor(come);
  return { strips, reach: come - strips };
}

/**
 * One pixel of the screen and one cut, both in px. At 125 and 150 % a cut of 3px would end in the middle of a pixel and look
 * soft, so it is the nearest whole number of them.
 */
export function cutFor(ratio: number): { readonly dot: number; readonly seam: number } {
  const dots = ratio > 0 && Number.isFinite(ratio) ? ratio : 1;
  return { dot: 1 / dots, seam: Math.max(1, Math.round(SEAM * dots)) / dots };
}
