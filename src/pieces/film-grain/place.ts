/**
 * It lies over the page, or over the one box it stands last in, and takes no room of its own. In a box it follows the box's
 * corners. It has no accent and no spacing, and its speed is film's own, so it follows none of the page's settings but corners.
 */
export const place = { width: { least: 120, best: "full" }, shows: "itself", ignores: ["spacing", "accent", "speed"] } as const;
