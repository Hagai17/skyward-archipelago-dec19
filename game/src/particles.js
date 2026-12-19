// Particles: exhaust puffs, wingtip vapour in hard turns, ring-burst
// confetti, sea spray on a low pass, rain streaks and touchdown smoke.
// One pooled system, fixed-step, seeded — no allocation in the hot loop.
import { createRandom } from './random.js';

const MAX = 900;

export function createParticles(seed) {
  return { pool: [], rng: createRandom(seed * 31 + 7) };
}

function emit(particles, p) {
  if (particles.pool.length >= MAX) particles.pool.shift();
  particles.pool.push(p);
}

export function emitExhaust(particles, plane, boost) {
  const back = 9;
  emit(particles, {
    kind: boost ? 'flame' : 'exhaust',
    x: plane.x - Math.sin(plane.heading) * back + particles.rng.range(-0.7, 0.7),
    y: plane.y - 1 + particles.rng.range(-0.5, 0.5),
    z: plane.z - Math.cos(plane.heading) * back + particles.rng.range(-0.7, 0.7),
    vx: particles.rng.range(-1.5, 1.5), vy: particles.rng.range(0.5, 2.2), vz: particles.rng.range(-1.5, 1.5),
    life: 0, maxLife: boost ? 0.45 : 1.15, size: boost ? 2.6 : 1.7,
  });
}

export function emitWingtipVapour(particles, plane) {
  const rx = Math.cos(plane.heading), rz = -Math.sin(plane.heading);
  for (const side of [-1, 1]) {
    emit(particles, {
      kind: 'vapour',
      x: plane.x + rx * side * 13, y: plane.y + Math.sin(plane.roll) * side * -4, z: plane.z + rz * side * 13,
      vx: 0, vy: -0.6, vz: 0, life: 0, maxLife: 0.8, size: 2.2,
    });
  }
}

export function emitRingBurst(particles, ring) {
  for (let i = 0; i < 70; i++) {
    const a = particles.rng.range(0, Math.PI * 2);
    const rx = Math.cos(ring.heading), rz = -Math.sin(ring.heading);
    emit(particles, {
      kind: 'confetti',
      x: ring.x + rx * Math.cos(a) * ring.radius * 0.8,
      y: ring.y + Math.sin(a) * ring.radius * 0.8,
      z: ring.z + rz * Math.cos(a) * ring.radius * 0.8,
      vx: particles.rng.range(-7, 7), vy: particles.rng.range(-3, 8), vz: particles.rng.range(-7, 7),
      life: 0, maxLife: particles.rng.range(0.9, 1.7), size: particles.rng.range(1.2, 2.4),
      hue: particles.rng.int(0, 4),
    });
  }
}

export function emitSeaSpray(particles, plane) {
  for (let i = 0; i < 3; i++) {
    emit(particles, {
      kind: 'spray',
      x: plane.x + particles.rng.range(-8, 8), y: 1.5, z: plane.z + particles.rng.range(-8, 8),
      vx: particles.rng.range(-3, 3), vy: particles.rng.range(5, 11), vz: particles.rng.range(-3, 3),
      life: 0, maxLife: 0.7, size: 2.4,
    });
  }
}

export function emitTouchdownSmoke(particles, plane) {
  for (let i = 0; i < 46; i++) {
    emit(particles, {
      kind: 'smoke',
      x: plane.x + particles.rng.range(-6, 6), y: plane.y - 2, z: plane.z + particles.rng.range(-6, 6),
      vx: particles.rng.range(-6, 6), vy: particles.rng.range(1, 5), vz: particles.rng.range(-6, 6),
      life: 0, maxLife: particles.rng.range(0.8, 1.6), size: particles.rng.range(2, 4),
    });
  }
}

export function stepParticles(particles, dt) {
  const pool = particles.pool;
  for (let i = pool.length - 1; i >= 0; i--) {
    const p = pool[i];
    p.life += dt;
    if (p.life >= p.maxLife) { pool.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.kind === 'confetti') p.vy -= 9 * dt;
    if (p.kind === 'spray') p.vy -= 16 * dt;
  }
}
