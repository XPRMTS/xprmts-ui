/**
 * Markup is written with the `html` tag, which escapes everything put into it. The `Html` type is the proof: only the
 * tag (and `attributes`) can make one, so a plain string can never pass for markup.
 */
export class Html {
  readonly #text: string;

  private constructor(text: string) {
    this.#text = text;
  }

  static tag(parts: TemplateStringsArray, values: readonly Interpolation[]): Html {
    let place: Place = "text";
    let text = parts[0]!;
    for (const [i, value] of values.entries()) {
      const before = parts[i]!;
      place = read(before, place);
      if (place === "tag" && !fitsInTag(value, before)) {
        throw new SyntaxError(`html: the value after "${before.slice(-24)}" lands inside a tag. Put it in quotes, or make it with html or attributes(). A "<" that is only text is written &lt;`);
      }
      text += interpolate(value, place) + parts[i + 1]!;
    }
    return new Html(text);
  }

  static attributes(record: Readonly<Record<string, string>>): Html {
    return new Html(Object.entries(record).map(([name, value]) => `${name}="${escape(value)}"`).join(" "));
  }

  toString(): string {
    return this.#text;
  }
}

/** A list is joined, with a space between its items inside a tag. */
export type Interpolation = Html | string | number | readonly Interpolation[];

const ENTITIES: Readonly<Record<string, string>> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

const escape = (text: string): string => text.replace(/[&<>"']/g, (mark) => ENTITIES[mark] ?? mark);

function interpolate(value: Interpolation, place: Place): string {
  if (value instanceof Html) return value.toString();
  if (isList(value)) return value.map((item) => interpolate(item, place)).join(place === "tag" ? " " : "");
  return escape(String(value));
}

const isList = (value: Interpolation): value is readonly Interpolation[] => Array.isArray(value);

/** Loose inside a tag: markup made here, nothing at all, or the rest of the tag's name, as in `<h${level}>`. */
function fitsInTag(value: Interpolation, before: string): boolean {
  if (/=\s*$/.test(before)) return false;
  if (isList(value)) return value.every((item) => fitsInTag(item, ""));
  return value instanceof Html || value === "" || (/<\/?[a-z\d-]*$/i.test(before) && /^[a-z\d]+$/i.test(String(value)));
}

/** Between tags, inside a tag but outside quotes, inside a quoted value, or inside a comment. */
type Place = "text" | "tag" | '"' | "'" | "comment";

/**
 * Follows the markup to where it ends. Escaping protects text and quoted values; loose inside a tag it protects nothing,
 * because a space is enough to start a new attribute.
 */
function read(part: string, from: Place): Place {
  let place = from;
  for (const [mark] of part.matchAll(/<!(?=--)|--!?>|<\/?(?:[a-z]|$)|["'>]/gi)) {
    if (place === "text") place = mark === "<!" ? "comment" : mark.startsWith("<") ? "tag" : "text";
    else if (place === "comment") place = mark.startsWith("--") ? "text" : "comment";
    else if (place === "tag") place = mark.endsWith(">") ? "text" : mark === '"' || mark === "'" ? mark : "tag";
    else if (mark === place) place = "tag";
  }
  return place;
}

export const html = (parts: TemplateStringsArray, ...values: Interpolation[]): Html => Html.tag(parts, values);

/** `name="value"` pairs for the inside of a tag. Names are the caller's own; values are escaped. */
export const attributes = (record: Readonly<Record<string, string>>): Html => Html.attributes(record);
