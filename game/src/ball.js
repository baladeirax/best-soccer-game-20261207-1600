// ball.js — the match ball: rolling, friction, pass trails and rising shots.
//
// The ball lives in world coordinates with a velocity and a height (z). A shot
// lifts it off the turf: its shadow stays on the ground while the drawn ball
// rises, which is what makes a shot read as a shot.

export function makeBall(x, y) {
  return {
    x, y, z: 0, vz: 0,
    vx: 0, vy: 0,
    trail: [],          // recent positions, drawn as a fading pass trail
    trailKind: 'none',  // 'pass' | 'shot' | 'none'
    trailAge: 0,
    carrier: null,      // player currently dribbling, or null when loose
    lastTouch: null,    // team that last touched it
    spin: 0,
  };
}

/** Kick the ball from (x, y) toward (tx, ty) at speed, optionally lifting it. */
export function kickBall(ball, x, y, tx, ty, speed, lift, kind) {
  const dx = tx - x;
  const dy = ty - y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = lift;
  ball.carrier = null;
  ball.trail = [{ x, y }];
  ball.trailKind = kind;
  ball.trailAge = 0;
}

/** Step the ball one frame: roll, slow down, fall back to the turf. */
export function updateBall(ball, dt) {
  if (ball.carrier) {
    ball.x = ball.carrier.x + ball.carrier.faceX * 16;
    ball.y = ball.carrier.y + ball.carrier.faceY * 16;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    // A caught ball leaves no trail behind: the trail belongs to the pass.
    ball.trail = [];
    ball.trailKind = 'none';
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= 520 * dt; // gravity pulls a rising shot back down
  if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  // Rolling friction on the turf; a ball in the air keeps more of its pace.
  const drag = ball.z > 2 ? 0.35 : 1.6;
  const slow = Math.max(0, 1 - drag * dt);
  ball.vx *= slow;
  ball.vy *= slow;
  if (Math.hypot(ball.vx, ball.vy) < 6) { ball.vx = 0; ball.vy = 0; }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;

  if (ball.trailKind !== 'none') {
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 22) ball.trail.shift();
    ball.trailAge += dt;
    if (ball.trailAge > 0.9 || (Math.hypot(ball.vx, ball.vy) < 40 && ball.z === 0)) {
      ball.trailKind = 'none';
      ball.trail = [];
    }
  }
}

/** The ball's speed along the ground, for the HUD and the AI. */
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** Draw the trail first, then the shadow, then the ball itself. */
export function drawBall(ctx, ball) {
  if (ball.trailKind !== 'none' && ball.trail.length > 1) {
    ctx.lineCap = 'round';
    for (let i = 1; i < ball.trail.length; i++) {
      const t = i / ball.trail.length;
      ctx.strokeStyle = ball.trailKind === 'shot'
        ? `rgba(255,214,64,${0.25 + t * 0.75})`
        : `rgba(255,255,255,${0.25 + t * 0.6})`;
      ctx.lineWidth = 2 + t * 5;
      ctx.beginPath();
      ctx.moveTo(ball.trail[i - 1].x, ball.trail[i - 1].y);
      ctx.lineTo(ball.trail[i].x, ball.trail[i].y);
      ctx.stroke();
    }
  }

  const lift = ball.z;
  const scale = 1 + lift / 160;
  // Shadow stays on the turf.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 3, 9 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  const by = ball.y - lift;
  const r = 8.5 * scale;
  ctx.save();
  ctx.translate(ball.x, by);
  ctx.rotate(ball.spin);
  ctx.fillStyle = '#f8faf5';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d2733';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.fillStyle = '#1d2733';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
