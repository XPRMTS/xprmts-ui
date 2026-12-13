/**
 * What makes an element look as it does, wherever it is put. The rest comes from its classes, or is not seen for so short a time. Each
 * of them is only read where it does anything: the rows are copied in the moment of the press, and that has to stay short.
 */
const ALWAYS = [
  "display", "position", "z-index", "box-sizing", "width", "height", "min-width", "min-height", "max-width", "max-height",
  "margin-top", "margin-right", "margin-bottom", "margin-left", "padding-top", "padding-right", "padding-bottom", "padding-left",
  "border-top", "border-right", "border-bottom", "border-left", "border-top-left-radius", "border-top-right-radius", "border-bottom-left-radius", "border-bottom-right-radius",
  "background-color", "background-image", "box-shadow", "outline", "color", "opacity", "visibility", "overflow-x", "overflow-y", "clip-path",
  "font-family", "font-size", "font-weight", "font-style", "font-variant-numeric", "font-stretch", "line-height", "letter-spacing", "text-align", "text-transform", "text-decoration-line", "white-space", "text-overflow", "vertical-align", "direction",
  "translate", "scale", "rotate", "transform", "transform-origin",
];
const PLACED = ["top", "right", "bottom", "left"];
const BACKGROUND = ["background-size", "background-position", "background-repeat"];
/** Of a box that lays out what is in it, and of what lies in such a box. */
const LAYS = ["flex-direction", "flex-wrap", "align-items", "align-content", "justify-content", "justify-items", "row-gap", "column-gap", "grid-template-columns", "grid-template-rows"];
const LIES = ["flex-grow", "flex-shrink", "flex-basis", "order", "align-self", "justify-self", "grid-row-start", "grid-row-end", "grid-column-start", "grid-column-end"];
const DRAWN = ["display", "opacity", "visibility", "color", "clip-path", "width", "height", "translate", "scale", "rotate", "transform", "transform-origin", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "stroke-dashoffset", "x", "y", "rx", "ry"];

const laysOut = (display: string): boolean => /flex|grid/.test(display);

function lookOf(one: Element, of: CSSStyleDeclaration, around: string | undefined): Map<string, string> {
  const look = new Map<string, string>();
  const read = (names: readonly string[]): void => names.forEach((name) => look.set(name, of.getPropertyValue(name)));
  if (around === "none") return look.set("display", "none"); // it was not seen in the page either
  if (one.parentElement?.closest("svg")) return read(DRAWN), look;
  read(["display"]);
  if (look.get("display") === "none") return look;
  read(ALWAYS);
  if (look.get("position") !== "static") read(PLACED);
  if (look.get("background-image") !== "none") read(BACKGROUND);
  if (laysOut(look.get("display")!)) read(LAYS);
  if (around === undefined || laysOut(around)) read(LIES);
  if (one.matches("svg")) read(DRAWN);
  if (one.matches("img, video")) read(["object-fit"]);
  if (look.get("display") === "list-item") read(["list-style-type"]);
  return look;
}

/**
 * A picture of an element as it stands in the page, for the surface that carries it away. Nobody can press it, find it by its name
 * or have it read out. What a stylesheet draws before and after an element is only there where its classes are enough for that.
 */
export function copyOf(element: HTMLElement): HTMLElement {
  const { getComputedStyle } = element.ownerDocument.defaultView!;
  // a highlight that is just going out has gone: nobody points at the row any more
  for (const one of element.getAnimations({ subtree: true })) if ("transitionProperty" in one) one.finish();
  const copy = element.cloneNode(true) as HTMLElement;
  const pairs = [[element, copy], ...[...element.querySelectorAll("*")].map((one, i) => [one, copy.querySelectorAll("*")[i]!])] as [HTMLElement, HTMLElement][];
  const wide = element.getBoundingClientRect().width * 0.9;
  const isWide = pairs.map(([one]) => one.getBoundingClientRect().width >= wide);
  const looks = new Map<Element, Map<string, string>>();
  for (const [one] of pairs) looks.set(one, lookOf(one, getComputedStyle(one), looks.get(one.parentElement!)?.get("display")));
  pairs.forEach(([from, one], i) => {
    const look = looks.get(from)!;
    for (const name of ["id", "name", "for", "data-xpui", "autofocus"]) one.removeAttribute(name);
    for (const [name, value] of look) if (value) one.style.setProperty(name, value);
    if (isWide[i]) {
      // what is as wide as the row gets narrower or wider with the surface, and so does the widest of its columns
      one.style.setProperty("width", "100%");
      one.style.setProperty("max-width", "none");
      const tracks = (look.get("grid-template-columns") ?? "").split(" ").map((track) => (/^[\d.]+px$/.test(track) ? Number.parseFloat(track) : NaN));
      if (tracks.length > 1 && tracks.every(Number.isFinite)) one.style.setProperty("grid-template-columns", tracks.map((px) => (px === Math.max(...tracks) ? "minmax(0, 1fr)" : `${px}px`)).join(" "));
    }
    one.style.setProperty("transition", "none");
    one.style.setProperty("animation", "none");
  });
  for (const [name, value] of Object.entries({ position: "relative", top: "auto", left: "auto", right: "auto", bottom: "auto", margin: "0", opacity: "1", translate: "none", transform: "none", "background-color": "transparent", "z-index": "auto" })) copy.style.setProperty(name, value);
  return copy;
}
