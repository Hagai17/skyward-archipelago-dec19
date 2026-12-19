// Skyward Archipelago: Ring Runner — campaign, palette and tuning tables.
// Three hand-tuned sorties over one shattered coast: a dawn ring course, a
// dusk harbour run through traffic, and a storm canyon finale. Every level
// shares the same archipelago geography but changes light, weather, ring
// placement, wind and traffic density, so mastery of the coast carries over.
export const GAME_TITLE = 'Skyward Archipelago';
export const GAME_SUBTITLE = 'Ring Runner of the Shattered Coast';
export const STEP = 1 / 60;
export const BEST_KEY = 'skyward-archipelago-best-v1';

export const PLANE_TUNING = {
  cruiseSpeed: 58,          // m/s, the speed the little Kestrel settles at
  minSpeed: 24, maxSpeed: 108,
  stallSpeed: 33,           // below this the wing stops flying
  maxPitch: 0.62, maxRoll: 1.15,
  pitchRate: 1.5, rollRate: 2.6,
  turnFromRoll: 0.85,       // rad/s of heading change at full bank
  ceiling: 520,             // metres; thin air pushes you back down
  fuelSeconds: 420,         // generous, but boost drinks it
};

export const LEVELS = [
  {
    id: 'dawn', name: 'Sortie I — Dawn Archipelago', short: 'Dawn Archipelago',
    brief: 'Thread 8 gold rings over the morning islands, then land on the causeway strip.',
    seed: 1912, parSeconds: 150, wind: 1.2, traffic: 3, rain: 0, storm: 0,
    palette: {
      skyTop: '#2e6fb7', skyMid: '#7db8e8', skyLow: '#f7d9a8', sun: '#fff3c4',
      sunGlow: 'rgba(255,214,130,0.55)', sea: '#1d6f8e', seaDeep: '#144e6b',
      seaFoam: '#bfeaf2', haze: 'rgba(190,220,240,0.35)', cloud: '#ffffff',
      cloudShade: '#c9dcef', mountain: '#5b7fa6', mountainFar: '#8fb0cf',
    },
    sunAzimuth: 0.85, sunHeight: 0.21,
    rings: [
      [0, 128, -40, 26], [150, 150, 190, 25], [330, 118, 380, 24], [300, 176, 610, 24],
      [60, 205, 790, 23], [-260, 168, 700, 23], [-420, 128, 420, 22], [-330, 150, 120, 22],
    ],
  },
  {
    id: 'harbour', name: 'Sortie II — Harbour Dusk', short: 'Harbour Dusk',
    brief: 'Ten rings at last light: low over the harbour town, between cranes, traffic and the lighthouse beam.',
    seed: 7331, parSeconds: 185, wind: 3.4, traffic: 6, rain: 0, storm: 0,
    palette: {
      skyTop: '#3b3a6e', skyMid: '#9a5f8f', skyLow: '#ffb26b', sun: '#ffd9a0',
      sunGlow: 'rgba(255,150,80,0.6)', sea: '#274b73', seaDeep: '#1a3350',
      seaFoam: '#e8c9a8', haze: 'rgba(230,170,150,0.32)', cloud: '#f4c6b8',
      cloudShade: '#8a6a96', mountain: '#4c4470', mountainFar: '#7a6a96',
    },
    sunAzimuth: -1.15, sunHeight: 0.13,
    rings: [
      [60, 96, -90, 24], [260, 84, 120, 23], [470, 120, 300, 22], [430, 190, 540, 22],
      [140, 230, 720, 21], [-190, 205, 800, 21], [-470, 150, 620, 20], [-560, 104, 330, 20],
      [-430, 88, 40, 20], [-210, 118, -190, 20],
    ],
  },
  {
    id: 'storm', name: 'Sortie III — Storm Canyon', short: 'Storm Canyon',
    brief: 'Twelve rings in driving rain and crosswind. Lightning is your only map light — land to finish the tour.',
    seed: 90210, parSeconds: 220, wind: 6.5, traffic: 4, rain: 1, storm: 1,
    palette: {
      skyTop: '#232c3d', skyMid: '#45536b', skyLow: '#8b98a8', sun: '#dfe8f2',
      sunGlow: 'rgba(200,215,235,0.35)', sea: '#274b5c', seaDeep: '#18333f',
      seaFoam: '#cfe4ea', haze: 'rgba(150,170,190,0.4)', cloud: '#5d6b80',
      cloudShade: '#39445a', mountain: '#37435a', mountainFar: '#5a6a82',
    },
    sunAzimuth: 2.4, sunHeight: 0.42,
    rings: [
      [0, 150, -160, 23], [190, 118, 60, 22], [410, 92, 280, 21], [520, 150, 520, 20],
      [330, 215, 740, 20], [40, 250, 880, 19], [-300, 220, 820, 19], [-560, 160, 580, 19],
      [-640, 105, 300, 18], [-520, 82, 20, 18], [-330, 110, -220, 18], [-130, 145, -330, 18],
    ],
  },
];

export const GRADE_BANDS = [
  { grade: 'S', min: 9200, note: 'Sky legend of the Shattered Coast' },
  { grade: 'A', min: 7200, note: 'Harbourmaster material' },
  { grade: 'B', min: 5200, note: 'A steady hand on the stick' },
  { grade: 'C', min: 3200, note: 'The Kestrel forgives you' },
  { grade: 'D', min: 0, note: 'Any landing you walk away from…' },
];

export function gradeForScore(score) {
  for (const band of GRADE_BANDS) if (score >= band.min) return band;
  return GRADE_BANDS[GRADE_BANDS.length - 1];
}
