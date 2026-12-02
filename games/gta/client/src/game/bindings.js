// Every control in one table. The code that reads input asks this table for its keys, and the pause screen prints the
// same table, so the list on screen cannot drift from what the keys do.
//   keys: KeyboardEvent.code values; 'Mouse0' / 'Mouse2' are the left and right buttons, 'MouseMove' the mouse itself,
//   'Wheel' its wheel. hold: the action lasts while the key is held. where: the file that reads it.
//   pad: the controller buttons for the same action (input.js names them: A B X Y LB RB LT RT Back Start L3 R3, the
//   D-pad as Up Down Left Right, the sticks as LStick and RStick). The pause screen shows them beside the keys.
export const GROUPS = ['A pie', 'En auto', 'Armas', 'Cámara', 'Imagen y horario', 'Juego'];
export const BINDINGS = [
  { id: 'move', group: 'A pie', keys: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], pad: ['LStick'], label: 'Moverte', where: 'player.js' },
  { id: 'sprint', group: 'A pie', keys: ['ShiftLeft', 'ShiftRight'], pad: ['A'], hold: true, label: 'Correr (mantener) / trotar (tocar)', where: 'player.js' },
  { id: 'jump', group: 'A pie', keys: ['Space'], pad: ['X'], label: 'Saltar', where: 'player.js' },
  { id: 'enter', group: 'A pie', keys: ['KeyF'], pad: ['Y'], label: 'Subir al auto junto a la puerta', where: 'player.js' },
  { id: 'throttle', group: 'En auto', keys: ['KeyW'], pad: ['RT'], label: 'Acelerar', where: 'player.js' },
  { id: 'brake', group: 'En auto', keys: ['KeyS'], pad: ['LT'], label: 'Frenar y retroceder', where: 'player.js' },
  { id: 'steer', group: 'En auto', keys: ['KeyA', 'KeyD'], pad: ['LStick'], label: 'Doblar', where: 'player.js' },
  { id: 'handbrake', group: 'En auto', keys: ['Space'], pad: ['B'], hold: true, label: 'Freno de mano', where: 'player.js' },
  { id: 'exit', group: 'En auto', keys: ['KeyF'], pad: ['Y'], label: 'Bajar del auto al detenerte', where: 'player.js' },
  { id: 'aim', group: 'Armas', keys: ['Mouse2'], pad: ['LT'], hold: true, label: 'Apuntar / mira del francotirador', where: 'player.js' },
  { id: 'fire', group: 'Armas', keys: ['Mouse0'], pad: ['RT'], label: 'Disparar, golpear o lanzar', where: 'player.js' },
  { id: 'reload', group: 'Armas', keys: ['KeyR'], pad: ['B'], label: 'Recargar', where: 'player.js' },
  { id: 'wheel', group: 'Armas', keys: ['KeyQ'], pad: ['LB'], hold: true, label: 'Mantener para elegir arma con el mouse', where: 'wheel.js' },
  { id: 'slot', group: 'Armas', keys: ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'], label: 'Puños, cuchillo, pistola, lanzacohetes, escopeta, rifle, sniper y granadas', where: 'wheel.js' },
  { id: 'cycle', group: 'Armas', keys: ['Wheel'], pad: ['Left', 'Right'], label: 'Arma anterior o siguiente', where: 'wheel.js' },
  { id: 'look', group: 'Cámara', keys: ['MouseMove'], pad: ['RStick'], label: 'Mover la cámara', where: 'player.js' },
  { id: 'view', group: 'Cámara', keys: ['KeyV'], pad: ['R3'], label: 'Primera o tercera persona', where: 'player.js' },
  { id: 'tod', group: 'Imagen y horario', keys: ['KeyT'], label: 'Cambiar la hora', where: 'main.js' },
  { id: 'resolution', group: 'Imagen y horario', keys: ['KeyP'], label: 'Cambiar resolución', where: 'main.js' },
  { id: 'fps', group: 'Imagen y horario', keys: ['KeyG'], label: 'Frame rate counter on or off', where: 'pause.js' },
  { id: 'hud', group: 'Imagen y horario', keys: ['KeyH'], pad: ['Back'], label: 'Mostrar u ocultar indicadores', where: 'index.js' },
  { id: 'retry', group: 'Juego', keys: ['Enter'], pad: ['A'], label: 'Continuar después de perder', where: 'mission.js' },
  { id: 'pause', group: 'Juego', keys: ['Escape'], pad: ['Start'], label: 'Abrir el menú; Esc para volver', where: 'pause.js' },
  { id: 'menu', group: 'Juego', keys: ['ArrowUp', 'ArrowDown'], pad: ['Up', 'Down', 'A', 'B'], label: 'Elegir opción y confirmar con Enter', where: 'pause.js' },
  { id: 'adjust', group: 'Juego', keys: ['ArrowLeft', 'ArrowRight'], pad: ['Left', 'Right', 'LB', 'RB'], label: 'Cambiar ajuste o pestaña', where: 'pause.js' },
  { id: 'zoom', group: 'Juego', keys: ['Equal', 'Minus'], pad: ['RT', 'LT'], label: 'Acercar o alejar el mapa', where: 'pause.js' },
  { id: 'rain', group: 'Juego', keys: ['KeyY'], label: 'Activar o desactivar lluvia', where: 'rain.js' },
];
const BY = Object.fromEntries(BINDINGS.map((b) => [b.id, b]));
export const keysOf = (id) => BY[id].keys;
export const keyOf = (id) => BY[id].keys[0];
// input helpers: true if any of the action's keys is held / went down this frame
export const held = (I, id) => BY[id].keys.some((k) => I.down(k)) || !!BY[id].pad?.some((b) => I.padDown?.(b));
export const hit = (I, id) => BY[id].keys.some((k) => I.pressed(k)) || !!BY[id].pad?.some((b) => I.padHit?.(b));

// what a key is called on screen
const NAMES = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Equal: '+', Minus: '−', Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Shift', Enter: 'Enter', Escape: 'Esc', Mouse0: 'Left click', Mouse2: 'Right click', MouseMove: 'Mouse', Wheel: 'Mouse wheel' };
export function capsOf(b) {
  const ks = b.keys;
  if (ks.length > 2 && ks.every((k) => k.startsWith('Digit'))) return [ks[0].slice(5) + ' – ' + ks[ks.length - 1].slice(5)];
  const out = []; for (const k of ks) { const n = NAMES[k] || k.replace(/^Key|^Digit/, ''); if (!out.includes(n)) out.push(n); }
  return b.hold ? out.map((n, i) => (i === 0 ? 'Mantener ' + n : n)) : out;
}

// what a controller button is called on screen
const PAD_NAMES = { Up: 'D-pad ↑', Down: 'D-pad ↓', Left: 'D-pad ←', Right: 'D-pad →', LStick: 'Left stick', RStick: 'Right stick', L3: 'Left stick click', R3: 'Right stick click', Back: 'View', Start: 'Menu' };
export function padCapsOf(b) {
  const ps = b.pad || [];
  if (ps.length >= 2 && ps.slice(0, 2).join() === 'Up,Down') return ['D-pad ↑ ↓', ...ps.slice(2)];
  if (ps.length >= 2 && ps.slice(0, 2).join() === 'Left,Right') return ['D-pad ← →', ...ps.slice(2)];
  return ps.map((p) => PAD_NAMES[p] || p);
}
// the button to show in a prompt ("F Enter car"): the controller's while it is the thing in use; a small phone while the
// phone is (its own screen shows which button, lit)
const PHONE_CAP = '<svg viewBox="0 0 10 16" style="height:.86em;vertical-align:-.1em" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="1" y="1" width="8" height="14" rx="1.7"/><path d="M4 12.5h2"/></svg>';
export const promptCap = (I, id) => (I.usingPhone ? PHONE_CAP : I.usingPad && BY[id].pad ? BY[id].pad[0] : BY[id].keys[0].replace(/^Key/, ''));
