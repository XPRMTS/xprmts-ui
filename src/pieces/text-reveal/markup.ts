/** A filter on the real type. Its two edges and its ink all come from the same glyphs. */
const NS = "http://www.w3.org/2000/svg";
const PLATE = "--xpui-text-reveal-plate";
let serial = 0;

interface Line { left: number; right: number; middle: number }

/** One range gives all the line breaks. A change of script or an inline element can give several boxes on one line. */
export function measure(text: HTMLElement) {
  const style = text.ownerDocument.defaultView!.getComputedStyle(text);
  const em = parseFloat(style.fontSize);
  const box = text.getBoundingClientRect();
  const width = text.offsetWidth;
  const height = text.offsetHeight;
  const range = text.ownerDocument.createRange();
  range.selectNodeContents(text);
  const lines: Line[] = [];
  for (const rect of range.getClientRects()) {
    if (!rect.width || !rect.height) continue;
    const left = (rect.left - box.left) * width / box.width;
    const right = (rect.right - box.left) * width / box.width;
    const middle = ((rect.top + rect.bottom) / 2 - box.top) * height / box.height;
    const last = lines.at(-1);
    if (last && Math.abs(last.middle - middle) < em / 2) {
      last.left = Math.min(left, last.left);
      last.right = Math.max(right, last.right);
    } else lines.push({ left, right, middle });
  }
  return { text, lines, width, height, em, rtl: style.direction === "rtl", inline: style.display === "inline" };
}

/** Each line has a little time in common with the next. Only two fronts can be wet at once. */
export const STRIDE = 0.78;

/**
 * Every length in the filter is a share of the element's own box (objectBoundingBox), never a length in user space: WebKit does
 * not place user space on the element a CSS filter is on, so a region given in pixels missed the words and they were blank there.
 */
export function impression({ text, lines, width, height, em, rtl }: ReturnType<typeof measure>) {
  const page = text.ownerDocument;
  const x = (px: number) => px / width;
  const y = (px: number) => px / height;
  const make = (tag: string, attrs: Record<string, string | number>) => {
    const node = page.createElementNS(NS, tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
    return node;
  };
  const id = `xpui-text-reveal-${++serial}`;
  // Inside the words, so the rim takes its colour from the ground they stand on. Its size is 0, so nothing moves.
  const svg = make("svg", { class: "xpui-text-reveal__plate", "aria-hidden": "true", width: 0, height: 0 });
  // Leave room for overhangs on every side.
  const pad = Math.ceil(2 * em);
  const area = { x: x(-pad), y: y(-em), width: x(width + pad * 2), height: y(height + em * 2) };
  const units = { filterUnits: "objectBoundingBox", primitiveUnits: "objectBoundingBox" };
  const filter = make("filter", { id, ...units, "color-interpolation-filters": "sRGB", ...area });
  svg.append(filter);
  const add = (tag: string, attrs: Record<string, string | number>) => {
    const node = make(tag, attrs);
    filter.append(node);
    return node;
  };

  // Subtract the letter from its two impressions. The paper shows through their centres.
  const edge = Math.min(0.94, 0.48 + em * 0.007);
  add("feOffset", { in: "SourceGraphic", dy: y(-edge) });
  add("feComposite", { in2: "SourceGraphic", operator: "arithmetic", k2: 0.38, k3: -0.38, result: "above" });
  add("feOffset", { in: "SourceAlpha", dy: y(edge) });
  add("feComposite", { in2: "SourceAlpha", operator: "arithmetic", k2: 1, k3: -1, result: "below" });
  add("feFlood", { class: "xpui-text-reveal__rim", "data-xpui-pair": "" });
  add("feComposite", { in2: "below", operator: "in" });
  add("feComposite", { in2: "above", operator: "over", result: "pressed" });

  // The ink is a set of rectangles: what is inked and what is still pressed meet at a hard, straight edge.
  // A rectangle that holds no ink keeps its size and is see-through: WebKit drops the whole filter for a primitive of no size.
  const dry = add("feFlood", { ...area, "flood-opacity": 0, result: "dry" });
  const fronts = ["first", "second"].map((result) => add("feFlood", { ...area, "flood-opacity": 0, result }));
  const wash = add("feFlood", { ...area, "flood-opacity": 0, result: "wash" });
  const merge = add("feMerge", { ...area, result: "ink" });
  for (const name of ["dry", "first", "second", "wash"]) merge.append(make("feMergeNode", { in: name }));
  add("feComposite", { in: "pressed", in2: "ink", operator: "out", result: "bare" });
  add("feComposite", { in: "SourceGraphic", in2: "ink", operator: "in" });
  add("feComposite", { in2: "bare", operator: "arithmetic", k2: 1, k3: 1 });

  // A front starts a little before the line and ends a little after it, for letters that reach past their box.
  const over = em / 4;
  const rows = lines.map(({ left, right, middle }, i) => ({
    start: rtl ? right + over : left - over,
    travel: (right - left + 2 * over) * (rtl ? -1 : 1),
    top: i ? Math.round((lines[i - 1]!.middle + middle) / 2) : -em,
    bottom: lines[i + 1] ? Math.round((middle + lines[i + 1]!.middle) / 2) : height + em,
  }));
  text.append(svg);
  text.style.setProperty(PLATE, `url(#${id})`);
  text.setAttribute("data-xpui-impression", "");
  let previous = 0;
  let dryRows = 0;
  let wet = 0;
  return {
    draw(at: number, remaining: number) {
      // On a replay the old ink leaves the way new ink comes: a hard edge from the start of the lines, never a fade.
      if (remaining !== previous) {
        if (remaining > 0) {
          const width = area.width * remaining;
          if (!rtl) wash.setAttribute("x", String(area.x + area.width - width));
          wash.setAttribute("width", String(width));
        }
        if ((remaining > 0) !== (previous > 0)) wash.setAttribute("flood-opacity", remaining > 0 ? "1" : "0");
        previous = remaining;
      }
      if (at <= 0 || dryRows === rows.length) return;
      const done = Math.min(rows.length, Math.max(0, Math.floor((at - 1) / STRIDE) + 1));
      if (done !== dryRows) {
        dry.setAttribute("height", String(y((rows[done]?.top ?? height + em) + em)));
        if (!dryRows) dry.setAttribute("flood-opacity", "1");
      }
      let active = 0;
      fronts.forEach((front, i) => {
        const row = rows[done + i];
        const part = at - (done + i) * STRIDE;
        if (!row || part <= 0) {
          if (wet > i) front.setAttribute("flood-opacity", "0");
          return;
        }
        active++;
        if (dryRows !== done || wet <= i) {
          front.setAttribute("y", String(y(row.top)));
          front.setAttribute("height", String(y(row.bottom - row.top)));
        }
        if (wet <= i) front.setAttribute("flood-opacity", "1");
        const cut = row.start + row.travel * part;
        if (rtl) front.setAttribute("x", String(x(cut)));
        front.setAttribute("width", String(x(rtl ? width + pad - cut : pad + cut)));
      });
      wet = active;
      dryRows = done;
    },
    remove() {
      text.removeAttribute("data-xpui-impression");
      text.style.removeProperty(PLATE);
      svg.remove();
    },
  };
}
