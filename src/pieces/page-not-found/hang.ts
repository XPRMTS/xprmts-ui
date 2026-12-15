import { everyFrame } from "../../core/runtime/index.ts";

const turn = Math.PI / 180;
const swing = 11; // how fast a letter swings, and how soon it comes to rest
const loses = 1.7;
const furthest = 12; // beyond its rest, so that it never reaches the letter beside it

/** Something that hangs. `rest` is the angle at which it comes to rest, in degrees. */
export interface Hung { readonly rest: number; angle: number; speed: number }

/**
 * Pendulums that swing freely about their own rest, and run only while one of them moves. `taut` goes from 0, hanging free,
 * to 1, held straight. Under way to straight they are pulled there without a swing.
 */
export function hang(signal: AbortSignal, all: () => readonly Hung[], taut: () => number, draw: () => void) {
  let running = false;
  let before = 0;
  function step(seconds: number): boolean {
    const held = taut();
    running = held !== before; // what lifts them is still under way
    before = held;
    for (const one of all()) {
      const to = one.rest * (1 - held);
      const pull = swing * (1 + 2.6 * held);
      const brake = 2 * (held ? pull * Math.min(1, 0.3 + held) : loses);
      // small steps, so a late frame swings as a quick one does
      for (let left = Math.min(seconds, 0.064); left > 0; left -= 0.004) {
        const dt = Math.min(left, 0.004);
        one.speed += (-pull * pull * Math.sin((one.angle - to) * turn) / turn - brake * one.speed) * dt;
        one.angle += one.speed * dt;
      }
      const off = one.angle - one.rest;
      if (Math.abs(off) > furthest) {
        one.angle = one.rest + Math.sign(off) * furthest;
        one.speed *= -0.3;
      }
      if (Math.abs(one.angle - to) < 0.15 && Math.abs(one.speed) < 2) {
        one.angle = to;
        one.speed = 0;
      } else running = true;
    }
    draw();
    return running;
  }
  return {
    wake(): void {
      if (running) return;
      running = true;
      everyFrame(step, signal);
    },
    get moving() { return running; },
  };
}
