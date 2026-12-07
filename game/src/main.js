// main.js — the Gullwing Cup main loop: play, pass, shoot, celebrate.
//
// Harbor Gulls (you, sky blue) against Ember Foxes (AI, ember red), 5-a-side
// on a top-down pitch. A match lasts 90 seconds, shown as 90 minutes, and
// ends early at first to 3 goals. Pass to a teammate, sprint only when it
// matters — sprinting burns stamina — and shoot with a short wind-up: a
// charged shot rises over the keeper.

import { PITCH, GOALS, drawPitchBase, drawPitchMarkings, drawGoals, drawBoards } from './pitch.js';
import { kickBall, updateBall, drawBall, ballSpeed } from './ball.js';
import {
  TEAMS, makeTeam, movePlayerToward, controlledGull,
  stepTeamAI, tryTackle, drawPlayer,
} from './teams.js';
import { makeInput, readMove, clearEdges, clickedIn } from './input.js';
import {
  makeMatch, clockText, scoreText, kickOff,
  registerGoal, updateMatch, checkGoal, bounceBallInPitch, resultText, matchSummary,
} from './match.js';
import { makeCrowd, crowdCheer, updateCrowd, drawCrowd, makeConfetti, updateConfetti, drawConfetti } from './crowd.js';
import { makeWorld, applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = makeInput(canvas);

const world = makeWorld();
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
if (shotName) applyShot(world, shotName);

let lastTime = performance.now();

// ---- tiny synthesized sounds (WebAudio, no files) ----
let audio = null;
function beep(freq, seconds, type, gain) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain || 0.08, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
    osc.connect(amp);
    amp.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + seconds);
  } catch (e) { /* sound is decoration; a silent game still plays */ }
}
function whistle(times) {
  for (let i = 0; i < times; i++) {
    setTimeout(() => beep(2200, 0.22, 'square', 0.05), i * 260);
  }
}

// ---- passing and shooting ----
function nearestTeammateInDirection(me, team, dirX, dirY) {
  let best = null;
  let bestScore = Infinity;
  for (const mate of team.players) {
    if (mate === me || mate.keeper) continue;
    const dx = mate.x - me.x;
    const dy = mate.y - me.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) continue;
    const dot = (dx * dirX + dy * dirY) / dist;
    if (dot < 0.2) continue; // only teammates roughly ahead of the pass
    const score = dist - dot * 120;
    if (score < bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

function passBall(me, team) {
  const dirX = me.faceX;
  const dirY = me.faceY;
  const mate = nearestTeammateInDirection(me, team, dirX, dirY)
    || nearestTeammateInDirection(me, team, -dirX, -dirY);
  if (!mate) return;
  kickBall(world.ball, me.x, me.y, mate.x, mate.y, 470, 0, 'pass');
  world.ball.lastTouch = me.team;
  beep(520, 0.08, 'triangle', 0.06);
}

function shootBall(me, charge) {
  const goal = me.team === 'gulls' ? GOALS.right : GOALS.left;
  const aimY = goal.top + 14 + Math.random() * (goal.bottom - goal.top - 28);
  const power = 520 + charge * 420;
  const lift = 60 + charge * 190;
  kickBall(world.ball, me.x, me.y, goal.x, aimY, power, lift, 'shot');
  world.ball.lastTouch = me.team;
  me.windup = 0;
  beep(300 + charge * 300, 0.12, 'sawtooth', 0.05);
}

function resetKickoff(scoringTeam) {
  const { gulls, foxes, ball } = world;
  const freshGulls = makeTeam('gulls');
  const freshFoxes = makeTeam('foxes');
  // Keep the scores; rebuild the positions from scratch.
  freshGulls.score = gulls.score;
  freshFoxes.score = foxes.score;
  world.gulls = freshGulls;
  world.foxes = freshFoxes;
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = PITCH.y + PITCH.h / 2;
  ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
  ball.trail = []; ball.trailKind = 'none';
  const conceding = scoringTeam === 'gulls' ? freshFoxes : freshGulls;
  ball.carrier = conceding.players[3];
  ball.lastTouch = conceding.team;
  world.controlled = controlledGull(freshGulls, ball);
  world.confetti = [];
}

// ---- one frame of play ----
function step(dt) {
  const { gulls, foxes, ball, match, crowd } = world;
  world.now += dt;
  updateCrowd(crowd, dt);
  updateConfetti(world.confetti, dt);

  if (match.phase === 'title') {
    if (input.click || input.keys.has('start')) kickOff(match);
    return;
  }
  if (match.phase === 'fulltime') {
    if (input.click || input.keys.has('start')) location.reload();
    return;
  }

  const resumed = updateMatch(match, gulls, foxes, dt);
  if (resumed) resetKickoff(match.scorer);

  if (match.phase === 'goal') {
    // Everyone on the scoring team celebrates; the ball stays in the net.
    for (const p of [...gulls.players, ...foxes.players]) {
      if (p.team === match.scorer) p.celebrate = Math.max(p.celebrate, 0.1);
    }
    return;
  }

  // --- your Gull: move, pass, shoot ---
  const me = world.controlled || controlledGull(gulls, ball);
  world.controlled = me;
  const move = readMove(input);
  const sprint = input.keys.has('sprint');
  if (me) {
    if (ball.carrier === me) {
      movePlayerToward(me, me.x + move.x * 60, me.y + move.y * 60, dt, sprint && (move.x !== 0 || move.y !== 0));
      if (move.x !== 0 || move.y !== 0) { me.faceX = move.x; me.faceY = move.y; }
      if (input.passPressed) passBall(me, gulls);
      if (input.shootHeld) me.windup = Math.min(1, me.windup + dt * 2.2);
      if (input.shootReleased && me.windup > 0.05) shootBall(me, me.windup);
      else if (input.shootReleased) me.windup = 0;
    } else {
      // Off the ball, drift toward your formation spot.
      movePlayerToward(me, PITCH.x + me.spotX * PITCH.w, PITCH.y + me.spotY * PITCH.h, dt, false);
      me.windup = 0;
    }
  }

  // --- the other Gulls drift to their spots ---
  for (const p of gulls.players) {
    if (p === me || p.keeper) continue;
    if (ball.carrier && ball.carrier.team === 'gulls' && ball.carrier !== p) {
      const dir = 1;
      movePlayerToward(p, PITCH.x + p.spotX * PITCH.w + dir * 50, PITCH.y + p.spotY * PITCH.h, dt, false);
    }
  }
  // Gulls keeper tracks the ball along the goal mouth.
  const gk = gulls.players[0];
  const gkY = PITCH.y + PITCH.h / 2 + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.42;
  movePlayerToward(gk, PITCH.x + 14, Math.max(GOALS.left.top + 8, Math.min(GOALS.left.bottom - 8, gkY)), dt, false);

  // --- Foxes AI: press when you have it, build when they do ---
  const foxesHaveIt = ball.carrier && ball.carrier.team === 'foxes';
  stepTeamAI(foxes, ball, GOALS.left, GOALS.right, foxesHaveIt, dt, world.now);

  // --- the Fox with the ball looks for a pass or a shot ---
  if (foxesHaveIt) {
    const carrier = ball.carrier;
    const distToGoal = Math.hypot(carrier.x - GOALS.left.x, carrier.y - (PITCH.y + PITCH.h / 2));
    if (distToGoal < 260 && carrier.windup <= 0) carrier.windup = 0.01;
    if (carrier.windup > 0) {
      carrier.windup += dt * 2.0;
      if (carrier.windup >= 0.55) shootBall(carrier, carrier.windup);
    } else if (Math.random() < dt * 0.5) {
      // Pick a teammate upfield and pass.
      const mates = foxes.players.filter((p) => p !== carrier && !p.keeper);
      const mate = mates[Math.floor(Math.random() * mates.length)];
      kickBall(ball, carrier.x, carrier.y, mate.x, mate.y, 440, 0, 'pass');
      ball.lastTouch = 'foxes';
    }
  }

  // --- loose ball: the nearest player of either side claims it ---
  updateBall(ball, dt);
  bounceBallInPitch(ball);
  if (!ball.carrier && ball.z === 0 && ballSpeed(ball) < 260) {
    for (const p of [...gulls.players, ...foxes.players]) {
      if (Math.hypot(p.x - ball.x, p.y - ball.y) < 20) {
        ball.carrier = p;
        ball.lastTouch = p.team;
        ball.vx = 0; ball.vy = 0;
        break;
      }
    }
  }
  // A completed pass hands you control of the receiver.
  if (ball.carrier && ball.carrier.team === 'gulls' && !ball.carrier.keeper) {
    world.controlled = ball.carrier;
  }

  // --- tackles: a Fox close to your carrier can win it back ---
  for (const fox of foxes.players) {
    if (tryTackle(fox, ball, dt)) {
      world.controlled = controlledGull(gulls, ball);
      break;
    }
  }
  // Your controlled Gull can press too, when the Foxes have it.
  if (me && ball.carrier && ball.carrier.team === 'foxes') {
    if (tryTackle(me, ball, dt)) world.controlled = me;
  }

  // --- goals ---
  const scorer = checkGoal(ball);
  if (scorer) {
    const team = scorer === 'gulls' ? gulls : foxes;
    team.score += 1;
    const scorerName = ball.lastTouch === scorer.team && ball.carrier
      ? ball.carrier.name
      : team.players[3].name;
    registerGoal(match, scorer, scorerName);
    crowdCheer(crowd, 1);
    world.confetti = makeConfetti(
      scorer === 'gulls' ? PITCH.x + PITCH.w - 120 : PITCH.x + 120,
      PITCH.y + PITCH.h / 2, 110,
    );
    for (const p of team.players) p.celebrate = 2.4;
    beep(880, 0.5, 'triangle', 0.09);
    whistle(1);
  }
}

// ---- drawing ----
function drawScoreboard() {
  const { gulls, foxes, match } = world;
  const w = 420;
  const x = (1280 - w) / 2;
  ctx.fillStyle = 'rgba(8,24,14,0.88)';
  ctx.fillRect(x, 8, w, 52);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, 8, w, 52);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = TEAMS.gulls.color;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('GUL', x + 52, 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(scoreText(gulls, foxes), x + w / 2, 30);
  ctx.fillStyle = TEAMS.foxes.color;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('FOX', x + w - 52, 30);

  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`GULLWING CUP  ·  ${clockText(match)}`, x + w / 2, 50);
}

function drawBanner(text, sub, color) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(8,24,14,0.72)';
  ctx.fillRect(0, 250, 1280, 150);
  ctx.fillStyle = color || '#ffd23f';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText(text, 640, 305);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(sub, 640, 360);
  }
  ctx.restore();
}

function drawButton(label, x, y, w, h) {
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#12351d';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
}

function draw() {
  const { gulls, foxes, ball, match, crowd } = world;
  ctx.clearRect(0, 0, 1280, 720);
  ctx.fillStyle = '#0c2b16';
  ctx.fillRect(0, 0, 1280, 720);
  drawCrowd(ctx, crowd, world.now);
  drawPitchBase(ctx);
  drawPitchMarkings(ctx);
  drawBoards(ctx);
  drawGoals(ctx);
  drawConfetti(ctx, world.confetti);

  // Players, sorted so lower ones draw over higher ones.
  const all = [...gulls.players, ...foxes.players].sort((a, b) => a.y - b.y);
  for (const p of all) {
    const jumping = p.celebrate > 0 ? Math.abs(Math.sin(world.now * 10 + p.index)) * 10 : 0;
    const savedY = p.y;
    p.y -= jumping;
    drawPlayer(ctx, p, p === world.controlled && match.phase === 'playing');
    p.y = savedY;
  }
  drawBall(ctx, ball);
  drawScoreboard();

  // Stamina bar for the player you control.
  if (world.controlled && match.phase === 'playing') {
    const me = world.controlled;
    ctx.fillStyle = 'rgba(8,24,14,0.75)';
    ctx.fillRect(24, 668, 220, 30);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`STAMINA  ${me.name.toUpperCase()}`, 34, 683);
    ctx.fillStyle = me.stamina < 30 ? '#ff5040' : '#7bc96f';
    ctx.fillRect(150, 676, 84 * (me.stamina / 100), 14);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.strokeRect(150, 676, 84, 14);
  }

  if (match.phase === 'title') {
    ctx.fillStyle = 'rgba(8,24,14,0.42)';
    ctx.fillRect(0, 0, 1280, 720);
    drawBanner('GULLWING CUP', 'Harbor Gulls vs Ember Foxes  ·  90 seconds, first to 3', '#ffd23f');
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Move with WASD or arrows · Space to pass · X to shoot (hold to charge) · Shift to sprint', 640, 430);
    drawButton('KICK OFF', 540, 470, 200, 56);
    if (clickedIn(input, 540, 470, 200, 56)) kickOff(match);
  } else if (match.phase === 'goal') {
    drawBanner('GOAL!', `${match.scorerName} scores for ${TEAMS[match.scorer].name}  ·  ${scoreText(gulls, foxes)}`, '#ffd23f');
  } else if (match.phase === 'fulltime') {
    ctx.fillStyle = 'rgba(8,24,14,0.6)';
    ctx.fillRect(0, 0, 1280, 720);
    drawBanner('FULL TIME', `${resultText(gulls, foxes)}   ${scoreText(gulls, foxes)}`, '#ffffff');
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(matchSummary(gulls, foxes, match), 640, 400);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Click anywhere to play again', 640, 430);
    drawButton('PLAY AGAIN', 530, 470, 220, 56);
  }
}

// ---- the loop ----
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  step(dt);
  draw();
  clearEdges(input);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
