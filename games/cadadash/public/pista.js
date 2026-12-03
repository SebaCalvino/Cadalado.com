// Heights are world pixels above the floor. Simulation runs independently of the display.
export const STEP = 1 / 120;
export const SIZE = 34;
export const ROOF = 272;
const TOP = ROOF - SIZE;
const JUMP = 700;
const RISE = 3500;
const FALL = 4350;
export const forms = {
  cube: ['Cubo', 'Saltá o mantené para encadenar'],
  ship: ['Nave', 'Mantené para subir, soltá para bajar'],
  wave: ['Onda', 'Mantené y soltá para hacer zigzag'],
  ufo: ['OVNI', 'Cada toque da un impulso'],
  ball: ['Bola', 'Tocá sobre una superficie para invertir la gravedad'],
  robot: ['Robot', 'Mantené para alargar el salto'],
  spider: ['Araña', 'Tocá para pasar al otro lado al instante'],
  swing: ['Péndulo', 'Cada toque invierte la aceleración en el aire']
};

// Every symbol is one beat. Numbers are single/double/triple spikes, B a block,
// P a spring, O a tap orb and S a saw. Flight gates are low (a), middle (b) or high (c).
const tracks = [
  { name: 'Primer pulso', difficulty: 'Normal', bpm: 142, speed: 430, color: '#40e6dd', sections: [
    ['cube', '...1.1.2.B.1.21.*P1.B..2.1.2.'],
    ['ship', '..a.b.ca*b.c.b.a.'],
    ['cube', '..2.B.12.O..2.P1.B.21.2.', 1.12],
    ['cube', '..1.B.21*2.B.S.2.', 1, true],
    ['cube', '..21.B.S.2.1.2..']
  ] },
  { name: 'Órbita violeta', difficulty: 'Difícil', bpm: 158, speed: 480, color: '#b28aff', sections: [
    ['cube', '...21.B.S.2.2.O..P1.21.'],
    ['ball', '..1..!..2..!..*.1..!....'],
    ['ufo', '..a.b.cc*b.a.bb.a.'],
    ['robot', '..2.B.S.21.O..S.B.2.', 1.13, true],
    ['wave', '..a.b.c.b.ab.c.b.', 1.13],
    ['cube', '..3.S.B.21.O.*3.2.']
  ] },
  { name: 'Neón en fuga', difficulty: 'Experta', bpm: 172, speed: 530, color: '#ff827c', sections: [
    ['robot', '...2.B.32.S.B.O..21.S.'],
    ['wave', '..a.b.c.ba*c.b.a.', 1.16],
    ['spider', '..2.!..2.!.*2.!..1.!..', 1.16],
    ['ship', '..a.b.c.b.a.b.c.b.', 1.22, true],
    ['swing', '..a.b.c.b.a.b.c.b.', 1.05],
    ['cube', '..3.B.S.21.P1.3.2.B.', 1.18, true],
    ['cube', '..3.S.2.B.32.O.*3..', 1.22]
  ] }
];

export const levels = tracks.map(track => {
  const beat = 60 / track.bpm;
  const objects = [];
  let x = 0, coinCount = 0;
  for (const [mode, score, rate = 1, inverted = false] of track.sections) {
    if (x) objects.push({ kind: 'portal', x, mode, rate, inverted });
    for (const note of score) {
      const add = (kind, props) => objects.push({ kind, x, inverted, ...props });
      if ('123!'.includes(note)) {
        const count = note === '!' ? 1 : Number(note);
        for (let j = 0; j < count; j++) add('spike', { x: x + 25 * j, w: 26, h: 30, inverted: note === '!' || inverted });
      }
      if (note === '*') {
        const h = mode === 'spider' || mode === 'ball' ? ROOF - SIZE / 2 : ['wave', 'ship', 'ufo'].includes(mode) ? 172 : 68;
        add('coin', { w: 28, h, bit: 1 << coinCount++ });
      }
      if (note === 'B') add('block', { w: 60, h: 40 });
      if (note === 'S') add('saw', { w: 38, h: 38 });
      if (note === 'P') add('pad', { w: 48 });
      if (note === 'O') {
        add('orb', { w: 38, h: 70 });
        // A late tap above this signal carries the cube over the tall pillar.
        add('block', { x: x + 69, w: 44, h: 99 });
      }
      if ('abc'.includes(note)) {
        const low = { a: 22, b: 65, c: 110 }[note];
        add('gate', { w: 31, low, high: low + (track.bpm > 160 ? 116 : 133) });
      }
      x += beat * track.speed * rate;
    }
  }
  return { ...track, beat, length: x, objects };
});

export function spawn(track = levels[0]) {
  return { x: 0, y: 0, vy: 0, angle: 0, grounded: true, mode: track.sections[0][0],
    rate: 1, inverted: false, cursor: 0, orb: -1, coins: 0, buffer: 0, status: 'running' };
}

const flyingModes = new Set(['ship', 'wave', 'ufo', 'swing']);
export function tick(p, track, held, pressed) {
  if (p.status !== 'running') return;
  const oldX = p.x, oldY = p.y;
  const flying = flyingModes.has(p.mode);
  if (pressed) p.buffer = .065;
  if (p.mode === 'swing' && pressed || (p.mode === 'ball' || p.mode === 'spider') && pressed && p.grounded) {
    p.inverted = !p.inverted;
    if (p.mode === 'spider') p.y = p.inverted ? TOP : 0;
    p.grounded = false;
  }
  const sign = p.inverted ? -1 : 1;
  if ((p.mode === 'cube' || p.mode === 'robot') && p.grounded && (held || p.buffer > 0)) {
    p.vy = sign * JUMP;
    p.buffer = 0;
  }
  if (p.mode === 'ufo' && pressed) p.vy = sign * 338;
  const speed = track.speed * p.rate;
  switch (p.mode) {
    case 'ship':
      p.vy = Math.max(-355, Math.min(355, p.vy + sign * (held ? 1320 : -1150) * STEP));
      break;
    case 'wave': p.vy = (held ? 1 : -1) * speed * sign; break;
    case 'ufo': p.vy -= sign * 1170 * STEP; break;
    case 'swing': p.vy = Math.max(-360, Math.min(360, p.vy - sign * 1250 * STEP)); break;
    default: {
      const rising = p.vy * sign > 0;
      const gravity = rising && p.mode === 'robot' && held ? 2600 : rising ? RISE : FALL;
      p.vy -= sign * gravity * STEP;
    }
  }
  p.x += speed * STEP;
  p.y += p.vy * STEP;
  p.grounded = false;
  if (p.y <= 0 || p.y >= TOP) {
    if (flying) p.status = 'dead';
    p.y = Math.max(0, Math.min(TOP, p.y));
    p.vy = 0;
    p.grounded = p.y === (p.inverted ? TOP : 0);
  }
  while (p.cursor < track.objects.length && track.objects[p.cursor].x + 80 < p.x) p.cursor++;
  for (let i = p.cursor; i < track.objects.length; i++) {
    const o = track.objects[i];
    if (o.x > p.x + SIZE) break;
    if (o.kind === 'portal') {
      if (oldX + SIZE < o.x && p.x + SIZE >= o.x) {
        p.mode = o.mode; p.rate = o.rate; p.inverted = o.inverted; p.vy = 0; p.buffer = 0;
        if (flyingModes.has(o.mode)) p.y = Math.max(92, Math.min(TOP - 120, p.y));
        p.grounded = false;
      }
      continue;
    }
    if (p.x + SIZE - 4 <= o.x || p.x + 4 >= o.x + o.w) continue;
    const y = o.inverted ? TOP - p.y : p.y;
    const previous = o.inverted ? TOP - oldY : oldY;
    const outward = o.inverted ? -1 : 1;
    if (o.kind === 'coin' && Math.abs(y + SIZE / 2 - o.h) < SIZE / 2 + 10) p.coins |= o.bit;
    if (o.kind === 'orb' && p.buffer > 0 && i !== p.orb && Math.abs(y + SIZE / 2 - o.h) <= 43) {
      p.vy = outward * 815; p.grounded = false; p.orb = i; p.buffer = 0;
    }
    if (o.kind === 'pad' && y < 10 && p.vy * outward <= 0) {
      p.vy = outward * 1030; p.grounded = false;
    }
    if (o.kind === 'gate' && (p.y + 3 < o.low || p.y + SIZE - 3 > o.high)) p.status = 'dead';
    if (o.kind === 'block') {
      if (previous >= o.h - .01 && y <= o.h && p.vy * outward <= 0) {
        p.y = o.inverted ? TOP - o.h : o.h;
        p.vy = 0; p.grounded = p.inverted === o.inverted;
      } else if (y + 2 < o.h) p.status = 'dead';
    }
    if (o.kind === 'spike' || o.kind === 'saw') {
      const half = o.w / 2, center = o.x + half;
      const dx = Math.max(0, p.x + 5 - center, center - (p.x + SIZE - 5));
      const height = o.kind === 'spike' ? o.h * (1 - dx / half) : half + Math.sqrt(Math.max(0, half * half - dx * dx));
      if (dx < half && y + 4 < height) p.status = 'dead';
    }
  }
  p.buffer = Math.max(0, p.buffer - STEP);
  if (flying) p.angle = -Math.atan2(p.vy, speed);
  else if (p.grounded && p.mode !== 'ball') p.angle = Math.round(p.angle / (Math.PI / 2)) * Math.PI / 2;
  else p.angle += sign * STEP * 8.4;
  if (p.status === 'running' && p.x >= track.length) p.status = 'won';
}
