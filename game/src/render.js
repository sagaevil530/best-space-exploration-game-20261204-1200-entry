// Ember Reach — everything the eye sees: space, systems, ship, HUD, log, overlays.
// One clear job: draw one frame of the game from the game state, nothing else.

import { CFG } from './config.js';
import { chartPercent, nearestPlanet, planetPosition } from './world.js';
import { makeRng } from './random.js';
import { recentLog } from './log.js';

const W = CFG.viewWidth;
const H = CFG.viewHeight;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, fraction, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  const fw = Math.max(0, Math.min(1, fraction)) * (w - 4);
  if (fw > 0) {
    rr(ctx, x + 2, y + 2, fw, h - 4, 3);
    ctx.fill();
  }
  ctx.fillStyle = '#eaf4ff';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
}

export function createBackdrop(seed) {
  const rng = makeRng(seed ^ 0x9e3779b9);
  const stars = document.createElement('canvas');
  stars.width = 1600;
  stars.height = 900;
  const sctx = stars.getContext('2d');
  for (let i = 0; i < 520; i++) {
    const x = rng.range(0, 1600);
    const y = rng.range(0, 900);
    const r = rng.range(0.4, 1.8);
    const a = rng.range(0.25, 1);
    sctx.fillStyle = rng.chance(0.8) ? `rgba(255,255,255,${a})` : `rgba(150,200,255,${a})`;
    sctx.beginPath();
    sctx.arc(x, y, r, 0, Math.PI * 2);
    sctx.fill();
  }
  const nebula = document.createElement('canvas');
  nebula.width = 1280;
  nebula.height = 720;
  const nctx = nebula.getContext('2d');
  const blobs = [
    { x: 220, y: 160, r: 300, c: 'rgba(80, 60, 160, 0.20)' },
    { x: 1050, y: 120, r: 260, c: 'rgba(20, 110, 140, 0.18)' },
    { x: 640, y: 620, r: 340, c: 'rgba(160, 60, 90, 0.14)' },
    { x: 1150, y: 600, r: 220, c: 'rgba(60, 90, 180, 0.16)' },
  ];
  for (const b of blobs) {
    const g = nctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, b.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    nctx.fillStyle = g;
    nctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
  return { stars, nebula };
}

function drawBackground(ctx, game) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, CFG.colors.spaceTop);
  grad.addColorStop(1, CFG.colors.spaceBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  const cam = game.camera;
  const nx = -((cam.x * 0.12) % 1280);
  const ny = -((cam.y * 0.12) % 720);
  ctx.globalAlpha = 0.9;
  ctx.drawImage(game.backdrop.nebula, nx - 640, ny - 360, 2560, 1440);
  ctx.drawImage(game.backdrop.nebula, nx + 640, ny + 360, 2560, 1440);
  const sx = -((cam.x * 0.3) % 1600);
  const sy = -((cam.y * 0.3) % 900);
  for (let ox = -1600; ox <= 1280; ox += 1600) {
    for (let oy = -900; oy <= 720; oy += 900) {
      ctx.drawImage(game.backdrop.stars, sx + ox, sy + oy);
    }
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, game, system) {
  const cam = game.camera;
  const x = system.x - cam.x;
  const y = system.y - cam.y;
  const r = system.starRadius;
  const glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 3.2);
  glow.addColorStop(0, system.starColor);
  glow.addColorStop(0.25, system.starColor + '55');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, 0, x, y, r);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.45, system.starColor);
  core.addColorStop(1, '#7a3d00');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(234,244,255,0.9)';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(system.name.toUpperCase(), x, y - r - 14);
}

function drawPlanet(ctx, game, system, planet) {
  const cam = game.camera;
  const pos = planetPosition(system, planet, game.world.time);
  const x = pos.x - cam.x;
  const y = pos.y - cam.y;
  if (x < -120 || x > W + 120 || y < -120 || y > H + 120) return;
  const r = planet.radius;

  // Faint orbit ring, so the map reads as a system.
  ctx.strokeStyle = 'rgba(140, 180, 255, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(system.x - cam.x, system.y - cam.y, planet.orbitRadius, 0, Math.PI * 2);
  ctx.stroke();

  if (planet.ring) {
    ctx.strokeStyle = 'rgba(210, 190, 255, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.9, r * 0.55, -0.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  const light = Math.atan2(system.y - pos.y, system.x - pos.x);
  const lx = x + Math.cos(light) * r * 0.35;
  const ly = y + Math.sin(light) * r * 0.35;
  const g = ctx.createRadialGradient(lx, ly, r * 0.1, x, y, r);
  g.addColorStop(0, planet.color);
  g.addColorStop(1, planet.color2);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // Craters and patches, seeded per planet so each world keeps its face.
  const prng = makeRng(planet.seed);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = 0; i < 6; i++) {
    const a = prng.range(0, Math.PI * 2);
    const d = prng.range(0, r * 0.6);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, prng.range(2, r * 0.22), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = planet.scanned ? '#cfe4ff' : '#8fa8c8';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(planet.name, x, y + r + 16);
  if (planet.scanned && !planet.harvested) {
    ctx.fillStyle = CFG.colors.gold;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('◆ RICH', x, y + r + 30);
  }
  if (planet.scanned && planet.harvested) {
    ctx.fillStyle = '#7fa0c8';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('· HARVESTED', x, y + r + 30);
  }
  return { x, y };
}

function drawStation(ctx, game) {
  const cam = game.camera;
  const st = game.world.station;
  const x = st.x - cam.x;
  const y = st.y - cam.y;
  if (x < -80 || x > W + 80 || y < -80 || y > H + 80) return;
  ctx.strokeStyle = '#9fc4e8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(159,196,232,0.6)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + game.world.time * 0.15;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8);
    ctx.lineTo(x + Math.cos(a) * 26, y + Math.sin(a) * 26);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfe4ff';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HAVEN RING', x, y - 38);
}

function drawHollowStar(ctx, game) {
  if (!game.world.hollow.revealed) return;
  const cam = game.camera;
  const h = game.world.hollow;
  const x = h.x - cam.x;
  const y = h.y - cam.y;
  if (x < -200 || x > W + 200 || y < -200 || y > H + 200) return;
  const pulse = 1 + Math.sin(game.elapsed * 2.4) * 0.12;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 150 * pulse);
  glow.addColorStop(0, 'rgba(255,255,255,0.95)');
  glow.addColorStop(0.3, 'rgba(180,220,255,0.5)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 150 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + game.elapsed * 0.1;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 46, y + Math.sin(a) * 46);
    ctx.lineTo(x + Math.cos(a) * 78, y + Math.sin(a) * 78);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eaf4ff';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE HOLLOW STAR', x, y - 92);
  if (!h.scanned) {
    ctx.fillStyle = CFG.colors.gold;
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText('SCAN IT — PRESS E', x, y + 96);
  }
}

function drawAsteroids(ctx, game) {
  const cam = game.camera;
  ctx.fillStyle = '#8a7a68';
  for (const rock of game.world.asteroids) {
    const x = rock.x - cam.x;
    const y = rock.y - cam.y;
    if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.rot);
    ctx.fillStyle = '#7d6f5e';
    ctx.beginPath();
    const prng = makeRng(rock.seed);
    const points = 8;
    for (let i = 0; i < points; i++) {
      const a = (i / points) * Math.PI * 2;
      const rr2 = rock.radius * prng.range(0.75, 1.1);
      const px = Math.cos(a) * rr2;
      const py = Math.sin(a) * rr2;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawShip(ctx, game) {
  const cam = game.camera;
  const ship = game.ship;
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.invuln > 0 && Math.floor(game.elapsed * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  if (ship.thrusting) {
    const flick = 14 + Math.sin(game.elapsed * 40) * 5;
    const flame = ctx.createLinearGradient(-12, 0, -12 - flick - 16, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 60, 0.8)');
    flame.addColorStop(1, 'rgba(255, 80, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-12 - flick - 14, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }
  // The Kestrel: a swept dart with a gold spine, drawn fresh for this game.
  ctx.fillStyle = '#dfe9f5';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, -3);
  ctx.lineTo(-7, 3);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(2, -3);
  ctx.lineTo(2, 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#18263f';
  ctx.beginPath();
  ctx.arc(7, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Autopilot line and marker.
  if (ship.target) {
    ctx.strokeStyle = 'rgba(95, 232, 255, 0.5)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ship.target.x - cam.x, ship.target.y - cam.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const tx = ship.target.x - cam.x;
    const ty = ship.target.y - cam.y;
    ctx.strokeStyle = CFG.colors.cyan;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tx, ty, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tx - 14, ty);
    ctx.lineTo(tx + 14, ty);
    ctx.moveTo(tx, ty - 14);
    ctx.lineTo(tx, ty + 14);
    ctx.stroke();
  }
}

function drawParticles(ctx, game) {
  const cam = game.camera;
  for (const p of game.particles) {
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x, y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawActionRing(ctx, game) {
  if (!game.action) return;
  const cam = game.camera;
  const frac = game.action.elapsed / game.action.seconds;
  const x = game.action.x - cam.x;
  const y = game.action.y - cam.y;
  ctx.strokeStyle = CFG.colors.cyan;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 46 + Math.sin(game.elapsed * 6) * 3, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(95,232,255,0.25)';
  ctx.beginPath();
  ctx.arc(x, y, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#eaf4ff';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(game.action.label, x, y - 58);
}

function drawHud(ctx, game) {
  const ship = game.ship;
  ctx.fillStyle = CFG.colors.hudPanel;
  rr(ctx, 0, 0, W, 46, 0);
  ctx.fill();
  ctx.strokeStyle = CFG.colors.hudLine;
  ctx.beginPath();
  ctx.moveTo(0, 46.5);
  ctx.lineTo(W, 46.5);
  ctx.stroke();

  bar(ctx, 14, 12, 210, 22, ship.fuel / ship.fuelMax, ship.fuel < 25 ? CFG.colors.red : CFG.colors.amber, 'FUEL', `${Math.ceil(ship.fuel)} / ${ship.fuelMax}`);
  bar(ctx, 236, 12, 210, 22, ship.hull / ship.hullMax, ship.hull < 30 ? CFG.colors.red : CFG.colors.green, 'HULL', `${Math.ceil(ship.hull)} / ${ship.hullMax}`);

  ctx.fillStyle = CFG.colors.hudText;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`◈ ${ship.credits} CR`, 470, 23);
  ctx.fillStyle = '#d9a45b';
  ctx.fillText(`ORE ${ship.ore}`, 580, 23);
  ctx.fillStyle = '#bfe8ff';
  ctx.fillText(`ICE ${ship.ice}`, 660, 23);
  ctx.fillStyle = '#7dff9e';
  ctx.fillText(`BIO ${ship.bio}`, 730, 23);

  ctx.textAlign = 'right';
  ctx.fillStyle = CFG.colors.gold;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`CHART ${chartPercent(game.world)}%`, 1010, 23);
  ctx.fillStyle = CFG.colors.hudDim;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(`T+ ${formatClockShort(game.elapsed)}`, 1266, 23);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function formatClockShort(elapsed) {
  const total = Math.floor(elapsed);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function drawLogPanel(ctx, game) {
  const x = W - 316;
  const y = 58;
  const w = 302;
  const entries = recentLog(game, 8);
  const h = 30 + entries.length * 20 + 10;
  ctx.fillStyle = CFG.colors.hudPanel;
  rr(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = CFG.colors.hudLine;
  rr(ctx, x, y, w, h, 8);
  ctx.stroke();
  ctx.fillStyle = CFG.colors.cyan;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText("SHIP'S LOG", x + 12, y + 20);
  const kindColor = { info: '#cfe4ff', good: '#7dff9e', bad: '#ff8fa0', gold: '#ffd76a' };
  entries.forEach((entry, i) => {
    const ey = y + 42 + i * 20;
    ctx.fillStyle = '#7fa0c8';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillText(entry.clock, x + 12, ey);
    ctx.fillStyle = kindColor[entry.kind] || '#cfe4ff';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText(entry.text.slice(0, 28), x + 96, ey);
  });
}

function drawMinimap(ctx, game) {
  const w = 216;
  const h = 150;
  const x = W - w - 14;
  const y = H - h - 14;
  ctx.fillStyle = CFG.colors.hudPanel;
  rr(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = CFG.colors.hudLine;
  rr(ctx, x, y, w, h, 8);
  ctx.stroke();
  const sx = w / game.world.width;
  const sy = h / game.world.height;
  for (const system of game.world.systems) {
    const charted = system.planets.every((p) => p.scanned);
    ctx.fillStyle = charted ? CFG.colors.green : system.starColor;
    ctx.beginPath();
    ctx.arc(x + system.x * sx, y + system.y * sy, charted ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (game.world.hollow.revealed) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + game.world.hollow.x * sx, y + game.world.hollow.y * sy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const ship = game.ship;
  if (ship.target) {
    ctx.strokeStyle = CFG.colors.cyan;
    ctx.beginPath();
    ctx.arc(x + ship.target.x * sx, y + ship.target.y * sy, 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(x + ship.x * sx, y + ship.y * sy);
  ctx.rotate(ship.angle);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(x + game.camera.x * sx, y + game.camera.y * sy, W * sx, H * sy);
  ctx.fillStyle = '#7fa0c8';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THE REACH', x + 8, y + 14);
}

function drawHints(ctx, game) {
  ctx.fillStyle = 'rgba(207, 228, 255, 0.75)';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD / arrows — thrust    ·    Click — autopilot    ·    E — scan / land / dock    ·    F — refine ice    ·    P — pause    ·    M — sound', 14, H - 16);
  if (game.ship.fuel <= 0 && game.ship.ice > 0) {
    ctx.fillStyle = CFG.colors.gold;
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OUT OF FUEL — press F to refine ice into fuel', W / 2, H - 44);
    ctx.textAlign = 'left';
  }
}

function drawPrompt(ctx, game) {
  if (!game.prompt || game.screen !== 'playing') return;
  ctx.fillStyle = 'rgba(8, 14, 34, 0.85)';
  const text = game.prompt;
  ctx.font = '700 15px system-ui, sans-serif';
  const tw = ctx.measureText(text).width;
  const x = (W - tw) / 2 - 18;
  rr(ctx, x, H - 92, tw + 36, 34, 8);
  ctx.fill();
  ctx.strokeStyle = CFG.colors.cyan;
  rr(ctx, x, H - 92, tw + 36, 34, 8);
  ctx.stroke();
  ctx.fillStyle = '#eaf4ff';
  ctx.textAlign = 'center';
  ctx.fillText(text, W / 2, H - 70);
  ctx.textAlign = 'left';
}

function drawToast(ctx, game) {
  if (!game.toast || game.elapsed > game.toast.until) return;
  ctx.font = '700 17px system-ui, sans-serif';
  const tw = ctx.measureText(game.toast.text).width;
  ctx.fillStyle = 'rgba(8, 14, 34, 0.85)';
  rr(ctx, (W - tw) / 2 - 16, 58, tw + 32, 34, 8);
  ctx.fill();
  ctx.strokeStyle = CFG.colors.gold;
  rr(ctx, (W - tw) / 2 - 16, 58, tw + 32, 34, 8);
  ctx.stroke();
  ctx.fillStyle = CFG.colors.gold;
  ctx.textAlign = 'center';
  ctx.fillText(game.toast.text, W / 2, 81);
  ctx.textAlign = 'left';
}

function overlayPanel(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(4, 7, 18, 0.72)';
  ctx.fillRect(0, 0, W, H);
  const w = 640;
  const h = 120 + lines.length * 26;
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  ctx.fillStyle = 'rgba(10, 18, 40, 0.96)';
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, W / 2, y + 52);
  ctx.fillStyle = '#cfe4ff';
  ctx.font = '600 15px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, W / 2, y + 92 + i * 26);
  });
  ctx.textAlign = 'left';
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(4, 7, 18, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = CFG.colors.gold;
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText('EMBER REACH', W / 2, 210);
  ctx.fillStyle = '#eaf4ff';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('Chart the Far Systems — a survey voyage of the Far Chart Guild', W / 2, 250);
  ctx.fillStyle = '#9fc4e8';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('Six star systems. Worlds uncharted. One lost star to find.', W / 2, 288);
  const blink = Math.floor(game.elapsed * 1.6) % 2 === 0;
  if (blink) {
    ctx.fillStyle = CFG.colors.cyan;
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText('— CLICK OR PRESS ENTER TO LAUNCH —', W / 2, 350);
  }
  ctx.fillStyle = '#cfe4ff';
  ctx.font = '600 14px system-ui, sans-serif';
  const lines = [
    'WASD / arrows — thrust your ship      ·      Click — set autopilot course',
    'E — scan a world, land to harvest, dock at Haven Ring',
    'Fuel burns with every burn. Ice refines into fuel. Asteroids and starfire hurt.',
    'Scan every world to reveal the Hollow Star — then scan it to win.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 420 + i * 26));
  ctx.fillStyle = '#7fa0c8';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('Sound on: M toggles music and effects · P pauses · R restarts', W / 2, 570);
  ctx.textAlign = 'left';
}

function drawShop(ctx, game) {
  const ship = game.ship;
  ctx.fillStyle = 'rgba(4, 7, 18, 0.68)';
  ctx.fillRect(0, 0, W, H);
  const w = 720;
  const h = 520;
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  ctx.fillStyle = 'rgba(10, 18, 40, 0.97)';
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = CFG.colors.cyan;
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.fillStyle = CFG.colors.gold;
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HAVEN RING — DOCKED', W / 2, y + 44);
  ctx.fillStyle = '#cfe4ff';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText(`Credits ${ship.credits}  ·  Ore ${ship.ore}  ·  Ice ${ship.ice}  ·  Bio ${ship.bio}  ·  Fuel ${Math.ceil(ship.fuel)}/${ship.fuelMax}  ·  Hull ${Math.ceil(ship.hull)}/${ship.hullMax}`, W / 2, y + 74);
  ctx.textAlign = 'left';

  game.clickables = [];
  let rowY = y + 104;
  ctx.fillStyle = CFG.colors.cyan;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('SHIP UPGRADES', x + 28, rowY);
  rowY += 14;
  CFG.upgrades.forEach((up) => {
    const owned = ship.upgrades[up.id];
    const afford = ship.credits >= up.price;
    const by = rowY + 8;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    rr(ctx, x + 28, by, w - 56, 40, 6);
    ctx.fill();
    ctx.fillStyle = '#eaf4ff';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(up.name, x + 42, by + 16);
    ctx.fillStyle = '#7fa0c8';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(up.desc, x + 42, by + 32);
    const btnX = x + w - 178;
    ctx.fillStyle = owned ? 'rgba(125,255,158,0.2)' : afford ? 'rgba(95,232,255,0.25)' : 'rgba(255,255,255,0.08)';
    rr(ctx, btnX, by + 5, 140, 30, 6);
    ctx.fill();
    ctx.fillStyle = owned ? CFG.colors.green : afford ? CFG.colors.cyan : '#7fa0c8';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(owned ? 'OWNED' : `${up.price} CR — BUY`, btnX + 70, by + 24);
    ctx.textAlign = 'left';
    if (!owned) game.clickables.push({ x: btnX, y: by + 5, w: 140, h: 30, action: `buy:${up.id}` });
    rowY += 52;
  });

  const actions = [
    { id: 'refine', label: `Refine ice → fuel  (${ship.ice} ice · 1 ice = ${CFG.iceToFuel} fuel)`, enabled: ship.ice > 0 && ship.fuel < ship.fuelMax },
    { id: 'buyfuel', label: `Buy 10 fuel — ${CFG.fuelBuyPricePer10} CR`, enabled: ship.credits >= CFG.fuelBuyPricePer10 && ship.fuel < ship.fuelMax },
    { id: 'repair', label: `Repair 10 hull — ${CFG.repairPricePer10} CR`, enabled: ship.credits >= CFG.repairPricePer10 && ship.hull < ship.hullMax },
    { id: 'sell', label: `Sell cargo — ore ${CFG.oreSellPrice} CR · bio ${CFG.bioSellPrice} CR each`, enabled: ship.ore > 0 || ship.bio > 0 },
  ];
  ctx.fillStyle = CFG.colors.cyan;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('SERVICES', x + 28, rowY + 6);
  rowY += 20;
  actions.forEach((a) => {
    const by = rowY + 4;
    ctx.fillStyle = a.enabled ? 'rgba(95,232,255,0.22)' : 'rgba(255,255,255,0.06)';
    rr(ctx, x + 28, by, w - 56, 32, 6);
    ctx.fill();
    ctx.fillStyle = a.enabled ? '#eaf4ff' : '#7fa0c8';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(a.label, W / 2, by + 21);
    ctx.textAlign = 'left';
    if (a.enabled) game.clickables.push({ x: x + 28, y: by, w: w - 56, h: 32, action: a.id });
    rowY += 40;
  });
  ctx.fillStyle = CFG.colors.gold;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press E or click UNDOCK to leave — your chart is saved in the log', W / 2, y + h - 22);
  ctx.textAlign = 'left';
  game.clickables.push({ x: x + w - 150, y: y + h - 44, w: 122, h: 30, action: 'undock' });
  ctx.fillStyle = 'rgba(255,179,71,0.25)';
  rr(ctx, x + w - 150, y + h - 44, 122, 30, 6);
  ctx.fill();
  ctx.fillStyle = CFG.colors.gold;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('UNDOCK ⏎', x + w - 89, y + h - 24);
  ctx.textAlign = 'left';
}

export function render(game) {
  const ctx = game.ctx;
  const cam = game.camera;
  const ship = game.ship;
  cam.x = Math.max(0, Math.min(game.world.width - W, ship.x - W / 2 + (game.screen === 'title' ? Math.sin(game.elapsed * 0.05) * 200 : 0)));
  cam.y = Math.max(0, Math.min(game.world.height - H, ship.y - H / 2));
  if (game.shake > 0) {
    cam.x += (Math.random() - 0.5) * game.shake;
    cam.y += (Math.random() - 0.5) * game.shake;
    game.shake = Math.max(0, game.shake - 0.6);
  }

  drawBackground(ctx, game);
  for (const system of game.world.systems) drawStar(ctx, game, system);
  drawHollowStar(ctx, game);
  for (const system of game.world.systems) {
    for (const planet of system.planets) drawPlanet(ctx, game, system, planet);
  }
  drawAsteroids(ctx, game);
  drawStation(ctx, game);
  drawShip(ctx, game);
  drawParticles(ctx, game);
  drawActionRing(ctx, game);

  if (game.screen === 'title') {
    drawTitle(ctx, game);
    return;
  }
  drawHud(ctx, game);
  drawLogPanel(ctx, game);
  drawMinimap(ctx, game);
  drawHints(ctx, game);
  drawPrompt(ctx, game);
  drawToast(ctx, game);

  if (game.screen === 'paused') {
    overlayPanel(ctx, 'PAUSED', ['The Kestrel holds position among the stars.', 'Press P or click to resume the voyage.'], CFG.colors.cyan);
  } else if (game.screen === 'docked') {
    drawShop(ctx, game);
  } else if (game.screen === 'gameover') {
    overlayPanel(ctx, 'VOYAGE LOST', [
      game.endReason || 'The Kestrel is gone.',
      `Charted ${chartPercent(game.world)}% of the Reach · ${game.discoveries} discoveries · ${game.creditsEarned} credits earned`,
      'Press R to launch a new survey.',
    ], CFG.colors.red);
  } else if (game.screen === 'victory') {
    overlayPanel(ctx, 'THE REACH IS CHARTED', [
      'Every world scanned. The Hollow Star is yours to name.',
      `Score ${game.score}  ·  ${game.discoveries} discoveries  ·  ${formatClockShort(game.elapsed)} on the clock`,
      `Fuel ${Math.ceil(game.ship.fuel)} left · Hull ${Math.ceil(game.ship.hull)} left · ${game.ship.credits} credits banked`,
      'Press R to survey the Reach again.',
    ], CFG.colors.gold);
  }
}

export { nearestPlanet };
