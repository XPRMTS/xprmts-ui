import { attributes, html, type Html } from "../../core/index.ts";
import { statusDrawing, statusInside } from "../status-light/markup.ts";
import type { Status } from "../status-light/status-light.ts";
import { saidOf, STACKED, stateWords } from "./avatar.ts";

export interface Person {
  readonly name: string;
  readonly letters: string;
  /** Without one, or when it doesn't load, the letters show. */
  readonly picture?: string;
  /** Leave it out where you don't know. */
  readonly state?: Status;
}

/** The light lies beside the face and not in it, so that its glow is never cut off at the corner. */
const square = ({ letters, picture, state }: Person, hasLight: boolean): Html =>
  html`<span class="xpui-avatar__square"><span class="xpui-avatar__face"><span class="xpui-avatar__letters">${letters}</span>${
    picture ? html`<img class="xpui-avatar__picture" alt="" draggable="false" ${attributes({ src: picture })}>` : ""
  }</span>${state && hasLight ? statusDrawing({ state, className: "xpui-avatar__light" }) : ""}</span>`;

/**
 * One person, or several in a stack. A press opens the stack: everyone in it comes out, and stands there whole, with the name. `named`
 * is for somebody whose name stands beside it: it is heard once. Two stacks may have the same `id`: the script tells them apart.
 */
export function avatarBlock(people: readonly Person[], named = false, words = stateWords, id = "xpui-avatar-people"): Html {
  const [first] = people;
  if (!first) return html``;
  if (people.length === 1 || named) {
    const says = named ? { "aria-hidden": "true" } : { role: "img", "aria-label": saidOf([{ name: first.name, word: first.state && words[first.state] }]), "data-xpui-name": first.name };
    return html`<span class="xpui-avatar__person" ${attributes(says)}>${square(first, !named)}</span>`;
  }
  const more = people.length - STACKED;
  const opener = attributes({ class: "xpui-avatar__opener", type: "button", "aria-expanded": "false", popovertarget: id, "aria-label": saidOf(people.map(({ name, state }) => ({ name, word: state && words[state] }))) });
  // the button says everybody already, so the list is not read a second time
  return html`<span class="xpui-avatar__stack" style="--xpui-avatar-shown: ${Math.min(STACKED, people.length)}"><button ${opener}></button><span ${attributes({ class: "xpui-avatar__people", id, popover: "manual", "aria-hidden": "true" })}><span class="xpui-avatar__ground"></span><span class="xpui-avatar__list" data-xpui-scroll>${people.map(
    (person, i) =>
      html`<span class="xpui-avatar__person" data-xpui-name="${person.name}" style="--xpui-avatar-i: ${i}">${square(person, true)}<span class="xpui-avatar__who">${person.name}${person.state ? html`<span class="xpui-avatar__state">${words[person.state]}</span>` : ""}</span></span>`,
  )}</span></span></span>${more > 0 ? html`<span class="xpui-avatar__more" aria-hidden="true">+${more}</span>` : ""}`;
}

/** The name beside the block. With a `state` there is a line with its light and its word, and a screen reader hears when it changes. */
export function avatarWords(name: string, state?: Status, words = stateWords): Html {
  const shows = attributes({ class: "xpui-status-light xpui-avatar__status", ...(state !== "online" && state && { "data-xpui-state": state }) });
  return html`<span class="xpui-avatar__words"><span class="xpui-avatar__name">${name}</span>${state ? html`<span ${shows}>${statusInside({ state, words, of: name })}</span>` : ""}</span>`;
}
