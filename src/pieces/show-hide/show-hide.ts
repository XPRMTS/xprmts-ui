import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

/**
 * Opening, closing and "one at a time" are the browser's own. But two copies of one markup have the same `name`, and a row
 * of one would close the rows of the other: each gets its own as it is mounted.
 */
export const mount = createMount(defaults, ({ root }) => {
  const rows = root.querySelectorAll<HTMLDetailsElement>(":scope > details[name]");
  const taken = new Set(Array.from(root.ownerDocument.querySelectorAll<HTMLDetailsElement>("details[name]"), (row) => (root.contains(row) ? "" : row.name)));
  for (const row of rows) {
    const { name } = row;
    for (let i = 2; taken.has(row.name); i++) row.name = `${name}-${i}`;
  }
  return {};
});
