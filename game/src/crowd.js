// crowd.js — the stands around the pitch and the crowd's reaction.
//
// Four stands of tiny supporters ring the pitch. They sway gently all match,
// and when a goal goes in they jump: each fan gets a random-ish hop from a
// seeded shuffle, so the celebration looks the same every time it is shown.

import { PITCH } from './pitch.js';

// A small deterministic shuffle, so the crowd is the same on every load.
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SHIRTS = ['#f2f2f2', '#ffd23f', '#e0522f', '#2fa8e0', '#7bc96f', '#ff8fb3', '#9b7ede'];

export function makeCrowd() {
  const rand = mulberry32(20261207);
  const fans = [];
  const { x, y, w, h } = PITCH;
  const rows = [
    { x0: x - 62, y0: y - 58, dx: 13, dy: 13, cols: Math.floor((w + 124) / 13), rows: 3 }, // north stand
    { x0: x - 62, y0: y + h + 26, dx: 13, dy: 13, cols: Math.floor((w + 124) / 13), rows: 3 }, // south stand
    { x0: x - 62, y0: y + 4, dx: 13, dy: 13, cols: 3, rows: Math.floor(h / 13) }, // west stand
    { x0: x + w + 30, y0: y + 4, dx: 13, dy: 13, cols: 3, rows: Math.floor(h / 13) }, // east stand
  ];
  for (const stand of rows) {
    for (let r = 0; r < stand.rows; r++) {
      for (let c = 0; c < stand.cols; c++) {
        fans.push({
          x: stand.x0 + c * stand.dx + (r % 2) * 5,
          y: stand.y0 + r * stand.dy,
          shirt: SHIRTS[Math.floor(rand() * SHIRTS.length)],
          hop: rand() * Math.PI * 2,   // phase of the goal jump
          sway: rand() * Math.PI * 2,  // phase of the idle sway
          jump: 0,                     // 0..1, how high the fan is jumping
        });
      }
    }
  }
  return { fans, excitement: 0 };
}

/** Raise the excitement after a goal; it fades back to a murmur. */
export function crowdCheer(crowd, amount) {
  crowd.excitement = Math.min(1, crowd.excitement + amount);
}

export function updateCrowd(crowd, dt) {
  crowd.excitement = Math.max(0, crowd.excitement - dt * 0.25);
}

/** Draw the stands (dark green banks) and every fan as a head and shoulders. */
export function drawCrowd(ctx, crowd, now) {
  const { x, y, w, h } = PITCH;
  ctx.fillStyle = '#123f22';
  ctx.fillRect(x - 78, y - 72, w + 156, 58);
  ctx.fillRect(x - 78, y + h + 14, w + 156, 58);
  ctx.fillRect(x - 78, y - 14, 58, h + 28);
  ctx.fillRect(x + w + 20, y - 14, 58, h + 28);
  ctx.fillStyle = '#0c2b16';
  ctx.fillRect(x - 78, y - 72, w + 156, 6);
  ctx.fillRect(x - 78, y + h + 66, w + 156, 6);

  for (const fan of crowd.fans) {
    const jumping = crowd.excitement > 0.05;
    // A slow wave sweeps the stands when the crowd is up.
    const wave = jumping ? Math.max(0, Math.sin(now * 2.4 - fan.x * 0.012)) * 6 * crowd.excitement : 0;
    const hop = jumping
      ? Math.abs(Math.sin(now * 9 + fan.hop)) * 12 * crowd.excitement + wave
      : Math.sin(now * 1.6 + fan.sway) * 1.2;
    const fy = fan.y - hop;
    ctx.fillStyle = fan.shirt;
    ctx.beginPath();
    ctx.arc(fan.x, fy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(fan.x, fy - 5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    if (jumping && hop > 6) {
      // Arms up in the air.
      ctx.strokeStyle = fan.shirt;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fan.x - 3, fy - 2);
      ctx.lineTo(fan.x - 7, fy - 10);
      ctx.moveTo(fan.x + 3, fy - 2);
      ctx.lineTo(fan.x + 7, fy - 10);
      ctx.stroke();
    }
  }
}

/** A burst of confetti over the pitch when a goal is scored. */
export function makeConfetti(x, y, count) {
  const rand = mulberry32(777);
  const pieces = [];
  const colors = ['#ffd23f', '#2fa8e0', '#e0522f', '#ffffff', '#7bc96f'];
  for (let i = 0; i < count; i++) {
    pieces.push({
      x: x + (rand() - 0.5) * 420,
      y: y + (rand() - 0.5) * 120,
      vx: (rand() - 0.5) * 60,
      vy: 30 + rand() * 90,
      color: colors[Math.floor(rand() * colors.length)],
      size: 4 + rand() * 5,
      spin: rand() * Math.PI * 2,
    });
  }
  return pieces;
}

export function updateConfetti(pieces, dt) {
  for (const piece of pieces) {
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.vy += 26 * dt;
    piece.spin += dt * 6;
  }
}

export function drawConfetti(ctx, pieces) {
  for (const piece of pieces) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.spin);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
}
