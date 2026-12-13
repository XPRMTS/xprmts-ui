/**
 * A line that swells, filled pixel by pixel. A browser cuts `clip-path` with hardly any half-tones, and how many a filled
 * path gets depends on the machine: on a slope that falls one pixel in eight, both show as stairs. Here every pixel gets
 * exactly the share of colour that the shape covers of it, the same in every browser.
 */

/** A corner of a shape, in pixels of the screen from the drawing's own top left. */
export type Corner = readonly [x: number, y: number];

/**
 * The drop, from its lowest point (0) to where it has run out into the line (1). It is round at the bottom, and at its end
 * neither its height, nor its slope, nor its bend has any jump left. So there is no place where it begins.
 */
export const drop = (away: number): number => (Math.abs(away) < 1 ? (1 - away * away) ** 3 : 0);

/** What share of each pixel lies inside the closed shapes, row after row. They must keep inside the drawing, and must not cover one another. */
export function coverage(shapes: readonly (readonly Corner[])[], width: number, height: number): Float32Array {
  // each side leaves in its row what it adds to everything right of it, and summing up along the row gives the shares
  const row = width + 2;
  const sums = new Float32Array(row * height);
  for (const shape of shapes) {
    shape.forEach(([x1, y1], i) => {
      const [x0, y0] = shape[i === 0 ? shape.length - 1 : i - 1]!;
      const [high, low] = [Math.min(y0, y1), Math.max(y0, y1)];
      const xAt = (y: number): number => x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
      for (let y = Math.max(0, Math.floor(high)); y < Math.min(height, low); y++) {
        const [from, to] = [Math.max(y, high), Math.min(y + 1, low)];
        const [a, b] = [xAt(from), xAt(to)];
        const [left, right] = [Math.min(a, b), Math.max(a, b)];
        const tall = y1 > y0 ? from - to : to - from;
        for (let x = Math.floor(left); x <= right && x <= width; x++) {
          const [start, end] = [Math.max(x, left), Math.min(x + 1, right)];
          const part = right > left ? (tall * (end - start)) / (right - left) : tall;
          const beyond = (start + end) / 2 - x;
          sums[y * row + x]! += part * (1 - beyond);
          sums[y * row + x + 1]! += part * beyond;
        }
      }
    });
  }
  const shares = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    let sum = 0;
    for (let x = 0; x < width; x++) shares[y * width + x] = Math.min(1, Math.abs((sum += sums[y * row + x]!)));
  }
  return shares;
}

export interface Place {
  /** Where the drawing begins and how large it is, in whole pixels of the screen. */
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
  /** Where what holds the canvas begins, in the same pixels, with their fractions. */
  readonly from: { readonly x: number; readonly y: number };
  /** How many pixels of the screen one of that element's own is. */
  readonly fine: number;
}

export interface Filling {
  readonly canvas: HTMLCanvasElement;
  /** Puts it somewhere. True if it is somewhere else or in another colour than before: then it is empty until the next `fill`. */
  place(place: Place): boolean;
  /** Fills these shapes, counted from the drawing's top left, with the canvas's own CSS `color`, and nothing else. */
  fill(shapes: readonly (readonly Corner[])[]): void;
}

/**
 * A canvas that is filled in its own `color`. A canvas doesn't follow a stylesheet, so it tells when that has changed: the
 * stylesheet gives it a transition of `color` that is too short to see, and the end of that is the sign.
 */
export function createFilling(page: Document, signal: AbortSignal): Filling {
  const canvas = page.createElement("canvas");
  // in the computer's own memory: it is small, and on the graphics card it would lie in a layer of its own, with the words above it in another
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  let color = "";
  let placed = "";
  let [right, down] = [0, 0]; // from the canvas's corner to the drawing's
  let last: readonly (readonly Corner[])[] = [];

  const read = (): string => page.defaultView!.getComputedStyle(canvas).color;

  function fill(shapes: readonly (readonly Corner[])[]): void {
    last = shapes;
    const { width, height } = canvas;
    if (!pen || width === 0 || height === 0) return;
    const image = pen.createImageData(width, height);
    const moved = shapes.map((shape) => shape.map(([x, y]): Corner => [x + right, y + down]));
    coverage(moved, width, height).forEach((share, i) => (image.data[i * 4 + 3] = Math.round(share * 255)));
    pen.putImageData(image, 0, 0);
    pen.globalCompositeOperation = "source-in";
    pen.fillStyle = color;
    pen.fillRect(0, 0, width, height);
  }

  canvas.addEventListener("transitionend", () => {
    color = read();
    fill(last);
  }, { signal });

  return {
    canvas,
    place({ left, top, width, height, from, fine }) {
      const now = [left, top, width, height, from.x, from.y, fine, read()].join();
      if (now === placed) return false;
      placed = now;
      color = read();
      // Safari puts a canvas on whole px of CSS only, or with a transform between two pixels of the screen, and then it is
      // smoothed over. Where px of CSS lie on those of the screen, the canvas keeps to them, and the drawing stands a little inside it
      const step = Number.isInteger(fine) ? fine : 1;
      const [x, y] = [left, top].map((at) => Math.floor(at / step) * step) as [number, number];
      [right, down] = [left - x, top - y];
      Object.assign(canvas, { width: Math.ceil((right + width) / step) * step, height: Math.ceil((down + height) / step) * step });
      Object.assign(canvas.style, { left: `${(x - from.x) / fine}px`, top: `${(y - from.y) / fine}px`, width: `${canvas.width / fine}px`, height: `${canvas.height / fine}px` });
      return true;
    },
    fill,
  };
}
