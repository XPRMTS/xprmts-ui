import { html, type Html } from "../../core/index.ts";

export interface Change {
  /** What kind of change, in a word: "Added", "Changed", "Fixed". Use sentence case. */
  readonly kind: string;
  readonly words: string;
}

export interface Release {
  readonly version: string;
  /** The day it came out, as an ISO date: `2026-12-08`. */
  readonly date: string;
  readonly changes: readonly Change[];
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** `2026-12-08` read as year, month and day, or a RangeError: a date that is not one is never shown. */
function dayOf(iso: string): { year: number; month: number; day: number } {
  const [, year, month, day] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) ?? [];
  const parts = { year: Number(year), month: Number(month), day: Number(day) };
  const real = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  if (year === undefined || real.getUTCFullYear() !== parts.year || real.getUTCMonth() !== parts.month - 1 || real.getUTCDate() !== parts.day)
    throw new RangeError(`"${iso}" is not a date written as 2026-12-08`);
  return parts;
}

const two = (n: number): string => String(n).padStart(2, "0");

/** As people in the US write it: 12/08/2026. */
export function usDate(iso: string): string {
  const { year, month, day } = dayOf(iso);
  return `${two(month)}/${two(day)}/${year}`;
}

/** As it is said: December 8, 2026. */
export function spokenDate(iso: string): string {
  const { year, month, day } = dayOf(iso);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

export function shortDate(iso: string): string {
  const { year, month, day } = dayOf(iso);
  return `${MONTHS[month - 1]!.slice(0, 3)} ${day}, ${year}`;
}

const count = (n: number): string => `${n} ${n === 1 ? "change" : "changes"}`;

/**
 * The boards, newest first. The newest stands open and carries the color; the rest are shut, and each opens on its own.
 * Every release's notes are in the page: without a script each board is the browser's own disclosure, and find in page opens one.
 */
export function releaseBoards(releases: readonly Release[]): Html {
  return html`${releases.map(({ version, date, changes }, i) => {
    const latest = i === 0;
    const name = `Version ${version} ${latest ? "Latest" : count(changes.length)} ${shortDate(date)}${latest ? ", " + count(changes.length) : ""}`;
    return html`<li class="xpui-release-notes__board"${latest ? html` data-xpui-latest` : ""}><details class="xpui-release-notes__slate"${latest ? html` open` : ""}><summary class="xpui-release-notes__head" aria-label="${name}"><span class="xpui-release-notes__stick" aria-hidden="true"></span><span class="xpui-release-notes__number">${version}</span> <span class="xpui-release-notes__tag">${latest ? "Latest" : count(changes.length)}</span> <time class="xpui-release-notes__date" datetime="${date}">${shortDate(date)}</time></summary><div class="xpui-release-notes__notes"><ul class="xpui-release-notes__list">${changes.map(
      ({ kind, words }) => html`<li class="xpui-release-notes__change"><span class="xpui-release-notes__kind">${kind}</span> <span class="xpui-release-notes__words">${words}</span></li>`,
    )}</ul></div></details></li>`;
  })}`;
}

/** Ours, and plainly samples: an imagined proofing app. No real product, firm or figure. */
export const SAMPLE_RELEASES: readonly Release[] = [
  {
    version: "2.4.0",
    date: "2026-12-08",
    changes: [
      { kind: "Added", words: "Two proofs side by side." },
      { kind: "Changed", words: "Paper names on the order." },
      { kind: "Fixed", words: "Crop marks hold at 300 dpi." },
    ],
  },
  {
    version: "2.3.1",
    date: "2026-11-19",
    changes: [
      { kind: "Fixed", words: "Uploads stuck at 99%." },
      { kind: "Fixed", words: "Local dates in exports." },
    ],
  },
  {
    version: "2.3.0",
    date: "2026-11-02",
    changes: [
      { kind: "Added", words: "A note for the printer." },
      { kind: "Changed", words: "Color profiles sorted by name." },
    ],
  },
  {
    version: "2.2.0",
    date: "2026-10-14",
    changes: [
      { kind: "Added", words: "A dark ground for the viewer." },
      { kind: "Fixed", words: "Long file names wrap." },
    ],
  },
];
