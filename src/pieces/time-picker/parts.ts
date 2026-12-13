import { DUSK, slitAt } from "./daylight.ts";
import type { Cells } from "./row.ts";
import type { TimePickerOptions } from "./time-picker.ts";

export type Parts = ReturnType<typeof createParts>;

export const NO_FIGURE = "--:--";

/**
 * Everything the script adds to the browser's own time field. The sky is drawn from daylight.ts, and is the same on a light and a dark page.
 */
export function createParts(page: Document, words: Readonly<TimePickerOptions>) {
  function make<Tag extends keyof HTMLElementTagNameMap>(
    tag: Tag,
    name: string,
    attributes: Readonly<Record<string, string>> = {},
    ...inside: readonly (Node | string)[]
  ): HTMLElementTagNameMap[Tag] {
    const element = page.createElement(tag);
    element.className = `xpui-time-picker__${name}`;
    for (const [attribute, value] of Object.entries(attributes)) element.setAttribute(attribute, value);
    element.append(...inside);
    return element;
  }
  const unheard = { "aria-hidden": "true" };

  const blades = Array.from({ length: 24 }, (_, hour) => {
    const blade = make("span", "blade");
    blade.style.setProperty("--xpui-time-picker-sky", slitAt(hour));
    return blade;
  });

  // a text field, always there: hidden until someone types, it could not take the focus at the moment they do
  const figure = make("input", "figure", {
    type: "text",
    form: "", // no part of the form around it: it is not sent, not reset, and Enter in it sends nothing
    tabindex: "-1",
    placeholder: NO_FIGURE,
    autocomplete: "off",
    autocapitalize: "off",
    spellcheck: "false",
    maxlength: "12",
    size: "1",
    enterkeyhint: "done",
  });
  const mirror = make("span", "mirror", unheard); // what is seen until someone types, and as wide as what stands in the field
  const line = make("span", "line", unheard); // under what is typed. It is thicker at the caret
  const digits = make("div", "digits", {}, mirror, figure, line);
  // each is as wide as when it is the chosen one, so the figure beside them keeps its size
  const named = [words.am, words.pm].map((word) => make("span", "word", { "data-xpui-word": word }, word));
  const [am, pm] = named.map((word) => make("button", "half", { type: "button" }, word)) as [HTMLButtonElement, HTMLButtonElement];
  const halves = make("div", "halves", {}, am, pm);
  const now = make("div", "now", {}, digits, halves);
  const asks = make("span", "asks", {}, words.hint);
  const hint = make("div", "hint", unheard, asks);

  const minutes = make("div", "minutes", unheard);
  const clear = make("button", "clear", { type: "button" }, words.clear);
  const ink = make("div", "ink", {}, now, hint, minutes, clear);

  const turning = make("span", "turning");
  const stars = make("span", "stars", {}, turning);
  const glow = make("span", "glow");
  const sun = make("span", "sun");
  const open = make("div", "open", {}, stars, glow, sun, ink);

  /** A small blade for each step, and over them the names of those that have one. */
  function divide(cells: Cells) {
    const marks = cells.names.map(() => make("span", "minute"));
    const names = cells.names.map((word, i) => {
      const name = word === undefined ? undefined : make("span", "minute-name", {}, word);
      name?.style.setProperty("left", `${((100 * i) / cells.count).toFixed(2)}%`);
      return name;
    });
    minutes.replaceChildren(...marks, make("div", "names", {}, ...names.filter((name) => name !== undefined)));
    return { marks, names };
  }
  const row = make("div", "row", {}, ...blades, open);
  row.style.setProperty("--xpui-time-picker-dusk", DUSK);
  const slider = make("div", "slider", { role: "slider" });
  const day = make("div", "day", {}, slider, row); // Tab comes to the row first, then to am, pm and Clear in it

  const tip = make("div", "tip", unheard);
  const above = make("div", "above", unheard);
  const said = make("p", "said", { role: "status" });

  return { blades, figure, mirror, line, digits, am, pm, named, halves, asks, hint, divide, minutes, stars, turning, glow, sun, open, row, slider, day, tip, above, clear, said };
}
