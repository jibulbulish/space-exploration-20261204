// Kestrel Reach — boot, the fixed-step loop, the screens and the wiring
// between input, ship, world and render. The game itself lives in the
// other files; this one only runs it.
import { STEP, VIEW_H, VIEW_W } from './config.js';
import { createInput, clearEdges } from './input.js';
import { createWorld, resetExpedition, fireScan, updateSurvey, tickClock, nearestSite, EVENT_SCANNED, EVENT_SURVEYED, EVENT_DISCOVERED, EVENT_DOCKED, EVENT_HIT, EVENT_OVER, logLine } from './world.js';
import { stepShip, autopilotInput, emptyInput } from './ship.js';
import { render, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSE, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';
import { unlockAudio, engineHum, setMuted, isMuted, playScan, playSurvey, playDiscovery, playThud, playDock, playAlarm } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shotName = params.get('shot');

const world = createWorld(seed);
resetExpedition(world);
const input = createInput(canvas);

let screen = SCREEN_TITLE;
let autopilot = false;
let sparks = [];
let lowFuelWarned = false;

if (shotName !== null) {
  // A screenshot scene: the real rules played forward, then this screen.
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  autopilot = false;
}

/** World coordinates of a click on the play view (camera follows the ship). */
function clickToWorld(click) {
  return { x: click.x - VIEW_W / 2 + world.ship.x, y: click.y - VIEW_H / 2 + world.ship.y };
}

/** Pick what a click means: a minimap jump, a planet, a site, or a waypoint. */
function handleClick(click) {
  if (screen !== SCREEN_PLAY) return;
  const mmX = VIEW_W - 208 - 16;
  const mmY = 16;
  if (click.x >= mmX && click.x <= mmX + 208 && click.y >= mmY && click.y <= mmY + 208) {
    // Minimap: map the click back onto the system.
    const k = 208 / (4200 * 2);
    const wx = (click.x - (mmX + 104)) / k;
    const wy = (click.y - (mmY + 104)) / k;
    setNavToPoint(wx, wy);
    return;
  }
  const w = clickToWorld(click);
  setNavToPoint(w.x, w.y);
}

function setNavToPoint(wx, wy) {
  let best = null;
  let bestDist = 90;
  for (const planet of world.planets) {
    const d = Math.hypot(planet.x - wx, planet.y - wy);
    if (d < planet.radius + 60 && d < bestDist + planet.radius) {
      // A standoff point clear of the surface, on the far side from the star.
      const pr = Math.hypot(planet.x, planet.y) || 1;
      const stand = planet.radius + 250;
      best = { x: planet.x + (planet.x / pr) * stand, y: planet.y + (planet.y / pr) * stand, label: planet.name };
      bestDist = d;
    }
  }
  if (best === null) {
    for (const site of world.sites) {
      if (!site.found) continue;
      const d = Math.hypot(site.x - wx, site.y - wy);
      if (d < 60 && d < bestDist) {
        best = { x: site.x, y: site.y, label: `${site.id} · ${site.kind}`, id: site.id };
        bestDist = d;
      }
    }
  }
  if (best === null) best = { x: wx, y: wy, label: 'Waypoint' };
  world.state.nav = best;
  autopilot = false;
  logLine(world.state, `NAV set: ${best.label}. G flies you there.`, 'info');
}

function startExpedition() {
  resetExpedition(world);
  sparks = [];
  autopilot = false;
  lowFuelWarned = false;
  screen = SCREEN_PLAY;
  status.textContent = 'Expedition under way. Scan with Space, survey with E.';
}

function playEvents(events) {
  if (events & EVENT_SCANNED) playScan();
  if (events & EVENT_SURVEYED) playSurvey();
  if (events & EVENT_DISCOVERED) playDiscovery();
  if (events & EVENT_DOCKED) playDock();
  if (events & EVENT_HIT) playThud();
  if (events & EVENT_OVER) playAlarm();
}

function tick(dt) {
  // A staged screenshot scene is frozen: the frame must be the one the
  // autopilot reached, not a drifted-onwards one.
  if (shotName !== null && screen === SCREEN_PLAY) return;
  if (screen === SCREEN_TITLE) {
    if (input.startPressed) {
      unlockAudio();
      startExpedition();
    }
    return;
  }
  if (screen === SCREEN_OVER) {
    if (input.startPressed) {
      unlockAudio();
      startExpedition();
    }
    return;
  }
  if (input.pausePressed) {
    screen = screen === SCREEN_PAUSE ? SCREEN_PLAY : SCREEN_PAUSE;
  }
  if (screen === SCREEN_PAUSE) return;
  if (input.mutePressed) setMuted(!isMuted());

  // Any manual steering cancels the autopilot.
  if (input.up || input.down || input.left || input.right) autopilot = false;
  if (input.navPressed && world.state.nav !== null) autopilot = !autopilot;

  let pilot;
  if (autopilot && world.state.nav !== null) {
    pilot = autopilotInput(world);
    const dist = Math.hypot(world.state.nav.x - world.ship.x, world.state.nav.y - world.ship.y);
    if (dist < 110) {
      autopilot = false;
      logLine(world.state, `Arrived at ${world.state.nav.label}.`, 'info');
      world.state.nav = null; // arrived: the destination is done, pick a new one
    }
  } else {
    pilot = emptyInput();
    pilot.turn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    pilot.thrust = input.up;
    pilot.brake = input.down;
  }
  pilot.survey = input.surveyHeld;

  if (input.click !== null) handleClick(input.click);
  if (input.scanPressed) {
    const events = fireScan(world);
    playEvents(events);
  }

  const events = stepShip(world, pilot, dt, sparks, () => {});
  playEvents(events);
  const surveyEvents = updateSurvey(world, dt, pilot.survey);
  playEvents(surveyEvents);
  const clockEvents = tickClock(world, dt);
  playEvents(clockEvents);

  // The reserve tank: once per expedition, an empty tank opens 15 fuel, so
  // a pilot who misjudged the route is stranded, not soft-locked.
  const ship = world.ship;
  if (ship.fuel <= 0 && !world.state.reserveUsed && !world.state.over) {
    world.state.reserveUsed = true;
    ship.fuel = 20;
    logLine(world.state, 'RESERVE TANK opened — 20 fuel. Make it count.', 'warn');
    playAlarm();
  }
  if (ship.fuel < 20 && !lowFuelWarned) {
    lowFuelWarned = true;
    playAlarm();
  }
  if (ship.fuel >= 25) lowFuelWarned = false;

  engineHum(ship.thrusting && !isMuted() ? 1 : 0);

  for (let i = sparks.length - 1; i >= 0; i -= 1) {
    const s = sparks[i];
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.life <= 0) sparks.splice(i, 1);
  }
  if (sparks.length > 240) sparks.splice(0, sparks.length - 240);

  if (world.state.over) {
    screen = SCREEN_OVER;
    status.textContent = `Expedition over: ${world.state.credits} credits, ${world.state.surveyed} sites surveyed.`;
  }
}

let last = performance.now();
let acc = 0;
function frame(nowMs) {
  const now = nowMs / 1000;
  acc += Math.min(0.25, (nowMs - last) / 1000);
  last = nowMs;
  let steps = 0;
  while (acc >= STEP && steps < 8) {
    tick(STEP);
    acc -= STEP;
    steps += 1;
  }
  if (steps === 8) acc = 0;
  clearEdges(input);
  render(ctx, world, screen, sparks, now);
  requestAnimationFrame(frame);
}

// Test and screenshot hooks: read-only state for the play-test driver.
window.Kestrel = {
  get world() { return world; },
  get screen() { return screen; },
  get state() { return world.state; },
  get ship() { return world.ship; },
  get autopilot() { return autopilot; },
  start: startExpedition,
};
requestAnimationFrame(frame);
