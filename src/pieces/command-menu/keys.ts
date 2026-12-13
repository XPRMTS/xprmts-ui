/** A key and the keys that are held with it: `Mod+Shift+L`. `Mod` is Ctrl, or Cmd on a Mac. */
export interface Chord {
  readonly key: string;
  readonly ctrl: boolean;
  readonly meta: boolean;
  readonly alt: boolean;
  readonly shift: boolean;
  readonly mod: boolean;
}

const KEYS: Readonly<Record<string, string>> = { esc: "escape", space: " ", up: "arrowup", down: "arrowdown", left: "arrowleft", right: "arrowright", del: "delete", return: "enter" };

const partsOf = (spec: string): string[] =>
  spec
    .split("+")
    .map((part) => part.trim())
    .filter(Boolean);

export function readChord(spec: string): Chord | undefined {
  const parts = partsOf(spec).map((part) => part.toLowerCase());
  const key = parts.pop();
  if (key === undefined) return undefined;
  const has = (...names: string[]): boolean => parts.some((part) => names.includes(part));
  return { key: KEYS[key] ?? key, ctrl: has("ctrl", "control"), meta: has("cmd", "meta"), alt: has("alt", "option"), shift: has("shift"), mod: has("mod") };
}

/** One that has no key held with it would be typed into the search. */
export const hasModifier = ({ ctrl, meta, alt, mod }: Chord): boolean => ctrl || meta || alt || mod;

/** The key that was pressed, by its place on the keyboard where it is a letter or a digit: Alt on a Mac changes the letter. */
export function keyOf({ key, code }: Pick<KeyboardEvent, "key" | "code">): string {
  const place = code ?? "";
  if (/^Key[A-Z]$/.test(place)) return place.slice(3).toLowerCase();
  if (/^Digit\d$/.test(place)) return place.slice(5);
  return key.toLowerCase();
}

/**
 * With Alt held, a press that made a character other than the chord's key is that character: Option+L is "@" on a German Mac,
 * Option+N a dead tilde on a US one, AltGr+Q an "@" too. Typing it is not asking for a command. Where Alt leaves the letter as it
 * is, it is the chord. With Cmd held the key is told from the place, as it is for every other chord.
 */
const typesText = ({ key, altKey, metaKey }: KeyboardEvent, chord: Chord): boolean =>
  altKey && !metaKey && (key === "Dead" || (key.length === 1 && key.toLowerCase() !== chord.key));

export function isPressed(chord: Chord, event: KeyboardEvent): boolean {
  if (keyOf(event) !== chord.key || event.altKey !== chord.alt || event.shiftKey !== chord.shift) return false;
  if (typesText(event, chord)) return false;
  return chord.mod ? event.ctrlKey || event.metaKey : event.ctrlKey === chord.ctrl && event.metaKey === chord.meta;
}

const NAMES: Readonly<Record<string, string>> = { ctrl: "Ctrl", control: "Ctrl", cmd: "Cmd", meta: "Cmd", alt: "Alt", option: "Alt", shift: "Shift", esc: "Esc", escape: "Esc", del: "Del", delete: "Del" };

/** How a key is written on its cap. */
export function shownName(part: string, isMac = false): string {
  const low = part.toLowerCase();
  if (low === "mod") return isMac ? "Cmd" : "Ctrl";
  return NAMES[low] ?? (part.length === 1 ? part.toUpperCase() : `${part.charAt(0).toUpperCase()}${part.slice(1)}`);
}

export const shownKeys = (spec: string, isMac = false): string[] => partsOf(spec).map((part) => shownName(part, isMac));

const ARIA: Readonly<Record<string, string>> = { ctrl: "Control", cmd: "Meta", option: "Alt", esc: "Escape", up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight", del: "Delete" };

/** For `aria-keyshortcuts`: `Mod+K` is `Control+K Meta+K`. */
export function ariaKeys(spec: string): string {
  const parts = partsOf(spec);
  const write = (mod: string): string => parts.map((part) => (part.toLowerCase() === "mod" ? mod : (ARIA[part.toLowerCase()] ?? (part.length === 1 ? part.toUpperCase() : part)))).join("+");
  return parts.some((part) => part.toLowerCase() === "mod") ? `${write("Control")} ${write("Meta")}` : write("Control");
}
