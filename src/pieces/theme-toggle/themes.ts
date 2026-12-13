/** In the order of the sign: the whole disc, a half, a sickle. The words stand in the same order. */
export const themes = ["light", "system", "dark"] as const;
export type Theme = (typeof themes)[number];
