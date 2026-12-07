# Gullwing Cup

[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/baladeirax/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/baladeirax/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

**Gullwing Cup** is a complete, original 5-a-side soccer game for the
[make.fun bounty "Make the best soccer game"](https://make.fun/bounty/best-soccer-game-20261207-1600).
It plays offline in a desktop browser from its own static files — no network,
no libraries, just canvas and a little synthesized sound.

## The game

Harbor Gulls (sky blue, you) against Ember Foxes (ember red, AI) on a
top-down pitch ringed by a crowd that jumps when a goal goes in. A match
lasts 90 seconds, shown as a 90-minute clock, and ends early at first to
3 goals — then the full-time screen names the winner of the Gullwing Cup.

## How to play

- **Move:** WASD or arrow keys (the gold-ringed Gull is yours; control passes
  to the Gull nearest the ball after a pass)
- **Pass:** Space — the ball travels with a visible trail to the teammate
  best placed ahead of you
- **Shoot:** hold X to charge, release to strike — a charged shot rises over
  the keeper
- **Sprint:** Shift — fast, but it burns stamina; jog to recover it
- **Mouse:** click to kick off, or to play again after full time

Depth comes from shaping a move rather than chasing the ball: pass, move
into space, pass again. The Foxes press your carrier to win it back, their
keeper shuffles along the goal mouth, and a tired player runs slower — so
spend your sprint where it counts.

## Structure

The game's own source is split into files with one clear job each, under
`game/src/`:

- `pitch.js` — the pitch: stripes, marked areas, goals, boards
- `ball.js` — ball physics: rolling, friction, pass trails, rising shots
- `teams.js` — the two squads: formations, pressing, tackling, stamina
- `input.js` — keyboard and mouse
- `match.js` — the clock, the score, goals, phases
- `crowd.js` — the stands, the goal celebration, confetti
- `shots.js` — the four deterministic screenshot states (`?shot=`)
- `main.js` — the main loop: play, pass, shoot, celebrate

Screenshots are real renders of the game's own code in headless Chromium:
kickoff, a mid-match pass, a goal celebration with the crowd reacting, and
the full-time screen. Each one is a deterministic state picked by a query
string — `?shot=kickoff`, `?shot=pass`, `?shot=goal`, `?shot=fulltime` —
so the same URL always renders the same picture.

## Run it

Serve `game/` with any static server and open `index.html` in desktop
Chrome, or run `node main.ts` with `MAKEFUN_OUTPUT_DIR` set to build the
entry's dossier.
