import type { PieceContext } from "../../core/runtime/index.ts";

/** Asked anew each time: a page may add rows and switch boxes off. */
const boxesIn = (root: HTMLElement): HTMLInputElement[] => [...root.querySelectorAll<HTMLInputElement>(".xpui-list-row__choose input")].filter((box) => !box.disabled);

/**
 * Several at once: with Shift held, a press takes every row from the last one that was pressed to this one, and gives them what that one
 * has. Before the press a bracket in the margin shows which ones, and how many stands in the box that would be pressed. Each box
 * changes as if it had been pressed itself, so a page and a form hear of it as always. `chosen` is what a screen reader hears after it.
 */
export function createRange({ root, signal }: Pick<PieceContext<object>, "root" | "signal">, chosen: string): void {
  const page = root.ownerDocument;
  let last: HTMLInputElement | undefined; // the last one that somebody has pressed
  let at: HTMLInputElement | undefined; // the one that the next press would be for
  let isShift = false;

  const make = (tag: string, name: string, on: Element): HTMLElement => {
    const made = page.createElement(tag);
    made.className = `xpui-list-row__${name}`;
    on.append(made);
    return made;
  };
  let own: HTMLElement | undefined;
  let count: HTMLElement | undefined;
  let said: HTMLElement | undefined;
  /** The bracket comes with the first box, also where a page fills the list later or puts other rows in it. */
  function isReady(): boolean {
    if (own?.parentNode === root) return true;
    if (boxesIn(root).length === 0) return false;
    if (own) root.append(own);
    else {
      own = make("li", "range", root);
      own.setAttribute("role", "presentation");
      make("span", "bracket", own);
      count = make("span", "count", own);
      count.setAttribute("aria-hidden", "true");
      said = make("span", "state", own);
      said.setAttribute("role", "status");
    }
    return true;
  }
  isReady();

  const rowOf = (of: Element): HTMLElement => of.closest<HTMLElement>(".xpui-list-row__row")!;
  const middle = (box: HTMLInputElement): number => rowOf(box).offsetTop + rowOf(box).offsetHeight / 2;

  /** Every row that the next press would change or leave as it is, or none when it would be for one row alone. */
  function taken(): HTMLInputElement[] {
    const all = boxesIn(root);
    const [from, to] = [last, at].map((box) => (box ? all.indexOf(box) : -1)) as [number, number];
    return isShift && from >= 0 && to >= 0 && from !== to ? all.slice(Math.min(from, to), Math.max(from, to) + 1) : [];
  }

  function show(): void {
    if (!isReady() || !own) return;
    const rows = taken();
    if (rows.length > 0) count!.textContent = String(rows.length);
    if (last?.isConnected) {
      // closed, both ends lie at the last one, so that the bracket grows from there and goes back
      const [from, to] = [middle(last), middle(rows.length > 0 ? at! : last)];
      own.style.setProperty("--xpui-list-row-from", `${Math.min(from, to)}px`);
      own.style.setProperty("--xpui-list-row-long", `${Math.abs(from - to)}px`);
      own.style.setProperty("--xpui-list-row-at", `${to}px`);
    }
    if (rows.length > 0) own.setAttribute("data-xpui-shows", "");
    else own.removeAttribute("data-xpui-shows");
  }

  /** The press itself. Without a last one it is a press like any other. */
  function take(box: HTMLInputElement): void {
    at = box;
    const rows = taken();
    if (rows.length === 0) return box.click();
    const on = last!.checked;
    for (const one of rows) if (one.checked !== on) one.click();
    last = box;
    const all = boxesIn(root);
    said!.textContent = chosen.replace("{on}", String(all.filter(({ checked }) => checked).length)).replace("{all}", String(all.length));
    show();
  }

  const boxAt = (target: EventTarget | null): HTMLInputElement | undefined => {
    const row = (target as Element | null)?.closest?.(".xpui-list-row__row");
    return boxesIn(root).find((box) => row?.contains(box));
  };
  const on = { signal };
  const shift = (down: boolean): void => {
    if (isShift === down) return;
    isShift = down;
    show();
  };

  root.addEventListener("pointermove", ({ target, pointerType, shiftKey }) => {
    if (pointerType === "touch") return;
    const box = boxAt(target);
    if (box === at && isShift === shiftKey) return;
    at = box;
    isShift = shiftKey;
    show();
  }, on);
  root.addEventListener("pointerleave", () => {
    at = undefined;
    show();
  }, on);
  root.addEventListener("focusin", ({ target }) => {
    if (!(target as Element).matches(":focus-visible")) return;
    at = boxAt(target);
    show();
  }, on);
  for (const type of ["keydown", "keyup"] as const) page.addEventListener(type, ({ key }) => void (key === "Shift" && shift(type === "keydown")), on);
  page.defaultView?.addEventListener("blur", () => shift(false), on);

  // Shift and a press would mark the words of the page up to here
  root.addEventListener("mousedown", (event) => void (event.shiftKey && boxAt(event.target) && event.preventDefault()), on);
  // not every browser passes a press with Shift on from a label to its box
  root.addEventListener("click", (event) => {
    const box = (event.target as Element).closest(".xpui-list-row__choose label")?.querySelector<HTMLInputElement>("input");
    if (!box || box === event.target || box.disabled) return; // the box's own click comes after its label's, and says nothing about Shift
    isShift = event.shiftKey;
    if (!isShift) return;
    event.preventDefault();
    take(box);
  }, on);
  root.addEventListener("keydown", (event) => {
    const box = boxesIn(root).find((one) => one === event.target);
    if (event.key !== " " || !event.shiftKey || !box) return;
    event.preventDefault();
    if (!event.repeat) take(box);
  }, on);
  root.addEventListener("change", ({ target }) => {
    const box = boxesIn(root).find((one) => one === target);
    if (!box || taken().length > 0) return; // one of many: the press itself is the last one
    last = box;
    show();
  }, on);
  signal.addEventListener("abort", () => own?.remove());
}
