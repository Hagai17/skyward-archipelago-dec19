// Screenshot scenes behind ?shot=cover|harbour|storm|landing. Each stages a
// real moment of the game — same world, renderer and HUD the player sees —
// with the Kestrel posed mid-sortie: cover over the dawn archipelago with
// the gold ring, runway and harbour in frame; a dusk pass over the lit
// harbour town; the storm sortie in rain and lightning; and a stabilised
// final approach to Causeway Strip 09 with the glide guidance lit.
import { stepTraffic } from './traffic.js';

function pose(state, plane) { Object.assign(state.plane, plane); }

function exhaustTrail(state, count, boost) {
  const plane = state.plane;
  for (let i = 0; i < count; i++) {
    const back = 10 + i * 4.2;
    state.particles.pool.push({
      kind: boost && i < 7 ? 'flame' : 'exhaust',
      x: plane.x - Math.sin(plane.heading) * back + Math.sin(i * 2.7) * 1.4,
      y: plane.y - 1 - i * 0.22 + Math.cos(i * 1.9) * 0.8,
      z: plane.z - Math.cos(plane.heading) * back + Math.cos(i * 2.3) * 1.4,
      vx: 0, vy: 1, vz: 0, life: i / count * 0.9, maxLife: 1.15, size: 1.9,
    });
  }
}

function placeTrafficAhead(state, ahead, right, up, colour) {
  const plane = state.plane;
  const tx = plane.x + Math.sin(plane.heading) * ahead + Math.cos(plane.heading) * right;
  const tz = plane.z + Math.cos(plane.heading) * ahead - Math.sin(plane.heading) * right;
  const traffic = state.traffic.planes[0];
  if (!traffic) return;
  traffic.radius = 320; traffic.phase = 0; traffic.speed = 0.07;
  traffic.cx = tx - 320; traffic.cz = tz; traffic.altitude = plane.y + up;
  if (colour) traffic.colour = colour;
  stepTraffic(state.traffic, state.scenery.boats, state.time, 0);
}

function placeBoats(state) {
  const spots = [[-190, 60], [140, 150], [300, -40], [-40, 330], [520, 90]];
  spots.forEach(([x, z], i) => {
    const boat = state.scenery.boats[i];
    if (boat) { boat.x = x; boat.z = z; }
  });
}

function placeClouds(state) {
  const plane = state.plane;
  const spots = [[-520, 330, 900, 150], [460, 370, 1100, 175], [-120, 420, 1500, 200], [820, 310, 650, 130], [-880, 350, 450, 140]];
  spots.forEach(([dx, y, dz, size], i) => {
    const cloud = state.weather.clouds[i];
    if (!cloud) return;
    cloud.x = plane.x + dx; cloud.y = y; cloud.z = plane.z + dz; cloud.size = size;
  });
}

export function stageShot(name, world) {
  const state = world.state;
  if (name === 'harbour') {
    world.reset(1);
    state.time = 74; state.score = 2480;
    state.course.rings[0].taken = true; state.course.nextIndex = 1;
    state.course.combo = 2; state.course.comboClock = 11;
    pose(state, { x: 96, y: 92, z: -86, heading: 0.50, pitch: 0.01, roll: -0.24, speed: 63, throttle: 0.7, fuel: 0.82, verticalSpeed: 1.2, gForce: 1.2 });
    state.messages = [];
    world.popup('+450 CLEAN ×2 COMBO', '#b8f2c8');
    placeTrafficAhead(state, 330, -190, 34, '#e8b33e');
    placeBoats(state); placeClouds(state);
    exhaustTrail(state, 16, false);
  } else if (name === 'storm') {
    world.reset(2);
    state.time = 131; state.score = 1710;
    state.course.rings[0].taken = true; state.course.rings[1].taken = true;
    state.course.nextIndex = 2; state.course.combo = 3; state.course.comboClock = 9;
    // Banked toward ring 3 over the harbour shoals, rain driving, lightning lit.
    pose(state, { x: 196, y: 116, z: 66, heading: 0.58, pitch: 0.05, roll: 0.38, speed: 71, throttle: 0.84, fuel: 0.64, verticalSpeed: 3.4, gForce: 1.5 });
    state.weather.flash = 0.5;
    state.messages = [];
    world.popup('+650 PERFECT ×3 COMBO', '#ffe98a');
    placeTrafficAhead(state, 390, 210, 46, '#d84a3c');
    placeBoats(state); placeClouds(state);
    exhaustTrail(state, 18, true);
  } else if (name === 'landing') {
    world.reset(0);
    state.time = 142; state.score = 6940;
    for (const ring of state.course.rings) ring.taken = true;
    state.course.nextIndex = state.course.rings.length;
    state.course.bestCombo = 5;
    // Stabilised final: 330 m out on the Strip 09 centreline, on glide.
    const heading = 0.32, along = -305;
    pose(state, {
      x: -40 + Math.sin(heading) * along, y: 30, z: -120 + Math.cos(heading) * along,
      heading: 0.06, pitch: -0.045, roll: 0.05, speed: 47, throttle: 0.36, fuel: 0.58,
      verticalSpeed: -2.6, gForce: 1.0,
    });
    state.messages = [{ text: 'COURSE COMPLETE', sub: 'Bring her home — land on Causeway Strip 09', t: 0.6, max: 3.6, colour: '#ffd76e' }];
    placeTrafficAhead(state, 520, -330, 90, '#2e7fb7');
    placeBoats(state); placeClouds(state);
    exhaustTrail(state, 10, false);
  } else {
    // Cover: dawn, banked gently toward the first gold ring with Kestrel
    // Isle, the causeway runway, harbour and traffic all in frame.
    world.reset(0);
    state.time = 38; state.score = 1290;
    state.course.combo = 2; state.course.comboClock = 12;
    pose(state, { x: -72, y: 138, z: -238, heading: 0.16, pitch: -0.01, roll: -0.24, speed: 68, throttle: 0.76, fuel: 0.9, verticalSpeed: 2.1, gForce: 1.2 });
    state.messages = [];
    world.popup('+650 PERFECT ×2 COMBO', '#ffe98a');
    placeTrafficAhead(state, 350, 230, 38, '#d84a3c');
    placeBoats(state); placeClouds(state);
    exhaustTrail(state, 18, false);
  }
  world.step({ pitchInput: 0, rollInput: 0, throttleDelta: 0, boost: false, brake: false }, 0);
  // step(0) refreshes guidance/approach/nearest without moving anything.
  return { screen: 'play', best: Math.max(state.score, 8420) };
}
