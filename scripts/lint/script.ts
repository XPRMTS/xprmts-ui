import ts from "typescript-ast";
import { camel } from "../../src/core/names.ts";
import { declaredIn } from "./rule.ts";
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
  /** Where the file is, from the top of the repo, with `/`: `src/behaviours/dialog.ts`. Empty for a source with no file. */
  readonly path: string;
  /** What the file's opening comment asks for with `xpui-lint:`. */
  readonly declared: readonly string[];
  readonly texts: readonly Text[];
  /** Every identifier, and every `["name"]` that reads like one. */
  readonly names: readonly Named[];
  readonly calls: readonly Call[];
  readonly settings: readonly Setting[];
  /** A value that is compared with a number next to 0 or to 1, and then set to its end. */
  readonly cutShort: readonly Named[];
  /** What a top-level `const name = "text"` holds, by name. A name that is declared anywhere a second time is left out. */
  readonly constants: ReadonlyMap<string, string>;
}

const TAKES_A_SELECTOR = /(?:^|\.)(?:querySelector(?:All)?|closest|matches)$/;

/** The `xpui-lint:` lines of the comments before the first statement, and nothing a string could hold. */
export const openingDeclarations = (source: string): string[] =>
  declaredIn((ts.getLeadingCommentRanges(source, 0) ?? []).map(({ pos, end }) => source.slice(pos, end)).join("\n"));

export function readScript(source: string, isDefinition: boolean, path = ""): Script {
  const file = ts.createSourceFile("piece.ts", source, ts.ScriptTarget.Latest, true);
  const lineOf = (position: number): number => file.getLineAndCharacterOfPosition(position).line + 1;
  const texts: Text[] = [];
  const names: Named[] = [];
  const calls: Call[] = [];
  const settings: Setting[] = [];
  const cutShort: Named[] = [];
  const declarations = new Map<string, number>();
  const topTexts: ts.VariableDeclaration[] = [];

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
    const near = isNearAnEnd(node);
    if (ts.isVariableDeclaration(node) || ts.isParameter(node)) for (const declared of namesIn(node.name)) declarations.set(declared, (declarations.get(declared) ?? 0) + 1);
    if (isTopLevelText(node)) topTexts.push(node);
    if (near !== undefined && isSetAfter(node, near)) cutShort.push({ name: near, line });
    if (ts.isPropertyAssignment(node)) settings.push({ name: propertyName(node.name), value: node.initializer, line });
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(node.left)) {
      settings.push({ name: node.left.name.text, value: node.right, line });
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  // a name that is declared again anywhere (a let, a parameter, a const in a function) could stand for another text at its use
  const constants = new Map<string, string>();
  for (const { name, initializer } of topTexts) {
    if (ts.isIdentifier(name) && declarations.get(name.text) === 1) constants.set(name.text, (initializer as ts.StringLiteralLike).text);
  }
  return { isDefinition, path, declared: openingDeclarations(source), texts, names, calls, settings, cutShort, constants };
}

/** Every name a declaration brings in, also from `{ a, b: [c] }`. */
function namesIn(name: ts.BindingName): string[] {
  if (ts.isIdentifier(name)) return [name.text];
  return name.elements.flatMap((element) => (ts.isOmittedExpression(element) ? [] : namesIn(element.name)));
}

/** `const name = "text"` at the top of the file: the only declaration that is certain to hold that text wherever the name is used. */
const isTopLevelText = (node: ts.Node): node is ts.VariableDeclaration & { initializer: ts.StringLiteralLike } =>
  ts.isVariableDeclaration(node) &&
  node.initializer !== undefined &&
  ts.isStringLiteralLike(node.initializer) &&
  (ts.getCombinedNodeFlags(node) & ts.NodeFlags.Const) !== 0 &&
  ts.isVariableDeclarationList(node.parent) &&
  ts.isVariableStatement(node.parent.parent) &&
  ts.isSourceFile(node.parent.parent.parent);

/** `now.run > 0.985`: the name of a value that is compared with a number just short of 0 or 1. */
function isNearAnEnd(node: ts.Node): string | undefined {
  if (!ts.isBinaryExpression(node) || !/^[<>]=?$/.test(node.operatorToken.getText())) return undefined;
  const isNear = (side: ts.Expression): boolean => {
    const number = numberIn(side);
    return number !== undefined && ((number > 0 && number <= 0.1) || (number >= 0.9 && number < 1));
  };
  const value = isNear(node.right) ? node.left : isNear(node.left) ? node.right : undefined;
  return value && (ts.isPropertyAccessExpression(value) ? value.name.text : ts.isIdentifier(value) ? value.text : undefined);
}

/** True where the same statement sets that value with `set({ run: 1 })`, or one after it does that has waited for it. */
function isSetAfter(node: ts.Node, name: string): boolean {
  let statement = node;
  while (!ts.isStatement(statement)) statement = statement.parent;
  const { parent } = statement;
  const waits = /\bawait\b/.test(statement.getText()) && ts.isBlock(parent);
  return [statement, ...(waits ? parent.statements.slice(parent.statements.indexOf(statement as ts.Statement) + 1) : [])].some((one) => setsToAnEnd(one, name));
}
function setsToAnEnd(node: ts.Node, name: string): boolean {
  if (ts.isCallExpression(node) && /(?:^|\.)set$/.test(calleeName(node))) {
    const [values] = node.arguments;
    if (values && ts.isObjectLiteralExpression(values) && values.properties.some((one) => ts.isPropertyAssignment(one) && propertyName(one.name) === name && numberIn(one.initializer) !== undefined)) return true;
  }
  return ts.forEachChild(node, (child) => setsToAnEnd(child, name)) ?? false;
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
