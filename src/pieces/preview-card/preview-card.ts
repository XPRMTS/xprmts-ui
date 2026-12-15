import { putBack } from "../../behaviours/attributes.ts";
import { onEscape } from "../../behaviours/dismiss.ts";
import { ADRIFT, createFloating, upward } from "../../behaviours/floating.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { onTouch } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { lineOf, pictureOf, pointsOf, seenOf, type Layer, type Point, type Room } from "./way.ts";

export const defaults = { side: "above" };
/** Long enough to cross from the word to the page. */
const LEAVE_MS = 160;
/** How far a page may stand out beside the piece it belongs to. */
const BESIDE = 20;
/** Room over the word for the focus ring. */
const ABOVE = 5;
/** The shade goes on past the page's edge, which cuts it: else the sheet below shows in the last pixel. */
const PAST = 2;
/** Under a page that opens downwards. */
const NECK = 8;
const CURRENT = "data-xpui-current";

interface Word {
  readonly x: number;
  readonly width: number;
  readonly top: number;
  readonly line: number;
}

export const mount = createMount(defaults, (context) => {
  const { root, options, signal } = context;
  const part = <E extends Element = HTMLElement>(name: string): E => root.querySelector<E>(`.xpui-preview-card__${name}`)!;
  const all = <E extends Element = HTMLElement>(name: string): E[] => [...root.querySelectorAll<E>(`.xpui-preview-card__${name}`)];
  const links = all<HTMLAnchorElement>("link");
  const [foot, rail, track, sheet] = [part("foot"), part("rail"), part("track"), part("sheet")];
  const leaves = [all("ground"), all("shade"), all("leaf")];
  const shades = part("shades");
  const lines = leaves[2]!.map((leaf) => pointsOf(leaf.getAttribute("data-xpui-line") ?? "0 1, 1 1"));
  const part2 = (name: string) => [foot, sheet].map((on) => on.querySelector<SVGPathElement>(`.xpui-preview-card__${name}`)!);
  const [fills, edges, strokes] = [part2("fill"), part2("edge"), part2("line")];
  const area = part<SVGPathElement>("area");
  /** In a room of its own it is always open, at first on the first page, and stays where one was last. */
  const stands = !track.hasAttribute("popover");
  const side = options.side === "below" && !stands ? "below" : "above";
  const view = root.ownerDocument.defaultView ?? window;

  let current = -1;
  let wanted = -1;
  let layers: { page: number; from: "left" | "right" }[] = [];
  let word: Word = { x: 0, width: 0, top: 0, line: 0 };
  let room: Room | undefined;
  let shift = { x: 0, y: 0 }; // from the piece to the track
  let timer: ReturnType<typeof setTimeout> | undefined;
  let escape: AbortController | undefined;
  let reading = false;
  let finger = false;
  const near = new Set<number>();

  const cover = (page: number): string => `cover${page}`;
  const move = createSprings<string>(context, { open: 0, ink: 0, x: 0, word: 0, left: 0, drop: 0, ...Object.fromEntries(links.map((_, i) => [cover(i), 0])) }, draw);

  function draw(now: Readonly<Record<string, number>>): void {
    if (!room) return;
    const { open, ink } = now as { open: number; ink: number };
    // the colour has run through the line: now it may open
    if (current < 0 && wanted >= 0 && ink > 0.97) return begin();
    if (current < 0 && open === 0 && track.hasAttribute("data-xpui-open")) {
      track.removeAttribute("data-xpui-open");
      floating?.hide();
      layers = [];
      move.to({ ink: 0 }, springs.touch, { ink: word.width });
    }
    const drop = now.drop!;
    const here: Room = { ...room, line: room.line + drop, joint: room.joint + drop };
    const left = here.snap(now.left!);
    const picture = pictureOf({ open, x: now.x!, word: now.word!, left }, here);
    const { thick, width, height, snap, up } = here;

    // the last pixel of a page comes and goes with the one before it, or the line would stand upright at the window's edge
    const whole = (value: number, full: number): number => (value < 2 ? 0 : value > full - 2 ? full : snap(value));
    const covered: Layer[] = layers.map((layer) => ({ ...layer, cover: whole(width * now[cover(layer.page)]!, width) / width }));
    const seen = layers.length > 0 ? seenOf(covered) : [];
    for (const kind of leaves) {
      kind.forEach((leaf, i) => {
        const at = seen.find(({ page }) => page === i);
        leaf.style.visibility = at ? "visible" : "hidden";
        if (!at) return;
        // the page stands still: only the window's edge and the cut go over it
        leaf.style.clipPath = `inset(0 ${width * (1 - at.end)}px 0 ${width * at.start}px)`;
      });
    }
    const points = layers.length > 0 ? lineOf(lines, seen).map(picture.place) : [];
    const inkLine: Point[] = [[snap(now.x!), here.line + thick / 2], [snap(now.x! + now.word! * ink), here.line + thick / 2]];
    const at = (dx: number, dy: number): string => (open > 0 ? points : ink > 0 ? inkLine : []).map(([x, y], i) => `${i ? "L" : "M"}${x - dx} ${y - dy}`).join("");
    const top = up ? here.joint - height : here.joint;
    foot.style.clipPath = open > 0 ? `path("${picture.foot.shape}")` : "";
    sheet.style.clipPath = `path("${picture.sheet.shape}")`;
    sheet.style.transform = `translate(${left - shift.x}px, ${top - shift.y}px)`;
    fills[0]!.setAttribute("d", open > 0 ? picture.foot.shape : "");
    [picture.foot, picture.sheet].forEach(({ edge }, i) => edges[i]!.setAttribute("d", open > 0 ? edge : ""));
    strokes[0]!.setAttribute("d", at(0, 0));
    const inside = at(left, top);
    strokes[1]!.setAttribute("d", inside);
    const under = inside && points.length > 0 ? `${inside}L${points.at(-1)![0] - left} ${height + PAST}L${points[0]![0] - left} ${height + PAST}Z` : "";
    area.setAttribute("d", under);
    shades.style.clipPath = `path("${under || "M0 0Z"}")`;
  }

  /** Where the words are, in the piece's own pixels, beginning at a whole pixel of the screen. */
  function measure(i: number): void {
    const ratio = view.devicePixelRatio || 1;
    const snap = (value: number): number => Math.round(value * ratio) / ratio;
    const box = root.getBoundingClientRect();
    const [left, top] = [snap(box.left), snap(box.top)];
    foot.style.left = `${left - box.left}px`;
    foot.style.top = `${top - box.top}px`;
    const css = view.getComputedStyle(root);
    const thick = Math.max(1, Math.round(3 * ratio)) / ratio;
    root.style.setProperty("--xpui-preview-card-thick", `${thick}px`);
    const at = links[i]!.getBoundingClientRect();
    const line = snap(at.bottom) - top - thick;
    word = { x: at.left - left, width: at.width, top: snap(at.top) - top - ABOVE, line };
    Object.assign(rail.style, { top: `${word.top + top - box.top}px`, height: `${line + thick + NECK - word.top}px` });
    const width = track.offsetWidth;
    room = {
      line, thick, up: room?.up ?? side === "above", joint: room?.joint ?? word.top, width, height: track.offsetHeight,
      corner: parseFloat(css.getPropertyValue("--xpui-radius")) || 0, snap,
    };
  }
  /** Where the page is. It stays beside its piece, and inside the window. */
  function stand(up: boolean): { left: number } {
    const box = root.getBoundingClientRect();
    const { snap } = room!;
    const [x, y] = [snap(box.left), snap(box.top)];
    const at = track.getBoundingClientRect();
    shift = { x: at.left - x, y: at.top - y };
    const { width } = at;
    room = { ...room!, up, width, height: at.height, joint: up ? word.top : word.line + room!.thick + NECK };
    const middle = box.width / 2 - width / 2;
    // in its own room the page stays in the middle, and only the foot goes to the link
    if (stands) return { left: snap(box.left + middle) - x };
    const seen = root.ownerDocument.documentElement.clientWidth;
    const least = Math.max(Math.min(-BESIDE, middle), 8 - x);
    const most = Math.min(Math.max(box.width + BESIDE - width, middle), seen - 8 - width - x);
    const wish = word.x + word.width / 2 - width / 2;
    return { left: snap(Math.max(least, Math.min(wish, Math.max(least, most)))) };
  }
  const floating = stands ? undefined : createFloating({ opener: rail, panel: track, signal }, { side, align: "center", gap: 0 }, ({ side: found }) => {
    if (!room) return;
    const { left } = stand(found === "above");
    if (current >= 0) move.set({ left });
  });

  function begin(): void {
    const i = wanted;
    current = i;
    layers = [{ page: i, from: "right" }];
    track.setAttribute("data-xpui-open", "");
    floating?.show();
    const { left } = stand(room!.up);
    move.set({ ink: 1, left, [cover(i)]: 1 });
    move.to({ open: 1 }, springs.turn, { open: room!.height });
  }

  /** The window goes to another link. Its page comes in from the side the window goes to, over whatever is there. */
  function go(i: number): void {
    const before = word;
    const was = room!.line;
    measure(i);
    floating?.update();
    const { left } = stand(room!.up);
    if (was !== room!.line) move.set({ drop: move.now.drop! + was - room!.line });
    // what is hidden entirely, or has gone back, is no longer there
    const whole = layers.findLastIndex(({ page }) => move.now[cover(page)]! > 0.999);
    layers = layers.filter(({ page }, k) => k >= whole && (k === 0 || move.now[cover(page)]! > 0));
    const at = layers.findIndex(({ page }) => page === i);
    const targets: Record<string, number> = { open: 1, x: word.x, word: word.width, left, drop: 0 };
    if (at >= 0) {
      // it is still there: what lies over it goes back the way it came
      layers.slice(at + 1).forEach(({ page }) => (targets[cover(page)] = 0));
    } else {
      layers.push({ page: i, from: word.x >= before.x ? "right" : "left" });
      move.set({ [cover(i)]: 0 });
    }
    targets[cover(i)] = 1;
    current = i;
    move.to(targets, springs.turn, { open: room!.height, x: 1, word: 1, left: 1, drop: 1, ...Object.fromEntries(links.map((_, k) => [cover(k), room!.width])) });
  }

  function show(i: number): void {
    if (signal.aborted || !links[i] || !root.isConnected) return;
    if (!escape && !stands) {
      escape = new AbortController();
      onEscape(track, escape.signal, close);
    }
    links.forEach((link, k) => link.toggleAttribute(CURRENT, k === i));
    if (i === wanted && (current === i || current < 0)) return;
    wanted = i;
    if (move.now.open! > 0) return go(i);
    room = undefined;
    measure(i);
    layers = [];
    move.set({ x: word.x, word: word.width, drop: 0, ink: 0 });
    move.to({ ink: 1 }, springs.touch, { ink: word.width });
  }
  function close(): void {
    clearTimeout(timer);
    escape?.abort();
    escape = undefined;
    near.clear();
    reading = false;
    if (wanted < 0) return;
    links[wanted]!.removeAttribute(CURRENT);
    const opened = current >= 0;
    wanted = current = -1;
    if (opened) move.to({ open: 0 }, springs.turn, { open: room!.height });
    else move.to({ ink: 0 }, springs.touch, { ink: word.width });
  }
  /** The words have moved, or this is the beginning: everything stands where it belongs, without a way there. */
  function settle(): void {
    if (root.offsetWidth === 0 || (wanted < 0 && !stands)) return;
    const first = wanted < 0;
    const i = first ? 0 : wanted;
    measure(i);
    if (first) {
      wanted = current = i;
      links[i]!.setAttribute(CURRENT, "");
      track.setAttribute("data-xpui-open", "");
      layers = [{ page: i, from: "right" }];
    } else if (current < 0) return move.set({ x: word.x, word: word.width });
    floating?.update();
    const { left } = stand(room!.up);
    move.set({ x: word.x, word: word.width, left, ...(first && { open: 1, ink: 1, [cover(i)]: 1 }) });
  }
  function approach(): void {
    clearTimeout(timer);
    const i = [...near].at(-1);
    if (i !== undefined) show(i);
    else if (!reading && !stands) timer = setTimeout(close, LEAVE_MS);
  }

  putBack(signal, [[track, "data-xpui-open"], ...links.map((link) => [link, CURRENT] as const)]);
  links.forEach((link, i) => {
    onTouch(link, signal, {
      near(on) {
        if (on) near.add(i);
        else if (!near.delete(i)) return;
        approach();
      },
    });
    link.addEventListener("pointerdown", ({ pointerType }) => (finger = pointerType === "touch"), { signal });
    // a finger can't rest on a link: its first tap shows the page, the second goes there
    link.addEventListener("click", (event) => {
      const first = finger && wanted !== i;
      finger = false;
      if (!first) return stands ? undefined : close();
      event.preventDefault();
      show(i);
    }, { signal });
  });
  sheet.addEventListener("pointerenter", ({ pointerType }) => {
    if (pointerType === "touch") return;
    reading = true;
    clearTimeout(timer);
  }, { signal });
  sheet.addEventListener("pointerleave", () => {
    reading = false;
    approach();
  }, { signal });
  // the page is the link too. For whoever can't see it there is only the link
  sheet.addEventListener("click", ({ ctrlKey, metaKey, shiftKey }) => {
    finger = false;
    links[wanted]?.dispatchEvent(new view.MouseEvent("click", { bubbles: true, cancelable: true, composed: true, ctrlKey, metaKey, shiftKey, view }));
  }, { signal });
  root.ownerDocument.addEventListener("pointerdown", (event) => {
    if (!stands && wanted >= 0 && event.pointerType === "touch" && !upward(event.composedPath()[0] as Node).some((at) => at === sheet || links.includes(at as HTMLAnchorElement))) close();
  }, { signal, capture: true });
  track.addEventListener(ADRIFT, close, { signal });
  if (stands) settle();
  const sizes = new view.ResizeObserver(settle);
  sizes.observe(root);
  signal.addEventListener("abort", () => sizes.disconnect());

  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    escape?.abort();
    for (const path of [...fills, ...edges, ...strokes, area]) path.removeAttribute("d");
    for (const element of [foot, rail, sheet, shades, ...leaves.flat()]) element.removeAttribute("style");
    root.style.removeProperty("--xpui-preview-card-thick");
  });

  return {
    /** Shows the page behind that link. Without a number it closes, or goes back to the first one where it always stands open. */
    point: (i = -1): void => (i >= 0 ? show(i) : stands ? show(0) : close()),
  };
});
