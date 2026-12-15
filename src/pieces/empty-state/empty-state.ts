import { createSprings } from "../../behaviours/springs.ts";
import { onTouch } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { mountButtons } from "../button/inside.ts";

export const defaults = {};

/** On the empty state, when its button was pressed. Cancel it where your page shows the row itself. */
export const ADD = "xpui-empty-state-add";
/** On the empty state, when "Start over" was pressed. */
export const RESET = "xpui-empty-state-reset";

/**
 * Three plain rows above the words, with room kept in the middle for a fourth. Pointing at the button, or the keyboard being on it,
 * opens that room and the row stands there in the accent. Pressing it adds the row for real: the empty state is the list then.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const find = <Part extends HTMLElement>(name: string): Part | null => root.querySelector<Part>(`.xpui-empty-state__${name}`);
  const button = find("button")!;
  const restart = find("restart");
  const said = find("said");

  mountButtons(root, signal);

  const isFilled = (): boolean => root.getAttribute("data-xpui-state") === "filled";
  let isNear = false;
  let isHeld = false;
  let isHinted = false;
  /** Each goes to this: the room opens first, and only when it is whole does the row come into it, as one piece. Closing is the other way round. */
  const aim = { open: 0, show: 0 };
  let wants = false;
  /** Pixels one unit stands for: the room is one row high, and the row moves a few pixels as it comes. */
  const PX = { open: 28, show: 6 };
  /** The room is open enough for the row to come when under this much of a pixel's way is left. */
  const WHOLE = 0.97;
  const NEARLY_GONE = 0.03;
  const room = createSprings({ root, motion, signal }, { open: 0, show: 0 }, ({ open, show }) => {
    if (open === 0 && show === 0) {
      root.style.removeProperty("--xpui-empty-state-open");
      root.style.removeProperty("--xpui-empty-state-show");
    } else {
      root.style.setProperty("--xpui-empty-state-open", String(open));
      root.style.setProperty("--xpui-empty-state-show", String(show));
    }
    follow(open, show);
  });
  function send(name: "open" | "show", target: number): void {
    if (aim[name] === target) return;
    aim[name] = target;
    room.to({ [name]: target }, springs.touch, PX);
  }
  /** The row is never seen in a room that is not its size, and the room never closes round a row that is still there. */
  function follow(open: number, show: number): void {
    if (isFilled()) return; // the view on its way out stays as it was pressed: nothing in it moves while the edge goes over it
    if (wants) {
      send("open", 1);
      if (open >= WHOLE) send("show", 1);
    } else {
      send("show", 0);
      if (show <= NEARLY_GONE) send("open", 0);
    }
  }
  const settle = (): void => {
    wants = isNear || isHeld || isHinted;
    follow(room.now.open, room.now.show);
  };
  onTouch(button, signal, {
    near(on) {
      isNear = on;
      settle();
    },
    press() {
      isHeld = true;
      settle();
    },
    release() {
      isHeld = false;
      settle();
    },
  });

  function show(filled: boolean): void {
    if (filled === isFilled()) return;
    const hadFocus = root.contains(root.ownerDocument.activeElement);
    if (filled) {
      root.setAttribute("data-xpui-state", "filled");
      room.set({ ...room.now });
    } else {
      // it comes back as it is at rest, and opens only for someone who is at the button now
      root.removeAttribute("data-xpui-state");
      aim.open = aim.show = 0;
      wants = false;
      room.set({ ...aim });
      settle();
    }
    if (said) said.textContent = filled ? (said.getAttribute("data-xpui-says") ?? "") : "";
    // the button the focus was on has gone: it goes to the one that is there now
    if (hadFocus) (filled ? (restart ?? button) : button).focus();
  }

  root.addEventListener(
    "click",
    ({ target }) => {
      const pressed = (target as Element).closest(".xpui-empty-state__button, .xpui-empty-state__restart");
      if (!pressed || isFilled() === (pressed === button)) return;
      if (pressed === button) {
        if (root.dispatchEvent(new CustomEvent(ADD, { bubbles: true, cancelable: true }))) show(true);
      } else {
        root.dispatchEvent(new CustomEvent(RESET, { bubbles: true }));
        show(false);
      }
    },
    { signal },
  );
  signal.addEventListener("abort", () => {
    root.removeAttribute("data-xpui-state");
    root.style.removeProperty("--xpui-empty-state-open");
    root.style.removeProperty("--xpui-empty-state-show");
  });

  return {
    /** Shows the list with its one row, as if the button had been pressed. It tells nobody. */
    fill: (): void => show(true),
    /** Brings the empty state back. */
    reset: (): void => show(false),
    /** Opens the room for the fourth row, or closes it, as if the button were pointed at. For a page that wants to point at it itself. */
    hint(on: boolean): void {
      isHinted = on;
      settle();
    },
    isFilled,
  };
});
