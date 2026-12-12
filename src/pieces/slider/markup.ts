import { attributes, html, type Html } from "../../core/index.ts";
import { decimalsOf, longest, sayIn } from "./say.ts";

export interface Slider {
  readonly name: string | Html;
  readonly value: number;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  /** Behind the number, with its space if it has one: "%", " days". */
  readonly unit?: string;
  /** The same for exactly one: " day". */
  readonly one?: string;
  /** In front of the number: "$". */
  readonly before?: string;
  /** The name a form sends. */
  readonly field?: string;
  readonly disabled?: boolean;
  /** How the page writes its numbers, as in its own `lang`. */
  readonly language?: string;
  /** Anything else for the input: `id`, `form`, `aria-describedby`. */
  readonly extra?: Readonly<Record<string, string>>;
}

/** A slider inside another piece. It carries no `data-xpui`, so no script on the page mounts it by itself. */
export const sliderMarkup = ({ className, size, ...one }: Slider & { readonly className?: string; readonly size?: "normal" | "slim" }): Html =>
  sliderTag(attributes({ class: className === undefined ? "xpui-slider" : `xpui-slider ${className}`, ...(size === "slim" && { "data-xpui-size": size }) }), one);

const part = (name: string, more: Readonly<Record<string, string>> = {}): Html => html`<span class="${`xpui-slider__${name}`}" ${attributes(more)}></span>`;

/** `root` already says the size, as a piece's own root does. */
export function sliderTag(root: Html, { name, value, min = 0, max = 100, step = 1, unit = "", one = "", before = "", field, disabled, language = "en", extra }: Slider): Html {
  const says = attributes({ ...(unit && { "data-xpui-unit": unit }), ...(one && { "data-xpui-one": one }), ...(before && { "data-xpui-before": before }) });
  const say = sayIn({ unit, one, before }, { step: String(step), min: String(min) }, language);
  // on a step, as the browser will put it
  const steps = Math.min(Math.floor((max - min) / step + 1e-9), Math.max(0, Math.round((value - min) / step)));
  const now = Number((min + Math.max(0, steps) * step).toFixed(Math.max(decimalsOf(min), decimalsOf(step))));
  const input = attributes({
    class: "xpui-slider__input",
    type: "range",
    ...(field !== undefined && { name: field }),
    min: String(min),
    max: String(max),
    step: String(step),
    value: String(now),
    ...(disabled && { disabled: "" }),
    ...extra,
  });
  const at = max > min ? Number(((now - min) / (max - min)).toFixed(4)) : 0;
  return html`<div ${root} ${says}>
  <label class="xpui-slider__field">
    <span class="xpui-slider__words"><span class="xpui-slider__name">${name}</span> <span class="xpui-slider__value" aria-hidden="true"><span class="xpui-slider__now">${say.full(now)}</span><span class="xpui-slider__widest">${longest(say.full, min, max)}</span></span></span>
    <span class="xpui-slider__bar"><input ${input}><span class="xpui-slider__drawing" style="--xpui-slider-at: ${at}" aria-hidden="true"><span class="xpui-slider__track">${part("taken", { "data-xpui-pair": "" })}${part("added", { "data-xpui-pair": "" })}${part("full")}</span><span class="xpui-slider__room"><span class="xpui-slider__handle"><span class="xpui-slider__number">${say.short(now)}</span></span></span></span></span>
  </label>
</div>`;
}
