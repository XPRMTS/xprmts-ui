import type { PieceContext } from "../../core/runtime/index.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { springs } from "../../tokens/motion.ts";

/** With less movement nothing travels: it says "Deleted" in its place for as long as that takes to read. */
const READ_MS = 900;

/** As fast as the words of the thing go. */
const LID = springs.track;

/** Who is leaving a list at this moment. The next one in the same list waits for it, so neither pulls at the other. */
const leaving = new WeakMap<Element, Promise<void>>();

const mix = (from: number, to: number, share: number): number => from + (to - from) * share;
const clamp = (value: number): number => Math.min(1, Math.max(0, value));
const px = (value: number): string => `${Number(value.toFixed(2))}px`;

/** Where the neighbours and the list itself move: by how much each, from the room with the thing to the room without it. */
interface Room {
  readonly list: HTMLElement;
  readonly neighbours: readonly { readonly one: HTMLElement; readonly x: number; readonly y: number; readonly changesRow: boolean; readonly height?: readonly [number, number] }[];
  readonly from: number;
  readonly to: number;
  readonly edges: number;
  readonly at: { readonly left: number; readonly top: number; readonly width: number; readonly height: number };
}

/**
 * How a thing goes when it is deleted: the colour of the button spreads until it has all of it, and that one flat colour
 * closes to a line that lights up as it goes, while what is around moves up behind it. `around` is the page's own element, so what is written on
 * it is a few styles, and all of them are gone at the end.
 */
export function createGoing({ root, motion, signal }: Pick<PieceContext<object>, "root" | "motion" | "signal">, around: HTMLElement, word: string) {
  const page = root.ownerDocument;
  const cover = page.createElement("span");
  cover.className = "xpui-delete-button__cover";
  cover.setAttribute("aria-hidden", "true");

  let button = { top: 0, right: 0, bottom: 0, left: 0 };
  let corner = { button: 0, around: 0 };
  let room: Room | undefined;
  let written: (() => void)[] = [];
  let after: (() => void) | undefined;
  /** It was called back, or the piece has ended: whatever waits stops waiting, and nothing more is written. */
  let isOver = false;
  signal.addEventListener("abort", () => void (isOver = true));

  function write(on: HTMLElement, styles: Readonly<Record<string, string>>): void {
    for (const [name, value] of Object.entries(styles)) {
      const before = on.style.getPropertyValue(name);
      written.push(() => (before ? on.style.setProperty(name, before) : on.style.removeProperty(name)));
      on.style.setProperty(name, value);
    }
  }
  function restore(): void {
    for (const back of written.reverse()) back();
    written = [];
    room = undefined;
  }

  const moves = createSprings({ root, motion, signal }, { lid: 0, taken: 0, closed: 0 }, ({ lid, taken, closed }) => {
    const { top, right, bottom, left } = button;
    const gone = 1 - taken;
    cover.style.setProperty("clip-path", `inset(${[top, right, bottom, left].map((side) => px(side * gone)).join(" ")} round ${px(Math.min(mix(corner.button, corner.around, taken), room ? (room.at.height * (1 - closed)) / 2 : Infinity))})`);
    cover.style.setProperty("opacity", String(taken > 0 ? 1 : lid)); // as it spreads it is one colour with the button
    cover.style.setProperty("--xpui-delete-button-lit", `${Math.round(clamp((closed - 0.6) / 0.35) * 80)}%`);
    if (room) {
      const { list, neighbours, from, to, edges, at } = room;
      around.style.setProperty("clip-path", `inset(0 0 ${px(at.height * closed)} 0 round ${px(Math.min(corner.around, (at.height * (1 - closed)) / 2))})`);
      for (const { one, x, y, changesRow, height } of neighbours) {
        // one that moves into another row would fly over its neighbours: it goes out where it was and comes up where it will be
        const left = changesRow ? Number(closed < 0.5) : 1 - closed;
        one.style.setProperty("translate", `${px(x * left)} ${px(y * left)}`);
        if (height) one.style.setProperty("height", px(mix(height[0], height[1], 1 - left))); // a row in a grid is as high as its highest
        if (changesRow) one.style.setProperty("opacity", String(clamp(closed < 0.5 ? 1 - closed / 0.35 : (closed - 0.65) / 0.35)));
      }
      if (from !== to) list.style.setProperty("height", px(mix(from, to, closed) - edges));
    }
    after?.();
  });

  /** Waits until a number is nearly where it goes: the next part begins while the last one is still settling. */
  const until = (there: () => boolean): Promise<void> =>
    new Promise((resolve) => {
      const look = (): void => {
        if (!there() && !isOver) return;
        after = undefined;
        resolve();
      };
      after = look;
      look();
    });

  /** Looks at the list with the thing in it and without it, and takes the thing out of it, in the place where it stands. */
  function leaveTheRoom(): void {
    const list = around.parentNode as HTMLElement;
    const view = page.defaultView!;
    const scale = around.getBoundingClientRect().width / around.offsetWidth || 1;
    const others = (Array.from(list.children) as HTMLElement[]).filter((one) => one !== around && one.offsetParent !== null);
    const measure = () => ({ list: list.getBoundingClientRect(), others: others.map((one) => one.getBoundingClientRect()) });
    const its = around.getBoundingClientRect();
    const before = measure();
    around.style.setProperty("display", "none");
    const without = measure();
    around.style.removeProperty("display");
    const style = view.getComputedStyle(list);
    const box = style.boxSizing === "border-box" ? 0 : ["paddingTop", "paddingBottom", "borderTopWidth", "borderBottomWidth"].reduce((sum, name) => sum + (parseFloat(style[name as "paddingTop"]) || 0), 0);
    // a list that scrolls or is moved by the page keeps its own place for what is inside
    if (style.position === "static") write(list, { position: "relative" });
    const at = {
      left: (its.left - before.list.left) / scale - list.clientLeft + list.scrollLeft,
      top: (its.top - before.list.top) / scale - list.clientTop + list.scrollTop,
      width: its.width / scale,
      height: its.height / scale,
    };
    write(around, { position: "absolute", left: px(at.left), top: px(at.top), width: px(at.width), height: px(at.height), margin: "0", "box-sizing": "border-box", "clip-path": "none" });
    const neighbours = others.flatMap((one, i): Room["neighbours"][number][] => {
      const [a, b] = [before.others[i]!, without.others[i]!];
      const [x, y] = [(a.left - b.left) / scale, (a.top - b.top) / scale];
      return Math.abs(x) + Math.abs(y) < 0.1 ? [] : [{ one, x, y, changesRow: Math.abs(x) > 1 && Math.abs(y) > 1, ...(b.height - a.height > 0.5 && { height: [a.height / scale, b.height / scale] as const }) }];
    });
    for (const { one, changesRow, height } of neighbours) write(one, { translate: "none", ...(changesRow && { opacity: "1" }), ...(height && { height: px(height[0]), "box-sizing": "border-box" }) });
    const [from, to] = [before.list.height / scale, without.list.height / scale];
    if (from !== to) write(list, { height: px(from - box) });
    room = { list, neighbours, from, to, edges: box, at };
    moves.set({ closed: 0 });
  }

  function takeCover(): void {
    const view = page.defaultView!;
    const style = view.getComputedStyle(around);
    const from = root.querySelector<HTMLElement>(".xpui-button")!;
    const [a, b] = [around.getBoundingClientRect(), from.getBoundingClientRect()];
    const scale = a.width / around.offsetWidth || 1;
    button = { top: (b.top - a.top) / scale, right: (a.right - b.right) / scale, bottom: (a.bottom - b.bottom) / scale, left: (b.left - a.left) / scale };
    corner = { button: parseFloat(view.getComputedStyle(from).borderTopLeftRadius) || 0, around: parseFloat(style.borderTopLeftRadius) || 0 };
    if (style.position === "static") write(around, { position: "relative" });
    // over its border as well
    for (const side of ["top", "right", "bottom", "left"] as const) cover.style.setProperty(side, `-${style.getPropertyValue(`border-${side}-width`) || "0px"}`);
    around.append(cover);
  }

  /** The focus was in what is gone. The next one gets it, else the one before, else the list: never another "Delete". */
  function handOver(): void {
    const list = around.parentNode as HTMLElement | null;
    const all = Array.from(list?.children ?? []) as HTMLElement[];
    const isThere = (one: HTMLElement): boolean => one.hasAttribute("data-xpui-thing") && !one.hasAttribute("hidden");
    const here = all.indexOf(around);
    const next = all.slice(here).find(isThere) ?? all.slice(0, here).findLast(isThere) ?? list;
    if (!next) return;
    if (!next.hasAttribute("tabindex")) {
      next.setAttribute("tabindex", "-1");
      next.addEventListener("blur", () => next.removeAttribute("tabindex"), { once: true });
    }
    next.focus({ preventScroll: true });
  }

  async function play(): Promise<void> {
    takeCover();
    around.setAttribute("data-xpui-goes", "");
    if (motion.reduced) {
      cover.textContent = word;
      moves.set({ lid: 1, taken: 1, closed: 0 });
      await new Promise((resolve) => setTimeout(resolve, READ_MS));
    } else {
      moves.set({ lid: 0, taken: 0, closed: 0 });
      moves.to({ lid: 1 }, LID);
      await until(() => moves.now.lid > 0.8); // right after the press, and the words have all but gone before an edge runs over them
      if (isOver) return;
      moves.to({ taken: 1 }, springs.turn, { taken: around.offsetWidth });
      await until(() => moves.now.taken > 0.985);
      if (isOver || !around.isConnected) return; // the page has taken it away already: there is no room to close
      leaveTheRoom();
      moves.to({ closed: 1 }, springs.sheet);
      await until(() => moves.now.closed === 1);
    }
  }

  return {
    /** Says whether it is off the page now. The element itself stays, hidden: it is the page's to remove. */
    async go(): Promise<boolean> {
      const list = around.parentNode as HTMLElement | null;
      if (!list) return false;
      isOver = false;
      const before = leaving.get(list);
      const mine = (async () => {
        await before?.catch(() => {}); // what went wrong with that one is not for this one
        if (isOver || !around.isConnected) return;
        await play();
      })();
      leaving.set(list, mine);
      await mine;
      if (isOver) return false;
      const hadFocus = around.contains(page.activeElement) || page.activeElement === page.body;
      around.setAttribute("hidden", "");
      restore();
      cover.remove();
      cover.textContent = "";
      around.removeAttribute("data-xpui-goes");
      if (hadFocus) handOver();
      return true;
    },
    /** It is there again, as if nothing had been. */
    back(): void {
      isOver = true;
      after?.();
      moves.set({ lid: 0, taken: 0, closed: 0 });
      restore();
      cover.remove();
      around.removeAttribute("data-xpui-goes");
      around.removeAttribute("hidden");
    },
  };
}
