// Keyboard, mouse and touch, translated into football intentions.
// The main loop asks this module what the human wants each frame; key
// presses that must fire once (pass, tackle, pause) are queued as actions.

export function createInput(canvas, toPitch) {
  const keys = new Set();
  const queuedActions = [];
  const input = {
    mousePitch: { x: 20, y: 0 },
    mouseSeen: false,
    touchMove: { x: 0, y: 0 },
    touchSprint: false,
    anyInteraction: false,
    consumeActions() {
      return queuedActions.splice(0, queuedActions.length);
    },
    movement() {
      let x = 0;
      let y = 0;
      if (keys.has('arrowleft') || keys.has('a')) x -= 1;
      if (keys.has('arrowright') || keys.has('d')) x += 1;
      if (keys.has('arrowup') || keys.has('w')) y -= 1;
      if (keys.has('arrowdown') || keys.has('s')) y += 1;
      x += input.touchMove.x;
      y += input.touchMove.y;
      const length = Math.hypot(x, y);
      if (length > 1) {
        x /= length;
        y /= length;
      }
      return { moveX: x, moveY: y, sprint: keys.has('shift') || input.touchSprint };
    },
    shootHeld() {
      return keys.has('k') || keys.has('x') || input.mouseShootHeld || input.touchShootHeld;
    },
    mouseShootHeld: false,
    touchShootHeld: false,
  };

  const actionForKey = {
    j: 'pass', z: 'pass',
    l: 'through', c: 'through',
    ' ': 'tackle',
    q: 'switch', tab: 'switch',
    p: 'pause', escape: 'pause',
    r: 'restart',
    m: 'mute',
    enter: 'confirm',
    1: 'difficulty-0', 2: 'difficulty-1', 3: 'difficulty-2',
  };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(key)) event.preventDefault();
    input.anyInteraction = true;
    if (!event.repeat && actionForKey[key]) queuedActions.push(actionForKey[key]);
    keys.add(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    input.mousePitch = toPitch(event.clientX, event.clientY);
    input.mouseSeen = true;
    if (event.pointerType === 'touch') updateTouch(event);
  });
  canvas.addEventListener('pointerdown', (event) => {
    input.anyInteraction = true;
    input.mousePitch = toPitch(event.clientX, event.clientY);
    input.mouseSeen = true;
    if (event.pointerType === 'touch') {
      updateTouch(event, true);
      return;
    }
    if (event.button === 0) queuedActions.push('pass-to-mouse');
    if (event.button === 2) input.mouseShootHeld = true;
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 2 && input.mouseShootHeld) {
      input.mouseShootHeld = false;
      queuedActions.push('shoot-release');
    }
    if (event.pointerType === 'touch') {
      input.touchMove = { x: 0, y: 0 };
      input.touchSprint = false;
      if (input.touchShootHeld) {
        input.touchShootHeld = false;
        queuedActions.push('shoot-release');
      }
    }
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  // Touch layout: left half is a floating joystick, right side has three
  // buttons drawn by the HUD (PASS, SHOOT, SPRINT) in screen fractions.
  let joystickOrigin = null;
  function updateTouch(event, isDown = false) {
    const rect = canvas.getBoundingClientRect();
    const fx = (event.clientX - rect.left) / rect.width;
    const fy = (event.clientY - rect.top) / rect.height;
    if (fx < 0.45) {
      if (isDown || !joystickOrigin) joystickOrigin = { x: event.clientX, y: event.clientY };
      const dx = (event.clientX - joystickOrigin.x) / 55;
      const dy = (event.clientY - joystickOrigin.y) / 55;
      const length = Math.hypot(dx, dy) || 1;
      const scale = Math.min(1, length) / length;
      input.touchMove = { x: dx * scale, y: dy * scale };
      input.touchSprint = length > 1.25;
    } else if (isDown) {
      if (fy > 0.72 && fx > 0.82) input.touchShootHeld = true;
      else if (fy > 0.72) queuedActions.push('pass');
      else if (fy > 0.52 && fx > 0.82) queuedActions.push('tackle');
      else queuedActions.push('through');
    }
  }

  return input;
}
