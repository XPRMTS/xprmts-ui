import type { NavEntry } from "./markup.ts";

/** The pages of a swimming pool: an ordinary site with a few places to go, for the two examples. */
const visit: NavEntry = {
  words: "Visit",
  panel: {
    fact: "Four pages",
    rows: [
      { label: "Opening hours", text: "When each pool is open, day by day.", href: "#hours", here: true },
      { label: "Tickets", text: "For one swim, for ten, or for the whole year.", href: "#tickets" },
      { label: "Getting here", text: "By bus, by bike, and where to leave the car.", href: "#way" },
      { label: "What to bring", text: "A towel, and a coin for the locker.", href: "#bring" },
    ],
    foot: { label: "Plan your visit", href: "#plan" },
  },
};
const courses: NavEntry = {
  words: "Courses",
  panel: {
    fact: "Three pages",
    rows: [
      { label: "Learn to swim", text: "For children, and for adults who never did.", href: "#learn", tag: "New dates" },
      { label: "Lane training", text: "One hour with a coach, at your own speed.", href: "#lanes" },
      { label: "Water and health", text: "Gentle movement, also after an injury.", href: "#health" },
    ],
  },
};
const help: NavEntry = {
  words: "Help",
  links: [
    { words: "Lost and found", href: "#lost" },
    { words: "Write to us", href: "#write" },
  ],
};

export const short: readonly NavEntry[] = [{ words: "Home", href: "#home" }, visit, courses];
export const long: readonly NavEntry[] = [{ words: "Home", href: "#home" }, visit, courses, help, { words: "Contact", href: "#contact" }];
