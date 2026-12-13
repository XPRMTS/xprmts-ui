import type { PieceContext } from "../core/runtime/index.ts";
import { focusedFrom } from "./dismiss.ts";
import { upward } from "./floating.ts";

/** Words are only heard in a region the screen reader already knows: this long in its place comes before them. */
const SETTLE = 100;
/** Long enough to be read out. After that, nobody comes across old words at the end of the page. */
const STAY = 7000;

/** Pieces of different ages share it, so this shape is for good. A later version may only add what is optional. */
interface Region {
  say(root: Element, words: string): void;
  keep(root: Element, signal: AbortSignal): void;
}

interface Line {
  readonly root: Element;
  readonly line: HTMLElement;
}

function createRegion(page: Document): Region {
  const box = page.createElement("div");
  const users = new Set<AbortSignal>();
  let lines: Line[] = []; // said a moment ago, or about to be
  let timer: ReturnType<typeof setTimeout> | undefined;

  box.setAttribute("aria-live", "polite");
  box.setAttribute("data-xpui-region", "");
  // out of sight and not hidden: what is hidden is not read
  Object.assign(box.style, { position: "fixed", top: "0", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)" });

  /** Puts the region where it is heard, and says whether it was there. Around an open modal dialog the page is silent. */
  function settled(root: Element): boolean {
    const modal = [...upward(focusedFrom(root)), ...upward(root)].find((at) => (at as Element).matches?.("dialog:modal"));
    // the focus can be nowhere, when the row that had it is gone
    const home = (modal as Element | undefined) ?? [...page.querySelectorAll("dialog:modal")].at(-1) ?? page.body;
    if (box.parentNode === home) return true;
    drop(({ line }) => line.parentNode === box); // or they might be read again over there
    home.append(box);
    return false;
  }

  function drop(gone: (one: Line) => boolean): void {
    lines = lines.filter((one) => !gone(one) || one.line.remove());
    if (lines.length === 0 && users.size === 0) box.remove();
  }

  function speak(): void {
    const due = lines.filter(({ line }) => !line.parentNode);
    timer = undefined;
    if (due.length === 0) return;
    // a dialog may have opened or closed since
    if (!settled(due[0]!.root)) return wait();
    for (const { line } of due) box.append(line); // a line each, so the same words again are read again
    setTimeout(() => drop((one) => due.includes(one)), STAY);
  }
  const wait = (): void => void (timer ??= setTimeout(speak, SETTLE));

  return {
    say(root, words) {
      const line = page.createElement("div");
      line.textContent = words;
      lines.push({ root, line });
      if (!settled(root)) {
        clearTimeout(timer);
        timer = undefined;
      }
      wait();
    },
    keep(root, signal) {
      users.add(signal);
      settled(root);
      signal.addEventListener("abort", () => {
        users.delete(signal);
        drop((one) => upward(one.root).includes(root));
      });
    },
  };
}

/** The page's one region. It hangs on the document, because each piece brings its own copy of this code. */
function regionOf(root: Element): Region {
  const page = root.ownerDocument;
  const shared = page as unknown as Record<symbol, Region | undefined>;
  return (shared[Symbol.for("xpui.region")] ??= createRegion(page));
}

/**
 * Call it when the piece is mounted, so that the region is there long before the first words. It goes when the last piece
 * that called this has ended, and the words of a piece go with it.
 */
export function prepareAnnounce({ root, signal }: Pick<PieceContext<object>, "root" | "signal">): void {
  if (!signal.aborted) regionOf(root).keep(root, signal);
}

/** Has a screen reader say something when it is done with what it is saying. `root` is any element of the piece. */
export function announce(root: Element, words: string): void {
  regionOf(root).say(root, words);
}
