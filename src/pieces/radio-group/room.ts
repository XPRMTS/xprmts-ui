/** A row of the list, and where its twin in the room stands for measuring. */
export interface Drawn {
  readonly row: HTMLElement;
  readonly more: HTMLElement | null;
  readonly sizes: { readonly head: HTMLElement; readonly more: HTMLElement | null };
}

/**
 * The rows once more, for nobody to see. All the additions lie in one place in it, so it is as tall as the rows with the longest
 * one of them, whichever is chosen and however wide it is. It stands behind the list and keeps that room.
 */
export function roomFor(list: HTMLElement): { readonly room: HTMLElement; readonly drawn: readonly Drawn[] } {
  const room = list.ownerDocument.createElement("div");
  room.className = "xpui-radio-group__room";
  room.ariaHidden = "true";
  room.inert = true;
  const rows = Array.from(list.querySelectorAll<HTMLElement>(".xpui-radio-group__row")).filter((row) => !row.hasAttribute("hidden"));
  const drawn = rows.map((row): Drawn => {
    const twin = row.cloneNode(true) as HTMLElement;
    for (const input of twin.querySelectorAll("input")) input.remove();
    for (const named of twin.querySelectorAll("[id]")) named.removeAttribute("id");
    room.append(twin);
    const more = ".xpui-radio-group__more";
    return { row, more: row.querySelector<HTMLElement>(more), sizes: { head: twin.querySelector<HTMLElement>(".xpui-radio-group__head")!, more: twin.querySelector<HTMLElement>(more) } };
  });
  return { room, drawn };
}
