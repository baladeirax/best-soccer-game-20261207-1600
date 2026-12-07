// pitch.js — draws the Gullwing Cup pitch: mown stripes, marked areas, goals.
//
// The pitch is a rectangle of world coordinates PITCH.w x PITCH.h, centred in
// the canvas with crowd stands around it. Everything else in the game reads
// these same numbers, so a goal line is a goal line everywhere.

export const PITCH = {
  x: 96, y: 84, w: 1088, h: 512,
  goalDepth: 26, goalHalf: 62,
};

export const GOALS = {
  left: { x: PITCH.x, top: PITCH.y + PITCH.h / 2 - PITCH.goalHalf, bottom: PITCH.y + PITCH.h / 2 + PITCH.goalHalf },
  right: { x: PITCH.x + PITCH.w, top: PITCH.y + PITCH.h / 2 - PITCH.goalHalf, bottom: PITCH.y + PITCH.h / 2 + PITCH.goalHalf },
};

const LINE = 'rgba(255,255,255,0.92)';

/** Mown stripes and the outer touchline, in alternating greens. */
export function drawPitchBase(ctx) {
  const { x, y, w, h } = PITCH;
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f8f4e' : '#2a8347';
    ctx.fillRect(x + (w / 10) * i, y, w / 10 + 1, h);
  }
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
}

/** Centre line, centre circle and spot, penalty and six-yard boxes, corners. */
export function drawPitchMarkings(ctx) {
  const { x, y, w, h } = PITCH;
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.strokeStyle = LINE;
  ctx.fillStyle = LINE;
  ctx.lineWidth = 3;

  // Halfway line.
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(cx, y + h);
  ctx.stroke();

  // Centre circle and spot.
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes (150 deep, 260 wide) and six-yard boxes (64 deep, 150 wide).
  for (const side of [-1, 1]) {
    const bx = side < 0 ? x : x + w - 150;
    ctx.strokeRect(bx, cy - 130, 150, 260);
    const gx = side < 0 ? x : x + w - 64;
    ctx.strokeRect(gx, cy - 75, 64, 150);
    // Penalty spot and arc.
    const px = side < 0 ? x + 108 : x + w - 108;
    ctx.beginPath();
    ctx.arc(px, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    const arcStart = side < 0 ? -Math.PI / 3 : Math.PI * 2 / 3;
    const arcEnd = side < 0 ? Math.PI / 3 : Math.PI * 4 / 3;
    ctx.arc(px, cy, 62, arcStart, arcEnd);
    ctx.stroke();
  }

  // Corner arcs.
  for (const [cornerX, cornerY, start] of [
    [x, y, 0], [x + w, y, Math.PI / 2], [x + w, y + h, Math.PI], [x, y + h, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cornerX, cornerY, 14, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

/** The two goals: white posts, a net drawn as a fine grid, and a shadow. */
export function drawGoals(ctx) {
  const { goalDepth } = PITCH;
  for (const [goal, side] of [[GOALS.left, -1], [GOALS.right, 1]]) {
    const gx = side < 0 ? goal.x - goalDepth : goal.x;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(gx, goal.top + 6, goalDepth, goal.bottom - goal.top);
    ctx.fillStyle = '#f4f6f2';
    ctx.fillRect(gx, goal.top, goalDepth, goal.bottom - goal.top);
    // Net mesh.
    ctx.strokeStyle = 'rgba(40,60,50,0.55)';
    ctx.lineWidth = 1;
    for (let nx = gx + 5; nx < gx + goalDepth; nx += 6) {
      ctx.beginPath(); ctx.moveTo(nx, goal.top); ctx.lineTo(nx, goal.bottom); ctx.stroke();
    }
    for (let ny = goal.top + 6; ny < goal.bottom; ny += 6) {
      ctx.beginPath(); ctx.moveTo(gx, ny); ctx.lineTo(gx + goalDepth, ny); ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(goal.x - 3, goal.top - 4, 6, 8);
    ctx.fillRect(goal.x - 3, goal.bottom - 4, 6, 8);
  }
}

/** Advertising boards around the touchlines, in the two clubs' colours. */
export function drawBoards(ctx) {
  const { x, y, w } = PITCH;
  const boards = [
    { text: 'GULLWING CUP', color: '#ffd23f' },
    { text: 'HARBOR GULLS', color: '#2fa8e0' },
    { text: 'EMBER FOXES', color: '#e0522f' },
    { text: 'GULLWING CUP', color: '#ffd23f' },
  ];
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  boards.forEach((board, i) => {
    const bx = x + (w / 4) * i + 8;
    ctx.fillStyle = 'rgba(8,24,14,0.85)';
    ctx.fillRect(bx, y - 20, w / 4 - 16, 15);
    ctx.fillStyle = board.color;
    ctx.fillText(board.text, bx + (w / 4 - 16) / 2, y - 12);
  });
}

/** A soft drop shadow under a player or the ball at world position (x, y). */
export function drawShadow(ctx, x, y, radius, lift) {
  const squash = Math.max(0.35, 1 - lift / 90);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + 4, radius * squash, radius * 0.45 * squash, 0, 0, Math.PI * 2);
  ctx.fill();
}
