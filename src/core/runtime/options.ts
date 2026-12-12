import { optionAttribute } from "../names.ts";
import { defineSpring, type Spring } from "../spring.ts";

/**
 * A module's options as the page wrote them: `data-xpui-hold-ms="1400"` becomes `holdMs: 1400`. The type of each default
 * says how to read its attribute, and an attribute of another type leaves the default in place. Only the type is checked:
 * an export never writes a value out of range, and the ranges stay out of the visitor's download.
 */
export function readOptions<Options extends object>(root: HTMLElement, defaults: Options): Options {
  const read = Object.entries(defaults).flatMap(([name, fallback]) => {
    const text = root.getAttribute(optionAttribute(name));
    const value = text === null ? undefined : parse(text, fallback);
    return value === undefined ? [] : [[name, value]];
  });
  return { ...defaults, ...Object.fromEntries(read) };
}

/**
 * What the caller gave, over what the page wrote. An option left undefined is an option not given: a React component
 * passes on every prop it has, set or not. A spring that would bounce throws here, at mount, and not at the first press.
 */
export function withGiven<Options extends object>(options: Options, given: Partial<Options>): Options {
  const set = Object.entries(given).filter(([, value]) => value !== undefined);
  for (const [, value] of set) if (isSpring(value)) defineSpring(value.stiffness, value.zeta);
  return { ...options, ...Object.fromEntries(set) };
}

const isSpring = (value: unknown): value is Spring => typeof value === "object" && value !== null && "zeta" in value;

function parse(text: string, fallback: unknown): unknown {
  switch (typeof fallback) {
    case "number":
      return text.trim() !== "" && Number.isFinite(Number(text)) ? Number(text) : undefined;
    case "boolean":
      return text === "true" ? true : text === "false" ? false : undefined;
    case "string":
      return text;
    default:
      return parseSpring(text);
  }
}

function parseSpring(text: string): Spring | undefined {
  const [stiffness, zeta] = text.split("/").map(Number);
  try {
    return defineSpring(stiffness ?? NaN, zeta ?? NaN);
  } catch {
    return undefined;
  }
}
