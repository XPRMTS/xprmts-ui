// Decisions are recorded in order. Undo always restores the print just handled.
export function shortlist(total, initial = []) {
  const votes = initial.slice(0, total).map(Boolean);
  return {
    get index() {
      return votes.length;
    },
    get done() {
      return votes.length === total;
    },
    get kept() {
      return votes.flatMap((v, i) => (v ? [i] : []));
    },
    has: (i) => !!votes[i],
    vote(keep) {
      if (!this.done) votes.push(Boolean(keep));
    },
    toggle(i) {
      if (Number.isInteger(i) && i >= 0 && i < votes.length) votes[i] = !votes[i];
    },
    undo() {
      votes.pop();
    },
    clear() {
      votes.length = 0;
    },
  };
}

export function direction(distance, width, velocity) {
  if (Math.abs(distance) >= width * 0.28 || (Math.abs(distance) > 16 && velocity * Math.sign(distance) > 0.6))
    return Math.sign(distance);
  return 0;
}
