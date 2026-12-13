import { html } from "../../core/index.ts";
import { copyInside } from "../copy-button/markup.ts";
import type { CardAsLink, CardToRead, CardWithActions } from "./markup.ts";

/** A tour with its way: two actions, and afterwards the same way with its times. */
export const ride: CardWithActions = {
  title: "Along the river to the lighthouse",
  text: "31 km, flat until the last climb. We take the train back.",
  picture: {
    points: "0,70* 10,46 21,44 32,62* 44,86 56,74 64,52* 73,36 86,50 100,28*",
    behind: { band: "M-20 72C-4 60 12 62 22 74S36 106 48 102 64 78 70 66 80 62 88 70 104 66 120 48" },
    says: "The way",
    stops: [
      { name: "Harbor", note: "0 km", then: "9:30" },
      { name: "Old mill", note: "9 km", then: "10:15" },
      { name: "Ferry", note: "18 km", then: "11:10" },
      { name: "Lighthouse", note: "31 km", then: "12:40" },
    ],
  },
  act: { label: "Join the ride", working: "Joining", trouble: "No answer. You aren't on the list yet." },
  then: { kept: "You're in", text: "Saturday at the harbor. Bring a lock for the ferry." },
  other: html`<span class="xpui-copy-button">${copyInside({ text: "https://example.com/rides/lighthouse", label: "Copy link" })}</span>`,
};

/** A room with its hours: high is free, low is taken. One action. */
export const room: CardWithActions = {
  title: "The quiet room",
  text: "Six chairs, a screen and a window to the yard.",
  picture: {
    points: "0,24* 24,24 24,78* 52,78 52,24* 76,24 76,78* 100,78",
    hasCorners: true,
    behind: "area",
    says: "The hours today",
    stops: [
      { name: "9:00", note: "Free" },
      { name: "11:00", note: "Taken" },
      { name: "14:00", note: "Free", then: "Yours" },
      { name: "15:30", note: "Taken" },
    ],
  },
  act: { label: "Take 14:00", working: "Asking", trouble: "No answer. The room isn't yours yet." },
  then: { kept: "It's yours", text: "From 14:00 to 15:30, first floor on the left." },
};

/** A recipe, and how warm it gets on the way. The whole card leads there. */
export const recipe: CardAsLink = {
  title: "Bread without kneading",
  text: "Ten minutes of work. Time does the rest.",
  picture: {
    points: "0,72* 12,66 24,68* 40,74 54,70* 63,62 70,20 80,13* 91,16 100,52",
    behind: "area",
    says: "What happens when",
    stops: [
      { name: "Stir", note: "5 min" },
      { name: "Let it rest", note: "12 hours" },
      { name: "Fold", note: "5 min" },
      { name: "Bake", note: "45 min" },
    ],
  },
  link: { href: "#recipe", label: "Read the recipe" },
};

/** Only to read, so its line is straight from the start. */
export const way: CardToRead = {
  title: "How to get to the hall",
  text: "The last bus back leaves at 23:10 from the same stop.",
  picture: {
    points: "0,12* 1,37* 2,62* 3,87*",
    says: "The way there",
    stops: [
      { name: "Train station", note: "18:05" },
      { name: "Over the bridge", note: "18:12" },
      { name: "Bus 5", note: "18:20" },
      { name: "The hall", note: "18:31" },
    ],
  },
};
