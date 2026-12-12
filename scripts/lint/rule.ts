import type { Sheet } from "./css.ts";
import type { Script } from "./script.ts";

export interface Found {
  readonly line: number;
  readonly detail: string;
}

/** One line of the house style that a machine can decide. It reads stylesheets, TypeScript, or both. */
export interface Rule {
  readonly id: string;
  readonly says: string;
  css?(sheet: Sheet): Iterable<Found>;
  script?(script: Script): Iterable<Found>;
}
