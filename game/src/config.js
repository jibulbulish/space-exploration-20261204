// Every tuning number, colour and name for Kestrel Reach. Nothing here knows
// about the canvas: world.js, ship.js and render.js read these values.

export const STEP = 1 / 60;
export const VIEW_W = 1280;
export const VIEW_H = 720;

// The star system is a disc this wide; the camera follows the ship inside it.
export const WORLD_RADIUS = 4200;
export const STAR_RADIUS = 260;

export const EXPEDITION_SECONDS = 480; // 8:00 on the mission clock
export const SURVEY_TARGET_CREDITS = 6000; // Master Surveyor at or above this
export const SITE_COUNT_TARGET = 12;

export const SHIP = {
  radius: 14,
  thrust: 150, // units / s^2 at full throttle
  turn: 3.4, // radians / s
  brake: 120, // retro thrust when S / Down is held
  drag: 0.06, // gentle velocity decay per second, so drift still feels like drift
  maxSpeed: 430,
  fuelMax: 100,
  fuelBurnThrust: 1.8, // fuel per second at full throttle
  fuelBurnScan: 2, // fuel per scan pulse
  hullMax: 100,
  dockRange: 110, // close and slow near a station to refuel
  dockSpeed: 60,
  refuelRate: 30, // fuel per second while docked
  repairRate: 12, // hull per second while docked
  scanRange: 1000,
  scanCooldown: 1.2,
  surveyRange: 300,
  surveySeconds: 1.6,
};

// A light pull toward the star and a whisper of pull near big planets, so a
// straight burn still needs a little steering and coasting feels orbital.
export const GRAVITY = {
  star: 26000, // pull = star / distance^2, capped below
  starCap: 26,
  planet: 5200,
  planetCap: 9,
};

export const ASTEROIDS = {
  beltInner: 2260,
  beltOuter: 2480,
  count: 46,
  minRadius: 9,
  maxRadius: 26,
  damage: 9,
  invulnerableSeconds: 1.2,
};

// The six planets of the Heliara system, innermost first. Sites further from
// the star pay more, so a route outward is a real decision against fuel.
export const PLANETS = [
  { name: 'Veyr', kind: 'desert', orbit: 820, radius: 74, color: '#d9a05b', dark: '#8a5f2e', accent: '#f2d49b', tier: 1, blurb: 'Dune seas under a thin amber sky.' },
  { name: 'Thesan', kind: 'ice', orbit: 1380, radius: 92, color: '#bfe3f2', dark: '#6d93a8', accent: '#ffffff', tier: 1, blurb: 'A frozen ocean, cracked and gleaming.' },
  { name: 'Marrow', kind: 'volcanic', orbit: 1960, radius: 84, color: '#e2603a', dark: '#5e1f10', accent: '#ffb347', tier: 2, blurb: 'Lava rivers light the night side.' },
  { name: 'Ilsa', kind: 'ocean', orbit: 2560, radius: 110, color: '#3f9e7a', dark: '#174d38', accent: '#8fe3c0', tier: 2, blurb: 'One green ocean, no dry land at all.' },
  { name: 'Kargan', kind: 'gas giant', orbit: 3220, radius: 168, color: '#c9a06a', dark: '#7a5a34', accent: '#eed9a8', tier: 3, blurb: 'Banded clouds wider than a moon.' },
  { name: 'Ostren', kind: 'barren', orbit: 3840, radius: 66, color: '#9a9aa8', dark: '#55555f', accent: '#d5d5e0', tier: 3, blurb: 'Crater grey, silent, far from home.' },
];

// Home base and the mid-system fuel cache.
export const PORT_KESTREL = { name: 'Port Kestrel', orbit: 520, radius: 46 };
export const DEPOT_HALCYON = { name: 'Depot Halcyon', orbit: 2900, radius: 40 };

// What a survey site can be. Value scales with the planet tier it sits on.
export const SITE_TYPES = [
  { type: 'Mineral Vein', resource: 'ore', base: 220, flavor: 'Rich seams under the regolith.' },
  { type: 'Ice Field', resource: 'ice', base: 180, flavor: 'Water ice, pure enough to drink.' },
  { type: 'Old Ruin', resource: 'relic', base: 520, flavor: 'Walls older than any chart. Someone was here.' },
  { type: 'Anomaly', resource: 'data', base: 380, flavor: 'Readings that should not exist. Record everything.' },
  { type: 'Biosign', resource: 'bio', base: 300, flavor: 'Something alive, or once alive, under the surface.' },
  { type: 'Wreck', resource: 'salvage', base: 260, flavor: 'A hull with no name on it. Salvage what you can.' },
];

export const RESOURCE_LABELS = {
  ore: 'Ore',
  ice: 'Ice',
  relic: 'Relics',
  data: 'Data',
  bio: 'Bio',
  salvage: 'Salvage',
};

export const RANKS = [
  { min: 6000, title: 'MASTER SURVEYOR', note: 'The Reach is charted. They will name a star after you.' },
  { min: 4000, title: 'SENIOR SURVEYOR', note: 'A fine expedition. The Guild approves.' },
  { min: 2000, title: 'SURVEYOR', note: 'Solid work. The map is better for it.' },
  { min: 800, title: 'JUNIOR SURVEYOR', note: 'A start. The far planets are still waiting.' },
  { min: 0, title: 'CADET', note: 'You flew. Next time, bring back more than stories.' },
];

export const COLORS = {
  spaceTop: '#04060f',
  spaceBottom: '#0a1024',
  panel: 'rgba(8, 16, 34, 0.82)',
  panelEdge: '#2a4a72',
  text: '#dfe9f5',
  dim: '#8fa8c4',
  gold: '#ffd27a',
  fuel: '#57d977',
  fuelLow: '#ff5a4e',
  hull: '#5ab8ff',
  scan: '#7fe7ff',
  banner: '#ffe9a8',
  star: '#fff3c4',
};
