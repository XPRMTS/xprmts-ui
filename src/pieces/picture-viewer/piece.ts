import { definePiece, html } from "../../core/index.ts";
import { viewerInside, wallMarkup, type Picture } from "./markup.ts";
import { defaults } from "./picture-viewer.ts";

/**
 * Three pictures of our own, each of another shape. They are only an example: they never reach a page that brings its own.
 * Each is drawn with flat shapes and has small things in it, so that there is something to go closer to.
 */
const drawn = (width: number, height: number, inside: string): string =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${inside.replace(/\n\s*/g, "")}</svg>`)}`;

const many = (count: number, one: (i: number) => string): string => Array.from({ length: count }, (_, i) => one(i)).join("");

/** A boat that lies on the sand, seen from the side, with its shadow. `x` and `y` are where its keel touches. */
const boat = (x: number, y: number, size: number, hull: string, stripe: string, number: string): string =>
  `<g transform="translate(${x} ${y}) scale(${size})">
    <path fill="${"#2f4a4f"}" opacity=".55" d="M-96 2L84 2L300 34L150 34Z"/>
    <path stroke="${"#23343a"}" stroke-width="4" d="M-8 -34L4 -196"/>
    <path stroke="${"#23343a"}" stroke-width="1.2" fill="none" d="M4 -194L-112 -46M4 -194L106 -42M-4 -84L72 -70"/>
    <path fill="${"#efe6d2"}" d="M-5 -82L70 -68L66 -60L-5 -72Z"/>
    <path fill="${hull}" d="M-116 -46L112 -42Q96 -4 62 2L-74 2Q-104 -12 -116 -46Z"/>
    <path fill="${stripe}" d="M-116 -46L112 -42L108 -32L-113 -36Z"/>
    <path fill="${"#f2ead8"}" d="M-40 -70L14 -68L18 -44L-44 -45Z"/><path fill="${"#2c4348"}" d="M-33 -63L-16 -62.5L-16 -52L-35 -52.5ZM-8 -62L8 -61.5L10 -51L-8 -51.5Z"/>
    <text x="52" y="-14" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="13" fill="${"#f2ead8"}">${number}</text>
  </g>`;

const harbor = drawn(1500, 1000, `
  <path fill="${"#e9cf9a"}" d="M0 0H1500V1000H0z"/>
  <path fill="${"#f0dcb0"}" d="M0 0H1500V250H0z"/>
  <circle cx="1130" cy="236" r="78" fill="${"#fbf3dc"}"/>
  <path fill="${"#8fa8a0"}" d="M0 300L170 262L330 286L520 238L760 290L940 268L1180 300L1330 280L1500 296V392H0z"/>
  <path fill="${"#6d8c88"}" d="M0 338L240 306L420 340L650 318L860 346L1500 330V400H0z"/>
  ${many(9, (i) => {
    const [x, y] = [196 + i * 38, 318 - (i % 4) * 7];
    return `<path fill="${i % 3 === 1 ? "#f4ead2" : i % 3 ? "#c98f4e" : "#e6d3ac"}" d="M${x} ${y}l17 -13l17 13V378h-34z"/><path fill="${"#2c4348"}" d="M${x + 8} ${y + 9}h6v8h-6zM${x + 20} ${y + 9}h6v8h-6z"/>`;
  })}
  <path fill="${"#2f5f68"}" d="M0 372H1500V480L1180 480L820 470L430 480L0 480z"/>
  <path fill="${"#4b7f84"}" d="M0 392L600 398L1500 388V398L600 408L0 402zM240 428L900 424L1380 432L900 434zM1000 408L1500 410V414z"/>
  <path fill="${"#fbf3dc"}" d="M1066 380H1194V384H1066zM1082 394H1178V398H1082zM1100 410H1166V413H1100zM1112 430H1150V433H1112z"/>
  <path fill="${"#d9b97c"}" d="M0 452L430 476L820 446L1180 470L1500 452V1000H0z"/>
  <path fill="${"#5d8f8f"}" d="M1500 566L1210 560Q960 600 760 596Q520 590 470 636Q430 684 660 700Q960 716 900 780Q840 836 420 842Q160 850 0 900V812Q200 780 380 776Q640 766 600 736Q560 712 380 694Q230 670 300 620Q380 566 700 566Q960 566 1180 534L1500 528z"/>
  <path fill="${"#8fb3ab"}" d="M1500 548L1200 548Q980 584 760 582Q600 580 520 606Q700 590 800 592Q1000 592 1220 558L1500 560zM500 690Q780 716 800 752Q796 800 420 820Q160 832 0 872V862Q180 818 420 806Q740 790 752 752Q740 726 500 690z"/>
  <path fill="${"#c9a566"}" d="M0 930Q420 852 820 862Q1200 870 1500 800V1000H0z"/>
  <path fill="${"#b98f50"}" d="M0 968Q420 900 860 912Q1220 918 1500 862V1000H0z"/>
  ${many(12, (i) => `<path stroke="${"#b08a4e"}" stroke-width="2.5" fill="none" d="M${960 + (i % 4) * 130} ${630 + Math.floor(i / 4) * 30 + (i % 2) * 8}q26 -7 54 0t52 0"/>`)}
  ${boat(1030, 520, 0.42, "#3f6b4d", "#e8c55b", "L 208")}
  ${boat(300, 570, 0.62, "#e0b23f", "#f2ead8", "L 31")}
  ${boat(1110, 792, 1.28, "#1f4f63", "#e8c55b", "L 174")}
  <path stroke="${"#4c3b25"}" stroke-width="3" fill="none" d="M966 736Q850 800 742 876"/><path fill="${"#4c3b25"}" d="M736 856h7v30h-7z"/>
  ${many(7, (i) => `<path stroke="${"#2c4348"}" stroke-width="3" fill="none" stroke-linecap="round" d="M${560 + i * 46 + (i % 3) * 13} ${110 + (i % 3) * 34 + i * 5}q9 -10 17 0q8 -10 17 0"/>`)}
  ${many(5, (i) => `<g transform="translate(${230 + i * 58} ${922 - i * 9 + (i % 2) * 14})"><path fill="${"#f6efe0"}" d="M0 0q16 -12 28 0l9 -3l-9 8q-14 9 -28 -5z"/><path stroke="${"#8c5a24"}" stroke-width="2" d="M12 4v12M17 4v12"/><path fill="${"#4a5a5c"}" d="M2 -1q10 -7 18 1l-12 3z"/></g>`)}`);

const STEPS = 12;
const stairs = drawn(1000, 1500, `
  <path fill="${"#9cc3cf"}" d="M0 0H1000V700H0z"/>
  <path fill="${"#e8f0e8"}" d="M90 166q44 -50 96 -18q52 -40 98 6q58 -6 62 34H60q0 -22 30 -22zM560 96q34 -36 74 -12q44 -22 70 18q36 0 40 26H532q4 -28 28 -32z"/>
  <path fill="${"#f3e3bd"}" d="M0 250L560 438V1500H0z"/>
  <path fill="${"#e3c88f"}" d="M560 438L1000 300V1500H560z"/>
  <path fill="${"#fff4d6"}" d="M0 250L560 438V466L0 280z"/>
  <path fill="${"#cfae70"}" d="M560 438L1000 300V326L560 466z"/>
  <path fill="${"#3b6f86"}" d="M112 520q0 -86 66 -86q68 22 68 112V760L112 724z"/><path fill="${"#16323f"}" d="M124 528q0 -78 54 -78q56 20 56 104V742L124 712z"/>
  <path stroke="${"#3b6f86"}" stroke-width="7" d="M179 452V726M124 600L234 628"/>
  <path fill="${"#f6d372"}" d="M124 606L176 619V722L124 711z"/><path fill="${"#16323f"}" d="M140 688l8 -26l14 4l7 28z"/>
  <path fill="${"#b98b4a"}" d="M98 742L262 786V802L98 758z"/>
  ${many(5, (i) => `<g transform="translate(${116 + i * 31} ${745 + i * 8})"><path fill="${"#2f6b4d"}" d="M0 -18q-22 -20 -16 -48q14 14 16 34q2 -34 20 -44q4 32 -14 58z"/><path fill="${"#4f8f62"}" d="M2 -20q-4 -26 8 -38q8 18 -4 38z"/><path fill="${"#a8733a"}" d="M-11 -22l24 6l-4 24l-16 -4z"/></g>`)}
  <path fill="${"#1c3b4c"}" d="M700 560L850 513V800L700 852z"/><path fill="${"#2f6b7d"}" d="M712 568L838 529V792L712 835z"/><path fill="${"#244f60"}" d="M724 590L770 576V660L724 675zM784 572L828 558V641L784 655zM724 700L770 685V796L724 811zM784 680L828 666V777L784 791z"/><circle cx="828" cy="662" r="6" fill="${"#f6d372"}"/>
  ${many(STEPS, (i) => {
    // it comes down towards us from the door: each step is a tread in the sun and a riser in the shade
    const [x, y] = [880 - i * 58, 815 + i * 52];
    return `<path fill="${"#fff4d6"}" d="M${x} ${y}l-200 -58l-58 19l200 58z"/><path fill="${i % 2 ? "#5b8793" : "#517c89"}" d="M${x - 58} ${y + 19}l-200 -58v33l200 58z"/><path fill="${"#c9a563"}" d="M${x} ${y}l-58 19V1500H${x}z"/>`;
  })}
  <path fill="${"#e3c88f"}" d="M880 815L1000 776V1500H880z"/>
  <g transform="translate(470 1010) scale(1.15)"><path fill="${"#33434a"}" opacity=".4" d="M6 4l92 24l-14 10l-84 -24z"/><path fill="none" stroke="${"#2b2b30"}" stroke-width="8" stroke-linecap="round" d="M30 2q36 2 34 -24"/><path fill="${"#2b2b30"}" d="M-18 4q-4 -46 22 -52q4 -20 -2 -32l11 9h11l10 -9q4 24 -8 36q16 20 8 48z"/><path fill="${"#f6d372"}" d="M9 -60h5v5h-5zM21 -60h5v5h-5z"/></g>
  <path stroke="${"#1c3b4c"}" stroke-width="4" fill="none" d="M0 366Q300 540 560 500T1000 390"/>
  ${many(6, (i) => `<path fill="${["#f2ead8", "#e0b23f", "#7fb0b8", "#f2ead8", "#4f8f62", "#e8c55b"][i]!}" d="M${300 + i * 92} ${[478, 500, 504, 488, 462, 436][i]!}l58 ${[12, 4, -6, -14, -15, -13][i]!}l${i % 2 ? 6 : -4} ${76 + (i % 3) * 18}l-52 ${[8, 4, -4, -12, -13, -12][i]!}z"/>`)}`);

const table = drawn(1000, 1000, `
  <path fill="${"#33594f"}" d="M0 0H1000V1000H0z"/><path fill="${"#3f6b5f"}" d="M0 0H560L240 620H0z"/>
  <path fill="${"#e6dcc3"}" d="M0 620H1000V1000H0z"/><path fill="${"#f3ebd6"}" d="M0 620H240L60 944H0z"/>
  ${many(11, (i) => `<path fill="${"#7a9c8c"}" opacity=".7" d="M${i * 100 - 20} 620h7l${(i - 5) * 26} 324h-9z"/>`)}
  <path fill="${"#7a9c8c"}" opacity=".7" d="M0 690H1000V696H0zM0 780H1000V788H0zM0 884H1000V894H0z"/><path fill="${"#cfc3a4"}" d="M0 944H1000V1000H0z"/>
  <path fill="${"#2b4a42"}" opacity=".55" d="M330 742L760 742L1000 812V872L560 806z"/>
  <path fill="${"#c9c2af"}" d="M236 520Q468 470 700 520Q468 556 236 520z"/>
  <path fill="${"#e8b92f"}" d="M280 506Q266 420 340 396Q420 386 442 452Q450 500 420 560Q340 562 280 506z"/><path fill="${"#f5d566"}" d="M296 470Q298 420 346 410Q326 440 324 486z"/><path fill="${"#c8961d"}" d="M332 396q4 -14 18 -12q6 8 2 14z"/>
  <path fill="${"#d98a2b"}" d="M520 548Q464 498 488 432Q528 376 594 408Q650 450 630 526Q580 560 520 548z"/><path fill="${"#eba64a"}" d="M504 470Q512 420 560 412Q530 440 526 496z"/><path fill="${"#2f6b4d"}" d="M552 404q-4 -34 30 -46q22 22 -10 48z"/>
  <path fill="${"#7c9a3c"}" d="M416 552Q378 470 420 428Q434 400 442 366Q466 350 482 376Q486 410 510 436Q546 490 498 554Q456 566 416 552z"/><path fill="${"#a5bf5c"}" d="M428 500Q414 464 442 436Q452 412 456 384Q464 420 454 446Q438 470 440 512z"/><path stroke="${"#4c3b25"}" stroke-width="6" fill="none" stroke-linecap="round" d="M462 366q2 -24 20 -38"/>
  <path fill="${"#f1ede2"}" d="M236 520Q468 556 700 520Q694 690 560 748H376Q242 690 236 520z"/><path fill="${"#d8d2c2"}" d="M620 531L700 520Q694 690 560 748H470Q620 660 620 531z"/><path fill="${"#2f5f86"}" d="M240 562Q468 596 697 562L694 582Q468 616 243 582zM248 602Q468 634 688 602L685 611Q468 643 251 611z"/>
  <path fill="${"#2b4a42"}" opacity=".5" d="M800 800L900 800L1000 830V852L830 826z"/>
  <path fill="${"#9cc3cf"}" d="M742 560H878L862 812H758z"/><path fill="${"#c4dcdf"}" d="M748 660Q811 674 872 660L862 812H758z"/>
  <path fill="${"#4f8f62"}" d="M806 790q-40 -210 -18 -352q8 120 30 350z"/><path fill="${"#2f6b4d"}" d="M814 700q8 -150 60 -216q-4 100 -50 220zM800 690q-54 -110 -60 -196q44 52 66 190z"/>
  <path fill="${"#f5fafa"}" d="M742 560H756L772 812H758z"/><path fill="none" stroke="${"#f5fafa"}" stroke-width="3" d="M742 560Q811 572 878 560M749 660Q811 674 872 660"/>
  <path fill="${"#e8b92f"}" d="M112 800a66 30 0 1 0 132 0a66 30 0 1 0 -132 0z"/><path fill="${"#f9ecc0"}" d="M122 796a56 24 0 1 0 112 0a56 24 0 1 0 -112 0z"/><path stroke="${"#e8b92f"}" stroke-width="4" d="M178 774V818M128 790L228 802M228 788L130 806"/>
  <path fill="${"#2b4a42"}" opacity=".45" d="M290 880L600 846L612 856L306 894z"/><path fill="${"#c3cbcb"}" d="M286 872L470 846Q488 852 470 862L290 884z"/><path fill="${"#4c3b25"}" d="M470 846L600 830Q614 838 602 848L472 864z"/><path fill="${"#f1ede2"}" d="M500 850l5 -1v5l-5 1zM560 842l5 -1v5l-5 1z"/>
  <g transform="translate(690 884)"><path fill="${"#2b2b30"}" d="M0 0q8 -10 18 -2q8 6 2 12q-12 6 -20 -10z"/><path stroke="${"#2b2b30"}" stroke-width="1.5" fill="none" d="M4 6l-6 8M10 8l-2 9M16 8l4 8M2 -2l-8 -6M6 -4l-4 -8"/></g>`);

const pictures: readonly Picture[] = [
  { src: stairs, width: 1000, height: 1500, title: "Stairs to the roof", alt: "A stairway climbs along a pale wall to a blue door. A cat sits on it, and washing hangs across the sky." },
  { src: harbor, width: 1500, height: 1000, title: "Harbor at low tide", alt: "Three fishing boats lie on the sand where the water has gone out. Houses stand along the far shore." },
  { src: table, width: 1000, height: 1000, title: "Table by the window", alt: "A bowl with a lemon, a pear and an orange on a checked cloth, beside a glass with three stems." },
];

const [up, shore, still] = pictures as readonly [Picture, Picture, Picture];

export const piece = definePiece({
  name: "picture-viewer", title: "Picture viewer", version: "1.0.0", linkVersion: 1,
  files: { css: "picture-viewer.css", module: "picture-viewer.ts" },
  params: [
    {
      kind: "enum", id: "wall", label: "On the page", group: "Place",
      description: "How the pictures stand before one is pressed. None of them is cut.",
      drives: { attr: "data-xpui-wall" }, default: "wall",
      options: [{ value: "wall", label: "Together" }, { value: "row", label: "In a row" }],
    },
    {
      kind: "number", id: "gap", label: "Between them", group: "Place",
      description: "The room between two pictures on the page.",
      drives: { css: "--xpui-picture-viewer-gap" }, default: 8, min: 0, max: 24, step: 1, unit: "px",
    },
    {
      kind: "number", id: "closer", label: "Closer", group: "Open",
      description: "How many times larger a press makes the open picture, at the point that was pressed.",
      drives: { option: "closer" }, default: defaults.closer, min: 1.5, max: 5, step: 0.5,
    },
  ],
  presets: [{ id: "row", title: "In a row", values: { wall: "row" } }],
  markup: (root, { wall }) => html`<div ${root}>${viewerInside(wallMarkup(wall === "row" ? [[up], [shore], [still]] : [[up], [shore, still]]), pictures)}</div>`,
});
