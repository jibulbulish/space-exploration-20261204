// The screenshot scenes behind ?shot=start|play|discovery|end. Each one plays
// the real rules forward from a fresh expedition for a fixed stretch, flown
// by the same nav autopilot the player gets with G, so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { SHIP, STEP } from './config.js';
import { fireScan, nearestSite, tickClock, updateSurvey } from './world.js';
import { autopilotInput, emptyInput, stepShip } from './ship.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 2;
const PLAY_SECONDS = 62;
const END_LIMIT_SECONDS = 470; // just inside the 8:00 mission clock
const MAX_STEPS = 40000;

/** The pilot's goal for this tick: refuel, reach a site, or get in scan range. */
function chooseGoal(world) {
  const state = world.state;
  const ship = world.ship;
  if (ship.fuel < 55 && !ship.docked) {
    const dp = Math.hypot(world.port.x - ship.x, world.port.y - ship.y);
    const dd = Math.hypot(world.depot.x - ship.x, world.depot.y - ship.y);
    const station = dp < dd ? world.port : world.depot;
    return { x: station.x, y: station.y, label: station.name };
  }
  const found = nearestSite(world, true);
  if (found !== null && found.site.found) {
    return { x: found.site.x, y: found.site.y, label: `${found.site.id} · ${found.site.kind}`, id: found.site.id };
  }
  // Nothing known yet: work one planet at a time — stick with the planet
  // the ship is already flying to until its sites are done, so the route
  // never weaves between two planets halfway there.
  const planetHasWork = (p) => world.sites.some((s) => s.planet === p.name && !s.surveyed);
  let best = null;
  if (state.nav !== null) {
    const current = world.planets.find((p) => p.name === state.nav.label);
    if (current !== undefined && planetHasWork(current)) best = current;
  }
  if (best === null) {
    let bestDist = Infinity;
    for (const planet of world.planets) {
      if (!planetHasWork(planet)) continue;
      const d = Math.hypot(planet.x - ship.x, planet.y - ship.y);
      if (d < bestDist) {
        bestDist = d;
        best = planet;
      }
    }
  }
  if (best === null) return null;
  // Approach in two stages: first a waypoint far out on the radial line,
  // then the standoff, so the descent is radial and never cuts across the
  // planet's edge. The scan from the standoff reaches both of its sites.
  const pr = Math.hypot(best.x, best.y) || 1;
  const ux = best.x / pr;
  const uy = best.y / pr;
  const far = { x: best.x + ux * (best.radius + 600), y: best.y + uy * (best.radius + 600) };
  const stand = best.radius + 250;
  if (Math.hypot(far.x - ship.x, far.y - ship.y) > 250) {
    return { x: far.x, y: far.y, label: best.name };
  }
  return { x: best.x + ux * stand, y: best.y + uy * stand, label: best.name };
}

/** One autopilot tick: pick a goal, steer, scan, survey, dock when empty. */
function autopilotStep(world, sparks) {
  const state = world.state;
  const ship = world.ship;
  // Wait at the dock until the tanks are full.
  if (ship.docked && ship.fuel < SHIP.fuelMax - 1) {
    let events = stepShip(world, emptyInput(), STEP, sparks, null);
    events |= tickClock(world, STEP);
    return events;
  }
  state.nav = chooseGoal(world);
  const pilot = autopilotInput(world);
  // Docking approach: kill speed early so the station catches us slow.
  const dist = Math.hypot(state.nav.x - ship.x, state.nav.y - ship.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  const isStation = state.nav.label === 'Port Kestrel' || state.nav.label === 'Depot Halcyon';
  if (isStation && dist < 420 && speed > 55) pilot.brake = true;
  // Scan when a planet is close enough that its sites could be in range;
  // scanning in deep space only burns fuel.
  let nearestPlanetDist = Infinity;
  for (const planet of world.planets) {
    nearestPlanetDist = Math.min(nearestPlanetDist, Math.hypot(planet.x - ship.x, planet.y - ship.y));
  }
  if (state.scanCooldown <= 0 && nearestPlanetDist < 1100) fireScan(world);
  // Hold E while a found site is in survey range.
  const near = nearestSite(world, true);
  pilot.survey = near !== null && near.site.found && near.dist <= SHIP.surveyRange;
  let events = stepShip(world, pilot, STEP, sparks, null);
  events |= updateSurvey(world, STEP, pilot.survey);
  events |= tickClock(world, STEP);
  return events;
}

/**
 * Set `world` to the named scene (start, play, discovery or end; any other
 * name is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  const sparks = [];
  if (name !== 'play' && name !== 'discovery' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) tickClock(world, STEP);
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      if (world.state.over) break;
      autopilotStep(world, sparks);
    }
    // Freeze the frame mid-burn with a fresh scan ring expanding.
    world.state.scanPulse = { x: world.ship.x, y: world.ship.y, radius: 80, max: SHIP.scanRange };
    world.ship.thrusting = true;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'discovery') {
    const before = world.state.surveyed;
    for (let i = 0; i < MAX_STEPS; i += 1) {
      if (world.state.over || world.state.surveyed > before) break;
      autopilotStep(world, sparks);
    }
    // A few ticks more so the banner and the log line are both up.
    for (let i = 0; i < 30; i += 1) tickClock(world, STEP);
    return { screen: SCREEN_PLAY };
  }
  // end: fly the whole expedition until the clock or the last site ends it.
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    if (world.state.over) break;
    autopilotStep(world, sparks);
  }
  if (!world.state.over) {
    for (let i = 0; i < 60 / STEP; i += 1) {
      if (world.state.over) break;
      tickClock(world, STEP);
    }
  }
  return { screen: SCREEN_OVER };
}
