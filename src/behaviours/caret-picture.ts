import { FLAT_SIDE, lengthOf, RING, swellingPatch, type Edge, type Rim, type Swelling } from "./caret-shape.ts";

export interface SwellingPicture {
  /** Lays it over a field with this edge, which the screen shows at `seen`. True if it had to be made anew: then it is empty until the next `draw`. */
  lay(edge: Edge, rim: Rim, seen: DOMRect): boolean;
  /** `inside` is how much of it may lie inside the edge, above and below. */
  draw(swelling: Swelling, inside: readonly [above: number, below: number]): void;
}

/** The shortest transition there is. */
const AT_ONCE = 1;

/**
 * What makes the edge of a field thicker, above and below, in two small canvases in the pixels of the screen. They are
 * coloured like `host`, over the field's surface: the edge may be translucent, and then they are no darker than it is.
 */
export function createSwelling(host: HTMLElement, inside: ShadowRoot, signal: AbortSignal): SwellingPicture {
  const page = host.ownerDocument;
  const view = page.defaultView!;
  const halves = [0, 1].map(() => {
    const canvas = page.createElement("canvas");
    // Safari puts a canvas on whole pixels of the page, and a box on whole pixels of the screen. With a transform it counts as a box.
    // A canvas doesn't follow a stylesheet either: the end of the shortest transition there is tells that a colour has changed
    const styles = { position: "absolute", "max-width": "none", transform: "translate(0)", "column-rule": "0.01px solid", border: "0 solid var(--xpui-surface, transparent)", "transition-property": "color, border-top-color", "transition-duration": `${AT_ONCE}ms` };
    for (const [name, value] of Object.entries(styles)) canvas.style.setProperty(name, value);
    inside.append(canvas);
    // in the computer's own memory: it is small, and read back for its colour
    return { canvas, pen: canvas.getContext?.("2d", { willReadFrequently: true }) ?? null };
  });
  const upper = halves[0]!;

  let laid = "";
  let edge: Edge = { width: 0, height: 0, radius: 0 };
  let own = edge;
  let rim: Rim = { inside: 0, outside: 0 };
  let fine = 1;
  let ring = RING;
  let colors = "";
  let color: ArrayLike<number> = [0, 0, 0, 0];
  let last: Parameters<SwellingPicture["draw"]> | undefined;

  const read = (): string => `${view.getComputedStyle(upper.canvas).borderTopColor};${view.getComputedStyle(host).color}`;

  /** The surface and the edge's colour over it, mixed as the screen mixes them. */
  function mix(): void {
    const now = read();
    const { pen } = upper;
    if (now === colors || !pen) return;
    colors = now;
    pen.clearRect(0, 0, 1, 1);
    for (const one of now.split(";")) {
      pen.fillStyle = one;
      pen.fillRect(0, 0, 1, 1);
    }
    color = pen.getImageData(0, 0, 1, 1).data;
  }

  const draw: SwellingPicture["draw"] = (swelling, shares) => {
    last = [swelling, shares];
    const [all, mine] = [lengthOf(edge), lengthOf(own)];
    const onScreen = (way: number): number => all / 2 + (way - mine / 2) * fine;
    const patchOf = (share: number) => swellingPatch(edge, { up: swelling.up, from: onScreen(swelling.from), to: onScreen(swelling.to) }, rim, share, { fine, ring });
    if (swelling.up > 0) mix();
    const above = patchOf(shares[0]);
    const patches = [above, shares[1] === shares[0] ? above : patchOf(shares[1])];
    halves.forEach(({ canvas, pen }, i) => {
      if (!pen) return;
      pen.clearRect(0, 0, canvas.width, canvas.height);
      const patch = patches[i];
      if (!patch) return;
      const { left, width, height } = patch;
      const picture = pen.createImageData(width, height);
      patch.shares.forEach((share, at) => {
        const across = at % width;
        const down = (at - across) / width;
        const to = ((i === 0 ? down : height - 1 - down) * width + across) * 4;
        for (const part of [0, 1, 2]) picture.data[to + part] = color[part]!;
        picture.data[to + 3] = Math.round(share * color[3]!);
      });
      pen.putImageData(picture, left, i === 0 ? 0 : canvas.height - height);
    });
  };

  let asked = false;
  const repaint = (): void => {
    if (asked) return;
    asked = true;
    // after whatever else this frame draws, so that nothing is drawn twice
    view.requestAnimationFrame(() => {
      asked = false;
      if (!signal.aborted && last && last[0].up > 0.01 && read() !== colors) draw(...last);
    });
  };
  // the canvas tells of a colour that changes at once. One that changes slowly is only there when the host has it
  for (const one of [upper.canvas, host]) one.addEventListener("transitionend", repaint, { signal });

  return {
    lay(next, { inside: deep, outside }, seen) {
      own = next;
      const sharp = view.devicePixelRatio || 1;
      fine = sharp * (seen.width / next.width || 1);
      ring = Math.ceil(RING * fine);
      // a browser puts a box on whole pixels of the screen, and the thinnest line there is has one of them. Where developer tools only
      // imitate a sharper screen, that line is one pixel of the page, and boxes stand on those
      const step = parseFloat(view.getComputedStyle(upper.canvas).columnRuleWidth) * fine > 1.5 ? sharp : 1;
      const across = (from: number, to: number): number => Math.round((Math.round((to * sharp) / step) - Math.round((from * sharp) / step)) * step);
      const [width, height] = [across(seen.left, seen.right), across(seen.top, seen.bottom)];
      edge = { width, height, radius: Math.min(next.radius * fine, width / 2, height / 2) };
      rim = { inside: deep * fine, outside: outside * fine };
      const high = Math.min(Math.ceil(height / 2), Math.ceil(edge.radius + FLAT_SIDE * fine)) + ring;
      const now = [width, height, high, edge.radius, rim.inside, rim.outside, fine].join();
      if (now === laid) return false;
      laid = now;
      halves.forEach(({ canvas }, i) => {
        // Safari stretches a canvas to whole pixels of the page, so it is that large. What is too much of it stays empty, on the far sides
        const [wide, tall] = [width + 2 * ring, high].map((size) => (Number.isInteger(fine) ? Math.ceil(size / fine) * fine : size)) as [number, number];
        Object.assign(canvas, { width: wide, height: tall });
        // each from its own side of the field, so it stands between two pixels exactly as that side does
        const place = { left: -ring, [i === 0 ? "top" : "bottom"]: -ring, width: wide, height: tall };
        for (const [name, value] of Object.entries(place)) canvas.style.setProperty(name, `${value / fine}px`);
      });
      return true;
    },
    draw,
  };
}
