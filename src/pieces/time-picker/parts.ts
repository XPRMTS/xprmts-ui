import { hourName, type Clock } from "./clock.ts";
import { skyAt } from "./daylight.ts";
import type { Cells } from "./row.ts";
import type { TimePickerOptions } from "./time-picker.ts";

export type Parts = ReturnType<typeof createParts>;

export const NO_FIGURE = "--:--";

/** The hours that are named below the row. */
export const NAMED = [0, 6, 12, 18] as const;

/**
 * Everything the script adds to the browser's own time field. A colour that is worked out has an element of its own, with
 * `data-xpui-pair`: the field of the open place, the words on it, the ones that are not chosen, and the box under a minute.
 */
export function createParts(page: Document, words: Readonly<TimePickerOptions>, clock: Clock) {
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
  const pair = { "data-xpui-pair": "" };
  const unheard = { "aria-hidden": "true" };

  // each blade has the light of its hour in it, as it is at half past
  const lights = Array.from({ length: 24 }, (_, hour) => {
    const light = make("span", "light", pair);
    for (const ground of ["light", "dark"] as const) light.style.setProperty(`--xpui-pair-${ground}`, skyAt(hour * 60 + 30, ground));
    return light;
  });
  const blades = lights.map((light) => make("span", "blade", {}, light));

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
  const mirror = make("span", "mirror", unheard); // as wide as what stands in the field
  const digits = make("div", "digits", pair, mirror, figure);
  // each is as wide as when it is the chosen one, so the figure beside them keeps its size
  const named = [words.am, words.pm].map((word) => make("span", "word", { "data-xpui-word": word }, word));
  const [am, pm] = named.map((word) => make("button", "half", { type: "button" }, word)) as [HTMLButtonElement, HTMLButtonElement];
  const halves = make("div", "halves", pair, am, pm);
  const asks = make("span", "asks", {}, words.hint);
  const hint = make("div", "hint", unheard, asks);

  const all = make("div", "all", pair);
  const one = make("div", "one", pair);
  const minutes = make("div", "minutes", unheard, one, all);
  /** The box is cut to the chosen minute and moves under the words, so it never cuts one. Among finer steps it is their marks in full. Gives the words. */
  function divide(cells: Cells): HTMLElement[] {
    const quiet = cells.names.map((word) => make("span", "minute", {}, ...(word === undefined ? [] : [make("span", "name-below", {}, word)])));
    all.replaceChildren(...quiet);
    one.replaceChildren(...(cells.isNamed ? [] : cells.names.map(() => make("span", "minute"))));
    minutes.hidden = cells.count === 0;
    minutes.toggleAttribute("data-xpui-named", cells.isNamed);
    return quiet;
  }

  const ink = make("div", "ink", pair, digits, halves, hint, minutes);
  const open = make("div", "open", pair, ink);
  const row = make("div", "row", {}, ...blades, open);
  const slider = make("div", "slider", { role: "slider" });
  const day = make("div", "day", {}, slider, row); // Tab comes to the row first, then to am and pm in it

  const marks = NAMED.map((hour) => make("span", "mark", {}, hourName(hour, clock)));
  const tip = make("span", "tip");
  const scale = make("div", "scale", unheard, ...marks, tip);
  const above = make("div", "above", unheard);
  const clear = make("button", "clear", { type: "button" }, words.clear);
  const said = make("p", "said", { role: "status" });

  return { blades, lights, figure, mirror, digits, am, pm, named, halves, asks, hint, divide, all, one, ink, open, row, slider, day, marks, tip, scale, above, clear, said };
}
