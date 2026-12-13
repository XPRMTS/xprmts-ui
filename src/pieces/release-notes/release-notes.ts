import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";

export const defaults = {};

/** How far a board is open, 0 to 1: the stick's front and the height of the notes are drawn from this one number. */
export const SHARE = "--xpui-release-notes-share";
/** The notes' full height, measured as a board starts to move. */
export const FULL = "--xpui-release-notes-full";
/** On a board while it opens or shuts. At rest the browser's own `open` says everything. */
export const MOVING = "data-xpui-moving";

interface Board {
  readonly slate: HTMLDetailsElement;
  readonly notes: HTMLElement;
  readonly stick: HTMLElement | null;
  /** Where it is going. */
  want: boolean;
  /** What this module itself last gave `open`. Any other value came from the page or from find in page. */
  mine: boolean;
  moving: boolean;
}

/**
 * Each board is the browser's own `details`, and stays one: this only draws the opening and the shutting. A press opens or shuts
 * that one board and no other. Opening sets `open` at once, so the notes are in place before the edge uncovers them; shutting
 * sets it back once the edge has come home.
 */
export const mount = createMount(defaults, (context) => {
  const { root, signal } = context;
  const boards: Board[] = [];
  for (const slate of root.querySelectorAll<HTMLDetailsElement>(".xpui-release-notes__slate")) {
    const notes = slate.querySelector<HTMLElement>(".xpui-release-notes__notes");
    if (notes) boards.push({ slate, notes, stick: slate.querySelector<HTMLElement>(".xpui-release-notes__stick"), want: slate.open, mine: slate.open, moving: false });
  }
  const motion = createSprings<string>(context, Object.fromEntries(boards.map((board, i) => [i, Number(board.want)])), draw);

  function rest(board: Board): void {
    board.moving = false;
    board.slate.removeAttribute(MOVING);
    board.slate.style.removeProperty(SHARE);
    board.slate.style.removeProperty(FULL);
    if (!board.slate.getAttribute("style")) board.slate.removeAttribute("style"); // nothing of ours left, not even an empty attribute
    if (board.slate.open !== board.want) board.slate.open = board.mine = board.want;
  }

  function draw(now: Readonly<Record<string, number>>): void {
    boards.forEach((board, i) => {
      if (!board.moving) return;
      const share = now[i]!;
      if (share === Number(board.want)) return rest(board);
      board.slate.style.setProperty(SHARE, String(Math.min(1, Math.max(0, share))));
    });
  }

  function turn(board: Board, i: number, open: boolean): void {
    board.want = open;
    const target = Number(open);
    if (!board.moving) {
      if (motion.now[i] === target) return rest(board);
      if (open && !board.slate.open) board.slate.open = board.mine = true; // the notes are laid out where they will stand
      const full = board.notes.getBoundingClientRect().height;
      board.slate.style.setProperty(FULL, `${full}px`);
      board.slate.style.setProperty(SHARE, String(motion.now[i]));
      board.slate.setAttribute(MOVING, "");
      board.moving = true;
    }
    // it runs until less than half a pixel is left of the longer way: the notes' height or the stick's front
    const full = Number.parseFloat(board.slate.style.getPropertyValue(FULL)) || 0;
    const front = board.stick?.getBoundingClientRect().width ?? 0;
    motion.to({ [i]: target }, springs.sheet, { [i]: Math.max(full, front, 1) });
  }

  boards.forEach((board, i) => {
    const head = board.slate.querySelector("summary");
    head?.addEventListener(
      "click",
      (event) => {
        event.preventDefault();
        turn(board, i, !board.want);
      },
      { signal },
    );
    // a held key opens and shuts nothing more: one press, one turn
    head?.addEventListener("keydown", (event) => void (event.repeat && (event.key === "Enter" || event.key === " ") && event.preventDefault()), { signal });
    // the page, a link to something inside, or find in page opened or shut it: that stands, at once
    board.slate.addEventListener(
      "toggle",
      () => {
        if (board.slate.open === board.mine) return;
        board.mine = board.want = board.slate.open;
        motion.set({ [i]: Number(board.want) });
        rest(board);
      },
      { signal },
    );
  });

  signal.addEventListener("abort", () => boards.forEach(rest));
  return {};
});
