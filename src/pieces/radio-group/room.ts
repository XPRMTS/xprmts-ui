/** A row of the list, and the copy of it in which its sizes are measured. */
export interface Drawn {
  readonly row: HTMLElement;
  measured: HTMLElement;
}

/** The highlight while it moves, with the rows once more in it. */
export interface Plate {
  readonly element: HTMLElement;
  readonly twins: HTMLElement[];
  /** Copies a row anew that says something else by now. */
  renew(at: number): void;
  /** Takes over what changes in the rows with no word put in or taken out: digits that roll, a button's state, what is on a canvas. Asked for in every frame. */
  draw(): void;
  /** What comes in softly on the page has come in already on the rows: a copy that began with it again would show nothing at first. */
  settle(): void;
}

const ROW = ".xpui-radio-group__row";
const MORE = ".xpui-radio-group__more";

const headOf = (row: HTMLElement): HTMLElement => row.querySelector<HTMLElement>(".xpui-radio-group__head")!;
export const moreOf = (row: HTMLElement): HTMLElement | null => row.querySelector<HTMLElement>(MORE);
export const sizesOf = ({ measured }: Drawn): readonly [head: HTMLElement, more: HTMLElement | null] => [headOf(measured), moreOf(measured)];

/** What a choice adds, as a screen reader would read it: without what is hidden from it, and of a button only its name. */
export function saidBy(row: HTMLElement): string {
  const more = moreOf(row)?.cloneNode(true) as HTMLElement | undefined;
  if (!more) return "";
  for (const part of more.querySelectorAll('[aria-hidden="true"], [hidden]')) part.remove();
  for (const button of more.querySelectorAll("button")) button.textContent = button.getAttribute("aria-label") ?? (button.querySelector(".xpui-button__label") ?? button).textContent;
  return more.textContent ?? "";
}

/** Everything in a row's words, in the same order in the row and in its copy. */
const partsOf = (row: HTMLElement): HTMLElement[] => Array.from(row.querySelectorAll<HTMLElement>(".xpui-radio-group__head *, .xpui-radio-group__more *")).filter((part) => !part.matches("input"));

/** Not the id, which is there once. And whoever sets the size of a canvas empties it. */
const ITS_OWN = ["id", "width", "height", "style"];

function follow(part: HTMLElement, copy: HTMLElement): void {
  for (const name of new Set([...part.getAttributeNames(), ...copy.getAttributeNames()])) {
    const value = part.getAttribute(name);
    if (ITS_OWN.includes(name) || value === copy.getAttribute(name)) continue;
    if (value === null) copy.removeAttribute(name);
    else copy.setAttribute(name, value);
  }
  if (part.style.cssText !== copy.style.cssText) copy.style.cssText = part.style.cssText; // a page may forbid the attribute
}

/** A row once more, for nobody to read, get into or send. */
export function twinOf(row: HTMLElement): HTMLElement {
  const twin = row.cloneNode(true) as HTMLElement;
  for (const part of twin.querySelectorAll("input, .xpui-radio-group__face")) part.remove();
  for (const named of twin.querySelectorAll("[id]")) named.removeAttribute("id");
  twin.removeAttribute("style");
  for (const more of twin.querySelectorAll(MORE)) more.removeAttribute("style");
  return twin;
}

function make(list: HTMLElement, className: string): HTMLElement {
  const made = list.ownerDocument.createElement("div");
  made.className = className;
  made.ariaHidden = "true";
  made.inert = true;
  return made;
}

/**
 * The rows once more, unseen. All the additions lie in one place there, so it is as tall as the rows with the longest one of
 * them, whichever is chosen and however wide it is: it stands behind the list and keeps that room.
 */
export function roomFor(list: HTMLElement): { readonly room: HTMLElement; readonly drawn: readonly Drawn[] } {
  const room = make(list, "xpui-radio-group__room");
  const rows = Array.from(list.querySelectorAll<HTMLElement>(ROW)).filter((row) => !row.hasAttribute("hidden"));
  const drawn = rows.map((row): Drawn => ({ row, measured: twinOf(row) }));
  room.append(...drawn.map(({ measured }) => measured));
  return { room, drawn };
}

/**
 * The highlight on its way has the rows in it once more, in its own colours: it shows only what it lies over, so a word changes
 * its colour exactly where the edge goes through it. It is there only as long as it moves. At rest the chosen row shows itself,
 * in the same colours, with everything that is alive in it: no copy of a light, a button or a link would be.
 */
export function plateFor(list: HTMLElement, drawn: readonly Drawn[]): Plate {
  const [element, over] = [make(list, "xpui-radio-group__plate"), make(list, "xpui-radio-group__over")];
  const twins = drawn.map(({ row }) => twinOf(row));
  over.append(...twins);
  element.append(over);
  const draw = (): void =>
    drawn.forEach(({ row }, i) => {
      const [parts, theirs] = [partsOf(row), partsOf(twins[i]!)];
      if (parts.length === theirs.length) parts.forEach((part, its) => follow(part, theirs[its]!));
      const copies = twins[i]!.querySelectorAll("canvas");
      row.querySelectorAll("canvas").forEach((canvas, its) => {
        const copy = copies[its];
        if (!copy || canvas.width === 0 || canvas.height === 0) return;
        Object.assign(copy, { width: canvas.width, height: canvas.height }); // and with that it is empty
        copy.getContext("2d")?.drawImage(canvas, 0, 0);
      });
    });
  return {
    element,
    twins,
    renew(at) {
      const twin = twinOf(drawn[at]!.row);
      twins[at]!.replaceWith(twin);
      twins[at] = twin;
    },
    draw,
    settle() {
      for (const one of element.getAnimations?.({ subtree: true }) ?? []) if (Number.isFinite(one.effect?.getComputedTiming().endTime)) one.finish();
    },
  };
}
