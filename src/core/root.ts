import { optionAttribute } from "./names.ts";
import type { Values } from "./normalize.ts";
import type { ColorValue, Param, ParamValue } from "./params.ts";
import type { Piece } from "./piece.ts";
import { changedParams } from "./share.ts";
import { springCurve, springDuration, type Spring } from "./spring.ts";
import { formatValue } from "./text.ts";

type Declaration = readonly [property: string, value: string];

/** The custom properties one parameter writes. Nothing, when it drives something other than CSS. */
function declarations(param: Param, value: ParamValue): readonly Declaration[] {
  if (!("css" in param.drives)) return [];
  const property = param.drives.css;
  switch (param.kind) {
    case "number":
      return [[property, `${formatValue(value)}${param.unit ?? ""}`]];
    case "bool":
      return [[property, value === true ? "1" : "0"]];
    case "color":
      return [[property, colorCss(value as ColorValue)]];
    case "easing":
      return [[property, `var(--xpui-ease-${formatValue(value)})`]];
    case "spring": {
      const spring = value as Spring;
      const time = `${Math.round(springDuration(spring) * 1000)}ms`;
      return [
        [property, springCurve(spring)],
        // near zero, not zero, under reduced motion: the events still fire
        [`${property}-duration`, `max(0.01ms, ${time} * var(--xpui-motion))`],
      ];
    }
    case "enum":
      return [[property, formatValue(value)]];
  }
}

/** A colour as CSS: a token becomes a reference to it, so it keeps following the look. */
export const colorCss = (value: ColorValue): string => (value.startsWith("#") ? value : `var(--xpui-${value})`);

/** Every custom property the piece's parameters drive, as one CSS rule. */
export function cssBlock(piece: Piece, values: Values, selector = `.xpui-${piece.name}`): string {
  const lines = piece.params
    .flatMap((param) => declarations(param, values[param.id]!))
    .map(([property, value]) => `  ${property}: ${value};\n`);
  return lines.length === 0 ? "" : `${selector} {\n${lines.join("")}}\n`;
}

/**
 * The attributes of the piece's root element. Only what differs from the defaults is written: the defaults live in the
 * piece's CSS and module, so the markup stays short and a piece on its defaults takes on the look around it.
 */
export function rootAttributes(piece: Piece, values: Values): Readonly<Record<string, string>> {
  const result: Record<string, string> = { class: `xpui-${piece.name}`, "data-xpui": piece.name };
  const style: string[] = [];
  for (const param of changedParams(piece, values)) {
    const value = values[param.id]!;
    if ("attr" in param.drives) result[param.drives.attr] = formatValue(value);
    else if ("option" in param.drives) result[optionAttribute(param.drives.option)] = formatValue(value);
    else style.push(...declarations(param, value).map(([property, text]) => `${property}: ${text}`));
  }
  return style.length === 0 ? result : { ...result, style: style.join("; ") };
}
