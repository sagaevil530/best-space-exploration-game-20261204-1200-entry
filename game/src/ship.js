// Ember Reach — the SS Kestrel: thrust, drift, autopilot, collisions, heat.
// One clear job: move the ship and keep its fuel, hull and timers honest.

import { CFG } from './config.js';
import { clamp, distance } from './random.js';
import { nearestStar } from './world.js';

export function createShip(world) {
  const home = world.systems[0];
  return {
    x: home.x + 420,
    y: home.y + 120,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: CFG.fuelMax,
    fuelMax: CFG.fuelMax,
    hull: CFG.hullMax,
    hullMax: CFG.hullMax,
    credits: 40,
    ore: 0,
    ice: 0,
    bio: 0,
    upgrades: { tanks: false, scanner: false, plating: false, drive: false },
    thrusting: false,
    thrustAmount: 0,
    target: null,
    invuln: 0,
    strandedTimer: 0,
    docked: false,
    landed: null,
    heatWarningAt: 0,
  };
}

export function scanRangeOf(ship) {
  return ship.upgrades.scanner ? CFG.scanRange + 120 : CFG.scanRange;
}

export function thrustOf(ship) {
  return CFG.thrustAccel * (ship.upgrades.drive ? 1.35 : 1);
}

function applyDamage(game, amount, reason) {
  const ship = game.ship;
  if (ship.invuln > 0) return;
  ship.hull = Math.max(0, ship.hull - amount);
  ship.invuln = CFG.asteroidInvulnSeconds;
  game.shake = 9;
  game.events.push({ type: 'damage', amount, reason });
}

export function updateShip(game, dt) {
  const ship = game.ship;
  const world = game.world;
  const input = game.input;

  if (ship.invuln > 0) ship.invuln -= dt;

  // Autopilot: click a point and the Kestrel flies herself there.
  let thrustX = 0;
  let thrustY = 0;
  if (ship.target) {
    const dx = ship.target.x - ship.x;
    const dy = ship.target.y - ship.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < CFG.autopilotArrive) {
      ship.target = null;
    } else {
      const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
      const want = Math.min(CFG.maxSpeed, dist * 1.6);
      const desiredVx = (dx / dist) * want;
      const desiredVy = (dy / dist) * want;
      thrustX = clamp((desiredVx - ship.vx) / 220, -1, 1);
      thrustY = clamp((desiredVy - ship.vy) / 220, -1, 1);
      const mag = Math.sqrt(thrustX * thrustX + thrustY * thrustY);
      if (mag > 1) {
        thrustX /= mag;
        thrustY /= mag;
      }
    }
  }

  // Manual thrust overrides autopilot.
  const manual = { x: 0, y: 0 };
  if (input.keys.has('w') || input.keys.has('ArrowUp')) manual.y -= 1;
  if (input.keys.has('s') || input.keys.has('ArrowDown')) manual.y += 1;
  if (input.keys.has('a') || input.keys.has('ArrowLeft')) manual.x -= 1;
  if (input.keys.has('d') || input.keys.has('ArrowRight')) manual.x += 1;
  if (manual.x !== 0 || manual.y !== 0) {
    const len = Math.sqrt(manual.x * manual.x + manual.y * manual.y);
    thrustX = manual.x / len;
    thrustY = manual.y / len;
    ship.target = null;
  }

  const thrusting = (thrustX !== 0 || thrustY !== 0) && ship.fuel > 0;
  ship.thrusting = thrusting;
  ship.thrustAmount = thrusting ? Math.min(1, Math.sqrt(thrustX * thrustX + thrustY * thrustY)) : 0;
  if (thrusting) {
    const accel = thrustOf(ship);
    ship.vx += thrustX * accel * dt;
    ship.vy += thrustY * accel * dt;
    ship.fuel = Math.max(0, ship.fuel - CFG.fuelBurnPerSecond * ship.thrustAmount * dt);
    const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (speed > 12) ship.angle = Math.atan2(ship.vy, ship.vx);
    game.events.push({ type: 'exhaust' });
  }

  // Drag and the speed cap keep the drift readable.
  const drag = Math.max(0, 1 - CFG.dragPerSecond * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  if (speed > CFG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CFG.maxSpeed;
    ship.vy = (ship.vy / speed) * CFG.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The Reach has an edge: bounce softly off it.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > world.width - 40) { ship.x = world.width - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > world.height - 40) { ship.y = world.height - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Asteroids: a hit costs hull and knocks the ship away.
  for (const rock of world.asteroids) {
    const d = distance(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.radius + 12) {
      const nx = (ship.x - rock.x) / (d || 1);
      const ny = (ship.y - rock.y) / (d || 1);
      ship.x = rock.x + nx * (rock.radius + 13);
      ship.y = rock.y + ny * (rock.radius + 13);
      const push = 160;
      ship.vx = nx * push + rock.vx;
      ship.vy = ny * push + rock.vy;
      applyDamage(game, CFG.asteroidDamage, 'asteroid strike');
    }
  }

  // Stars burn: flying too close cooks the hull.
  const star = nearestStar(world, ship.x, ship.y);
  if (star && star.distance < CFG.starHeatRange) {
    ship.hull = Math.max(0, ship.hull - CFG.starHeatPerSecond * dt);
    if (game.elapsed - ship.heatWarningAt > 4) {
      ship.heatWarningAt = game.elapsed;
      game.events.push({ type: 'heat', name: star.system.name });
    }
    game.events.push({ type: 'heatGlow' });
  }

  // Out of fuel with nothing to refine: the drift becomes a countdown.
  if (ship.fuel <= 0 && ship.ice <= 0 && !ship.docked) {
    ship.strandedTimer += dt;
    if (ship.strandedTimer > CFG.strandedSeconds) {
      game.events.push({ type: 'stranded' });
    }
  } else {
    ship.strandedTimer = 0;
  }

  // Planets ride their orbits on world.time; asteroids tumble on.
  for (const rock of world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.spin * dt;
  }
}
