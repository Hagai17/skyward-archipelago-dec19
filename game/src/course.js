// The ring course and scoring: gold rings hung over the archipelago, flown
// in order, each paying points scaled by how cleanly you thread its centre.
// A combo clock rewards flowing from ring to ring without dawdling; after
// the last ring the course becomes a landing approach on the causeway.
import { RUNWAY, runwayLocal } from './terrain.js';
import { wrapAngle } from './flight-model.js';

export function buildCourse(level) {
  const rings = level.rings.map(([x, y, z, radius], i) => {
    const next = level.rings[(i + 1) % level.rings.length];
    return {
      index: i, x, y, z, radius, taken: false,
      heading: Math.atan2(next[0] - x, next[2] - z), // face along the course
      flash: 0,
    };
  });
  return { rings, nextIndex: 0, combo: 0, comboClock: 0, bestCombo: 0 };
}

export function activeRing(course) {
  return course.nextIndex < course.rings.length ? course.rings[course.nextIndex] : null;
}

/**
 * Check whether the plane crossed the active ring's disc this step.
 * Returns null, or {quality: 'perfect'|'clean'|'edge', points, offset}.
 */
export function checkRingPass(course, plane, prev) {
  const ring = activeRing(course);
  if (!ring) return null;
  const nx = Math.sin(ring.heading), nz = Math.cos(ring.heading);
  const sidePrev = (prev.x - ring.x) * nx + (prev.z - ring.z) * nz;
  const sideNow = (plane.x - ring.x) * nx + (plane.z - ring.z) * nz;
  if (sidePrev === 0 || Math.sign(sidePrev) === Math.sign(sideNow)) return null;
  const t = Math.abs(sidePrev) / (Math.abs(sidePrev) + Math.abs(sideNow));
  const cx = prev.x + (plane.x - prev.x) * t;
  const cy = prev.y + (plane.y - prev.y) * t;
  const cz = prev.z + (plane.z - prev.z) * t;
  const offset = Math.hypot(cx - ring.x, cy - ring.y, cz - ring.z);
  if (offset > ring.radius) return { missed: true, ring };
  const frac = offset / ring.radius;
  const quality = frac < 0.32 ? 'perfect' : frac < 0.68 ? 'clean' : 'edge';
  const base = quality === 'perfect' ? 650 : quality === 'clean' ? 450 : 280;
  course.combo = course.comboClock > 0 ? course.combo + 1 : 1;
  course.bestCombo = Math.max(course.bestCombo, course.combo);
  course.comboClock = 16;
  ring.taken = true; ring.flash = 1;
  course.nextIndex += 1;
  return { quality, points: base + (course.combo - 1) * 90, offset, ring };
}

export function stepCourse(course, dt) {
  if (course.comboClock > 0) {
    course.comboClock -= dt;
    if (course.comboClock <= 0) course.combo = 0;
  }
  for (const ring of course.rings) if (ring.flash > 0) ring.flash = Math.max(0, ring.flash - dt * 0.7);
}

/** Guidance to the current objective: ring, or the runway threshold. */
export function objectiveGuidance(course, plane) {
  const ring = activeRing(course);
  const target = ring
    ? { x: ring.x, y: ring.y, z: ring.z, label: `RING ${ring.index + 1}/${course.rings.length}` }
    : { x: RUNWAY.x, y: RUNWAY.elevation + 4, z: RUNWAY.z, label: 'LAND — STRIP 09' };
  const dx = target.x - plane.x, dz = target.z - plane.z;
  const distance = Math.hypot(dx, target.y - plane.y, dz);
  const bearing = Math.atan2(dx, dz);
  return { ...target, distance, bearing, relative: wrapAngle(bearing - plane.heading) };
}

/** Glide-slope readout for the final approach: high, on, or low. */
export function approachState(plane) {
  const local = runwayLocal(plane.x, plane.z);
  const headingError = Math.abs(wrapAngle(plane.heading - RUNWAY.heading));
  const idealY = RUNWAY.elevation + Math.max(0, -local.along) * 0.055;
  return {
    along: local.along, across: local.across, headingError,
    glideError: plane.y - idealY,
    aligned: Math.abs(local.across) < 26 && headingError < 0.35,
  };
}
