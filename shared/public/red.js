// Red en tiempo real entre jugadores (versión genérica de la de la carrera).
// Estado: un texto corto por jugador (ver `codificar`/`decodificar`); mensajes sueltos en JSON.
// La ruta del plan B se pasa al crear (por ejemplo /api/royale/pos).
// 1) Directo navegador a navegador (WebRTC): ~15 veces por segundo, sin pasar por el servidor.
//    El servidor solo "presenta" a los jugadores (señalización por la sala, ver acción 'senal').
// 2) Si dos navegadores no se pueden conectar directo (algunas redes lo bloquean), plan B:
//    se pasan la posición por el servidor unas 4 veces por segundo.
import { fetchConTiempo } from './pedir.js';
import { pid } from '/comun/sala.js';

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
    this.pares = new Map(); // id -> { pc, dc, ok, desde }
    this.ultimo = null;
    this.relevoT = setInterval(() => this.relevo(), 250);
  }

  // Asegura una conexión con cada uno de los ids (los demás jugadores conectados).
  sincronizar(ids) {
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
      par.dc = dc;
      dc.onopen = () => (par.ok = true);
      dc.onclose = () => (par.ok = false);
      dc.onmessage = (m) => {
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
        await this.juntarIce(pc);
        this.sala.enviar({ t: 'senal', para: id, data: { tipo: 'oferta', sdp: pc.localDescription } });
      })().catch(() => {});
    }
    return par;
  }

  reiniciar(id) {
    this.pares.get(id)?.pc.close();
    this.pares.delete(id);
    this.crear(id, true);
  }

  // Sin "trickle": esperamos a juntar los candidatos y mandamos todo en un solo mensaje.
  juntarIce(pc) {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((ok) => {
      const fin = () => ok();
      pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && fin());
      setTimeout(fin, 2500);
    });
  }

  async senal(de, data) {
    try {
      if (data?.tipo === 'oferta') {
        this.pares.get(de)?.pc.close();
        this.pares.delete(de);
        const par = this.crear(de, false);
        await par.pc.setRemoteDescription(data.sdp);
        await par.pc.setLocalDescription(await par.pc.createAnswer());
        await this.juntarIce(par.pc);
        this.sala.enviar({ t: 'senal', para: de, data: { tipo: 'respuesta', sdp: par.pc.localDescription } });
      } else if (data?.tipo === 'respuesta') {
        const par = this.pares.get(de);
        if (par && par.pc.signalingState === 'have-local-offer') await par.pc.setRemoteDescription(data.sdp);
      }
    } catch {}
  }

  // Manda mi estado a todos los que están conectados directo.
  enviar(s) {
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
    const p = this.pares.get(id);
    const msg = JSON.stringify({ ...datos, n: datos.n ?? Math.random() });
    if (p?.ok && p.dc?.readyState === 'open') {
      try {
        p.dc.send(msg);
        setTimeout(() => p.dc?.readyState === 'open' && p.dc.send(msg), 50);
        return;
      } catch {}
    }
    this.sala.enviar({ t: this.accionPlanB, para: id, datos: JSON.parse(msg) });
  }

  // Mensaje a todos los conectados directo (lo visual: disparos, etc.; no hace falta que llegue siempre).
  todos(datos) {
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
      if (!pos) {
        const r = await fetchConTiempo(`${this.ruta}/pos?code=${encodeURIComponent(this.code)}`, { cache: 'no-store' }, { ms: 4000, reintentos: 0 });
        pos = (await r.json()).pos;
      }
      for (const id of this.sinConexion()) if (pos?.[id]) this.alRecibir(id, pos[id]);
    } catch {}
    finally {
      this.ocupado = false;
    }
  }

  escucharVivo() {
    // (ojo: al principio los dos están vacíos; sin el primer chequeo nunca se enganchaba y el plan B no recibía nada)
    if (this.alPosVivo && this.sala.alPos === this.alPosVivo) return;
    this.alPosVivo = (pos) => {
      for (const id of this.sinConexion()) if (pos?.[id]) try { this.alRecibir(id, pos[id]); } catch (e) { console.error(e); }
    };
    this.sala.alPos = this.alPosVivo;
  }

  estadoConexiones() {
    const todos = [...this.pares.values()];
    return { total: todos.length, directas: todos.filter((p) => p.ok).length };
  }

  cerrarPar(id) {
    try {
      this.pares.get(id)?.pc.close();
    } catch {}
    this.pares.delete(id);
  }

  cerrar() {
    clearInterval(this.relevoT);
    for (const id of [...this.pares.keys()]) this.cerrarPar(id);
  }
}
