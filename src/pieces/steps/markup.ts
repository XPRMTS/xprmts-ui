import { html, type Html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";

/** What the slice says on the way and on the last step, and what stands in its place when all is done. */
export interface StepsWords {
  readonly next?: string;
  readonly finish?: string;
  readonly done?: string;
}

/** Names in reading order. The first step is 1. Give `false` for the words when the page has its own way forward. */
export function stepsInside(names: readonly string[], step: number, problem = "", words: StepsWords | false = {}): Html {
  const count = names.length;
  if (count < 2 || !Number.isInteger(step) || step < 1 || step > count) throw new RangeError("Choose a step in a list of at least two.");
  const { next = "Next", finish = "Finish", done = "Done" } = words || { next: "", finish: "", done: "" };

  // A part lies there once in each colour with the words that belong to it, and each is cut off where its colour ends.
  const says = (what: Html): Html => html`<span class="xpui-steps__says">${what}</span>`;
  const fill = (colour: string, what: Html): Html => html`<span class="xpui-steps__fill" data-xpui-fill="${colour}" aria-hidden="true">${says(what)}</span>`;
  const layers = (name: string, number: string | number, word: string): Html => {
    const both = html`<span class="xpui-steps__number">${number}</span><span class="xpui-steps__name">${name}</span>`;
    return html`${fill("ahead", html`<span class="xpui-steps__word">${word}</span>`)}${fill("here", both)}${fill("behind", both)}`;
  };
  const parts = names.map((name, i) => html`<li class="xpui-steps__part" tabindex="-1" ${i + 1 === step ? html`aria-current="step"` : ""} ${i + 1 < step ? html`data-xpui-done` : ""}>
      <span class="xpui-steps__under">${says(html`<span class="xpui-steps__number" aria-hidden="true">${i + 1}</span><span class="xpui-steps__name">${name}</span>`)}</span>
      ${layers(name, i + 1, i ? next : "")}
      <button class="xpui-steps__back" type="button" aria-label="Back to ${name}" hidden></button>
    </li>`);

  return html`<div class="xpui-steps__bar" style="--xpui-steps-total: ${count}">
    <span class="xpui-steps__rest" aria-hidden="true"></span>
    <ol class="xpui-steps__list" role="list">${parts}</ol>
    <span class="xpui-steps__part xpui-steps__end" aria-hidden="true">${layers(done, "", finish)}</span>
    <span class="xpui-steps__size" aria-hidden="true">${[next, finish, done].map((word) => html`<span>${word}</span>`)}</span>
    ${words ? html`<button class="xpui-steps__next" type="button" data-xpui-next="${next}" data-xpui-finish="${finish}" aria-label="${next}" hidden></button>` : ""}
    ${names.map((name, i) => html`<button class="xpui-steps__look" type="button" aria-label="Show the name: ${name}" ${i + 1 === count ? html`data-xpui-end` : ""} hidden></button>`)}
  </div>
  <div class="xpui-steps__problem" id="xpui-steps-problem" ${problem ? "" : html`hidden`}>
    <span class="xpui-steps__message">${needsAttention()}<span class="xpui-steps__reason">${problem}</span></span>
  </div>`;
}
