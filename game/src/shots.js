// shots.js — the four deterministic screenshot states, picked by ?shot=.
//
//   ?shot=kickoff  — both teams lined up for kick-off, 0–0, clock 00'
//   ?shot=pass     — mid-match, a Gulls pass travelling with its trail, 1–0, 34'
//   ?shot=goal     — a goal just scored, crowd jumping, confetti, GOAL! banner
//   ?shot=fulltime — the full-time screen after a 2–1 Gulls win
//
// Each state rebuilds the same world from fixed numbers, so the same URL
// always renders the same picture. Live play (no ?shot) starts at the title.

import { PITCH } from './pitch.js';
import { makeBall, kickBall } from './ball.js';
import { makeTeam } from './teams.js';
import { makeMatch } from './match.js';
import { makeCrowd, crowdCheer, makeConfetti } from './crowd.js';

export function makeWorld() {
  const gulls = makeTeam('gulls');
  const foxes = makeTeam('foxes');
  const ball = makeBall(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2);
  const match = makeMatch();
  const crowd = makeCrowd();
  return {
    gulls, foxes, ball, match, crowd,
    confetti: [],
    controlled: null,
    now: 0,
  };
}

/** Apply a named screenshot state to a fresh world. Returns the state name. */
export function applyShot(world, name) {
  const { gulls, foxes, ball, match, crowd } = world;
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;

  if (name === 'pass') {
    match.phase = 'playing';
    match.elapsed = 34;
    gulls.score = 1;
    // A Gulls midfielder has just played a through ball down the right.
    const passer = gulls.players[3];
    const receiver = gulls.players[4];
    passer.x = cx - 90; passer.y = cy + 40;
    receiver.x = cx + 210; receiver.y = cy - 90;
    receiver.faceX = 1; receiver.faceY = -0.4;
    const fox = foxes.players[2];
    fox.x = cx + 60; fox.y = cy + 90;
    ball.x = cx - 40; ball.y = cy + 10;
    kickBall(ball, passer.x, passer.y, receiver.x, receiver.y, 430, 0, 'pass');
    ball.x = cx - 40; ball.y = cy + 10;
    ball.lastTouch = 'gulls';
    ball.trail = [
      { x: passer.x, y: passer.y },
      { x: cx - 130, y: cy + 26 },
      { x: cx - 40, y: cy + 10 },
    ];
    world.controlled = receiver;
    return 'pass';
  }

  if (name === 'goal') {
    match.phase = 'goal';
    match.phaseTime = 1.1;
    match.scorer = 'gulls';
    match.scorerName = 'Sol';
    match.message = 'GOAL!';
    match.elapsed = 57;
    gulls.score = 2;
    foxes.score = 1;
    // The scorer wheels away in celebration; the ball rests in the net.
    const scorer = gulls.players[3];
    scorer.x = PITCH.x + PITCH.w - 190;
    scorer.y = cy - 60;
    scorer.celebrate = 2.2;
    scorer.faceX = -1; scorer.faceY = 0;
    ball.x = PITCH.x + PITCH.w + 12;
    ball.y = cy + 10;
    ball.vx = 0; ball.vy = 0;
    crowdCheer(crowd, 1);
    world.confetti = makeConfetti(PITCH.x + PITCH.w - 160, cy - 80, 90);
    world.controlled = scorer;
    return 'goal';
  }

  if (name === 'fulltime') {
    match.phase = 'fulltime';
    match.phaseTime = 1.2;
    match.elapsed = 90;
    match.whistle = 0;
    gulls.score = 2;
    foxes.score = 1;
    // Players applaud the crowd; the ball sits on the centre spot.
    for (const p of [...gulls.players, ...foxes.players]) {
      p.x = p.homeX + (p.team === 'gulls' ? -40 : 40);
      p.y = p.homeY;
      p.faceY = p.y < cy ? 1 : -1;
    }
    ball.x = cx; ball.y = cy;
    crowdCheer(crowd, 0.6);
    return 'fulltime';
  }

  // Default: kickoff.
  match.phase = 'title';
  match.elapsed = 0;
  ball.x = cx; ball.y = cy;
  world.controlled = gulls.players[3];
  return 'kickoff';
}
