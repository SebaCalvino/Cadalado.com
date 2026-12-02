import * as THREE from 'three';
import { crearPersona } from '/comun/persona3d.js';
import { lookParaDibujo } from '/comun/look.js';

// Only parked cars belong to the shared world. Ambient traffic remains local.
export async function conectarCiudad(G) {
  const club = window.ciudad, sala = club.sala, p = G.game.world.player;
  const cars = G.vehicles.list.filter(v => !v.isTraffic && !v.isPolice);
  cars.forEach((v, i) => { v.cdId = i; v.cdOrigen = {id:i,x:v.pos.x,y:v.pos.y,z:v.pos.z,yaw:v.heading,owner:null,speed:0}; });
  const personas = new Map();
  let estado = club.estado, busy = false, claiming = false, seeding = false, lastAlive = false;
  const bar = document.createElement('div'); bar.id = 'cd-session';
  bar.innerHTML = '<a href="/">← Volver al club</a><span></span><b>CIUDAD CADALADO</b>';
  document.body.append(bar);
  const net = G.cadalado = { personas, yo: estado.yo, owners: {}, async take(v) {
    if (claiming) return false;
    claiming = true;
    try {
      await sendPose();
      await sala.enviar({ t: 'tomar', id: v.cdId });
      return club.estado.vehiculos[v.cdId]?.owner === estado.yo;
    } finally { claiming = false; }
  }};
  function aplicar(e) {
    estado = e; net.yo = e.yo;
    net.owners = Object.fromEntries(Object.values(e.vehiculos).map(v => [v.id, v.owner]));
    bar.querySelector('span').textContent = `Sala ${e.code} · ${e.jugadores.filter(j => j.online).length}/8`;
    for (const j of e.jugadores) {
      if (!j.online && j.id !== e.yo) continue;
      const key = JSON.stringify(j.look);
      let entry = personas.get(j.id);
      if (entry?.key === key) continue;
      if (entry) { G.scene.remove(entry.persona.grupo); entry.persona.dispose(); }
      const persona = crearPersona(THREE, lookParaDibujo(j.look || {}), { nombre: j.id === e.yo ? '' : j.nombre, sombras: true });
      persona.grupo.name = 'club-player-' + j.id;
      persona.grupo.visible = false; G.scene.add(persona.grupo);
      personas.set(j.id, { persona, key, initialized: false });
    }
    for (const [id, entry] of personas) if (!e.jugadores.some(j => j.id === id && (j.online || id === e.yo))) {
      G.scene.remove(entry.persona.grupo); entry.persona.dispose(); personas.delete(id);
    }
    if (e.yo === e.host && !e.autosListos && !seeding) {
      seeding = true;
      sala.enviar({ t: 'autos', autos: cars.map(v => ({ id: v.cdId, ...coords(v.pos), yaw: v.heading })) }).finally(() => { seeding = false; });
    }
  }
  const coords = v => ({ x: v.x, y: v.y, z: v.z });
  const animation = () => !p.alive ? 'muerto' : p.mode === 'car' ? 'sentado' : p.pos.y > G.groundY(p.pos.x, p.pos.z) + .3 ? 'salto' : p.speed > 4 ? 'corre' : p.speed > .2 ? 'camina' : 'quieto';
  async function sendPose() {
    if (busy || sala.cerrada) return;
    busy = true;
    try {
      const reappeared = p.alive && !lastAlive; lastAlive = p.alive;
      await sala.enviar({ t: 'mover', seq: Date.now(), p: { ...coords(p.pos), yaw: p.char.heading, anim: animation(), reaparecio: reappeared },
        auto: p.vehicle ? { ...coords(p.vehicle.pos), yaw: p.vehicle.heading, speed: p.vehicle.speed } : null });
    } finally { busy = false; }
  }
  club.actualizar = aplicar; aplicar(estado);
  // A reload releases any previous reservation before returning on foot.
  await sala.enviar({t:'soltar'});
  const saved = estado.poses[estado.yo];
  if (saved) { p.pos.set(saved.x, G.groundY(saved.x,saved.z), saved.z); p.yaw=saved.yaw; p.char.heading=saved.yaw; }
  G.events.on('exit_vehicle', () => sala.enviar({ t: 'soltar' }));
  const interval = setInterval(() => { sendPose().catch(() => {}); }, 180);
  addEventListener('pagehide', () => { clearInterval(interval); sala.cerrar(); }, { once: true });
  // Render after the source game's simulation, so its animation cannot restore the old body.
  G.onUpdate((dt) => {
    p.char.group.traverse(o => { if (o.isMesh) {
      let weapon = false; for (let a = o; a; a = a.parent) if (a === p.char.held) weapon = true;
      if (!weapon) o.visible = false;
    }});
    const blend = 1 - Math.exp(-12 * Math.max(dt, 1/60));
    for (const [id, entry] of personas) {
      const local = id === estado.yo, pose = local ? { ...coords(p.pos), yaw: p.char.heading, anim: animation(), car: p.vehicle?.cdId } : estado.poses[id];
      const group = entry.persona.grupo;
      group.visible = !!pose && (!local || (!p.fp && p.char.group.visible));
      if (!pose) continue;
      const v = pose.car != null ? cars[pose.car] : null;
      const target = new THREE.Vector3(pose.x, pose.y, pose.z);
      if (v) { const seat = v.seatLocal?.() || [0, .8, 0]; const wp = v.toWorld(seat[0], seat[1] - .55, seat[2]); target.set(wp.x, wp.y, wp.z); }
      if (local || !entry.initialized || group.position.distanceTo(target) > 15) group.position.copy(target);
      else group.position.lerp(target, blend);
      const yaw = (v?.heading ?? pose.yaw) + Math.PI;
      group.rotation.y += Math.atan2(Math.sin(yaw-group.rotation.y), Math.cos(yaw-group.rotation.y)) * (local ? 1 : blend);
      entry.persona.animar(v ? 'sentado' : pose.anim, Math.min(.05, Math.max(dt, 1/60))); entry.initialized = true;
    }
    for (const v of cars) {
      const state = estado.vehiculos[v.cdId] || v.cdOrigen;
      if (state.owner === estado.yo) continue;
      const target = new THREE.Vector3(state.x, state.y, state.z);
      if (v.pos.distanceTo(target) > 15 || !state.owner) v.pos.copy(target); else v.pos.lerp(target, blend);
      v.heading += Math.atan2(Math.sin(state.yaw-v.heading), Math.cos(state.yaw-v.heading)) * blend;
      v.group.rotation.y = v.heading; v.speed = 0; v.vel.set(0,0,0); v.parked = !state.owner; v.updateBox?.();
      if (v.ph) { v.ph.vx = 0; v.ph.vy = 0; v.ph.r = 0; }
      v.controls.throttle = 0; v.controls.brake = 1;
    }
    if (p.vehicle && net.owners[p.vehicle.cdId] !== estado.yo) p.exitVehicle();
  }, 940, 'cadalado');
  await personas.get(estado.yo)?.persona.listo;
}
