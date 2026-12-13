import { holdPage } from "../../behaviours/behind.ts";
import { createMount } from "../../core/runtime/index.ts";
import { mountButtons } from "../button/inside.ts";
import { mountNavigation } from "../navigation-menu/inside.ts";

export const defaults = {};

/** The menu is the browser's own dialog: the focus stays in it, Escape closes it, and the focus goes back to the button. */
export const mount = createMount(defaults, ({ root, signal }) => {
  const menu = root.querySelector<HTMLDialogElement>(".xpui-site-header__menu")!;
  const opener = root.querySelector<HTMLElement>(".xpui-site-header__open")!;
  const view = root.ownerDocument.defaultView!;
  const navigations = mountNavigation(root, signal);
  mountButtons(root, signal);
  let letGo: (() => void) | undefined; // of the page behind the open menu, which stands still meanwhile

  /** It lies exactly over the header, wherever that stands in the window and however wide it is. */
  function place(): void {
    const { top, left, width } = root.getBoundingClientRect();
    for (const [name, value] of Object.entries({ top: Math.max(0, top), left: Math.max(0, left), width })) menu.style.setProperty(`--xpui-site-header-${name}`, `${value}px`);
  }
  function open(): void {
    if (menu.open) return;
    place();
    letGo = holdPage(menu); // with the room of its scrollbar: without it the header could grow wide enough to close the menu again
    menu.showModal();
  }
  const close = (): void => {
    menu.close();
    letGo?.();
  };

  /** The same page is marked in the menu and in the row, whichever of them was pressed. */
  function mark(href: string | null): void {
    for (const link of menu.querySelectorAll("a")) {
      if (link.getAttribute("href") === href && !link.matches(".xpui-site-header__name")) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
  }
  root.addEventListener("xpui-navigation-menu-here", (event) => mark((event as CustomEvent<{ href: string | null }>).detail.href), { signal });

  opener.addEventListener("click", open, { signal });
  // the name goes to the first page, which may have a link of its own
  root.addEventListener("click", (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>(".xpui-site-header__name, .xpui-site-header__menu a");
    if (!link || link.target || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    for (const navigation of navigations) navigation.setHere(link.getAttribute("href") ?? "", true);
  }, { signal });
  menu.addEventListener("click", ({ target }) => {
    // the backdrop, the close button, a link, or the one thing to do: all of them are done with the menu
    if (target === menu || (target as Element).closest("a, .xpui-button")) close();
  }, { signal });
  // turned on its side, a phone may have room for the row again. The button is gone then, and the focus goes to the name
  function follow(): void {
    if (!menu.open) return;
    if (opener.offsetWidth > 0) return place();
    close();
    root.querySelector<HTMLElement>(".xpui-site-header__name")!.focus();
  }
  const width = new ResizeObserver(follow);
  width.observe(root);
  view.addEventListener("resize", follow, { signal });
  signal.addEventListener("abort", () => {
    width.disconnect();
    close();
  });
  return { open, close };
});
