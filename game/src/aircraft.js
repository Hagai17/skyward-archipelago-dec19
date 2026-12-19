// The aircraft art: the player's Kestrel drawn large in chase view (teal and
// cream livery, orange cheatline, glass canopy with pilot, spinning prop
// disc, nav lights, tail registration) plus small banked sprites for the
// AI traffic planes sharing the sky.

export function drawPlayerPlane(ctx, plane, width, height, time, mode) {
  if (mode === 'cockpit') { drawCanopyFrame(ctx, width, height, plane); return; }
  const s = Math.min(width, height * 2.1) / 760; // overall scale
  const cx = width / 2;
  const cy = height * 0.545 - plane.pitch * height * 0.10 + Math.sin(time * 2.1) * 1.6;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.52);
  ctx.scale(s, s);

  // Propeller disc, seen edge-on over the nose.
  ctx.save();
  ctx.translate(0, -34);
  ctx.beginPath(); ctx.ellipse(0, 0, 118, 15, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(30,34,40,0.16)'; ctx.fill();
  ctx.strokeStyle = 'rgba(240,240,235,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const a = plane.propAngle + i * Math.PI * 2 / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 116, Math.sin(a) * 14);
    ctx.strokeStyle = 'rgba(25,28,34,0.5)'; ctx.lineWidth = 7; ctx.stroke();
  }
  ctx.restore();

  // Main wing: swept, tapered, with aileron lines and tip tanks.
  const wingGrad = ctx.createLinearGradient(-260, 0, 260, 0);
  wingGrad.addColorStop(0, '#155e6e'); wingGrad.addColorStop(0.5, '#2b93a8'); wingGrad.addColorStop(1, '#155e6e');
  ctx.beginPath();
  ctx.moveTo(-252, 26); ctx.lineTo(-96, -16); ctx.lineTo(96, -16); ctx.lineTo(252, 26);
  ctx.lineTo(238, 44); ctx.lineTo(80, 22); ctx.lineTo(-80, 22); ctx.lineTo(-238, 44);
  ctx.closePath(); ctx.fillStyle = wingGrad; ctx.fill();
  ctx.strokeStyle = 'rgba(10,40,50,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 108, -8); ctx.lineTo(side * 226, 30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 150, -2); ctx.lineTo(side * 150, 24); ctx.stroke();
    // Orange wing stripe + roundel.
    ctx.beginPath();
    ctx.moveTo(side * 168, 4); ctx.lineTo(side * 214, 22); ctx.lineTo(side * 208, 34); ctx.lineTo(side * 164, 18);
    ctx.closePath(); ctx.fillStyle = '#f08a2e'; ctx.fill();
    ctx.beginPath(); ctx.arc(side * 128, 8, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#f4efe2'; ctx.fill();
    ctx.beginPath(); ctx.arc(side * 128, 8, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#d84a3c'; ctx.fill();
    // Nav light glow at the tip.
    const glow = ctx.createRadialGradient(side * 250, 34, 0, side * 250, 34, 26);
    glow.addColorStop(0, side < 0 ? 'rgba(255,70,60,0.95)' : 'rgba(80,255,140,0.95)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(side * 250, 34, 26, 0, Math.PI * 2); ctx.fill();
  }

  // Tailplane and fin with registration.
  ctx.beginPath();
  ctx.moveTo(-96, 84); ctx.lineTo(-30, 62); ctx.lineTo(30, 62); ctx.lineTo(96, 84);
  ctx.lineTo(88, 96); ctx.lineTo(-88, 96); ctx.closePath();
  ctx.fillStyle = '#1d7488'; ctx.fill(); ctx.strokeStyle = 'rgba(10,40,50,0.5)'; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-7, 92); ctx.lineTo(-4, 18); ctx.quadraticCurveTo(0, 2, 14, 10);
  ctx.lineTo(22, 62); ctx.lineTo(16, 92); ctx.closePath();
  const finGrad = ctx.createLinearGradient(0, 0, 0, 95);
  finGrad.addColorStop(0, '#f08a2e'); finGrad.addColorStop(1, '#c95f1e');
  ctx.fillStyle = finGrad; ctx.fill(); ctx.stroke();
  ctx.save();
  ctx.translate(7, 58); ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#fff6e8'; ctx.font = 'bold 15px Arial'; ctx.textAlign = 'center';
  ctx.fillText('SKY·09', 0, 5);
  ctx.restore();
  // Flashing beacon on the fin.
  if (Math.sin(time * 5.2) > 0.55) {
    const b = ctx.createRadialGradient(6, 8, 0, 6, 8, 22);
    b.addColorStop(0, 'rgba(255,80,70,0.95)'); b.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = b; ctx.beginPath(); ctx.arc(6, 8, 22, 0, Math.PI * 2); ctx.fill();
  }

  // Fuselage: cream spine, teal flanks, orange cheatline.
  const bodyGrad = ctx.createLinearGradient(-46, 0, 46, 0);
  bodyGrad.addColorStop(0, '#17616f'); bodyGrad.addColorStop(0.32, '#f2ead6');
  bodyGrad.addColorStop(0.68, '#f7f1de'); bodyGrad.addColorStop(1, '#17616f');
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.quadraticCurveTo(40, -48, 44, 6);
  ctx.quadraticCurveTo(42, 58, 20, 92);
  ctx.lineTo(-20, 92);
  ctx.quadraticCurveTo(-42, 58, -44, 6);
  ctx.quadraticCurveTo(-40, -48, 0, -58);
  ctx.closePath(); ctx.fillStyle = bodyGrad; ctx.fill();
  ctx.strokeStyle = 'rgba(10,40,50,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-43, 30); ctx.quadraticCurveTo(0, 44, 43, 30); ctx.lineTo(41, 42);
  ctx.quadraticCurveTo(0, 56, -41, 42); ctx.closePath();
  ctx.fillStyle = '#f08a2e'; ctx.fill();

  // Canopy glass with pilot silhouette and sky reflection.
  const glass = ctx.createLinearGradient(0, -52, 0, 16);
  glass.addColorStop(0, '#bfe6f7'); glass.addColorStop(0.55, '#3d7ea6'); glass.addColorStop(1, '#1d4a66');
  ctx.beginPath();
  ctx.moveTo(0, -50);
  ctx.quadraticCurveTo(27, -42, 28, -6);
  ctx.quadraticCurveTo(26, 14, 0, 18);
  ctx.quadraticCurveTo(-26, 14, -28, -6);
  ctx.quadraticCurveTo(-27, -42, 0, -50);
  ctx.closePath(); ctx.fillStyle = glass; ctx.fill();
  ctx.strokeStyle = 'rgba(12,36,48,0.7)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -14, 11, 0, Math.PI * 2); // helmet
  ctx.fillStyle = '#f4efe2'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -12, 11, Math.PI * 1.08, Math.PI * 1.92);
  ctx.fillStyle = '#d84a3c'; ctx.fill();
  ctx.beginPath(); // shoulders
  ctx.moveTo(-15, 16); ctx.quadraticCurveTo(0, -4, 15, 16); ctx.closePath();
  ctx.fillStyle = '#5a4632'; ctx.fill();
  ctx.beginPath(); // glass shine
  ctx.moveTo(-19, -38); ctx.quadraticCurveTo(-6, -46, 4, -42);
  ctx.quadraticCurveTo(-8, -26, -15, -14); ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, -50); ctx.lineTo(0, 18);
  ctx.strokeStyle = 'rgba(12,36,48,0.55)'; ctx.lineWidth = 2.5; ctx.stroke();

  // Exhaust stacks and antenna wire.
  ctx.fillStyle = '#3a3f46';
  for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * 34, 52, 7, 4, side * 0.4, 0, Math.PI * 2); ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(6, 16);
  ctx.strokeStyle = 'rgba(20,26,32,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
}

function drawCanopyFrame(ctx, width, height, plane) {
  ctx.save();
  ctx.strokeStyle = 'rgba(16,30,40,0.92)'; ctx.lineWidth = Math.max(10, height * 0.035);
  ctx.beginPath();
  ctx.moveTo(width * 0.06, height); ctx.quadraticCurveTo(width * 0.16, height * 0.34, width * 0.5, height * 0.3);
  ctx.quadraticCurveTo(width * 0.84, height * 0.34, width * 0.94, height);
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(width / 2, height * 0.3); ctx.lineTo(width / 2, height * 0.52);
  ctx.lineWidth = Math.max(5, height * 0.014); ctx.stroke();
  // Nose and prop arc low in frame.
  ctx.beginPath(); ctx.ellipse(width / 2, height * 0.86, width * 0.16, height * 0.09, 0, Math.PI, Math.PI * 2);
  ctx.fillStyle = '#1d7488'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(width / 2, height * 0.8, width * 0.3, height * 0.16, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(30,34,40,0.10)'; ctx.fill();
  ctx.restore();
}

/** Small banked sprite for an AI traffic plane at a projected position. */
export function drawTrafficPlane(ctx, p, colour, bank, relativeHeading) {
  const s = Math.max(0.22, p.scale * 0.30);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(bank * 0.7);
  ctx.scale(s * (0.55 + Math.abs(Math.sin(relativeHeading)) * 0.6), s);
  ctx.beginPath(); // wing
  ctx.moveTo(-46, 6); ctx.lineTo(0, -4); ctx.lineTo(46, 6); ctx.lineTo(40, 13); ctx.lineTo(-40, 13);
  ctx.closePath(); ctx.fillStyle = colour; ctx.fill();
  ctx.beginPath(); // fuselage
  ctx.moveTo(0, -20); ctx.quadraticCurveTo(8, -8, 7, 16); ctx.lineTo(-7, 16);
  ctx.quadraticCurveTo(-8, -8, 0, -20); ctx.closePath();
  ctx.fillStyle = '#f2ead6'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-16, 18); ctx.lineTo(16, 18); ctx.lineTo(12, 23); ctx.lineTo(-12, 23);
  ctx.closePath(); ctx.fillStyle = colour; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -8, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = '#2c5a78'; ctx.fill();
  ctx.restore();
}
