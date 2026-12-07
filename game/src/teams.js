// teams.js — the two squads: Harbor Gulls (you, sky blue) and Ember Foxes
// (the AI, ember red). 5-a-side: one keeper and four outfield players each.
//
// The AI is deliberately simple and readable: defenders hold a shape, the
// nearest Fox presses the ball carrier, and the keeper guards the goal mouth.
// The Gulls you do not control drift back toward their formation spots, so
// shaping a move — pass, move, pass again — beats chasing the ball.

import { PITCH, GOALS } from './pitch.js';

export const TEAMS = {
  gulls: {
    name: 'Harbor Gulls', short: 'GUL', color: '#2fa8e0', trim: '#ffffff', dark: '#0f5f8a',
  },
  foxes: {
    name: 'Ember Foxes', short: 'FOX', color: '#e0522f', trim: '#ffd166', dark: '#8a2a12',
  },
};

// Formation spots as fractions of the pitch (0..1 across, 0..1 down), from the
// left goal's point of view; the Foxes mirror them.
const SPOTS = [
  { x: 0.06, y: 0.50, keeper: true },
  { x: 0.30, y: 0.22 },
  { x: 0.30, y: 0.78 },
  { x: 0.52, y: 0.38 },
  { x: 0.52, y: 0.62 },
];

const NAMES = {
  gulls: ['Marlow', 'Kite', 'Brine', 'Sol', 'Wren'],
  foxes: ['Ash', 'Rowan', 'Cinder', 'Flint', 'Ember'],
};

export function makePlayer(team, index, x, y) {
  const spot = SPOTS[index];
  return {
    team, index,
    name: NAMES[team][index],
    number: index + 1,
    x, y,
    homeX: x, homeY: y,
    spotX: spot.x, spotY: spot.y,
    keeper: !!spot.keeper,
    faceX: team === 'gulls' ? 1 : -1, faceY: 0,
    speed: 0,
    stamina: 100,       // sprint drains it, jogging restores it
    sprinting: false,
    windup: 0,          // >0 while a shot is being charged
    tackleCooldown: 0,
    celebrate: 0,       // >0 while celebrating a goal
  };
}

export function makeTeam(team) {
  const players = [];
  for (let i = 0; i < 5; i++) {
    const spot = SPOTS[i];
    const x = team === 'gulls'
      ? PITCH.x + spot.x * PITCH.w
      : PITCH.x + (1 - spot.x) * PITCH.w;
    const y = PITCH.y + spot.y * PITCH.h;
    players.push(makePlayer(team, i, x, y));
  }
  return { team, players, score: 0 };
}

/** A player's top speed: sprinting is fast but burns stamina. */
export function playerTopSpeed(p) {
  const base = p.keeper ? 165 : 195;
  const tired = p.stamina < 25 ? 0.75 : 1;
  return base * tired * (p.sprinting && p.stamina > 0 ? 1.45 : 1);
}

/** Move a player toward (tx, ty) at up to top speed; returns distance left. */
export function movePlayerToward(p, tx, ty, dt, sprint) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return 0;
  p.sprinting = sprint && dist > 24;
  const speed = playerTopSpeed(p);
  const step = Math.min(dist, speed * dt);
  p.x += (dx / dist) * step;
  p.y += (dy / dist) * step;
  p.faceX = dx / dist;
  p.faceY = dy / dist;
  p.speed = step / dt;
  drainStamina(p, dt);
  return dist - step;
}

function drainStamina(p, dt) {
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - 26 * dt);
  else p.stamina = Math.min(100, p.stamina + 11 * dt);
}

/** The outfield Gull nearest the ball — the one you control. */
export function controlledGull(gulls, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const p of gulls.players) {
    if (p.keeper) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) { bestDist = d; best = p; }
  }
  return best;
}

/** The Fox nearest the ball, for pressing. */
function nearestFox(foxes, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const p of foxes.players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) { bestDist = d; best = p; }
  }
  return best;
}

/**
 * One AI step for a team that is not under your control. `attackGoal` is the
 * goal this team shoots at; `defendGoal` the one it guards. `hasBall` says
 * whether the team owns the ball right now.
 */
export function stepTeamAI(team, ball, attackGoal, defendGoal, hasBall, dt, now) {
  const presser = nearestFox(team, ball);
  for (const p of team.players) {
    if (p.celebrate > 0) { p.celebrate -= dt; continue; }
    if (p.tackleCooldown > 0) p.tackleCooldown -= dt;

    if (p.keeper) {
      // The keeper shuffles along the goal mouth, tracking the ball.
      const targetY = PITCH.y + PITCH.h / 2 + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.42;
      const gx = team.team === 'gulls' ? PITCH.x + 14 : PITCH.x + PITCH.w - 14;
      movePlayerToward(p, gx, clamp(targetY, defendGoal.top + 8, defendGoal.bottom - 8), dt, false);
      continue;
    }

    if (hasBall && ball.carrier && ball.carrier.team === team.team) {
      // Off the ball: push up the pitch and offer a passing lane.
      const dir = attackGoal.x > PITCH.x + PITCH.w / 2 ? 1 : -1;
      const tx = PITCH.x + (p.spotX * PITCH.w + dir * 60);
      const ty = PITCH.y + p.spotY * PITCH.h + Math.sin(now * 0.8 + p.index) * 14;
      movePlayerToward(p, tx, ty, dt, false);
      continue;
    }

    if (p === presser && ball.carrier && ball.carrier.team !== team.team) {
      // Press: the nearest Fox hunts the ball carrier to win it back.
      movePlayerToward(p, ball.x, ball.y, dt, true);
    } else {
      // Hold the shape, shifted a little toward the ball.
      const shift = (ball.x - (PITCH.x + PITCH.w / 2)) * 0.18;
      const tx = PITCH.x + p.spotX * PITCH.w + (team.team === 'foxes' ? -shift : shift);
      const ty = PITCH.y + p.spotY * PITCH.h + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.12;
      movePlayerToward(p, tx, ty, dt, false);
    }
  }
}

/** A defender close enough to a carrier can win the ball with a tackle. */
export function tryTackle(defender, ball, dt) {
  if (!ball.carrier || ball.carrier.team === defender.team) return false;
  if (defender.tackleCooldown > 0) return false;
  const d = Math.hypot(defender.x - ball.x, defender.y - ball.y);
  if (d < 26) {
    defender.tackleCooldown = 1.1;
    defender.stamina = Math.max(0, defender.stamina - 8); // a lunge costs legs
    ball.carrier = defender;
    ball.lastTouch = defender.team;
    return true;
  }
  return false;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** Draw one player: kit circle, number, facing tick, stamina ring when low. */
export function drawPlayer(ctx, p, isControlled) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 9, 13, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body: kit colour with a trim ring, number on the shirt.
  ctx.fillStyle = team.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);

  // Direction tick: where the player is facing.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + p.faceX * 14, p.y + p.faceY * 14);
  ctx.lineTo(p.x + p.faceX * 20, p.y + p.faceY * 20);
  ctx.stroke();

  // The player you control gets a gold ring; a charging shot gets a glow.
  if (isControlled) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (p.windup > 0) {
    ctx.strokeStyle = `rgba(255,210,63,${0.5 + p.windup})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 23 + p.windup * 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Tired legs: a thin red arc when stamina is low.
  if (p.stamina < 30) {
    ctx.strokeStyle = 'rgba(255,80,60,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 16, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
    ctx.stroke();
  }
}
