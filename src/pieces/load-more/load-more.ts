import { createMount } from "../../core/runtime/index.ts";
import { mount as mountButton } from "../button/button.ts";

/** On the root, bubbling, each time the button is pressed and takes the press: it is not working and not at the end. A click on a row or on the count is not one. */
export const ASK = "xpui-load-more-ask";

export const defaults = {
  /** How many there are all in all. */
  total: 40,
};

const number = (value: number): string => value.toLocaleString("en-US");
/** Where you are, in words. Everything shown ends it. */
export const countWords = (shown: number, total: number): string => (shown >= total ? `All ${number(total)} shown` : `Showing ${number(shown)} of ${number(total)}`);
export const shareOf = (shown: number, total: number): number => Number(Math.min(1, shown / Math.max(1, total)).toFixed(4));

/**
 * The page owns the rows: it adds them to the list, then says `done()`. The piece counts what is there, lets the new rows come
 * in, and rests the button once everything is shown. The button keeps the focus all the way, and nothing scrolls.
 */
export const mount = createMount(defaults, ({ root, options, signal }) => {
  const part = (name: string): HTMLElement => root.querySelector<HTMLElement>(`.xpui-load-more__${name}`)!;
  const [list, count, meter, button] = ["list", "count", "meter", "button"].map(part) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  /** Not there once everything is shown. */
  const link = root.querySelector<HTMLElement>(".xpui-load-more__next");
  const shows = mountButton(button);
  const [wrote, wroteShare] = [count.textContent, meter.style.getPropertyValue("--xpui-load-more-share")];
  /** Everything before this one was there already. */
  let seen = list.children.length;

  const rows = (): Element[] => Array.from(list.children);
  /** Whatever the page says it is, it has the last word on what is shown. */
  const all = (): number => Math.max(rows().length, Math.floor(options.total) || 0);
  function sync(said = ""): void {
    const text = said ? `${said} ${countWords(rows().length, all())}` : countWords(rows().length, all());
    if (count.textContent !== text) count.textContent = text;
    meter.style.setProperty("--xpui-load-more-share", String(shareOf(rows().length, all())));
    shows.setResting(rows().length >= all());
  }
  // after the button's own guard: while it works or rests the press never gets here
  button.addEventListener("click", () => void root.dispatchEvent(new CustomEvent(ASK, { bubbles: true })), { signal });
  link?.toggleAttribute("hidden", true);
  button.toggleAttribute("hidden", false);
  sync();
  signal.addEventListener("abort", () => {
    shows.destroy();
    link?.toggleAttribute("hidden", false);
    button.toggleAttribute("hidden", true);
    count.textContent = wrote;
    meter.style.setProperty("--xpui-load-more-share", wroteShare);
    for (const row of rows()) row.removeAttribute("data-xpui-new");
  });

  return {
    /** The page has begun to fetch. Say how far it is when you know. */
    setWorking(on: boolean, known?: number): void {
      shows.setWorking(on, known);
      if (on) sync();
    },
    /** The rows are in the list. The new ones come in, the count follows, and at the end the button rests. */
    done(): void {
      shows.setWorking(false);
      const fresh = rows().slice(seen) as HTMLElement[];
      const heights = fresh.map((row) => row.offsetHeight); // all read before any is written
      fresh.forEach((row, i) => {
        row.style.setProperty("--xpui-load-more-i", String(Math.min(i, 12)));
        row.style.setProperty("--xpui-load-more-h", `${heights[i]}px`);
        row.setAttribute("data-xpui-new", "");
      });
      seen = rows().length;
      sync();
    },
    /** It did not work. Nothing was added, and "Try again" asks for it once more. */
    fail(): void {
      shows.fail();
      sync("Could not load more.");
    },
    /** As if nothing had been asked: the rows are the page's, so it counts what is there now. */
    reset(): void {
      shows.reset();
      for (const row of rows()) row.removeAttribute("data-xpui-new");
      seen = rows().length;
      sync();
    },
  };
});
