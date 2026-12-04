// Ember Reach — tuning constants and fiction text.
// One clear job: every number and name the rest of the game shares.

export const CFG = {
  worldWidth: 5200,
  worldHeight: 3600,
  viewWidth: 1280,
  viewHeight: 720,

  // Ship flight
  thrustAccel: 300,
  maxSpeed: 430,
  dragPerSecond: 0.22,
  turnRate: 9.0,
  fuelBurnPerSecond: 1.7,
  fuelMax: 100,
  hullMax: 100,
  autopilotArrive: 34,

  // Scanning, landing, harvesting
  scanRange: 180,
  scanSeconds: 1.6,
  landRange: 90,
  landSeconds: 1.4,
  landSpeedMax: 90,

  // Hazards
  asteroidDamage: 9,
  asteroidInvulnSeconds: 1.0,
  starHeatRange: 120,
  starHeatPerSecond: 7,
  strandedSeconds: 8,

  // Economy
  discoveryCredits: 15,
  oreSellPrice: 2,
  bioSellPrice: 3,
  fuelBuyPricePer10: 5,
  repairPricePer10: 8,
  iceToFuel: 12,

  // Upgrades (bought once each at Haven Ring)
  upgrades: [
    { id: 'tanks', name: 'Long-Range Tanks', desc: '+60 max fuel', price: 45 },
    { id: 'scanner', name: 'Deep Scanner', desc: 'Scan range 180 → 300', price: 60 },
    { id: 'plating', name: 'Ablative Plating', desc: '+50 max hull', price: 55 },
    { id: 'drive', name: 'Ion Thrusters', desc: '+35% thrust', price: 85 },
  ],

  // Colours
  colors: {
    spaceTop: '#070b1d',
    spaceBottom: '#120a24',
    hudPanel: 'rgba(8, 14, 34, 0.82)',
    hudLine: 'rgba(120, 180, 255, 0.35)',
    hudText: '#cfe4ff',
    hudDim: '#7fa0c8',
    amber: '#ffb347',
    cyan: '#5fe8ff',
    green: '#7dff9e',
    red: '#ff5f6e',
    gold: '#ffd76a',
  },
};

export const FICTION = {
  title: 'EMBER REACH',
  subtitle: 'Chart the Far Systems — a survey voyage of the Far Chart Guild',
  shipName: 'SS Kestrel',
  homeStation: 'Haven Ring',
  guild: 'Far Chart Guild',
  hollowStarName: 'the Hollow Star',
  winBlurb:
    'Every world in the Reach is charted. The Hollow Star burns on the far edge — and it is yours to name.',
};

export const STAR_NAMES = ['Ember', 'Sable', 'Ilya', 'Ostran', 'Mirelle', 'Tass'];

export const PLANET_NAMES = {
  rock: ['Karg', 'Voss', 'Durn', 'Rill', 'Bast', 'Nok', 'Tarn', 'Grel'],
  desert: ['Siroc', 'Duskar', 'Sekh', 'Arid', 'Solm', 'Vey'],
  verdant: ['Thessa', 'Lom', 'Eira', 'Syl', 'Brin', 'Ondel'],
  ice: ['Frel', 'Yska', 'Glac', 'Nive', 'Tundra', 'Skadi'],
  gas: ['Harrow', 'Brum', 'Keth', 'Zorath', 'Nimbus', 'Vell'],
  lava: ['Pyra', 'Magmarr', 'Cindrel', 'Igna', 'Forn', 'Embra'],
};
