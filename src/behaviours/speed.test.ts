import assert from "node:assert/strict";
import { test } from "node:test";
import { asRoot } from "../../test/support/page.ts";
import { speedPage, type Device } from "../../test/support/speed-clock.ts";
import { LEVELS, watchSpeed, type Level, type Why } from "./speed.ts";

/** A piece on a page with a clock, asking the guard what it may run. `steps` is every change it was told, and when. */
function piece(device: Device = {}, attributes: Record<string, string> = {}) {
  const s = speedPage(device);
  const root = s.add(attributes);
  const life = new AbortController();
  const begin = s.clock.now();
  const speed = watchSpeed(asRoot(root), life.signal);
  const steps: { at: number; level: Level; why: Why }[] = [];
  speed.onChange((level, why) => steps.push({ at: Math.round((s.clock.now() - begin) / 100) / 10, level, why }));
  return { ...s, root, speed, life, steps, begin };
}

/** The screen at 60 a second with little work in each frame, and a device that is too slow for its effect. */
const QUIET = { work: 3 } as const;
const SLOW = { work: 30 } as const;
/** A device that is slow only at full: one step down, and its frames are fine. */
const slowAtFull = (it: { speed: { level: Level } }) => ({ work: () => (it.speed.level === "full" ? 30 : 3) });
/** Quiet frames until the guard has made `count` steps. */
function quietUntil(it: { clock: { play(ms: number, screen?: object): void }; steps: unknown[] }, count: number): void {
  for (let waited = 0; it.steps.length < count; waited += 500) {
    assert.ok(waited < 120000, "it never came");
    it.clock.play(500, QUIET);
  }
}
const names = (steps: readonly { level: Level }[]): Level[] => steps.map(({ level }) => level);

test("at rest it asks for no frame and sets no timer, however long it is there, and a read of the level costs nothing", () => {
  const it = piece();
  const before = it.questions();
  for (let i = 0; i < 1000; i++) void [it.speed.level, it.speed.why];
  assert.equal(it.questions(), before, "the level is the last answer, not worked out again");
  it.clock.play(120000, QUIET);
  assert.deepEqual([it.clock.counts.frames, it.clock.counts.timers, it.clock.counts.messages], [0, 0, 0]);
  assert.deepEqual(it.clock.waiting(), { frames: 0, timers: 0, channels: 0 });
  assert.equal(it.listening(), 0);
  assert.deepEqual([it.speed.level, it.speed.why], ["full", "start"]);
});

test("it starts from two coarse hints, each worth one step: a screen for fingers, and few cores or little memory", () => {
  const level = (device: Device): Level => piece(device).speed.level;
  assert.equal(level({}), "full");
  assert.equal(level({ cores: 8, memory: 8 }), "full");
  assert.equal(level({ coarse: true }), "light");
  assert.equal(level({ cores: 4 }), "light");
  assert.equal(level({ memory: 2 }), "light");
  assert.equal(level({ coarse: true, cores: 8 }), "light");
  assert.equal(level({ cores: 2, memory: 4 }), "light", "few cores and little memory are one hint");
  assert.equal(level({ coarse: true, cores: 4 }), "lean");
  assert.equal(level({ coarse: true, memory: 4 }), "lean");
  assert.equal(piece({ coarse: true }).speed.why, "start");
});

test("it reads the media queries, the core count, the memory and Save-Data, and nothing else of the device", () => {
  const it = piece();
  it.speed.run();
  it.clock.play(30000, QUIET);
  assert.deepEqual([...it.asked()].sort(), ["(hover: none) and (pointer: coarse)", "(prefers-reduced-data: reduce)", "(prefers-reduced-motion: reduce)"]);
  assert.deepEqual([...it.reads()].sort(), ["connection", "deviceMemory", "hardwareConcurrency"]);
});

test("heavy work is timed in looks: two seconds of frames, then ten of nothing, and a stop ends all of it", () => {
  const it = piece();
  const stop = it.speed.run();
  assert.equal(it.clock.waiting().frames, 1, "the first look begins at once");
  it.clock.play(1900, QUIET);
  const first = it.clock.counts.frames;
  assert.ok(first > 90 && first < 130, `about two seconds of frames (${first})`);
  it.clock.play(3000, QUIET);
  assert.deepEqual([it.clock.waiting().frames, it.clock.waiting().timers, it.clock.waiting().channels], [0, 1, 0], "resting: one timer, no frame, no channel");
  const rest = it.clock.counts.frames;
  it.clock.play(5000, QUIET);
  assert.equal(it.clock.counts.frames, rest, "nothing during the ten seconds");
  it.clock.play(7000, QUIET);
  assert.ok(it.clock.counts.frames > rest + 90, "and the next look begins");
  stop();
  assert.deepEqual(it.clock.waiting(), { frames: 0, timers: 0, channels: 0 });
  assert.equal(it.listening(), 0);
  const stopped = [it.clock.counts.frames, it.clock.counts.timers];
  it.clock.play(60000, QUIET);
  assert.deepEqual([it.clock.counts.frames, it.clock.counts.timers], stopped);
});

test("two runs share one look, and the look ends when the last stops", () => {
  const it = piece();
  const other = watchSpeed(asRoot(it.add()), it.life.signal);
  const a = it.speed.run();
  const b = other.run();
  assert.equal(it.clock.waiting().frames, 1, "one loop for the page");
  a();
  assert.equal(it.clock.waiting().frames, 1);
  b();
  assert.deepEqual(it.clock.waiting(), { frames: 0, timers: 0, channels: 0 });
});

test("sustained long frames take it down a step within a few seconds, one step at a time, and no further than still", () => {
  const it = piece();
  it.speed.run();
  it.clock.play(1500, SLOW);
  assert.deepEqual(it.steps, [{ at: 0.4, level: "light", why: "frames" }], "twelve frames to know the screen, and ten of them late");
  assert.equal(it.speed.level, "light");
  it.clock.play(10000, SLOW);
  assert.deepEqual(names(it.steps), ["light", "lean", "still"]);
  assert.ok(it.steps.every(({ why }) => why === "frames"));
  assert.ok(it.steps[1]!.at - it.steps[0]!.at >= 1.2, "it waits to see the new level's own frames");
  it.clock.play(60000, SLOW);
  assert.deepEqual(names(it.steps), ["light", "lean", "still"], "there is nothing under still");
});

test("one spike does not step it down: a long task and five slow frames after it are six of thirty", () => {
  const it = piece();
  it.speed.run();
  let frame = 0;
  it.clock.play(20000, { work: () => (++frame === 20 ? 200 : frame > 20 && frame <= 25 ? 40 : 3) });
  assert.deepEqual(it.steps, []);
  assert.equal(it.speed.level, "full");
});

test("a spike in every look does not add up: each look is its own thirty frames", () => {
  const it = piece();
  it.speed.run();
  let frame = 0;
  it.clock.play(80000, { work: () => (++frame % 100 === 20 ? 200 : 3) });
  assert.deepEqual(it.steps, []);
});

test("it comes back up slowly: one step, after three good looks and twenty seconds, not before", () => {
  const it = piece();
  it.speed.run();
  it.clock.play(1500, SLOW);
  assert.deepEqual(names(it.steps), ["light"]);
  it.clock.play(15000, QUIET);
  assert.deepEqual(names(it.steps), ["light"], "two good looks are not enough");
  it.clock.play(10000, QUIET);
  assert.deepEqual(names(it.steps), ["light"], "nor is the third, inside twenty seconds of the change");
  it.clock.play(10000, QUIET);
  assert.deepEqual(names(it.steps), ["light", "full"]);
  assert.equal(it.steps[1]!.why, "frames");
  assert.ok(it.steps[1]!.at - it.steps[0]!.at >= 20, `${it.steps[1]!.at - it.steps[0]!.at} seconds after the step down`);
});

test("from the plainest it climbs one step at a time, each at least twenty seconds after the one before", () => {
  const it = piece();
  it.speed.run();
  it.clock.play(10000, SLOW);
  assert.equal(it.speed.level, "still");
  it.clock.play(200000, QUIET);
  assert.deepEqual(names(it.steps), ["light", "lean", "still", "lean", "light", "full"]);
  const ups = it.steps.slice(3);
  for (const [i, up] of ups.entries()) assert.ok(up.at - it.steps[2 + i]!.at >= 20, `step ${i + 1} up came ${up.at - it.steps[2 + i]!.at} seconds after the one before`);
});

test("it does not climb early however the looks begin: a run closed and opened again, or a tab switched, makes a look at once, and twenty seconds still hold", () => {
  for (const how of ["a run that is closed and opened", "a tab that is hidden and back"]) {
    const it = piece();
    let stop = it.speed.run();
    it.clock.play(1500, SLOW);
    assert.deepEqual(names(it.steps), ["light"], how);
    let looks = 0;
    while (it.clock.now() - it.begin < 17500) { // the last look ends before 20 seconds after the step, which came at 0.4
      if (how.startsWith("a run")) { stop(); it.clock.play(50, QUIET); stop = it.speed.run(); }
      else { it.hide(true); it.clock.play(50, QUIET); it.hide(false); }
      it.clock.play(2200, QUIET); // a whole look, good
      looks++;
    }
    assert.ok(looks >= 6, `${looks} looks in 20 seconds`);
    assert.deepEqual(names(it.steps), ["light"], `${how}: ${looks} good looks, and still not up`);
    it.clock.play(14000, QUIET);
    assert.deepEqual(names(it.steps).slice(0, 2), ["light", "full"], `${how}: up once the twenty seconds are over`);
  }
});

test("two tasks of about a second each, one after the other, are two late frames in a look: not a slow device", () => {
  const it = piece();
  it.speed.run();
  let frame = 0;
  it.clock.play(30000, { work: () => (++frame === 3 || frame === 4 ? 950 : 3) });
  assert.deepEqual(it.steps, []);
});

test("frames that are fine but whose own work leaves no room do not take it up", () => {
  const it = piece();
  it.speed.run();
  it.clock.play(1500, SLOW);
  it.clock.play(120000, { work: 12 }); // not late (12 < 16.7), and a third above the 40 % that leaves room
  assert.deepEqual(names(it.steps), ["light"]);
});

test("it does not flap: a level it had to leave soon after stepping up to it is not tried again", () => {
  const it = piece();
  it.speed.run();
  it.clock.play(1500, SLOW);
  quietUntil(it, 2);
  assert.deepEqual(names(it.steps), ["light", "full"]);
  it.clock.play(12000, slowAtFull(it)); // the next look is ten seconds after the step up
  assert.deepEqual(names(it.steps), ["light", "full", "light"], "and it is slow again");
  it.clock.play(600000, QUIET);
  assert.deepEqual(names(it.steps), ["light", "full", "light"], "ten minutes of good frames, and it stays");
});

test("a level that held for a while is tried again after a later slowness: it is only a quick failure that closes it", () => {
  const it = piece();
  it.speed.run();
  it.clock.play(1500, SLOW);
  quietUntil(it, 2);
  assert.equal(it.speed.level, "full");
  it.clock.play(60000, QUIET); // held for a minute
  it.clock.play(13000, slowAtFull(it));
  assert.equal(it.speed.level, "light");
  it.clock.play(80000, QUIET);
  assert.deepEqual(names(it.steps), ["light", "full", "light", "full"]);
});

test("a device that starts low never climbs above where it started, whatever its frames say", () => {
  const it = piece({ coarse: true, cores: 4 });
  assert.equal(it.speed.level, "lean");
  it.speed.run();
  it.clock.play(600000, QUIET);
  assert.deepEqual(it.steps, []);
  it.clock.play(10000, SLOW);
  assert.deepEqual(names(it.steps), ["still"]);
  it.clock.play(300000, QUIET);
  assert.deepEqual(names(it.steps), ["still", "lean"]);
});

test("less motion is still, from the first frame, with nothing timed, and it is lifted when the visitor lifts it", () => {
  const it = piece();
  it.reduceMotion(true);
  assert.deepEqual([it.speed.level, it.speed.why], ["still", "motion"]);
  it.speed.run();
  it.clock.play(120000, SLOW);
  assert.deepEqual([it.clock.counts.frames, it.clock.counts.timers, it.clock.counts.messages], [0, 0, 0]);
  assert.deepEqual(it.clock.waiting(), { frames: 0, timers: 0, channels: 0 });
  assert.deepEqual(it.steps, [{ at: 0, level: "still", why: "motion" }]);
  it.reduceMotion(false);
  assert.deepEqual(it.steps.at(-1), { at: 120, level: "full", why: "start" });
  assert.equal(it.clock.waiting().frames, 1, "its run is timed again");
});

test("less motion that arrives while it is timed ends the timing at once, and so do `still` on the page and the element's own ask", () => {
  for (const ask of ["system", "still on the html element", "data-xpui-motion around it"]) {
    const it = piece();
    it.speed.run();
    assert.equal(it.clock.waiting().frames, 1);
    if (ask === "system") it.reduceMotion(true);
    else if (ask.startsWith("still")) it.html.classList.toggle("still", true);
    else it.root.setAttribute("data-xpui-motion", "reduced");
    assert.deepEqual([it.speed.level, it.speed.why, it.clock.waiting()], ["still", "motion", { frames: 0, timers: 0, channels: 0 }], ask);
  }
});

test("Save-Data is still, with nothing timed: the setting of the connection, and the query where a browser has it", () => {
  const first = piece({ saveData: true });
  first.speed.run();
  first.clock.play(60000, SLOW);
  assert.deepEqual([first.speed.level, first.speed.why, first.clock.counts.frames, first.clock.counts.timers], ["still", "data", 0, 0]);

  const query = piece();
  query.speed.run();
  query.media("(prefers-reduced-data: reduce)", true);
  assert.deepEqual([query.speed.level, query.speed.why, query.clock.waiting().frames], ["still", "data", 0]);
  query.media("(prefers-reduced-data: reduce)", false);
  assert.deepEqual([query.speed.level, query.clock.waiting().frames], ["full", 1]);

  const live = piece();
  live.connection.saveData = true;
  live.connection.dispatchEvent(new Event("change"));
  assert.deepEqual([live.speed.level, live.speed.why], ["still", "data"]);
  live.connection.saveData = false;
  live.connection.dispatchEvent(new Event("change"));
  assert.equal(live.speed.level, "full");
});

test("the page pins a level with data-xpui-speed on the html element or anything around the piece, and nothing is timed for it", () => {
  for (const level of ["full", "light", "lean", "still"] as const) {
    const it = piece();
    it.html.setAttribute("data-xpui-speed", level);
    assert.deepEqual([it.speed.level, it.speed.why], [level, "pinned"]);
    it.speed.run();
    it.clock.play(60000, SLOW);
    assert.deepEqual([it.clock.counts.frames, it.clock.counts.timers], [0, 0], level);
  }
  const live = piece();
  const stop = live.speed.run();
  live.html.setAttribute("data-xpui-speed", "lean");
  assert.deepEqual([live.speed.level, live.clock.waiting().frames], ["lean", 0], "pinned while it is timed: the timing ends");
  live.html.removeAttribute("data-xpui-speed");
  assert.deepEqual([live.speed.level, live.speed.why, live.clock.waiting().frames], ["full", "start", 1]);
  stop();
  assert.deepEqual(live.steps.map(({ level, why }) => `${level} ${why}`), ["lean pinned", "full start"]);
});

test("the nearest pin wins, `auto` lets the guard decide, and a pin crosses a shadow root", () => {
  const s = speedPage();
  s.html.setAttribute("data-xpui-speed", "lean");
  const wrap = s.add({ "data-xpui-speed": "light" });
  const inner = s.add({}, wrap);
  const life = new AbortController();
  assert.equal(watchSpeed(asRoot(inner), life.signal).level, "light");
  const own = s.add({ "data-xpui-speed": "auto" }, wrap);
  const inside = watchSpeed(asRoot(own), life.signal);
  assert.deepEqual([inside.level, inside.why], ["full", "start"]);
  const nonsense = s.add({ "data-xpui-speed": "fastest" }, wrap);
  assert.equal(watchSpeed(asRoot(nonsense), life.signal).level, "full", "a word that is no level pins nothing");

  const host = s.add({ "data-xpui-speed": "still" });
  const tree = s.page.shadow(host);
  const across = watchSpeed(asRoot(s.add({}, tree)), life.signal);
  assert.deepEqual([across.level, across.why], ["still", "pinned"]);
  host.setAttribute("data-xpui-speed", "light");
  assert.equal(across.level, "light", "and it hears the change");
});

test("less motion and Save-Data beat a pin, and a pin beats the frames", () => {
  const it = piece({}, { "data-xpui-speed": "full" });
  assert.deepEqual([it.speed.level, it.speed.why], ["full", "pinned"]);
  it.reduceMotion(true);
  assert.deepEqual([it.speed.level, it.speed.why], ["still", "motion"]);
  it.reduceMotion(false);
  it.connection.saveData = true;
  it.connection.dispatchEvent(new Event("change"));
  assert.deepEqual([it.speed.level, it.speed.why], ["still", "data"]);
});

test("a pinned piece beside a free one: the free one is timed and steps down, the pinned one stays where it was put", () => {
  const s = speedPage();
  const life = new AbortController();
  const free = watchSpeed(asRoot(s.add()), life.signal);
  const pinned = watchSpeed(asRoot(s.add({ "data-xpui-speed": "full" })), life.signal);
  pinned.run();
  assert.equal(s.clock.waiting().frames, 0, "the pinned one asks for no frame");
  free.run();
  s.clock.play(3000, SLOW);
  assert.deepEqual([free.level, pinned.level], ["lean", "full"]);
});

test("every piece on a page hears each step, once, and one that has been destroyed hears nothing", () => {
  const s = speedPage();
  const a = new AbortController();
  const b = new AbortController();
  const one = watchSpeed(asRoot(s.add()), a.signal);
  const two = watchSpeed(asRoot(s.add()), b.signal);
  const told: string[] = [];
  one.onChange((level) => told.push(`one ${level}`));
  two.onChange((level) => told.push(`two ${level}`));
  one.run();
  two.run();
  b.abort();
  s.clock.play(1500, SLOW);
  assert.deepEqual(told, ["one light"]);
  assert.equal(two.level, "full", "it is not asked any more");
});

test("a 30 a second screen is not slow: its frames are judged against its own interval", () => {
  const it = piece();
  it.speed.run();
  it.clock.play(120000, { gap: 1000 / 30, work: 2 });
  assert.deepEqual(it.steps, []);
  it.clock.play(10000, { gap: 1000 / 30, work: 2 });
  assert.equal(it.speed.level, "full");
});

test("a 120 Hz screen is not slow, at 120 frames a second or at 60, and it is judged on its work all the same", () => {
  const fast = piece();
  fast.speed.run();
  fast.clock.play(120000, { gap: 1000 / 120, work: 2 });
  assert.deepEqual(fast.steps, []);
  const half = piece();
  half.speed.run();
  half.clock.play(120000, { gap: 1000 / 60, work: 3 });
  assert.deepEqual(half.steps, []);
  const slow = piece();
  slow.speed.run();
  slow.clock.play(3000, { gap: 1000 / 120, work: 30 });
  assert.deepEqual(names(slow.steps), ["light", "lean"], "a 120 Hz screen that draws at 30 is slow");
});

test("a slow device is not taken for a 30 a second screen, and a 30 a second screen that then gets slow steps down", () => {
  const busy = piece();
  busy.speed.run();
  busy.clock.play(3500, { gap: 1000 / 30, work: 28 });
  assert.deepEqual(names(busy.steps).slice(0, 2), ["light", "lean"], "gaps of 33 ms made by 28 ms of work are not its screen");

  const it = piece();
  it.speed.run();
  it.clock.play(30000, { gap: 1000 / 30, work: 2 });
  assert.deepEqual(it.steps, []);
  it.clock.play(60000, { gap: 100, work: 90 });
  assert.equal(it.speed.level, "still", "gaps of 100 ms are late on any screen");
});

test("the screen's rate is taken again each look, so a screen that changes rate is judged by the new one", () => {
  const it = piece();
  it.speed.run();
  it.clock.play(30000, { gap: 1000 / 30, work: 2 });
  it.clock.play(60000, QUIET);
  assert.deepEqual(it.steps, []);
});

test("a hidden tab ends the timing, and a tab that is back begins it again", () => {
  const it = piece();
  it.speed.run();
  it.clock.play(500, QUIET);
  it.hide(true);
  assert.deepEqual(it.clock.waiting(), { frames: 0, timers: 0, channels: 0 });
  it.clock.play(60000, SLOW);
  assert.deepEqual(it.steps, []);
  it.hide(false);
  assert.equal(it.clock.waiting().frames, 1);
  it.clock.play(1500, SLOW);
  assert.deepEqual(names(it.steps), ["light"]);
});

test("a long frame now and then is one late frame each, however long, and it does not take it down", () => {
  const it = piece();
  it.speed.run();
  let frame = 0;
  it.clock.play(60000, { work: () => (++frame % 7 === 0 ? 260 : 3) });
  assert.deepEqual(it.steps, []);
});

test("a long pause is one late frame: a sleep in the middle of a look, again and again, does not take it down", () => {
  const it = piece();
  it.speed.run();
  let frame = 0;
  it.clock.play(120000, { work: () => (++frame % 90 === 40 ? 8000 : 3) });
  assert.deepEqual(it.steps, []);
});

test("a screen under fifteen a second, where a look never has thirty frames, still takes it down: at its end", () => {
  for (const [gap, seconds] of [[200, 5], [333, 5], [500, 8]] as const) {
    const it = piece();
    it.speed.run();
    it.clock.play(seconds * 1000, { gap, work: 3 });
    assert.equal(names(it.steps)[0], "light", `${1000 / gap} a second`);
  }
  const five = piece();
  five.speed.run();
  five.clock.play(120000, { gap: 200, work: 3 });
  assert.deepEqual(names(five.steps), ["light", "lean", "still"], "and on, a step a look");
});

test("a look with few frames is not taken for slow by one long task and a hiccup", () => {
  const it = piece();
  it.speed.run();
  let frame = 0;
  it.clock.play(60000, { work: () => (++frame % 100 === 5 ? 1200 : 3) });
  assert.deepEqual(it.steps, []);
});

test("the screen's rate is not kept from an earlier look: a quiet 30 a second look, then busy frames on a 60 Hz screen, are slow", () => {
  const it = piece();
  it.speed.run();
  it.clock.play(30000, { gap: 1000 / 30, work: 2 });
  assert.deepEqual(it.steps, []);
  it.clock.play(60000, { work: 40 });
  assert.equal(names(it.steps)[0], "light", "40 ms frames are late on a 60 Hz screen");
});

test("one frame in ten late, with little work in any: three in thirty is too many to go back up, and too few to go down", () => {
  const it = piece();
  it.speed.run();
  it.clock.play(1500, SLOW);
  assert.deepEqual(names(it.steps), ["light"]);
  let frame = 0;
  let late = false;
  it.clock.play(300000, { work: () => ((late = ++frame % 10 === 0), 3), gap: () => (late ? 40 : 1000 / 60) });
  assert.deepEqual(names(it.steps), ["light"]);
});

test("a screen that is quiet and slow, at 22 a second, is not taken for a 30 a second one: its rate is a rate only within a tenth", () => {
  const it = piece();
  it.speed.run();
  it.clock.play(60000, { gap: 45, work: 2 });
  assert.equal(names(it.steps)[0], "light");
});

test("destroy leaves nothing: no frame, no timer, no channel, no listener, and a run after it does nothing", () => {
  const it = piece();
  it.speed.run();
  it.clock.play(300, QUIET);
  it.life.abort();
  assert.deepEqual(it.clock.waiting(), { frames: 0, timers: 0, channels: 0 });
  assert.equal(it.listening(), 0);
  const stop = it.speed.run();
  assert.deepEqual(it.clock.waiting(), { frames: 0, timers: 0, channels: 0 });
  stop();
  it.reduceMotion(true);
  it.html.setAttribute("data-xpui-speed", "lean");
  assert.deepEqual(it.steps, []);
});

test("the levels are four, from the fullest to the plainest", () => {
  assert.deepEqual([...LEVELS], ["full", "light", "lean", "still"]);
});
