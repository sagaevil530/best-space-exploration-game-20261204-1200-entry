// Ember Reach — the ship's log: what was found, when, in the captain's words.
// One clear job: keep a timestamped list the HUD can draw.

import { formatClock } from './random.js';

export function createLog() {
  return { entries: [] };
}

export function addLog(game, text, kind = 'info') {
  const log = game.log;
  log.entries.push({ clock: formatClock(game.elapsed), text, kind });
  if (log.entries.length > 60) log.entries.splice(0, log.entries.length - 60);
}

export function recentLog(game, count = 8) {
  return game.log.entries.slice(-count);
}
