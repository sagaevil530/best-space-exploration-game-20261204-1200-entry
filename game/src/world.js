// Ember Reach — the star map: systems, planets, asteroid belts, home station.
// One clear job: build a seeded Reach and answer where everything is right now.

import { CFG, PLANET_NAMES, STAR_NAMES } from './config.js';
import { makeRng } from './random.js';

const STAR_COLORS = ['#ffb347', '#ff8a5f', '#ffe9a8', '#ff6e8a', '#8fd0ff', '#c9a7ff'];

const PLANET_STYLE = {
  rock: { color: '#9a8a7a', color2: '#5d5348', richness: { ore: 14, ice: 2, bio: 0 } },
  desert: { color: '#d9a45b', color2: '#8a5f2c', richness: { ore: 8, ice: 1, bio: 2 } },
  verdant: { color: '#58b368', color2: '#2c6e44', richness: { ore: 3, ice: 4, bio: 12 } },
  ice: { color: '#bfe8ff', color2: '#5f9fc9', richness: { ore: 2, ice: 16, bio: 0 } },
  gas: { color: '#c9a7e8', color2: '#6e5a9e', richness: { ore: 4, ice: 8, bio: 1 } },
  lava: { color: '#e85d3d', color2: '#7a2413', richness: { ore: 18, ice: 0, bio: 0 } },
};

const TYPE_BY_ORBIT = ['lava', 'rock', 'desert', 'verdant', 'ice', 'gas'];

function pickPlanetType(rng, orbitIndex) {
  const base = TYPE_BY_ORBIT[Math.min(orbitIndex, TYPE_BY_ORBIT.length - 1)];
  if (rng.chance(0.22)) return rng.pick(Object.keys(PLANET_STYLE));
  return base;
}

function buildPlanet(rng, systemName, orbitIndex, orbitRadius) {
  const type = pickPlanetType(rng, orbitIndex);
  const style = PLANET_STYLE[type];
  const name = rng.pick(PLANET_NAMES[type]);
  const richness = {
    ore: Math.max(0, style.richness.ore + rng.int(-2, 4)),
    ice: Math.max(0, style.richness.ice + rng.int(-1, 4)),
    bio: Math.max(0, style.richness.bio + rng.int(-1, 3)),
  };
  return {
    name: `${name} ${systemName.slice(0, 1)}-${orbitIndex + 1}`,
    type,
    color: style.color,
    color2: style.color2,
    orbitRadius,
    angle: rng.range(0, Math.PI * 2),
    speed: rng.range(0.02, 0.06) * (rng.chance(0.5) ? 1 : -1),
    radius: type === 'gas' ? rng.int(34, 46) : rng.int(16, 28),
    ring: type === 'gas' && rng.chance(0.6),
    richness,
    scanned: false,
    harvested: false,
    seed: rng.int(1, 999999),
  };
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const systems = [];
  const baseSpots = [
    { x: 850, y: 850 },
    { x: 2350, y: 700 },
    { x: 3900, y: 900 },
    { x: 1250, y: 2350 },
    { x: 2900, y: 2400 },
    { x: 4300, y: 2600 },
  ];
  STAR_NAMES.forEach((name, i) => {
    const spot = baseSpots[i];
    const x = spot.x + rng.range(-160, 160);
    const y = spot.y + rng.range(-160, 160);
    const planetCount = i === 0 ? 3 : rng.int(2, 4);
    const planets = [];
    let orbit = 210;
    for (let p = 0; p < planetCount; p++) {
      planets.push(buildPlanet(rng, name, p, orbit));
      orbit += rng.int(150, 210);
    }
    systems.push({
      id: i,
      name,
      x,
      y,
      starRadius: rng.int(52, 68),
      starColor: STAR_COLORS[i % STAR_COLORS.length],
      planets,
      charted: false,
    });
  });

  // Three asteroid belts strung between the systems, where the lanes run.
  const asteroids = [];
  const beltCenters = [
    { x: 1600, y: 1500, rx: 620, ry: 300 },
    { x: 3300, y: 1650, rx: 700, ry: 320 },
    { x: 2400, y: 2900, rx: 800, ry: 240 },
  ];
  beltCenters.forEach((belt) => {
    const count = 30;
    for (let i = 0; i < count; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(0.55, 1);
      asteroids.push({
        x: belt.x + Math.cos(a) * belt.rx * r,
        y: belt.y + Math.sin(a) * belt.ry * r,
        radius: rng.int(7, 20),
        vx: rng.range(-6, 6),
        vy: rng.range(-6, 6),
        rot: rng.range(0, Math.PI * 2),
        spin: rng.range(-0.4, 0.4),
        seed: rng.int(1, 999999),
      });
    }
  });

  const home = systems[0];
  const station = {
    x: home.x + 320,
    y: home.y - 180,
    systemId: 0,
    name: 'Haven Ring',
  };

  const world = {
    seed,
    width: CFG.worldWidth,
    height: CFG.worldHeight,
    systems,
    asteroids,
    station,
    hollow: {
      x: 4860,
      y: 3220,
      name: 'Hollow Star',
      revealed: false,
      scanned: false,
    },
    totalPlanets: systems.reduce((sum, s) => sum + s.planets.length, 0),
    time: 0,
  };
  return world;
}

export function planetPosition(system, planet, time) {
  const angle = planet.angle + time * planet.speed;
  return {
    x: system.x + Math.cos(angle) * planet.orbitRadius,
    y: system.y + Math.sin(angle) * planet.orbitRadius,
  };
}

export function scannedPlanetCount(world) {
  let count = 0;
  for (const system of world.systems) {
    for (const planet of system.planets) {
      if (planet.scanned) count++;
    }
  }
  if (world.hollow.scanned) count++;
  return count;
}

export function chartableCount(world) {
  return world.totalPlanets + 1;
}

export function chartPercent(world) {
  return Math.round((scannedPlanetCount(world) / chartableCount(world)) * 100);
}

export function nearestPlanet(world, x, y, maxDistance) {
  let best = null;
  let bestDistance = maxDistance;
  for (const system of world.systems) {
    for (const planet of system.planets) {
      const pos = planetPosition(system, planet, world.time);
      const dx = pos.x - x;
      const dy = pos.y - y;
      const d = Math.sqrt(dx * dx + dy * dy) - planet.radius;
      if (d < bestDistance) {
        bestDistance = d;
        best = { system, planet, x: pos.x, y: pos.y, distance: d };
      }
    }
  }
  return best;
}

export function nearestStar(world, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const system of world.systems) {
    const dx = system.x - x;
    const dy = system.y - y;
    const d = Math.sqrt(dx * dx + dy * dy) - system.starRadius;
    if (d < bestDistance) {
      bestDistance = d;
      best = { system, distance: d };
    }
  }
  if (world.hollow.revealed) {
    const dx = world.hollow.x - x;
    const dy = world.hollow.y - y;
    const d = Math.sqrt(dx * dx + dy * dy) - 60;
    if (d < bestDistance) {
      bestDistance = d;
      best = { system: { name: world.hollow.name, x: world.hollow.x, y: world.hollow.y, starRadius: 60, starColor: '#e8f4ff' }, distance: d };
    }
  }
  return best;
}
