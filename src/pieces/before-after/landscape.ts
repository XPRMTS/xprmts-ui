import { html, type Html } from "../../core/index.ts";

// One set of coordinates keeps the two shorelines registered, even during a drag.
const ridge = "M0 104L31 116 70 103 93 111 124 91 131 92 146 84 185 119 203 123 229 137 260 130 274 134 293 131 314 136 339 119 350 117 382 88 393 93 409 74 432 99 445 105 453 101 488 118 524 102 560 107V192H0Z";
const valley = "M0 89L35 102 45 100 67 123 94 129 104 126 152 149 191 151 214 159 249 166 286 163 316 157 354 153 399 132 434 134 480 109 497 110 536 87 560 80V192H0Z";
const bank = "M0 129L40 139 74 155 115 164 123 161 154 168 225 178 271 183 315 179 355 167 378 168 397 160 450 156 480 146 515 141 560 116V192H0Z";

function details(night: boolean): Html {
  if (!night) return html`<path d="M104 61q8 -1 12 5 1 -7 12 -10M144 49q7 0 10 4 3 -6 9 -7M147 74q5 0 8 4 1 -5 8 -6" stroke="currentColor" stroke-width="1.7" fill="none"/>`;
  const stars = Array.from({ length: 86 }, (_, i) => {
    const x = (i * 137) % 560, y = (i * i * 17 + i * 23) % 122;
    return i % 12 === 0 ? `M${x} ${y}l1 4 4 1 -4 1 -1 4 -1 -4 -4 -1 4 -1Z` : `M${x} ${y}h1v1h-1Z`;
  });
  return html`<path fill="currentColor" d="${stars.join("")}"/>`;
}

function pineLine(): string {
  let d = "";
  for (let i = 0; i < 62; i++) {
    const x = i < 31 ? i * 5 : 560 - (i - 31) * 5;
    const side = Math.min(x, 560 - x) / 155;
    const h = Math.round((12 + (i * 31) % 49) * (1 - side) + 3);
    const y = Math.round(179 + side * 32 - h);
    const w = Math.max(1, Math.round(h / 6));
    d += `M${x} ${y}l${-w} ${Math.ceil(h * 0.6)}h${Math.floor(w / 2)}L${x - w} ${y + h}H${x + w}L${x + Math.ceil(w / 2)} ${y + Math.ceil(h * 0.6)}h${Math.floor(w / 2)}Z`;
  }
  return d;
}

function glints(parity: number): string {
  return Array.from({ length: 28 }, (_, row) => {
    const i = row * 2 + parity;
    const width = 6 + (i * 19) % 44;
    return `M${280 - width / 2 + Math.round(Math.sin(i * 13) * i * 0.71)} ${194 + i * 2}h${width}`;
  }).join("");
}

export function landscape(night: boolean): Html {
  return html`<svg class="xpui-before-after__lake" aria-hidden="true" viewBox="0 0 560 314" preserveAspectRatio="xMidYMid slice">
    ${details(night)}
    <g class="xpui-before-after__sun">
      <g fill="none" stroke="currentColor" opacity=".55"><circle cx="280" cy="111" r="92"/><circle cx="280" cy="111" r="82" stroke-dasharray="1 4"/></g>
      <circle cx="280" cy="111" r="65" fill="currentColor"/>
      ${night ? html`<path class="xpui-before-after__moon" d="M280 46a65 65 0 0 0 0 130C339 141 339 81 280 46Z"/>` : ""}
    </g>
    <g fill="var(--xpui-before-after-ink)">
      <path fill="var(--xpui-before-after-far)" d="${ridge}"/>
      <path opacity=".45" d="M146 84l9 14 3 12 18 10 -7 -8 16 7ZM409 74l-5 25 -12 12 25 -13 -7 1 6 -9Z"/>
      <path fill="var(--xpui-before-after-mid)" d="${valley}"/>
      <path opacity=".83" d="${bank}"/>
      <path opacity=".15" d="M0 192H560V314H0Z"/>
      <path opacity=".24" d="${bank}" transform="translate(0 384) scale(1 -1)"/>
      <path d="M0 169L44 181 109 195 146 202 189 210 102 213 0 228ZM560 169L480 180 419 201 368 211 560 220Z"/>
      <path d="${pineLine()}"/>
      <path d="M0 251Q52 243 155 252L82 259 116 261 49 269 0 286ZM560 244L463 250 489 253 393 263 503 270 410 292 313 314H560Z"/>
    </g>
    <g stroke="currentColor" fill="none" class="xpui-before-after__sun" opacity=".88">
      <path class="xpui-before-after__glint" d="${glints(0)}"/>
      <path class="xpui-before-after__glint" d="${glints(1)}"/>
    </g>
    <g fill="var(--xpui-before-after-ink)"><path d="M333 251h44l-7 5h-30ZM355 214v35h-17Z"/><path class="xpui-before-after__sun" fill="currentColor" d="M358 220v29h15Z"/></g>
    <path d="M339 259h30m-33 3h23m-14 3h19m-12 4h11m-17 4h6" stroke="var(--xpui-before-after-ink)" opacity=".65"/>
  </svg>`;
}
