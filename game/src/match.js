// match.js — the match clock, the score and the phases of a Gullwing Cup game.
//
// A match is 90 seconds of play, shown as a 90-minute clock, and ends early
// at first to 3 goals. Phases: 'title' (before kick-off), 'playing',
// 'goal' (a short celebration after the ball crosses the line) and
// 'fulltime'. The clock only runs while the ball is live.

import { PITCH, GOALS } from './pitch.js';

export const MATCH_SECONDS = 90;
export const WINNING_GOALS = 3;

export function makeMatch() {
  return {
    phase: 'title',
    elapsed: 0,          // seconds of play so far
    phaseTime: 0,        // seconds inside the current phase
    scorer: null,        // team that scored the last goal
    scorerName: '',
    message: '',
    whistle: 0,          // >0 just after a whistle, for the banner
  };
}

/** The clock as a football minute: 90 seconds of play read as 90 minutes. */
export function clockText(match) {
  const minute = Math.min(90, Math.floor((match.elapsed / MATCH_SECONDS) * 90) + 1);
  return `${String(minute).padStart(2, '0')}'`;
}

export function scoreText(gulls, foxes) {
  return `${gulls.score} — ${foxes.score}`;
}

/** Start the match from the title screen. */
export function kickOff(match) {
  match.phase = 'playing';
  match.phaseTime = 0;
  match.message = '';
}

/** The ball crossed a goal line inside the mouth: record the goal. */
export function registerGoal(match, team, scorerName) {
  match.phase = 'goal';
  match.phaseTime = 0;
  match.scorer = team;
  match.scorerName = scorerName;
  match.message = 'GOAL!';
}

/** Step the clock and the phase timers; returns true when play resumes. */
export function updateMatch(match, gulls, foxes, dt) {
  match.phaseTime += dt;
  if (match.phase === 'playing') {
    match.elapsed += dt;
    if (match.elapsed >= MATCH_SECONDS || gulls.score >= WINNING_GOALS || foxes.score >= WINNING_GOALS) {
      match.phase = 'fulltime';
      match.phaseTime = 0;
      match.whistle = 1.6;
    }
  } else if (match.phase === 'goal') {
    if (match.phaseTime >= 2.6) {
      match.phase = 'playing';
      match.phaseTime = 0;
      match.message = '';
      return true;
    }
  } else if (match.phase === 'fulltime') {
    if (match.whistle > 0) match.whistle -= dt;
  }
  return false;
}

/** Did the ball cross a goal line inside the goal mouth? Returns the scorer. */
export function checkGoal(ball) {
  if (ball.z > 26) return null; // a ball high over the bar is not a goal
  if (ball.x < GOALS.left.x && ball.y > GOALS.left.top && ball.y < GOALS.left.bottom) return 'foxes';
  if (ball.x > GOALS.right.x && ball.y > GOALS.right.top && ball.y < GOALS.right.bottom) return 'gulls';
  return null;
}

/** Keep the ball inside the pitch, bouncing off the touchlines and the goal
 *  frames, but let it through the mouth of a goal. */
export function bounceBallInPitch(ball) {
  const { x, y, w, h } = PITCH;
  const r = 9;
  if (ball.y < y + r) { ball.y = y + r; ball.vy = Math.abs(ball.vy) * 0.55; }
  if (ball.y > y + h - r) { ball.y = y + h - r; ball.vy = -Math.abs(ball.vy) * 0.55; }
  const inMouth = ball.y > GOALS.left.top && ball.y < GOALS.left.bottom;
  if (!inMouth) {
    if (ball.x < x + r) { ball.x = x + r; ball.vx = Math.abs(ball.vx) * 0.55; }
    if (ball.x > x + w - r) { ball.x = x + w - r; ball.vx = -Math.abs(ball.vx) * 0.55; }
  } else if (ball.x < x - 18) {
    ball.x = x - 18;
    ball.vx = Math.abs(ball.vx) * 0.3;
  } else if (ball.x > x + w + 18) {
    ball.x = x + w + 18;
    ball.vx = -Math.abs(ball.vx) * 0.3;
  }
}

/** Who won, for the full-time screen. */
export function resultText(gulls, foxes) {
  if (gulls.score > foxes.score) return 'Harbor Gulls win the Gullwing Cup!';
  if (foxes.score > gulls.score) return 'Ember Foxes take the Gullwing Cup.';
  return 'Honours even — a draw in the Gullwing Cup.';
}

/** One line for the record books: score and the winning condition. */
export function matchSummary(gulls, foxes, match) {
  return `Gulls ${gulls.score}–${foxes.score} Foxes  ·  90 seconds, first to 3`;
}
