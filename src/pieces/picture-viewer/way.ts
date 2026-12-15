/** Where a picture is, in the pixels of the window that shows it. */
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}
export interface Spot {
  readonly x: number;
  readonly y: number;
}
/** How a picture stands against its large place: its middle this far from the middle there, and this many times as large. */
export interface Held extends Spot {
  readonly times: number;
}

const between = (from: number, to: number, share: number): number => from + (to - from) * share;
export const clamp = (least: number, value: number, most: number): number => Math.min(Math.max(value, least), most);

/** As large as the room allows, in the middle of it, and whole. Its edges are on whole pixels of the screen. */
export function fitted(ratio: number, room: Box, snap: (value: number) => number): Box {
  const width = snap(Math.min(room.width, room.height * ratio));
  const height = snap(Math.min(room.height, room.width / ratio));
  return { left: snap(room.left + (room.width - width) / 2), top: snap(room.top + (room.height - height) / 2), width, height };
}

export function heldBox(large: Box, { x, y, times }: Held): Box {
  const [width, height] = [large.width * times, large.height * times];
  return { left: large.left + (large.width - width) / 2 + x, top: large.top + (large.height - height) / 2 + y, width, height };
}

/** The other way round: what to hold so that the picture stands where it is now. */
export const heldAs = (box: Box, large: Box): Held => ({
  x: box.left + box.width / 2 - large.left - large.width / 2,
  y: box.top + box.height / 2 - large.top - large.height / 2,
  times: box.width / large.width,
});

/** On the way from its place (0) to where it stands large (1). It keeps its shape, and goes in a straight line. */
export const onWay = (home: Box, out: Box, open: number): Box => ({
  left: between(home.left, out.left, open),
  top: between(home.top, out.top, open),
  width: between(home.width, out.width, open),
  height: between(home.height, out.height, open),
});

/** Where in a picture a point is, as shares of it. */
export const spotIn = (box: Box, { x, y }: Spot): Spot => ({ x: (x - box.left) / box.width, y: (y - box.top) / box.height });
export const isIn = (box: Box, at: Spot): boolean => {
  const { x, y } = spotIn(box, at);
  return x >= 0 && x <= 1 && y >= 0 && y <= 1;
};

/** That many times as large, with this spot of the picture under this point. */
export function heldAt(large: Box, spot: Spot, under: Spot, times: number): Held {
  return {
    x: under.x - large.left - large.width / 2 - (spot.x - 0.5) * large.width * times,
    y: under.y - large.top - large.height / 2 - (spot.y - 0.5) * large.height * times,
    times,
  };
}

/** A magnified picture is never moved so far that it leaves ground free that it covers when it is not magnified. */
export function limited(large: Box, { x, y, times }: Held): Held {
  const [across, down] = [(large.width * Math.max(0, times - 1)) / 2, (large.height * Math.max(0, times - 1)) / 2];
  return { x: clamp(-across, x, across), y: clamp(-down, y, down), times };
}

/** The two edges of the page's shut halves: they meet in the middle of the picture's place. `shut` is 0 to 1. */
export function edges(middle: number, height: number, shut: number, snap: (value: number) => number): { readonly above: number; readonly below: number } {
  const at = snap(clamp(0, middle, height));
  return { above: snap(at * shut), below: snap(height - (height - at) * shut) };
}
