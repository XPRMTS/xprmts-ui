/**
 * The rows once more, for nobody to see. All the additions lie in one place in it, so it is as tall as the rows with the longest
 * one of them, whichever is chosen and however wide it is. It stands behind the list and keeps that room.
 */
export function roomFor(list: HTMLElement): HTMLElement {
  const room = list.ownerDocument.createElement("div");
  room.className = "xpui-radio-group__room";
  room.ariaHidden = "true";
  room.inert = true;
  for (const row of list.querySelectorAll<HTMLElement>(".xpui-radio-group__row")) {
    if (row.hasAttribute("hidden")) continue;
    const twin = row.cloneNode(true) as HTMLElement;
    for (const input of twin.querySelectorAll("input")) input.remove();
    for (const named of twin.querySelectorAll("[id]")) named.removeAttribute("id");
    room.append(twin);
  }
  return room;
}
