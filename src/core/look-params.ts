import { accentNames, displayNames, lookNames, looks, type AccentName, type DisplayName, type LookName } from "../tokens/index.ts";
import type { EnumParam, Option } from "./params.ts";

/** Writes nothing: the piece takes on whatever is around it, and the library's own look where nothing is. */
const INHERIT = "inherit";

interface Choice<Id extends string, Name extends string> extends EnumParam {
  readonly id: Id;
  readonly options: readonly (Option & { readonly value: Name | typeof INHERIT })[];
}

function choice<Id extends string, Name extends string>(
  id: Id,
  words: { readonly label: string; readonly description: string; readonly inherit: string },
  names: readonly Name[],
  title: (name: Name) => string,
): Choice<Id, Name> {
  const { label, description, inherit } = words;
  return {
    kind: "enum",
    id,
    label,
    description,
    group: "Look",
    drives: { attr: `data-xpui-${id}` },
    options: [{ value: INHERIT, label: inherit }, ...names.map((value) => ({ value, label: title(value) }))],
    default: INHERIT,
  };
}

const words = (name: string): string => (name.charAt(0).toUpperCase() + name.slice(1)).replaceAll("-", " ");

/**
 * Every piece starts with these three, so the panel, the link and the exports treat the look like any other value.
 * The accent and the display treatment lie over any look.
 */
export const lookParams = [
  choice<"look", LookName>(
    "look",
    {
      label: "Look",
      description: "The colours, type and corners of the library itself, or of one of the three sites.",
      inherit: "The page's",
    },
    lookNames,
    (name) => looks[name].title,
  ),
  choice<"accent", AccentName>(
    "accent",
    { label: "Accent", description: "Black blue, teal, berry or graphite. Each has its own value on a light and a dark ground.", inherit: "The look's" },
    accentNames,
    words,
  ),
  choice<"display", DisplayName>(
    "display",
    {
      label: "Headline",
      description: "How headlines are set: plainly, like the credits of a poster, or like a stencilled crate.",
      inherit: "The look's",
    },
    displayNames,
    words,
  ),
] as const;
