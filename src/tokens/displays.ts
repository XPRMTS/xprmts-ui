/**
 * A display face and its two degraded grades (35 worn, 70 nearly gone). A face that has no grades names itself three
 * times, so a piece can always ask for one and the word simply stays whole.
 */
export interface Display {
  readonly "font-display": string;
  readonly "font-display-35": string;
  readonly "font-display-70": string;
}

/** For a face without degraded grades. */
export const whole = (stack: string): Display => ({
  "font-display": stack,
  "font-display-35": stack,
  "font-display-70": stack,
});

const redaction = `"xpui Redaction", "xpui Redaction Fallback", "xpui Redaction Fallback Android", serif`;

export const displays = {
  redaction: {
    "font-display": redaction,
    // the clean cut comes next in the stack, so a word shows whole, never in the fallback, while its worn file loads
    "font-display-35": `"xpui Redaction 35", ${redaction}`,
    "font-display-70": `"xpui Redaction 70", ${redaction}`,
  },
  gloock: whole(`"xpui Gloock", "xpui Gloock Fallback", "xpui Gloock Fallback Android", serif`),
} as const satisfies Record<string, Display>;

export type DisplayName = keyof typeof displays;
