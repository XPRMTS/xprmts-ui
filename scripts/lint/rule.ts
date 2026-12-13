import type { Sheet } from "./css.ts";
import type { Script } from "./script.ts";

export interface Found {
  readonly line: number;
  readonly detail: string;
}

/**
 * What a file asks for in its own opening comment, one `xpui-lint: name arguments` per line. An exception is only ever asked for
 * there, beside the thing it belongs to, and each rule that grants one also checks that the file has the right to it.
 */
export const declaredIn = (comments: string): string[] =>
  [...comments.matchAll(/^[\s/*]*xpui-lint:[ \t]*(.+?)[ \t]*(?:\*\/)?$/gm)].map(([, text]) => text!);

/** True for a custom property that something sets: the token stylesheet, the piece's own files or what the pieces share. */
export type IsSet = (name: string) => boolean;

/** One line of the house style that a machine can decide. It reads stylesheets, TypeScript, or both. */
export interface Rule {
  readonly id: string;
  readonly says: string;
  css?(sheet: Sheet, isSet: IsSet): Iterable<Found>;
  script?(script: Script): Iterable<Found>;
}
