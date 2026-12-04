// Ember Reach — the game itself: state, loop, scanning, landing, docking, winning.
// One clear job: own the screens and the rules, and hand drawing to render.js.

import { CFG, FICTION } from './config.js';
import {
  chartPercent,
  chartableCount,
  createWorld,
  nearestPlanet,
  nearestStar,
  planetPosition,
  scannedPlanetCount,
} from './world.js';
import { createShip, scanRangeOf, updateShip } from './ship.js';
import { createInput, endFrameInput, keyPressed } from './input.js';
import { createAudio, ensureAudio, playSfx, setThrustSound, toggleMute } from './audio.js';
import { addLog, createLog } from './log.js';
import { createBackdrop, render } from './render.js';
import { applyShot } from './shots.js';
import { clamp, distance } from './random.js';

function readSeed() {
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed'));
  if (Number.isInteger(seed) && seed > 0) return seed;
  return (Date.now() % 2147483646) + 1;
}

function readShot() {
  const params = new URLSearchParams(window.location.search);
  return params.get('shot') || null;
}

export function createGame(canvas, seed) {
  const world = createWorld(seed);
  const game = {
    canvas,
    ctx: canvas.getContext('2d'),
    world,
    ship: createShip(world),
    input: createInput(canvas),
    audio: createAudio(),
    log: createLog(),
    backdrop: createBackdrop(seed),
    camera: { x: 0, y: 0 },
    screen: 'title',
    elapsed: 0,
    particles: [],
    events: [],
    shake: 0,
    action: null,
    prompt: null,
    toast: null,
    clickables: [],
    discoveries: 0,
    creditsEarned: 0,
    score: 0,
    endReason: '',
    shot: readShot(),
  };
  return game;
}

function showToast(game, text, seconds = 3) {
  game.toast = { text, until: game.elapsed + seconds };
}

function spawnParticles(game, x, y, count, color, speed = 60) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    game.particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.7,
      maxLife: 0.7,
      size: 1.5 + Math.random() * 2,
      color,
    });
  }
}

function describeRichness(planet) {
  const parts = [];
  if (planet.richness.ore >= 10) parts.push(`rich Ferrum ore (${planet.richness.ore})`);
  else if (planet.richness.ore >= 4) parts.push(`some Ferrum ore (${planet.richness.ore})`);
  if (planet.richness.ice >= 10) parts.push(`deep Glacium ice (${planet.richness.ice})`);
  else if (planet.richness.ice >= 4) parts.push(`some Glacium ice (${planet.richness.ice})`);
  if (planet.richness.bio >= 8) parts.push(`teeming biomass (${planet.richness.bio})`);
  else if (planet.richness.bio >= 3) parts.push(`traces of biomass (${planet.richness.bio})`);
  return parts.length > 0 ? parts.join(', ') : 'barren rock, little of value';
}

function finishScan(game, target) {
  const ship = game.ship;
  if (target.kind === 'hollow') {
    game.world.hollow.scanned = true;
    game.discoveries++;
    addLog(game, `Scanned ${FICTION.hollowStarName} — it is real, and it is ours.`, 'gold');
    finishVictory(game);
    return;
  }
  const planet = target.planet;
  planet.scanned = true;
  ship.credits += CFG.discoveryCredits;
  game.creditsEarned += CFG.discoveryCredits;
  game.discoveries++;
  addLog(game, `Scanned ${planet.name}: ${describeRichness(planet)}.`, 'gold');
  addLog(game, `Guild pays ${CFG.discoveryCredits} CR for the chart.`, 'info');
  playSfx(game.audio, 'scanDone');
  spawnParticles(game, target.x, target.y, 18, '#5fe8ff', 90);
  const system = target.system;
  if (system.planets.every((p) => p.scanned)) {
    system.charted = true;
    addLog(game, `${system.name} system fully charted.`, 'good');
  }
  if (scannedPlanetCount(game.world) >= chartableCount(game.world) - 1) {
    game.world.hollow.revealed = true;
    showToast(game, 'THE HOLLOW STAR REVEALED — far edge of the Reach', 5);
    addLog(game, 'All worlds charted. Long-range scopes catch a pale star beyond the edge — the Hollow Star.', 'gold');
    playSfx(game.audio, 'reveal');
  }
}

function finishLand(game, target) {
  const ship = game.ship;
  const planet = target.planet;
  planet.harvested = true;
  const r = planet.richness;
  ship.ore += r.ore;
  ship.ice += r.ice;
  ship.bio += r.bio;
  addLog(game, `Harvested ${planet.name}: +${r.ore} ore, +${r.ice} ice, +${r.bio} bio.`, 'good');
  playSfx(game.audio, 'harvest');
  spawnParticles(game, target.x, target.y, 22, '#ffd76a', 110);
  showToast(game, `Harvested ${planet.name} — +${r.ore} ore · +${r.ice} ice · +${r.bio} bio`, 3);
}

function finishVictory(game) {
  const ship = game.ship;
  game.score = Math.max(
    0,
    Math.round(
      1000 +
        game.discoveries * 50 +
        ship.credits * 2 +
        Math.ceil(ship.hull) * 3 +
        Math.ceil(ship.fuel) * 2 -
        game.elapsed * 0.2,
    ),
  );
  game.screen = 'victory';
  playSfx(game.audio, 'victory');
  addLog(game, `Voyage complete. Final score ${game.score}.`, 'gold');
}

function gameOver(game, reason) {
  game.endReason = reason;
  game.screen = 'gameover';
  playSfx(game.audio, 'damage');
  addLog(game, reason, 'bad');
}

function startAction(game, kind, target, seconds, label) {
  game.action = { kind, target, seconds, elapsed: 0, x: target.x, y: target.y, label };
  game.ship.vx *= 0.15;
  game.ship.vy *= 0.15;
  if (kind === 'scan' || kind === 'hollow') playSfx(game.audio, 'scanStart');
}

function contextTarget(game) {
  const ship = game.ship;
  const world = game.world;
  const stationDistance = distance(ship.x, ship.y, world.station.x, world.station.y);
  if (stationDistance < 110) {
    return { kind: 'dock', x: world.station.x, y: world.station.y, label: 'Dock at Haven Ring' };
  }
  if (world.hollow.revealed && !world.hollow.scanned) {
    const d = distance(ship.x, ship.y, world.hollow.x, world.hollow.y) - 60;
    if (d < scanRangeOf(ship)) {
      return { kind: 'hollow', x: world.hollow.x, y: world.hollow.y, label: `Scan ${FICTION.hollowStarName}` };
    }
  }
  const near = nearestPlanet(world, ship.x, ship.y, scanRangeOf(ship) + 60);
  if (!near) return null;
  if (!near.planet.scanned && near.distance < scanRangeOf(ship)) {
    return { kind: 'scan', system: near.system, planet: near.planet, x: near.x, y: near.y, label: `Scan ${near.planet.name}` };
  }
  if (near.planet.scanned && !near.planet.harvested && near.distance < CFG.landRange) {
    const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
    if (speed < CFG.landSpeedMax) {
      return { kind: 'land', system: near.system, planet: near.planet, x: near.x, y: near.y, label: `Land on ${near.planet.name}` };
    }
    return { kind: 'tooFast', label: `Slow down to land on ${near.planet.name}` };
  }
  if (near.planet.scanned && near.planet.harvested) {
    return { kind: 'done', label: `${near.planet.name} — charted and harvested` };
  }
  return null;
}

function applyShopAction(game, action) {
  const ship = game.ship;
  const audio = game.audio;
  if (action.startsWith('buy:')) {
    const id = action.slice(4);
    const up = CFG.upgrades.find((u) => u.id === id);
    if (!up || ship.upgrades[id] || ship.credits < up.price) {
      playSfx(audio, 'error');
      return;
    }
    ship.credits -= up.price;
    ship.upgrades[id] = true;
    if (id === 'tanks') {
      ship.fuelMax += 60;
      ship.fuel = Math.min(ship.fuelMax, ship.fuel + 60);
    }
    if (id === 'plating') {
      ship.hullMax += 50;
      ship.hull = Math.min(ship.hullMax, ship.hull + 50);
    }
    addLog(game, `Installed ${up.name} at Haven Ring.`, 'good');
    playSfx(audio, 'buy');
    return;
  }
  if (action === 'refine') {
    if (ship.ice <= 0 || ship.fuel >= ship.fuelMax) return;
    ship.ice -= 1;
    ship.fuel = Math.min(ship.fuelMax, ship.fuel + CFG.iceToFuel);
    addLog(game, `Refined 1 ice into ${CFG.iceToFuel} fuel.`, 'good');
    playSfx(audio, 'buy');
    return;
  }
  if (action === 'buyfuel') {
    if (ship.credits < CFG.fuelBuyPricePer10 || ship.fuel >= ship.fuelMax) return;
    ship.credits -= CFG.fuelBuyPricePer10;
    ship.fuel = Math.min(ship.fuelMax, ship.fuel + 10);
    addLog(game, 'Bought 10 fuel at Haven Ring.', 'info');
    playSfx(audio, 'buy');
    return;
  }
  if (action === 'repair') {
    if (ship.credits < CFG.repairPricePer10 || ship.hull >= ship.hullMax) return;
    ship.credits -= CFG.repairPricePer10;
    ship.hull = Math.min(ship.hullMax, ship.hull + 10);
    addLog(game, 'Hull patched at Haven Ring.', 'good');
    playSfx(audio, 'buy');
    return;
  }
  if (action === 'sell') {
    const gain = ship.ore * CFG.oreSellPrice + ship.bio * CFG.bioSellPrice;
    if (gain <= 0) return;
    ship.credits += gain;
    game.creditsEarned += gain;
    addLog(game, `Sold cargo for ${gain} CR.`, 'good');
    ship.ore = 0;
    ship.bio = 0;
    playSfx(audio, 'buy');
    return;
  }
  if (action === 'undock') {
    game.screen = 'playing';
    addLog(game, 'Undocked from Haven Ring.', 'info');
    playSfx(audio, 'dock');
  }
}

function drainEvents(game) {
  for (const event of game.events) {
    if (event.type === 'exhaust') {
      const ship = game.ship;
      const back = ship.angle + Math.PI;
      game.particles.push({
        x: ship.x + Math.cos(back) * 14,
        y: ship.y + Math.sin(back) * 14,
        vx: Math.cos(back) * 40 + (Math.random() - 0.5) * 20,
        vy: Math.sin(back) * 40 + (Math.random() - 0.5) * 20,
        life: 0.45,
        maxLife: 0.45,
        size: 2,
        color: '#ffb347',
      });
    } else if (event.type === 'damage') {
      addLog(game, `${event.reason} — hull -${event.amount}.`, 'bad');
      playSfx(game.audio, 'damage');
    } else if (event.type === 'heat') {
      addLog(game, `Starfire near ${event.name} — hull burning!`, 'bad');
      playSfx(game.audio, 'flare');
    } else if (event.type === 'stranded') {
      gameOver(game, 'Out of fuel, adrift in the dark. The Guild files the Kestrel as lost.');
    }
  }
  game.events.length = 0;
}

function updateParticles(game, dt) {
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

function updatePlaying(game, dt) {
  const ship = game.ship;
  game.elapsed += dt;
  game.world.time += dt;

  if (game.action) {
    game.action.elapsed += dt;
    ship.vx *= 0.9;
    ship.vy *= 0.9;
    if (game.action.elapsed >= game.action.seconds) {
      const action = game.action;
      game.action = null;
      if (action.kind === 'scan' || action.kind === 'hollow') finishScan(game, action.target);
      else if (action.kind === 'land') finishLand(game, action.target);
      else if (action.kind === 'dock') {
        game.screen = 'docked';
        addLog(game, 'Docked at Haven Ring. The Guild quartermaster is waiting.', 'info');
        playSfx(game.audio, 'dock');
      }
    }
  } else {
    updateShip(game, dt);
  }

  const target = contextTarget(game);
  if (game.action) {
    game.prompt = null;
  } else if (target && target.kind !== 'tooFast' && target.kind !== 'done') {
    game.prompt = `Press E — ${target.label}`;
  } else if (target && target.kind === 'tooFast') {
    game.prompt = target.label;
  } else if (target && target.kind === 'done') {
    game.prompt = target.label;
  } else {
    game.prompt = null;
  }

  if (keyPressed(game.input, 'e') && !game.action && target) {
    if (target.kind === 'scan') startAction(game, 'scan', target, CFG.scanSeconds, `SCANNING ${target.planet.name}…`);
    else if (target.kind === 'land') startAction(game, 'land', target, CFG.landSeconds, `LANDING ON ${target.planet.name}…`);
    else if (target.kind === 'dock') startAction(game, 'dock', target, 0.8, 'DOCKING…');
    else if (target.kind === 'hollow') startAction(game, 'hollow', target, CFG.scanSeconds, `SCANNING ${FICTION.hollowStarName.toUpperCase()}…`);
    else playSfx(game.audio, 'error');
  }
  if (keyPressed(game.input, 'f') && !game.action) {
    if (ship.ice > 0 && ship.fuel < ship.fuelMax) {
      ship.ice -= 1;
      ship.fuel = Math.min(ship.fuelMax, ship.fuel + CFG.iceToFuel);
      addLog(game, `Field refinery: 1 ice → ${CFG.iceToFuel} fuel.`, 'good');
      playSfx(game.audio, 'buy');
    } else {
      playSfx(game.audio, 'error');
    }
  }

  setThrustSound(game.audio, ship.thrusting ? ship.thrustAmount : 0);
  drainEvents(game);
  updateParticles(game, dt);
  if (ship.hull <= 0 && game.screen === 'playing') {
    gameOver(game, 'Hull breached. The Kestrel breaks apart among the stars.');
  }
}

function handleScreenInput(game) {
  const input = game.input;
  if (game.screen === 'title') {
    if (keyPressed(input, 'Enter') || input.clicked) {
      ensureAudio(game.audio);
      game.screen = 'playing';
      addLog(game, `Launched from ${FICTION.homeStation} aboard ${FICTION.shipName}.`, 'info');
      addLog(game, 'Guild orders: chart every world in the Reach.', 'info');
      addLog(game, 'Fuel is life — ice refines into fuel. Mind the asteroids.', 'info');
      playSfx(game.audio, 'dock');
    }
    return;
  }
  if (game.screen === 'paused') {
    if (keyPressed(input, 'p') || input.clicked) game.screen = 'playing';
    return;
  }
  if (game.screen === 'docked') {
    if (input.clicked) {
      for (const button of game.clickables) {
        if (
          input.clickX >= button.x &&
          input.clickX <= button.x + button.w &&
          input.clickY >= button.y &&
          input.clickY <= button.y + button.h
        ) {
          applyShopAction(game, button.action);
          return;
        }
      }
    }
    if (keyPressed(input, 'e') || keyPressed(input, 'Enter')) {
      game.screen = 'playing';
      addLog(game, 'Undocked from Haven Ring.', 'info');
    }
    return;
  }
  if (game.screen === 'gameover' || game.screen === 'victory') {
    if (keyPressed(input, 'r')) restartGame(game);
    return;
  }
  if (game.screen === 'playing') {
    if (keyPressed(input, 'p')) {
      game.screen = 'paused';
      setThrustSound(game.audio, 0);
      return;
    }
    if (keyPressed(input, 'm')) {
      const muted = toggleMute(game.audio);
      showToast(game, muted ? 'Sound off' : 'Sound on', 1.5);
      return;
    }
    if (input.clicked) {
      ensureAudio(game.audio);
      const worldX = input.clickX + game.camera.x;
      const worldY = input.clickY + game.camera.y;
      // Clicking a planet sets course for it; anywhere else is a waypoint.
      const near = nearestPlanet(game.world, worldX, worldY, 70);
      if (near) {
        game.ship.target = { x: near.x, y: near.y };
        showToast(game, `Course set — ${near.planet.name}`, 1.5);
      } else {
        const star = nearestStar(game.world, worldX, worldY);
        if (star && star.distance < 90) {
          game.ship.target = { x: star.system.x, y: star.system.y };
          showToast(game, `Course set — ${star.system.name} system`, 1.5);
        } else {
          game.ship.target = { x: clamp(worldX, 0, game.world.width), y: clamp(worldY, 0, game.world.height) };
        }
      }
    }
  }
}

function restartGame(game) {
  const seed = (Date.now() % 2147483646) + 1;
  const fresh = createGame(game.canvas, seed);
  Object.keys(game).forEach((key) => delete game[key]);
  Object.assign(game, fresh);
  game.screen = 'playing';
  addLog(game, `Launched from ${FICTION.homeStation} aboard ${FICTION.shipName}.`, 'info');
  addLog(game, 'Guild orders: chart every world in the Reach.', 'info');
}

function frame(game, now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  handleScreenInput(game);
  if (game.screen === 'title') {
    game.elapsed += dt;
    game.world.time += dt;
    updateParticles(game, dt);
  } else if (game.screen === 'playing') {
    updatePlaying(game, dt);
  } else if (game.screen === 'docked' || game.screen === 'gameover' || game.screen === 'victory') {
    game.world.time += dt;
    updateParticles(game, dt);
    if (game.screen === 'docked') game.elapsed += dt;
  }
  render(game);
  endFrameInput(game.input);
  requestAnimationFrame((t) => frame(game, t));
}

export function startGame() {
  const canvas = document.getElementById('game');
  canvas.width = CFG.viewWidth;
  canvas.height = CFG.viewHeight;
  const seed = readSeed();
  const game = createGame(canvas, seed);
  window.__ember = game;
  if (game.shot) {
    applyShot(game, game.shot);
    window.__shotReady = true;
  }
  requestAnimationFrame((t) => frame(game, t));
  return game;
}
