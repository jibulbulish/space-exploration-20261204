// Everything the player sees: the star system, the skiff, the HUD, the log,
// the minimap and the three screens. Canvas 2D only, no images, no fonts
// loaded from anywhere: the type is the browser's own sans-serif.
import {
  COLORS, EXPEDITION_SECONDS, RESOURCE_LABELS, SHIP, VIEW_H, VIEW_W, WORLD_RADIUS,
} from './config.js';
import { expeditionRank } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';

const MINIMAP_SIZE = 208;
const MINIMAP_MARGIN = 16;

function fmtTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function fmtCredits(n) {
  return n.toLocaleString('en-US');
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.panel;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  if (label) {
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  }
}

function drawStarfield(ctx, world, cam, scale, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, COLORS.spaceTop);
  grad.addColorStop(1, COLORS.spaceBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const neb of world.nebulae) {
    const sx = (neb.x - cam.x) * scale + VIEW_W / 2;
    const sy = (neb.y - cam.y) * scale + VIEW_H / 2;
    const r = neb.radius * scale;
    if (sx < -r || sx > VIEW_W + r || sy < -r || sy > VIEW_H + r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, neb.hue + '55');
    g.addColorStop(1, neb.hue + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const star of world.stars) {
    const par = 1 - star.layer * 0.22; // far stars move slower: parallax
    const sx = (star.x * par - cam.x) * scale + VIEW_W / 2;
    const sy = (star.y * par - cam.y) * scale + VIEW_H / 2;
    if (sx < -4 || sx > VIEW_W + 4 || sy < -4 || sy > VIEW_H + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(now * 1.7 + star.twinkle);
    ctx.fillStyle = `rgba(255,255,255,${(0.35 + star.layer * 0.2) * tw})`;
    ctx.fillRect(sx, sy, star.size, star.size);
  }
}

function drawStar(ctx, world, cam, scale) {
  const { x, y, radius } = world.star;
  const sx = (x - cam.x) * scale + VIEW_W / 2;
  const sy = (y - cam.y) * scale + VIEW_H / 2;
  const r = radius * scale;
  const glow = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r * 3.2);
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.5)');
  glow.addColorStop(0.4, 'rgba(255, 170, 60, 0.16)');
  glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(sx - r * 0.3, sy - r * 0.3, r * 0.1, sx, sy, r);
  body.addColorStop(0, '#fff8d8');
  body.addColorStop(0.6, '#ffd76a');
  body.addColorStop(1, '#ff9a2e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.dim;
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HELIARA', sx, sy + r + 16);
}

function drawPlanet(ctx, planet, cam, scale, now) {
  const sx = (planet.x - cam.x) * scale + VIEW_W / 2;
  const sy = (planet.y - cam.y) * scale + VIEW_H / 2;
  const r = planet.radius * scale;
  if (sx < -r - 40 || sx > VIEW_W + r + 40 || sy < -r - 40 || sy > VIEW_H + r + 40) return;
  // Orbit path, faint, so the system reads as a map.
  ctx.strokeStyle = 'rgba(140, 170, 210, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(VIEW_W / 2 - cam.x * scale, VIEW_H / 2 - cam.y * scale, planet.orbit * scale, 0, Math.PI * 2);
  ctx.stroke();

  const body = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r);
  body.addColorStop(0, planet.accent);
  body.addColorStop(0.45, planet.color);
  body.addColorStop(1, planet.dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = Math.max(1, r * 0.06);
  if (planet.kind === 'gas giant') {
    for (let i = -3; i <= 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(sx - r, sy + (i * r) / 3.2);
      ctx.bezierCurveTo(sx - r * 0.3, sy + (i * r) / 3.2 + r * 0.12, sx + r * 0.3, sy + (i * r) / 3.2 - r * 0.12, sx + r, sy + (i * r) / 3.2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(214, 84, 44, 0.75)';
    ctx.beginPath();
    ctx.ellipse(sx + r * 0.35, sy + r * 0.42, r * 0.3, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (planet.kind === 'volcanic') {
    ctx.strokeStyle = 'rgba(255, 179, 71, 0.85)';
    ctx.lineWidth = Math.max(1, r * 0.045);
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * r * 0.2, sy + Math.sin(a) * r * 0.2);
      ctx.lineTo(sx + Math.cos(a + 0.5) * r * 0.85, sy + Math.sin(a + 0.5) * r * 0.85);
      ctx.stroke();
    }
  } else if (planet.kind === 'ice') {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = Math.max(1, r * 0.03);
    for (let i = 0; i < 4; i += 1) {
      const y = sy - r * 0.6 + i * r * 0.4;
      ctx.beginPath();
      ctx.moveTo(sx - r * 0.8, y);
      ctx.lineTo(sx - r * 0.2, y + r * 0.18);
      ctx.lineTo(sx + r * 0.5, y - r * 0.1);
      ctx.lineTo(sx + r * 0.85, y + r * 0.12);
      ctx.stroke();
    }
  } else if (planet.kind === 'ocean') {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = Math.max(1, r * 0.08);
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(sx - r * 0.3 + i * r * 0.3, sy - r * 0.4 + i * r * 0.35, r * 0.34, 0.4, Math.PI * 1.4);
      ctx.stroke();
    }
  } else if (planet.kind === 'desert') {
    ctx.strokeStyle = 'rgba(138, 95, 46, 0.6)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.arc(sx, sy + r * 0.9 - i * r * 0.45, r * (0.5 + i * 0.22), Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  } else {
    // barren: craters
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    const craters = [[-0.3, -0.2, 0.2], [0.35, 0.1, 0.14], [0, 0.45, 0.17], [-0.45, 0.35, 0.11]];
    for (const [cx, cy, cr] of craters) {
      ctx.beginPath();
      ctx.arc(sx + cx * r, sy + cy * r, cr * r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  if (planet.kind === 'gas giant') {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(238, 217, 168, 0.5)';
    ctx.lineWidth = Math.max(2, r * 0.09);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Night side shading.
  ctx.fillStyle = 'rgba(2, 4, 12, 0.28)';
  ctx.beginPath();
  ctx.arc(sx, sy, r, Math.PI * 0.25, Math.PI * 1.25);
  ctx.fill();

  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(planet.name.toUpperCase(), sx, sy + r + 16);
}

function drawStation(ctx, station, label, cam, scale, now) {
  const sx = (station.x - cam.x) * scale + VIEW_W / 2;
  const sy = (station.y - cam.y) * scale + VIEW_H / 2;
  const r = station.radius * scale;
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#274b6d';
  ctx.beginPath();
  ctx.arc(sx, sy, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#cfe8ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(sx - r * 1.5, sy);
  ctx.lineTo(sx + r * 1.5, sy);
  ctx.moveTo(sx, sy - r * 1.5);
  ctx.lineTo(sx, sy + r * 1.5);
  ctx.stroke();
  const blink = 0.5 + 0.5 * Math.sin(now * 3);
  ctx.fillStyle = `rgba(255, 210, 122, ${0.5 + blink * 0.5})`;
  ctx.beginPath();
  ctx.arc(sx, sy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, sx, sy + r + 16);
}

function drawSite(ctx, site, cam, scale, now) {
  const sx = (site.x - cam.x) * scale + VIEW_W / 2;
  const sy = (site.y - cam.y) * scale + VIEW_H / 2;
  if (sx < -30 || sx > VIEW_W + 30 || sy < -30 || sy > VIEW_H + 30) return;
  if (!site.found) return; // unscanned sites stay hidden: scanning matters
  const pulse = site.surveyed ? 0 : 0.5 + 0.5 * Math.sin(now * 4);
  const color = site.surveyed ? '#57d977' : site.big ? '#ffd27a' : '#7fe7ff';
  const s = site.surveyed ? 7 : 9 + pulse * 2;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(-s / 2, -s / 2, s, s);
  if (site.surveyed) {
    ctx.beginPath();
    ctx.moveTo(-s / 2, 0);
    ctx.lineTo(0, s / 2);
    ctx.lineTo(s / 2, -s / 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = color;
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(site.surveyed ? `${site.id} ✓` : `${site.id} · ${site.kind}`, sx, sy - 14);
}

function drawShip(ctx, world, cam, scale, now) {
  const ship = world.ship;
  const sx = (ship.x - cam.x) * scale + VIEW_W / 2;
  const sy = (ship.y - cam.y) * scale + VIEW_H / 2;
  const blink = ship.invulnerable > 0 && Math.floor(now * 12) % 2 === 0;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  ctx.scale(scale, scale);
  if (ship.thrusting && !blink) {
    const flick = 14 + Math.random() * 10;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 214, 120, 0.95)');
    flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-14 - flick, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  if (!blink) {
    ctx.fillStyle = '#e8f1fa';
    ctx.strokeStyle = '#7fa8cc';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#57d977';
    ctx.beginPath();
    ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(-12, -2, 4, 4);
  }
  ctx.restore();
  // Survey channel ring.
  const state = world.state;
  if (state.surveying !== null && state.surveyProgress > 0) {
    ctx.strokeStyle = '#7fe7ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, 26, -Math.PI / 2, -Math.PI / 2 + state.surveyProgress * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SURVEYING…', sx, sy - 34);
  }
}

function drawScanPulse(ctx, world, cam, scale) {
  const pulse = world.state.scanPulse;
  if (pulse === null) return;
  const sx = (pulse.x - cam.x) * scale + VIEW_W / 2;
  const sy = (pulse.y - cam.y) * scale + VIEW_H / 2;
  const alpha = Math.max(0, 1 - pulse.radius / pulse.max);
  ctx.strokeStyle = `rgba(127, 231, 255, ${0.7 * alpha})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(sx, sy, pulse.radius * scale, 0, Math.PI * 2);
  ctx.stroke();
}

function drawNavLine(ctx, world, cam, scale) {
  const state = world.state;
  if (state.nav === null) return;
  const ship = world.ship;
  const x1 = (ship.x - cam.x) * scale + VIEW_W / 2;
  const y1 = (ship.y - cam.y) * scale + VIEW_H / 2;
  const x2 = (state.nav.x - cam.x) * scale + VIEW_W / 2;
  const y2 = (state.nav.y - cam.y) * scale + VIEW_H / 2;
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(255, 210, 122, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#ffd27a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x2, y2, 12, 0, Math.PI * 2);
  ctx.stroke();
}

function drawAsteroids(ctx, world, cam, scale) {
  for (const rock of world.asteroids) {
    const sx = (rock.x - cam.x) * scale + VIEW_W / 2;
    const sy = (rock.y - cam.y) * scale + VIEW_H / 2;
    const r = rock.radius * scale;
    if (sx < -r - 10 || sx > VIEW_W + r + 10 || sy < -r - 10 || sy > VIEW_H + r + 10) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rock.rot);
    ctx.fillStyle = `rgb(${Math.round(90 * rock.shade + 40)}, ${Math.round(84 * rock.shade + 38)}, ${Math.round(80 * rock.shade + 36)})`;
    ctx.beginPath();
    const n = 7;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      const rr = r * (0.75 + ((i * 37) % 10) / 40);
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawMinimap(ctx, world) {
  const x0 = VIEW_W - MINIMAP_SIZE - MINIMAP_MARGIN;
  const y0 = MINIMAP_MARGIN;
  panel(ctx, x0, y0, MINIMAP_SIZE, MINIMAP_SIZE);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, MINIMAP_SIZE, MINIMAP_SIZE);
  ctx.clip();
  const k = MINIMAP_SIZE / (WORLD_RADIUS * 2);
  const cx = x0 + MINIMAP_SIZE / 2;
  const cy = y0 + MINIMAP_SIZE / 2;
  const dot = (wx, wy) => [cx + wx * k, cy + wy * k];
  ctx.fillStyle = '#ffd76a';
  const [sx, sy] = dot(0, 0);
  ctx.beginPath();
  ctx.arc(sx, sy, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of world.planets) {
    const [px, py] = dot(planet.x, planet.y);
    ctx.fillStyle = planet.color;
    ctx.beginPath();
    ctx.arc(px, py, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const site of world.sites) {
    if (!site.found) continue;
    const [px, py] = dot(site.x, site.y);
    ctx.fillStyle = site.surveyed ? '#57d977' : '#7fe7ff';
    ctx.fillRect(px - 2, py - 2, 4, 4);
  }
  const [px, py] = dot(world.port.x, world.port.y);
  ctx.strokeStyle = '#9fd8ff';
  ctx.strokeRect(px - 3, py - 3, 6, 6);
  const [dx, dy] = dot(world.depot.x, world.depot.y);
  ctx.strokeStyle = '#ffd27a';
  ctx.strokeRect(dx - 3, dy - 3, 6, 6);
  if (world.state.nav !== null) {
    const [nx, ny] = dot(world.state.nav.x, world.state.nav.y);
    ctx.strokeStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(nx, ny, 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  const [hx, hy] = dot(world.ship.x, world.ship.y);
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(world.ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = COLORS.dim;
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('HELIARA SYSTEM — click to set NAV', VIEW_W - MINIMAP_MARGIN, y0 + MINIMAP_SIZE + 12);
}

function drawHud(ctx, world, now) {
  const state = world.state;
  const ship = world.ship;
  ctx.textBaseline = 'alphabetic';
  // Top-left: the expedition figures.
  panel(ctx, 16, 16, 300, 118);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${fmtCredits(state.credits)} cr`, 30, 46);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`TIME ${fmtTime(state.timeLeft)}`, 30, 68);
  ctx.fillText(`SITES ${state.surveyed} / ${world.sites.length}`, 150, 68);
  ctx.fillText(`SCANNED ${state.scanned} / ${world.sites.length}`, 30, 88);
  const res = Object.entries(state.resources).filter(([, v]) => v > 0);
  ctx.fillStyle = COLORS.gold;
  ctx.fillText(
    res.length === 0 ? 'No resources banked yet — scan, then survey.' : res.map(([k, v]) => `${RESOURCE_LABELS[k]} ${v}`).join('  ·  '),
    30, 110,
  );
  // Bottom-centre: fuel and hull.
  const bw = 260;
  const bx = VIEW_W / 2 - bw / 2;
  const by = VIEW_H - 44;
  const fuelColor = ship.fuel < 20 ? COLORS.fuelLow : COLORS.fuel;
  bar(ctx, bx, by, bw, 14, ship.fuel / SHIP.fuelMax, fuelColor, `FUEL ${Math.round(ship.fuel)}`);
  bar(ctx, bx, by + 20, bw, 14, ship.hull / SHIP.hullMax, COLORS.hull, `HULL ${Math.round(ship.hull)}`);
  if (ship.fuel < 20) {
    ctx.fillStyle = COLORS.fuelLow;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL — dock at Port Kestrel or Depot Halcyon (G for autopilot)', VIEW_W / 2, by - 10);
  }
  if (ship.docked) {
    ctx.fillStyle = '#9fd8ff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`DOCKED — refuelling… (thrust to undock)`, VIEW_W / 2, by - 10);
  }
  // Nav readout.
  if (state.nav !== null) {
    const dist = Math.hypot(state.nav.x - ship.x, state.nav.y - ship.y);
    const estFuel = Math.max(1, Math.ceil(dist * 0.004));
    panel(ctx, 16, 146, 300, 40);
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    const label = state.nav.label ?? state.nav.id ?? state.nav.name;
    ctx.fillText(`NAV → ${label}`, 30, 164);
    ctx.fillStyle = COLORS.dim;
    ctx.font = '12px sans-serif';
    ctx.fillText(`${Math.round(dist)}u away · ≈ ${estFuel} fuel · G toggles autopilot`, 30, 180);
  }
  // Log, bottom-left: what was found.
  const entries = state.log.slice(0, 5);
  const logH = 24 + entries.length * 17;
  panel(ctx, 16, VIEW_H - 16 - logH, 430, logH);
  ctx.fillStyle = COLORS.dim;
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SHIP LOG', 30, VIEW_H - 16 - logH + 17);
  entries.forEach((entry, i) => {
    ctx.fillStyle = entry.kind === 'big' ? COLORS.gold : entry.kind === 'warn' ? '#ff8a7a' : entry.kind === 'scan' ? '#7fe7ff' : COLORS.text;
    ctx.font = '12px sans-serif';
    const text = entry.text.length > 62 ? entry.text.slice(0, 62) + '…' : entry.text;
    ctx.fillText(`${fmtTime(entry.t)}  ${text}`, 30, VIEW_H - 16 - logH + 38 + i * 17);
  });
  // Controls hint, bottom-right.
  ctx.fillStyle = COLORS.dim;
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Thrust ↑ · Steer ← → · Brake S · Scan Space · Survey E · Autopilot G · Pause P · Mute M', VIEW_W - 16, VIEW_H - 20);
  // Banner: a discovery that lands. Not over the results screen.
  if (state.banner !== null && !state.over) {
    const remain = state.banner.until - state.elapsed;
    const alpha = Math.min(1, remain);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
    ctx.fillRect(VIEW_W / 2 - 300, 150, 600, 74);
    ctx.strokeStyle = COLORS.banner;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(VIEW_W / 2 - 300, 150, 600, 74);
    ctx.fillStyle = COLORS.banner;
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.banner.text, VIEW_W / 2, 184);
    ctx.fillStyle = COLORS.text;
    ctx.font = '15px sans-serif';
    ctx.fillText(state.banner.sub, VIEW_W / 2, 210);
    ctx.restore();
  }
  void now;
}

function drawTitle(ctx, world, now) {
  ctx.fillStyle = 'rgba(2, 5, 14, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KESTREL REACH', VIEW_W / 2, 190);
  ctx.fillStyle = COLORS.text;
  ctx.font = '20px sans-serif';
  ctx.fillText('A star survey in the Heliara system', VIEW_W / 2, 226);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px sans-serif';
  ctx.fillText('Chart all 12 sites before the mission clock runs out. Fuel is finite —', VIEW_W / 2, 300);
  ctx.fillText('the far planets pay best, but the flight home costs fuel too.', VIEW_W / 2, 322);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 17px sans-serif';
  const pulse = 0.65 + 0.35 * Math.sin(now * 3);
  ctx.fillStyle = `rgba(223, 233, 245, ${pulse})`;
  ctx.fillText('Press ENTER or click to launch  ·  ↑ thrust  ·  ← → steer  ·  Space scan  ·  E survey', VIEW_W / 2, 400);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '13px sans-serif';
  ctx.fillText('SSV Kestrel · Survey skiff · Port Kestrel, Heliara system · 8:00 expedition', VIEW_W / 2, 470);
  ctx.fillText('Click a planet on the map to set NAV — G flies you there.', VIEW_W / 2, 492);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(2, 5, 14, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW_W / 2, 330);
  ctx.font = '16px sans-serif';
  ctx.fillText('P or Esc to resume · R to restart the expedition', VIEW_W / 2, 368);
}

function drawOver(ctx, world) {
  const state = world.state;
  const rank = expeditionRank(state.credits);
  ctx.fillStyle = 'rgba(2, 5, 14, 0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 330, 110, 660, 470);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.complete ? 'THE REACH IS CHARTED' : 'EXPEDITION OVER', VIEW_W / 2, 162);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`${fmtCredits(state.credits)} credits banked`, VIEW_W / 2, 204);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`Sites surveyed ${state.surveyed} / ${world.sites.length} · scanned ${state.scanned} / ${world.sites.length}`, VIEW_W / 2, 234);
  ctx.fillText(`Time used ${fmtTime(EXPEDITION_SECONDS - state.timeLeft)} · hull ${Math.round(world.ship.hull)}% · fuel ${Math.round(world.ship.fuel)} left`, VIEW_W / 2, 260);
  const res = Object.entries(state.resources).filter(([, v]) => v > 0);
  ctx.fillStyle = COLORS.gold;
  ctx.fillText(res.length === 0 ? 'No resources banked.' : res.map(([k, v]) => `${RESOURCE_LABELS[k]} ${v}`).join('  ·  '), VIEW_W / 2, 286);
  ctx.fillStyle = COLORS.banner;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(rank.title, VIEW_W / 2, 338);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px sans-serif';
  ctx.fillText(rank.note, VIEW_W / 2, 366);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 16px sans-serif';
  const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 300);
  ctx.fillStyle = `rgba(223, 233, 245, ${pulse})`;
  ctx.fillText('Press R or click to fly again', VIEW_W / 2, 430);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Last log entries:', VIEW_W / 2 - 300, 472);
  state.log.slice(0, 3).forEach((entry, i) => {
    ctx.fillText(`• ${entry.text}`, VIEW_W / 2 - 300, 492 + i * 18);
  });
}

/**
 * Draw one frame. `screen` is one of the SCREEN_* values; `sparks` are the
 * exhaust particles main.js owns; `now` is seconds, for twinkle and pulse.
 */
export function render(ctx, world, screen, sparks, now) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  const ship = world.ship;
  let cam;
  let scale = 1;
  if (screen === SCREEN_TITLE) {
    // The star sits low, so the title text has clear sky above it.
    cam = { x: 0, y: -875 };
    scale = 0.16;
  } else {
    cam = { x: ship.x, y: ship.y };
  }
  drawStarfield(ctx, world, cam, scale, now);
  drawStar(ctx, world, cam, scale);
  for (const planet of world.planets) drawPlanet(ctx, planet, cam, scale, now);
  drawStation(ctx, world.port, 'PORT KESTREL', cam, scale, now);
  drawStation(ctx, world.depot, 'DEPOT HALCYON', cam, scale, now);
  drawAsteroids(ctx, world, cam, scale);
  for (const site of world.sites) drawSite(ctx, site, cam, scale, now);
  if (screen !== SCREEN_TITLE) {
    drawNavLine(ctx, world, cam, scale);
    drawScanPulse(ctx, world, cam, scale);
    for (const spark of sparks) {
      const sx = (spark.x - cam.x) * scale + VIEW_W / 2;
      const sy = (spark.y - cam.y) * scale + VIEW_H / 2;
      const a = Math.max(0, spark.life / spark.max);
      ctx.fillStyle = `rgba(255, ${Math.round(140 + 80 * a)}, 60, ${a})`;
      ctx.beginPath();
      ctx.arc(sx, sy, spark.size * a * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    drawShip(ctx, world, cam, scale, now);
  }
  if (screen === SCREEN_TITLE) {
    drawTitle(ctx, world, now);
  } else {
    drawMinimap(ctx, world);
    drawHud(ctx, world, now);
    if (screen === SCREEN_PAUSE) drawPause(ctx);
    if (screen === SCREEN_OVER) drawOver(ctx, world);
  }
}
