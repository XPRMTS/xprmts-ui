/** Half the disc, in a drawing that is 32 wide. The line around it, 0.8 in daylight.css, rounds its tips and is part of its size. */
const RADIUS = 15.6;
/** What is taken out of it. The smaller it is and the nearer it comes, the finer the tips: here they end in 27 degrees. */
const BITE = 12.6;

const at = (x: number, y: number): string => `${(x + 16).toFixed(3)} ${(y + 16).toFixed(3)}`;

/**
 * The sun, and the moon it turns into, as one closed line: a circle, less another one that comes in from above on the right.
 * `moon` is how far it has come, 0 to 1. Nothing is laid over anything, so there is no rim, and a glow can follow the shape.
 */
export function discPath(moon: number): string {
  const [x, y] = [32.5 - 25.78 * moon, -2.6 * moon];
  const far = Math.hypot(x, y);
  if (far >= RADIUS + BITE - 0.01) return `M${at(-RADIUS, 0)}A${RADIUS} ${RADIUS} 0 1 1 ${at(RADIUS, 0)}A${RADIUS} ${RADIUS} 0 1 1 ${at(-RADIUS, 0)}Z`;
  const [toX, toY] = [x / far, y / far];
  // where the two circles meet: so far along the line between their middles, and so far to both sides of it
  const along = (far * far + RADIUS * RADIUS - BITE * BITE) / (2 * far);
  const aside = Math.sqrt(Math.max(0, RADIUS * RADIUS - along * along));
  const [one, other] = [at(toX * along - toY * aside, toY * along + toX * aside), at(toX * along + toY * aside, toY * along - toX * aside)];
  return `M${one}A${RADIUS} ${RADIUS} 0 ${along > 0 ? 1 : 0} 1 ${other}A${BITE} ${BITE} 0 ${along > far ? 1 : 0} 0 ${one}Z`;
}
