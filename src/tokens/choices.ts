/** Shared geometry for adjacent controls. Resolve against each component's local
 * radius, spacing and accent, including controls inside a drawer or popover. */
export const choicesCss = `:where(.xpui-choices, .xpui-following-highlight, .xpui-segmented-switch, .xpui-tabs, .xpui-tooltip, .xpui-button-group, .xpui-navigation-menu, .xpui-accordion, .xpui-questions-answers, .xpui-release-notes) {
  --xpui-choice-gap: clamp(4px, var(--xpui-space-1), 7px);
  --xpui-radius-choice: clamp(0px, var(--xpui-radius) * 2, max(8px, var(--xpui-radius) - 4px));
  --xpui-radius-choices: max(var(--xpui-radius), min(12px, var(--xpui-radius) * 3));
  --xpui-choice-hover: color-mix(in srgb, var(--xpui-accent) 11%, var(--xpui-surface-2));
  --xpui-choice-selected: color-mix(in srgb, var(--xpui-accent) 30%, var(--xpui-surface));
}`;
