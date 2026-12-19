// Chase-camera projection: a pinhole camera riding behind and above the
// Kestrel, banking partially with the wing so the horizon tilts in a turn
// but never spins the player sick. Everything 3D in the game — islands,
// rings, harbour, traffic — projects through this one lens.
import { forwardVector } from './flight-model.js';

export function createCamera(plane, width, height, mode) {
  const f = forwardVector(plane.heading, plane.pitch);
  let right = [Math.cos(plane.heading), 0, -Math.sin(plane.heading)];
  let up = [
    f[1] * right[2] - f[2] * right[1],
    f[2] * right[0] - f[0] * right[2],
    f[0] * right[1] - f[1] * right[0],
  ];
  // Roll the camera basis by a share of the bank for a living horizon.
  const bank = plane.roll * (mode === 'cockpit' ? 0.9 : 0.62);
  const cb = Math.cos(bank), sb = Math.sin(bank);
  const rolledRight = right.map((v, i) => v * cb + up[i] * sb);
  const rolledUp = up.map((v, i) => v * cb - right[i] * sb);
  right = rolledRight; up = rolledUp;

  const back = mode === 'cockpit' ? 2 : 30;
  const lift = mode === 'cockpit' ? 3.4 : 9.5;
  const pos = [
    plane.x - f[0] * back + up[0] * lift,
    plane.y - f[1] * back + up[1] * lift,
    plane.z - f[2] * back + up[2] * lift,
  ];
  const focal = height * 1.28;
  const cx = width / 2, cy = height * 0.46;

  return {
    pos, forward: f, right, up, focal, cx, cy, width, height,
    /** Project a world point; null when behind the lens. scale = px per metre. */
    project(x, y, z) {
      const dx = x - pos[0], dy = y - pos[1], dz = z - pos[2];
      const depth = dx * f[0] + dy * f[1] + dz * f[2];
      if (depth < 2.5) return null;
      const sx = cx + (dx * right[0] + dy * right[1] + dz * right[2]) / depth * focal;
      const sy = cy - (dx * up[0] + dy * up[1] + dz * up[2]) / depth * focal;
      return { x: sx, y: sy, depth, scale: focal / depth };
    },
    /** Screen y of the true horizon for sky/sea/mountain layering. */
    horizonY() { return cy + Math.tan(plane.pitch) * focal; },
  };
}

/**
 * Draw a filled projected polygon, clipped against the camera near plane
 * (Sutherland–Hodgman in camera space) so terrain faces the camera is
 * passing never explode into screen-filling shards.
 */
export function poly(ctx, cam, pts, fill, stroke) {
  const NEAR = 5;
  let clipped = pts.map(([x, y, z]) => {
    const dx = x - cam.pos[0], dy = y - cam.pos[1], dz = z - cam.pos[2];
    return [
      dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2],
      dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2],
      dx * cam.forward[0] + dy * cam.forward[1] + dz * cam.forward[2],
    ];
  });
  const output = [];
  for (let i = 0; i < clipped.length; i++) {
    const a = clipped[i], b = clipped[(i + 1) % clipped.length];
    if (a[2] >= NEAR) output.push(a);
    if ((a[2] >= NEAR) !== (b[2] >= NEAR)) {
      const t = (NEAR - a[2]) / (b[2] - a[2]);
      output.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]);
    }
  }
  clipped = output;
  if (clipped.length < 3) return false;
  ctx.beginPath();
  clipped.forEach(([x, y, z], i) => {
    const sx = cam.cx + x / z * cam.focal;
    const sy = cam.cy - y / z * cam.focal;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  return true;
}

export function depthOf(cam, x, y, z) {
  return (x - cam.pos[0]) * cam.forward[0] + (y - cam.pos[1]) * cam.forward[1] + (z - cam.pos[2]) * cam.forward[2];
}
