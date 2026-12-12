import type { Sheet } from "./css.ts";
import type { Script } from "./script.ts";

export interface Found {
  readonly line: number;
  readonly detail: string;
}

/** True for a custom property that something sets: the token stylesheet, the piece's own files or what the pieces share. */
export type IsSet = (name: string) => boolean;

/** One line of the house style that a machine can decide. It reads stylesheets, TypeScript, or both. */
export interface Rule {
  readonly id: string;
  readonly says: string;
  css?(sheet: Sheet, isSet: IsSet): Iterable<Found>;
  script?(script: Script): Iterable<Found>;
}
