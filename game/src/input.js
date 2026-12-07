// input.js — keyboard and mouse for the Gullwing Cup.
//
// Keys: WASD or arrows to move, Space to pass, X to shoot (hold to charge,
// release to strike), Shift to sprint. Mouse: click the big buttons on the
// title, goal and full-time screens, or click anywhere on the pitch to start.

export function makeInput(canvas) {
  const input = {
    keys: new Set(),
    click: null,        // {x, y} of the latest click, consumed by the game
    passPressed: false, // edge-triggered: true for one frame after Space
    shootHeld: false,
    shootReleased: false, // edge-triggered: true for one frame after X up
    moveX: 0,
    moveY: 0,
  };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    Space: 'pass',
    KeyX: 'shoot',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
    Enter: 'start',
  };

  window.addEventListener('keydown', (event) => {
    const action = KEYMAP[event.code];
    if (!action) return;
    event.preventDefault();
    if (event.repeat) return;
    input.keys.add(action);
    if (action === 'pass') input.passPressed = true;
    if (action === 'shoot') input.shootHeld = true;
    if (action === 'start') input.click = { x: 640, y: 470 };
  });

  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (!action) return;
    input.keys.delete(action);
    if (action === 'shoot') {
      input.shootHeld = false;
      input.shootReleased = true;
    }
  });

  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.click = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  });

  // The mouse position, for hover highlights on the menu buttons.
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  });

  return input;
}

/** Read the movement keys into a normalised direction vector. */
export function readMove(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('left')) x -= 1;
  if (input.keys.has('right')) x += 1;
  if (input.keys.has('up')) y -= 1;
  if (input.keys.has('down')) y += 1;
  const len = Math.hypot(x, y) || 1;
  input.moveX = x / len;
  input.moveY = y / len;
  return { x: input.moveX, y: input.moveY };
}

/** Clear the one-frame edge triggers after the game has read them. */
export function clearEdges(input) {
  input.passPressed = false;
  input.shootReleased = false;
  input.click = null;
}

/** True when the click landed inside the given rectangle. */
export function clickedIn(input, x, y, w, h) {
  return input.click
    && input.click.x >= x && input.click.x <= x + w
    && input.click.y >= y && input.click.y <= y + h;
}
