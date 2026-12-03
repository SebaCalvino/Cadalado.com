// Coordinates are measured in world pixels, with positive height above the track.
export const STEP = 1 / 120;
export const SIZE = 34;
const GRAVITY = 1900;
const JUMP = 630;

// Each character is a beat. A contact pad launches the cube automatically.
// Portals switch between the cube and the ship. Ship gates have a marked opening.
const tracks = [
  { name: 'Primer pulso', difficulty: 'Fácil', bpm: 118, speed: 290, color: '#39e4d4',
    score: ['....^...^...^...', '^^...B...^...B..', '..P^.....^^.....', 'B...^...^^...^..'] },
  { name: 'Órbita violeta', difficulty: 'Media', bpm: 132, speed: 315, color: '#bd87ff',
    score: ['....^^...B..^...', 'P^.....B..^^....', '>...a...b...a...', '<....^^..B...^..', 'P^.....^^...B...'] },
  { name: 'Neón en fuga', difficulty: 'Difícil', bpm: 148, speed: 345, color: '#ff8476',
    score: ['....^^..B..^^...', 'P^....B..^^..B..', '>...b..a..b..a..', '<....B..^^..B...', '^^..B..P^....^^.', '..B..^^...^.....'] }
];

export const levels = tracks.map(track => {
  const beat = 60 / track.bpm;
  const notes = track.score.join('');
  const objects = [];
  for (const [i, note] of [...notes].entries()) {
    const x = i * beat * track.speed;
    if (note === '^') {
      // Adjacent marks in the score are a tight pair cleared in a single jump.
      const paired = notes[i - 1] === '^';
      objects.push({ kind: 'spike', x: paired ? (i - 1) * beat * track.speed + 31 : x, w: 32, h: 33 });
    }
    if (note === 'B') objects.push({ kind: 'block', x, w: 64, h: 44 });
    if (note === 'P') objects.push({ kind: 'pad', x, w: 44 });
    if (note === '>' || note === '<') objects.push({ kind: 'portal', x, mode: note === '>' ? 'ship' : 'cube' });
    if (note === 'a' || note === 'b') objects.push({ kind: 'gate', x, w: 32, low: note === 'a' ? 30 : 68, high: note === 'a' ? 187 : 232 });
  }
  return { ...track, beat, objects, length: notes.length * beat * track.speed };
});

export function spawn() {
  return { x: 0, y: 0, vy: 0, angle: 0, grounded: true, mode: 'cube', cursor: 0, status: 'running', buffer: 0 };
}

export function tick(p, track, held, pressed) {
  if (p.status !== 'running') return;
  const oldX = p.x, oldY = p.y;
  if (pressed) p.buffer = .09;
  if (p.mode === 'cube' && p.grounded && (held || p.buffer > 0)) {
    p.vy = JUMP;
    p.grounded = false;
    p.buffer = 0;
  }
  p.buffer = Math.max(0, p.buffer - STEP);
  p.x += track.speed * STEP;
  p.vy += (p.mode === 'ship' ? held ? 820 : -720 : -GRAVITY) * STEP;
  if (p.mode === 'ship') p.vy = Math.max(-280, Math.min(280, p.vy));
  p.y += p.vy * STEP;
  p.grounded = false;
  if (p.y <= 0) {
    if (p.mode === 'ship') p.status = 'dead';
    p.y = 0; p.vy = 0; p.grounded = true;
  }
  if (p.mode === 'ship' && p.y + SIZE >= 290) p.status = 'dead';

  while (p.cursor < track.objects.length && track.objects[p.cursor].x + 80 < p.x) p.cursor++;
  for (let i = p.cursor; i < track.objects.length; i++) {
    const o = track.objects[i];
    if (o.x > p.x + SIZE) break;
    if (o.kind === 'portal') {
      if (oldX + SIZE < o.x && p.x + SIZE >= o.x) {
        p.mode = o.mode;
        p.y = o.mode === 'ship' ? 95 : p.y;
        p.vy = 0;
      }
      continue;
    }
    if (p.x + SIZE - 4 <= o.x || p.x + 4 >= o.x + o.w) continue;
    if (o.kind === 'pad' && p.y < 10 && p.vy <= 0) { p.vy = 810; p.grounded = false; }
    if (o.kind === 'gate' && (p.y + 3 < o.low || p.y + SIZE - 3 > o.high)) p.status = 'dead';
    if (o.kind === 'block') {
      if (oldY >= o.h - .01 && p.y <= o.h && p.vy <= 0) { p.y = o.h; p.vy = 0; p.grounded = true; }
      else if (p.y + 2 < o.h) p.status = 'dead';
    }
    if (o.kind === 'spike') {
      const center = o.x + o.w / 2;
      const nearest = Math.max(p.x + 5, Math.min(center, p.x + SIZE - 5));
      const height = o.h * (1 - Math.abs(nearest - center) / (o.w / 2));
      if (p.y + 4 < height) p.status = 'dead';
    }
  }
  if (p.mode === 'ship') p.angle = -p.vy / 750;
  else if (p.grounded) p.angle = Math.round(p.angle / (Math.PI / 2)) * Math.PI / 2;
  else p.angle += STEP * Math.PI * 1.53;
  if (p.status === 'running' && p.x >= track.length) p.status = 'won';
}
