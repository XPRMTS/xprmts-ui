import { announce, prepareAnnounce } from "../../behaviours/announce.ts";
import { choiceInput, choiceTrack } from "../../behaviours/choice-track.ts";
import { attachScrollPlace } from "../../behaviours/scroll-place.ts";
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
export const mount = createMount(defaults, ({ root, signal, motion }) => {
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

  const list = root.querySelector<HTMLElement>(".xpui-filter-toolbar__list")!;
  const viewport = root.querySelector<HTMLElement>(".xpui-filter-toolbar__viewport");
  if (viewport) attachScrollPlace({ root, signal, motion }, list, { edge: viewport });
  const total = root.querySelector<HTMLElement>(".xpui-filter-toolbar__total");
  const empty = root.querySelector<HTMLElement>(".xpui-filter-toolbar__empty");
  const relax = root.querySelector<HTMLButtonElement>(".xpui-filter-toolbar__relax");
  const status = selects.find((select) => nameOf(select) === "status");
  const group = root.querySelector<HTMLElement>(".xpui-filter-toolbar__choices");
  const choices = Array.from(root.querySelectorAll<HTMLButtonElement>(".xpui-filter-toolbar__choice"));
  const valueOf = (button: HTMLButtonElement) => button.getAttribute("data-xpui-value")!;
  const track = group && status && choices.length ? choiceTrack(group, choices, signal) : undefined;
  if (group && status && choices.length) {
    group.removeAttribute("hidden");
    filterOf(status).setAttribute("hidden", "");
    choiceInput(group, choices, index => track?.(choices[index]), signal);
    for (const button of choices) button.addEventListener("click", () => {
      if (status.value === valueOf(button)) return;
      status.value = valueOf(button);
      change();
    }, { signal });
  }

  const matches = (item: Element, filter: HTMLSelectElement) => item.getAttribute(`data-xpui-${nameOf(filter)}`) === filter.value;
  let recovery: HTMLSelectElement | undefined;
  function show(): number {
    const picked = on();
    let left = 0;
    for (const item of items) {
      const fits = picked.every((select) => matches(item, select));
      item.toggleAttribute("data-xpui-out", !fits);
      left += fits ? 1 : 0;
    }
    list.scrollTop = 0;
    for (const select of selects) filterOf(select).toggleAttribute("data-xpui-on", picked.includes(select));
    for (const button of choices) button.setAttribute("aria-pressed", String(status?.value === valueOf(button)));
    track?.(choices.find(button => valueOf(button) === status?.value));
    clear.toggleAttribute("disabled", picked.length === 0);
    count.textContent = countWords(left);
    if (total) total.textContent = String(left);
    empty?.toggleAttribute("hidden", left !== 0);
    // Keep as many choices as possible. Prefer dropping the last filter on a tie.
    recovery = undefined;
    if (!left && relax) {
      let available = 0;
      for (const filter of picked) {
        const number = items.filter(item => picked.every(other => other === filter || matches(item, other))).length;
        if (number && number >= available) {
          recovery = filter;
          available = number;
        }
      }
      relax.textContent = recovery ? `Clear ${nameOf(recovery)} · ${countWords(available)}` : "Clear all filters";
    }
    return left;
  }
  function change({ say = true }: Quiet = {}): void {
    const left = show();
    if (say) announce(root, countWords(left));
    root.dispatchEvent(new CustomEvent(CHANGE, { detail: { count: left, filters: Object.fromEntries(on().map((select) => [nameOf(select), select.value])) } }));
  }
  function clearAll(quiet: Quiet = {}): void {
    for (const select of selects) select.value = optionsOf(select)[0]!;
    change(quiet);
  }

  root.addEventListener("change", () => change({}), { signal });
  function reset(filter?: HTMLSelectElement): void {
    const target = filter ?? selects[0]!;
    const first = optionsOf(target)[0]!;
    const focus = target === status ? choices.find(button => valueOf(button) === first) : undefined;
    (focus ?? target).focus({ preventScroll: true });
    if (!filter) return clearAll();
    filter.value = first;
    change();
  }
  clear.addEventListener("click", () => reset(), { signal });
  relax?.addEventListener("click", () => reset(recovery), { signal });
  onReturn(root, signal, show);
  show();
  signal.addEventListener("abort", () => {
    for (const select of selects) filterOf(select).removeAttribute("data-xpui-on");
    for (const item of items) item.removeAttribute("data-xpui-out");
    if (group && status) {
      group.setAttribute("hidden", "");
      filterOf(status).removeAttribute("hidden");
      for (const button of choices) button.setAttribute("aria-pressed", String(button === choices[0]));
    }
    if (total) total.textContent = String(items.length);
    empty?.setAttribute("hidden", "");
    if (relax) relax.textContent = "Clear filters";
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
