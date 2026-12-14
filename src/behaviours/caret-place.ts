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
 * they are hidden it measures a fixed sample, and while they are shown it asks an offscreen canvas.
 */
export function caretPlace(field: Field) {
  const page = field.ownerDocument;
  const view = page.defaultView!;
  const isArea = field.localName === "textarea";
  let isSecret = field.type === "password" || /password/.test(field.autocomplete); // for good, also while its letters are shown
  let pen: CanvasRenderingContext2D | null | undefined;

  let mask: { key: string; step: number } | undefined;
  let mono: { key: string; step: number } | undefined;
  let segments: Intl.Segmenter | undefined;

  // Resolve the actual font's advance in CSS pixels, independent of zoom,
  // transforms and decorations that a password manager adds to inputs.
  function cellWidth(inside: ShadowRoot, style: CSSStyleDeclaration): number {
    const key = TYPE.map((name) => style.getPropertyValue(name)).join("|");
    if (mono?.key === key && page.fonts?.status !== "loading") return mono.step;
    const ruler = page.createElement("span");
    ruler.style.cssText = "position:absolute;visibility:hidden;width:100ch;height:0;padding:0;border:0";
    for (const name of TYPE) ruler.style.setProperty(name, style.getPropertyValue(name));
    inside.append(ruler);
    const step = ruler.offsetWidth / 100 + px(style.letterSpacing);
    ruler.remove();
    mono = page.fonts?.status === "loading" ? undefined : { key, step };
    return step;
  }

  // A dot in a div can use a different font or mask than a native password field.
  // Subtract two widths to cancel input decorations and average out integer rounding.
  function maskStep(inside: ShadowRoot, style: CSSStyleDeclaration): number {
    const key = TYPE.map((name) => style.getPropertyValue(name)).join("|");
    if (mask?.key === key && page.fonts?.status !== "loading") return mask.step;
    const sample = page.createElement("input");
    sample.type = "password";
    sample.disabled = true;
    sample.autocomplete = "off";
    sample.style.cssText = "position:absolute;visibility:hidden;width:1px;min-width:0;padding:0;border:0;appearance:none";
    for (const name of TYPE) sample.style.setProperty(name, style.getPropertyValue(name));
    sample.value = "0".repeat(16);
    inside.append(sample);
    const short = sample.scrollWidth;
    sample.value = "0".repeat(272);
    const step = (sample.scrollWidth - short) / 256;
    sample.remove();
    if (!(step > 0)) return widthOf("•", style);
    mask = page.fonts?.status === "loading" ? undefined : { key, step };
    return step;
  }

  return (inside: ShadowRoot): Place | undefined => {
    const { value, selectionStart: start, selectionEnd: end, scrollLeft, scrollTop } = field;
    if (start === null || end === null) return undefined;
    isSecret ||= field.type === "password" || /password/.test(field.autocomplete);

    const style = view.getComputedStyle(field);
    const [padLeft, padRight] = [px(style.paddingLeft), px(style.paddingRight)];
    const isFromRight = style.direction === "rtl";
    const left = px(style.borderLeftWidth) + padLeft;
    // Some browsers report the inner editor as the client width of an input.
    // Use its CSS box to count padding once. Text areas can have a scrollbar.
    const boxWidth = px(style.width);
    const width = !isArea && boxWidth > 0
      ? style.boxSizing === "border-box" ? boxWidth - left - padRight - px(style.borderRightWidth) : boxWidth
      : field.clientWidth - padLeft - padRight;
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

    const fixed = /\bmonospace\b/i.test(style.fontFamily);
    // Anchor short, right-aligned digit strings at the same edge as the browser.
    if (!isArea && !isSecret && fixed && field.inputMode === "numeric" && style.textAlign === "right" && /^\d*$/.test(value)) {
      const step = cellWidth(inside, style);
      if (step > 0 && step * value.length <= width) {
        const at = (i: number): number => left + width - (value.length - i) * step;
        return place(at(start), at(end));
      }
    }
    if (field.type === "password") {
      const step = (fixed && cellWidth(inside, style)) || maskStep(inside, style);
      const count = (i: number): number => {
        const prefix = value.slice(0, i);
        if (/^[\x20-\x7e]*$/.test(prefix)) return i;
        segments ??= new Intl.Segmenter();
        return Array.from(segments.segment(prefix)).length;
      };
      const total = count(value.length) * step;
      // Scroll offsets can still refer to the previous value after editing or revealing.
      const overflow = Math.max(0, total - width + 1);
      const offset = Math.min(overflow, Math.max(0, isFromRight ? -scrollLeft : scrollLeft));
      const origin = isFromRight ? left + width + offset : left - offset;
      const at = (i: number): number => origin + (isFromRight ? -1 : 1) * step * count(i);
      return place(at(start), at(end));
    }

    if (isSecret) {
      const step = fixed && /^[\x20-\x7e]*$/.test(value) ? cellWidth(inside, style) : 0;
      const wide = (text: string): number => step ? text.length * step : widthOf(text, style);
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
    copy.textContent = line || "​";
    const text = copy.firstChild!;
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
    const [a, b] = [at(start - before), at(end - before)];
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
