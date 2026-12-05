// The Heliara star system: what is out there, where it is, and what the
// expedition has found so far. Generation is seeded, so seed 7 always builds
// the same Reach. This file owns the rules (scan, survey, log, clock); the
// ship's motion lives in ship.js and the drawing in render.js.
import {
  ASTEROIDS, DEPOT_HALCYON, EXPEDITION_SECONDS, PLANETS, PORT_KESTREL,
  RANKS, SHIP, SITE_TYPES, STAR_RADIUS, WORLD_RADIUS,
} from './config.js';
import { makeRng, pick, range } from './random.js';

export const EVENT_SURVEYED = 1;
export const EVENT_SCANNED = 2;
export const EVENT_DISCOVERED = 4; // a relic or anomaly: the big one
export const EVENT_DOCKED = 8;
export const EVENT_HIT = 16;
export const EVENT_OVER = 32;

const LOG_MAX = 60;

/** A log line the HUD shows: time, text, and how important it is. */
export function logLine(state, text, kind = 'info') {
  state.log.unshift({ t: state.elapsed, text, kind });
  if (state.log.length > LOG_MAX) state.log.length = LOG_MAX;
}

function siteValue(tier, siteType, rng) {
  const mult = tier === 1 ? 1 : tier === 2 ? 1.7 : 2.8;
  return Math.round((siteType.base * mult * range(rng, 0.9, 1.15)) / 10) * 10;
}

function buildSites(rng, planets) {
  const sites = [];
  for (const planet of planets) {
    // Two sites per planet, on opposite sides of the planet itself, a little
    // outside its surface — so one scan from the standoff reaches both.
    for (let side = 0; side < 2; side += 1) {
      const angle = planet.angle + side * Math.PI + range(rng, -0.5, 0.5);
      const dist = planet.radius + range(rng, 150, 300);
      const type = pick(rng, SITE_TYPES);
      sites.push({
        id: `${planet.name}-${side + 1}`,
        planet: planet.name,
        tier: planet.tier,
        kind: type.type,
        resource: type.resource,
        flavor: type.flavor,
        value: siteValue(planet.tier, type, rng),
        x: planet.x + Math.cos(angle) * dist,
        y: planet.y + Math.sin(angle) * dist,
        angle,
        found: false, // scanned: the crew knows it is there
        surveyed: false, // surveyed: its credits are banked
        big: type.type === 'Old Ruin' || type.type === 'Anomaly',
      });
    }
  }
  return sites;
}

function buildAsteroids(rng) {
  const rocks = [];
  for (let i = 0; i < ASTEROIDS.count; i += 1) {
    const angle = rng() * Math.PI * 2;
    const dist = range(rng, ASTEROIDS.beltInner, ASTEROIDS.beltOuter);
    rocks.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      radius: range(rng, ASTEROIDS.minRadius, ASTEROIDS.maxRadius),
      vx: range(rng, -6, 6),
      vy: range(rng, -6, 6),
      spin: range(rng, -0.4, 0.4),
      rot: rng() * Math.PI * 2,
      shade: range(rng, 0.35, 0.7),
    });
  }
  return rocks;
}

/** A fresh expedition in a fresh system. `seed` fixes the layout. */
export function createWorld(seed) {
  const rng = makeRng(seed);
  const planets = PLANETS.map((p, i) => ({
    ...p,
    angle: (i / PLANETS.length) * Math.PI * 2 + range(rng, -0.2, 0.2),
    x: 0,
    y: 0,
  }));
  for (const planet of planets) {
    planet.x = Math.cos(planet.angle) * planet.orbit;
    planet.y = Math.sin(planet.angle) * planet.orbit;
  }
  const portAngle = range(rng, 0, Math.PI * 2);
  const depotAngle = portAngle + Math.PI + range(rng, -0.4, 0.4);
  const world = {
    seed,
    star: { x: 0, y: 0, radius: STAR_RADIUS },
    planets,
    sites: buildSites(rng, planets),
    asteroids: buildAsteroids(rng),
    port: { ...PORT_KESTREL, angle: portAngle, x: Math.cos(portAngle) * PORT_KESTREL.orbit, y: Math.sin(portAngle) * PORT_KESTREL.orbit },
    depot: { ...DEPOT_HALCYON, angle: depotAngle, x: Math.cos(depotAngle) * DEPOT_HALCYON.orbit, y: Math.sin(depotAngle) * DEPOT_HALCYON.orbit },
    stars: [], // background starfield, three depths
    nebulae: [],
    ship: null, // set by reset()
    state: null,
  };
  for (let layer = 0; layer < 3; layer += 1) {
    const count = 90 - layer * 20;
    for (let i = 0; i < count; i += 1) {
      world.stars.push({
        x: range(rng, -WORLD_RADIUS, WORLD_RADIUS),
        y: range(rng, -WORLD_RADIUS, WORLD_RADIUS),
        layer,
        size: range(rng, 0.6, 1.6 + layer * 0.5),
        twinkle: range(rng, 0, Math.PI * 2),
      });
    }
  }
  for (let i = 0; i < 7; i += 1) {
    world.nebulae.push({
      x: range(rng, -WORLD_RADIUS, WORLD_RADIUS),
      y: range(rng, -WORLD_RADIUS, WORLD_RADIUS),
      radius: range(rng, 500, 1100),
      hue: pick(rng, ['#1d3a6e', '#3a1d5e', '#0e4a4a', '#5e2a3a']),
    });
  }
  return world;
}

/** Reset the expedition to its start: ship docked at Port Kestrel, full tanks. */
export function resetExpedition(world) {
  const start = world.port;
  world.ship = {
    x: start.x + start.radius + 30,
    y: start.y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    thrusting: false,
    invulnerable: 0,
    docked: true,
    dockedAt: 'port',
  };
  world.state = {
    elapsed: 0,
    timeLeft: EXPEDITION_SECONDS,
    credits: 0,
    surveyed: 0,
    scanned: 0,
    resources: { ore: 0, ice: 0, relic: 0, data: 0, bio: 0, salvage: 0 },
    log: [],
    over: false,
    complete: false,
    scanCooldown: 0,
    scanPulse: null, // { x, y, radius, max } while a scan ring expands
    surveying: null, // the site being surveyed, while the channel runs
    surveyProgress: 0,
    banner: null, // { text, sub, until } shown centre-screen
    nav: null, // the site or body the pilot marked as destination
    detour: null, // star-avoidance arc direction for the autopilot (1 / -1)
    flashes: [],
  };
  logLine(world.state, 'Expedition launched from Port Kestrel. Chart the Reach.', 'info');
  logLine(world.state, 'Scan (Space) to reveal sites. Survey (E) up close to bank credits.', 'info');
  return world;
}

export function nearestSite(world, onlyUnsurveyed = true) {
  const ship = world.ship;
  let best = null;
  let bestDist = Infinity;
  for (const site of world.sites) {
    if (onlyUnsurveyed && site.surveyed) continue;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d < bestDist) {
      bestDist = d;
      best = site;
    }
  }
  return best === null ? null : { site: best, dist: bestDist };
}

/** Fire a scan pulse: reveal every site inside range and log what it found. */
export function fireScan(world) {
  const state = world.state;
  const ship = world.ship;
  if (state.scanCooldown > 0 || ship.fuel < SHIP.fuelBurnScan || state.over) return 0;
  state.scanCooldown = SHIP.scanCooldown;
  ship.fuel -= SHIP.fuelBurnScan;
  state.scanPulse = { x: ship.x, y: ship.y, radius: 0, max: SHIP.scanRange };
  let newly = 0;
  for (const site of world.sites) {
    if (site.found) continue;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d <= SHIP.scanRange) {
      site.found = true;
      state.scanned += 1;
      newly += 1;
    }
  }
  if (newly > 0) {
    logLine(state, `Scan: ${newly} site${newly === 1 ? '' : 's'} revealed nearby.`, 'scan');
  } else if (state.log[0] === undefined || !state.log[0].text.startsWith('Scan: nothing')) {
    // One quiet line, not one per pulse: a miss is only worth saying once.
    logLine(state, 'Scan: nothing new in range. Fly further out.', 'scan');
  }
  return EVENT_SCANNED;
}

/** Begin (or keep) surveying the site under the ship; returns events. */
export function updateSurvey(world, dt, wantSurvey) {
  const state = world.state;
  const ship = world.ship;
  if (state.over) return 0;
  const target = nearestSite(world, true);
  const inRange = target !== null && target.dist <= SHIP.surveyRange && target.site.found;
  if (!wantSurvey || !inRange) {
    if (state.surveying !== null) {
      state.surveying = null;
      state.surveyProgress = 0;
    }
    return 0;
  }
  if (state.surveying !== target.site) {
    state.surveying = target.site;
    state.surveyProgress = 0;
    logLine(state, `Surveying ${target.site.id} — ${target.site.kind}. Hold position…`, 'info');
  }
  state.surveyProgress += dt / SHIP.surveySeconds;
  if (state.surveyProgress < 1) return 0;
  const site = target.site;
  site.surveyed = true;
  state.surveying = null;
  state.surveyProgress = 0;
  state.surveyed += 1;
  state.credits += site.value;
  state.resources[site.resource] += 1;
  const big = site.big;
  logLine(state, `${site.id} — ${site.kind}: +${site.value} cr. ${site.flavor}`, big ? 'big' : 'found');
  state.banner = {
    text: big ? `${site.kind.toUpperCase()} FOUND` : 'SITE SURVEYED',
    sub: `${site.id} · +${site.value} cr`,
    until: state.elapsed + 2.6,
  };
  if (state.surveyed >= world.sites.length) {
    state.complete = true;
    state.over = true;
    state.banner = { text: 'THE REACH IS CHARTED', sub: 'Every site surveyed. Expedition complete.', until: state.elapsed + 4 };
    logLine(state, 'All 12 sites surveyed. The Reach is charted!', 'big');
    return EVENT_SURVEYED | EVENT_DISCOVERED | EVENT_OVER;
  }
  return EVENT_SURVEYED | (big ? EVENT_DISCOVERED : 0);
}

/** Tick the clock, the scan pulse, cooldowns and the end of the expedition. */
export function tickClock(world, dt) {
  const state = world.state;
  if (state.over) return 0;
  state.elapsed += dt;
  state.timeLeft = Math.max(0, EXPEDITION_SECONDS - state.elapsed);
  if (state.scanCooldown > 0) state.scanCooldown -= dt;
  if (state.scanPulse !== null) {
    state.scanPulse.radius += dt * 620;
    if (state.scanPulse.radius >= state.scanPulse.max) state.scanPulse = null;
  }
  if (state.banner !== null && state.elapsed >= state.banner.until) state.banner = null;
  if (state.timeLeft <= 0) {
    state.over = true;
    logLine(state, 'Mission clock expired. Expedition over — bring the chart home.', 'info');
    return EVENT_OVER;
  }
  return 0;
}

/** What the expedition earned, for the results screen. */
export function expeditionRank(credits) {
  for (const rank of RANKS) {
    if (credits >= rank.min) return rank;
  }
  return RANKS[RANKS.length - 1];
}
