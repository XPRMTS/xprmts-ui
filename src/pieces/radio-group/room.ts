/** A row of the list, where its sizes are measured, and the same row in the highlight. */
export interface Drawn {
  readonly row: HTMLElement;
  readonly twin: HTMLElement;
  readonly sizes: { readonly head: HTMLElement; readonly more: HTMLElement | null };
}

export interface Room {
  readonly room: HTMLElement;
  /** The highlight. A list has none. */
  readonly plate: HTMLElement | undefined;
  readonly drawn: readonly Drawn[];
}

const MORE = ".xpui-radio-group__more";

/** A row once more, for nobody to read, get into or send. */
function twinOf(row: HTMLElement): HTMLElement {
  const twin = row.cloneNode(true) as HTMLElement;
  for (const part of twin.querySelectorAll("input, .xpui-radio-group__face")) part.remove();
  for (const named of twin.querySelectorAll("[id]")) named.removeAttribute("id");
  twin.removeAttribute("style");
  for (const more of twin.querySelectorAll(MORE)) more.removeAttribute("style");
  return twin;
}

/**
 * The rows twice more. In the room all the additions lie in one place, so it is as tall as the rows with the longest one of them,
 * whichever is chosen and however wide it is: it stands behind the list and keeps that room. And in the highlight they are in
 * its own colours: it shows only what it lies over, so a word changes its colour exactly where the edge goes through it.
 */
export function roomFor(list: HTMLElement, hasPlate: boolean): Room {
  const make = (className: string): HTMLElement => {
    const made = list.ownerDocument.createElement("div");
    made.className = className;
    made.ariaHidden = "true";
    made.inert = true;
    return made;
  };
  const [room, plate, over] = [make("xpui-radio-group__room"), make("xpui-radio-group__plate"), make("xpui-radio-group__over")];
  const rows = Array.from(list.querySelectorAll<HTMLElement>(".xpui-radio-group__row")).filter((row) => !row.hasAttribute("hidden"));
  const drawn = rows.map((row): Drawn => {
    const [measured, twin] = [twinOf(row), twinOf(row)];
    room.append(measured);
    over.append(twin);
    return { row, twin, sizes: { head: measured.querySelector<HTMLElement>(".xpui-radio-group__head")!, more: measured.querySelector<HTMLElement>(MORE) } };
  });
  plate.append(over);
  return { room, plate: hasPlate ? plate : undefined, drawn };
}
