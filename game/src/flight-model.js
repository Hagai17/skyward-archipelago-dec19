// The Kestrel's flight model: a forgiving arcade wing with real consequences.
// Throttle drives speed, pitch trades speed for altitude, bank turns the
// nose, and flying too slowly stalls the wing and drops the nose. Wind and
// storm gusts push the airframe sideways; boost burns fuel for speed.
import { PLANE_TUNING } from './config.js';

export function createPlane() {
  return {
    x: -90, y: 132, z: -330, heading: 0.32, pitch: 0.02, roll: 0,
    speed: 62, throttle: 0.62, verticalSpeed: 0, gForce: 1,
    fuel: 1, stalled: false, onGround: false, propAngle: 0,
  };
}

export function resetPlane(plane, spawn) {
  Object.assign(plane, createPlane(), spawn || {});
  return plane;
}

/** Unit forward vector for a heading/pitch pair (0 heading = north, +Z). */
export function forwardVector(heading, pitch) {
  const cp = Math.cos(pitch);
  return [Math.sin(heading) * cp, Math.sin(pitch), Math.cos(heading) * cp];
}

/**
 * Advance the plane one fixed step. `controls` carries pitchInput (-1..1,
 * positive = climb), rollInput, throttleDelta, boost and brake; `wind` is
 * the weather system's {x,z,gust} push for this step.
 */
export function stepFlight(plane, controls, wind, dt) {
  const T = PLANE_TUNING;
  plane.throttle = clamp(plane.throttle + controls.throttleDelta * dt * 0.55, 0, 1);
  if (controls.boost && plane.fuel > 0) plane.fuel = Math.max(0, plane.fuel - dt / 55);
  else plane.fuel = Math.max(0, plane.fuel - dt / T.fuelSeconds * (0.35 + plane.throttle));

  // Stick: pitch and roll ease toward the pilot's demand, then self-level.
  const pitchTarget = controls.pitchInput * T.maxPitch;
  plane.pitch += clamp(pitchTarget - plane.pitch, -T.pitchRate * dt, T.pitchRate * dt);
  if (controls.pitchInput === 0) plane.pitch += (0.015 - plane.pitch) * Math.min(1, dt * 1.4);
  const rollTarget = controls.rollInput * T.maxRoll;
  plane.roll += clamp(rollTarget - plane.roll, -T.rollRate * dt, T.rollRate * dt);
  if (controls.rollInput === 0) plane.roll += (0 - plane.roll) * Math.min(1, dt * 1.8);

  // Energy: engine pushes toward a throttle speed, gravity taxes a climb
  // and pays back a dive, drag and the airbrake bleed speed away.
  const boostPush = controls.boost && plane.fuel > 0 ? 26 : 0;
  const targetSpeed = 26 + plane.throttle * 66 + boostPush - (controls.brake ? 22 : 0);
  plane.speed += (targetSpeed - plane.speed) * Math.min(1, dt * 0.55);
  plane.speed -= Math.sin(plane.pitch) * 21 * dt;
  plane.speed = clamp(plane.speed, T.minSpeed * 0.55, T.maxSpeed);

  plane.stalled = plane.speed < T.stallSpeed && !plane.onGround;
  if (plane.stalled) plane.pitch = Math.max(-0.5, plane.pitch - dt * 0.85);

  // Bank turns the nose; a stalled wing barely answers.
  const authority = plane.stalled ? 0.35 : 1;
  plane.heading = wrapAngle(plane.heading + Math.sin(plane.roll) * T.turnFromRoll * authority * dt);
  plane.gForce = 1 / Math.max(0.42, Math.cos(plane.roll)) + Math.abs(controls.pitchInput) * 0.35;

  const f = forwardVector(plane.heading, plane.pitch);
  const liftSink = plane.stalled ? -13 : 0;
  plane.verticalSpeed = f[1] * plane.speed + liftSink;
  plane.x += (f[0] * plane.speed + wind.x + wind.gust) * dt;
  plane.z += (f[2] * plane.speed + wind.z) * dt;
  plane.y += plane.verticalSpeed * dt;
  if (plane.y > T.ceiling) { plane.y = T.ceiling; plane.pitch = Math.min(plane.pitch, 0); }
  plane.propAngle = (plane.propAngle + dt * (14 + plane.throttle * 46)) % (Math.PI * 2);
  return plane;
}

/** Landing quality from touchdown state: 'greased', 'firm', 'hard', 'crash'. */
export function judgeTouchdown(plane, headingError) {
  if (plane.speed > 74 || plane.verticalSpeed < -11 || Math.abs(plane.roll) > 0.5) return 'crash';
  if (plane.speed <= 52 && plane.verticalSpeed >= -3.2 && headingError < 0.16) return 'greased';
  if (plane.speed <= 62 && plane.verticalSpeed >= -6 && headingError < 0.3) return 'firm';
  return 'hard';
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function headingDegrees(heading) {
  return ((heading * 180 / Math.PI) % 360 + 360) % 360;
}
export function compassPoint(degrees) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(degrees / 45) % 8];
}
