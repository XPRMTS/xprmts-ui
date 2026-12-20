import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { ariaKeys, shownName } from "./keys.ts";

export interface Choice {
  readonly label: string;
  /** What the page is told when this one is chosen. */
  readonly value: string;
  /** The keys that run it, also while the menu is shut: `Mod+Shift+L`. One without Ctrl, Cmd or Alt would be typed into the search, and an Alt one is left to the page where it typed a character. */
  readonly keys?: string;
  /** A picture of 16 by 16, drawn in lines. Give one to every command, or to none. */
  readonly icon?: Html;
  /** Other words that find it, as "dark" finds "Theme". */
  readonly words?: string;
}

export interface Command extends Choice {
  /** A second step: the choices come in the same panel, and Backspace goes back. */
  readonly then?: { readonly ask: string; readonly choices: readonly Choice[] };
}

export interface CommandGroup {
  readonly name: string;
  readonly commands: readonly Command[];
}

export interface CommandWords {
  /** On the button that opens it. Leave it out where something else on the page calls `open()`. */
  readonly opener?: string;
  /** Its name for a screen reader. */
  readonly name: string;
  /** What the search line says while it is empty. */
  readonly ask: string;
  readonly groups: readonly CommandGroup[];
  /** The values of the commands that were used last, the latest first. They come first. */
  readonly recent?: readonly string[];
  readonly recentName?: string;
}

/** The keys of a combination, each on its cap. Where `Mod` stands, the script writes Cmd on a Mac. */
export const keysTag = (spec: string, className = "xpui-key-cap"): Html =>
  html`<span class="${className}" aria-hidden="true">${spec
    .split("+")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => html`<kbd ${attributes({ class: "xpui-key-cap__key", ...(part.toLowerCase() === "mod" && { "data-xpui-mod": "" }) })}>${shownName(part)}</kbd>`)}</span>`;

const chevron = html`<svg class="xpui-command-menu__more" viewBox="0 0 12 12" aria-hidden="true"><path d="M4.2 2.2 7.8 6 4.2 9.8"/></svg>`;

function optionTag({ label, value, keys, icon, words }: Choice, group: string, step?: string, ask?: string): Html {
  const tag = attributes({
    class: "xpui-command-menu__option",
    role: "option",
    "aria-selected": "false",
    "data-xpui-value": value,
    "data-xpui-group": group,
    ...(step !== undefined && { "data-xpui-in": step }),
    ...(ask !== undefined && { "data-xpui-ask": ask }),
    ...(words !== undefined && { "data-xpui-words": words }),
    ...(keys !== undefined && { "data-xpui-keys": keys, "aria-keyshortcuts": ariaKeys(keys) }),
  });
  const end = ask !== undefined ? chevron : keys !== undefined ? keysTag(keys, "xpui-key-cap xpui-command-menu__keys") : "";
  return html`<div ${tag}><span class="xpui-command-menu__row">${icon ?? ""}<span class="xpui-command-menu__label">${label}</span>${end}</span></div>`;
}

/**
 * A command menu inside another piece, or on its own with the page's `root`. `stands` is open from the start, in a place of its
 * own. `command` is for a page without JavaScript: there the browser itself opens it over the page.
 */
export function commandMenuTag(root: Html, { opener, name, ask, groups, recent = [], recentName = "Recent", id = "xpui-command-menu", stands = false }: CommandWords & { readonly id?: string; readonly stands?: boolean }): Html {
  const panel = attributes({ class: "xpui-command-menu__window", id, "aria-label": name, ...(stands && { open: "" }) });
  const field = attributes({
    class: "xpui-command-menu__field",
    id: `${id}-field`,
    role: "combobox",
    "aria-expanded": "true",
    "aria-controls": `${id}-list`,
    "aria-autocomplete": "list",
    "aria-label": name,
    placeholder: ask,
    autocomplete: "off",
    autocapitalize: "off",
    spellcheck: "false",
    enterkeyhint: "go",
    ...(!stands && { autofocus: "" }),
  });
  return html`<div ${root} ${recent.length > 0 ? attributes({ "data-xpui-recent": recent.join(" ") }) : ""}>${
    opener === undefined
      ? ""
      : buttonMarkup({
          label: html`${opener}${keysTag("Mod+K", "xpui-key-cap xpui-command-menu__shown")}`,
          kind: "quiet",
          className: "xpui-command-menu__opener",
          extra: { "aria-haspopup": "dialog", "aria-keyshortcuts": "Control+K Meta+K", command: "show-modal", commandfor: id },
        })
  }<dialog ${panel}><div class="xpui-command-menu__panel"><div class="xpui-command-menu__search"><button class="xpui-command-menu__chip" type="button" aria-label="Back to all commands" hidden><span class="xpui-command-menu__chip-text"></span></button><input ${field}></div><div class="xpui-command-menu__list" tabindex="0" role="region" aria-label="Command results"><span class="xpui-command-menu__mark" aria-hidden="true"></span><div class="xpui-command-menu__content"><div class="xpui-command-menu__rows" role="listbox" id="${id}-list" aria-label="${name}" data-xpui-recent-name="${recentName}">${groups.map(
    ({ name: group, commands }, i) =>
      html`<div class="xpui-command-menu__group" role="group" aria-labelledby="${id}-g${i}"><div class="xpui-command-menu__name" id="${id}-g${i}">${group}</div>${commands.map((command) => optionTag(command, group, undefined, command.then?.ask))}</div>`,
  )}<div hidden>${groups.flatMap(({ commands }) => commands.flatMap((command) => (command.then?.choices ?? []).map((choice) => optionTag(choice, command.label, command.value))))}</div></div><p class="xpui-command-menu__none" hidden><span class="xpui-command-menu__none-words" data-xpui-says="Nothing matches">Nothing matches</span>${buttonMarkup({
    label: "Clear search",
    kind: "quiet",
    size: "small",
    className: "xpui-command-menu__clear",
    extra: { type: "button" },
  })}</p></div></div><div class="xpui-command-menu__foot" aria-hidden="true"><span class="xpui-command-menu__hint">${keysTag("Enter")} Run</span><span class="xpui-command-menu__hint xpui-command-menu__hint-move">${keysTag("↑+↓")} Move</span><span class="xpui-command-menu__hint xpui-command-menu__hint-back">${keysTag("⌫")} Back</span><span class="xpui-command-menu__hint xpui-command-menu__hint-close">${keysTag("Esc")} Close</span></div><p class="xpui-command-menu__said" role="status" data-xpui-none="No commands found" data-xpui-one="1 command" data-xpui-many="{n} commands"></p></div></dialog></div>`;
}
