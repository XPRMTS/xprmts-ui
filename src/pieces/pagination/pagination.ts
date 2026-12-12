import { createMount } from "../../core/runtime/index.ts";
import { figures, nearest } from "./figures.ts";

export interface PaginationOptions {
  /** The page it starts on. */
  page: number;
  pages: number;
  /** Writes 7 of 24 as 07. */
  zeros: boolean;
}

export const defaults: PaginationOptions = { page: 7, pages: 24, zeros: true };

/** Steps with two buttons, or goes straight to the number that is typed. Every change is announced and sent to the page. */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const { zeros } = options;
  const pages = Math.max(1, Math.floor(options.pages));
  const start = nearest(String(options.page), pages, 1);
  const find = <Part extends HTMLElement>(name: string): Part => root.querySelector<Part>(`.xpui-pagination__${name}`)!;
  const field = find<HTMLInputElement>("page");
  const said = find("said");
  const back = root.querySelector<HTMLButtonElement>('button[value="-1"]')!;
  const on = root.querySelector<HTMLButtonElement>('button[value="1"]')!;
  let page = start;
  let roll: HTMLElement | undefined;

  function show(): void {
    field.value = figures(page, pages, zeros);
    // not `disabled`: the button that brought you to the end keeps the focus
    back.setAttribute("aria-disabled", String(page === 1));
    on.setAttribute("aria-disabled", String(page === pages));
  }

  function settle(): void {
    roll?.remove();
    roll = undefined;
    field.removeAttribute("data-xpui-rolling");
  }

  /** Lays the new figures over the field, and lets the ones that differ roll in from the side they come from. */
  function rollFrom(old: string, isBack: boolean): void {
    settle();
    const make = (name: string): HTMLElement => {
      const element = root.ownerDocument.createElement("span");
      element.className = `xpui-pagination__${name}`;
      return element;
    };
    const now = make("roll");
    now.ariaHidden = "true";
    now.toggleAttribute("data-xpui-back", isBack);
    const before = old.padStart(field.value.length);
    now.append(
      ...[...field.value].map((text, i, all) => {
        const figure = make("figure");
        figure.textContent = text;
        if (text !== before[i]) figure.setAttribute("data-xpui-old", before[i]!);
        figure.style.setProperty("--xpui-pagination-i", String(all.length - 1 - i));
        return figure;
      }),
    );
    roll = now;
    field.setAttribute("data-xpui-rolling", "");
    field.after(now);
    void Promise.allSettled(now.getAnimations({ subtree: true }).map(({ finished }) => finished)).then(() => {
      if (roll === now) settle();
    });
  }

  function go(to: number): void {
    const next = nearest(String(to), pages, page);
    const [old, before] = [page, figures(page, pages, zeros)];
    page = next;
    show();
    if (next === old) return;
    if (!motion.reduced) rollFrom(before, next < old);
    said.textContent = `Page ${page} of ${pages}`;
    root.dispatchEvent(new CustomEvent("xpui-pagination-change", { bubbles: true, detail: { page, pages } }));
  }

  const take = (): void => go(nearest(field.value, pages, page));

  root.addEventListener("submit", (event) => {
    event.preventDefault();
    const { submitter } = event as SubmitEvent;
    if (submitter === back) go(page - 1);
    else if (submitter === on) go(page + 1);
    else {
      take();
      field.select();
    }
  }, { signal });
  root.addEventListener("reset", (event) => {
    event.preventDefault();
    go(start);
  }, { signal });
  field.addEventListener("change", take, { signal });
  field.addEventListener("focus", () => field.select(), { signal });
  field.addEventListener("input", settle, { signal });
  field.addEventListener("keydown", (event) => {
    const step = { ArrowUp: 1, ArrowDown: -1 }[event.key];
    if (step !== undefined) {
      event.preventDefault();
      go(nearest(field.value, pages, page) + step);
      field.select(); // so that what is typed next takes its place
    } else if (event.key === "Escape") show();
  }, { signal });

  signal.addEventListener("abort", settle);
  show();
  return { go };
});
