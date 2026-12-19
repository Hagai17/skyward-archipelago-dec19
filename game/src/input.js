// Keyboard + mouse flight controls. Arrows/WASD fly the stick, Shift/Ctrl
// (or +/-) work the throttle, Space boosts, B brakes, and holding the mouse
// button turns the pointer into a virtual stick. One-shot actions (pause,
// help, camera, mute, confirm) are queued for the main loop to consume.
export const ACTION_CONFIRM = 1, ACTION_PAUSE = 2, ACTION_HELP = 4,
  ACTION_CAMERA = 8, ACTION_MUTE = 16, ACTION_RESTART = 32, ACTION_NEXT = 64;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouseDown = false, mouseX = 0.5, mouseY = 0.5;
  let levelPick = -1;

  const ACTION_KEYS = {
    Enter: ACTION_CONFIRM, ' ': ACTION_CONFIRM, p: ACTION_PAUSE, P: ACTION_PAUSE,
    Escape: ACTION_PAUSE, h: ACTION_HELP, H: ACTION_HELP, c: ACTION_CAMERA, C: ACTION_CAMERA,
    m: ACTION_MUTE, M: ACTION_MUTE, r: ACTION_RESTART, R: ACTION_RESTART, n: ACTION_NEXT, N: ACTION_NEXT,
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.key);
    if (ACTION_KEYS[e.key]) actions |= ACTION_KEYS[e.key];
    if (e.key >= '1' && e.key <= '3') levelPick = Number(e.key) - 1;
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key));
  window.addEventListener('blur', () => { keys.clear(); mouseDown = false; });
  canvas.addEventListener('pointerdown', (e) => {
    mouseDown = true; mouseX = e.clientX / window.innerWidth; mouseY = e.clientY / window.innerHeight;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointermove', (e) => {
    mouseX = e.clientX / window.innerWidth; mouseY = e.clientY / window.innerHeight;
  });
  window.addEventListener('pointerup', () => { mouseDown = false; });

  const held = (...names) => names.some((n) => keys.has(n));

  return {
    /** Continuous flight controls for this step. */
    controls() {
      let pitchInput = (held('ArrowUp', 'w', 'W') ? 1 : 0) - (held('ArrowDown', 's', 'S') ? 1 : 0);
      let rollInput = (held('ArrowRight', 'd', 'D') ? 1 : 0) - (held('ArrowLeft', 'a', 'A') ? 1 : 0);
      if (mouseDown) {
        rollInput = Math.max(-1, Math.min(1, (mouseX - 0.5) * 2.6));
        pitchInput = Math.max(-1, Math.min(1, (0.5 - mouseY) * 2.6));
      }
      return {
        pitchInput, rollInput,
        throttleDelta: (held('Shift', '+', '=') ? 1 : 0) - (held('Control', '-', '_') ? 1 : 0),
        boost: held(' '), brake: held('b', 'B'),
      };
    },
    takeActions() { const a = actions; actions = 0; return a; },
    takeLevelPick() { const p = levelPick; levelPick = -1; return p; },
  };
}
