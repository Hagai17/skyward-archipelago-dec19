// Scene renderer: layered sky, sun and mountain silhouettes, a projected
// ocean with wave sparkle and island foam, depth-sorted island meshes with
// pine forest, harbour town, lighthouse beam, turbines, causeway runway,
// glowing ring course, traffic, gulls, boats, particles and storm rain.
// Pure Canvas 2D — no images, no network, everything drawn from code.
import { createCamera, poly, depthOf } from './projection.js';
import { drawPlayerPlane, drawTrafficPlane } from './aircraft.js';
import { terrainColour, ISLANDS, RUNWAY, heightAt } from './terrain.js';
import { hashNoise } from './random.js';
import { wrapAngle } from './flight-model.js';
import { drawHUD, drawOverlay } from './hud.js';

export const SCREEN_TITLE = 'title', SCREEN_PLAY = 'play', SCREEN_PAUSED = 'paused', SCREEN_HELP = 'help';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let width = 1280, height = 480, frame = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    width = window.innerWidth; height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function drawSky(state, cam) {
    const pal = state.level.palette;
    const horizon = cam.horizonY();
    const grad = ctx.createLinearGradient(0, 0, 0, Math.max(horizon, height * 0.7));
    grad.addColorStop(0, pal.skyTop); grad.addColorStop(0.55, pal.skyMid); grad.addColorStop(1, pal.skyLow);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, width, height);
    // Stars at dusk / in the storm gloom.
    if (state.level.id !== 'dawn') {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 90; i++) {
        const x = hashNoise(i, 3, 8) * width;
        const y = hashNoise(i, 7, 8) * height * 0.42;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(frame * 0.02 + i));
        ctx.globalAlpha = tw * (1 - y / (height * 0.5));
        ctx.fillRect(x, y, 1.8, 1.8);
      }
      ctx.globalAlpha = 1;
    }
    // Sun disc + glow at its true azimuth.
    const plane = state.plane;
    const rel = wrapAngle(state.level.sunAzimuth - plane.heading);
    if (Math.abs(rel) < 1.5) {
      const sx = cam.cx + Math.tan(rel) * cam.focal;
      const sy = cam.cy - Math.tan(state.level.sunHeight - plane.pitch) * cam.focal;
      const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, height * 0.55);
      glow.addColorStop(0, pal.sunGlow); glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, width, height);
      ctx.beginPath(); ctx.arc(sx, sy, height * 0.045, 0, Math.PI * 2);
      ctx.fillStyle = pal.sun; ctx.fill();
      ctx.beginPath(); ctx.arc(sx, sy, height * 0.045, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2; ctx.stroke();
    }
    drawMountainRidges(state, cam, horizon);
  }

  function drawMountainRidges(state, cam, horizon) {
    const pal = state.level.palette;
    const heading = state.plane.heading;
    for (const [layer, colour, amp, base] of [[0, pal.mountainFar, 0.16, 6], [1, pal.mountain, 0.11, 14]]) {
      ctx.beginPath();
      ctx.moveTo(-40, horizon + base + 30);
      const steps = 26;
      for (let i = 0; i <= steps; i++) {
        const x = -40 + (width + 80) * i / steps;
        const worldSeg = Math.floor((heading / (Math.PI * 2)) * 90) + i + layer * 40;
        const peak = hashNoise(worldSeg, layer * 9, 21);
        const peak2 = hashNoise(worldSeg + 1, layer * 9, 21);
        const frac = ((heading / (Math.PI * 2)) * 90) % 1;
        const hgt = (peak * (1 - frac) + peak2 * frac) * height * amp;
        ctx.lineTo(x, horizon + base - hgt - height * 0.02);
      }
      ctx.lineTo(width + 40, horizon + base + 30);
      ctx.closePath();
      ctx.globalAlpha = layer === 0 ? 0.75 : 0.92;
      ctx.fillStyle = colour; ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function drawOcean(state, cam) {
    const pal = state.level.palette;
    const plane = state.plane;
    // Far sea polygon: an arc of points at 4200 m around the heading.
    const arc = [];
    for (let i = -8; i <= 8; i++) {
      const a = plane.heading + i * 0.19;
      arc.push([cam.pos[0] + Math.sin(a) * 4200, 0, cam.pos[2] + Math.cos(a) * 4200]);
    }
    const projected = arc.map(([x, y, z]) => cam.project(x, y, z)).filter(Boolean);
    if (projected.length > 2) {
      const grad = ctx.createLinearGradient(0, cam.horizonY(), 0, height);
      grad.addColorStop(0, pal.sea); grad.addColorStop(1, pal.seaDeep);
      ctx.beginPath();
      ctx.moveTo(-60, height + 60);
      for (const p of projected) ctx.lineTo(p.x, p.y);
      ctx.lineTo(width + 60, height + 60);
      ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
    }
    // Sun glitter path + wave sparkle on a deterministic sea grid.
    ctx.lineWidth = 2;
    const gridStep = 90;
    const gx0 = Math.floor((plane.x - 1100) / gridStep), gx1 = Math.floor((plane.x + 1100) / gridStep);
    const gz0 = Math.floor((plane.z - 1100) / gridStep), gz1 = Math.floor((plane.z + 1100) / gridStep);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const jx = (hashNoise(gx, gz, 31) - 0.5) * 60, jz = (hashNoise(gx, gz, 47) - 0.5) * 60;
        const x = gx * gridStep + jx, z = gz * gridStep + jz;
        if (heightAt(x, z) > 3) continue;
        const p = cam.project(x, 0.4, z);
        if (!p || p.x < -40 || p.x > width + 40 || p.y < 0 || p.y > height) continue;
        const shimmer = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 1.7 + gx * 1.3 + gz * 2.1));
        ctx.strokeStyle = `rgba(220,245,250,${0.34 * shimmer})`;
        const len = Math.max(3, p.scale * 16);
        ctx.beginPath(); ctx.moveTo(p.x - len / 2, p.y); ctx.lineTo(p.x + len / 2, p.y); ctx.stroke();
      }
    }
    // Foam collars where islands meet the sea.
    ctx.strokeStyle = pal.seaFoam; ctx.globalAlpha = 0.75; ctx.lineWidth = 2.5;
    for (const island of ISLANDS) {
      ctx.beginPath();
      let started = false;
      for (let s = 0; s <= 30; s++) {
        const a = s / 30 * Math.PI * 2;
        const wobble = 0.98 + 0.14 * hashNoise(Math.floor(s / 2), island.seed, 5);
        const p = cam.project(island.x + Math.cos(a) * island.radius * 1.04 * wobble, 0.7,
          island.z + Math.sin(a) * island.radius * 1.04 * wobble);
        if (!p) { started = false; continue; }
        if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawIslands(state, cam) {
    const faces = [];
    for (const mesh of state.scenery.meshes) {
      for (const face of mesh.faces) {
        const d = depthOf(cam, face.pts[0][0], face.pts[0][1], face.pts[0][2]);
        if (d > -80) faces.push({ face, d });
      }
    }
    faces.sort((a, b) => b.d - a.d);
    for (const { face } of faces) {
      poly(ctx, cam, face.pts, terrainColour(face.midY, face.shade, state.level.storm),
        'rgba(20,50,40,0.14)');
    }
  }

  function drawForest(state, cam) {
    const trees = [];
    for (const tree of state.scenery.forest) {
      const d = depthOf(cam, tree.x, tree.y, tree.z);
      if (d > 12 && d < 1500) trees.push({ tree, d });
    }
    trees.sort((a, b) => b.d - a.d);
    for (const { tree } of trees) {
      const base = cam.project(tree.x, tree.y, tree.z);
      const tip = cam.project(tree.x, tree.y + tree.size, tree.z);
      if (!base || !tip) continue;
      const w = Math.max(1.4, base.scale * tree.size * 0.34);
      const green = state.level.storm ? 'rgb(34,74,52)' : tree.tone > 0.5 ? 'rgb(38,104,58)' : 'rgb(52,128,66)';
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y); ctx.lineTo(base.x + w, base.y); ctx.lineTo(base.x - w, base.y);
      ctx.closePath(); ctx.fillStyle = green; ctx.fill();
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y + (base.y - tip.y) * 0.38);
      ctx.lineTo(base.x + w * 1.25, base.y); ctx.lineTo(base.x - w * 1.25, base.y);
      ctx.closePath(); ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1;
    }
  }

  function drawBox(cam, x, y, z, w, h, d, wall, roof, litWindows, time) {
    const hw = w / 2, hd = d / 2;
    const corners = [
      [x - hw, y, z - hd], [x + hw, y, z - hd], [x + hw, y, z + hd], [x - hw, y, z + hd],
    ];
    const top = corners.map(([cx, , cz]) => [cx, y + h, cz]);
    // Walls (all four; depth order within a house is forgiving at this size).
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      poly(ctx, cam, [corners[i], corners[j], top[j], top[i]], i % 2 ? shade(wall, 0.82) : wall);
    }
    // Pitched roof.
    const ridge = [[x - hw, y + h + h * 0.42, z], [x + hw, y + h + h * 0.42, z]];
    poly(ctx, cam, [top[3], top[2], ridge[1], ridge[0]], roof);
    poly(ctx, cam, [top[1], top[0], ridge[0], ridge[1]], shade(roof, 0.8));
    poly(ctx, cam, [top[0], top[3], ridge[0]], wall);
    poly(ctx, cam, [top[2], top[1], ridge[1]], shade(wall, 0.9));
    if (litWindows) {
      const c = cam.project(x, y + h * 0.55, z - hd - 0.5);
      if (c && c.scale > 0.35) {
        ctx.fillStyle = `rgba(255,205,110,${0.75 + 0.25 * Math.sin(time * 3 + x)})`;
        const s = Math.max(1.6, c.scale * 2.6);
        ctx.fillRect(c.x - s * 1.6, c.y - s / 2, s, s);
        ctx.fillRect(c.x + s * 0.7, c.y - s / 2, s, s);
        ctx.fillRect(c.x - s / 2, c.y + s * 0.9, s, s);
      }
    }
  }

  function drawTownAndHarbour(state, cam) {
    const town = state.scenery.town;
    const dusk = state.level.id !== 'dawn';
    const houses = town.houses
      .map((house) => ({ house, d: depthOf(cam, house.x, house.y, house.z) }))
      .filter(({ d }) => d > 10).sort((a, b) => b.d - a.d);
    for (const { house } of houses) {
      drawBox(cam, house.x, house.y, house.z, house.w, house.h, house.d, house.wall, house.roof, dusk, state.time);
    }
    // Church spire.
    const sp = town.spire, spBase = heightAt(sp.x, sp.z);
    drawBox(cam, sp.x, spBase, sp.z, 20, 34, 26, '#e8e0cc', '#5e4a6e', dusk, state.time);
    poly(ctx, cam, [[sp.x - 9, spBase + 40, sp.z], [sp.x + 9, spBase + 40, sp.z], [sp.x, spBase + sp.h, sp.z]], '#4a3a5e');
    // Harbour cranes: legs, jib and hanging load.
    ctx.strokeStyle = state.level.storm ? '#8a4a3a' : '#c95f3c';
    for (const crane of town.cranes) {
      const baseY = 2;
      const topL = cam.project(crane.x - 9, baseY + crane.h, crane.z);
      const topR = cam.project(crane.x + 9, baseY + crane.h, crane.z);
      const footL = cam.project(crane.x - 13, baseY, crane.z);
      const footR = cam.project(crane.x + 13, baseY, crane.z);
      const jibEnd = cam.project(crane.x - 52, baseY + crane.h + 6, crane.z);
      const load = cam.project(crane.x - 44, baseY + crane.h * 0.45, crane.z);
      if (!topL || !topR || !footL || !footR || !jibEnd || !load) continue;
      ctx.lineWidth = Math.max(1.6, topL.scale * 2.4);
      ctx.beginPath();
      ctx.moveTo(footL.x, footL.y); ctx.lineTo(topL.x, topL.y);
      ctx.moveTo(footR.x, footR.y); ctx.lineTo(topR.x, topR.y);
      ctx.moveTo(topL.x, topL.y); ctx.lineTo(topR.x, topR.y);
      ctx.moveTo(topL.x, topL.y); ctx.lineTo(jibEnd.x, jibEnd.y);
      ctx.moveTo(jibEnd.x, jibEnd.y); ctx.lineTo(load.x, load.y);
      ctx.moveTo(footL.x, footL.y); ctx.lineTo(topR.x, topR.y);
      ctx.moveTo(footR.x, footR.y); ctx.lineTo(topL.x, topL.y);
      ctx.stroke();
      ctx.fillStyle = '#8a4a34';
      const cw = Math.max(2, topR.scale * 8);
      ctx.fillRect(topR.x, topR.y - cw * 0.4, cw, cw * 0.8);
      ctx.fillStyle = '#3f6e8f';
      const s = Math.max(2, load.scale * 9);
      ctx.fillRect(load.x - s / 2, load.y, s, s * 0.55);
    }
    // Lighthouse: striped tower, lamp room, rotating beam after dawn.
    const lh = town.lighthouse;
    const bands = 5;
    for (let i = 0; i < bands; i++) {
      const y0 = lh.baseY + (lh.h / bands) * i, y1 = lh.baseY + (lh.h / bands) * (i + 1);
      const r0 = 11 - i * 1.1, r1 = 11 - (i + 1) * 1.1;
      poly(ctx, cam, [
        [lh.x - r0, y0, lh.z], [lh.x + r0, y0, lh.z], [lh.x + r1, y1, lh.z], [lh.x - r1, y1, lh.z],
      ], i % 2 ? '#f2ead6' : '#c9402f');
    }
    const lamp = cam.project(lh.x, lh.baseY + lh.h + 5, lh.z);
    if (lamp) {
      const beamAngle = state.time * 0.55;
      if (dusk) {
        for (const dir of [0, Math.PI]) {
          const end = cam.project(
            lh.x + Math.sin(beamAngle + dir) * 520, lh.baseY + lh.h - 26,
            lh.z + Math.cos(beamAngle + dir) * 520);
          if (!end) continue;
          const grad = ctx.createLinearGradient(lamp.x, lamp.y, end.x, end.y);
          grad.addColorStop(0, 'rgba(255,240,180,0.5)'); grad.addColorStop(1, 'rgba(255,240,180,0)');
          ctx.beginPath();
          ctx.moveTo(lamp.x, lamp.y);
          ctx.lineTo(end.x, end.y - Math.max(6, end.scale * 26));
          ctx.lineTo(end.x, end.y + Math.max(6, end.scale * 26));
          ctx.closePath(); ctx.fillStyle = grad; ctx.fill();
        }
      }
      const glow = ctx.createRadialGradient(lamp.x, lamp.y, 0, lamp.x, lamp.y, Math.max(12, lamp.scale * 30));
      glow.addColorStop(0, 'rgba(255,246,200,0.95)'); glow.addColorStop(1, 'rgba(255,246,200,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(lamp.x, lamp.y, Math.max(12, lamp.scale * 30), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2c3440';
      const s = Math.max(3, lamp.scale * 8);
      ctx.fillRect(lamp.x - s / 2, lamp.y - s * 0.9, s, s * 0.5);
    }
    // Wind turbines with turning blades.
    for (const turbine of town.turbines) {
      const base = cam.project(turbine.x, turbine.baseY, turbine.z);
      const hub = cam.project(turbine.x, turbine.baseY + turbine.h, turbine.z);
      if (!base || !hub) continue;
      ctx.strokeStyle = '#e8ecf0'; ctx.lineWidth = Math.max(1.6, hub.scale * 2.6);
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(hub.x, hub.y); ctx.stroke();
      const bladeLen = Math.max(6, hub.scale * 30);
      const spin = state.time * 1.5 + turbine.phase;
      ctx.lineWidth = Math.max(1.4, hub.scale * 2);
      for (let i = 0; i < 3; i++) {
        const a = spin + i * Math.PI * 2 / 3;
        ctx.beginPath(); ctx.moveTo(hub.x, hub.y);
        ctx.lineTo(hub.x + Math.cos(a) * bladeLen, hub.y + Math.sin(a) * bladeLen);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(hub.x, hub.y, Math.max(1.8, hub.scale * 2.4), 0, Math.PI * 2);
      ctx.fillStyle = '#f4f6f8'; ctx.fill();
    }
  }

  function drawRunway(state, cam) {
    const sin = Math.sin(RUNWAY.heading), cos = Math.cos(RUNWAY.heading);
    const corner = (along, across, y) => [
      RUNWAY.x + sin * along + cos * across, y,
      RUNWAY.z + cos * along - sin * across,
    ];
    const L = RUNWAY.length / 2, W = RUNWAY.width / 2, y = RUNWAY.elevation;
    // Causeway base and asphalt strip.
    poly(ctx, cam, [corner(-L - 26, -W - 16, 1), corner(L + 26, -W - 16, 1), corner(L + 26, W + 16, 1), corner(-L - 26, W + 16, 1)], '#8a8f8c');
    poly(ctx, cam, [corner(-L, -W, y), corner(L, -W, y), corner(L, W, y), corner(-L, W, y)], '#33383f');
    poly(ctx, cam, [corner(-L, -W, y + 0.2), corner(L, -W, y + 0.2), corner(L, -W + 1.6, y + 0.2), corner(-L, -W + 1.6, y + 0.2)], '#f4f6f8');
    poly(ctx, cam, [corner(-L, W - 1.6, y + 0.2), corner(L, W - 1.6, y + 0.2), corner(L, W, y + 0.2), corner(-L, W, y + 0.2)], '#f4f6f8');
    // Centreline dashes and threshold piano keys.
    for (let a = -L + 18; a < L - 10; a += 26) {
      poly(ctx, cam, [corner(a, -0.9, y + 0.25), corner(a + 13, -0.9, y + 0.25), corner(a + 13, 0.9, y + 0.25), corner(a, 0.9, y + 0.25)], '#ffd76e');
    }
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      poly(ctx, cam, [corner(-L + 4, i * 4 - 1.1, y + 0.25), corner(-L + 20, i * 4 - 1.1, y + 0.25),
        corner(-L + 20, i * 4 + 1.1, y + 0.25), corner(-L + 4, i * 4 + 1.1, y + 0.25)], '#ffffff');
    }
    // Edge lights, PAPI boxes and a windsock.
    for (let a = -L; a <= L; a += 30) {
      for (const side of [-1, 1]) {
        const p = cam.project(...corner(a, side * (W + 2.5), y + 1.2));
        if (!p) continue;
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(5, p.scale * 7));
        glow.addColorStop(0, 'rgba(255,220,140,0.95)'); glow.addColorStop(1, 'rgba(255,220,140,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(5, p.scale * 7), 0, Math.PI * 2); ctx.fill();
      }
    }
    const sockBase = corner(-L + 34, W + 18, y);
    const poleTop = cam.project(sockBase[0], y + 17, sockBase[2]);
    const poleFoot = cam.project(sockBase[0], y, sockBase[2]);
    if (poleTop && poleFoot) {
      ctx.strokeStyle = '#dfe6ec'; ctx.lineWidth = Math.max(1.4, poleTop.scale * 1.4);
      ctx.beginPath(); ctx.moveTo(poleFoot.x, poleFoot.y); ctx.lineTo(poleTop.x, poleTop.y); ctx.stroke();
      const windDir = state.wind.direction;
      const sockEnd = cam.project(sockBase[0] + Math.sin(windDir) * 13, y + 15.4, sockBase[2] + Math.cos(windDir) * 13);
      if (sockEnd) {
        ctx.strokeStyle = '#f08a2e'; ctx.lineWidth = Math.max(2.4, poleTop.scale * 3);
        ctx.beginPath(); ctx.moveTo(poleTop.x, poleTop.y); ctx.lineTo(sockEnd.x, sockEnd.y); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.4, poleTop.scale * 1.6);
        ctx.beginPath();
        ctx.moveTo((poleTop.x + sockEnd.x) / 2, (poleTop.y + sockEnd.y) / 2);
        ctx.lineTo(sockEnd.x, sockEnd.y); ctx.stroke();
      }
    }
    // Hangar + fuel drums beside the strip.
    const hangar = corner(L - 40, W + 34, y);
    drawBox(cam, hangar[0], y, hangar[2], 52, 17, 38, '#7a8a94', '#4a5e6e', state.level.id !== 'dawn', state.time);
  }

  function drawBoats(state, cam) {
    for (const boat of state.scenery.boats) {
      const p = cam.project(boat.x, 1, boat.z);
      if (!p || p.depth > 2400) continue;
      const s = Math.max(0.5, p.scale * boat.size * 0.5);
      const bob = Math.sin(state.time * 1.4 + boat.x * 0.05) * s * 0.06;
      ctx.save(); ctx.translate(p.x, p.y + bob);
      ctx.beginPath(); // hull
      ctx.moveTo(-s, 0); ctx.lineTo(s, 0); ctx.lineTo(s * 0.72, s * 0.34); ctx.lineTo(-s * 0.72, s * 0.34);
      ctx.closePath(); ctx.fillStyle = boat.hull; ctx.fill();
      if (boat.sail) {
        ctx.beginPath();
        ctx.moveTo(0, -s * 1.7); ctx.lineTo(0, 0); ctx.lineTo(s * 0.85, 0);
        ctx.closePath(); ctx.fillStyle = 'rgba(248,246,238,0.96)'; ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, -s * 1.45); ctx.lineTo(0, 0); ctx.lineTo(-s * 0.6, 0);
        ctx.closePath(); ctx.fillStyle = 'rgba(232,226,210,0.92)'; ctx.fill();
      } else {
        ctx.fillStyle = '#eef2f4'; ctx.fillRect(-s * 0.3, -s * 0.42, s * 0.6, s * 0.42);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillRect(-s * 1.9, s * 0.3, s * 1.1, Math.max(1, s * 0.07));
      }
      ctx.restore();
    }
  }

  function drawRings(state, cam) {
    const rings = state.course.rings
      .map((ring) => ({ ring, d: depthOf(cam, ring.x, ring.y, ring.z) }))
      .filter(({ d }) => d > 6).sort((a, b) => b.d - a.d);
    for (const { ring } of rings) {
      const active = ring.index === state.course.nextIndex;
      const upcoming = ring.index > state.course.nextIndex;
      const rx = Math.cos(ring.heading), rz = -Math.sin(ring.heading);
      const pts = [];
      for (let s = 0; s <= 36; s++) {
        const a = s / 36 * Math.PI * 2;
        const p = cam.project(
          ring.x + rx * Math.cos(a) * ring.radius,
          ring.y + Math.sin(a) * ring.radius,
          ring.z + rz * Math.cos(a) * ring.radius);
        if (!p) { pts.length = 0; break; }
        pts.push(p);
      }
      if (!pts.length) continue;
      const centre = cam.project(ring.x, ring.y, ring.z);
      const pulse = active ? 1 + Math.sin(state.time * 4.2) * 0.16 : 1;
      const lineW = Math.max(2, (centre ? centre.scale : 1) * 2.6 * pulse);
      const colour = ring.taken ? 'rgba(120,230,160,0.35)'
        : active ? '#ffd23e' : upcoming ? 'rgba(110,220,245,0.75)' : 'rgba(160,170,180,0.4)';
      if (active && centre) {
        const glow = ctx.createRadialGradient(centre.x, centre.y, 0, centre.x, centre.y, Math.max(30, centre.scale * ring.radius * 1.7));
        glow.addColorStop(0, 'rgba(255,210,62,0.20)'); glow.addColorStop(1, 'rgba(255,210,62,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(centre.x, centre.y, Math.max(30, centre.scale * ring.radius * 1.7), 0, Math.PI * 2); ctx.fill();
        // Beacon pillar so the next ring reads from anywhere.
        const top = cam.project(ring.x, ring.y + 190, ring.z);
        const bottom = cam.project(ring.x, Math.max(0, ring.y - 190), ring.z);
        if (top && bottom) {
          ctx.strokeStyle = 'rgba(255,210,62,0.28)'; ctx.lineWidth = Math.max(2, centre.scale * 3);
          ctx.setLineDash([10, 12]);
          ctx.beginPath(); ctx.moveTo(bottom.x, bottom.y); ctx.lineTo(top.x, top.y); ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.strokeStyle = colour; ctx.lineWidth = lineW; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = Math.max(1, lineW * 0.36); ctx.stroke();
      // Chevrons on the active ring + its number.
      if (active && centre) {
        ctx.fillStyle = '#ffd23e';
        ctx.font = `bold ${Math.max(11, Math.min(30, centre.scale * 13))}px Arial`;
        ctx.textAlign = 'center';
        ctx.fillText(String(ring.index + 1), centre.x, centre.y - Math.max(14, centre.scale * ring.radius) - 8);
      }
      if (ring.flash > 0 && centre) {
        ctx.beginPath();
        ctx.arc(centre.x, centre.y, centre.scale * ring.radius * (1.6 - ring.flash * 0.6), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(160,255,190,${ring.flash * 0.8})`; ctx.lineWidth = 4; ctx.stroke();
      }
    }
  }

  function drawClouds(state, cam) {
    const pal = state.level.palette;
    const clouds = state.weather.clouds
      .map((cloud) => ({ cloud, d: depthOf(cam, cloud.x, cloud.y, cloud.z) }))
      .filter(({ d }) => d > 60).sort((a, b) => b.d - a.d);
    for (const { cloud } of clouds) {
      const centre = cam.project(cloud.x, cloud.y, cloud.z);
      if (!centre || centre.x < -500 || centre.x > width + 500) continue;
      const size = centre.scale * cloud.size;
      if (size < 8) continue;
      ctx.globalAlpha = 0.82;
      for (let i = 0; i < cloud.puffs; i++) {
        const ox = (hashNoise(i, cloud.seed, 3) - 0.5) * size * 1.15;
        const oy = (hashNoise(i, cloud.seed, 6) - 0.5) * size * 0.34;
        const r = size * (0.2 + hashNoise(i, cloud.seed, 9) * 0.22);
        ctx.beginPath(); ctx.ellipse(centre.x + ox, centre.y + oy + r * 0.22, r, r * 0.52, 0, 0, Math.PI * 2);
        ctx.fillStyle = pal.cloudShade; ctx.fill();
        ctx.beginPath(); ctx.ellipse(centre.x + ox, centre.y + oy, r, r * 0.55, 0, 0, Math.PI * 2);
        ctx.fillStyle = pal.cloud; ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawTrafficAndGulls(state, cam) {
    for (const p of state.traffic.planes) {
      const projected = cam.project(p.x, p.y, p.z);
      if (!projected || projected.depth > 2600) continue;
      drawTrafficPlane(ctx, projected, p.colour, p.bank, wrapAngle(p.heading - state.plane.heading));
      // Strobe.
      if (Math.sin(state.time * 6 + p.phase * 9) > 0.86) {
        ctx.beginPath(); ctx.arc(projected.x, projected.y, Math.max(2.4, projected.scale * 4), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill();
      }
    }
    ctx.strokeStyle = 'rgba(250,250,246,0.92)'; ctx.lineWidth = 2;
    for (const flock of state.traffic.gullFlocks) {
      for (let i = 0; i < flock.count; i++) {
        const a = state.time * 0.24 + flock.phase + i * 0.55;
        const x = flock.cx + Math.cos(a) * (flock.radius + i * 5);
        const z = flock.cz + Math.sin(a) * (flock.radius + i * 5);
        const y = flock.cy + Math.sin(state.time * 0.9 + i * 1.7) * 7;
        const p = cam.project(x, y, z);
        if (!p || p.depth > 1500) continue;
        const s = Math.max(2.2, p.scale * 1.7);
        const flap = Math.sin(state.time * 7 + i * 2.3) * s * 0.55;
        ctx.beginPath();
        ctx.moveTo(p.x - s, p.y - flap);
        ctx.quadraticCurveTo(p.x, p.y + s * 0.32, p.x + s, p.y - flap);
        ctx.stroke();
      }
    }
  }

  function drawParticles(state, cam) {
    const confettiColours = ['#ffd23e', '#6ee2f5', '#ff8ab0', '#9bf29b', '#ffffff'];
    for (const p of state.particles.pool) {
      const projected = cam.project(p.x, p.y, p.z);
      if (!projected) continue;
      const lifeFrac = p.life / p.maxLife;
      const r = Math.max(1, projected.scale * p.size * (p.kind === 'exhaust' || p.kind === 'smoke' ? 1 + lifeFrac * 2.4 : 1));
      if (p.kind === 'exhaust') ctx.fillStyle = `rgba(235,238,240,${0.34 * (1 - lifeFrac)})`;
      else if (p.kind === 'flame') ctx.fillStyle = `rgba(255,${150 + (1 - lifeFrac) * 80 | 0},60,${0.8 * (1 - lifeFrac)})`;
      else if (p.kind === 'vapour') ctx.fillStyle = `rgba(255,255,255,${0.4 * (1 - lifeFrac)})`;
      else if (p.kind === 'confetti') ctx.fillStyle = confettiColours[p.hue || 0];
      else if (p.kind === 'spray') ctx.fillStyle = `rgba(220,245,250,${0.75 * (1 - lifeFrac)})`;
      else ctx.fillStyle = `rgba(210,214,218,${0.55 * (1 - lifeFrac)})`;
      ctx.beginPath(); ctx.arc(projected.x, projected.y, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawRainAndFlash(state) {
    if (state.level.rain) {
      ctx.strokeStyle = 'rgba(205,225,240,0.5)'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      const slant = state.wind.x * 1.6;
      for (let i = 0; i < 240; i++) {
        const x = (hashNoise(i, 11, 4) * (width + 200) + state.time * slant * 60) % (width + 200) - 100;
        const y = (hashNoise(i, 17, 4) * height + state.time * 780 * (0.7 + hashNoise(i, 19, 4) * 0.6)) % height;
        ctx.moveTo(x, y); ctx.lineTo(x + slant * 0.55, y + 17);
      }
      ctx.stroke();
    }
    if (state.weather.flash > 0) {
      ctx.fillStyle = `rgba(230,240,255,${state.weather.flash * 0.38})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  function draw(state, screen, best) {
    frame += 1;
    const cam = createCamera(state.plane, width, height, state.cameraMode);
    drawSky(state, cam);
    drawClouds(state, cam);
    drawOcean(state, cam);
    drawIslands(state, cam);
    drawForest(state, cam);
    drawTownAndHarbour(state, cam);
    drawRunway(state, cam);
    drawBoats(state, cam);
    drawRings(state, cam);
    drawTrafficAndGulls(state, cam);
    drawParticles(state, cam);
    drawPlayerPlane(ctx, state.plane, width, height, state.time, state.cameraMode);
    drawRainAndFlash(state);
    // Vignette to seat the scene.
    const vig = ctx.createRadialGradient(width / 2, height / 2, height * 0.42, width / 2, height / 2, width * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(8,16,26,0.34)');
    ctx.fillStyle = vig; ctx.fillRect(0, 0, width, height);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHUD(ctx, state, width, height, best);
    drawOverlay(ctx, state, screen, width, height, best);
  }

  return { draw, resize, get size() { return { width, height }; } };
}

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * factor) | 0;
  const g = Math.min(255, ((n >> 8) & 255) * factor) | 0;
  const b = Math.min(255, (n & 255) * factor) | 0;
  return `rgb(${r},${g},${b})`;
}
