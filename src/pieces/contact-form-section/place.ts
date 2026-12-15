/** A sheet of paper. It keeps its size while one writes, and while it folds. */
export const place = {
  width: { least: 280, best: 600 }, grows: false, shows: "itself", ignores: [],
  noCaret: "the letter's lines have no edge of their own: the lit line under the words goes with the caret, and is thicker below it",
} as const;
