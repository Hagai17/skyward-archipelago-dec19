// The Shattered Coast itself: nine named islands, a harbour town, a
// lighthouse, wind turbines, pine forests and the causeway runway. Terrain
// is an analytic height field (sum of island cones with hashed ridge noise)
// so collision, the minimap and the 3D mesh all read the same ground.
import { createRandom, hashNoise } from './random.js';

export const ISLANDS = [
  { name: 'Kestrel Isle', x: 120, z: 320, radius: 330, height: 150, seed: 11 },
  { name: 'Harbour Town', x: 520, z: 210, radius: 240, height: 74, seed: 23, town: true },
  { name: 'Lighthouse Rock', x: 690, z: 560, radius: 130, height: 96, seed: 37, lighthouse: true },
  { name: 'Twin Pines', x: -380, z: 520, radius: 290, height: 132, seed: 41 },
  { name: 'Cinder Peak', x: -120, z: 900, radius: 360, height: 215, seed: 53 },
  { name: 'Turbine Shoal', x: -620, z: 180, radius: 210, height: 58, seed: 67, turbines: true },
  { name: 'Gull Spit', x: -260, z: -240, radius: 190, height: 42, seed: 71 },
  { name: 'Far Beacon', x: 420, z: 980, radius: 280, height: 168, seed: 83 },
  { name: 'South Cay', x: 260, z: -430, radius: 220, height: 66, seed: 97 },
];

export const RUNWAY = {
  name: 'Causeway Strip 09', x: -40, z: -120, heading: 0.32,
  length: 300, width: 34, elevation: 7,
};

function islandHeight(island, x, z) {
  const dx = x - island.x, dz = z - island.z;
  const d = Math.sqrt(dx * dx + dz * dz) / island.radius;
  if (d >= 1.25) return 0;
  const cone = Math.max(0, 1 - d * d);
  const ridge = 0.72 + 0.28 * Math.sin(Math.atan2(dz, dx) * 3 + island.seed);
  const grain = 0.85 + 0.3 * hashNoise(Math.round(x / 46), Math.round(z / 46), island.seed);
  return island.height * Math.pow(cone, 1.35) * ridge * grain - (d > 1 ? (d - 1) * 26 : 0);
}

/** Ground height in metres at a world point (0 = open sea). */
export function heightAt(x, z) {
  let h = 0;
  for (const island of ISLANDS) h = Math.max(h, islandHeight(island, x, z));
  return h;
}

/** Is a point over the runway strip (with a small shoulder margin)? */
export function runwayLocal(x, z) {
  const dx = x - RUNWAY.x, dz = z - RUNWAY.z;
  const sin = Math.sin(RUNWAY.heading), cos = Math.cos(RUNWAY.heading);
  return { along: dx * sin + dz * cos, across: dx * cos - dz * sin };
}
export function onRunway(x, z, margin = 0) {
  const l = runwayLocal(x, z);
  return Math.abs(l.along) <= RUNWAY.length / 2 + margin && Math.abs(l.across) <= RUNWAY.width / 2 + margin;
}

/**
 * Pre-built triangle mesh for every island: concentric rings of vertices
 * shaded by height band (sand, meadow, pine forest, rock, snowcap). Built
 * once per sortie; the renderer depth-sorts and paints it each frame.
 */
export function buildIslandMeshes() {
  const meshes = [];
  const ringFractions = [0, 0.18, 0.36, 0.54, 0.7, 0.84, 0.94, 1.02, 1.14];
  const segments = 26;
  for (const island of ISLANDS) {
    const rings = ringFractions.map((f) => {
      const ring = [];
      for (let s = 0; s < segments; s++) {
        const a = (s / segments) * Math.PI * 2;
        const wobble = f === 0 ? 0 : 0.9 + 0.2 * hashNoise(s * 7, island.seed, 5);
        const x = island.x + Math.cos(a) * island.radius * f * wobble;
        const z = island.z + Math.sin(a) * island.radius * f * wobble;
        ring.push([x, f === 0 ? island.height * 0.98 : Math.max(-6, heightAt(x, z)), z]);
      }
      return ring;
    });
    const faces = [];
    for (let r = 0; r < rings.length - 1; r++) {
      for (let s = 0; s < segments; s++) {
        const s2 = (s + 1) % segments;
        const quad = [rings[r][s], rings[r][s2], rings[r + 1][s2], rings[r + 1][s]];
        const midY = (quad[0][1] + quad[2][1]) / 2;
        faces.push({ pts: quad, midY, shade: 0.78 + 0.4 * hashNoise(s * 13 + r, island.seed, 9), island });
      }
    }
    meshes.push({ island, faces });
  }
  return meshes;
}

/** Colour band for a terrain face by altitude, tinted per-face for texture. */
export function terrainColour(midY, shade, storm) {
  let base;
  if (midY < 2.5) base = [196, 178, 128];        // wet sand / shallows
  else if (midY < 8) base = [222, 200, 146];  // beach
  else if (midY < 46) base = [104, 168, 92];   // meadow
  else if (midY < 92) base = [62, 128, 78];    // pine forest
  else if (midY < 140) base = [116, 112, 104]; // rock
  else base = [238, 242, 246];                 // snowcap
  const dim = storm ? 0.72 : 1;
  return `rgb(${Math.min(255, base[0] * shade * dim) | 0},${Math.min(255, base[1] * shade * dim) | 0},${Math.min(255, base[2] * shade * dim) | 0})`;
}

/** Deterministic pine trees scattered where the ground suits them. */
export function buildForest() {
  const rng = createRandom(4242);
  const trees = [];
  for (const island of ISLANDS) {
    const count = Math.round(island.radius * 0.55);
    for (let i = 0; i < count; i++) {
      const a = rng.range(0, Math.PI * 2), d = Math.sqrt(rng.next()) * island.radius * 0.92;
      const x = island.x + Math.cos(a) * d, z = island.z + Math.sin(a) * d;
      const y = heightAt(x, z);
      if (y > 12 && y < 105) trees.push({ x, y, z, size: rng.range(7, 13), tone: rng.next() });
    }
  }
  return trees;
}

/** Harbour town: pastel houses with lit windows, cranes, a church spire. */
export function buildTown() {
  const rng = createRandom(1717);
  const town = ISLANDS.find((i) => i.town);
  const houses = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 9; col++) {
      const x = town.x - 120 + col * 30 + rng.range(-6, 6);
      const z = town.z - 95 + row * 34 + rng.range(-6, 6);
      const y = heightAt(x, z);
      if (y < 4 || y > 62) continue;
      houses.push({
        x, y, z, w: rng.range(15, 22), h: rng.range(12, 30), d: rng.range(14, 20),
        wall: rng.pick(['#f2e3c9', '#e8b4a0', '#c9d8e8', '#f4f0e2', '#d9c2e0', '#b8d8c0']),
        roof: rng.pick(['#a44a3c', '#7a4a5e', '#4a5e7a', '#8a5a34']),
        lit: rng.next(),
      });
    }
  }
  return {
    houses,
    cranes: [
      { x: town.x - 150, z: town.z - 150, h: 64 }, { x: town.x - 60, z: town.z - 185, h: 76 },
      { x: town.x + 40, z: town.z - 195, h: 58 },
    ],
    spire: { x: town.x + 10, z: town.z - 10, h: 78 },
    lighthouse: (() => {
      const rock = ISLANDS.find((i) => i.lighthouse);
      return { x: rock.x, z: rock.z, baseY: heightAt(rock.x, rock.z), h: 62 };
    })(),
    turbines: [0, 1, 2, 3].map((i) => {
      const shoal = ISLANDS.find((t) => t.turbines);
      const x = shoal.x - 110 + i * 72, z = shoal.z + (i % 2 ? 46 : -30);
      return { x, z, baseY: Math.max(2, heightAt(x, z)), h: 66, phase: i * 1.7 };
    }),
  };
}

/** Moored and moving boats for the harbour and the shipping lane. */
export function buildBoats() {
  const rng = createRandom(555);
  const boats = [];
  for (let i = 0; i < 14; i++) {
    boats.push({
      x: rng.range(-700, 900), z: rng.range(-500, 1100),
      heading: rng.range(0, Math.PI * 2), speed: rng.range(2, 6),
      hull: rng.pick(['#c94f42', '#2e6fb7', '#e8e2d4', '#3f8f6e', '#e0a33e']),
      sail: rng.chance(0.55), size: rng.range(14, 26),
    });
  }
  return boats;
}
