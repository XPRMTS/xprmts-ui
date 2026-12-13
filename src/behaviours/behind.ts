/**
 * On the html element while a dialog stands over the page: "" or, where the page has a scrollbar, "gutter". The piece's stylesheet
 * holds the page still by it. A `:has()` on html would say the same without a script, but then the browser asks the whole page again
 * at every small change anywhere in it, sixty times a second while something moves.
 */
export const BEHIND_ATTRIBUTE = "data-xpui-behind";

/** Every script on a page brings its own copy of this file, and a page can have two dialogs over it: they count together. */
const KEY = Symbol.for("xpui.behind");

/**
 * Call it just before `showModal()`, while the page still has its scrollbar. The page keeps that bar's room and does not jump.
 * Returns what lets go, to be called as the dialog closes. If nobody calls it, because the page itself closed the dialog or took it
 * away, it lets go by itself before the next frame.
 */
export function holdPage(panel: HTMLDialogElement): () => void {
  const page = panel.ownerDocument;
  const view = page.defaultView!;
  const html = page.documentElement;
  const shared = page as Document & { [KEY]?: Map<object, boolean> };
  const held = (shared[KEY] ??= new Map());
  const own = {};
  const show = (): void => {
    if (held.size === 0) html.removeAttribute(BEHIND_ATTRIBUTE);
    else html.setAttribute(BEHIND_ATTRIBUTE, [...held.values()].includes(true) ? "gutter" : "");
  };
  const letGo = (): void => {
    gone.disconnect();
    if (held.delete(own)) show();
  };
  const gone = new view.MutationObserver(() => void (panel.matches(":modal") || letGo()));
  gone.observe(panel, { attributeFilter: ["open"] });
  gone.observe(page, { childList: true, subtree: true });
  held.set(own, view.innerWidth > html.clientWidth);
  show();
  return letGo;
}
