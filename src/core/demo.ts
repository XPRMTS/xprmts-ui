import { watchMotion } from "./runtime/motion.ts";

export interface Stage {
  /** Lets `ms` pass. `tell` hears on every frame how much of it has, from 0 to 1. It is measured, so a piece may show it. */
  wait(ms: number, tell?: (share: number) => void): Promise<void>;
}

/** Uses the piece as its own calls allow. It keeps time only with `wait`: whoever stops the scene stops it there. */
export type Scene<Copy> = (copy: Copy, stage: Stage) => Promise<void>;

/** A part that makes no sense for this piece, and why, in a short sentence. */
export interface None {
  readonly none: string;
}

/**
 * How a piece shows itself on the library's site: `src/pieces/<name>/demo.ts` exports one as `demo`. It stands in for the
 * page around the piece, with the calls that anyone has who copies it. Nothing that is built or copied has it inside.
 */
export interface Demo<Copy> {
  /** What the page says back when someone uses the piece: the event it waits for, and each ending under its name, the usual one first. */
  readonly answer: { readonly on: string; readonly endings: Readonly<Record<string, Scene<Copy>>> } | None;
  /** One calm movement it makes by itself. */
  readonly play: Scene<Copy> | None;
  /**
   * The lines a developer writes to connect the piece to their own work, on the page they copied: its script has mounted the
   * piece already, and `XPUI.<piece>.mount(root)` gives that copy. A call of their own is marked `// your own work`.
   */
  readonly connect: string | None;
  /** Puts the piece back as it was, from anywhere in a scene. */
  rest(copy: Copy): void;
}

export interface Show {
  /** Answers someone who used the piece. The usual ending, unless another is named. Resolves when it is over or stopped. */
  answer(ending?: string): Promise<void>;
  /**
   * Plays, and ends at rest. A touch, a key or the focus ends it at once, and the piece is theirs. It does nothing where less
   * movement is asked for, while someone has the focus in it, or while it answers.
   */
  play(): Promise<void>;
  /** Ends either, at any moment, and puts the piece at rest. Call it before `destroy()`. */
  stop(): void;
}

const isNone = (part: object | string): part is None => typeof part === "object" && "none" in part;

function waitUntil(signal: AbortSignal): Stage["wait"] {
  return (ms, tell) =>
    new Promise((resolve, reject) => {
      if (signal.aborted) return reject(signal.reason);
      let began: number | undefined;
      const step = (now: number): void => {
        if (signal.aborted) return;
        began ??= now;
        const share = Math.min(1, (now - began) / ms);
        tell?.(share);
        if (signal.aborted) return;
        if (share < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
      signal.addEventListener("abort", () => reject(signal.reason));
    });
}

/** For the site: shows one mounted copy of a piece with the piece's own demo. */
export function showDemo<Copy extends { readonly root: HTMLElement }>(demo: Demo<Copy>, copy: Copy): Show {
  let running: { readonly life: AbortController; readonly plays: boolean } | undefined;

  function end(): void {
    running?.life.abort();
    running = undefined;
  }
  function stop(): void {
    end();
    demo.rest(copy);
  }

  async function run(scene: Scene<Copy>, plays: boolean): Promise<void> {
    const life = new AbortController();
    const { signal } = life;
    running = { life, plays };
    if (plays) {
      for (const theirs of ["pointerdown", "keydown", "focusin"]) copy.root.addEventListener(theirs, stop, { signal, capture: true });
      watchMotion(copy.root, signal).onChange((reduced) => reduced && stop());
    }
    try {
      await scene(copy, { wait: waitUntil(signal) });
    } catch (error) {
      if (signal.aborted) return;
      stop();
      throw error;
    }
    if (signal.aborted) return;
    if (plays) stop();
    else end(); // an ending such as "Try again" stays until someone does something about it
  }

  return {
    async answer(ending) {
      if (isNone(demo.answer)) return;
      const { endings } = demo.answer;
      const scene = endings[ending ?? Object.keys(endings)[0]!];
      if (!scene) throw new Error(`There is no ending "${ending}": there are ${Object.keys(endings).join(", ")}`);
      if (running?.plays) stop();
      else end();
      await run(scene, false);
    },
    async play() {
      if (isNone(demo.play) || (running && !running.plays) || copy.root.matches(":focus-within")) return;
      const asked = new AbortController();
      const { reduced } = watchMotion(copy.root, asked.signal);
      asked.abort();
      if (reduced) return;
      stop();
      await run(demo.play, true);
    },
    stop,
  };
}
