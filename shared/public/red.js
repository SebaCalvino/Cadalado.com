// Red en tiempo real entre jugadores (versión genérica de la de la carrera).
// Estado: un texto corto por jugador (ver `codificar`/`decodificar`); mensajes sueltos en JSON.
// La ruta del plan B se pasa al crear (por ejemplo /api/royale/pos).
// 1) Directo navegador a navegador (WebRTC): ~15 veces por segundo, sin pasar por el servidor.
//    El servidor solo "presenta" a los jugadores (señalización por la sala, ver acción 'senal').
// 2) Si dos navegadores no se pueden conectar directo (algunas redes lo bloquean), plan B:
//    se pasan la posición por el servidor unas 4 veces por segundo.
import { fetchConTiempo } from './pedir.js';
import { pid } from './sala.js';

const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];


export class Red {
  constructor({ sala, code, miId, alRecibir, alMensaje, ruta, accionPlanB = 'mensaje', cadaHttp = 1000, cadaVivo = 0 }) {
    this.cadaHttp = cadaHttp; // cada cuánto (ms) va el plan B por HTTP
    this.cadaVivo = cadaVivo; // si > 0, por el WebSocket se manda en el momento (como mucho cada tantos ms), no 4 veces por segundo
    this.ruta = ruta; // ej: '/api/royale' (usa ruta + '/pos' para el plan B)
    this.accionPlanB = accionPlanB;
    this.sala = sala;
    this.code = code;
    this.miId = miId;
    this.alRecibir = alRecibir; // (id, estado) => void
    this.alMensaje = alMensaje; // (id, objeto) => void  (piñas y otros avisos sueltos)
    this.cerrada = false;
    this.esperasIce = new Map();
    this.pares = new Map(); // id -> { pc, dc, ok, desde }
    this.ultimo = null;
    this.relevoT = setInterval(() => this.relevo(), 250);
  }

  // Asegura una conexión con cada uno de los ids (los demás jugadores conectados).
  sincronizar(ids) {
    if (this.cerrada) return;
    for (const id of ids) {
      if (id === this.miId) continue;
      const p = this.pares.get(id);
      const vencido = p && !p.ok && Date.now() - p.desde > 12_000 && !p.reintento;
      if (!p) this.crear(id, this.miId < id);
      else if (vencido) {
        // no se conectó: probamos una vez más; mientras tanto va por el servidor
        p.reintento = true;
        if (this.miId < id) this.reiniciar(id);
      }
    }
    for (const id of [...this.pares.keys()]) if (!ids.includes(id)) this.cerrarPar(id);
  }

  crear(id, ofrezco) {
    if (this.cerrada) return;
    let pc;
    try {
      pc = new RTCPeerConnection({ iceServers: ICE });
    } catch {
      // navegador sin WebRTC (bloqueado por la red del colegio, una extensión…): todo va por el plan B
      const par = { pc: { close() {}, connectionState: 'failed', signalingState: 'closed' }, dc: null, ok: false, desde: Date.now(), reintento: true };
      this.pares.set(id, par);
      return par;
    }
    const par = { pc, dc: null, ok: false, desde: Date.now(), reintento: this.pares.get(id)?.reintento };
    this.pares.set(id, par);
    const engancharCanal = (dc) => {
      if (this.cerrada || this.pares.get(id) !== par) {
        dc.close();
        return;
      }
      par.dc = dc;
      dc.onopen = () => { if (!this.cerrada && this.pares.get(id) === par) par.ok = true; };
      dc.onclose = () => (par.ok = false);
      dc.onmessage = (m) => {
        if (this.cerrada || this.pares.get(id) !== par) return;
        if (typeof m.data === 'string' && m.data[0] === '{') {
          try {
            this.alMensaje?.(id, JSON.parse(m.data));
          } catch {}
        } else this.alRecibir(id, m.data);
      };
    };
    pc.ondatachannel = (e) => engancharCanal(e.channel);
    pc.onconnectionstatechange = () => {
      if (['failed', 'closed'].includes(pc.connectionState)) par.ok = false;
    };
    if (ofrezco) {
      engancharCanal(pc.createDataChannel('pos', { ordered: false, maxRetransmits: 0 }));
      (async () => {
        await pc.setLocalDescription(await pc.createOffer());
        if (this.cerrada || this.pares.get(id) !== par) return;
        await this.juntarIce(pc);
        if (this.cerrada || this.pares.get(id) !== par) return;
        this.sala.enviar({ t: 'senal', para: id, data: { tipo: 'oferta', sdp: pc.localDescription } });
      })().catch(() => {});
    }
    return par;
  }

  reiniciar(id) {
    this.cerrarPar(id);
    this.crear(id, true);
  }

  // Sin "trickle": esperamos a juntar los candidatos y mandamos todo en un solo mensaje.
  juntarIce(pc) {
    if (this.cerrada || pc.signalingState === 'closed' || pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((ok) => {
      const fin = () => {
        clearTimeout(reloj);
        pc.removeEventListener('icegatheringstatechange', revisar);
        this.esperasIce.delete(pc);
        ok();
      };
      const revisar = () => { if (pc.iceGatheringState === 'complete') fin(); };
      const reloj = setTimeout(fin, 2500);
      this.esperasIce.set(pc, fin);
      pc.addEventListener('icegatheringstatechange', revisar);
    });
  }

  async senal(de, data) {
    if (this.cerrada) return;
    try {
      if (data?.tipo === 'oferta') {
        this.cerrarPar(de);
        const par = this.crear(de, false);
        await par.pc.setRemoteDescription(data.sdp);
        await par.pc.setLocalDescription(await par.pc.createAnswer());
        if (this.cerrada || this.pares.get(de) !== par) return;
        await this.juntarIce(par.pc);
        if (this.cerrada || this.pares.get(de) !== par) return;
        this.sala.enviar({ t: 'senal', para: de, data: { tipo: 'respuesta', sdp: par.pc.localDescription } });
      } else if (data?.tipo === 'respuesta') {
        const par = this.pares.get(de);
        if (par && par.pc.signalingState === 'have-local-offer') await par.pc.setRemoteDescription(data.sdp);
      }
    } catch {}
  }

  // Manda mi estado a todos los que están conectados directo.
  enviar(s) {
    if (this.cerrada) return;
    this.ultimo = s;
    if (this.cadaVivo && this.sala?.vivo?.abierta && Date.now() - (this.vivoT || 0) >= this.cadaVivo && this.sinConexion().length) {
      this.vivoT = Date.now();
      this.escucharVivo();
      this.sala.vivo.enviarPos(s);
    }
    for (const p of this.pares.values()) if (p.ok && p.dc?.readyState === 'open') {
      try {
        p.dc.send(s);
      } catch {}
    }
  }

  // Mensaje a una persona: directo si hay conexión (dos veces por si se pierde uno; quien recibe
  // descarta repetidos con `n`), si no, por el servidor (acción `accionPlanB`, que se lo pasa solo a esa persona).
  a(id, datos) {
    if (this.cerrada) return;
    const p = this.pares.get(id);
    const msg = JSON.stringify({ ...datos, n: datos.n ?? Math.random() });
    if (p?.ok && p.dc?.readyState === 'open') {
      try {
        p.dc.send(msg);
        const reloj = setTimeout(() => {
          p.reenvios.delete(reloj);
          if (this.cerrada || this.pares.get(id) !== p || p.dc?.readyState !== 'open') return;
          try { p.dc.send(msg); } catch {}
        }, 50);
        (p.reenvios ??= new Set()).add(reloj);
        return;
      } catch {}
    }
    this.sala.enviar({ t: this.accionPlanB, para: id, datos: JSON.parse(msg) });
  }

  // Mensaje a todos los conectados directo (lo visual: disparos, etc.; no hace falta que llegue siempre).
  todos(datos) {
    if (this.cerrada) return;
    const msg = JSON.stringify(datos);
    for (const p of this.pares.values()) if (p.ok && p.dc?.readyState === 'open') {
      try {
        p.dc.send(msg);
      } catch {}
    }
  }

  sinConexion() {
    return [...this.pares.entries()].filter(([, p]) => !p.ok).map(([id]) => id);
  }

  // Plan B: si hay alguien sin conexión directa, nos pasamos la posición por el servidor.
  async relevo() {
    if (this.cerrada) return;
    const faltan = this.sinConexion();
    // sin nada propio para mandar (por ejemplo, alguien que solo mira) igual hay que recibir la partida
    if (!faltan.length || this.ocupado) return;
    // con la sala en vivo (Cloudflare), la posición va por el WebSocket y la del resto llega sola
    const vivo = this.sala?.vivo;
    if (vivo?.abierta) {
      this.escucharVivo();
      if (!this.cadaVivo && this.ultimo) vivo.enviarPos(this.ultimo);
      return;
    }
    // por HTTP: como mucho una vuelta cada `cadaHttp` ms (si el servidor ya contesta las posiciones al guardar, es un solo pedido)
    if (Date.now() < (this.proximoRelevo || 0)) return;
    this.proximoRelevo = Date.now() + this.cadaHttp;
    this.ocupado = true;
    try {
      let pos = null;
      if (this.ultimo) {
        const r0 = await fetchConTiempo(`${this.ruta}/pos?code=${encodeURIComponent(this.code)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pid: pid(), code: this.code, s: this.ultimo }) }, { ms: 4000 });
        pos = (await r0.json().catch(() => ({}))).pos;
      }
      if (this.cerrada) return;
      if (!pos) {
        const r = await fetchConTiempo(`${this.ruta}/pos?code=${encodeURIComponent(this.code)}`, { cache: 'no-store' }, { ms: 4000, reintentos: 0 });
        pos = (await r.json()).pos;
      }
      if (this.cerrada) return;
      for (const id of this.sinConexion()) if (pos?.[id]) this.alRecibir(id, pos[id]);
    } catch {}
    finally {
      this.ocupado = false;
    }
  }

  escucharVivo() {
    if (this.cerrada) return;
    // (ojo: al principio los dos están vacíos; sin el primer chequeo nunca se enganchaba y el plan B no recibía nada)
    if (this.alPosVivo && this.sala.alPos === this.alPosVivo) return;
    this.alPosVivo = (pos) => {
      if (this.cerrada) return;
      for (const id of this.sinConexion()) if (pos?.[id]) try { this.alRecibir(id, pos[id]); } catch (e) { console.error(e); }
    };
    this.sala.alPos = this.alPosVivo;
  }

  estadoConexiones() {
    const todos = [...this.pares.values()];
    return { total: todos.length, directas: todos.filter((p) => p.ok).length };
  }

  cerrarPar(id) {
    const par = this.pares.get(id);
    this.pares.delete(id);
    if (!par) return;
    for (const reloj of par.reenvios || []) clearTimeout(reloj);
    this.esperasIce.get(par.pc)?.();
    try { par.dc?.close(); } catch {}
    try { par.pc.close(); } catch {}
  }

  cerrar() {
    if (this.cerrada) return;
    this.cerrada = true;
    clearInterval(this.relevoT);
    for (const id of [...this.pares.keys()]) this.cerrarPar(id);
    if (this.alPosVivo && this.sala.alPos === this.alPosVivo) this.sala.alPos = null;
  }
}
