// The survey skiff: thrust, drift, gravity, docking and bumps. Pure motion —
// no drawing here, no rules about credits. One step is one fixed tick.
import { ASTEROIDS, GRAVITY, SHIP, WORLD_RADIUS } from './config.js';
import { EVENT_DOCKED, EVENT_HIT, EVENT_OVER, logLine } from './world.js';

/** The pilot's intent for one tick: turn, thrust, brake, and the autopilot. */
export function emptyInput() {
  return { turn: 0, thrust: false, brake: false, scan: false, survey: false, autopilot: false };
}

function gravityAt(world, x, y) {
  let gx = 0;
  let gy = 0;
  const dxs = -x;
  const dys = -y;
  const ds = Math.hypot(dxs, dys);
  if (ds > 1) {
    const pull = Math.min(GRAVITY.starCap, GRAVITY.star / (ds * ds));
    gx += (dxs / ds) * pull;
    gy += (dys / ds) * pull;
  }
  for (const planet of world.planets) {
    const dx = planet.x - x;
    const dy = planet.y - y;
    const d = Math.hypot(dx, dy);
    if (d > planet.radius && d < planet.radius * 6) {
      const pull = Math.min(GRAVITY.planetCap, GRAVITY.planet / (d * d));
      gx += (dx / d) * pull;
      gy += (dy / d) * pull;
    }
  }
  return { gx, gy };
}

function nearestStation(world) {
  const ship = world.ship;
  const dp = Math.hypot(world.port.x - ship.x, world.port.y - ship.y);
  const dd = Math.hypot(world.depot.x - ship.x, world.depot.y - ship.y);
  if (dp < dd) return { station: world.port, dist: dp, key: 'port' };
  return { station: world.depot, dist: dd, key: 'depot' };
}

/** Steer toward the nav target: rotate, thrust when lined up, brake near it. */
export function autopilotInput(world) {
  const input = emptyInput();
  const state = world.state;
  const ship = world.ship;
  if (state.nav === null || state.over) return input;
  const target = state.nav;
  const speed = Math.hypot(ship.vx, ship.vy);
  let aimX = target.x;
  let aimY = target.y;
  // Star avoidance: if the straight line to the target passes too close to
  // Heliara, follow an arc around the star instead. The aim point sits a
  // fixed angle ahead of the ship on a 650 circle, so the ship sweeps
  // smoothly around instead of chasing a waypoint that jumps.
  const shipAngle = Math.atan2(ship.y, ship.x);
  const targetAngle = Math.atan2(target.y, target.x);
  let turnToTarget = targetAngle - shipAngle;
  while (turnToTarget > Math.PI) turnToTarget -= Math.PI * 2;
  while (turnToTarget < -Math.PI) turnToTarget += Math.PI * 2;
  if (state.detour !== null && state.detour !== undefined) {
    if (Math.abs(turnToTarget) < 0.55) {
      state.detour = null; // around the star: fly straight at the target now
    } else {
      const dir = state.detour;
      const aimAngle = shipAngle + dir * 0.55;
      aimX = Math.cos(aimAngle) * 650;
      aimY = Math.sin(aimAngle) * 650;
    }
  }
  if (state.detour === null || state.detour === undefined) {
    const dxT = target.x - ship.x;
    const dyT = target.y - ship.y;
    const distT = Math.hypot(dxT, dyT);
    if (distT > 420) {
      const along = Math.max(0, Math.min(1, (-(ship.x * dxT + ship.y * dyT)) / (distT * distT)));
      const closestX = ship.x + dxT * along;
      const closestY = ship.y + dyT * along;
      if (Math.hypot(closestX, closestY) < 430) {
        const dir = turnToTarget > 0 ? 1 : -1;
        state.detour = dir;
        const aimAngle = shipAngle + dir * 0.55;
        aimX = Math.cos(aimAngle) * 650;
        aimY = Math.sin(aimAngle) * 650;
      }
    }
  }
  const dx = aimX - ship.x;
  const dy = aimY - ship.y;
  const dist = Math.hypot(dx, dy);
  const wanted = Math.atan2(dy, dx);
  let diff = wanted - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  input.turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  // Near any planet, keep the speed low: a fast ship clips the edge before
  // the brakes can save it.
  let nearPlanet = false;
  for (const planet of world.planets) {
    if (Math.hypot(planet.x - ship.x, planet.y - ship.y) - planet.radius < 450) nearPlanet = true;
  }
  if (nearPlanet && speed > 120) input.brake = true;
  // Only burn when the burn helps: if the ship is already moving fast the
  // wrong way, brake first and turn, instead of thrusting through the turn.
  const velAngle = Math.atan2(ship.vy, ship.vx);
  let velDiff = wanted - velAngle;
  while (velDiff > Math.PI) velDiff -= Math.PI * 2;
  while (velDiff < -Math.PI) velDiff += Math.PI * 2;
  const velAligned = speed < 60 || Math.abs(velDiff) < 0.9;
  if (speed > 60 && Math.abs(velDiff) > 1.2) input.brake = true;
  // Approach control: burn only up to a cruise speed, coast when fast, and
  // brake into the stop — fuel is finite, so coasting is the way to travel.
  if (dist > 500 && Math.abs(diff) < 0.5 && velAligned && speed < 300 && !(nearPlanet && speed > 120)) input.thrust = true;
  else if (dist > 200 && Math.abs(diff) < 0.5 && velAligned && speed < 130) input.thrust = true;
  if (dist < 500 && speed > 130) input.brake = true;
  if (dist < 220 && speed > 70) input.brake = true;
  if (dist < 90) input.autopilot = false;
  return input;
}

/**
 * Move the ship one tick. Returns events. `sparks` collects exhaust particles
 * for the renderer; `onThrust` is called while the engine burns, for sound.
 */
export function stepShip(world, input, dt, sparks, onThrust) {
  const ship = world.ship;
  const state = world.state;
  let events = 0;
  if (state.over) return events;
  if (ship.invulnerable > 0) ship.invulnerable -= dt;

  // Docking: slow and close to a station refuels and repairs, and holds the
  // ship still until the pilot pushes off.
  const near = nearestStation(world);
  const speed = Math.hypot(ship.vx, ship.vy);
  const wasDocked = ship.docked;
  ship.docked = near.dist < SHIP.dockRange + near.station.radius && speed < SHIP.dockSpeed;
  if (ship.docked && input.thrust) {
    // Pushing off: thrust breaks the dock, so a pilot can always leave.
    ship.docked = false;
  }
  if (ship.docked) {
    ship.dockedAt = near.key;
    if (!wasDocked) {
      events |= EVENT_DOCKED;
      logLine(state, `Docked at ${near.station.name}. Refuelling…`, 'info');
    }
    if (ship.fuel < SHIP.fuelMax) ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SHIP.refuelRate * dt);
    if (ship.hull < SHIP.hullMax) ship.hull = Math.min(SHIP.hullMax, ship.hull + SHIP.repairRate * dt);
    ship.vx *= 0.9;
    ship.vy *= 0.9;
  }

  ship.angle += input.turn * SHIP.turn * dt;

  const wantThrust = input.thrust && ship.fuel > 0 && !ship.docked;
  if (wantThrust) {
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurnThrust * dt);
    const ax = Math.cos(ship.angle) * SHIP.thrust;
    const ay = Math.sin(ship.angle) * SHIP.thrust;
    ship.vx += ax * dt;
    ship.vy += ay * dt;
    ship.thrusting = true;
    const tx = ship.x - Math.cos(ship.angle) * 16;
    const ty = ship.y - Math.sin(ship.angle) * 16;
    sparks.push({ x: tx, y: ty, vx: -Math.cos(ship.angle) * 60 + (Math.random() - 0.5) * 30, vy: -Math.sin(ship.angle) * 60 + (Math.random() - 0.5) * 30, life: 0.45, max: 0.45, size: 3.5 });
    if (onThrust) onThrust();
  } else {
    ship.thrusting = false;
  }
  if (input.brake) {
    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > 1) {
      const cut = Math.min(sp, SHIP.brake * dt);
      ship.vx -= (ship.vx / sp) * cut;
      ship.vy -= (ship.vy / sp) * cut;
    }
  }

  const g = gravityAt(world, ship.x, ship.y);
  ship.vx += g.gx * dt;
  ship.vy += g.gy * dt;

  // Drag keeps the top speed in reach; the ship still coasts for a long way.
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const sp2 = Math.hypot(ship.vx, ship.vy);
  if (sp2 > SHIP.maxSpeed) {
    ship.vx = (ship.vx / sp2) * SHIP.maxSpeed;
    ship.vy = (ship.vy / sp2) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The Reach has an edge: the star's pull turns the ship back, it never
  // leaves the map. Planets are solid: a bump costs hull and bounces off.
  const fromStar = Math.hypot(ship.x, ship.y);
  if (fromStar > WORLD_RADIUS) {
    ship.x = (ship.x / fromStar) * WORLD_RADIUS;
    ship.y = (ship.y / fromStar) * WORLD_RADIUS;
    const nx = ship.x / WORLD_RADIUS;
    const ny = ship.y / WORLD_RADIUS;
    const dot = ship.vx * nx + ship.vy * ny;
    if (dot > 0) {
      ship.vx -= 2 * dot * nx;
      ship.vy -= 2 * dot * ny;
    }
  }
  for (const planet of world.planets) {
    const dx = ship.x - planet.x;
    const dy = ship.y - planet.y;
    const d = Math.hypot(dx, dy);
    const min = planet.radius + SHIP.radius;
    if (d < min && d > 0.01) {
      const nx = dx / d;
      const ny = dy / d;
      ship.x = planet.x + nx * min;
      ship.y = planet.y + ny * min;
      const dot = ship.vx * nx + ship.vy * ny;
      if (dot < 0) {
        ship.vx -= 1.6 * dot * nx;
        ship.vy -= 1.6 * dot * ny;
      }
      if (ship.invulnerable <= 0) {
        ship.hull = Math.max(0, ship.hull - 6);
        ship.invulnerable = ASTEROIDS.invulnerableSeconds;
        events |= EVENT_HIT;
        logLine(state, `Hull scrape on ${planet.name} — hull ${Math.round(ship.hull)}%.`, 'warn');
      }
    }
  }
  // The star itself burns: keep out.
  const ds = Math.hypot(ship.x, ship.y);
  const starMin = world.star.radius + SHIP.radius + 20;
  if (ds < starMin && ds > 0.01) {
    const nx = ship.x / ds;
    const ny = ship.y / ds;
    ship.x = nx * starMin;
    ship.y = ny * starMin;
    const dot = ship.vx * nx + ship.vy * ny;
    if (dot < 0) {
      ship.vx -= 1.8 * dot * nx;
      ship.vy -= 1.8 * dot * ny;
    }
    if (ship.invulnerable <= 0) {
      ship.hull = Math.max(0, ship.hull - 12);
      ship.invulnerable = ASTEROIDS.invulnerableSeconds;
      events |= EVENT_HIT;
      logLine(state, 'Solar flare graze — hull down. Keep clear of Heliara.', 'warn');
    }
  }
  // Asteroids drift and bruise.
  for (const rock of world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rot += rock.spin * dt;
    const dx = ship.x - rock.x;
    const dy = ship.y - rock.y;
    const d = Math.hypot(dx, dy);
    const min = rock.radius + SHIP.radius;
    if (d < min && d > 0.01) {
      const nx = dx / d;
      const ny = dy / d;
      ship.x = rock.x + nx * min;
      ship.y = rock.y + ny * min;
      const dot = ship.vx * nx + ship.vy * ny;
      if (dot < 0) {
        ship.vx -= 1.7 * dot * nx;
        ship.vy -= 1.7 * dot * ny;
      }
      if (ship.invulnerable <= 0) {
        ship.hull = Math.max(0, ship.hull - ASTEROIDS.damage);
        ship.invulnerable = ASTEROIDS.invulnerableSeconds;
        events |= EVENT_HIT;
        logLine(state, `Asteroid strike — hull ${Math.round(ship.hull)}%.`, 'warn');
      }
    }
  }
  if (ship.hull <= 0 && !state.over) {
    state.over = true;
    logLine(state, 'Hull failure. The Kestrel drifts home on emergency power.', 'warn');
    return events | EVENT_OVER;
  }
  return events;
}
