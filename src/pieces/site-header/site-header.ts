import { holdPage } from "../../behaviours/behind.ts";
import { createMount } from "../../core/runtime/index.ts";
import { mountButtons } from "../button/inside.ts";
import { mountNavigation } from "../navigation-menu/inside.ts";

export const defaults = {};

/** The menu is the browser's own dialog: the focus stays in it, Escape closes it, and the focus goes back to the button. */
export const mount = createMount(defaults, ({ root, signal, motion }) => {
  const menu = root.querySelector<HTMLDialogElement>(".xpui-site-header__menu")!;
  const opener = root.querySelector<HTMLElement>(".xpui-site-header__open")!;
  const view = root.ownerDocument.defaultView!;
  const navigations = mountNavigation(root, signal);
  mountButtons(root, signal);
  let letGo: (() => void) | undefined; // of the page behind the open menu, which stands still meanwhile

  // Use the page's own section names. Short menus and long catalogues keep the plain list.
  const links = root.querySelector<HTMLElement>(".xpui-site-header__links");
  const groups = [...root.querySelectorAll<HTMLElement>(".xpui-site-header__group")];
  const sections = groups.filter((group) => group.querySelector(".xpui-site-header__title"));
  let showCurrent: (() => void) | undefined;
  if (links && sections.length >= 2 && sections.length <= 4) {
    const chooser = root.ownerDocument.createElement("div");
    chooser.className = "xpui-site-header__sections";
    chooser.setAttribute("role", "group");
    chooser.setAttribute("aria-label", "Menu sections");
    function show(index: number): void {
      sections.forEach((group, i) => {
        group.inert = i !== index;
        controls[i]!.setAttribute("aria-pressed", String(i === index));
      });
    }
    const controls = sections.map((section, i) => {
      const button = root.ownerDocument.createElement("button");
      button.setAttribute("type", "button");
      button.textContent = section.querySelector(".xpui-site-header__title")!.textContent;
      button.addEventListener("click", () => show(i), { signal });
      chooser.append(button);
      return button;
    });
    if (groups[0] === sections[0]) links.prepend(chooser);
    else groups[0]!.after(chooser);
    links.setAttribute("data-xpui-sections", "");
    showCurrent = () => show(Math.max(0, sections.findIndex((section) => section.querySelector("[aria-current]"))));
    showCurrent();
    signal.addEventListener("abort", () => {
      chooser.remove();
      links.removeAttribute("data-xpui-sections");
      sections.forEach((section) => { section.inert = false; });
    });
  }

  /** It lies exactly over the header, wherever that stands in the window and however wide it is. */
  function place(): void {
    const { top, left, width } = root.getBoundingClientRect();
    const room = Math.max(0, view.innerHeight - Math.min(580, view.innerHeight - 8));
    for (const [name, value] of Object.entries({ top: Math.max(0, Math.min(top, room)), return: top - Math.max(0, Math.min(top, room)), left: Math.max(0, left), width })) menu.style.setProperty(`--xpui-site-header-${name}`, `${value}px`);
  }
  // Keep the native backdrop, focus trap and scroll lock until the last frame.
  // A second open invalidates the pending close, even when a transition cancels.
  const closing = "data-xpui-closing";
  let revision = 0;
  function finish(): void {
    revision++;
    if (menu.open) menu.close();
    menu.removeAttribute(closing);
    letGo?.();
    letGo = undefined;
  }
  function open(): void {
    revision++;
    menu.removeAttribute(closing);
    if (menu.open) return;
    showCurrent?.();
    place();
    letGo = holdPage(menu);
    menu.showModal();
    menu.scrollTop = 0;
  }
  function close(): void {
    if (!menu.open || menu.hasAttribute(closing)) return;
    if (motion.reduced || !menu.getAnimations) return finish();
    const id = ++revision;
    menu.setAttribute(closing, "");
    const exits = menu.getAnimations().filter((animation) =>
      "transitionProperty" in animation && (animation.transitionProperty === "max-height" || animation.transitionProperty === "box-shadow" || animation.transitionProperty === "opacity" || animation.transitionProperty === "translate"),
    );
    if (!exits.length) return finish();
    void Promise.allSettled(exits.map((animation) => animation.finished)).then(() => {
      if (id === revision) finish();
    });
  }
  menu.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  }, { signal });
  motion.onChange((reduced) => {
    if (reduced && menu.hasAttribute(closing)) finish();
  });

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
    if (menu.hasAttribute(closing)) {
      if ((target as Element).closest(".xpui-site-header__close")) open();
      return;
    }
    if (target === menu || (target as Element).closest("a, .xpui-button")) close();
  }, { signal });
  // turned on its side, a phone may have room for the row again. The button is gone then, and the focus goes to the name
  function follow(): void {
    if (!menu.open) return;
    if (opener.offsetWidth > 0) return place();
    finish();
    root.querySelector<HTMLElement>(".xpui-site-header__name")!.focus();
  }
  const width = new ResizeObserver(follow);
  width.observe(root);
  view.addEventListener("resize", follow, { signal });
  signal.addEventListener("abort", () => {
    width.disconnect();
    finish();
  });
  return { open, close };
});
