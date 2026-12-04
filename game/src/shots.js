// Ember Reach — scripted screenshot states (?shot=start|play|scan|end).
// One clear job: pose the real game for its screenshots, using only the game's own state.

import { planetPosition } from './world.js';
import { addLog } from './log.js';

function poseMidGame(game, opts) {
  const world = game.world;
  const ship = game.ship;
  game.screen = 'playing';
  game.elapsed = 432;
  ship.fuel = 62;
  ship.hull = 88;
  ship.credits = 120;
  ship.ore = 18;
  ship.ice = 9;
  ship.bio = 6;
  ship.vx = 46;
  ship.vy = -18;
  game.discoveries = 4;
  game.creditsEarned = 60;

  // Chart part of the Reach so the log and the map tell a story already.
  const ember = world.systems[0];
  const sable = world.systems[1];
  ember.planets[0].scanned = true;
  ember.planets[0].harvested = true;
  ember.planets[1].scanned = true;
  sable.planets[0].scanned = true;

  // Park the Kestrel beside Sable's second world, mid-voyage.
  const target = planetPosition(sable, sable.planets[1], world.time);
  ship.x = target.x - 190;
  ship.y = target.y + 120;
  ship.angle = Math.atan2(target.y - ship.y, target.x - ship.x);
  ship.target = { x: target.x, y: target.y };

  addLog(game, 'Launched from Haven Ring aboard SS Kestrel.', 'info');
  addLog(game, 'Guild orders: chart every world in the Reach.', 'info');
  addLog(game, `Scanned ${ember.planets[0].name}: rich Ferrum ore (16), some Glacium ice (5).`, 'gold');
  addLog(game, 'Guild pays 15 CR for the chart.', 'info');
  addLog(game, `Harvested ${ember.planets[0].name}: +16 ore, +5 ice, +0 bio.`, 'good');
  addLog(game, `Scanned ${ember.planets[1].name}: teeming biomass (11).`, 'gold');
  addLog(game, 'Asteroid strike — hull -9.', 'bad');
  addLog(game, `Scanned ${sable.planets[0].name}: deep Glacium ice (15).`, 'gold');
  if (opts && opts.scanTarget) {
    const planet = sable.planets[1];
    const pos = planetPosition(sable, planet, world.time);
    // Park close beside the world being scanned, so the scan ring reads.
    ship.x = pos.x - 130;
    ship.y = pos.y + 80;
    ship.angle = Math.atan2(pos.y - ship.y, pos.x - ship.x);
    game.action = {
      kind: 'scan',
      target: { kind: 'scan', system: sable, planet, x: pos.x, y: pos.y },
      seconds: 1.6,
      elapsed: 0.9,
      x: pos.x,
      y: pos.y,
      label: `SCANNING ${planet.name}…`,
    };
    ship.target = null;
    ship.vx = 0;
    ship.vy = 0;
  }
}

function poseVictory(game) {
  const world = game.world;
  for (const system of world.systems) {
    for (const planet of system.planets) planet.scanned = true;
    system.charted = true;
  }
  world.hollow.revealed = true;
  world.hollow.scanned = true;
  game.screen = 'victory';
  game.elapsed = 920;
  game.discoveries = 20;
  game.creditsEarned = 340;
  game.ship.fuel = 41;
  game.ship.hull = 72;
  game.ship.credits = 310;
  game.ship.ore = 24;
  game.ship.ice = 6;
  game.ship.bio = 9;
  game.score = 1840;
  game.ship.x = world.hollow.x - 260;
  game.ship.y = world.hollow.y + 140;
  addLog(game, 'All worlds charted. The Hollow Star is found.', 'gold');
  addLog(game, 'Scanned the Hollow Star — it is real, and it is ours.', 'gold');
  addLog(game, 'Voyage complete. Final score 1840.', 'gold');
}

export function applyShot(game, name) {
  if (name === 'start') {
    game.screen = 'title';
    return;
  }
  if (name === 'play') {
    poseMidGame(game, {});
    return;
  }
  if (name === 'scan') {
    poseMidGame(game, { scanTarget: true });
    return;
  }
  if (name === 'end') {
    poseVictory(game);
    return;
  }
}
