import { attributes, html, type Html } from "../../core/index.ts";

export interface ButtonMarkup {
  /** Words, or words and an icon. */
  readonly label: string | Html;
  /** "main" is the accent fill: one to a view. */
  readonly kind?: "main" | "quiet" | "bare";
  readonly size?: "small" | "medium" | "large";
  readonly state?: "ready" | "working" | "disabled";
  /** What it says while it works. Left out, the label stays. */
  readonly working?: string | Html;
  /** A class of the piece around it, such as `xpui-dialog__close`. */
  readonly className?: string;
  /** Anything else for the tag: `type`, `name`, `aria-controls`. */
  readonly extra?: Readonly<Record<string, string>>;
}

/**
 * A button inside another piece. It carries no `data-xpui`, so no script on the page mounts it by itself: the piece around
 * it does, with `mount` from button.ts, and takes it down again.
 */
export function buttonMarkup({ kind = "main", size = "medium", className, ...rest }: ButtonMarkup): Html {
  const root = attributes({
    class: className === undefined ? "xpui-button" : `xpui-button ${className}`,
    ...(kind !== "main" && { "data-xpui-kind": kind }),
    ...(size !== "medium" && { "data-xpui-size": size }),
  });
  return buttonTag(root, rest);
}

export function buttonTag(root: Html, { label, working, state = "ready", extra }: Omit<ButtonMarkup, "kind" | "size" | "className">): Html {
  const tag = attributes({
    type: "button",
    ...(state === "disabled" && { disabled: "" }),
    ...(state === "working" && { "aria-busy": "true", "aria-disabled": "true" }),
    ...extra,
  });
  const words = working === undefined ? "" : html`<span class="xpui-button__working">${working}</span>`;
  return html`<button ${root} ${tag}>${words}<span class="xpui-button__label">${label}</span></button>`;
}
