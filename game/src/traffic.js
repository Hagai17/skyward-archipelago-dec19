// Living traffic: AI floatplanes flying harbour circuits, a mail plane on
// the island run, gulls wheeling over the spit, and boats working the lane.
// They are scenery with rules — pass close for a near-miss bonus, hit one
// and the sortie ends in the sea.
import { createRandom } from './random.js';

export function createTraffic(level) {
  const rng = createRandom(level.seed * 13 + 9);
  const planes = [];
  const liveries = ['#d84a3c', '#2e7fb7', '#e8b33e', '#3f9e6e', '#8a5fc0', '#e8e2d4'];
  for (let i = 0; i < level.traffic; i++) {
    planes.push({
      cx: rng.range(-350, 650), cz: rng.range(-100, 800),
      radius: rng.range(240, 520), altitude: rng.range(95, 230),
      phase: rng.range(0, Math.PI * 2), speed: rng.range(0.055, 0.095) * (rng.chance(0.5) ? 1 : -1),
      colour: liveries[i % liveries.length], size: rng.range(15, 21),
      x: 0, y: 0, z: 0, heading: 0, bank: 0, nearMissCooldown: 0,
    });
  }
  const gullFlocks = [0, 1, 2].map((i) => ({
    cx: [-260, 520, 690][i], cz: [-240, 60, 560][i], cy: [70, 88, 150][i],
    radius: 60 + i * 22, phase: i * 2.1, count: 7 + i * 2,
  }));
  return { planes, gullFlocks };
}

export function stepTraffic(traffic, boats, t, dt) {
  for (const p of traffic.planes) {
    p.phase += p.speed * dt;
    p.x = p.cx + Math.cos(p.phase) * p.radius;
    p.z = p.cz + Math.sin(p.phase) * p.radius;
    p.y = p.altitude + Math.sin(t * 0.5 + p.phase * 3) * 6;
    const dir = Math.sign(p.speed);
    p.heading = Math.atan2(-Math.sin(p.phase) * dir, Math.cos(p.phase) * dir);
    p.bank = 0.42 * dir;
    p.nearMissCooldown = Math.max(0, p.nearMissCooldown - dt);
  }
  for (const boat of boats) {
    boat.x += Math.sin(boat.heading) * boat.speed * dt;
    boat.z += Math.cos(boat.heading) * boat.speed * dt;
    if (boat.x > 1100) boat.x = -900;
    if (boat.x < -1000) boat.x = 1000;
    if (boat.z > 1300) boat.z = -700;
    if (boat.z < -800) boat.z = 1200;
  }
}

/** Closest traffic plane to the player and its distance (for warnings). */
export function nearestTraffic(traffic, plane) {
  let best = null, bestD = Infinity;
  for (const p of traffic.planes) {
    const d = Math.hypot(p.x - plane.x, p.y - plane.y, p.z - plane.z);
    if (d < bestD) { bestD = d; best = p; }
  }
  return { plane: best, distance: bestD };
}
