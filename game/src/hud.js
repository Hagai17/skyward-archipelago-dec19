// Heads-up display and cockpit instruments: compass strip, altitude and
// speed tapes, circular minimap of the archipelago, objective guidance,
// warnings, and the lit six-gauge instrument panel along the bottom —
// airspeed, artificial horizon, altimeter, heading gyro, throttle/RPM and
// fuel/G. Overlays cover title, pause, help, landing results and crashes.
import { GAME_TITLE, GAME_SUBTITLE, LEVELS } from './config.js';
import { headingDegrees, compassPoint, clamp } from './flight-model.js';
import { ISLANDS, RUNWAY, heightAt } from './terrain.js';

const PANEL = 'rgba(10,22,34,0.78)';
const EDGE = 'rgba(140,220,245,0.55)';
const AMBER = '#ffd76e', CYAN = '#9fe8ff', GREEN = '#9bf29b', RED = '#ff7a6e';

function panel(ctx, x, y, w, h, r = 10) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PANEL; ctx.fill();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 1.4; ctx.stroke();
}
function text(ctx, str, x, y, size, colour, align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px "Arial Narrow", Arial, sans-serif`;
  ctx.textAlign = align; ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}
function shadowText(ctx, str, x, y, size, colour, align = 'center') {
  ctx.font = `bold ${size}px "Arial Narrow", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = 'rgba(6,14,24,0.72)';
  ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

export function drawHUD(ctx, state, width, height, best) {
  const plane = state.plane;
  drawScorePanel(ctx, state, best);
  drawCompass(ctx, state, width);
  drawMinimap(ctx, state, width);
  drawTapes(ctx, state, width, height);
  drawObjective(ctx, state, width, height);
  drawWarnings(ctx, state, width, height);
  drawMessages(ctx, state, width, height);
  drawInstrumentPanel(ctx, state, width, height);
  if (plane.onGround) {
    shadowText(ctx, 'ON THE STRIP — throttle up + ↑ to take off again, B to brake', width / 2, height * 0.72, 17, AMBER);
  }
}

function drawScorePanel(ctx, state, best) {
  panel(ctx, 14, 14, 252, 134);
  text(ctx, state.level.short.toUpperCase(), 28, 40, 17, CYAN);
  text(ctx, `SCORE ${state.score.toLocaleString('en-US')}`, 28, 68, 27, '#ffffff');
  text(ctx, `BEST ${Math.max(best, state.score).toLocaleString('en-US')}   TIME ${formatTime(state.time)} / PAR ${formatTime(state.level.parSeconds)}`, 28, 90, 14, '#c8dcea', 'left', 'normal');
  // Ring progress pips.
  const rings = state.course.rings;
  rings.forEach((ring, i) => {
    const x = 34 + i * 19, y = 110;
    ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.strokeStyle = ring.taken ? GREEN : i === state.course.nextIndex ? AMBER : 'rgba(160,200,220,0.6)';
    ctx.lineWidth = 3; ctx.stroke();
    if (ring.taken) { ctx.fillStyle = GREEN; ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); }
  });
  if (state.course.combo > 1) {
    text(ctx, `COMBO ×${state.course.combo}`, 28, 132, 15, AMBER);
    ctx.fillStyle = 'rgba(255,215,110,0.85)';
    ctx.fillRect(118, 124, 110 * clamp(state.course.comboClock / 16, 0, 1), 6);
  }
}

function drawCompass(ctx, state, width) {
  const w = Math.min(460, width * 0.4), x = width / 2 - w / 2, y = 14;
  panel(ctx, x, y, w, 52);
  const heading = headingDegrees(state.plane.heading);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, 44, 8); ctx.clip();
  for (let d = -75; d <= 75; d += 5) {
    const deg = ((Math.round((heading + d) / 5) * 5) % 360 + 360) % 360;
    const rel = ((deg - heading + 540) % 360) - 180;
    const tx = width / 2 + rel * (w / 150);
    if (deg % 45 === 0) {
      text(ctx, compassPoint(deg), tx, y + 26, 18, deg === 0 ? RED : '#ffffff', 'center');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(tx - 1, y + 32, 2, 10);
    } else if (deg % 30 === 0) {
      text(ctx, String(deg / 10).padStart(2, '0'), tx, y + 24, 12, '#b8d4e8', 'center', 'normal');
      ctx.fillStyle = 'rgba(200,225,245,0.8)'; ctx.fillRect(tx - 1, y + 32, 2, 8);
    } else {
      ctx.fillStyle = 'rgba(180,210,230,0.55)'; ctx.fillRect(tx - 0.5, y + 36, 1, 6);
    }
  }
  // Objective diamond on the strip.
  if (state.guidance) {
    const relDeg = state.guidance.relative * 180 / Math.PI;
    if (Math.abs(relDeg) < 74) {
      const tx = width / 2 + relDeg * (w / 150);
      ctx.beginPath();
      ctx.moveTo(tx, y + 40); ctx.lineTo(tx + 7, y + 47); ctx.lineTo(tx, y + 54); ctx.lineTo(tx - 7, y + 47);
      ctx.closePath(); ctx.fillStyle = AMBER; ctx.fill();
    }
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(width / 2 - 9, y + 2); ctx.lineTo(width / 2 + 9, y + 2); ctx.lineTo(width / 2, y + 14);
  ctx.closePath(); ctx.fillStyle = AMBER; ctx.fill();
  shadowText(ctx, `${String(Math.round(heading)).padStart(3, '0')}° ${compassPoint(heading)}`, width / 2, y + 80, 16, '#ffffff');
}

function drawMinimap(ctx, state, width) {
  const r = 56, cx = width - r - 18, cy = r + 16;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(16,52,78,0.82)'; ctx.fill();
  ctx.strokeStyle = EDGE; ctx.lineWidth = 2; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, Math.PI * 2); ctx.clip();
  const scale = (r * 2) / 2300;
  const map = (x, z) => [cx + (x - 10) * scale, cy - (z - 300) * scale];
  for (const island of ISLANDS) {
    const [ix, iy] = map(island.x, island.z);
    ctx.beginPath(); ctx.arc(ix, iy, island.radius * scale, 0, Math.PI * 2);
    ctx.fillStyle = island.height > 120 ? '#7a9a72' : '#5e9a68'; ctx.fill();
    ctx.strokeStyle = 'rgba(230,220,170,0.8)'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  // Runway.
  const [rx, ry] = map(RUNWAY.x, RUNWAY.z);
  ctx.save(); ctx.translate(rx, ry); ctx.rotate(-RUNWAY.heading);
  ctx.fillStyle = '#e8ecf0'; ctx.fillRect(-2, -RUNWAY.length * scale / 2, 4, RUNWAY.length * scale);
  ctx.restore();
  // Rings and traffic.
  for (const ring of state.course.rings) {
    const [x, y] = map(ring.x, ring.z);
    ctx.beginPath(); ctx.arc(x, y, ring.index === state.course.nextIndex ? 5 : 3.4, 0, Math.PI * 2);
    ctx.fillStyle = ring.taken ? GREEN : ring.index === state.course.nextIndex ? AMBER : CYAN;
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,178,217,0.95)';
  for (const p of state.traffic.planes) {
    const [x, y] = map(p.x, p.z);
    ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  // Player arrow.
  const [px, py] = map(state.plane.x, state.plane.z);
  ctx.save(); ctx.translate(px, py); ctx.rotate(state.plane.heading);
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.strokeStyle = '#12303f'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.restore();
  ctx.restore();
  text(ctx, 'N', cx, cy - r + 16, 15, '#ffffff', 'center');
  const windDeg = Math.round(headingDegrees(state.wind.direction));
  text(ctx, `WIND ${String(windDeg).padStart(3, '0')}° ${Math.round(state.wind.strength * 1.94)}kt`, cx, cy + r + 20, 14, CYAN, 'center');
}

function drawTapes(ctx, state, width, height) {
  const plane = state.plane;
  const tapeH = Math.min(176, height * 0.38), cy = height * 0.50;
  // Altitude tape (left), metres + feet.
  panel(ctx, 14, cy - tapeH / 2, 86, tapeH);
  text(ctx, 'ALT m', 57, cy - tapeH / 2 + 22, 13, CYAN, 'center');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(18, cy - tapeH / 2 + 28, 78, tapeH - 56, 6); ctx.clip();
  for (let a = Math.floor((plane.y - 90) / 20) * 20; a < plane.y + 100; a += 20) {
    const y = cy - (a - plane.y) * 1.15;
    ctx.fillStyle = 'rgba(200,230,248,0.85)'; ctx.fillRect(76, y - 1, 16, 2);
    text(ctx, String(a), 70, y + 5, 13, '#dceefc', 'right', 'normal');
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(100, cy - 12); ctx.lineTo(100, cy + 12); ctx.lineTo(88, cy);
  ctx.closePath(); ctx.fillStyle = AMBER; ctx.fill();
  panel(ctx, 20, cy + tapeH / 2 - 40, 74, 30, 6);
  text(ctx, `${Math.round(plane.y)} m`, 57, cy + tapeH / 2 - 19, 17, '#ffffff', 'center');
  // Vertical speed arrow.
  const vs = plane.verticalSpeed;
  text(ctx, `${vs >= 0 ? '▲' : '▼'} ${Math.abs(vs).toFixed(1)} m/s`, 57, cy + tapeH / 2 + 18, 13, vs < -8 ? RED : GREEN, 'center');

  // Speed tape (right), knots.
  const knots = plane.speed * 1.94384;
  panel(ctx, width - 100, cy - tapeH / 2, 86, tapeH);
  text(ctx, 'IAS kt', width - 57, cy - tapeH / 2 + 22, 13, CYAN, 'center');
  ctx.save();
  ctx.beginPath(); ctx.roundRect(width - 96, cy - tapeH / 2 + 28, 78, tapeH - 56, 6); ctx.clip();
  for (let a = Math.floor((knots - 55) / 10) * 10; a < knots + 60; a += 10) {
    const y = cy - (a - knots) * 1.9;
    ctx.fillStyle = a < 64 ? RED : 'rgba(200,230,248,0.85)';
    ctx.fillRect(width - 92, y - 1, 16, 2);
    text(ctx, String(a), width - 44, y + 5, 13, a < 64 ? RED : '#dceefc', 'left', 'normal');
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(width - 100, cy - 12); ctx.lineTo(width - 100, cy + 12); ctx.lineTo(width - 88, cy);
  ctx.closePath(); ctx.fillStyle = AMBER; ctx.fill();
  panel(ctx, width - 94, cy + tapeH / 2 - 40, 74, 30, 6);
  text(ctx, `${Math.round(knots)} kt`, width - 57, cy + tapeH / 2 - 19, 17, plane.stalled ? RED : '#ffffff', 'center');
  text(ctx, `${Math.round(plane.speed * 3.6)} km/h`, width - 57, cy + tapeH / 2 + 18, 13, CYAN, 'center');
}

function drawObjective(ctx, state, width, height) {
  const g = state.guidance;
  if (!g) return;
  const w = 330, x = width / 2 - w / 2, y = 118;
  panel(ctx, x, y, w, 40, 20);
  // Guidance arrow rotates toward the objective.
  ctx.save();
  ctx.translate(x + 30, y + 20);
  ctx.rotate(g.relative);
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(8, 9); ctx.lineTo(0, 4); ctx.lineTo(-8, 9);
  ctx.closePath(); ctx.fillStyle = AMBER; ctx.fill();
  ctx.restore();
  const dist = g.distance >= 1000 ? `${(g.distance / 1000).toFixed(2)} km` : `${Math.round(g.distance)} m`;
  const dAlt = Math.round(g.y - state.plane.y);
  text(ctx, `${g.label}   ${dist}   ${dAlt >= 0 ? '▲' : '▼'} ${Math.abs(dAlt)} m`, x + 52, y + 27, 19, '#ffffff');
  // Glide-slope + alignment when the objective is the runway.
  if (state.course.nextIndex >= state.course.rings.length && state.approach) {
    const ap = state.approach;
    const gx = 132, gy = height - 128;
    panel(ctx, gx - 14, gy - 64, 300, 92, 10);
    text(ctx, 'APPROACH — STRIP 09', gx + 136, gy - 38, 15, CYAN, 'center');
    const glide = clamp(ap.glideError / 60, -1, 1);
    ctx.fillStyle = 'rgba(160,200,220,0.35)'; ctx.fillRect(gx, gy - 26, 140, 8);
    ctx.fillStyle = Math.abs(ap.glideError) < 14 ? GREEN : AMBER;
    ctx.fillRect(gx + 70 + glide * 64 - 5, gy - 30, 10, 16);
    text(ctx, Math.abs(ap.glideError) < 14 ? 'ON GLIDE' : ap.glideError > 0 ? 'HIGH' : 'LOW', gx + 70, gy + 4, 14,
      Math.abs(ap.glideError) < 14 ? GREEN : AMBER, 'center');
    const align = clamp(ap.across / 90, -1, 1);
    ctx.fillStyle = 'rgba(160,200,220,0.35)'; ctx.fillRect(gx + 160, gy - 26, 124, 8);
    ctx.fillStyle = ap.aligned ? GREEN : AMBER;
    ctx.fillRect(gx + 222 + align * 56 - 5, gy - 30, 10, 16);
    text(ctx, ap.aligned ? 'ALIGNED' : ap.across > 0 ? 'LEFT' : 'RIGHT', gx + 222, gy + 4, 14,
      ap.aligned ? GREEN : AMBER, 'center');
  }
}

function drawWarnings(ctx, state, width, height) {
  const plane = state.plane;
  const warnings = [];
  if (plane.stalled) warnings.push(['STALL', RED]);
  const aheadX = plane.x + Math.sin(plane.heading) * 260;
  const aheadZ = plane.z + Math.cos(plane.heading) * 260;
  if (!plane.onGround && plane.y - heightAt(aheadX, aheadZ) < 26 && plane.y < 240) warnings.push(['TERRAIN', RED]);
  if (state.nearest.distance < 130) warnings.push(['TRAFFIC', AMBER]);
  if (plane.fuel < 0.14) warnings.push(['LOW FUEL', AMBER]);
  if (plane.y < 26 && plane.speed > 72 && !plane.onGround && heightAt(plane.x, plane.z) < 3) warnings.push(['LOW PASS +75', CYAN]);
  warnings.slice(0, 3).forEach(([label, colour], i) => {
    if (label === 'STALL' && Math.sin(state.time * 9) < -0.25) return;
    const w = 190, x = width / 2 - w / 2, y = 168 + i * 40;
    ctx.beginPath(); ctx.roundRect(x, y, w, 34, 8);
    ctx.fillStyle = 'rgba(40,10,10,0.72)'; ctx.fill();
    ctx.strokeStyle = colour; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, `⚠ ${label}`, width / 2, y + 24, 19, colour, 'center');
  });
}

function drawMessages(ctx, state, width, height) {
  state.messages.forEach((m, i) => {
    const alpha = clamp(Math.min(m.t / 0.3, (m.max - m.t) / 0.5), 0, 1);
    ctx.globalAlpha = alpha;
    const y = 86 + i * 50;
    shadowText(ctx, m.text, width / 2, y, 27, m.colour);
    if (m.sub) shadowText(ctx, m.sub, width / 2, y + 24, 15, '#eaf4fc');
    ctx.globalAlpha = 1;
  });
  state.popups.forEach((p) => {
    const alpha = clamp(1 - p.t / p.max, 0, 1);
    ctx.globalAlpha = alpha;
    shadowText(ctx, p.text, width * 0.72, height * 0.32 - p.t * 44 - p.drift, 22, p.colour);
    ctx.globalAlpha = 1;
  });
}

function gauge(ctx, cx, cy, r, label, value, drawFace) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.2, cx, cy, r);
  grad.addColorStop(0, '#2c4256'); grad.addColorStop(1, '#101e2c');
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,120,0.85)'; ctx.lineWidth = 2.4; ctx.stroke();
  drawFace();
  text(ctx, label, cx, cy + r - 3, Math.max(9, r * 0.27), '#ffd9a0', 'center');
  if (value) text(ctx, value, cx, cy + r * 0.34, Math.max(12, r * 0.40), '#ffffff', 'center');
}
function needle(ctx, cx, cy, r, angle, colour = '#ffd76e') {
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(angle) * r * 0.18, cy - Math.sin(angle) * r * 0.18);
  ctx.lineTo(cx + Math.cos(angle) * r * 0.78, cy + Math.sin(angle) * r * 0.78);
  ctx.strokeStyle = colour; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 4.4, 0, Math.PI * 2);
  ctx.fillStyle = '#e8ecf0'; ctx.fill();
}
function ticks(ctx, cx, cy, r, count, from, to, colour = 'rgba(230,242,250,0.9)') {
  ctx.strokeStyle = colour; ctx.lineWidth = 2;
  for (let i = 0; i <= count; i++) {
    const a = from + (to - from) * i / count;
    const long = i % 2 === 0;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * (long ? 0.72 : 0.8), cy + Math.sin(a) * r * (long ? 0.72 : 0.8));
    ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92);
    ctx.stroke();
  }
}

function drawInstrumentPanel(ctx, state, width, height) {
  const plane = state.plane;
  const panelH = clamp(height * 0.185, 78, 118);
  const y = height - panelH;
  const grad = ctx.createLinearGradient(0, y, 0, height);
  grad.addColorStop(0, 'rgba(18,32,46,0.94)'); grad.addColorStop(1, 'rgba(8,16,26,0.97)');
  ctx.fillStyle = grad; ctx.fillRect(0, y, width, panelH);
  ctx.fillStyle = 'rgba(255,205,120,0.75)'; ctx.fillRect(0, y, width, 2.4);
  // Rivets + panel label.
  ctx.fillStyle = 'rgba(220,232,242,0.55)';
  for (let x = 18; x < width; x += 64) { ctx.beginPath(); ctx.arc(x, y + 10, 2.6, 0, Math.PI * 2); ctx.fill(); }
  text(ctx, 'KESTREL SKY·09', 20, y + panelH - 12, 13, '#8fb8cc', 'left', 'normal');
  text(ctx, 'C camera · P pause · H help · M sound', width - 20, y + panelH - 12, 13, '#8fb8cc', 'right', 'normal');

  const r = panelH * 0.40, cy = y + panelH * 0.5;
  const centres = [0.30, 0.395, 0.49, 0.585, 0.68, 0.775].map((f) => width * f);
  const knots = plane.speed * 1.94384;
  // 1 Airspeed.
  gauge(ctx, centres[0], cy, r, 'AIRSPEED kt', String(Math.round(knots)), () => {
    ticks(ctx, centres[0], cy, r, 10, Math.PI * 0.75, Math.PI * 2.25);
    ctx.beginPath(); ctx.arc(centres[0], cy, r * 0.86, Math.PI * 0.75, Math.PI * 0.75 + (64 / 220) * Math.PI * 1.5);
    ctx.strokeStyle = RED; ctx.lineWidth = 4; ctx.stroke();
    needle(ctx, centres[0], cy, r, Math.PI * 0.75 + clamp(knots / 220, 0, 1) * Math.PI * 1.5);
  });
  // 2 Artificial horizon.
  gauge(ctx, centres[1], cy, r, 'HORIZON', '', () => {
    ctx.save();
    ctx.beginPath(); ctx.arc(centres[1], cy, r * 0.9, 0, Math.PI * 2); ctx.clip();
    ctx.translate(centres[1], cy); ctx.rotate(-plane.roll);
    const pitchPx = clamp(plane.pitch, -0.6, 0.6) * r * 1.15;
    ctx.fillStyle = '#4a90c4'; ctx.fillRect(-r, -r + pitchPx, r * 2, r - pitchPx);
    ctx.fillStyle = '#8a6a44'; ctx.fillRect(-r, pitchPx, r * 2, r);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-r, pitchPx - 1.4, r * 2, 2.8);
    ctx.restore();
    ctx.strokeStyle = AMBER; ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(centres[1] - r * 0.55, cy); ctx.lineTo(centres[1] - r * 0.18, cy);
    ctx.lineTo(centres[1], cy + r * 0.14); ctx.lineTo(centres[1] + r * 0.18, cy);
    ctx.lineTo(centres[1] + r * 0.55, cy); ctx.stroke();
  });
  // 3 Altimeter.
  gauge(ctx, centres[2], cy, r, 'ALTIMETER m', String(Math.round(plane.y)), () => {
    ticks(ctx, centres[2], cy, r, 10, -Math.PI / 2, Math.PI * 1.5);
    needle(ctx, centres[2], cy, r, -Math.PI / 2 + (plane.y % 100) / 100 * Math.PI * 2);
    needle(ctx, centres[2], cy, r * 0.62, -Math.PI / 2 + (plane.y % 1000) / 1000 * Math.PI * 2, CYAN);
  });
  // 4 Heading gyro.
  gauge(ctx, centres[3], cy, r, 'HEADING', `${String(Math.round(headingDegrees(plane.heading))).padStart(3, '0')}°`, () => {
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 4 - plane.heading;
      text(ctx, ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][i],
        centres[3] + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7 + 5, 12,
        i === 0 ? RED : '#dceefc', 'center');
    }
    ctx.beginPath();
    ctx.moveTo(centres[3], cy - r * 0.92); ctx.lineTo(centres[3] - 6, cy - r * 0.72); ctx.lineTo(centres[3] + 6, cy - r * 0.72);
    ctx.closePath(); ctx.fillStyle = AMBER; ctx.fill();
  });
  // 5 Throttle + RPM.
  gauge(ctx, centres[4], cy, r, 'THROTTLE', `${Math.round(plane.throttle * 100)}%`, () => {
    ticks(ctx, centres[4], cy, r, 8, Math.PI * 0.8, Math.PI * 2.2);
    needle(ctx, centres[4], cy, r, Math.PI * 0.8 + plane.throttle * Math.PI * 1.4, GREEN);
    text(ctx, `${Math.round(620 + plane.throttle * 1780)} rpm`, centres[4], cy - r * 0.34, 11, CYAN, 'center', 'normal');
  });
  // 6 Fuel + G.
  gauge(ctx, centres[5], cy, r, 'FUEL', `${Math.round(plane.fuel * 100)}%`, () => {
    ticks(ctx, centres[5], cy, r, 8, Math.PI * 0.8, Math.PI * 2.2);
    needle(ctx, centres[5], cy, r, Math.PI * 0.8 + plane.fuel * Math.PI * 1.4, plane.fuel < 0.14 ? RED : '#ffb26b');
    text(ctx, `${plane.gForce.toFixed(1)} G`, centres[5], cy - r * 0.34, 12, CYAN, 'center');
  });
  // Throttle quadrant bar on the left of the gauges.
  const bx = width * 0.185, bw = width * 0.075;
  text(ctx, 'THR', bx, y + 26, 13, CYAN);
  ctx.fillStyle = 'rgba(120,170,200,0.3)'; ctx.fillRect(bx, y + 34, bw, 13);
  ctx.fillStyle = GREEN; ctx.fillRect(bx, y + 34, bw * plane.throttle, 13);
  ctx.strokeStyle = EDGE; ctx.strokeRect(bx, y + 34, bw, 13);
  text(ctx, plane.stalled ? 'STALL!' : plane.onGround ? 'ON STRIP' : 'FLYING', bx, y + 72, 15,
    plane.stalled ? RED : GREEN);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function drawOverlay(ctx, state, screen, width, height, best) {
  if (screen === 'title') drawTitle(ctx, state, width, height, best);
  else if (screen === 'paused') drawPaused(ctx, width, height);
  else if (screen === 'help') drawHelp(ctx, width, height);
  else if (state.phase === 'landed') drawResults(ctx, state, width, height, best);
  else if (state.phase === 'crashed') drawCrashed(ctx, state, width, height, best);
}

function dim(ctx, width, height, alpha = 0.42) {
  ctx.fillStyle = `rgba(6,14,24,${alpha})`; ctx.fillRect(0, 0, width, height);
}

function drawTitle(ctx, state, width, height, best) {
  dim(ctx, width, height, 0.30);
  shadowText(ctx, GAME_TITLE.toUpperCase(), width / 2, height * 0.20, Math.min(72, width * 0.062), '#ffffff');
  shadowText(ctx, GAME_SUBTITLE, width / 2, height * 0.20 + 40, 24, AMBER);
  shadowText(ctx, 'Thread the gold rings over nine islands, dodge the harbour traffic, and grease the landing on Causeway Strip 09.',
    width / 2, height * 0.20 + 72, 17, '#eaf4fc');
  const cardW = Math.min(300, width * 0.27), cardH = 130;
  const totalW = cardW * 3 + 36, startX = width / 2 - totalW / 2, y = height * 0.46;
  LEVELS.forEach((level, i) => {
    const x = startX + i * (cardW + 18);
    const selected = state.levelIndex === i;
    panel(ctx, x, y, cardW, cardH, 14);
    if (selected) { ctx.strokeStyle = AMBER; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x, y, cardW, cardH, 14); ctx.stroke(); }
    text(ctx, `${i + 1}  ${level.short.toUpperCase()}`, x + 18, y + 34, 19, selected ? AMBER : '#ffffff');
    wrapText(ctx, level.brief, x + 18, y + 58, cardW - 36, 15, 19, '#c8dcea');
    text(ctx, `${level.rings.length} rings · par ${formatTime(level.parSeconds)}`, x + 18, y + cardH - 14, 14, CYAN);
  });
  shadowText(ctx, 'ENTER / CLICK — take off      1 · 2 · 3 — choose sortie      H — help', width / 2, y + cardH + 46, 20, '#ffffff');
  shadowText(ctx, '↑↓ pitch · ←→ bank · Shift/Ctrl throttle · Space boost · B brake · hold mouse to steer',
    width / 2, y + cardH + 76, 16, '#c8dcea');
  if (best > 0) shadowText(ctx, `Best score ${best.toLocaleString('en-US')}`, width / 2, y + cardH + 104, 16, AMBER);
}

function drawPaused(ctx, width, height) {
  dim(ctx, width, height, 0.45);
  shadowText(ctx, 'PAUSED', width / 2, height * 0.42, 54, '#ffffff');
  shadowText(ctx, 'P / Esc — resume · R — restart sortie · H — help', width / 2, height * 0.42 + 46, 19, '#eaf4fc');
}

function drawHelp(ctx, width, height) {
  dim(ctx, width, height, 0.55);
  const w = Math.min(680, width * 0.86), h = Math.min(430, height * 0.86);
  const x = width / 2 - w / 2, y = height / 2 - h / 2;
  panel(ctx, x, y, w, h, 16);
  text(ctx, 'HOW TO FLY THE KESTREL', width / 2, y + 44, 27, AMBER, 'center');
  const rows = [
    ['↑ / W · ↓ / S', 'Pitch up / down (climb trades speed — watch the stall)'],
    ['← → / A D', 'Bank left / right; the bank turns the nose'],
    ['Shift / Ctrl or + −', 'Throttle up / down'],
    ['Space (hold)', 'Boost — fast, but drinks fuel'],
    ['B (hold)', 'Airbrake for the approach'],
    ['Hold mouse', 'Virtual stick: pointer position steers'],
    ['C · P · M · R', 'Camera (chase/cockpit) · pause · mute · restart'],
    ['Objective', 'Fly the gold rings in order, then land on Strip 09 and stop'],
    ['Scoring', 'Centre-thread rings, combos, near misses, low passes, greased landing'],
  ];
  rows.forEach(([key, desc], i) => {
    text(ctx, key, x + 36, y + 88 + i * 36, 17, CYAN);
    text(ctx, desc, x + 232, y + 88 + i * 36, 16, '#eaf4fc', 'left', 'normal');
  });
  text(ctx, 'H / Esc — back', width / 2, y + h - 24, 16, '#ffffff', 'center');
}

function drawResults(ctx, state, width, height, best) {
  dim(ctx, width, height, 0.38);
  const w = Math.min(560, width * 0.8), h = 330;
  const x = width / 2 - w / 2, y = height / 2 - h / 2;
  panel(ctx, x, y, w, h, 18);
  text(ctx, 'SORTIE COMPLETE', width / 2, y + 52, 34, '#ffffff', 'center');
  text(ctx, `${state.landingQuality.toUpperCase()} LANDING · ${state.level.short}`, width / 2, y + 84, 18, GREEN, 'center');
  // Grade medallion.
  ctx.beginPath(); ctx.arc(x + 96, y + 176, 56, 0, Math.PI * 2);
  const grad = ctx.createRadialGradient(x + 78, y + 150, 8, x + 96, y + 176, 58);
  grad.addColorStop(0, '#ffe98a'); grad.addColorStop(1, '#d89a2e');
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, state.grade ? state.grade.grade : '—', x + 96, y + 198, 64, '#5e3c08', 'center');
  const b = state.breakdown || { qualityBonus: 0, timeBonus: 0, fuelBonus: 0 };
  const rows = [
    ['Ring course + style', state.finalScore - b.qualityBonus - b.timeBonus - b.fuelBonus],
    ['Landing quality', b.qualityBonus],
    ['Time under par', b.timeBonus],
    ['Fuel remaining', b.fuelBonus],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, x + 190, y + 132 + i * 34, 17, '#c8dcea', 'left', 'normal');
    text(ctx, value.toLocaleString('en-US'), x + w - 36, y + 132 + i * 34, 18, '#ffffff', 'right');
  });
  ctx.fillStyle = EDGE; ctx.fillRect(x + 190, y + 262, w - 226, 2);
  text(ctx, 'TOTAL', x + 190, y + 292, 19, AMBER);
  text(ctx, state.finalScore.toLocaleString('en-US'), x + w - 36, y + 292, 24, AMBER, 'right');
  text(ctx, state.grade ? state.grade.note : '', x + 96, y + 262, 14, CYAN, 'center', 'normal');
  shadowText(ctx, state.levelIndex < 2 ? 'N — next sortie · R — fly it again · Enter — title' : 'R — fly it again · Enter — title',
    width / 2, y + h + 40, 18, '#ffffff');
}

function drawCrashed(ctx, state, width, height, best) {
  dim(ctx, width, height, 0.45);
  const w = Math.min(600, width * 0.84), h = 240;
  const x = width / 2 - w / 2, y = height / 2 - h / 2;
  panel(ctx, x, y, w, h, 18);
  text(ctx, 'SORTIE LOST', width / 2, y + 58, 36, RED, 'center');
  wrapText(ctx, state.crashReason, width / 2, y + 96, w - 80, 18, 24, '#eaf4fc', 'center');
  text(ctx, `Rings ${state.course.nextIndex}/${state.course.rings.length} · Score ${state.finalScore.toLocaleString('en-US')} · Best ${Math.max(best, state.finalScore).toLocaleString('en-US')}`,
    width / 2, y + 162, 18, AMBER, 'center');
  text(ctx, 'R — try again · Enter — title', width / 2, y + 202, 17, '#ffffff', 'center');
}

function wrapText(ctx, str, x, y, maxWidth, size, lineHeight, colour, align = 'left') {
  ctx.font = `normal ${size}px "Arial Narrow", Arial, sans-serif`;
  ctx.fillStyle = colour; ctx.textAlign = align;
  const words = str.split(' ');
  let line = '', ly = y;
  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, ly); line = word; ly += lineHeight;
    } else line = testLine;
  }
  if (line) ctx.fillText(line, x, ly);
}
