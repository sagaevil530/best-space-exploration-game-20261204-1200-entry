// Ember Reach — keyboard and mouse input.
// One clear job: turn browser events into one tidy input state the game polls.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    clicked: false,
    clickX: 0,
    clickY: 0,
    pressed: new Set(),
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (!event.repeat) input.pressed.add(key);
    input.keys.add(key);
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    input.keys.delete(key);
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    input.clicked = true;
    input.clickX = input.mouseX;
    input.clickY = input.mouseY;
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });
  return input;
}

export function keyDown(input, key) {
  return input.keys.has(key);
}

export function keyPressed(input, key) {
  return input.pressed.has(key);
}

export function endFrameInput(input) {
  input.pressed.clear();
  input.clicked = false;
}

export function thrustVector(input) {
  let x = 0;
  let y = 0;
  if (keyDown(input, 'w') || keyDown(input, 'ArrowUp')) y -= 1;
  if (keyDown(input, 's') || keyDown(input, 'ArrowDown')) y += 1;
  if (keyDown(input, 'a') || keyDown(input, 'ArrowLeft')) x -= 1;
  if (keyDown(input, 'd') || keyDown(input, 'ArrowRight')) x += 1;
  if (x !== 0 && y !== 0) {
    const len = Math.sqrt(2);
    x /= len;
    y /= len;
  }
  return { x, y };
}
