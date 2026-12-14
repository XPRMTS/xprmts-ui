import { pointIn } from "./point.ts";

/** In the field's own pixels, from the left of its border: the caret, or both ends of what is marked. */
export interface Place {
  readonly from: number;
  readonly to: number;
  /** How far the text keeps away from the edge above and below. A text area that is scrolled has letters right at it. */
  readonly above: number;
  readonly below: number;
}

type Field = HTMLInputElement | HTMLTextAreaElement;

/** What decides how wide a text is. */
const TYPE = [
  "font-style", "font-weight", "font-stretch", "font-size", "font-family", "font-kerning", "font-feature-settings", "font-variant-ligatures", "font-variant-numeric", "font-variant-caps", "font-optical-sizing", "line-height", "letter-spacing", "word-spacing",
  "text-transform", "text-rendering", "text-indent", "text-align", "direction", "tab-size", "word-break", "line-break", "overflow-wrap",
] as const;

const px = (text: string): number => parseFloat(text) || 0;

/**
 * Finds the caret of a field. The browser gives only a number of letters, so they are set once more, out of sight and for the
 * moment of measuring, in a closed tree that nothing on the page can look into. The letters of a password never are: while
 * they are hidden it sets dots, and while they are shown it asks a canvas that is on no page.
 */
export function caretPlace(field: Field) {
  const page = field.ownerDocument;
  const view = page.defaultView!;
  const isArea = field.localName === "textarea";
  let isSecret = field.type === "password" || /password/.test(field.autocomplete); // for good, also while its letters are shown
  let pen: CanvasRenderingContext2D | null | undefined;

  return (inside: ShadowRoot): Place | undefined => {
    const { value, selectionStart: start, selectionEnd: end, scrollLeft, scrollTop } = field;
    if (start === null || end === null) return undefined;
    isSecret ||= field.type === "password" || /password/.test(field.autocomplete);

    const style = view.getComputedStyle(field);
    const [padLeft, padRight] = [px(style.paddingLeft), px(style.paddingRight)];
    const isFromRight = style.direction === "rtl";
    const left = px(style.borderLeftWidth) + padLeft;
    const width = field.clientWidth - padLeft - padRight;
    const place = (from: number, to: number): Place => {
      const hold = (x: number): number => Math.min(left + width, Math.max(left, x));
      const under = field.scrollHeight - field.clientHeight - scrollTop;
      return {
        from: hold(Math.min(from, to)),
        to: hold(Math.max(from, to)),
        above: isArea ? Math.max(0, px(style.paddingTop) - scrollTop) : Infinity,
        below: isArea ? Math.max(0, px(style.paddingBottom) - Math.max(0, under)) : Infinity,
      };
    };

    if (isSecret && field.type !== "password") {
      const wide = (text: string): number => widthOf(text, style);
      const first = left - scrollLeft + (isFromRight ? width - wide(value) : 0);
      const at = (i: number): number => first + (isFromRight && i === value.length ? 0 : isFromRight && i === 0 ? wide(value) : wide(value.slice(0, i)));
      return place(at(start), at(end));
    }

    // only the lines up to the next return: a long text costs no more than a short one
    const before = isArea ? value.lastIndexOf("\n", start - 1) + 1 : 0;
    const after = isArea ? value.indexOf("\n", start) : -1;
    const line = value.slice(before, after < 0 ? undefined : after);
    if (end > before + line.length) return place(left, left + width); // marked over more than one line

    const copy = page.createElement("div");
    for (const name of TYPE) copy.style.setProperty(name, style.getPropertyValue(name));
    copy.style.setProperty("white-space", isArea ? "pre-wrap" : "pre");
    copy.style.setProperty("width", `${width}px`);
    const room = page.createElement("div");
    for (const [name, is] of [["position", "absolute"], ["left", `${left}px`], ["top", "0"], ["width", `${width}px`], ["height", "1px"], ["overflow", "hidden"], ["contain", "strict"], ["visibility", "hidden"]] as const) room.style.setProperty(name, is);
    const count = (text: string): number => Array.from(text).length;
    const dots = field.type === "password";
    // Match the browser's password mask with harmless stand-ins, even if the font lacks a bullet.
    if (dots) copy.style.setProperty("-webkit-text-security", style.getPropertyValue("-webkit-text-security"));
    copy.textContent = dots ? "•".repeat(count(line)) : line || "​";
    if (dots && !line) copy.textContent = "​";
    const text = copy.firstChild!;
    const index = (at: number): number => (dots ? count(value.slice(0, at)) : at - before);
    room.append(copy);
    inside.append(room);
    const range = page.createRange();
    const box = (from: number, to: number): DOMRect | undefined => {
      range.setStart(text, from);
      range.setEnd(text, to);
      return range.getClientRects()[0];
    };
    /** In the field's own pixels, from the mirror's own corner: it is laid out at the corner of the box, and the field may stand elsewhere in it. */
    const fromMirror = (spot: { clientX: number; clientY: number }): { x: number; y: number } => {
      const mine = pointIn(room, spot);
      return { x: left + mine.x, y: mine.y };
    };
    /** Between two lines of one paragraph the caret stands before the next letter, not behind the last. At the end of words that run against the field, it stands where the field's own direction goes on. */
    const at = (i: number): { x: number; y: number } => {
      if (isFromRight && !isArea && line && (i === 0 || i === text.textContent!.length)) {
        range.selectNodeContents(text);
        const { left: edge, right, top } = range.getBoundingClientRect();
        return fromMirror({ clientX: i === 0 ? right : edge, clientY: top });
      }
      const here = box(i, i) ?? range.getBoundingClientRect();
      const next = isArea && i < line.length ? box(i, i + 1) : undefined;
      const spot = next && next.top > here.top + 1 ? { clientX: isFromRight ? next.right : next.left, clientY: next.top } : { clientX: here.left, clientY: here.top };
      return fromMirror(spot);
    };
    const [a, b] = [at(index(start)), at(index(end))];
    room.remove();
    if (Math.abs(a.y - b.y) > 1) return place(left, left + width);
    return place(a.x - scrollLeft, b.x - scrollLeft);
  };

  function widthOf(text: string, style: CSSStyleDeclaration): number {
    pen ??= page.createElement("canvas").getContext("2d");
    if (!pen) return 0;
    pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const spacing = px(style.letterSpacing);
    if ("letterSpacing" in pen) pen.letterSpacing = `${spacing}px`;
    return pen.measureText(text).width + ("letterSpacing" in pen ? 0 : spacing * Array.from(text).length);
  }
}
