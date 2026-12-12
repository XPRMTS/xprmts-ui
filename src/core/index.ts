/** What a piece's definition, the studio page and the exports use. Code that runs inside a piece uses ./runtime. */
export { pieceFiles, sharedFiles, type PieceFiles } from "./built-files.ts";
export { attributes, html, Html } from "./html.ts";
export { normalizeValue, normalizeValues, type Values } from "./normalize.ts";
export type {
  BoolParam,
  ColorParam,
  ColorValue,
  Drives,
  EasingParam,
  EnumParam,
  NumberParam,
  Option,
  Param,
  ParamValue,
  SpringParam,
  ValuesOf,
} from "./params.ts";
export { definePiece, type Piece, type PieceDefinition, type PieceValues, type Preset, type RawValues } from "./piece.ts";
export { addTarget, listTargets, render, type RenderOptions, type Target } from "./render.ts";
export { colorCss, cssBlock, rootAttributes } from "./root.ts";
export { decode, encode } from "./share.ts";
export { defineSpring, springCurve, springDuration, springLimits, springMotion, type Spring } from "./spring.ts";
