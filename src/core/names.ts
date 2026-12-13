/** `holdMs` to `hold-ms`. */
export const kebab = (name: string): string => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** `back-to-top` to `backToTop`. */
export const camel = (name: string): string => name.replace(/-([a-z0-9])/g, (_, letter: string) => letter.toUpperCase());

/** The attribute a piece's root carries for one of its JavaScript options. */
export const optionAttribute = (option: string): `data-xpui-${string}` => `data-xpui-${kebab(option)}`;
