import { announce, prepareAnnounce } from "../../behaviours/announce.ts";
import { onReturn } from "../../behaviours/form-reset.ts";
import { createMount } from "../../core/runtime/index.ts";
import { mountButtons } from "../button/inside.ts";
import { mountFields } from "../form-field/inside.ts";

export const defaults = {};
export const CHANGE = "xpui-filter-toolbar-change";

export const countWords = (count: number): string => (count === 0 ? "No results" : count === 1 ? "1 result" : `${count} results`);

interface Quiet {
  /** `say: false` for a change nobody asked for: a screen reader hears nothing. */
  readonly say?: boolean;
}

/**
 * Our selects over a list. Each item says what it is in `data-xpui-<select name>`, and stays while it matches every filter that
 * is on. A filter is on while its select shows anything but its first line, "Any ...".
 */
export const mount = createMount(defaults, ({ root, signal }) => {
  prepareAnnounce({ root, signal });
  mountFields(root, signal);
  mountButtons(root, signal);
  const selects = Array.from(root.querySelectorAll<HTMLSelectElement>(".xpui-form-field__control"));
  const items = Array.from(root.querySelectorAll<HTMLElement>(".xpui-filter-toolbar__item"));
  const count = root.querySelector<HTMLElement>(".xpui-filter-toolbar__count")!;
  const clear = root.querySelector<HTMLElement>(".xpui-filter-toolbar__clear")!;
  const writtenCount = count.textContent;
  const wasOff = clear.hasAttribute("disabled");

  const optionsOf = (select: HTMLSelectElement): string[] => Array.from(select.querySelectorAll<HTMLOptionElement>(".xpui-select__option"), (option) => option.value);
  const on = (): HTMLSelectElement[] => selects.filter((select) => select.value !== optionsOf(select)[0]);
  const nameOf = (select: HTMLSelectElement): string | null => select.getAttribute("name");
  const filterOf = (select: HTMLSelectElement): Element => select.closest(".xpui-filter-toolbar__filter")!;

  /** Puts the list, the gels and the count as the selects say. Returns how many are left. */
  function show(): number {
    const picked = on();
    let left = 0;
    for (const item of items) {
      const fits = picked.every((select) => item.getAttribute(`data-xpui-${nameOf(select)}`) === select.value);
      item.toggleAttribute("data-xpui-out", !fits);
      left += fits ? 1 : 0;
    }
    for (const select of selects) filterOf(select).toggleAttribute("data-xpui-on", picked.includes(select));
    clear.toggleAttribute("disabled", picked.length === 0);
    count.textContent = countWords(left);
    return left;
  }
  function change({ say = true }: Quiet): void {
    const left = show();
    if (say) announce(root, countWords(left));
    root.dispatchEvent(new CustomEvent(CHANGE, { detail: { count: left, filters: Object.fromEntries(on().map((select) => [nameOf(select), select.value])) } }));
  }
  function clearAll(quiet: Quiet = {}): void {
    for (const select of selects) select.value = optionsOf(select)[0]!;
    change(quiet);
  }

  root.addEventListener("change", () => change({}), { signal });
  clear.addEventListener("click", () => {
    selects[0]!.focus(); // the button is about to be off, and a keyboard stays in the toolbar
    clearAll();
  }, { signal });
  onReturn(root, signal, show);
  show();
  signal.addEventListener("abort", () => {
    for (const select of selects) filterOf(select).removeAttribute("data-xpui-on");
    for (const item of items) item.removeAttribute("data-xpui-out");
    count.textContent = writtenCount;
    clear.toggleAttribute("disabled", wasOff);
  });

  return {
    /** Turns one filter on, by its select's name and the words of one of its lines ("Any ..." turns it off). Anything else changes nothing. */
    set(name: string, value: string, quiet: Quiet = {}): void {
      const select = selects.find((one) => nameOf(one) === name);
      if (!select || !optionsOf(select).includes(value)) return;
      select.value = value;
      change(quiet);
    },
    clear: clearAll,
  };
});
