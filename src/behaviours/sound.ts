/* xpui-lint: makes-sound */
/**
 * The library's sounds: tetraxp's glass tink (`tetraxp/src/lib/uiTink.ts`) as a small kit, `open`, `close` and `tick`. Each is one
 * struck glass, an FM bell with a breath of air, never two notes. Close answers open as tetraxp's "back" answers "forward": a
 * fourth lower, darker, softer and shorter.
 *
 * Off by default, and off until the visitor turns sound on. `data-xpui-sound` on the html element only allows them on a page; the
 * visitor's own choice, kept in this browser, turns them on, and turns them off again. Reduced motion does not mute: it is
 * another need.
 *
 * Nothing is made before a press: the one AudioContext of the page comes with the first sound asked for inside a user gesture,
 * and is suspended again when the last sound has ended. No timers. The same sound again stops the one still ringing and starts
 * over. The sounds say nothing to a screen reader and are never the only sign of anything.
 */

export const SOUNDS = ["open", "close", "tick"] as const;
export type Sound = (typeof SOUNDS)[number];

/** On the html element, with any value or none: the page allows sound. It plays only for a visitor who turned it on. */
export const SOUND_ATTRIBUTE = "data-xpui-sound";
/** The visitor's choice in this browser, `on` or `off`. No key is no choice. */
export const SOUND_KEY = "xpui.sound";
/** Sent on the page's document when the visitor's choice changes. `detail`: `{ choice, on }`. */
export const SOUND_EVENT = "xpui-sound";

export type SoundChoice = "on" | "off" | "unchosen";

interface Voice {
  /** The carrier, in Hz. */
  readonly hz: number;
  /** How bright the strike is: the FM depth at the first moment, in carrier widths. 0 is a plain sine. */
  readonly bright: number;
  /** Seconds to full. */
  readonly attack: number;
  /** The whole sound, in ms. It is 60 dB down by then, and silent on its last sample. */
  readonly ms: number;
  /** A partial an octave and a fifth up that is gone in a few ms: the sparkle on the glass. */
  readonly sparkle: number;
  /** Very quiet high noise over the strike. */
  readonly air: number;
  /** The loudest sample, in dBFS. */
  readonly db: number;
}

const G6 = 1567.98;

/** The kit. A sound's numbers are its own; the shape of the card is drawn from them too. */
export const VOICES: Readonly<Record<Sound, Voice>> = {
  open: { hz: G6, bright: 1.4, attack: 0.002, ms: 140, sparkle: 0.18, air: 0.06, db: -36 },
  close: { hz: G6 * 2 ** (-5 / 12), bright: 0.8, attack: 0.006, ms: 120, sparkle: 0, air: 0.04, db: -39 },
  tick: { hz: G6 * 2, bright: 0, attack: 0.001, ms: 40, sparkle: 0, air: 0.03, db: -42 },
};

/** How long a sound that is stopped takes to fall silent, and how long the next one waits for it: no click, and never two. */
const FADE = 0.004;
/** The FM index falls by this time constant, in seconds: the glass's brightness goes in a few ms. */
const DARKEN = 0.018;

/**
 * The sound, sample by sample, at a rate. Plain arithmetic: the same at every rate and in every browser, and the same numbers
 * give the card its picture. Its peak is exactly the voice's `db`.
 */
export function render(sound: Sound, rate: number): Float32Array {
  const { hz, bright, attack, ms, sparkle, air, db } = VOICES[sound];
  const count = Math.round((rate * ms) / 1000);
  const out = new Float32Array(count);
  const decay = (ms / 1000 - attack) / Math.log(1000); // 60 dB down at the end
  const tail = Math.round(rate * 0.003);
  const turn = (2 * Math.PI) / rate;
  let carrier = 0;
  let modulator = 0;
  let seed = 0x5eed; // the same air every time
  let before = 0;
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    const level = t < attack ? t / attack : Math.exp(-(t - attack) / decay);
    const depth = bright > 0 ? hz * ((bright - 0.05) * Math.exp(-t / DARKEN) + 0.05) : 0;
    let x = Math.sin(carrier) * level;
    carrier += turn * (hz + depth * Math.sin(modulator));
    modulator += turn * hz * 3.51;
    if (sparkle > 0) x += sparkle * Math.sin(turn * 3 * hz * i) * (t < 0.002 ? t / 0.002 : Math.exp(-(t - 0.002) / 0.012));
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const white = seed / 2 ** 31 - 1;
    x += air * ((white - before) / 2) * Math.exp(-t / 0.025) * Math.min(1, t / 0.001); // the difference is the high half
    before = white;
    if (i >= count - tail) x *= (count - 1 - i) / tail;
    out[i] = x;
  }
  let peak = 0;
  for (const x of out) peak = Math.max(peak, Math.abs(x));
  const gain = 10 ** (db / 20) / peak;
  for (let i = 0; i < count; i++) out[i]! *= gain;
  return out;
}

/** The loudest of the kit, in dBFS: the top of every picture. */
const LOUDEST = Math.max(...SOUNDS.map((sound) => VOICES[sound].db));

/**
 * The picture of a sound: `columns` heights from 0 to 1, over `ms` of time from its first sample. Each is the loudest moment of
 * its stretch, as a share of the loudest sound of the kit, so a softer or shorter sound looks it: a strike and its tail, as heard.
 */
export function shapeOf(sound: Sound, columns: number, ms: number): number[] {
  const rate = 48000;
  const samples = render(sound, rate);
  const per = (rate * ms) / 1000 / columns;
  return Array.from({ length: columns }, (_, column) => {
    let most = 0;
    for (let i = Math.floor(column * per), end = Math.min(samples.length, Math.floor((column + 1) * per)); i < end; i++) most = Math.max(most, Math.abs(samples[i]!));
    return Math.min(1, most / 10 ** (LOUDEST / 20));
  });
}

export const isSound = (value: unknown): value is Sound => (SOUNDS as readonly unknown[]).includes(value);

/** What is left of the choice where the browser keeps no storage: this page holds it. */
const HELD = Symbol.for("xpui.sound.choice");
type Holds = Record<symbol, SoundChoice | undefined>;

/** The visitor's choice: `unchosen` when nothing is kept. Anything else under the key is no choice. */
export function soundChoice(page: Document): SoundChoice {
  try {
    const value = page.defaultView?.localStorage.getItem(SOUND_KEY);
    if (value === "on" || value === "off") return value;
  } catch {
    // blocked or private: what this page was told
  }
  return (page as unknown as Holds)[HELD] ?? "unchosen";
}

/** Keeps the visitor's choice in this browser, and tells the page. `unchosen` forgets it. */
export function chooseSound(page: Document, choice: SoundChoice): void {
  const chosen: SoundChoice = choice === "on" || choice === "off" ? choice : "unchosen";
  (page as unknown as Holds)[HELD] = chosen;
  const view = page.defaultView;
  try {
    if (chosen === "unchosen") view?.localStorage.removeItem(SOUND_KEY);
    else view?.localStorage.setItem(SOUND_KEY, chosen);
  } catch {
    // this page holds it, and the next one does not
  }
  page.dispatchEvent(new CustomEvent(SOUND_EVENT, { detail: { choice: chosen, on: soundOn(page) } }));
}

/** Whether the page's sounds play for this visitor: the page allows them, and the visitor has turned sound on. */
export function soundOn(page: Document): boolean {
  return page.documentElement.hasAttribute(SOUND_ATTRIBUTE) && soundChoice(page) === "on";
}

/** The part of a Web Audio context the kit uses. */
interface Context extends BaseAudioContext {
  resume(): Promise<void>;
  suspend(): Promise<void>;
}
type MakeContext = new (options?: { latencyHint?: string }) => Context;

/** The browser's way to make one, if it has Web Audio at all. Looking does not make one. */
const makerIn = (page: Document): MakeContext | undefined => {
  const view = page.defaultView as (Window & { AudioContext?: MakeContext; webkitAudioContext?: MakeContext }) | null;
  return view?.AudioContext ?? view?.webkitAudioContext;
};

/** Whether this browser can play the kit at all. */
export const canSound = (page: Document): boolean => makerIn(page) !== undefined;

/** Pieces of different ages share it, on the document, so this shape is for good. A later version may only add what is optional. */
interface Kit {
  /** Plays, inside a gesture, and says whether it did. */
  play(sound: string): boolean;
  /** `none` until the first sound, then the context's state. */
  state(): string;
}

function createKit(page: Document): Kit {
  let context: Context | undefined;
  let failed = false;
  const buffers = new Map<Sound, AudioBuffer>();
  const ringing = new Map<Sound, { readonly source: AudioBufferSourceNode; readonly gain: GainNode }>();

  /** True inside a press. A browser that cannot tell is trusted, and only resumes the context inside one anyway. */
  const inGesture = (): boolean => {
    const activation = (page.defaultView?.navigator as (Navigator & { userActivation?: { isActive: boolean } }) | undefined)?.userActivation;
    return !activation || activation.isActive;
  };

  function contextNow(): Context | undefined {
    if (context || failed) return context;
    const Make = makerIn(page);
    try {
      context = Make ? new Make({ latencyHint: "interactive" }) : undefined;
    } catch {
      context = undefined;
    }
    failed = !context;
    return context;
  }

  function bufferOf(at: Context, sound: Sound): AudioBuffer {
    const made = buffers.get(sound);
    if (made) return made;
    const samples = render(sound, at.sampleRate);
    const buffer = at.createBuffer(1, samples.length, at.sampleRate);
    buffer.getChannelData(0).set(samples); // copyToChannel is newer than Safari 14
    buffers.set(sound, buffer);
    return buffer;
  }

  /** The last sound has ended: the context costs nothing until the next press. */
  function rest(at: Context): void {
    if (ringing.size === 0 && at.state === "running") void at.suspend().catch(() => {});
  }

  return {
    play(sound) {
      if (!isSound(sound) || !inGesture()) return false;
      const at = contextNow();
      if (!at) return false;
      // always: it does nothing while running, wakes a suspended or interrupted one (an iPhone after a call), and comes after a
      // suspend that the last sound's end has asked for and that has not happened yet, so this sound is not suspended under it
      void at.resume().catch(() => {});
      const now = at.currentTime;
      const before = ringing.get(sound);
      if (before) {
        before.gain.gain.cancelScheduledValues(now);
        before.gain.gain.setValueAtTime(1, now);
        before.gain.gain.linearRampToValueAtTime(0, now + FADE);
        try {
          before.source.stop(now + FADE);
        } catch {
          // an older Safari refuses a second stop: the first one holds
        }
      }
      const source = at.createBufferSource();
      const gain = at.createGain();
      source.buffer = bufferOf(at, sound);
      source.connect(gain);
      gain.connect(at.destination);
      ringing.set(sound, { source, gain });
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        if (ringing.get(sound)?.source === source) ringing.delete(sound);
        rest(at);
      };
      source.start(before ? now + FADE : now);
      return true;
    },
    state: () => context?.state ?? "none",
  };
}

const KIT = Symbol.for("xpui.sound");

/** The page's one kit. It hangs on the document, because each piece brings its own copy of this code. */
function kitOf(page: Document): Kit {
  const shared = page as unknown as Record<symbol, Kit | undefined>;
  return (shared[KIT] ??= createKit(page));
}

/** Plays a sound of the kit if the page allows sound and the visitor turned it on, inside a press only. Says whether it played. */
export function playSound(page: Document, sound: Sound): boolean {
  return soundOn(page) && kitOf(page).play(sound);
}

/**
 * Plays a sound because the visitor pressed something that only plays it, as on the kit's own card: that press is the ask, so
 * neither the page nor a mute stands in the way. Inside a press only.
 */
export function hearSound(page: Document, sound: Sound): boolean {
  return kitOf(page).play(sound);
}

/** `none` until the page has made a sound, then `running`, `suspended`, `interrupted` or `closed`. Nothing is made by asking. */
export function soundState(page: Document): string {
  return (page as unknown as Record<symbol, Kit | undefined>)[KIT]?.state() ?? "none";
}
