import { attributes, html, type Html } from "../../core/index.ts";

export interface Choice {
  readonly name: string;
  /** What a form sends. Without it, the name in small letters. */
  readonly value?: string;
  readonly disabled?: boolean;
}

export interface SegmentedSwitchMarkup {
  /** What is being set, for a screen reader: "View". */
  readonly label: string;
  /** Two to four, with words people know before they choose. */
  readonly choices: readonly (string | Choice)[];
  /** The name a form sends it under. Two copies may have the same: the script tells them apart. */
  readonly name?: string;
  /** Which one is chosen, from 0. */
  readonly index?: number;
  readonly disabled?: boolean;
  readonly size?: "small" | "medium";
  /** As wide as the place it is in, in equal parts. */
  readonly fills?: boolean;
  /** CSS class supplied by the parent component. */
  readonly className?: string;
}

/** A switch inside another piece. It has no `data-xpui`: the piece around it mounts it, with `mountSegmentedSwitches` from inside.ts. */
export function segmentedSwitchMarkup({ className, size = "medium", fills = false, ...words }: SegmentedSwitchMarkup): Html {
  const root = attributes({
    class: className === undefined ? "xpui-segmented-switch" : `xpui-segmented-switch ${className}`,
    ...(size !== "medium" && { "data-xpui-size": size }),
    ...(fills && { "data-xpui-fills": "true" }),
  });
  return segmentedSwitchTag(root, words);
}

/** Native radio buttons: they can be used, sent and put back without JavaScript. */
export function segmentedSwitchTag(root: Html, { label, choices, name = "choice", index = 0, disabled = false }: Omit<SegmentedSwitchMarkup, "className" | "size" | "fills">): Html {
  return html`<div ${root} role="radiogroup" aria-label="${label}">${choices.map((given, i) => {
    const choice = typeof given === "string" ? { name: given } : given;
    const input = attributes({
      class: "xpui-segmented-switch__input",
      type: "radio",
      name,
      value: choice.value ?? choice.name.toLowerCase(),
      ...(i === index && { checked: "" }),
      ...((disabled || choice.disabled) && { disabled: "" }),
    });
    return html`<label class="xpui-segmented-switch__part"><input ${input}><span class="xpui-segmented-switch__name">${choice.name}</span></label>`;
  })}</div>`;
}
