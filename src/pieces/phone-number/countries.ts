export interface Country {
  readonly iso: string;
  readonly name: string;
  /** "+44". Two countries may share one. */
  readonly code: string;
  /** How the digits after the code stand: `[4, 6]` is 7700 900123. */
  readonly groups: readonly number[];
  /** What people write in front of it at home, and what drops out of the whole number: 0, and 1 in North America. */
  readonly trunk: string;
  readonly least: number;
  readonly most: number;
  /** For a shared code: the digits that tell this country from the first one with it. */
  readonly areas: readonly string[];
  /** Other words for it. */
  readonly also: string;
}

/** Code, country, the digits in each group, and behind a dash how few there may be. A 0 in front of the groups: a 0 is written in front at home. */
const EXACT = `1US334 1CA334 1PR334 1DO334 1JM334 1BS334 1BB334 1TT334 1BM334 1KY334 1VI334 1GU334
20EG0244 27ZA0234 30GR334 31NL0234 32BE03222-8 33FR012222 34ES3222 351PT333 353IE0234 358FI0234-7 39IT334-6
40RO0333 41CH02322 420CZ333 421SK0333 423LI322 43AT03433-7 44GB046 45DK2222 46SE02322-7 47NO323 48PL333 49DE0344-5
52MX244 55BR254-10 61AU0333 64NZ0234-8 65SG44 7RU3322 7KZ3322 81JP0244-9 82KR0244-8 86CN344-10 91IN055`;
/** For these only the shortest and the longest that a number can be at all are known here. */
const LOOSE = `211SS0234 212MA012222 213DZ0333 216TN233 218LY0234 220GM322 221SN2322 222MR2222 223ML2222 224GN3222 225CI22222 226BF2222 227NE2222 228TG2222 229BJ22222
230MU144 231LR0243 232SL0233 233GH0234 234NG0334 235TD2222 236CF2222 237CM12222 238CV322 239ST34 240GQ333 241GA1222 242CG2322 243CD0234 244AO333 245GW3222 248SC133 249SD0234
250RW0333 251ET0234 252SO0234 253DJ2222 254KE0333 255TZ0333 256UG0333 257BI2222 258MZ234 260ZM0234 261MG02232 262RE02322 263ZW0234 264NA0234 265MW01233 266LS44 267BW233 268SZ44 269KM322
291ER0133 297AW34 298FO222 299GL222 350GI44 352LU333 354IS34 355AL02322 356MT44 357CY233 359BG0234 36HU234 370LT234 371LV233 372EE44 373MD0233 374AM0233 375BY2322 376AD33 377MC2222 378SM244
380UA02322 381RS0234 382ME0233 383XK0233 385HR0234 386SI0233 387BA0233 389MK0233 500FK23 501BZ34 502GT44 503SV44 504HN44 505NI44 506CR44 507PA44 509HT224 51PE333 53CU0134 54AR0244 56CL144 57CO334 58VE0334
590GP0333 591BO134 592GY34 593EC0243 594GF0333 595PY0333 596MQ0333 597SR34 598UY233 599CW134 60MY0234 62ID0344 63PH0334 66TH0234 670TL44 673BN34 674NR34 675PG44 676TO34 677SB34 678VU34 679FJ34
680PW34 682CK23 683NU4 685WS25 686KI44 687NC222 688TV25 689PF2222 691FM34 692MH34 84VN0234 852HK44 853MO44 855KH0233 856LA0244 880BD0244 886TW03222 90TR03322 92PK0334 93AF0234 94LK0234 95MM01344 98IR0334
960MV34 961LB233 962JO0144 963SY0333 964IQ0334 965KW44 966SA0234 967YE0333 968OM44 970PS0234 971AE0234 972IL0234 973BH44 974QA44 975BT224 976MN44 977NP334 992TJ2322 993TM233 994AZ02322 995GE3222 996KG0333 998UZ2322`;

const AREAS: Readonly<Record<string, string>> = {
  CA: "204 226 236 249 250 257 263 289 306 343 354 365 367 368 382 403 416 418 428 431 437 438 450 468 474 506 514 519 548 579 581 584 587 604 613 639 647 672 683 705 709 742 753 778 780 782 807 819 825 867 873 879 902 905 942",
  PR: "787 939", DO: "809 829 849", JM: "658 876", BS: "242", BB: "246", TT: "868", BM: "441", KY: "345", VI: "340", GU: "671", KZ: "6 7",
};
const ALSO: Readonly<Record<string, string>> = {
  US: "usa america", GB: "uk great britain england scotland wales", AE: "uae emirates", NL: "holland", CZ: "czech republic", TR: "turkey", KR: "korea", CI: "ivory coast", DE: "deutschland", ES: "espana", CH: "schweiz suisse",
};

/** The United States first where a code is shared, then by the alphabet. */
export function countries(only = ""): Country[] {
  const names = new Intl.DisplayNames("en", { type: "region" });
  const wanted = only.toUpperCase().split(/[\s,]+/).filter(Boolean);
  const made = [EXACT, LOOSE].flatMap((list, loose) =>
    [...list.matchAll(/(\d+)([A-Z]{2})(0?)(\d+)(?:-(\d+))?/g)].map(([, code, iso, zero, sizes, least]): Country => {
      const groups = [...sizes!].map(Number);
      const all = groups.reduce((sum, size) => sum + size, 0);
      return {
        iso: iso!,
        name: names.of(iso!)!.replace(/ SAR China$| \(.*\)$/, ""),
        code: `+${code}`,
        groups,
        trunk: code === "1" ? "1" : zero!,
        least: loose ? 2 : Number(least ?? all),
        most: loose ? 15 - code!.length : all,
        areas: AREAS[iso!]?.split(" ") ?? [],
        also: ALSO[iso!] ?? "",
      };
    }),
  );
  const some = made.filter(({ iso }) => wanted.length === 0 || wanted.includes(iso));
  return (some.length > 0 ? some : made).sort((a, b) => a.name.localeCompare(b.name, "en"));
}

/** Without capitals and accents. */
const plain = (text: string): string => text.normalize("NFD").replace(/[\p{M}’']/gu, "").toLowerCase();

/** The ones that fit what was typed, the likeliest first: three letters of the name, another name for it, or its code. */
export function search(all: readonly Country[], typed: string): Country[] {
  const asked = plain(typed).replace(/\s+/g, " ").trim();
  const digits = asked.replace(/^(?:\+|00)\s*/, "");
  if (digits === "") return [...all];
  const rank = ({ name, iso, code, also, areas }: Country): number => {
    if (/^\d+$/.test(digits)) return code === `+${digits}` ? Number(areas.length > 0) : code.startsWith(`+${digits}`) ? 2 : 9;
    const words = plain(name);
    if (iso.toLowerCase() === asked || ` ${also} `.includes(` ${asked} `)) return 0;
    if (words.startsWith(asked)) return 1;
    if (` ${also}`.includes(` ${asked}`)) return 2;
    return words.includes(` ${asked}`) ? 3 : words.includes(asked) ? 4 : 9;
  };
  return all.map((one) => [rank(one), one] as const).filter(([at]) => at < 9).sort(([a], [b]) => a - b).map(([, one]) => one);
}
