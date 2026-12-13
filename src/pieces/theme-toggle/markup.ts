import { html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { themes, type Theme } from "./themes.ts";

export type ThemeWords = Readonly<Record<Theme, string>>;

/** The inside of the piece. `name` is what a screen reader hears before the word. */
export function themeInside({ name = "Theme", words = { light: "Light", system: "System", dark: "Dark" } }: { readonly name?: string; readonly words?: ThemeWords } = {}): Html {
  const label = html`<svg class="xpui-theme-toggle__sign" viewBox="0 0 16 16" aria-hidden="true"><path class="xpui-theme-toggle__all" d="M8 1.25A6.75 6.75 0 0 1 8 14.75A6.75 6.75 0 0 1 8 1.25"/><path class="xpui-theme-toggle__lit" d="M8 1.25A6.75 6.75 0 0 1 8 14.75Z"/><path class="xpui-theme-toggle__rays"/></svg><span class="xpui-theme-toggle__name">${name}: <span class="xpui-theme-toggle__said" aria-live="polite">${words.system}</span></span> <span class="xpui-theme-toggle__dial" aria-hidden="true"><span class="xpui-theme-toggle__words">${themes.map((theme) => html`<span class="xpui-theme-toggle__word">${words[theme]}</span> `)}</span></span>`;
  return buttonMarkup({ label, kind: "quiet", className: "xpui-theme-toggle__button" });
}
