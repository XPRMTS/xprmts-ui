// Let a finger settle before editing. A vertical swipe belongs to the page,
// except on explicit handles with two axes of movement.
export function gesture(start, surface = start.currentTarget) {
  const x = start.clientX,
    y = start.clientY;
  const touch = start.pointerType === 'touch';
  const axis = touch ? getComputedStyle(surface).touchAction : 'none';
  return {
    moved: false,
    tap: true,
    move(e) {
      if (this.moved || !this.tap) return this.moved;
      const dx = Math.abs(e.clientX - x),
        dy = Math.abs(e.clientY - y);
      if (Math.hypot(dx, dy) < (touch ? 7 : 3)) return false;
      this.tap = false;
      this.moved = axis === 'none' || (axis.includes('pan-x') ? dy > dx : dx > dy);
      return this.moved;
    },
  };
}
