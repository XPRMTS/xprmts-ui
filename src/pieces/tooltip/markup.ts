import { attributes, html, type Html } from "../../core/index.ts";

export interface Tool {
  /** What it does, in a word or three. With an icon it stands only in the plate, and is the tool's name for a screen reader. */
  readonly label: string;
  /** For the page, which hears the click: it stands in `data-xpui-value`. */
  readonly value: string;
  /** A picture of 18 by 18, drawn in lines. */
  readonly icon?: Html;
  /** For a tool with its word on it: what the plate says about it. Nothing that people have to know. */
  readonly more?: string;
  /** One key that presses it, such as `D` or `Delete`. `shown` is how it stands in the plate. */
  readonly key?: { readonly press: string; readonly shown: string };
}

export interface TooltipWords {
  /** What the tools are for, for a screen reader: "Brand guide.pdf". */
  readonly name: string;
  readonly tools: readonly Tool[];
}

export interface TooltipMarkup extends TooltipWords {
  /** The plate's id. Two copies may have the same one: the script tells them apart. */
  readonly id?: string;
  readonly side?: "above" | "below";
  /** The name of the second tool is there from the start, in a place of its own. */
  readonly stands?: boolean;
  /** CSS class supplied by the parent component. */
  readonly className?: string;
}

/** A row of tools inside another piece. It has no `data-xpui`: the piece around it mounts it, with `mountTooltips` from inside.ts. */
export function tooltipMarkup({ className, side = "above", stands = false, ...words }: TooltipMarkup): Html {
  const root = attributes({
    class: className === undefined ? "xpui-tooltip" : `xpui-tooltip ${className}`,
    ...(side !== "above" && { "data-xpui-side": side }),
    ...(stands && { "data-xpui-stands": "true" }),
  });
  return tooltipTag(root, { ...words, ...(stands && { at: side }) });
}

/** Which tool is named in the markup, where one is. The stylesheet has the place for this one. */
const SECOND = 1;

const says = ({ label, more }: Tool): string => more ?? label;

/** `title` is for a page without JavaScript. The script takes it away, and shows the plate instead. With `at` one stands on that side. */
export function tooltipTag(root: Html, { name, tools, id = "xpui-tooltip", at }: TooltipWords & { readonly id?: string; readonly at?: "above" | "below" }): Html {
  const first = at && tools[SECOND];
  const tag = (tool: Tool): Html =>
    attributes({
      class: "xpui-tooltip__tool",
      type: "button",
      "data-xpui-value": tool.value,
      ...(tool.icon && { "aria-label": tool.label }),
      ...((tool.icon || tool.more) && { title: says(tool) }),
      ...(tool.key && { "aria-keyshortcuts": tool.key.press, "data-xpui-key": tool.key.shown }),
      ...(tool === first && { "data-xpui-named": "" }),
    });
  const row = attributes({ role: "group", "aria-label": name, ...(at && { "data-xpui-at": at }) });
  const plate = attributes({ class: "xpui-tooltip__plate", id, role: "tooltip", ...(!at && { popover: "manual" }) });
  return html`<div ${root} ${row}>${tools.map((tool) => html`<button ${tag(tool)}>${tool.icon ?? tool.label}</button>`)}<span ${plate}><span class="xpui-tooltip__body"><span class="xpui-tooltip__word">${first ? says(first) : ""}</span><kbd class="xpui-tooltip__key" aria-hidden="true">${first?.key?.shown ?? ""}</kbd></span></span></div>`;
}
