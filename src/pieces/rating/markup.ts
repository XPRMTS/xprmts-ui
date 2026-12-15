import { html, type Html } from "../../core/index.ts";

type Rating = { name: string; label: string; value: number; step?: 0.5 | 1 } | { average: number };

// A flame: the long tip leans a little to the right, the left side bends in under it and out again in a small shoulder. The foot stays on the same line at every height.
const shape = "M12 22C8 22 5.2 19.3 5.2 15.4C5.2 12.6 6.5 10.8 8 9.3C8.3 10.6 8.8 11.4 9.7 11.8C9.3 8 10.4 4.6 12.6 1.6C13.4 4.2 15 5.8 16.3 7.6C17.7 9.4 18.8 12 18.8 15.4C18.8 19.3 16 22 12 22Z";

function signs(score?: number): Html {
  return html`<span class="xpui-rating__signs" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => {
    const level = Math.min(1, Math.max(0, (score ?? 0) - i));
    // The empty outline always stays behind, so a half flame reads as part of a whole one. It lets go only as the flame fills it.
    const outline = Math.max(0, 1 - Math.max(0, level - 0.5) * 2);
    return html`<svg class="xpui-rating__sign" viewBox="0 0 24 24" aria-hidden="true">
      <path class="xpui-rating__empty" d="${shape}"${outline < 1 ? html` style="opacity: ${outline}"` : ""}/>
      <g class="xpui-rating__fire" style="--xpui-rating-level: ${level}">
        <path d="${shape}"/>
        ${score === undefined ? html`<path class="xpui-rating__heart" d="M12 19.5C7.4 19.5 7.8 14.8 12.4 11C12.9 13.8 15.4 14.9 15.4 16.5C15.4 18.3 14 19.5 12 19.5Z"/>` : ""}
      </g>
    </svg>`;
  })}</span>`;
}

export function ratingTag(root: Html, rating: Rating): Html {
  const within = (n: number): number => Number.isFinite(n) ? Math.min(5, Math.max(0, n)) : 0;
  if ("average" in rating) {
    const score = within(rating.average).toFixed(1);
    return html`<span ${root} role="img" aria-label="Average rating, ${score} of 5">
      ${signs(Math.round(Number(score) * 2) / 2)}<span class="xpui-rating__score" aria-hidden="true">${score}</span>
    </span>`;
  }

  const { name, label, value, step = 0.5 } = rating;
  const scores = Array.from({ length: 5 / step + 1 }, (_, i) => i * step);
  // The browser hits these adjoining strips in writing order, even on a scaled page.
  return html`<span ${root}>
    <input class="xpui-rating__input" type="range" name="${name}" aria-label="${label}" min="0" max="5" step="${step}" value="${Math.round(within(value) / step) * step}">
    <span class="xpui-rating__row" aria-hidden="true">
      ${signs()}
      <span class="xpui-rating__steps">${scores.slice(1).map((n) => html`<span data-xpui-score="${n}"></span>`)}</span>
    </span>
    <span class="xpui-rating__score" aria-hidden="true">${scores.map((n) => html`<span>${n === 0 ? "–" : n.toFixed(step === 1 ? 0 : 1)}</span>`)}</span>
  </span>`;
}
