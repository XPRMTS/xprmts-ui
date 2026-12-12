import ts from "typescript";
import { camel } from "../../src/core/names.ts";
import { GAP } from "./values.ts";

/** A string or a whole template, with `GAP` where its expressions go. */
export interface Text {
  readonly text: string;
  readonly line: number;
  /** An argument of querySelector and its kin, where `#face` is an id. */
  readonly isSelector: boolean;
  /** The line of a character of `text`. */
  lineAt(index: number): number;
}

export interface Named {
  readonly name: string;
  readonly line: number;
}

export interface Call extends Named {
  readonly args: readonly ts.Expression[];
}

/**
 * The ways a module sets something: `{ name: value }`, `thing.name = value`, `setAttribute("name", value)` and
 * `setProperty("name", value)`. The last two are named as the others are: `border-radius` reads `borderRadius`.
 */
export interface Setting extends Named {
  readonly value: ts.Expression;
}

/** The parts of a TypeScript file that the rules look at. Comments are not among them. */
export interface Script {
  /** piece.ts holds the parameters, where a default has to be a plain value. */
  readonly isDefinition: boolean;
  readonly texts: readonly Text[];
  /** Every identifier, and every `["name"]` that reads like one. */
  readonly names: readonly Named[];
  readonly calls: readonly Call[];
  readonly settings: readonly Setting[];
}

const TAKES_A_SELECTOR = /(?:^|\.)(?:querySelector(?:All)?|closest|matches)$/;

export function readScript(source: string, isDefinition: boolean): Script {
  const file = ts.createSourceFile("piece.ts", source, ts.ScriptTarget.Latest, true);
  const lineOf = (position: number): number => file.getLineAndCharacterOfPosition(position).line + 1;
  const texts: Text[] = [];
  const names: Named[] = [];
  const calls: Call[] = [];
  const settings: Setting[] = [];

  const visit = (node: ts.Node): void => {
    const line = lineOf(node.getStart(file));
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    if (ts.isIdentifier(node)) names.push({ name: node.text, line });
    if (ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression)) names.push({ name: node.argumentExpression.text, line });
    if (ts.isStringLiteralLike(node)) texts.push(makeText([{ text: node.text, line }], isSelector(node)));
    if (ts.isTemplateExpression(node)) {
      const chunks = [node.head, ...node.templateSpans.map(({ literal }) => literal)];
      texts.push(makeText(chunks.map((chunk) => ({ text: chunk.text, line: lineOf(chunk.getStart(file)) })), isSelector(node)));
    }
    if (ts.isCallExpression(node)) {
      const call = { name: calleeName(node), args: [...node.arguments], line };
      calls.push(call);
      const [name, value] = call.args;
      if (/\.set(?:Attribute|Property)$/.test(call.name) && value && name && ts.isStringLiteralLike(name)) {
        settings.push({ name: name.text.startsWith("--") ? name.text : camel(name.text), value, line });
      }
    }
    if (ts.isPropertyAssignment(node)) settings.push({ name: propertyName(node.name), value: node.initializer, line });
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(node.left)) {
      settings.push({ name: node.left.name.text, value: node.right, line });
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return { isDefinition, texts, names, calls, settings };
}

const isSelector = ({ parent }: ts.Node): boolean => ts.isCallExpression(parent) && TAKES_A_SELECTOR.test(calleeName(parent));

/** `classList.add` for `button.classList.add(...)`: the last two names are enough to tell calls apart. */
function calleeName({ expression }: ts.CallExpression): string {
  if (expression.kind === ts.SyntaxKind.ImportKeyword) return "import";
  return expression.getText().split(".").slice(-2).join(".");
}

const propertyName = (name: ts.PropertyName): string => (ts.isIdentifier(name) || ts.isStringLiteralLike(name) ? name.text : "");

function makeText(chunks: readonly { text: string; line: number }[], isSelector: boolean): Text {
  const starts: { index: number; line: number; text: string }[] = [];
  let text = "";
  for (const chunk of chunks) {
    if (starts.length > 0) text += GAP;
    starts.push({ index: text.length, line: chunk.line, text: chunk.text });
    text += chunk.text;
  }
  return {
    text,
    line: starts[0]!.line,
    isSelector,
    lineAt(index) {
      const chunk = starts.findLast((start) => start.index <= index) ?? starts[0]!;
      return chunk.line + chunk.text.slice(0, index - chunk.index).split("\n").length - 1;
    },
  };
}

/** True when a setting is turned on, or worked out: anything but a plain `false`. */
export const isOn = (node: ts.Expression): boolean => node.kind !== ts.SyntaxKind.FalseKeyword;

/** The value of a plain number, or undefined for anything that is worked out. */
export const numberIn = (node: ts.Expression | undefined): number | undefined => (node && ts.isNumericLiteral(node) ? Number(node.text) : undefined);

/** A string, or a template with `GAP` where its expressions go. Undefined for anything else. */
export function stringIn(node: ts.Expression | undefined): string | undefined {
  if (node && ts.isTemplateExpression(node)) return [node.head, ...node.templateSpans.map(({ literal }) => literal)].map(({ text }) => text).join(GAP);
  return node && ts.isStringLiteralLike(node) ? node.text : undefined;
}
