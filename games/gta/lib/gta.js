// Reglas de la sala de Ferchus City 6. Lo que importa para todos vive acá (peatones, policía, autos,
// vida, plata, armas y misiones); las posiciones finas viajan aparte entre navegadores (shared/public/red.js).
import { iniciarPeatones, tickPeatones, vistaPeatones, vistaPatrullas, golpear, asustar, subirCalor, sumarAuto, crearPeaton, IDS } from './peatones.js';
import { AUTOS, TIENDAS, DADORES, FICHAS, RAMPAS, APARECER, PREMIO_FICHA, seVen, alturaSuelo, libre, NODOS, nodoCercano } from './mapa.js';
import { ARMAS, BLINDAJE, VIDA_MAX, CHALECO_MAX } from './armas.js';
import { MISIONES, CARRERA, ZONA_PELEA, ZONA_AJUSTE, TALLER, puntosDelivery, puntoTaxi, dador } from './misiones.js';
import { crearJuego, idPublico } from '../../../shared/salas.js';

export const MAPA = 'gays-v3';
export const PLATA_INICIAL = 1500;
import { PRECIO_AUTO, COLORES_AUTO } from './precios.js';
export { PRECIO_AUTO, COLORES_AUTO };
const valid = (n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 10000;
const pose = (p) => p && ['x', 'z'].every((k) => valid(p[k]));
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const pidDe = (r, id) => Object.keys(r.jugadores).find((p) => idPublico(p) === id);

function jugador(r, id) {
  r.vida[id] ??= VIDA_MAX; r.chaleco[id] ??= 0; r.plata[id] ??= PLATA_INICIAL;
  r.armas[id] ??= { punos: 1, pistola: 24 };
  return { vida: r.vida[id], plata: r.plata[id] };
}
const avisar = (r, ctx, id, e) => { const p = pidDe(r, id); if (p) ctx.evento({ ...e, para: [p] }); };
function cobrar(r, id, monto) { if ((r.plata[id] ?? 0) < monto) return false; r.plata[id] -= monto; return true; }
function pagar(r, ctx, id, monto, motivo) { r.plata[id] = (r.plata[id] ?? 0) + monto; avisar(r, ctx, id, { k: 'plata', monto, motivo }); }

// Daño a un jugador: el chaleco se come la mayor parte.
function danarJugador(r, ctx, id, dano, de = null) {
  if ((r.vida[id] ?? 100) <= 0) return;
  const absorbe = Math.min(r.chaleco[id] || 0, Math.round(dano * .65));
  r.chaleco[id] = (r.chaleco[id] || 0) - absorbe;
  r.vida[id] = Math.max(0, (r.vida[id] ?? 100) - (dano - absorbe));
  if (r.vida[id] <= 0) morir(r, ctx, id, de);
}
function morir(r, ctx, id, de) {
  r.muertes[id] = (r.muertes[id] || 0) + 1;
  if (r.calor[id]) r.calor[id].nivel = 0;
  for (const v of Object.values(r.vehiculos)) if (v.owner === id) { v.owner = null; v.speed = 0; }
  if (r.mision[id]) terminarMision(r, ctx, id, false, 'Te bajaron.');
  for (const n of r.peatones) if (n.objetivo === id) { n.objetivo = null; if (n.estado === 'pelea') n.estado = n.tipo === 'civil' ? 'pasea' : 'charla'; }
  const pierde = Math.min(r.plata[id] || 0, 250 + Math.round((r.plata[id] || 0) * .05));
  r.plata[id] -= pierde;
  ctx.evento({ k: 'muerte', quien: id, de: typeof de === 'string' ? de : de?.id ? 'npc' : null, pierde });
}

// ------------------------------------------------------------------ misiones
function empezarMision(r, ctx, id, mid) {
  const def = MISIONES[mid], dd = dador(mid), p = r.poses[id];
  if (!def || !dd || !p) return { error: 'Misión desconocida.' };
  if (r.mision[id]) return { error: 'Ya estás en una misión.' };
  if (d2(p, dd) > 7) return { error: 'Acercate a quien da la misión.' };
  const auto = Object.values(r.vehiculos).find((v) => v.owner === id);
  if (def.requiere === 'auto' && !auto) return { error: 'Necesitás un auto para esta misión.' };
  if (def.requiere === 'taxi' && auto?.tipo !== 'taxi') return { error: 'Subite a un taxi y volvé.' };
  const now = ctx.now, seed = (now % 100000) + id.length * 31;
  const m = { id: mid, desde: now, paso: 0, seed };
  if (def.tiempo) m.hasta = now + def.tiempo * 1000;
  if (mid === 'delivery') m.puntos = puntosDelivery(seed, p);
  if (mid === 'carrera') m.puntos = CARRERA;
  if (mid === 'taxi') { m.viajes = 0; m.ganado = 0; m.fase = 'buscar'; m.pasajero = spawnMision(r, id, puntoTaxi(seed, p, 50, 150), { rol: 'pasajero', estado: 'charla' }).id; }
  if (mid === 'ajuste') {
    const b = spawnMision(r, id, ZONA_AJUSTE, { rol: 'blanco', hp: 130, max: 130, arma: 'pistola', skin: 'dobro' });
    m.blanco = b.id;
    for (const [dx, dz] of [[3, 2], [-3, 2], [0, -3]]) spawnMision(r, id, { x: ZONA_AJUSTE.x + dx, z: ZONA_AJUSTE.z + dz }, { rol: 'custodia', hp: 90, max: 90, arma: 'pistola' });
    m.puntos = [ZONA_AJUSTE];
  }
  if (mid === 'robado') {
    const libres = Object.values(r.vehiculos).filter((v) => !v.owner && !v.roto && !v.temporal && d2(v, p) > 50).sort((a, b) => (b.tipo === 'deportivo') - (a.tipo === 'deportivo') || d2(a, p) - d2(b, p));
    if (!libres.length) return { error: 'No hay autos para robar ahora.' };
    m.auto = libres[0].id; m.puntos = [{ x: libres[0].x, z: libres[0].z }];
  }
  if (mid === 'escape') { subirCalor(r, id, Math.max(0, 3 - (r.calor[id]?.nivel || 0)), now / 1000); }
  if (mid === 'caos') { m.cuenta = 0; r.armas[id].bate = 1; }
  if (mid === 'pelea') { m.ronda = 0; m.puntos = [ZONA_PELEA]; m.fase = 'ir'; }
  r.mision[id] = m;
  return {};
}
function spawnMision(r, id, pos, extra) {
  const n = crearPeaton(r, 0, { tipo: 'mision', duenio: id, valiente: true, estado: 'charla', ...extra });
  n.x = pos.x; n.z = pos.z; n.y = alturaSuelo(pos.x, pos.z); n.desde = Date.now() / 1000;
  if (!libre(n.x, n.z)) { const nd = NODOS[nodoCercano(pos.x, pos.z)]; n.x = nd.x; n.z = nd.z; }
  r.peatones.push(n);
  return n;
}
function terminarMision(r, ctx, id, ok, motivo = '') {
  const m = r.mision[id];
  if (!m) return;
  delete r.mision[id];
  for (const n of r.peatones) {
    if (n.tipo !== 'mision' || n.duenio !== id) continue;
    n.borrar = true;
    n.objetivo = null;
  }
  const def = MISIONES[m.id];
  let pago = 0;
  if (ok) {
    pago = m.id === 'taxi' ? m.ganado : def.pago;
    r.hechas[id] = { ...(r.hechas[id] || {}), [m.id]: ((r.hechas[id] || {})[m.id] || 0) + 1 };
    r.plata[id] = (r.plata[id] ?? 0) + pago;
  } else if (m.id === 'taxi' && m.ganado) { pago = m.ganado; r.plata[id] = (r.plata[id] ?? 0) + pago; }
  if (m.id === 'robado' && m.auto != null && ok) {
    const v = r.vehiculos[m.auto], orig = AUTOS.find((a) => a.id === m.auto);
    if (v && orig) Object.assign(v, { x: orig.x, z: orig.z, yaw: orig.yaw, owner: null, speed: 0, hp: 100 });
  }
  avisar(r, ctx, id, { k: 'mision', fin: ok ? 'ok' : 'mal', mision: m.id, pago, motivo });
}
function pasoMision(r, ctx, id, msg) {
  const m = r.mision[id], p = r.poses[id];
  if (!m || !p) return { error: 'No estás en una misión.' };
  if (m.hasta && ctx.now >= m.hasta) {
    terminarMision(r, ctx, id, false, 'Se acabó el tiempo.');
    return {};
  }
  const auto = Object.values(r.vehiculos).find((v) => v.owner === id);
  if (m.id === 'delivery' || m.id === 'carrera') {
    if (!auto) return { error: 'Volvé al auto para seguir.' };
    const meta = m.puntos[m.paso];
    if (!meta || d2(p, meta) > (m.id === 'carrera' ? 16 : 8)) return {};
    m.paso++;
    if (m.id === 'delivery') m.hasta += 22000;
    if (m.paso >= m.puntos.length) terminarMision(r, ctx, id, true);
    return {};
  }
  if (m.id === 'taxi') {
    if (auto?.tipo !== 'taxi') return { error: 'Tenés que estar en el taxi.' };
    if (m.fase === 'buscar') {
      const n = r.peatones.find((x) => x.id === m.pasajero);
      if (!n || n.borrar || n.hp <= 0 || d2(n, p) > 10 || Math.abs(auto.speed || 0) > 4) return {};
      n.borrar = true; m.fase = 'llevar';
      m.destino = puntoTaxi(m.seed + m.viajes * 17, p, 110, 300);
      m.dist = d2(m.destino, p); m.hasta = ctx.now + (m.dist / 8.5 + 22) * 1000; m.puntos = [m.destino];
      return {};
    }
    if (m.fase === 'llevar' && d2(p, m.destino) < 10 && Math.abs(auto.speed || 0) < 5) {
      const tarifa = Math.round(220 + m.dist * 3);
      m.ganado += tarifa; m.viajes++;
      avisar(r, ctx, id, { k: 'plata', monto: tarifa, motivo: 'Viaje', parcial: true });
      if (m.viajes >= MISIONES.taxi.viajes) { terminarMision(r, ctx, id, true); return {}; }
      m.fase = 'buscar'; delete m.hasta; m.puntos = [];
      m.pasajero = spawnMision(r, id, puntoTaxi(m.seed + m.viajes * 31, p, 50, 150), { rol: 'pasajero', estado: 'charla' }).id;
    }
    return {};
  }
  if (m.id === 'robado') {
    if (auto?.id !== m.auto) return {};
    m.puntos = [TALLER()];
    if (d2(p, TALLER()) < 9) terminarMision(r, ctx, id, true);
    return {};
  }
  return {};
}
function tickMisiones(r, ctx) {
  const now = ctx.now;
  for (const [id, m] of Object.entries(r.mision)) {
    if (m.hasta && now >= m.hasta) { terminarMision(r, ctx, id, false, 'Se acabó el tiempo.'); continue; }
    const p = r.poses[id];
    if (m.id === 'taxi' && m.fase === 'buscar') {
      const pasajero = r.peatones.find((n) => n.id === m.pasajero && n.hp > 0 && !n.borrar);
      if (!pasajero) terminarMision(r, ctx, id, false, 'El pasajero se fue.');
    }
    if (m.id === 'ajuste') {
      const b = r.peatones.find((n) => n.id === m.blanco);
      if (!b || b.hp <= 0) { terminarMision(r, ctx, id, true); continue; }
      // la custodia y el blanco se dan cuenta cuando te acercás
      if (p) for (const n of r.peatones) if (n.tipo === 'mision' && n.duenio === id && n.hp > 0 && d2(n, p) < 26 && n.estado === 'charla') { n.objetivo = id; n.estado = 'pelea'; n.desde = now / 1000; }
    }
    if (m.id === 'robado') { const v = r.vehiculos[m.auto]; if (!v || v.roto) { terminarMision(r, ctx, id, false, 'El auto quedó destruido.'); continue; } if (v.owner !== id) m.puntos = [{ x: v.x, z: v.z }]; }
    if (m.id === 'escape' && (r.calor[id]?.nivel || 0) <= 0 && now - m.desde > 3000) terminarMision(r, ctx, id, true);
    if (m.id === 'caos' && m.cuenta >= MISIONES.caos.meta) terminarMision(r, ctx, id, true);
    if (m.id === 'pelea' && p) {
      if (m.fase === 'ir' && d2(p, ZONA_PELEA) < 16) { m.fase = 'pelea'; m.ronda = 1; m.rival = spawnMision(r, id, { x: ZONA_PELEA.x + 5, z: ZONA_PELEA.z }, { rol: 'rival', hp: 100, max: 100, ronda: 1, objetivo: id, estado: 'enojado', skin: 'trosman' }).id; r.vida[id] = VIDA_MAX; }
      else if (m.fase === 'pelea') {
        const n = r.peatones.find((x) => x.id === m.rival);
        if (!n || n.hp <= 0) {
          if (m.ronda >= MISIONES.pelea.rondas) { terminarMision(r, ctx, id, true); continue; }
          m.ronda++;
          r.vida[id] = Math.min(VIDA_MAX, (r.vida[id] || 0) + 40);
          m.rival = spawnMision(r, id, { x: ZONA_PELEA.x + 6, z: ZONA_PELEA.z + (m.ronda % 2 ? 3 : -3) }, { rol: 'rival', hp: 100 + m.ronda * 35, max: 100 + m.ronda * 35, ronda: m.ronda, objetivo: id, estado: 'enojado', skin: ['trosman', 'guardian', 'cyborg'][m.ronda - 1] || 'cyborg' }).id;
          avisar(r, ctx, id, { k: 'ronda', ronda: m.ronda });
        } else if (d2(p, ZONA_PELEA) > 45) terminarMision(r, ctx, id, false, 'Te fuiste de la cancha.');
      }
    }
  }
}

// ------------------------------------------------------------------ autos
function explotarAuto(r, ctx, v, autor) {
  if (v.roto) return;
  v.roto = true; v.hp = 0; v.rotoDesde = ctx.now; v.modificado = true;
  const dentro = v.owner; v.owner = null; v.speed = 0;
  if (dentro) danarJugador(r, ctx, dentro, 45, autor);
  explosion(r, ctx, v.x, v.z, 8, 110, autor);
}
function explosion(r, ctx, x, z, radio, dano, autor) {
  const now = ctx.now / 1000;
  ctx.evento({ k: 'boom', x, z, radio });
  for (const n of r.peatones) {
    const d = Math.hypot(n.x - x, n.z - z);
    if (d > radio || n.hp <= 0 && n.estado === 'muerto') continue;
    const f = 1 - d / radio, dx = (n.x - x) / (d || 1), dz = (n.z - z) / (d || 1);
    const antes = n.hp;
    golpear(r, n, Math.round(dano * f), autor, now, { tipo: 'explosion', vel: { x: dx * 9 * f + dx * 2, y: 6 + 7 * f, z: dz * 9 * f + dz * 2 }, desde: { x, z } });
    if (autor) contarBaja(r, ctx, autor, n, antes);
  }
  for (const [id, p] of Object.entries(r.poses)) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < radio && (r.vida[id] ?? 100) > 0) { danarJugador(r, ctx, id, Math.round(dano * .6 * (1 - d / radio)), autor); avisar(r, ctx, id, { k: 'empujon', x, z, f: 1 - d / radio }); }
  }
  for (const v of Object.values(r.vehiculos)) if (!v.roto && Math.hypot(v.x - x, v.z - z) < radio * .8) { v.hp = Math.max(0, (v.hp ?? 100) - 40); v.modificado = true; if (v.hp <= 0) explotarAuto(r, ctx, v, autor); }
  if (autor) subirCalor(r, autor, .8, now);
  asustar(r, x, z, 40, now);
}
// Cuenta para la policía y para las misiones lo que le pasó a un NPC por culpa de alguien
function contarBaja(r, ctx, id, n, hpAntes) {
  const now = ctx.now / 1000;
  if (hpAntes > 0 && n.hp <= 0) {
    subirCalor(r, id, n.tipo === 'poli' ? 1.6 : n.tipo === 'civil' ? .9 : .2, now);
    if (n.tipo === 'civil' && Math.random() < .7) r.billetes.push({ id: (r.billeteSeq = (r.billeteSeq || 0) + 1), x: n.x, z: n.z, monto: 20 + Math.floor(Math.random() * 80), t: ctx.now });
    if (r.billetes.length > 30) r.billetes.splice(0, r.billetes.length - 30);
  } else if (n.tipo !== 'mision') subirCalor(r, id, n.tipo === 'poli' ? .8 : .12, now);
  const m = r.mision[id];
  if (m?.id === 'caos' && n.tipo === 'civil' && hpAntes > 0 && (n.hp <= 0 || ['tirado', 'vuela'].includes(n.estado)) && !n.contadoCaos) { n.contadoCaos = true; m.cuenta++; }
}

// ------------------------------------------------------------------ reglas
export const reglasCiudad = {
  id: 'gta',
  nueva() {
    const r = { fase: 'lobby', poses: {}, vehiculos: {}, secuencias: {}, max: 8, mapa: MAPA, personajes: {}, vida: {}, chaleco: {}, plata: {}, armas: {}, mision: {}, hechas: {}, fichas: {}, saltos: {}, muertes: {}, ultimos: {}, billetes: [], fuegoAmigo: true, azar: Math.floor(Math.random() * 1e9) };
    for (const a of AUTOS) r.vehiculos[a.id] = { ...a, hp: 100 };
    iniciarPeatones(r);
    return r;
  },
  admitir(r, pid) { return !r.jugadores[pid] && Object.keys(r.jugadores).length >= r.max ? 'La ciudad está llena (8 jugadores).' : null; },
  accion(r, m, ctx) {
    const id = idPublico(ctx.pid);
    if (r.mapa !== MAPA) return { error: 'Esta sala es de la versión anterior de la ciudad.' };
    if (m.t === 'personaje') {
      if (!['ferchus', 'vicky', 'cuenta'].includes(m.id)) return { error: 'Personaje inválido.' };
      r.personajes[id] = m.id; return {};
    }
    if (m.t === 'mensaje' || m.t === 'senal') {
      const destino = pidDe(r, m.para), datos = m.t === 'senal' ? m.data : m.datos;
      if (!destino || JSON.stringify(datos ?? null).length > (m.t === 'senal' ? 12000 : 2000)) return {};
      ctx.evento({ k: m.t === 'senal' ? 'senal' : 'msg', de: id, [m.t === 'senal' ? 'data' : 'datos']: datos, para: [destino] });
      return {};
    }
    if (m.t === 'empezar') {
      if (!ctx.esHost) return { error: 'Solo el anfitrión puede abrir la ciudad.' };
      r.fase = 'jugando'; return {};
    }
    if (m.t === 'fuegoAmigo') { if (!ctx.esHost) return { error: 'Solo el anfitrión.' }; r.fuegoAmigo = !!m.si; return {}; }
    if (r.fase !== 'jugando') return { error: 'La ciudad todavía no abrió.' };
    jugador(r, id);
    const now = ctx.now, p = r.poses[id], vivo = (r.vida[id] ?? 100) > 0;
    const miAuto = () => Object.values(r.vehiculos).find((v) => v.owner === id);

    if (m.t === 'mover') {
      if (!vivo) return { error: 'Estás fuera de combate.' };
      if (!pose(m.p) || !Number.isSafeInteger(m.seq) || m.seq <= (r.secuencias[id] ?? -1)) return { error: 'Posición inválida.' };
      const prev = r.poses[id], elapsed = prev ? Math.min(5, Math.max(.15, (now - prev.ts) / 1000)) : 5;
      const car = miAuto();
      if (prev && !m.p.reaparecio && Math.hypot(m.p.x - prev.x, m.p.z - prev.z) > (car ? 60 : 16) * elapsed + 12) return { error: 'Movimiento fuera de rango.' };
      r.secuencias[id] = m.seq;
      r.poses[id] = { x: m.p.x, y: valid(m.p.y) ? m.p.y : 0, z: m.p.z, yaw: valid(m.p.yaw) ? m.p.yaw : 0, car: car?.id ?? null, ts: now };
      if (car && pose(m.auto)) { car.x = m.auto.x; car.z = m.auto.z; car.yaw = valid(m.auto.yaw) ? m.auto.yaw : car.yaw; car.speed = valid(m.auto.speed) ? Math.max(-60, Math.min(60, m.auto.speed)) : 0; car.modificado = true; }
      // billetes tirados: se juntan solos al pasar
      for (let i = r.billetes.length - 1; i >= 0; i--) if (vivo && d2(r.billetes[i], m.p) < 1.6) { pagar(r, ctx, id, r.billetes[i].monto, 'billete'); r.billetes.splice(i, 1); }
      return {};
    }
    if (m.t === 'reaparecer') {
      if (vivo) return { error: 'Todavía estás en pie.' };
      r.vida[id] = VIDA_MAX; r.chaleco[id] = 0;
      const a = APARECER[Math.floor(Math.random() * APARECER.length)];
      r.poses[id] = { x: a.x, y: alturaSuelo(a.x, a.z), z: a.z, yaw: 0, car: null, ts: now };
      return { aparecer: a };
    }
    if (!vivo) return { error: 'Estás fuera de combate.' };
    if (!p) return { error: 'Todavía no apareciste.' };

    if (m.t === 'tomar') {
      const v = r.vehiculos[m.id];
      if (!v || v.roto || d2(v, p) > 7) return { error: 'Acercate al auto para subir.' };
      if (v.owner && v.owner !== id) return { error: 'Ese auto ya tiene conductor.' };
      for (const o of Object.values(r.vehiculos)) if (o.owner === id) o.owner = null;
      v.owner = id; v.modificado = true; p.car = v.id;
      if (v.tipo === 'patrullero' && !v.robado) { v.robado = true; subirCalor(r, id, 1, now / 1000); }
      return {};
    }
    if (m.t === 'soltar') { for (const v of Object.values(r.vehiculos)) if (v.owner === id) { v.owner = null; v.speed = 0; } p.car = null; return {}; }
    if (m.t === 'robarTransito') {
      if (!pose(m) || d2(m, p) > 8 || !['sedan', 'taxi', 'camioneta', 'deportivo', 'kart'].includes(m.tipo)) return { error: 'No hay auto para robar.' };
      if (now - (r.ultimos[id + ':robo'] || 0) < 3000) return { error: 'Esperá un poco.' };
      r.ultimos[id + ':robo'] = now;
      for (const o of Object.values(r.vehiculos)) if (o.owner === id) o.owner = null;
      const v = sumarAuto(r, { tipo: m.tipo, x: m.x, z: m.z, yaw: valid(m.yaw) ? m.yaw : 0, color: Number.isInteger(m.color) ? m.color % COLORES_AUTO.length : 0, owner: id, temporal: true, ahora: now });
      subirCalor(r, id, .35, now / 1000);
      return { auto: v.id };
    }
    if (m.t === 'chocar') {
      const v = miAuto();
      if (!v || !valid(m.dano)) return {};
      v.hp = Math.max(0, (v.hp ?? 100) - Math.min(40, Math.max(0, m.dano)));
      if (v.hp <= 0) explotarAuto(r, ctx, v, id);
      return {};
    }
    if (m.t === 'tiros') return tiros(r, ctx, id, p, m);
    if (m.t === 'atropellar') {
      const car = miAuto(), n = r.peatones.find((x) => x.id === m.id);
      if (!car || !n || n.hp <= 0 && n.estado === 'muerto' || n.estado === 'vuela' || !valid(m.vx) || !valid(m.vz)) return {};
      if (d2(n, car) > 16) return {};
      const v = Math.min(45, Math.hypot(m.vx, m.vz));
      if (v < 5) return {};
      const antes = n.hp;
      golpear(r, n, Math.round(v * 3.2), id, now / 1000, { tipo: 'auto', vel: { x: m.vx * .85, y: 3.5 + v * .28, z: m.vz * .85 }, desde: p });
      contarBaja(r, ctx, id, n, antes);
      subirCalor(r, id, .3, now / 1000);
      return {};
    }
    if (m.t === 'atropellarJugador') {
      const car = miAuto(), otro = r.poses[m.id];
      if (!car || !otro || !r.fuegoAmigo || otro.car != null || d2(otro, car) > 14 || !valid(m.v)) return {};
      const v = Math.min(45, Math.abs(m.v));
      if (v < 6) return {};
      danarJugador(r, ctx, m.id, Math.round(v * 2.2), id);
      avisar(r, ctx, m.id, { k: 'atropello', vx: m.vx, vz: m.vz, v });
      return {};
    }
    if (m.t === 'granada') {
      if (!pose(m) || d2(m, p) > ARMAS.granada.alcance + 4) return {};
      if (!(r.armas[id].granada > 0)) return { error: 'No te quedan granadas.' };
      if (now - (r.ultimos[id + ':granada'] || 0) < 800) return {};
      r.ultimos[id + ':granada'] = now;
      r.armas[id].granada--;
      explosion(r, ctx, m.x, m.z, ARMAS.granada.radio, ARMAS.granada.dano, id);
      return {};
    }
    if (m.t === 'comprar') return comprar(r, ctx, id, p, m);
    if (m.t === 'recoger') {
      const f = FICHAS.find((x) => x.id === m.id);
      const mias = (r.fichas[id] ||= []);
      if (!f || mias.includes(f.id) || d2(f, p) > 3) return {};
      mias.push(f.id);
      pagar(r, ctx, id, PREMIO_FICHA, 'ficha');
      if (mias.length === FICHAS.length) pagar(r, ctx, id, 10000, 'todas');
      return {};
    }
    if (m.t === 'salto') {
      const car = miAuto(), rp = RAMPAS[m.id];
      const mios = (r.saltos[id] ||= []);
      if (!car || !rp || mios.includes(m.id) || !valid(m.dist) || m.dist < 18 || d2(rp, p) > 120) return {};
      mios.push(m.id);
      pagar(r, ctx, id, 750, 'salto');
      return {};
    }
    if (m.t === 'minijuego') {
      const max = { tiro: 1500, baile: 1000 }[m.tipo];
      if (!max || !Number.isFinite(m.puntos)) return { error: 'Puntaje inválido.' };
      if (now - (r.ultimos[id + ':mini'] || 0) < 25000) return { error: 'Esperá un poco para volver a jugar.' };
      const tienda = TIENDAS.find((t) => t.id === (m.tipo === 'tiro' ? 'armeria' : 'bar'));
      if (d2(tienda.puerta, p) > 12) return { error: 'Volvé al local para cobrar.' };
      r.ultimos[id + ':mini'] = now;
      const premio = Math.max(0, Math.min(max, Math.round(m.puntos)));
      if (premio) pagar(r, ctx, id, premio, m.tipo);
      return { premio };
    }
    if (m.t === 'misionEmpezar') return empezarMision(r, ctx, id, m.id);
    if (m.t === 'misionPaso') return pasoMision(r, ctx, id, m);
    if (m.t === 'misionDejar') { terminarMision(r, ctx, id, false, 'Abandonaste la misión.'); return {}; }
    return { error: 'Acción desconocida.' };
  },
  tick(r, ctx) {
    const online = new Set([...ctx.online].map(idPublico));
    for (const v of Object.values(r.vehiculos)) {
      if (v.owner && !online.has(v.owner)) { v.owner = null; v.speed = 0; }
      if (v.roto && ctx.now - v.rotoDesde > 25000) {
        const orig = AUTOS.find((a) => a.id === v.id);
        if (orig) Object.assign(v, { ...orig, hp: 100, roto: false, owner: null, modificado: true });
        else delete r.vehiculos[v.id];
      }
    }
    if (r.mapa !== MAPA || r.fase !== 'jugando') return;
    const players = Object.entries(r.poses).filter(([id]) => online.has(id)).map(([id, p]) => ({ ...p, id, hp: r.vida[id] ?? 100 }));
    tickPeatones(r, ctx, players, (pid, dano, n) => danarJugador(r, ctx, pid, dano, n));
    tickMisiones(r, ctx);
    for (let i = r.billetes.length - 1; i >= 0; i--) if (ctx.now - r.billetes[i].t > 60000) r.billetes.splice(i, 1);
  },
  vista(r) {
    return {
      mapa: r.mapa, fase: r.fase, max: r.max, fuegoAmigo: r.fuegoAmigo,
      personajes: r.personajes || {}, poses: r.poses, vida: r.vida || {}, chaleco: r.chaleco || {}, plata: r.plata || {}, armas: r.armas || {},
      calor: Object.fromEntries(Object.entries(r.calor || {}).map(([k, c]) => [k, Math.round(c.nivel * 10) / 10])),
      mision: r.mision || {}, hechas: r.hechas || {}, fichas: r.fichas || {}, saltos: r.saltos || {},
      peatones: vistaPeatones(r), patrullas: vistaPatrullas(r), billetes: (r.billetes || []).map(({ id, x, z, monto }) => ({ id, x, z, monto })),
      vehiculos: Object.fromEntries(Object.entries(r.vehiculos).filter(([, v]) => v.modificado).map(([k, v]) => [k, { id: v.id, tipo: v.tipo, color: v.color, x: Math.round(v.x * 100) / 100, z: Math.round(v.z * 100) / 100, yaw: Math.round(v.yaw * 1000) / 1000, speed: Math.round((v.speed || 0) * 10) / 10, owner: v.owner, hp: v.hp ?? 100, roto: !!v.roto }])),
    };
  },
  lobby(r) { return { titulo: 'Ferchus City 6', fase: r.fase, jugadores: Object.keys(r.jugadores).length, max: r.max }; },
  podar(r, ids) {
    for (const p of ids) {
      const id = idPublico(p);
      for (const k of ['poses', 'secuencias', 'personajes', 'vida', 'chaleco', 'plata', 'armas', 'mision', 'hechas', 'fichas', 'saltos', 'muertes']) if (r[k]) delete r[k][id];
      if (r.calor) delete r.calor[id];
      for (const n of r.peatones || []) if (n.duenio === id) n.borrar = true;
      for (const v of Object.values(r.vehiculos)) if (v.owner === id) v.owner = null;
      delete r.jugadores[p];
    }
  },
};

// Tiros, piñas y batazos: llegan juntos cada ~200 ms. Se valida cadencia, munición, distancia y paredes.
function tiros(r, ctx, id, p, m) {
  const arma = ARMAS[m.arma];
  if (!arma || !r.armas[id][m.arma] || arma.tipo === 'lanzar') return { error: 'No tenés esa arma.' };
  if (p.car != null && arma.tipo === 'cuerpo') return {};
  const clave = id + ':' + m.arma, ultimo = r.ultimos[clave] || 0;
  const permitidos = Math.max(1, Math.floor((ctx.now - ultimo) / (arma.cadencia * .8)));
  let gastadas = Math.max(0, Math.min(Number(m.gastadas) || 0, permitidos, 40));
  if (arma.tipo === 'bala') {
    gastadas = Math.min(gastadas, r.armas[id][m.arma]);
    if (!gastadas) return { error: 'Sin balas.' };
    r.armas[id][m.arma] -= gastadas;
    if (r.armas[id][m.arma] <= 0) r.armas[id][m.arma] = 0;
    asustar(r, p.x, p.z, arma.ruido, ctx.now / 1000);
    subirCalor(r, id, .04 * gastadas, ctx.now / 1000);
  }
  r.ultimos[clave] = ctx.now;
  const golpes = Array.isArray(m.golpes) ? m.golpes.slice(0, Math.max(1, gastadas) * (arma.perdigones || 1)) : [];
  const now = ctx.now / 1000;
  for (const g of golpes) {
    if (g.npc != null) {
      const n = r.peatones.find((x) => x.id === g.npc);
      if (!n || n.hp <= 0 || n.estado === 'muerto') continue;
      const d = d2(n, p);
      if (d > arma.alcance + 2.5 || (arma.tipo === 'bala' && !seVen(p, n, 1))) continue;
      if (n.tipo === 'mision' && n.rol === 'rival' && m.arma !== 'punos') { avisar(r, ctx, id, { k: 'aviso', texto: 'sin-armas' }); continue; }
      if (n.tipo === 'mision' && n.duenio !== id) continue;
      const antes = n.hp;
      const empuje = arma.tipo === 'cuerpo' && arma.dano >= 30 && Math.random() < .3;
      const dx = (n.x - p.x) / (d || 1), dz = (n.z - p.z) / (d || 1);
      golpear(r, n, arma.dano * (g.cabeza ? 2 : 1), id, now, { tipo: arma.tipo, desde: p, vel: empuje ? { x: dx * 4, y: 4, z: dz * 4 } : null });
      contarBaja(r, ctx, id, n, antes);
    } else if (g.jugador != null) {
      const o = r.poses[g.jugador];
      if (!r.fuegoAmigo || !o || g.jugador === id || d2(o, p) > arma.alcance + 2.5 || (arma.tipo === 'bala' && !seVen(p, o, 1))) continue;
      danarJugador(r, ctx, g.jugador, arma.dano * (g.cabeza ? 1.6 : 1), id);
      avisar(r, ctx, g.jugador, { k: 'golpeado', de: id, arma: m.arma });
    } else if (g.auto != null) {
      const v = r.vehiculos[g.auto];
      if (!v || v.roto || d2(v, p) > arma.alcance + 3) continue;
      v.hp = Math.max(0, (v.hp ?? 100) - arma.dano * .35); v.modificado = true;
      if (v.hp <= 0) explotarAuto(r, ctx, v, id);
    }
  }
  return {};
}

function comprar(r, ctx, id, p, m) {
  const t = TIENDAS.find((x) => x.id === m.tienda);
  if (!t || d2(t.puerta, p) > (t.auto ? 14 : 7)) return { error: 'Tenés que estar en el local.' };
  const inv = r.armas[id];
  const it = m.item;
  if (typeof it !== 'string') return { error: 'Eso no se vende acá.' };
  if (t.id === 'armeria') {
    const nombreArma = it.replace(/^balas:/, '');
    const a = Object.hasOwn(ARMAS, nombreArma) ? ARMAS[nombreArma] : null;
    if (!a || a.precio === 0) return { error: 'Eso no se vende.' };
    if (it.startsWith('balas:')) {
      if (a.tipo !== 'bala' || !Object.hasOwn(inv, nombreArma)) return { error: 'Primero comprá el arma.' };
      if (!cobrar(r, id, a.precioBalas)) return { error: 'No te alcanza.' };
      inv[nombreArma] += a.municion; return { ok: true };
    }
    if (Object.hasOwn(inv, it) && a.tipo !== 'lanzar') return { error: 'Ya la tenés.' };
    if (!cobrar(r, id, a.precio)) return { error: 'No te alcanza.' };
    inv[it] = a.tipo === 'cuerpo' ? 1 : (inv[it] || 0) + a.municion;
    return { ok: true };
  }
  if (t.id === 'farmacia') {
    if (it === 'vida') { if (!cobrar(r, id, 300)) return { error: 'No te alcanza.' }; r.vida[id] = VIDA_MAX; return { ok: true }; }
    if (it === 'chaleco') { if (!cobrar(r, id, BLINDAJE.precio)) return { error: 'No te alcanza.' }; r.chaleco[id] = CHALECO_MAX; return { ok: true }; }
  }
  if (t.id === 'pizzeria' && it === 'porcion') { if (!cobrar(r, id, 60)) return { error: 'No te alcanza.' }; r.vida[id] = Math.min(VIDA_MAX, (r.vida[id] || 0) + 35); return { ok: true }; }
  if (t.id === 'bar' && it === 'trago') { if (!cobrar(r, id, 40)) return { error: 'No te alcanza.' }; r.vida[id] = Math.min(VIDA_MAX, (r.vida[id] || 0) + 10); return { ok: true, mareo: true }; }
  if (t.id === 'taller') {
    const v = Object.values(r.vehiculos).find((x) => x.owner === id);
    if (!v) return { error: 'Entrá con un auto.' };
    if (it === 'reparar') { if (!cobrar(r, id, 400)) return { error: 'No te alcanza.' }; v.hp = 100; v.modificado = true; return { ok: true }; }
    if (it?.startsWith?.('pintar:')) {
      const c = Number(it.slice(7));
      if (!Number.isInteger(c) || c < 0 || c >= COLORES_AUTO.length) return { error: 'Color inválido.' };
      if (!cobrar(r, id, 250)) return { error: 'No te alcanza.' };
      v.color = c; v.hp = Math.max(v.hp, 100); v.modificado = true;
      // pintado no lo reconoce nadie: baja la búsqueda
      if (r.calor[id]) r.calor[id].nivel = Math.max(0, r.calor[id].nivel - 2);
      return { ok: true };
    }
  }
  if (t.id === 'concesionaria') {
    const precio = PRECIO_AUTO[it];
    if (!precio) return { error: 'Ese modelo no está.' };
    if (!cobrar(r, id, precio)) return { error: 'No te alcanza.' };
    const e = t.edificio, x = t.puerta.x + (t.frente === 'e' ? 7 : t.frente === 'o' ? -7 : 0), z = t.puerta.z + (t.frente === 's' ? 7 : t.frente === 'n' ? -7 : 0);
    const v = sumarAuto(r, { tipo: it, x, z, yaw: Math.PI / 2 * (t.frente === 'e' ? 1 : -1), color: Math.floor(Math.random() * COLORES_AUTO.length), temporal: true, ahora: ctx.now });
    v.comprado = id;
    void e;
    return { ok: true, auto: v.id };
  }
  return { error: 'Eso no se vende acá.' };
}

export const gta = crearJuego(reglasCiudad);
export { IDS, DADORES, MISIONES };
