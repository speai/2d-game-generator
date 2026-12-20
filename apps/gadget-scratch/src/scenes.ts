/**
 * Original procedural scenes for 涂抹修复 (scratch-to-reveal).
 * Every shape is drawn from simple geometry at runtime — no external images, fonts or assets.
 */

export type C2D = CanvasRenderingContext2D;

export const SCENE_W = 360;
export const SCENE_H = 520;

function rr(c: C2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

function fillCircle(c: C2D, x: number, y: number, r: number, color: string): void {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function fillEllipse(c: C2D, x: number, y: number, rx: number, ry: number, color: string, rot = 0): void {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fill();
}

function softGlow(c: C2D, x: number, y: number, r0: number, r1: number, rgb: string, a0: number): void {
  const g = c.createRadialGradient(x, y, r0, x, y, r1);
  g.addColorStop(0, `rgba(${rgb},${a0})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(x - r1, y - r1, r1 * 2, r1 * 2);
}

function cloudPuff(c: C2D, x: number, y: number, scale: number, color: string, alpha: number): void {
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, 34 * scale, 14 * scale, 0, 0, Math.PI * 2);
  c.ellipse(x + 24 * scale, y - 6 * scale, 26 * scale, 13 * scale, 0, 0, Math.PI * 2);
  c.ellipse(x - 24 * scale, y + 2 * scale, 22 * scale, 10 * scale, 0, 0, Math.PI * 2);
  c.ellipse(x + 8 * scale, y + 7 * scale, 26 * scale, 10 * scale, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function pine(c: C2D, x: number, baseY: number, h: number, w: number, color: string): void {
  c.fillStyle = '#3b2a22';
  c.fillRect(x - 3, baseY - 6, 6, 12);
  c.fillStyle = color;
  for (let k = 0; k < 3; k++) {
    const kw = w * (1 - k * 0.2);
    const kh = h * 0.44;
    const top = baseY - h + k * h * 0.24;
    c.beginPath();
    c.moveTo(x, top);
    c.lineTo(x + kw / 2, top + kh);
    c.lineTo(x - kw / 2, top + kh);
    c.closePath();
    c.fill();
  }
}

function flower(c: C2D, x: number, y: number, size: number, petal: string): void {
  c.save();
  c.strokeStyle = '#166534';
  c.lineWidth = 2;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x, y + 12);
  c.quadraticCurveTo(x + 3, y + 6, x, y + 1);
  c.stroke();
  c.fillStyle = petal;
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
    c.beginPath();
    c.arc(x + Math.cos(a) * size, y + Math.sin(a) * size, size * 0.78, 0, Math.PI * 2);
    c.fill();
  }
  fillCircle(c, x, y, size * 0.62, '#fde047');
  c.restore();
}

function butterfly(c: C2D, x: number, y: number, color: string, flap: number): void {
  c.save();
  c.translate(x, y);
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(-4.5, 0, 6.5, 3.6 + flap * 2.6, -0.5, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.ellipse(4.5, 0, 6.5, 3.6 + flap * 2.6, 0.5, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#1f2937';
  c.lineWidth = 1.8;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(0, -4);
  c.lineTo(0, 4);
  c.stroke();
  c.restore();
}

// ---------------------------------------------------------------------------
// Scene 1 — 星空小屋 (starry hill cottage)
// ---------------------------------------------------------------------------

function drawStarry(c: C2D, t: number): void {
  const sky = c.createLinearGradient(0, 0, 0, 420);
  sky.addColorStop(0, '#070d24');
  sky.addColorStop(0.45, '#14224e');
  sky.addColorStop(0.78, '#31468a');
  sky.addColorStop(1, '#7d8fc4');
  c.fillStyle = sky;
  c.fillRect(0, 0, SCENE_W, SCENE_H);

  for (let i = 0; i < 56; i++) {
    const x = ((i * 97 + 13) % 352) + 4;
    const y = ((i * 53 + 9) % 296) + 6;
    const tw = 0.5 + 0.4 * Math.sin(t / 620 + i * 1.7);
    const r = 0.7 + (i % 4) * 0.45;
    c.globalAlpha = Math.max(0.16, tw);
    c.fillStyle = i % 7 === 0 ? '#fde68a' : '#ffffff';
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;

  // Moon with a soft halo.
  softGlow(c, 292, 86, 8, 68, '254,243,199', 0.42);
  fillCircle(c, 292, 86, 24, '#fef3c7');
  fillCircle(c, 283, 80, 5, 'rgba(217,180,90,0.38)');
  fillCircle(c, 300, 93, 4, 'rgba(217,180,90,0.32)');
  fillCircle(c, 287, 98, 3, 'rgba(217,180,90,0.3)');

  // Thin night clouds.
  c.save();
  c.globalAlpha = 0.16;
  c.fillStyle = '#94a3b8';
  c.beginPath();
  c.ellipse(74, 116, 92, 15, 0, 0, Math.PI * 2);
  c.ellipse(140, 130, 58, 11, 0, 0, Math.PI * 2);
  c.ellipse(250, 172, 82, 12, 0, 0, Math.PI * 2);
  c.fill();
  c.restore();

  // Far and mid hills.
  c.fillStyle = '#1a2b5c';
  c.beginPath();
  c.moveTo(0, 388);
  c.quadraticCurveTo(70, 330, 150, 362);
  c.quadraticCurveTo(220, 388, 292, 340);
  c.quadraticCurveTo(330, 322, 360, 356);
  c.lineTo(360, 520);
  c.lineTo(0, 520);
  c.closePath();
  c.fill();

  c.fillStyle = '#12224a';
  c.beginPath();
  c.moveTo(0, 432);
  c.quadraticCurveTo(90, 374, 180, 404);
  c.quadraticCurveTo(270, 434, 360, 388);
  c.lineTo(360, 520);
  c.lineTo(0, 520);
  c.closePath();
  c.fill();

  pine(c, 40, 420, 86, 54, '#0d3b3a');
  pine(c, 86, 434, 64, 42, '#0f4a44');
  pine(c, 116, 428, 44, 30, '#0e403c');

  // Foreground meadow.
  const meadow = c.createLinearGradient(0, 446, 0, 520);
  meadow.addColorStop(0, '#0b2438');
  meadow.addColorStop(1, '#071726');
  c.fillStyle = meadow;
  c.beginPath();
  c.moveTo(0, 456);
  c.quadraticCurveTo(110, 438, 210, 458);
  c.quadraticCurveTo(290, 472, 360, 446);
  c.lineTo(360, 520);
  c.lineTo(0, 520);
  c.closePath();
  c.fill();

  // Chimney + drifting smoke.
  rr(c, 270, 298, 13, 36, 2);
  c.fillStyle = '#27324f';
  c.fill();
  rr(c, 267, 292, 19, 8, 2);
  c.fillStyle = '#1b243d';
  c.fill();
  for (let i = 0; i < 4; i++) {
    const p = (t / 2600 + i * 0.25) % 1;
    const sx = 277 + Math.sin(p * 5 + i) * 8;
    const sy = 290 - p * 48;
    c.fillStyle = `rgba(226,232,240,${(0.34 * (1 - p)).toFixed(3)})`;
    c.beginPath();
    c.arc(sx, sy, 4 + p * 7, 0, Math.PI * 2);
    c.fill();
  }

  // Warm window glow.
  softGlow(c, 250, 370, 4, 98, '253,224,71', 0.3);

  // Cottage.
  rr(c, 210, 344, 76, 64, 4);
  c.fillStyle = '#2c3a63';
  c.fill();
  c.strokeStyle = '#1c2747';
  c.lineWidth = 2;
  c.stroke();
  c.beginPath();
  c.moveTo(200, 347);
  c.lineTo(248, 299);
  c.lineTo(296, 347);
  c.closePath();
  c.fillStyle = '#18213c';
  c.fill();
  c.strokeStyle = 'rgba(203,213,225,0.45)';
  c.lineWidth = 2;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(206, 341);
  c.lineTo(246, 303);
  c.stroke();

  for (const wx of [222, 254]) {
    rr(c, wx, 358, 21, 21, 3);
    c.fillStyle = '#fde68a';
    c.fill();
    c.strokeStyle = '#78350f';
    c.lineWidth = 2;
    c.stroke();
    c.beginPath();
    c.moveTo(wx + 10.5, 358);
    c.lineTo(wx + 10.5, 379);
    c.moveTo(wx, 368.5);
    c.lineTo(wx + 21, 368.5);
    c.stroke();
  }
  rr(c, 243, 384, 14, 24, 3);
  c.fillStyle = '#7c2d12';
  c.fill();
  fillCircle(c, 253, 397, 1.6, '#fcd34d');

  // Fence posts on the right slope.
  c.save();
  c.globalAlpha = 0.55;
  for (let i = 0; i < 4; i++) {
    rr(c, 306 + i * 13, 394 - i * 3, 7, 24, 2);
    c.fillStyle = '#9fb3d9';
    c.fill();
  }
  c.restore();

  // Stepping-stone path.
  c.fillStyle = 'rgba(147,167,201,0.55)';
  for (let i = 0; i < 5; i++) {
    const u = i / 4;
    const px = 252 + (176 - 252) * u + Math.sin(u * 3.2) * 12;
    const py = 408 + u * 104;
    c.beginPath();
    c.ellipse(px, py, 9 + u * 9, 3.6 + u * 2.6, -0.12, 0, Math.PI * 2);
    c.fill();
  }

  // Fireflies.
  for (let i = 0; i < 7; i++) {
    const fx = 28 + ((i * 47) % 300) + Math.sin(t / 900 + i * 2) * 9;
    const fy = 382 + ((i * 37) % 86) + Math.sin(t / 700 + i) * 6;
    softGlow(c, fx, fy, 0.5, 10, '253,224,71', 0.5);
    fillCircle(c, fx, fy, 2, '#fde047');
  }

  // Grass tufts.
  c.strokeStyle = '#123b4a';
  c.lineWidth = 1.6;
  c.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const gx = 16 + i * 30;
    const gy = 500 - (i % 3) * 6;
    c.beginPath();
    c.moveTo(gx, gy);
    c.lineTo(gx - 3, gy - 9);
    c.moveTo(gx, gy);
    c.lineTo(gx + 2, gy - 11);
    c.stroke();
  }
}

// ---------------------------------------------------------------------------
// Scene 2 — 海边灯塔 (seaside lighthouse at golden hour)
// ---------------------------------------------------------------------------

function drawCoast(c: C2D, t: number): void {
  const sky = c.createLinearGradient(0, 0, 0, 340);
  sky.addColorStop(0, '#3b82f6');
  sky.addColorStop(0.34, '#7dd3fc');
  sky.addColorStop(0.62, '#bae6fd');
  sky.addColorStop(0.82, '#fde68a');
  sky.addColorStop(1, '#fdba74');
  c.fillStyle = sky;
  c.fillRect(0, 0, SCENE_W, SCENE_H);

  softGlow(c, 98, 248, 6, 100, '254,240,138', 0.65);
  fillCircle(c, 98, 248, 36, '#fff7cc');

  cloudPuff(c, 250, 96, 1.15, '#ffffff', 0.72);
  cloudPuff(c, 144, 150, 0.82, '#fef3c7', 0.62);
  cloudPuff(c, 316, 188, 0.62, '#fff7ed', 0.5);

  // Seagulls.
  c.save();
  c.strokeStyle = 'rgba(30,58,138,0.55)';
  c.lineWidth = 2.2;
  c.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const gx = 150 + i * 24 + Math.sin(t / 2300 + i) * 7;
    const gy = 112 + (i % 2) * 22 + i * 6;
    c.beginPath();
    c.moveTo(gx - 10, gy - 4);
    c.quadraticCurveTo(gx - 5, gy - 9, gx, gy - 1);
    c.quadraticCurveTo(gx + 5, gy - 9, gx + 10, gy - 4);
    c.stroke();
  }
  c.restore();

  // Sea.
  const sea = c.createLinearGradient(0, 318, 0, 520);
  sea.addColorStop(0, '#0ea5e9');
  sea.addColorStop(0.35, '#0369a1');
  sea.addColorStop(0.75, '#0c4a6e');
  sea.addColorStop(1, '#082f49');
  c.fillStyle = sea;
  c.fillRect(0, 318, SCENE_W, 202);
  c.fillStyle = 'rgba(224,242,254,0.7)';
  c.fillRect(0, 317, SCENE_W, 3);

  // Sun reflection ladder.
  for (let i = 0; i < 9; i++) {
    const w = 30 + i * 9 + Math.sin(t / 520 + i) * 8;
    const y = 330 + i * 14;
    rr(c, 98 - w / 2, y, w, 4 + i * 0.4, 2.5);
    c.fillStyle = `rgba(253,230,138,${(0.42 - i * 0.036).toFixed(3)})`;
    c.fill();
  }

  // Waves.
  c.save();
  c.strokeStyle = 'rgba(224,242,254,0.34)';
  c.lineWidth = 2;
  c.lineCap = 'round';
  for (let row = 0; row < 5; row++) {
    const y = 352 + row * 34;
    for (let k = 0; k < 5; k++) {
      const x = 20 + k * 84 + (row % 2) * 36 + Math.sin(t / 900 + row * 1.3 + k) * 8;
      c.beginPath();
      c.moveTo(x - 14, y);
      c.quadraticCurveTo(x - 7, y - 5, x, y);
      c.quadraticCurveTo(x + 7, y + 4, x + 14, y);
      c.stroke();
    }
  }
  c.restore();

  // Tiny sailboat near the horizon.
  {
    const bx = 56 + Math.sin(t / 1800) * 4;
    const by = 318 + Math.sin(t / 700) * 2;
    c.beginPath();
    c.moveTo(bx - 20, by + 8);
    c.lineTo(bx + 22, by + 8);
    c.lineTo(bx + 14, by + 18);
    c.lineTo(bx - 12, by + 18);
    c.closePath();
    c.fillStyle = '#7c2d12';
    c.fill();
    c.strokeStyle = '#78350f';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(bx + 2, by + 8);
    c.lineTo(bx + 2, by - 28);
    c.stroke();
    c.beginPath();
    c.moveTo(bx + 4, by - 26);
    c.lineTo(bx + 4, by + 4);
    c.lineTo(bx + 24, by + 4);
    c.closePath();
    c.fillStyle = '#f8fafc';
    c.fill();
    c.beginPath();
    c.moveTo(bx, by - 18);
    c.lineTo(bx, by + 4);
    c.lineTo(bx - 14, by + 4);
    c.closePath();
    c.fillStyle = '#fde68a';
    c.fill();
  }

  // Headland cliff on the right.
  c.beginPath();
  c.moveTo(206, 520);
  c.lineTo(222, 430);
  c.quadraticCurveTo(228, 386, 250, 358);
  c.lineTo(268, 340);
  c.quadraticCurveTo(300, 328, 360, 322);
  c.lineTo(360, 520);
  c.closePath();
  c.fillStyle = '#1f3b33';
  c.fill();
  c.save();
  c.strokeStyle = 'rgba(0,0,0,0.18)';
  c.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const cx = 244 + i * 24;
    c.beginPath();
    c.moveTo(cx, 372 + i * 6);
    c.lineTo(cx - 4, 430 + i * 10);
    c.stroke();
  }
  c.restore();
  c.beginPath();
  c.moveTo(222, 430);
  c.quadraticCurveTo(228, 386, 250, 358);
  c.lineTo(268, 340);
  c.quadraticCurveTo(300, 328, 360, 322);
  c.strokeStyle = 'rgba(74,222,128,0.35)';
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.stroke();

  // Lighthouse beam (drawn behind the tower).
  {
    const lx = 296;
    const ly = 172;
    const sweep = Math.sin(t / 1700) * 0.36;
    const ang = Math.PI + 0.06 + sweep;
    const g = c.createLinearGradient(lx, ly, lx + Math.cos(ang) * 300, ly + Math.sin(ang) * 300);
    g.addColorStop(0, 'rgba(254,240,138,0.42)');
    g.addColorStop(1, 'rgba(254,240,138,0)');
    c.save();
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(lx, ly);
    c.lineTo(lx + Math.cos(ang - 0.1) * 320, ly + Math.sin(ang - 0.1) * 320);
    c.lineTo(lx + Math.cos(ang + 0.1) * 320, ly + Math.sin(ang + 0.1) * 320);
    c.closePath();
    c.fill();
    c.restore();
  }

  // Keeper's house leaning against the tower.
  rr(c, 244, 300, 36, 44, 3);
  c.fillStyle = '#e2e8f0';
  c.fill();
  c.beginPath();
  c.moveTo(238, 302);
  c.lineTo(262, 280);
  c.lineTo(286, 302);
  c.closePath();
  c.fillStyle = '#7f1d1d';
  c.fill();
  rr(c, 256, 314, 13, 13, 2);
  c.fillStyle = '#fde68a';
  c.fill();
  c.strokeStyle = '#92400e';
  c.lineWidth = 1.6;
  c.stroke();

  // Tower: white body with red bands, clipped.
  const tower = new Path2D();
  tower.moveTo(273, 334);
  tower.lineTo(283, 190);
  tower.lineTo(309, 190);
  tower.lineTo(319, 334);
  tower.closePath();
  c.save();
  c.clip(tower);
  const body = c.createLinearGradient(273, 0, 319, 0);
  body.addColorStop(0, '#cbd5e1');
  body.addColorStop(0.42, '#f8fafc');
  body.addColorStop(1, '#e2e8f0');
  c.fillStyle = body;
  c.fillRect(260, 180, 70, 170);
  c.fillStyle = '#ef4444';
  c.fillRect(260, 298, 70, 20);
  c.fillRect(260, 244, 70, 18);
  c.fillRect(260, 190, 70, 9);
  c.restore();
  c.strokeStyle = 'rgba(15,23,42,0.24)';
  c.lineWidth = 1.6;
  c.stroke(tower);

  // Gallery, lantern room, red roof.
  softGlow(c, 296, 172, 4, 46, '254,240,138', 0.55);
  rr(c, 272, 182, 48, 9, 3);
  c.fillStyle = '#334155';
  c.fill();
  c.strokeStyle = 'rgba(51,65,85,0.85)';
  c.lineWidth = 1.6;
  rr(c, 272, 175, 48, 2.4, 1);
  c.fillStyle = '#475569';
  c.fill();
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.moveTo(274 + i * 11, 176);
    c.lineTo(274 + i * 11, 183);
    c.stroke();
  }
  rr(c, 284, 162, 24, 21, 2);
  c.fillStyle = '#fde68a';
  c.fill();
  c.strokeStyle = '#334155';
  c.lineWidth = 1.5;
  c.stroke();
  c.beginPath();
  c.moveTo(292, 162);
  c.lineTo(292, 183);
  c.moveTo(300, 162);
  c.lineTo(300, 183);
  c.moveTo(284, 172.5);
  c.lineTo(308, 172.5);
  c.stroke();
  c.beginPath();
  c.moveTo(280, 162);
  c.lineTo(296, 144);
  c.lineTo(312, 162);
  c.closePath();
  c.fillStyle = '#b91c1c';
  c.fill();
  fillCircle(c, 296, 142, 3, '#7f1d1d');

  // Door + steps.
  rr(c, 290, 318, 12, 16, 5);
  c.fillStyle = '#1e3a5f';
  c.fill();
  rr(c, 286, 333, 20, 4, 1.5);
  c.fillStyle = '#cbd5e1';
  c.fill();

  // Foreground rocks bottom-left.
  c.beginPath();
  c.moveTo(0, 520);
  c.lineTo(0, 478);
  c.quadraticCurveTo(30, 460, 62, 474);
  c.quadraticCurveTo(92, 486, 108, 520);
  c.closePath();
  c.fillStyle = '#3b2b23';
  c.fill();
  c.beginPath();
  c.moveTo(0, 478);
  c.quadraticCurveTo(30, 460, 62, 474);
  c.quadraticCurveTo(92, 486, 108, 520);
  c.strokeStyle = 'rgba(120,95,75,0.55)';
  c.lineWidth = 3;
  c.stroke();
  c.save();
  c.strokeStyle = 'rgba(77,124,74,0.8)';
  c.lineWidth = 2;
  c.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const gx = 14 + i * 14;
    const gy = 474 + (i % 2) * 4;
    c.beginPath();
    c.moveTo(gx, gy);
    c.lineTo(gx - 2, gy - 10);
    c.moveTo(gx, gy);
    c.lineTo(gx + 3, gy - 9);
    c.stroke();
  }
  c.restore();
}

// ---------------------------------------------------------------------------
// Scene 3 — 花园秋千 (garden swing)
// ---------------------------------------------------------------------------

function drawGarden(c: C2D, t: number): void {
  const sky = c.createLinearGradient(0, 0, 0, 380);
  sky.addColorStop(0, '#38bdf8');
  sky.addColorStop(0.45, '#7dd3fc');
  sky.addColorStop(0.8, '#bae6fd');
  sky.addColorStop(1, '#e0f2fe');
  c.fillStyle = sky;
  c.fillRect(0, 0, SCENE_W, SCENE_H);

  softGlow(c, 300, 74, 8, 82, '254,240,138', 0.6);
  fillCircle(c, 300, 74, 30, '#fde047');

  cloudPuff(c, 70, 96, 1.05, '#ffffff', 0.92);
  cloudPuff(c, 232, 134, 0.78, '#ffffff', 0.85);
  cloudPuff(c, 320, 182, 0.58, '#ffffff', 0.72);

  // Distant hills.
  c.beginPath();
  c.moveTo(0, 350);
  c.quadraticCurveTo(60, 300, 140, 330);
  c.quadraticCurveTo(220, 356, 280, 322);
  c.quadraticCurveTo(330, 302, 360, 338);
  c.lineTo(360, 440);
  c.lineTo(0, 440);
  c.closePath();
  c.fillStyle = '#86efac';
  c.fill();
  c.beginPath();
  c.moveTo(0, 372);
  c.quadraticCurveTo(80, 336, 170, 362);
  c.quadraticCurveTo(260, 386, 360, 348);
  c.lineTo(360, 460);
  c.lineTo(0, 460);
  c.closePath();
  c.fillStyle = '#4ade80';
  c.fill();

  // Lawn.
  const lawn = c.createLinearGradient(0, 352, 0, 520);
  lawn.addColorStop(0, '#4ade80');
  lawn.addColorStop(0.45, '#22c55e');
  lawn.addColorStop(1, '#15803d');
  c.fillStyle = lawn;
  c.fillRect(0, 356, SCENE_W, 164);

  // Picket fence on the right.
  c.save();
  for (let i = 0; i < 7; i++) {
    const fx = 236 + i * 17;
    rr(c, fx, 352, 10, 46, 4);
    c.fillStyle = '#fefce8';
    c.fill();
    c.strokeStyle = 'rgba(120,113,108,0.35)';
    c.lineWidth = 1.2;
    c.stroke();
  }
  rr(c, 232, 366, 124, 6, 3);
  c.fillStyle = '#f5f5f4';
  c.fill();
  c.strokeStyle = 'rgba(120,113,108,0.3)';
  c.stroke();
  c.restore();

  // Tree trunk + limb reaching right for the swing.
  c.save();
  c.fillStyle = '#78350f';
  c.beginPath();
  c.moveTo(52, 474);
  c.quadraticCurveTo(64, 424, 62, 356);
  c.quadraticCurveTo(58, 316, 72, 284);
  c.lineTo(94, 288);
  c.quadraticCurveTo(84, 324, 88, 360);
  c.quadraticCurveTo(94, 424, 104, 474);
  c.closePath();
  c.fill();
  c.strokeStyle = '#92400e';
  c.lineWidth = 2;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(70, 440);
  c.quadraticCurveTo(74, 392, 72, 350);
  c.moveTo(82, 420);
  c.quadraticCurveTo(80, 380, 82, 340);
  c.stroke();
  // Main limb and a fork.
  c.strokeStyle = '#78350f';
  c.lineWidth = 14;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(80, 316);
  c.quadraticCurveTo(140, 236, 238, 186);
  c.stroke();
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(132, 248);
  c.quadraticCurveTo(176, 224, 216, 222);
  c.stroke();
  c.restore();

  // Canopy (layered leaf clumps).
  fillCircle(c, 58, 244, 62, '#166534');
  fillCircle(c, 120, 220, 54, '#166534');
  fillCircle(c, 84, 190, 54, '#166534');
  fillCircle(c, 170, 214, 40, '#166534');
  fillCircle(c, 74, 224, 46, '#15803d');
  fillCircle(c, 108, 198, 42, '#15803d');
  fillCircle(c, 142, 216, 34, '#15803d');
  fillCircle(c, 70, 200, 22, '#22c55e');
  fillCircle(c, 118, 190, 18, '#22c55e');
  fillCircle(c, 94, 168, 20, '#22c55e');
  c.save();
  c.globalAlpha = 0.5;
  for (let i = 0; i < 12; i++) {
    fillCircle(c, 34 + ((i * 37) % 150), 172 + ((i * 53) % 100), 4 + (i % 3) * 1.5, '#4ade80');
  }
  c.restore();

  // Swing (gentle sway).
  const sway = Math.sin(t / 950) * 0.075;
  const ox = 214;
  const oy = 188;
  const len = 156;
  const cosS = Math.cos(sway);
  const sinS = Math.sin(sway);
  const ax = ox - 12 + (-12) * cosS - len * sinS;
  const ay = oy + (-12) * sinS + len * cosS;
  const bx = ox + 12 + 12 * cosS - len * sinS;
  const by = oy + 12 * sinS + len * cosS;
  fillEllipse(c, (ax + bx) / 2 + Math.sin(t / 950) * 8, 492, 44, 9, 'rgba(21,128,61,0.35)');
  c.save();
  c.strokeStyle = '#e7e5e4';
  c.lineWidth = 3.5;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(ox - 12, oy);
  c.lineTo(ax, ay);
  c.moveTo(ox + 12, oy);
  c.lineTo(bx, by);
  c.stroke();
  fillCircle(c, ox - 12, oy, 4, '#a16207');
  fillCircle(c, ox + 12, oy, 4, '#a16207');
  c.translate((ax + bx) / 2, (ay + by) / 2);
  c.rotate(sway);
  rr(c, -27, -5, 54, 11, 5);
  c.fillStyle = '#b45309';
  c.fill();
  rr(c, -27, -5, 54, 5, 3);
  c.fillStyle = '#d97706';
  c.fill();
  c.strokeStyle = 'rgba(69,26,3,0.5)';
  c.lineWidth = 1.4;
  rr(c, -27, -5, 54, 11, 5);
  c.stroke();
  c.restore();

  // Stepping stones toward the swing.
  const stones: readonly [number, number, number, number][] = [
    [86, 514, 34, 11],
    [124, 498, 28, 9],
    [160, 484, 24, 8],
    [192, 468, 20, 7],
  ];
  for (const [sx, sy, rx, ry] of stones) {
    fillEllipse(c, sx, sy + 3, rx, ry, 'rgba(20,83,45,0.3)');
    fillEllipse(c, sx, sy, rx, ry, '#d6d3d1');
  }

  // Flowers scattered across the lawn.
  const petals = ['#f472b6', '#fbbf24', '#ffffff', '#a78bfa', '#fb7185', '#38bdf8'];
  for (let i = 0; i < 20; i++) {
    const fx = 14 + ((i * 67 + 11) % 334);
    const fy = 386 + ((i * 53 + 7) % 114);
    if (fx > 140 && fx < 260 && fy < 420) continue;
    if (fx > 40 && fx < 110 && fy > 430) continue;
    flower(c, fx, fy, 4 + (i % 3), petals[i % petals.length] as string);
  }

  // Butterflies.
  butterfly(c, 262 + Math.sin(t / 1200) * 26, 300 + Math.sin(t / 700) * 16, '#f472b6', 0.5 + 0.5 * Math.sin(t / 110));
  butterfly(c, 132 + Math.sin(t / 1500 + 1) * 30, 300 + Math.cos(t / 800) * 14, '#fbbf24', 0.5 + 0.5 * Math.sin(t / 130 + 1));
}

export function drawScratchScene(c: C2D, scene: 'starry' | 'coast' | 'garden', animMs: number): void {
  c.save();
  c.beginPath();
  c.rect(0, 0, SCENE_W, SCENE_H);
  c.clip();
  if (scene === 'coast') drawCoast(c, animMs);
  else if (scene === 'garden') drawGarden(c, animMs);
  else drawStarry(c, animMs);
  c.restore();
}