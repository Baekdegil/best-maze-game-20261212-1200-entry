// Keyboard + mouse. WASD/arrows move, Shift sprints, Space rings the bell,
// click a corridor to walk there. Keys are reported as a held set; the main
// loop turns them into a direction each frame.
export function createInput(canvas, viewW, viewH, onKey, onClick) {
  const held = new Set();
  const MOVE = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'];
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (MOVE.includes(k) || k === ' ') e.preventDefault();
    if (!e.repeat) onKey(k);
    held.add(k);
  });
  window.addEventListener('keyup', e => held.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('pointerdown', e => {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * viewW;
    const y = (e.clientY - r.top) / r.height * viewH;
    onClick(x, y);
  });
  return {
    direction() {
      let dx = 0, dy = 0;
      if (held.has('a') || held.has('arrowleft')) dx -= 1;
      if (held.has('d') || held.has('arrowright')) dx += 1;
      if (held.has('w') || held.has('arrowup')) dy -= 1;
      if (held.has('s') || held.has('arrowdown')) dy += 1;
      return { dx, dy, sprint: held.has('shift') };
    },
  };
}
