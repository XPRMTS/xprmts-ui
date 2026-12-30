import { attributes, html, type Html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";
import { icon } from "../button/icons.ts";
import { buttonMarkup } from "../button/markup.ts";
import { drawLine, readLine } from "./line.ts";

export interface CardStop {
  readonly name: string;
  /** What belongs to it: a time, a length. */
  readonly note?: string;
  /** The same once the card is kept: "9:30" in place of "0 km". */
  readonly then?: string;
}

/** A picture that is one line, such as a route, a curve of heat or a day. In use it is pulled straight, and its stops are read. */
export interface CardLine {
  /** `"0,78* 10,60 34,40* 100,14*"`: its points in hundredths of the width and the height, with a star at every stop. */
  readonly points: string;
  /** From point to point in straight lines, as for free and taken hours. */
  readonly hasCorners?: boolean;
  /** One for every star, in the same order. */
  readonly stops: readonly CardStop[];
  /** What lies behind the line, so that one sees at once what it is: "area" fills what is under it. Or a broad band of your own, as a river beside a way: a path in the same hundredths. */
  readonly behind?: "area" | { readonly band: string };
  /** What the picture shows, for someone who can't see it. */
  readonly says: string;
}

interface Words {
  readonly title: string;
  readonly text?: string;
  /** A line with stops, or a drawing of your own that takes its colour from `currentColor`. */
  readonly picture?: CardLine | Html;
  /** The level of its title among the headings of the page. */
  readonly level?: 2 | 3 | 4 | 5 | 6;
  /** CSS class supplied by the parent component. */
  readonly className?: string;
}

/** With one or two actions. */
export interface CardWithActions extends Words {
  readonly act: {
    readonly label: string;
    readonly working?: string;
    readonly failed?: string;
    /** The sentence for work that went wrong. It is there from the start, so the card has the room for it. */
    readonly trouble: string;
    /** For a form, where no script runs: `type`, `form`, `name`. */
    readonly extra?: Readonly<Record<string, string>>;
  };
  /** The card once that is done. */
  readonly then: { readonly kept: string; readonly text?: string; readonly undo?: string; readonly extra?: Readonly<Record<string, string>> };
  /** A second action beside it: one of our quiet buttons, or a copy button. */
  readonly other?: Html;
  /** A server can send a card that was kept before. */
  readonly isKept?: boolean;
  readonly link?: never;
}

/** As a whole a link. Never with a button in it. */
export interface CardAsLink extends Words {
  readonly link: { readonly href: string; readonly label: string };
  readonly act?: never;
  readonly then?: never;
  readonly other?: never;
  readonly isKept?: never;
}

/** Only to read. */
export interface CardToRead extends Words {
  readonly link?: never;
  readonly act?: never;
  readonly then?: never;
  readonly other?: never;
  readonly isKept?: never;
}

export type CardMarkup = CardWithActions | CardAsLink | CardToRead;

/** A card inside another piece or a list. It has no `data-xpui`: what is around it mounts it, with `mountCards` from inside.ts. */
export function cardMarkup({ className, ...card }: CardMarkup): Html {
  const root = attributes({
    class: className === undefined ? "xpui-card" : `xpui-card ${className}`,
    ...(!card.act && { "data-xpui-kind": card.link ? "link" : "read" }),
    ...(card.isKept && { "data-xpui-state": "kept" }),
  });
  return cardTag(root, card);
}

const tick = html`<svg class="xpui-card__tick" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.4 8.4l3 3 6.2-6.6"/></svg>`;

const isLine = (picture: CardLine | Html): picture is CardLine => "points" in picture;

type Side = "now" | "then";

/** The line, and the list that it becomes. A list that nobody sees yet is read out all the same, so the drawing needs no words. */
function plate(picture: CardLine | Html, side: Side, { isStraight, hasList }: { readonly isStraight: boolean; readonly hasList: boolean }): Html {
  if (!isLine(picture)) return html`<div class="xpui-card__plate">${picture}</div>`;
  const { points, hasCorners = false, stops, behind, says } = picture;
  const line = readLine(points, hasCorners);
  const { way, stops: dots } = drawLine(line, isStraight ? 1 : 0);
  // while it is a picture, its first and its last stop have their names, on the side where the line does not go
  const ends = side === "then" || isStraight ? [] : line.spots.flatMap(({ x, y, isStop }, i, all) => (isStop ? [{ x, y, goesDown: [all[i - 1], all[i + 1]].every((next) => !next || next.y > y) }] : []));
  const names = ends.flatMap(({ x, y, goesDown }, i) =>
    i === 0 || i === ends.length - 1
      ? [html`<span class="xpui-card__end"${x > 85 ? html` data-xpui-at="end"` : x > 15 ? html` data-xpui-at="middle"` : ""}${goesDown ? html` data-xpui-above` : ""} style="--xpui-card-x: ${x}%; --xpui-card-y: ${y}%">${stops[i]?.name ?? ""}</span>`]
      : [],
  );
  const under = side === "now" && !isStraight && behind ? (behind === "area" ? html`<path class="xpui-card__behind" d="${`${way}H120V140H-20V${line.spots[0]?.y ?? 0}z`}"/>` : html`<path class="xpui-card__behind" data-xpui-band d="${behind.band}"/>`) : "";
  const about = attributes({
    "data-xpui-points": points,
    ...(hasCorners && { "data-xpui-corners": "" }),
    ...(hasList ? { "aria-hidden": "true" } : { role: "img", "aria-label": says }),
  });
  const list = hasList
    ? html`<ol class="xpui-card__list" aria-label="${says}">${stops.map(
        ({ name, note, then }, i) => html`<li class="xpui-card__stop" style="--xpui-card-i: ${i}"><span>${name}</span><span class="xpui-card__note"${side === "then" && then !== undefined ? html` data-xpui-new` : ""}>${(side === "then" ? then : undefined) ?? note ?? ""}</span></li>`,
      )}</ol>`
    : "";
  return html`<div class="xpui-card__plate"><svg class="xpui-card__line" viewBox="0 0 100 100" preserveAspectRatio="none" ${about}>${under}<path class="xpui-card__way" d="${way}"/><path class="xpui-card__dots" d="${dots}"/><path class="xpui-card__holes" d="${dots}"/></svg>${names.length > 0 ? html`<div class="xpui-card__ends" aria-hidden="true">${names}</div>` : ""}${list}</div>`;
}

/** Any of the three, with what the others have left out. */
interface AnyCard extends Omit<Words, "className"> {
  readonly act?: CardWithActions["act"] | undefined;
  readonly then?: CardWithActions["then"] | undefined;
  readonly other?: Html | undefined;
  readonly link?: CardAsLink["link"] | undefined;
  readonly isKept?: boolean | undefined;
}

/** `root` already says the kind and whether it is kept, as a piece's own root does. */
export function cardTag(root: Html, { title, text, picture, level = 3, act, then, other, link, isKept = false }: AnyCard): Html {
  const heading = (inside: string | Html): Html => html`<h${level} class="xpui-card__title">${inside}</h${level}>`;
  const words = (inside: string | Html, says: readonly (Html | string)[]): Html => html`<div class="xpui-card__words">${heading(inside)}<div class="xpui-card__says">${says}</div></div>`;
  const told = (say: string | undefined): Html | string => (say === undefined ? "" : html`<p class="xpui-card__text">${say}</p>`);

  const now = html`<div class="xpui-card__side xpui-card__now"${isKept ? html` inert` : ""}>${
    picture ? plate(picture, "now", { isStraight: !act && !link, hasList: !act }) : ""
  }${words(link ? html`<a class="xpui-card__link" draggable="false" ${attributes({ href: link.href })}>${title}</a>` : title, [
    told(text),
    act ? html`<p class="xpui-card__trouble">${needsAttention()}<span class="xpui-card__why">${act.trouble}</span></p>` : "",
  ])}${
    act && then
      ? html`<div class="xpui-card__foot">${buttonMarkup({
          label: act.label,
          ...(act.working !== undefined && { working: act.working }),
          done: then.kept,
          failed: act.failed ?? "Try again",
          className: "xpui-card__act",
          ...(act.extra && { extra: act.extra }),
        })}${other ?? ""}</div>`
      : link
        ? html`<div class="xpui-card__foot"><span class="xpui-card__leads" aria-hidden="true">${link.label}${icon("arrow")}</span></div>`
        : ""
  }</div>`;
  if (!then) return html`<article ${root}><div class="xpui-card__panel xpui-corner">${now}</div></article>`;

  const undo = then.undo ?? "Undo";
  const after = html`<div class="xpui-card__side xpui-card__then"${isKept ? "" : html` inert`}>${picture ? plate(picture, "then", { isStraight: isKept, hasList: true }) : ""}${words(title, [told(then.text)])}<div class="xpui-card__foot"><p class="xpui-card__kept">${tick}<span class="xpui-card__is">${then.kept}</span></p>${buttonMarkup({
    label: undo,
    kind: "quiet",
    className: "xpui-card__undo",
    extra: { "aria-label": `${undo}: ${title}`, ...then.extra },
  })}</div></div>`;
  return html`<article ${root}><div class="xpui-card__panel xpui-corner">${now}${after}</div></article>`;
}
