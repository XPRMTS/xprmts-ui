/**
 * The name the switch has for everyone, and its lines: the device's own words for the setting, so that on means less, as on a
 * phone or a Mac. A file of its own because the module ships to visitors and the markup does not.
 */
export const WORDS = {
  name: "Reduce motion",
  on: { device: "Held still, as your device asks", saved: "Held still. Saved in this browser" },
  off: { device: "Moving, as set on your device", saved: "Moving. Saved in this browser" },
} as const;
