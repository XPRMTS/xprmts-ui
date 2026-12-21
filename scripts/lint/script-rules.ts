import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript-ast";
import { springLimits } from "../../src/core/spring.ts";
import { sharedTokens } from "./css-rules.ts";
import type { Found, Rule } from "./rule.ts";
import { isOn, numberIn, openingDeclarations, stringIn, type Script, type Text } from "./script.ts";
import { colorIn, colorInTags, curveCallIn, curveIn, GAP, namedColorIn, REJECTED, REJECTED_FACE, timeIn } from "./values.ts";

/** Finds every match of a pattern in the file's strings. */
function* inTexts({ texts }: Script, pattern: RegExp): Generator<Found> {
  for (const text of texts) {
    for (const match of text.text.matchAll(pattern)) yield { line: text.lineAt(match.index), detail: match[0].trim().slice(0, 60) };
  }
}

const named = (script: Script, banned: RegExp): Found[] => script.names.filter(({ name }) => banned.test(name)).map(({ name, line }) => ({ line, detail: name }));

const called = (script: Script, banned: RegExp): Found[] => script.calls.filter(({ name }) => banned.test(name)).map(({ name, line }) => ({ line, detail: name }));

/** `document.createElement("img")`, for one of the given tags. */
const created = ({ calls }: Script, tags: RegExp): Found[] =>
  calls
    .filter(({ name, args }) => name.endsWith("createElement") && tags.test(stringIn(args[0]) ?? ""))
    .map(({ args, line }) => ({ line, detail: `createElement("${stringIn(args[0])}")` }));

/** The words a visitor reads: text between tags, and the strings given to a label. */
function* copyIn({ texts, settings }: Script): Generator<Found> {
  for (const text of texts.filter(isMarkup)) {
    for (const match of text.text.matchAll(/(?<=>)[^<>]+(?=<)/g)) {
      if (match[0].trim() !== "") yield { line: text.lineAt(match.index + match[0].search(/\S/)), detail: match[0].replaceAll(GAP, "").trim() };
    }
  }
  for (const { name, value, line } of settings) {
    const words = stringIn(value);
    if (words !== undefined && /^(?:label|title|group|description|textContent|innerText|ariaLabel|alt|placeholder)$/.test(name)) yield { line, detail: words };
  }
}

const isMarkup = ({ text }: Text): boolean => /<[a-z][\w-]*[\s>]/.test(text);

const EMPTY_LABELS = /^(?:submit|ok|okay|click here|learn more|read more)[.!]?$/i;

/** Six capitals and no small letter. "SMPTE", "PNG, TIFF" and our own names are written that way by everyone. */
const isShouted = (words: string): boolean =>
  !/\p{Ll}/u.test(words) && words.replace(/\b(?:XPRMTS|TETRAXP|TETRA)\b/g, "").split(/[,/]/).some((part) => part.replace(/[^A-Z]/g, "").length >= 6);

const HOLDS_A_COLOR = /color$|^(?:background|fill|stroke|fillStyle|strokeStyle|border|outline|boxShadow|textShadow)$/i;
const HOLDS_A_TIME = /^(?:(?:transition|animation)(?:Duration|Delay)?|duration|delay)$/;

/** A style attribute, unless all it sets is custom properties of ours that are not shared tokens. */
const LOOSE_STYLE = new RegExp(String.raw`<[a-z][^<>]*\sstyle=(?!"(?:\s*(?!(?:${[...sharedTokens].join("|")}):)--xpui-[\w-]+:[^;"]*;?)+")`, "gi");

/** A title, by its tag, its role or its class (`__title` and `__title--large`, not `__title-row`), with a word in it that stands out. */
const LIT_TITLE = new RegExp(
  `<(h[1-6]|h?${GAP}|legend|summary|caption|[a-z]+(?=[^<>]*\\s(?:role="heading"|class="[^"]*(?:xpui-display|__title(?!-?\\w)))))[\\s>](?:(?!</\\1>)[\\s\\S])*?<(?:b|strong|mark)\\b`,
  "g",
);

/**
 * The keys a piece may keep in this browser's `localStorage`, each with why. Only through `getItem`, `setItem` and `removeItem` of
 * the key itself, written as the string or as a `const` that holds it: nothing else can be put away.
 */
export const keptKeys: Readonly<Record<string, string>> = {
  "xpui.motion": "The visitor's own choice of less or more motion. A page has to know it before its first frame, so it cannot wait for anything else.",
  "xpui.sound": "The visitor's own choice to turn sound on or off, remembered so that it is not asked again.",
};

/** The shared folder of behaviours: the only place the one sound file can be. */
const SHARED_FOLDER = join(import.meta.dirname, "../../src/behaviours");

/**
 * The one file that makes sound, for every piece: the kit. It says so itself, with `xpui-lint: makes-sound` in its opening
 * comment, and only in the shared behaviours folder, and only while it is the one file there that says it. Only it may name Web Audio.
 */
const soundFiles = readdirSync(SHARED_FOLDER)
  .filter((file) => file.endsWith(".ts") && openingDeclarations(readFileSync(join(SHARED_FOLDER, file), "utf8")).includes("makes-sound"))
  .map((file) => `src/behaviours/${file}`);
const isSoundFile = ({ path, declared }: Script): boolean => declared.includes("makes-sound") && soundFiles.length === 1 && soundFiles[0] === path;

/**
 * The pieces whose markup may write the browser's own <audio> say so in the opening comment of the file that writes it, with why:
 * `xpui-lint: plays-when-pressed`. Only written out in the markup, with the piece's own class, preload="none" and no autoplay:
 * then it loads and sounds when the visitor presses, and never by itself. A piece with no such line gets no exception.
 */
const PLAYS_WHEN_PRESSED = "plays-when-pressed";

/**
 * The piece whose own folder holds the file: `src/pieces/<piece>/<file>`, or the same under a rule's fixtures
 * (`test/fixtures/lint/<rule>/pieces/<piece>/<file>`). Anywhere else a folder named pieces counts for nothing.
 */
const pieceOf = (path: string): string | undefined => /^(?:src|test\/fixtures\/lint\/[\w-]+)\/pieces\/([\w-]+)\/[^/]+$/.exec(path)?.[1];

/**
 * Every <audio> tag in the file's strings, but the one a listed piece writes as it should, in its own folder: the class alone
 * would let any file borrow the exception. A value in quotes may come from outside.
 */
function* audioTags({ texts, path, declared }: Script): Generator<Found> {
  const piece = pieceOf(path);
  for (const text of texts) {
    for (const match of text.text.matchAll(/<audio\b[^>]*>?/gi)) {
      const tag = match[0];
      const bare = tag.replace(/"[^"]*"/g, '""');
      const owner = /\sclass="xpui-([a-z0-9-]+)__[\w-]+"/.exec(tag)?.[1];
      const pressed = owner !== undefined && owner === piece && declared.includes(PLAYS_WHEN_PRESSED) && /\spreload="none"/.test(tag) && !/\sautoplay\b/i.test(bare) && !bare.includes(GAP);
      if (!pressed) yield { line: text.lineAt(match.index), detail: tag.trim().slice(0, 60) };
    }
  }
}

const STORAGE = /^(?:localStorage|sessionStorage|indexedDB|cookieStore|cookie)$/;

/** Every use of storage but the listed keys through the three calls. */
function storage({ names, calls, constants }: Script): Found[] {
  const isKey = (arg: ts.Expression | undefined): boolean => {
    const key = arg && (ts.isStringLiteralLike(arg) ? arg.text : ts.isIdentifier(arg) ? constants.get(arg.text) : undefined);
    return key !== undefined && Object.hasOwn(keptKeys, key);
  };
  // one `localStorage` per such call is the key's own: a second on the same line is not
  const kept = new Map<number, number>();
  for (const { name, args, line } of calls) {
    if (/^localStorage\.(?:getItem|setItem|removeItem)$/.test(name) && isKey(args[0])) kept.set(line, (kept.get(line) ?? 0) + 1);
  }
  return names
    .filter(({ name, line }) => {
      if (!STORAGE.test(name)) return false;
      const left = name === "localStorage" ? (kept.get(line) ?? 0) : 0;
      if (left > 0) kept.set(line, left - 1);
      return left === 0;
    })
    .map(({ name, line }) => ({ line, detail: name }));
}

/** Some ids also appear in css-rules.ts: the same rule, read in the other language. */
export const scriptRules: readonly Rule[] = [
  {
    id: "no-storage",
    says: "a piece remembers nothing: no storage and no cookies, but the one choice listed in keptKeys",
    script: (script) => [...storage(script), ...called(script, /^caches\.open$/)],
  },
  {
    id: "no-html-strings",
    says: "a piece never writes a string as HTML",
    script: (script) => [
      ...named(script, /^(?:innerHTML|outerHTML|insertAdjacentHTML|setHTMLUnsafe|parseHTMLUnsafe|createContextualFragment|DOMParser|srcdoc)$/),
      ...called(script, /^document\.write(?:ln)?$/),
    ],
  },
  {
    id: "no-dynamic-import",
    says: "a piece is one file: no import()",
    script: (script) => called(script, /^import$/),
  },
  {
    id: "no-inline-style",
    says: "a style attribute only sets a --xpui- property of the piece, such as a row's number: the stylesheet does the rest",
    script: (script) => inTexts(script, LOOSE_STYLE),
  },
  {
    id: "shared-sound",
    says: `a piece makes no sound of its own; the one sound file is the kit's, in the shared behaviours folder, and a media piece plays the page's sound only when pressed`,
    script: (script) => isSoundFile(script) ? [] : [...named(script, /^(?:AudioContext|webkitAudioContext|Audio|OscillatorNode)$/), ...created(script, /^audio$/i), ...audioTags(script)],
  },
  {
    id: "spring-zeta",
    says: `no spring under zeta ${springLimits.zeta.min}: nothing bounces`,
    *script({ settings, calls }) {
      const bounces = (zeta: number | undefined): boolean => zeta !== undefined && zeta < springLimits.zeta.min;
      for (const { name, value, line } of settings) if (name === "zeta" && bounces(numberIn(value))) yield { line, detail: `zeta: ${numberIn(value)}` };
      for (const { name, args, line } of calls) if (name === "defineSpring" && bounces(numberIn(args[1]))) yield { line, detail: `zeta ${numberIn(args[1])}` };
    },
  },
  {
    id: "soft-landing",
    says: "a movement is never cut short by setting its value to the end: give `to` its `px`, and let what comes next begin while it runs out",
    script: ({ cutShort }) => cutShort.map(({ name, line }) => ({ line, detail: name })),
  },
  {
    id: "no-em-dash",
    says: "no em-dash in anything a visitor reads",
    script: (script) => inTexts(script, /.{0,20}(?:\u2014|&mdash;|&#8212;|&#x2014;).{0,20}/gi),
  },
  {
    id: "plain-case",
    says: "copy is written in sentence case; CSS sets the capitals",
    *script(script) {
      for (const found of copyIn(script)) if (isShouted(found.detail)) yield found;
    },
  },
  {
    id: "real-label",
    says: "a label says what happens next, in the piece's own words",
    *script(script) {
      for (const found of copyIn(script)) if (EMPTY_LABELS.test(found.detail)) yield found;
    },
  },
  {
    id: "one-voice",
    says: "a headline has one voice: no word in a title is lit or bold, and no word anywhere is in italics, which no bundled font has. An icon is a span",
    script: (script) => [...inTexts(script, /<(?:em|i|cite)\b/g), ...inTexts(script, LIT_TITLE)],
  },
  {
    id: "declared-weight",
    says: "a weight is set as font-weight, where the check can read it",
    script: (script) => [...named(script, /^fontVariationSettings$/), ...inTexts(script, /font-variation-settings/g)],
  },
  {
    id: "rejected-face",
    says: REJECTED,
    script: (script) => inTexts(script, new RegExp(REJECTED_FACE, "g")),
  },
  {
    id: "no-ghost-drag",
    says: 'an image inside a piece never drags away as a ghost: draggable="false"',
    script: (script) => [
      // a tag with attributes from elsewhere, such as ${attributes(work)}, may have it there
      ...inTexts(script, new RegExp(`<img\\b(?!(?:[^>"]|"[^"]*")*?\\s(?:draggable="false"|${GAP}))[^>]*>`, "g")),
      ...(script.settings.some(({ name }) => name === "draggable") ? [] : created(script, /^img$/i)),
    ],
  },
  {
    id: "no-autoplay",
    says: "a video has no autoplay: the module plays it in view and pauses it out of view",
    script: (script) => [
      ...inTexts(script, /<(?:video|audio)\b[^>]*\bautoplay\b/g),
      ...script.settings.filter(({ name, value }) => name === "autoplay" && isOn(value)).map(({ line, name }) => ({ line, detail: name })),
    ],
  },
  {
    id: "no-token-override",
    says: "a piece never sets a shared token: it would change for everything inside",
    script: ({ settings }) => settings.filter(({ name }) => sharedTokens.has(name)).map(({ line, name }) => ({ line, detail: name })),
  },
  {
    id: "radius-token",
    says: "a corner is set in the stylesheet, from a token",
    script: ({ settings }) => settings.filter(({ name, value }) => name === "borderRadius" && stringIn(value) !== undefined).map(({ line, value }) => ({ line, detail: stringIn(value)! })),
  },
  {
    id: "float-shadow",
    says: "a shadow is set in the stylesheet, from --xpui-shadow-float",
    script: ({ settings }) =>
      settings
        .filter(({ name, value }) => /^(?:(?:box|text)Shadow|(?:box|text)-shadow)$/.test(name) || (name === "filter" && /\bdrop-shadow\(/.test(stringIn(value) ?? "")))
        .map(({ line, name }) => ({ line, detail: name })),
  },
  {
    id: "token-color",
    says: "a colour is a token read from the page, or a parameter's default in piece.ts",
    *script({ isDefinition, texts, settings }) {
      for (const text of texts) {
        // in a mask, black and white say what shows
        const shown = text.text.replace(/<mask\b[\s\S]*?<\/mask>/g, (mask) => " ".repeat(mask.length));
        const inTags = isMarkup(text) ? colorInTags(shown) : undefined;
        const literal = inTags ?? (isDefinition || text.isSelector ? undefined : colorIn(shown));
        if (literal) yield { line: text.lineAt(shown.indexOf(literal)), detail: literal };
      }
      if (isDefinition) return;
      for (const { name, value, line } of settings) {
        const color = HOLDS_A_COLOR.test(name) ? namedColorIn(stringIn(value) ?? "") : undefined;
        if (color) yield { line, detail: color };
      }
    },
  },
  {
    id: "token-time",
    says: "a duration is a token from tokens/motion.ts, or a parameter's default in piece.ts",
    *script({ isDefinition, settings, calls }) {
      if (isDefinition) return;
      for (const { name, value, line } of settings.filter(({ name }) => HOLDS_A_TIME.test(name))) {
        const time = timeIn(stringIn(value) ?? "") ?? numberIn(value);
        if (time) yield { line, detail: `${name}: ${time}` };
      }
      for (const { name, args, line } of calls) {
        const time = numberIn(args[1]);
        if (time && /(?:^|\.)(?:setTimeout|setInterval|animate)$/.test(name)) yield { line, detail: `${name}(..., ${time})` };
      }
    },
  },
  {
    id: "token-curve",
    says: "an easing is one of the five curves or a spring",
    *script({ texts, settings }) {
      for (const text of texts) {
        const curve = curveCallIn(text.text);
        if (curve) yield { line: text.lineAt(text.text.indexOf(curve)), detail: curve };
      }
      for (const { name, value, line } of settings) {
        const curve = /^easing$|^(?:transition|animation)/.test(name) ? curveIn(stringIn(value) ?? "") : undefined;
        if (curve?.startsWith("ease")) yield { line, detail: curve };
      }
    },
  },
  {
    id: "prefix",
    says: "classes and custom properties start with xpui-",
    *script({ texts, calls, settings }) {
      // "still" and "moving" are the page's own motion switch, the two names shared with the sites
      const ours = (name: string): boolean => name === "" || name === "still" || name === "moving" || name.startsWith("xpui-") || name.startsWith(GAP);
      const loose = (names: string): string | undefined => names.split(/\s+/).find((name) => !ours(name));
      for (const text of texts) {
        for (const match of text.text.matchAll(/\bclass="([^"]*)"/g)) {
          const name = loose(match[1]!);
          if (name) yield { line: text.lineAt(match.index), detail: name };
        }
      }
      for (const { name, value, line } of settings) {
        const bad = name === "className" || name === "class" ? loose(stringIn(value) ?? "") : /^--(?!xpui-)/.exec(name)?.input;
        if (bad) yield { line, detail: bad };
      }
      for (const { name, args, line } of calls.filter(({ name }) => name.startsWith("classList."))) {
        for (const bad of args.flatMap((arg) => loose(stringIn(arg) ?? "") ?? [])) yield { line, detail: `${name} ${bad}` };
      }
    },
  },
];
