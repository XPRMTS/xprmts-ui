import { figureOf, halfOf, inHalf, nearest, onStep, read, stepped, type Clock, type Half, type Limits } from "./clock.ts";

export interface Rules {
  readonly clock: Clock;
  readonly limits: Limits;
  /** There has to be a time, so it can't be cleared. */
  readonly isNeeded: boolean;
  /** Switched off, or only to be read. */
  readonly isLocked: boolean;
}

export interface Heard {
  /** Something is to be drawn anew. */
  show(): void;
  /** Someone has changed the time: `input` all the way, `change` once at the end. */
  tell(what: "input" | "change"): void;
  /** They asked for a time outside, and have the limit now. Or what they typed is no time, and the one before is back. */
  stopped(by: "from" | "until" | "nonsense"): void;
}

interface Stand {
  readonly time: number | undefined;
  /** am or pm, chosen before there is a time. */
  readonly chosen: Half | undefined;
}

export type State = ReturnType<typeof createState>;

/**
 * What the time is and how it changes, with no page in it. A change made by a person is told, one made by the page (`set`)
 * is not. `rules` is asked again each time, because a page can change them.
 */
export function createState(start: number | undefined, rules: () => Rules, { show, tell, stopped }: Heard) {
  let now: Stand = { time: start, chosen: undefined };
  let typing: { readonly before: Stand; readonly chosen: Half | undefined; readonly half: Half; readonly text: string; readonly isChanged: boolean } | undefined;
  let slide: { readonly before: Stand } | undefined;

  const half = (): Half | undefined => (now.time === undefined ? now.chosen : halfOf(now.time));

  function move(to: Stand): void {
    const isNew = to.time !== now.time;
    now = to;
    show();
    if (isNew) tell("input");
  }
  const moveTo = (time: number | undefined): void => move({ time, chosen: undefined });

  /** One step that is over at once. In the middle of a slide the end is still to come. What was being typed is taken first. */
  function pick(to: () => number): void {
    take(false);
    const before = now.time;
    const time = to();
    moveTo(time);
    if (!slide && now.time !== before) tell("change");
  }

  function within(time: number): number {
    const near = nearest(time, rules().limits);
    if (near !== time) stopped(near < time ? "until" : "from");
    return near;
  }

  function type(): void {
    if (typing) return;
    settle();
    typing = { before: now, chosen: now.chosen, half: half() ?? "am", text: now.time === undefined ? "" : figureOf(now.time, rules().clock), isChanged: false };
    show();
  }

  const isAllowed = (time: number): boolean => nearest(time, rules().limits) === time;

  /** Where the limits leave one half of the day only, a time without am or pm is in that one: from 8 to 18, "2" is 2 pm. Whoever pressed am or pm has said it. */
  function found({ text, half, chosen }: { readonly text: string; readonly half: Half; readonly chosen: Half | undefined }) {
    const its = read(text, rules().clock, half);
    if (!its?.isOpen || chosen || isAllowed(its.time)) return its;
    const other = (its.time + 720) % 1440;
    return isAllowed(other) ? { ...its, time: other } : its;
  }

  /** While someone types, the piece follows only a time that is whole and allowed. */
  function follow(): void {
    const its = typing && found(typing);
    if (its?.isWhole && isAllowed(its.time)) moveTo(its.time);
    else show();
  }

  /** The end of typing. It has to come before the focus moves: what loses the focus takes what is typed. `isLast`: nothing else is picked instead. */
  function take(isLast = true): void {
    if (!typing) return;
    const { before, chosen, isChanged, text } = typing;
    const its = isChanged ? found(typing) : undefined;
    typing = undefined;
    if (its) moveTo(within(its.time));
    else {
      move(before.time === undefined ? { time: undefined, chosen } : before);
      if (isLast && isChanged && text.trim() !== "") stopped("nonsense");
    }
    if (now.time !== before.time) tell("change");
  }

  function giveUp(): void {
    if (!typing) return;
    const { before } = typing;
    typing = undefined;
    move(before);
  }

  function settle(): void {
    if (!slide) return;
    const { before } = slide;
    slide = undefined;
    show();
    if (now.time !== before.time) tell("change");
  }

  function takeBack(): void {
    if (!slide) return;
    const { before } = slide;
    slide = undefined;
    move(before);
  }

  /** What a person does. On a piece that is locked it does nothing. */
  const ifFree =
    <Given extends unknown[]>(action: (...given: Given) => void) =>
    (...given: Given): void => void (rules().isLocked || action(...given));

  return {
    get time() {
      return now.time;
    },
    /** am or pm. Undefined while there is no time and none was chosen for it. */
    get half() {
      return typing?.half ?? half();
    },
    get isTyping() {
      return typing !== undefined;
    },
    get isSliding() {
      return slide !== undefined;
    },

    /** The page says what the time is. It ends what was under way. */
    set(time: number | undefined): void {
      typing = slide = undefined;
      now = { time, chosen: undefined };
      show();
    },
    /** It was locked under someone's hand. */
    stop(): void {
      giveUp();
      takeBack();
    },

    /** An hour is pressed, 0 to 23. The minutes stay, and from nothing it is the full hour. */
    pickHour: ifFree((hour: number) => pick(() => within(hour * 60 + (now.time ?? 0) % 60))),
    /** A minute of the same hour is pressed. */
    pickMinute: ifFree((minute: number) => void (now.time !== undefined && pick(() => within(now.time! - (now.time! % 60) + minute)))),
    /** am or pm is pressed. The one that is chosen already stays, and with no time yet it counts for what is typed next. */
    choose: ifFree((to: Half) => {
      if (!rules().clock.isTwelve) return;
      if (typing) {
        typing = { ...typing, half: to, chosen: to, isChanged: true };
        return follow();
      }
      if (now.time === undefined) return move({ time: undefined, chosen: to });
      if (halfOf(now.time) !== to) pick(() => within(inHalf(now.time!, to)));
    }),
    /** By key: to the next quarter or step, or an hour on. `present` is where it begins when there is no time yet. */
    step: ifFree((way: 1 | -1, by: "step" | "hour", present: number) => {
      const { limits } = rules();
      pick(() => now.time === undefined ? onStep(present, limits) : stepped(now.time, way, by, limits));
    }),
    toEnd: ifFree((end: "from" | "last") => pick(() => rules().limits[end])),
    clear: ifFree(() => {
      if (rules().isNeeded) return;
      const before = typing?.before.time ?? now.time;
      typing = undefined;
      moveTo(undefined);
      if (before !== undefined) tell("change");
    }),

    /** A hand is on it: `begin`, then `slideTo` with any number, then `settle`, or `takeBack` when the page scrolls instead. */
    begin: ifFree(() => {
      take(false);
      slide ??= { before: now };
    }),
    slideTo: ifFree((time: number) => {
      if (!slide || !Number.isFinite(time)) return;
      const to = onStep(time, rules().limits);
      if (to !== now.time) moveTo(to);
    }),
    settle,
    takeBack,

    /** Typing begins, then the whole text after every key, then `take` or `giveUp`. */
    type: ifFree(type),
    typed: ifFree((text: string) => {
      type();
      typing = { ...typing!, text, isChanged: true };
      follow();
    }),
    take: (): void => take(),
    giveUp,
  };
}
