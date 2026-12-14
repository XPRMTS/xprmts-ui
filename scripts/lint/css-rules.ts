import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { looks, tokensCss } from "../../src/tokens/index.ts";
import { isInside, isSelector, readCss, splitOutside, type Declaration, type Sheet } from "./css.ts";
import type { Found, IsSet, Rule } from "./rule.ts";
import { colorIn, curveIn, lengthIn, namedColorIn, REJECTED, REJECTED_FACE, timeIn } from "./values.ts";

const on = (sheet: Sheet, property: RegExp): Declaration[] => sheet.declarations.filter((declaration) => property.test(declaration.property));

const found = ({ line, property, value }: Declaration, detail = `${property}: ${value}`): Found => ({ line, detail });

const RADIUS_TOKEN = /var\(--xpui-radius(?:-card|-panel|-row|-nested|-cut|-inside|-choice|-choices)?\)/;
const RADIUS = new RegExp(`^(?:0|0px|50%|inherit|${RADIUS_TOKEN.source})$`);
/** A corner, or a sum made from a radius token in which every length is a token too: `calc(var(--xpui-radius) / 3)`. */
const isRadius = (part: string): boolean => RADIUS.test(part) || (/^(?:calc|min|max)\(/.test(part) && RADIUS_TOKEN.test(part) && !lengthIn(part));
const CAN_HOLD_A_COLOR = /^--|color|background|border|outline|shadow|fill|stroke|filter/;
const A_WIDTH = /^(?:thin|medium|thick|[\d.]+[a-z]*|(?:calc|min|max|clamp)\(.*)$/;
const A_HAIRLINE = /^(?:0|0px|1px|var\(--xpui-hairline\))$/;
/** Round what opens over the page. The same width anywhere else is a mistake, so it counts only with the line that goes with it. */
const PANEL_EDGE = "var(--xpui-panel-edge) solid var(--xpui-line-2)";
const PRESSED = /^(?:2px|var\(--xpui-focus-width\))$/;
/**
 * An exception a stylesheet asks for itself, for corner marks that do what the focus ring does, so they weigh what it weighs (never
 * under 2px, as its width is 0 while the focus came by hand). It says so in its opening comment, `xpui-lint: focus-weight
 * .xpui-<piece>__<part>[data-<attribute>]`, and only for a class of the piece whose folder it is in.
 * The whole selector, and every selector of a list: `.xpui-<piece>__<part>[data-<attribute>^="t"]` and nothing beside it.
 */
const FOCUS_WEIGHT = /^focus-weight (\.xpui-([a-z0-9-]+)__[a-z0-9-]+)\[(data-[a-z0-9-]+)\]$/;
const MARK_WEIGHT = "max(var(--xpui-focus-width), 2px)";
const markSelectors = ({ declared, folder }: Sheet): RegExp[] =>
  declared.flatMap((line) => {
    const [, mark, piece, attribute] = FOCUS_WEIGHT.exec(line) ?? [];
    return mark && piece === folder ? [new RegExp(`^${mark.replaceAll(".", "\\.")}\\[${attribute}[\\^$]="[tblr]"\\]$`)] : [];
  });

/** The names the token stylesheet declares. A piece reads them and never sets them. */
export const sharedTokens: ReadonlySet<string> = new Set(on(readCss(tokensCss()), /^--/).map(({ property }) => property));

/**
 * What the files of a folder set. In a script that is every name it writes out, with `-duration` for a spring that drives
 * CSS, and for `--xpui-lamp-${name}` every name that starts so.
 */
export function setNames(folder: string): IsSet {
  const names = new Set(sharedTokens);
  const starts: string[] = [];
  for (const file of readdirSync(folder).filter((file) => /\.(?:css|ts)$/.test(file))) {
    const source = readFileSync(join(folder, file), "utf8");
    if (file.endsWith(".css")) for (const { property } of on(readCss(source), /^--/)) names.add(property);
    else {
      for (const [, name, isStart] of source.matchAll(/(?<!var\()(--xpui-[\w-]+)(\$\{)?/g)) {
        if (isStart) starts.push(name!);
        else names.add(name!).add(`${name}-duration`);
      }
    }
  }
  return (name) => names.has(name) || starts.some((start) => name.startsWith(start));
}

const FACES = { sans: `"xpui Inter"`, mono: `"xpui JetBrains Mono"` };
type Face = keyof typeof FACES;

/** The weights that the text and label faces declare, as [from, to] ranges. */
export type Weights = Readonly<Record<Face, readonly (readonly [number, number])[]>>;

export function declaredWeights(fonts: Sheet): Weights {
  const of = (face: Face): (readonly [number, number])[] =>
    on(fonts, /^font-weight$/)
      .filter(({ rule }) => on(fonts, /^font-family$/).some((family) => family.rule === rule && family.value === FACES[face]))
      .map(({ value }) => {
        const [from = NaN, to = from] = value.split(/\s+/).map(Number);
        return [from, to] as const;
      });
  return { sans: of("sans"), mono: of("mono") };
}

/** The face that a rule sets, where it sets one: a weight in a rule of its own may be for either. */
const faceOf = (sheet: Sheet, rule: Declaration["rule"]): Face | undefined =>
  on(sheet, /^font(?:-family)?$/).findLast((declaration) => declaration.rule === rule)?.value.match(/var\(--xpui-font-(sans|mono)\)/)?.[1] as Face | undefined;

/** `.a`, `#a`, `[a]` or a tag, also inside `:is()`. What `:not()` leaves out is no name. */
const hasName = (compound: string): boolean => /[.#[]|^[a-z]/i.test(compound.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, ""));
const HAS_ASKS_STYLE = /:has\((?:[^()]|\([^()]*\))*\[(?:style\b|class\s*\])/;

function isWideHas(selector: string, around = ""): boolean {
  const parts = splitOutside(selector.replaceAll("&", around || "&"), /[\s>+~]/);
  const asking = parts.filter((part) => part.includes(":has("));
  if (asking.length === 0) return false;
  const isNameless = !parts.at(-1)!.includes(":has(") && !hasName(parts.at(-1)!);
  return HAS_ASKS_STYLE.test(selector) || isNameless || asking.some((part) => /^(?:html|body|:root|:where\(\s*(?:html|body|:root))\b/.test(part));
}

/** The rules that need nothing but the stylesheet, plus the one that needs to know the fonts. */
export const cssRules = (weights: Weights): readonly Rule[] => [
  {
    id: "radius-token",
    says: "a corner is a --xpui-radius token, calc(), min() or max() on one with no length of its own, 0, or 50% for a dot with no text in it",
    css: (sheet) => on(sheet, /^border-.*radius$/).filter(({ value }) => !splitOutside(value, /[\s/]/).every(isRadius)).map((bad) => found(bad)),
  },
  {
    id: "cut-corner",
    says: "a corner drawn with clip-path is a token too: a corner's own, var(--xpui-radius-cut) at a cut, or a sum made from one",
    css: (sheet) => on(sheet, /clip-path$/).filter(({ value }) => lengthIn(value.match(/\bround\b(.*)/s)?.[1] ?? "")).map((bad) => found(bad)),
  },
  {
    id: "known-token",
    says: "a token without a fallback has to exist, or the browser drops the whole line: one of the shared ones, or one this piece sets",
    *css(sheet, isSet) {
      for (const declaration of sheet.declarations) {
        const unknown = [...declaration.value.matchAll(/var\(\s*(--xpui-[\w-]+)\s*\)/g)].map(([, name]) => name!).find((name) => !isSet(name));
        if (unknown) yield found(declaration, `${declaration.property}: ${unknown}`);
      }
    },
  },
  {
    id: "no-own-ground",
    says: "light-dark() stays in the tokens: a build tool for older browsers, such as Next.js, rewrites it here and the colour is lost",
    css: (sheet) => sheet.declarations.filter(({ value }) => /\blight-dark\(/i.test(value)).map((bad) => found(bad)),
  },
  {
    id: "square-artwork",
    says: "artwork keeps its own edge: no radius on img, picture or [data-art]",
    css: (sheet) =>
      on(sheet, /^border-.*radius$/)
        .filter(({ value, rule }) => value !== "0" && /(?:^|[\s>+~,])(?:img|picture)\b|\[data-art/.test(rule.prelude))
        .map((bad) => found(bad, bad.rule.prelude)),
  },
  {
    id: "hairline",
    says: "a border is one hairline, or round a panel `var(--xpui-panel-edge) solid var(--xpui-line-2)`; 2px is for focus and pressed states",
    *css(sheet) {
      const marks = markSelectors(sheet);
      for (const declaration of on(sheet, /^border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?(?:-width)?$/)) {
        const { property, value, rule } = declaration;
        if (/^(?:none|inherit|initial|unset|revert(?:-layer)?)$/.test(value) || value === PANEL_EDGE) continue;
        const mayBeThicker = /:focus|:active|\[aria-pressed/.test(rule.prelude);
        const isMark = splitOutside(rule.prelude, /,/).every((selector) => marks.some((mark) => mark.test(selector.trim())));
        const allowed = (word: string): boolean => A_HAIRLINE.test(word) || (mayBeThicker && PRESSED.test(word)) || (isMark && word === MARK_WEIGHT);
        const words = splitOutside(value, /\s/);
        const widths = property.endsWith("width") ? words : words.filter((word) => A_WIDTH.test(word) || allowed(word));
        // a border that names no width is 3px wide
        if (widths.length === 0 || !widths.every(allowed)) yield found(declaration);
      }
    },
  },
  {
    id: "float-shadow",
    says: "a shadow is var(--xpui-shadow-float), for what floats over the page while it is open: a dialog, a menu, a tooltip. What lies on the page has its hairline (var(--xpui-accent-glow) is for something that burns)",
    css: (sheet) =>
      // without a blur and only inside, it is a layer of colour and no shadow
      on(sheet, /^(?:box-shadow|text-shadow|(?:backdrop-)?filter|--.*)$/)
        .filter(({ property, value }) => (property.endsWith("-shadow") && !property.startsWith("--") ? !/^(?:none|var\(--xpui-(?:shadow-float|accent-glow)\)|inset 0 0 0 [^\s,]+ var\(--xpui-[\w-]+\))$/.test(value) : /\bdrop-shadow\(/.test(value)))
        .map((bad) => found(bad)),
  },
  {
    id: "font-token",
    says: "a family comes from a --xpui-font- token, or --xpui-index-font",
    css: (sheet) =>
      on(sheet, /^font(?:-family)?$/)
        .filter(({ property, value }) => {
          if (value === "inherit") return false;
          const family = value.match(/^(.*?)var\(--xpui-(?:font-(?:display|sans|mono)|index-font)\)$/s);
          return !family || (property === "font" ? /,\s*$/.test(family[1]!) : family[1] !== "");
        })
        .map((bad) => found(bad)),
  },
  {
    id: "declared-weight",
    says: "a weight is one that its bundled font declares, or the browser fakes it or gives the nearest",
    *css(sheet) {
      for (const axes of on(sheet, /^font-variation-settings$/)) if (axes.value !== "normal") yield found(axes);
      for (const declaration of on(sheet, /^font(?:-weight)?$/)) {
        const { property, value, rule } = declaration;
        const words = property === "font" ? value.split("/")[0]!.split(/\s+/) : [value];
        const asked = words
          .map((word) => looks.library.tokens[word.match(/^var\(--xpui-((?:control|label)-weight)\)$/)?.[1] as "control-weight"] ?? word)
          .filter((word) => /^(?:\d{3}|bold|bolder|lighter)$/.test(word));
        const face = faceOf(sheet, rule);
        const ranges = face ? weights[face] : [...weights.sans, ...weights.mono];
        if (asked.some((word) => !ranges.some(([from, to]) => Number(word) >= from && Number(word) <= to))) yield found(declaration);
      }
    },
  },
  {
    id: "rejected-face",
    says: REJECTED,
    css: (sheet) => sheet.declarations.filter(({ value }) => REJECTED_FACE.test(value)).map((bad) => found(bad)),
  },
  {
    id: "one-voice",
    says: "nothing is set in italics: no bundled font has any, so the browser would fake them",
    css: (sheet) => on(sheet, /^font(?:-style)?$/).filter(({ value }) => /\b(?:italic|oblique)\b/.test(value)).map((bad) => found(bad)),
  },
  {
    id: "no-scroll-snap",
    says: "nothing snaps: a rail scrolls natively",
    css: (sheet) => on(sheet, /^scroll-snap/).map((bad) => found(bad)),
  },
  {
    id: "scroll-timeline-pointer",
    says: "scroll-linked motion sits under (any-pointer: fine)",
    css: (sheet) =>
      on(sheet, /^(?:animation|scroll|view)-timeline/)
        .filter(({ value, rule }) => value !== "none" && value !== "auto" && !isInside(rule, /\(any-pointer:\s*fine\)/))
        .map((bad) => found(bad)),
  },
  {
    id: "hover-query",
    says: "hover styles sit under (hover: hover), or they stick after a tap",
    css: (sheet) =>
      sheet.rules
        .filter((rule) => isSelector(rule) && rule.prelude.includes(":hover") && !isInside(rule, /\(hover:\s*hover\)/))
        .map(({ line, prelude }) => ({ line, detail: prelude })),
  },
  {
    id: "visible-focus",
    says: "the focus ring is never taken away",
    css: (sheet) => on(sheet, /^outline(?:-style|-width|-color)?$/).filter(({ value }) => /(?:^|\s)(?:none|0|0px|transparent)(?:\s|$)/.test(value)).map((bad) => found(bad)),
  },
  {
    id: "narrow-has",
    says: ":has() asks for a class or a state inside one piece. Not on html, :root or body (set data-xpui-behind or another attribute there; under (scripting: none) it may stay), not for [style], and what it decides about has a name: any of these makes the browser ask the whole page again at every small change",
    css: (sheet) =>
      sheet.rules
        .filter((rule) => isSelector(rule) && !isInside(rule, /\(scripting:\s*none\)/) && splitOutside(rule.prelude, /,/).some((selector) => isWideHas(selector, rule.parents.filter(isSelector).at(-1)?.prelude)))
        .map(({ line, prelude }) => ({ line, detail: prelude })),
  },
  {
    id: "named-ancestor",
    says: "[class] and [style] without a value are asked only of what the rule is about, the last thing in its selector. On anything above it, every class or style that changes anywhere on the page makes the browser ask again about everything inside. For more weight write the class twice: .xpui-x__main.xpui-x__main",
    css: (sheet) =>
      sheet.rules
        .filter((rule) => isSelector(rule) && splitOutside(rule.prelude, /,/).some((selector) => splitOutside(selector.replaceAll("&", rule.parents.filter(isSelector).at(-1)?.prelude ?? "&"), /[\s>+~]/).slice(0, -1).some((part) => /\[\s*(?:class|style)\s*\]/.test(part))))
        .map(({ line, prelude }) => ({ line, detail: prelude })),
  },
  {
    id: "scoped-selector",
    says: "every selector names an xpui- class or a data-xpui attribute, so nothing leaks onto the page around it",
    *css(sheet) {
      for (const rule of sheet.rules.filter((rule) => isSelector(rule) && !rule.parents.some(isSelector))) {
        const loose = splitOutside(rule.prelude, /,/).find((selector) => !/\.xpui-|\[data-xpui/.test(selector));
        if (loose) yield { line: rule.line, detail: loose };
      }
    },
  },
  {
    id: "no-em-dash",
    says: "no em-dash in anything a visitor reads",
    css: (sheet) => on(sheet, /^content$/).filter(({ value }) => /\u2014|\\2014/.test(value)).map((bad) => found(bad)),
  },
  {
    id: "shared-grain",
    says: "grain is the film grain piece's one layer, never a piece's own",
    css: (sheet) => sheet.declarations.filter(({ value }) => /feTurbulence/i.test(value)).map((bad) => found(bad, bad.property)),
  },
  {
    id: "token-color",
    says: "a colour is a --xpui- token or a parameter",
    *css(sheet) {
      // in a mask, black and white say what shows
      for (const declaration of on(sheet, /^(?!(?:-webkit-)?mask)/)) {
        const { property, value } = declaration;
        const literal = colorIn(value) ?? (CAN_HOLD_A_COLOR.test(property) ? namedColorIn(value) : undefined);
        if (literal) yield found(declaration);
      }
    },
  },
  {
    id: "token-time",
    says: "a duration is a --xpui-time- token, a spring's own, or a parameter",
    css: (sheet) => sheet.declarations.filter(({ value }) => timeIn(value)).map((bad) => found(bad)),
  },
  {
    id: "token-curve",
    says: "an easing is one of the five --xpui-ease- curves, a spring, linear or steps()",
    css: (sheet) => on(sheet, /^--|^transition|^animation/).filter(({ value }) => curveIn(value)).map((bad) => found(bad)),
  },
  {
    id: "no-token-override",
    says: "a piece never sets a shared token: it would change for everything inside",
    css: (sheet) => sheet.declarations.filter(({ property }) => sharedTokens.has(property)).map((bad) => found(bad)),
  },
  {
    id: "prefix",
    says: "classes, custom properties and keyframes start with xpui-",
    *css(sheet) {
      for (const { prelude, line } of sheet.rules) {
        const keyframes = prelude.match(/^@keyframes\s+(\S+)/)?.[1];
        if (keyframes && !keyframes.startsWith("xpui-")) yield { line, detail: `@keyframes ${keyframes}` };
      }
      for (const { prelude, line } of sheet.rules.filter(isSelector)) {
        // `html.still` is the page's own motion switch, the one name shared with the sites
        for (const [name] of prelude.replace(/"[^"]*"/g, "").replaceAll("html.still", "").matchAll(/\.-?[a-z_][\w-]*/gi)) {
          if (!name.startsWith(".xpui-")) yield { line, detail: name };
        }
      }
      for (const declaration of on(sheet, /^--(?!xpui-)/)) yield found(declaration, declaration.property);
    },
  },
];
