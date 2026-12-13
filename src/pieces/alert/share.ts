/** How far along the strip the block stands: at the first one it is at the start, at the last one at the end. */
export const shareOf = (ready: number, of: number): number => (of > 1 ? Math.min(1, Math.max(0, (ready - 1) / (of - 1))) : 0);
