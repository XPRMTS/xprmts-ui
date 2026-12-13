import { html, type Html } from "../../core/index.ts";

/** One question and its answer, in plain words. An answer of several paragraphs is a list. */
export interface Asked {
  readonly question: string;
  readonly answer: string | readonly string[];
}

/**
 * Samples of our own: the ordering questions of an imagined print studio. No firm, no price, nothing that pretends to be a real
 * figure. Each answer stays at four lines or under in a 320px card, so the card stays under 355px with one of them open.
 */
export const SAMPLES: readonly Asked[] = [
  { question: "How long does an order take?", answer: "Most orders leave the studio within three working days, and delivery takes a few more." },
  { question: "Can I change my order?", answer: "Yes, until it goes to print. Write to us with the order number and what should change." },
  { question: "Do you ship outside the US?", answer: "Yes, to most countries. Shipping and any import fees are shown at checkout, never at the door." },
  { question: "How do I send something back?", answer: "Tell us within a month and we send a return label. Pack the print flat, as it came." },
  { question: "Is there a gift option?", answer: "Yes. Choose it at checkout and the parcel goes without a receipt, with a card for your own words." },
  { question: "What paper do you print on?", answer: "A heavy matte cotton paper that holds deep blacks and keeps its color for a long time." },
];

const two = (n: number): string => String(n).padStart(2, "0");
const between = (low: number, value: number, high: number): number => Math.min(high, Math.max(low, Number.isFinite(value) ? Math.round(value) : low));

/** As many samples as asked, from one to all of them. */
export const samples = (count: number): Asked[] => SAMPLES.slice(0, between(1, count, SAMPLES.length));

/**
 * The questions as the browser's own disclosure: a `details` for each, all of one `name`, so one stands open at a time, every
 * answer is in the page and find-in-page opens a closed one. `open` is the one open at first, from 0, or -1 for none. Give each
 * list on a page its own `name`: without a script, lists of one name close each other. The script turns every `summary` into a
 * button in a heading.
 */
export function answersMarkup(asked: readonly Asked[], { open = 0, name = "xpui-questions-answers" }: { open?: number; name?: string } = {}): Html {
  if (asked.length === 0) return html``; // no questions, nothing drawn: not an empty frame
  const at = Number.isFinite(open) ? Math.round(open) : -1;
  return html`<div class="xpui-questions-answers__frame">${asked.map(
    ({ question, answer }, i) =>
      html`<details class="xpui-questions-answers__item" name="${name}"${i === at ? html` open` : ""}><summary class="xpui-questions-answers__question"><span class="xpui-questions-answers__number" aria-hidden="true">${two(i + 1)}</span><span class="xpui-questions-answers__text">${question}</span></summary><div class="xpui-questions-answers__answer">${(typeof answer === "string" ? [answer] : answer).map((words) => html`<p>${words}</p>`)}</div></details>`,
  )}</div>`;
}
