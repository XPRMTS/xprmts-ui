import { createMount } from "../../core/runtime/index.ts";
import { mountStatusLights } from "../status-light/inside.ts";
import type { Status } from "../status-light/status-light.ts";
import { createStack } from "./stack.ts";

export { STACKED } from "./stack.ts";
export const defaults = {};

export const stateWords: Readonly<Record<Status, string>> = { online: "Online", busy: "Busy", away: "Away", offline: "Offline" };

/** Everybody by name, each with the state that is known: "Ada Lunmoor, Busy; Suna Kelbry". */
export const saidOf = (people: readonly { readonly name: string; readonly word?: string | undefined }[]): string => people.map(({ name, word }) => (word ? `${name}, ${word}` : name)).join("; ");

/** The letters lie behind each picture. One that doesn't load is taken away, or some browsers draw a torn page over them. */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  for (const picture of root.querySelectorAll<HTMLImageElement>(".xpui-avatar__picture")) {
    const look = (): void => void (picture.hidden = picture.complete && picture.naturalWidth === 0);
    for (const told of ["load", "error"]) picture.addEventListener(told, look, { signal });
    look();
  }

  const lights = mountStatusLights(root, signal);
  const people = [...root.querySelectorAll<HTMLElement>(".xpui-avatar__person")];
  const beside = root.querySelector(".xpui-avatar__status") !== null;
  const stack = createStack({ root, motion, signal });
  return {
    /** Someone's state has changed. `who` counts from 0 in a stack. `word` is for a page in another language. */
    set(state: Status, who = 0, word = stateWords[state]): void {
      const person = people[who];
      const light = lights.find(({ root: own }) => beside || own.closest(".xpui-avatar__person") === person);
      if (signal.aborted || !person || !light) return;
      light.set(state);
      if (beside) return; // beside a name the light has its own words, and says them
      const shown = person.querySelector(".xpui-avatar__state");
      if (shown) shown.textContent = word;
      const name = (one: HTMLElement): string => one.getAttribute("data-xpui-name") ?? "";
      const opener = root.querySelector(".xpui-avatar__opener");
      if (opener) opener.setAttribute("aria-label", saidOf(people.map((one) => ({ name: name(one), word: one.querySelector(".xpui-avatar__state")?.textContent ?? "" }))));
      else person.setAttribute("aria-label", saidOf([{ name: name(person), word }]));
    },
    /** Opens the stack, as a press does. One person alone has nothing to open. */
    open: (): void => stack?.open(),
    close: (): void => stack?.close(),
  };
});
