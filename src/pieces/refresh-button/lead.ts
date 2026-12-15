/**
 * The arrow and the word are one group, centred in a button that is as wide as its longest word. The word stays where it is.
 * The arrow stands half of the shorter word's spare room further in, so left and right are equal in every state and the
 * gap between them is always the same. It glides there (translate only) when the state changes. The widths are measured
 * when the words or their size change, never while something moves.
 */
export function createLead(
  root: HTMLElement, words: HTMLElement, arrow: Element & ElementCSSInlineStyle, result: HTMLElement,
  part: (name: string) => HTMLElement,
) {
  const view = root.ownerDocument.defaultView!;
  const room = (): number => parseFloat(view.getComputedStyle(words).width);
  const lead: Record<string, number> = { ready: 0, working: 0, failed: 0, done: 0 };
  let stands = "ready";

  /** Width of the words as they stand. The shown result is as wide as the room, so its text is measured. */
  function inkOf(name: string): number {
    if (name !== "done") return parseFloat(view.getComputedStyle(part(name)).width);
    const range = root.ownerDocument.createRange?.();
    if (!range) return room();
    range.selectNodeContents(result);
    // The range reports the page's pixels; the button is a little smaller while it is pressed.
    return range.getBoundingClientRect().width / (words.getBoundingClientRect().width / room() || 1);
  }
  function leadOf(name: string): number {
    return room() > 0 ? Math.max(0, Math.round((room() - inkOf(name)) / 2)) : 0;
  }
  function place(state: string): void {
    stands = state;
    if (state === "done") lead.done = leadOf("done");
    arrow.style.translate = `${lead[state] ?? 0}px 0`;
  }
  function measure(): void {
    for (const name of ["ready", "working", "failed"]) lead[name] = leadOf(name);
    place(stands);
  }

  measure();
  // The first place is taken without a glide: the page sees it before the glide is switched on.
  void view.getComputedStyle(arrow as Element).translate;
  root.setAttribute("data-xpui-placed", "");
  const watch = new view.ResizeObserver(measure);
  watch.observe(words);
  return { place, destroy: () => watch.disconnect() };
}
