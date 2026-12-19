import { sessionError } from './alert-session.js';

export function marketError(options) {
  const sessions = options?.sessions;
  if (!Array.isArray(sessions) || !sessions.length || sessions.length > 3)
    return 'Supply one to three sessions.';
  const symbols = new Set();
  for (const session of sessions) {
    const error = sessionError({ session });
    if (error) return error;
    const symbol = session.symbol.toUpperCase();
    if (symbols.has(symbol)) return 'Use a different symbol for each line.';
    symbols.add(symbol);
    if (session.pricesCents.includes(0)) return 'Use positive prices to compare returns.';
    if (
      session.openHour !== sessions[0].openHour ||
      session.pricesCents.length !== sessions[0].pricesCents.length
    )
      return 'Match the opening hour and number of prices across all sessions.';
  }
}
