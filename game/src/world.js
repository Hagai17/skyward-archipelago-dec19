// World state and rules for one sortie: plane, course, weather, traffic,
// particles, score, messages and the win/lose judgement. The renderer only
// reads this state; main.js feeds it fixed steps and one-shot actions.
import { LEVELS, gradeForScore } from './config.js';
import { createPlane, resetPlane, stepFlight, judgeTouchdown, wrapAngle } from './flight-model.js';
import { buildCourse, checkRingPass, stepCourse, objectiveGuidance, approachState } from './course.js';
import { heightAt, onRunway, RUNWAY, buildIslandMeshes, buildForest, buildTown, buildBoats } from './terrain.js';
import { createWeather, stepWeather, windAt } from './weather.js';
import { createTraffic, stepTraffic, nearestTraffic } from './traffic.js';
import { createParticles, emitExhaust, emitWingtipVapour, emitRingBurst, emitSeaSpray, emitTouchdownSmoke, stepParticles } from './particles.js';

export const EVENT_RING = 1, EVENT_PERFECT = 2, EVENT_CRASH = 4, EVENT_LANDED = 8,
  EVENT_TOUCHDOWN = 16, EVENT_STALL = 32, EVENT_NEAR_MISS = 64, EVENT_MISSED = 128;

const SPAWN = { x: -95, y: 134, z: -345, heading: 0.3, speed: 64, throttle: 0.66 };

export function createWorld() {
  const scenery = {
    meshes: buildIslandMeshes(), forest: buildForest(), town: buildTown(), boats: buildBoats(),
  };
  const state = {
    levelIndex: 0, level: LEVELS[0], plane: createPlane(), course: null,
    weather: null, traffic: null, particles: null, scenery,
    phase: 'flying', time: 0, score: 0, messages: [], popups: [],
    crashReason: '', landingQuality: '', finalScore: 0, grade: null,
    stallWarnedAt: -9, lowPassAt: -9, exhaustClock: 0, cameraMode: 'chase',
    wind: { x: 0, z: 0, gust: 0, strength: 0, direction: 0 },
    guidance: null, approach: null, nearest: { plane: null, distance: Infinity },
  };

  function reset(levelIndex) {
    state.levelIndex = levelIndex;
    state.level = LEVELS[levelIndex];
    resetPlane(state.plane, SPAWN);
    state.course = buildCourse(state.level);
    state.weather = createWeather(state.level);
    state.traffic = createTraffic(state.level);
    state.particles = createParticles(state.level.seed);
    state.phase = 'flying'; state.time = 0; state.score = 0;
    state.messages = [{ text: state.level.name.toUpperCase(), sub: state.level.brief, t: 0, max: 4.2, colour: '#ffd76e' }];
    state.popups = []; state.crashReason = ''; state.landingQuality = '';
    state.finalScore = 0; state.grade = null;
    stepTraffic(state.traffic, scenery.boats, 0, 0);
    refreshDerived();
  }

  function refreshDerived() {
    state.guidance = objectiveGuidance(state.course, state.plane);
    state.approach = approachState(state.plane);
    state.nearest = nearestTraffic(state.traffic, state.plane);
  }

  function say(text, sub, colour, max = 2.6) {
    state.messages.push({ text, sub, t: 0, max, colour });
    if (state.messages.length > 3) state.messages.shift();
  }
  function popup(text, colour) {
    state.popups.push({ text, colour, t: 0, max: 1.6, drift: state.popups.length * 26 });
  }

  function finishLanding() {
    const qualityBonus = { greased: 1500, firm: 1000, hard: 450 }[state.landingQuality] || 450;
    const timeBonus = Math.max(0, Math.round((state.level.parSeconds - state.time) * 9));
    const fuelBonus = Math.round(state.plane.fuel * 600);
    state.score += qualityBonus + timeBonus + fuelBonus;
    state.finalScore = state.score;
    state.grade = gradeForScore(state.score);
    state.phase = 'landed';
    state.breakdown = { qualityBonus, timeBonus, fuelBonus };
  }

  function crash(reason) {
    state.phase = 'crashed';
    state.crashReason = reason;
    state.finalScore = state.score;
    state.grade = gradeForScore(state.score);
    return EVENT_CRASH;
  }

  /** One fixed simulation step. Returns an EVENT_* bitmask for audio/UI. */
  function step(controls, dt) {
    let events = 0;
    const plane = state.plane;
    state.time += dt;
    state.wind = stepWeather(state.weather, state.time, dt);
    stepTraffic(state.traffic, scenery.boats, state.time, dt);
    stepCourse(state.course, dt);
    stepParticles(state.particles, dt);
    for (const m of state.messages) m.t += dt;
    state.messages = state.messages.filter((m) => m.t < m.max);
    for (const p of state.popups) p.t += dt;
    state.popups = state.popups.filter((p) => p.t < p.max);
    if (state.phase !== 'flying') { refreshDerived(); return events; }

    const prev = { x: plane.x, y: plane.y, z: plane.z };

    if (plane.onGround) {
      // Ground roll on the causeway: steer with the stick, throttle to fly again.
      plane.heading = wrapAngle(plane.heading + controls.rollInput * 0.35 * dt * Math.min(1, plane.speed / 30));
      const target = plane.throttle * 78 - (controls.brake ? 30 : 0);
      plane.speed += (target - plane.speed) * Math.min(1, dt * 0.5);
      plane.throttle = Math.max(0, Math.min(1, plane.throttle + controls.throttleDelta * dt * 0.55));
      const f = { x: Math.sin(plane.heading), z: Math.cos(plane.heading) };
      plane.x += f.x * plane.speed * dt; plane.z += f.z * plane.speed * dt;
      plane.y = RUNWAY.elevation + 2.4; plane.pitch *= 0.9; plane.roll *= 0.85;
      plane.propAngle += dt * (14 + plane.throttle * 46);
      if (!onRunway(plane.x, plane.z, 6) && plane.speed > 16) return crash('You ran off the causeway into the harbour.');
      if (plane.speed > 40 && controls.pitchInput > 0.25) {
        plane.onGround = false; plane.pitch = 0.18; say('AIRBORNE', 'Back into the circuit', '#9fe8ff', 1.6);
      } else if (state.course.nextIndex >= state.course.rings.length && plane.speed < 15) {
        finishLanding(); return EVENT_LANDED;
      }
      refreshDerived();
      return events;
    }

    stepFlight(plane, controls, state.wind, dt);

    // Exhaust, vapour and spray sell the speed.
    state.exhaustClock -= dt;
    if (state.exhaustClock <= 0) { emitExhaust(state.particles, plane, controls.boost); state.exhaustClock = 0.03; }
    if (Math.abs(plane.roll) > 0.72 && plane.speed > 66) emitWingtipVapour(state.particles, plane);
    if (plane.y < 20 && heightAt(plane.x, plane.z) < 2) emitSeaSpray(state.particles, plane);

    // Ring course.
    const pass = checkRingPass(state.course, plane, prev);
    if (pass && pass.missed) {
      events |= EVENT_MISSED;
      say('RING MISSED', 'Loop back — the gold ring is still waiting', '#ff9a7a', 2.2);
    } else if (pass) {
      events |= pass.quality === 'perfect' ? EVENT_PERFECT : EVENT_RING;
      state.score += pass.points;
      emitRingBurst(state.particles, pass.ring);
      popup(`+${pass.points} ${pass.quality.toUpperCase()}${state.course.combo > 1 ? ` ×${state.course.combo} COMBO` : ''}`,
        pass.quality === 'perfect' ? '#ffe98a' : '#b8f2c8');
      if (state.course.nextIndex >= state.course.rings.length) {
        say('COURSE COMPLETE', 'Bring her home — land on Causeway Strip 09', '#ffd76e', 3.6);
      }
    }

    // Near misses and low passes: style points for brave flying.
    refreshDerived();
    const near = state.nearest;
    if (near.plane && near.distance < 36 && near.plane.nearMissCooldown <= 0) {
      near.plane.nearMissCooldown = 8;
      state.score += 150; events |= EVENT_NEAR_MISS;
      popup('+150 NEAR MISS', '#ffb2d9');
    }
    if (near.plane && near.distance < 13) return crash('Mid-air collision with harbour traffic.');
    if (plane.y < 26 && plane.speed > 72 && state.time - state.lowPassAt > 7 && heightAt(plane.x, plane.z) < 3) {
      state.lowPassAt = state.time; state.score += 75; popup('+75 LOW PASS', '#9fe8ff');
    }
    if (plane.stalled && state.time - state.stallWarnedAt > 1.6) {
      state.stallWarnedAt = state.time; events |= EVENT_STALL;
    }

    // Ground contact: runway landing, or the end of the sortie.
    const overRunway = onRunway(plane.x, plane.z, 4);
    const groundY = overRunway ? RUNWAY.elevation : Math.max(0, heightAt(plane.x, plane.z));
    if (plane.y <= groundY + 2.4) {
      if (overRunway) {
        const headingError = Math.abs(wrapAngle(plane.heading - RUNWAY.heading));
        const quality = judgeTouchdown(plane, Math.min(headingError, Math.abs(wrapAngle(plane.heading - RUNWAY.heading - Math.PI))));
        if (quality === 'crash') return crash('You hit the strip too hard and folded the gear.');
        plane.onGround = true;
        plane.y = RUNWAY.elevation + 2.4;
        state.landingQuality = quality;
        emitTouchdownSmoke(state.particles, plane);
        events |= EVENT_TOUCHDOWN;
        say(`${quality.toUpperCase()} TOUCHDOWN`, state.course.nextIndex >= state.course.rings.length
          ? 'Roll out and stop to finish the sortie' : 'Rings remain — throttle up and go around', '#b8f2c8', 3);
      } else if (groundY <= 0.5) {
        return crash('You ditched in the sea. The harbour launch is on its way.');
      } else {
        return crash('You flew into the island. The pines send their regards.');
      }
    }
    refreshDerived();
    return events;
  }

  reset(0);
  return { state, reset, step, say, popup };
}
