import type { NavEntry } from "./markup.ts";

/** The longer fixture belongs to the standalone site header. */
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

/** The print shop. Every destination is also usable outside the preview. */
export const short: readonly NavEntry[] = [
  { words: "XPRMTS", href: "https://xprmts.com/" },
  {
    words: "Prints",
    panel: {
      fact: "Open editions",
      rows: [
        { label: "Lord Knows", href: "https://xprmts.com/products/open-lord-knows", here: true },
        { label: "Mercy Stallion", href: "https://xprmts.com/products/open-mercy-stallion" },
        { label: "Reached Through Ruin", href: "https://xprmts.com/products/open-reached-through-ruin" },
        { label: "This New State", href: "https://xprmts.com/products/open-this-new-state" },
      ],
      foot: { label: "Shop all prints", href: "https://xprmts.com/pages/shop" },
    },
  },
  {
    words: "Studio",
    panel: {
      fact: "XPRMTS",
      rows: [
        { label: "About TETRA", text: "The artist behind XPRMTS.", href: "https://xprmts.com/pages/about" },
        { label: "Provenance", text: "Edition numbers and certificates.", href: "https://xprmts.com/pages/provenance" },
        { label: "Contact", text: "Ask about a print or an order.", href: "https://xprmts.com/pages/contact" },
      ],
    },
  },
];
export const long: readonly NavEntry[] = [{ words: "Home", href: "#home" }, visit, courses, help, { words: "Contact", href: "#contact" }];
