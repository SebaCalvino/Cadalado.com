// Chat de voz de la lobby: un botón flotante (abajo a la izquierda) que aparece cuando estás en una lobby
// con alguien más. Los que se suman se escuchan con el micrófono, en la lobby y adentro de los juegos
// (al cambiar de página se vuelve a conectar solo). El audio va directo entre los navegadores (WebRTC);
// el club solo lleva quién está en la voz y las señales para conectarse (ver shared/voz.js).
import { pedirClub, alCambiarLobby } from './club-vivo.js';
import { fotoDe } from './foto.js';

const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
const PREF = 'cadalado.voz'; // '1': estaba en la voz (al entrar a otra página se vuelve a sumar)
const PREF_MUTE = 'cadalado.voz.mute';
const leer = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const azar = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');

const IC = {
  mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  micNo: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M4 4l16 16" stroke="#ff5a4e" stroke-width="2.6" stroke-linecap="round"/></svg>',
  colgar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.2 14.6c4.9-4.4 12.7-4.4 17.6 0l-1.9 2.6-3.6-1.3v-2.4c-2.1-.7-4.5-.7-6.6 0v2.4l-3.6 1.3z" fill="currentColor"/></svg>',
};

const CSS = `
#vz{position:fixed;left:14px;bottom:14px;z-index:9990;font:600 13px/1.2 Barlow,'Barlow Condensed',Arial,sans-serif;color:#efede4;user-select:none;-webkit-user-select:none}
#vz[hidden]{display:none}
#vz.vz-lobby{left:22px;bottom:46px}
#vz button{font:inherit;color:inherit;cursor:pointer;border:0;background:none;padding:0}
#vz svg{width:18px;height:18px;display:block}
.vz-caja{display:flex;align-items:center;gap:8px;background:rgba(20,23,18,.92);border:1px solid #3a4034;border-radius:999px;padding:5px;box-shadow:0 10px 28px rgba(0,0,0,.45);backdrop-filter:blur(6px)}
.vz-unirse{display:flex;align-items:center;gap:8px;text-align:left;padding:5px 12px 5px 6px!important;border-radius:999px}
.vz-unirse .vz-ic{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:#2b3126;color:#c5f04a}
.vz-unirse:hover .vz-ic{background:#c5f04a;color:#141712}
.vz-unirse small{display:block;font-weight:500;font-size:11px;color:#9aa08f;margin-top:1px}
.vz-btn{width:34px;height:34px;border-radius:50%!important;display:grid;place-items:center;background:#2b3126!important}
.vz-btn:hover{background:#3a4034!important}
.vz-btn.vz-mudo{background:#4a2420!important}
.vz-btn.vz-salir{background:#c7372c!important;color:#fff}
.vz-btn.vz-salir:hover{background:#e0463a!important}
.vz-gente{display:flex;align-items:center;gap:4px;padding:0 2px}
.vz-p{position:relative;width:30px;height:30px;border-radius:50%;flex:none;transition:box-shadow .12s}
.vz-p .foto{width:30px;height:30px}
.vz-p.habla{box-shadow:0 0 0 2.5px #4be36a,0 0 12px #4be36acc}
.vz-p.espera{opacity:.45}
.vz-p.mudo::after{content:'';position:absolute;right:-3px;bottom:-3px;width:14px;height:14px;border-radius:50%;background:#c7372c url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='M6 6l12 12M18 6L6 18' stroke='white' stroke-width='3.4' stroke-linecap='round'/></svg>") center/9px no-repeat;box-shadow:0 0 0 2px #141712}
.vz-p:hover .vz-nom{opacity:1;transform:translate(-50%,-4px)}
.vz-nom{position:absolute;left:50%;bottom:100%;transform:translate(-50%,0);opacity:0;pointer-events:none;white-space:nowrap;background:#10120e;border:1px solid #3a4034;border-radius:6px;padding:3px 7px;font-size:12px;transition:.12s}
.vz-aviso{position:absolute;left:0;bottom:calc(100% + 8px);max-width:280px;background:#10120e;border:1px solid #3a4034;border-radius:10px;padding:8px 11px;font-weight:500;font-size:12.5px;color:#d9d6c9;box-shadow:0 10px 24px rgba(0,0,0,.4)}
.vz-aviso b{color:#c5f04a}
`;

let montado = false;

export function montarVoz() {
  if (montado || typeof RTCPeerConnection === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
  montado = true;

  const est = {
    on: false, mute: leer(PREF_MUTE) === '1', sesion: azar(12), stream: null, miId: null,
    participantes: [], miembros: 0, salida: [], aviso: '', bloqueado: false,
  };
  const peers = new Map(); // id del otro → { pc, audio, sesionRemota, rol, t, tDesc }
  const nivel = new Map(); // id → si está hablando
  window.__vozPeers = peers; // para mirar las conexiones desde la consola

  // ---------------------------------------------------------------- quién soy (igual que la lobby)
  function yo() {
    let pid = leer('cadalado.pid');
    if (!pid || !/^[A-Za-z0-9_-]{8,64}$/.test(pid)) { pid = azar(18); guardar('cadalado.pid', pid); }
    let look = null;
    try { look = JSON.parse(leer('cadalado.look')); } catch {}
    return { pid, nombre: leer('cadalado.nombre') || 'Invitado', ...(look ? { look } : {}) };
  }

  // ---------------------------------------------------------------- la consulta al club
  let pidiendo = false, otraVez = false, ultima = 0;
  async function consultar() {
    if (pidiendo) { otraVez = true; return; }
    pidiendo = true; ultima = Date.now();
    const senales = est.salida.splice(0);
    try {
      const r = await pedirClub('/api/club/voz', { b: { ...yo(), on: est.on && !!est.stream, sesion: est.sesion, mute: est.mute, senales } });
      est.miId = r.miId; est.miembros = r.miembros || 0; est.participantes = r.participantes || [];
      for (const s of r.senales || []) recibir(s).catch(() => {});
      sincronizar();
    } catch {
      // si no salió, las señales recientes se vuelven a mandar en la próxima
      est.salida.unshift(...senales.filter((s) => Date.now() - s.t < 10_000));
    } finally {
      pidiendo = false;
      dibujar();
      if (otraVez) { otraVez = false; consultar(); }
    }
  }
  const conectando = () => [...peers.values()].some((p) => p.pc.connectionState !== 'connected');
  setInterval(() => {
    const cada = est.on ? (conectando() || est.salida.length ? 1200 : 3500) : document.hidden ? 30_000 : est.miembros >= 2 ? 6000 : 12_000;
    if (Date.now() - ultima >= cada) consultar();
  }, 400);
  // en vivo (Cloudflare): el club avisa cuando te llega una señal o alguien entra o sale de la voz o la lobby
  alCambiarLobby((aviso) => { if (aviso === 'voz' || aviso === 'grupo') consultar(); });

  // ---------------------------------------------------------------- conexiones con cada uno
  function cerrar(id) {
    const p = peers.get(id);
    if (!p) return;
    peers.delete(id); nivel.delete(id);
    try { p.pc.close(); } catch {}
    try { p.audio.srcObject = null; p.audio.remove(); } catch {}
  }
  function cerrarTodo() { for (const id of [...peers.keys()]) cerrar(id); }

  function crearPeer(id, sesionRemota, rol) {
    cerrar(id);
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const audio = document.createElement('audio');
    audio.autoplay = true; audio.playsInline = true;
    caja.append(audio);
    const p = { pc, audio, sesionRemota, rol, t: Date.now(), tDesc: 0 };
    for (const t of est.stream.getTracks()) pc.addTrack(t, est.stream);
    pc.ontrack = (e) => {
      audio.srcObject = e.streams[0] || new MediaStream([e.track]);
      audio.play().catch(() => { est.bloqueado = true; dibujar(); });
      medir(id, audio.srcObject);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected') p.tDesc = Date.now();
      dibujar();
    };
    peers.set(id, p);
    return p;
  }
  const juntarIce = (pc) => pc.iceGatheringState === 'complete' ? Promise.resolve() : new Promise((ok) => {
    pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && ok());
    setTimeout(ok, 2500);
  });

  async function ofrecer(otro) {
    const p = crearPeer(otro.id, otro.sesion, 'oferta');
    await p.pc.setLocalDescription(await p.pc.createOffer());
    await juntarIce(p.pc);
    if (peers.get(otro.id) !== p) return;
    est.salida.push({ para: otro.id, sesionPara: otro.sesion, tipo: 'offer', sdp: p.pc.localDescription.sdp, t: Date.now() });
    consultar();
  }

  async function recibir(s) {
    if (!est.on || !est.stream) return;
    if (s.tipo === 'offer') {
      const p = crearPeer(s.de, s.sesion, 'respuesta');
      await p.pc.setRemoteDescription({ type: 'offer', sdp: s.sdp });
      await p.pc.setLocalDescription(await p.pc.createAnswer());
      await juntarIce(p.pc);
      if (peers.get(s.de) !== p) return;
      est.salida.push({ para: s.de, sesionPara: s.sesion, tipo: 'answer', sdp: p.pc.localDescription.sdp, t: Date.now() });
      consultar();
    } else if (s.tipo === 'answer') {
      const p = peers.get(s.de);
      if (p && p.rol === 'oferta' && p.sesionRemota === s.sesion && p.pc.signalingState === 'have-local-offer') {
        await p.pc.setRemoteDescription({ type: 'answer', sdp: s.sdp });
      }
    }
  }

  // Con la lista de los que están en la voz: se conecta con los nuevos, se corta con los que se fueron y
  // se reintenta lo que no conectó. Para no chocar, de cada par ofrece el que tiene el id menor.
  function sincronizar() {
    const otros = est.on && est.stream ? est.participantes.filter((p) => !p.yo) : [];
    const ids = new Set(otros.map((p) => p.id));
    for (const id of [...peers.keys()]) if (!ids.has(id)) cerrar(id);
    const ahora = Date.now();
    for (const o of otros) {
      const p = peers.get(o.id);
      if (p && p.sesionRemota !== o.sesion) cerrar(o.id); // recargó la página o cambió de juego
      else if (p) {
        const st = p.pc.connectionState;
        const trabado = st === 'failed' || st === 'closed' || (st === 'disconnected' && ahora - p.tDesc > 8000) || (st !== 'connected' && st !== 'disconnected' && ahora - p.t > 12_000);
        if (!trabado) continue;
        if (p.rol === 'respuesta' && ahora - p.t < 25_000) continue; // espera una oferta nueva
        cerrar(o.id);
      }
      if (!peers.has(o.id) && est.miId && est.miId < o.id) ofrecer(o).catch(() => cerrar(o.id));
    }
  }

  // ---------------------------------------------------------------- micrófono
  async function entrar() {
    est.aviso = '';
    try {
      est.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
    } catch (e) {
      est.stream = null; est.on = false; guardar(PREF, '0');
      est.aviso = e?.name === 'NotAllowedError' ? 'El navegador no dejó usar el micrófono. Habilitalo en el candado de la barra de direcciones y probá de nuevo.' : 'No encontramos un micrófono para usar.';
      dibujar();
      return;
    }
    est.on = true; guardar(PREF, '1');
    aplicarMute();
    medir('yo', est.stream);
    consultar();
  }
  function salir() {
    est.on = false; guardar(PREF, '0');
    cerrarTodo();
    est.stream?.getTracks().forEach((t) => t.stop());
    est.stream = null; nivel.delete('yo');
    consultar();
  }
  function aplicarMute() {
    est.stream?.getAudioTracks().forEach((t) => (t.enabled = !est.mute));
    guardar(PREF_MUTE, est.mute ? '1' : '0');
  }

  // ---------------------------------------------------------------- quién está hablando
  let ctx = null;
  const medidores = new Map(); // id → { an, buf, src }
  function medir(id, stream) {
    try {
      ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      medidores.get(id)?.src.disconnect();
      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      src.connect(an); // no va a los parlantes: el audio suena por el <audio>
      medidores.set(id, { an, src, buf: new Uint8Array(an.fftSize) });
    } catch {}
  }
  setInterval(() => {
    if (!est.on) return;
    let cambio = false;
    for (const [id, m] of medidores) {
      if (id !== 'yo' && !peers.has(id)) { m.src.disconnect(); medidores.delete(id); continue; }
      m.an.getByteTimeDomainData(m.buf);
      let suma = 0;
      for (const v of m.buf) suma += (v - 128) * (v - 128);
      const rms = Math.sqrt(suma / m.buf.length) / 128;
      const habla = rms > 0.035 && !(id === 'yo' && est.mute);
      if (!!nivel.get(id) !== habla) { nivel.set(id, habla); cambio = true; }
    }
    if (cambio) marcarHabla();
  }, 120);
  // el navegador a veces no deja sonar nada hasta que tocás la página
  addEventListener('pointerdown', () => {
    if (ctx?.state === 'suspended') ctx.resume().catch(() => {});
    if (est.bloqueado) { est.bloqueado = false; for (const p of peers.values()) p.audio.play().catch(() => {}); dibujar(); }
  }, true);

  // ---------------------------------------------------------------- dibujo
  if (!document.getElementById('vz-estilos')) {
    const st = document.createElement('style');
    st.id = 'vz-estilos'; st.textContent = CSS;
    document.head.append(st);
  }
  const caja = document.createElement('div');
  caja.id = 'vz'; caja.hidden = true;
  if (location.pathname === '/') caja.classList.add('vz-lobby'); // en la lobby, arriba de la cinta de frases
  const vista = document.createElement('div');
  caja.append(vista);
  document.body.append(caja);

  function estadoDe(p) {
    if (p.yo) return 'yo';
    const peer = peers.get(p.id);
    return peer?.pc.connectionState === 'connected' ? 'ok' : 'espera';
  }
  function dibujar() {
    const visible = est.on || est.miembros >= 2 || !!est.aviso;
    caja.hidden = !visible;
    if (!visible) return;
    const otros = est.participantes.filter((p) => !p.yo);
    const aviso = est.aviso ? `<div class="vz-aviso">${esc(est.aviso)}</div>` : est.bloqueado ? '<div class="vz-aviso"><b>Tocá en cualquier lado</b> para escuchar a tu lobby.</div>' : '';
    if (!est.on) {
      vista.innerHTML = `${aviso}<div class="vz-caja"><button class="vz-unirse" data-vz="entrar" title="Hablar con tu lobby por el micrófono"><span class="vz-ic">${IC.mic}</span><span>Chat de voz<small>${otros.length ? `${otros.length} ${otros.length === 1 ? 'está hablando' : 'están hablando'}` : 'Sumate y hablá con tu lobby'}</small></span></button></div>`;
      return;
    }
    const yoP = est.participantes.find((p) => p.yo) || { id: 'yo', yo: true, nombre: 'Vos', ...yo() };
    const gente = [yoP, ...otros].map((p) => {
      const e = estadoDe(p);
      const mudo = p.yo ? est.mute : p.mute;
      return `<span class="vz-p${e === 'espera' ? ' espera' : ''}${mudo ? ' mudo' : ''}" data-vz-id="${p.yo ? 'yo' : esc(p.id)}">${fotoDe(p)}<span class="vz-nom">${esc(p.yo ? 'Vos' : p.nombre)}${e === 'espera' ? ' · conectando…' : ''}</span></span>`;
    }).join('');
    vista.innerHTML = `${aviso}<div class="vz-caja">
      <button class="vz-btn${est.mute ? ' vz-mudo' : ''}" data-vz="mute" title="${est.mute ? 'Activar micrófono' : 'Silenciar micrófono'}">${est.mute ? IC.micNo : IC.mic}</button>
      <div class="vz-gente">${gente}</div>
      <button class="vz-btn vz-salir" data-vz="salir" title="Salir del chat de voz">${IC.colgar}</button>
    </div>`;
    marcarHabla();
  }
  function marcarHabla() {
    for (const el of vista.querySelectorAll('[data-vz-id]')) el.classList.toggle('habla', !!nivel.get(el.dataset.vzId));
  }
  vista.addEventListener('click', (e) => {
    const b = e.target.closest('[data-vz]');
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.vz === 'entrar') { b.disabled = true; entrar(); }
    else if (b.dataset.vz === 'salir') salir();
    else if (b.dataset.vz === 'mute') { est.mute = !est.mute; aplicarMute(); dibujar(); consultar(); }
  });
  // que los clics en el botón no lleguen al juego (ni le saquen el mouse atrapado)
  for (const ev of ['pointerdown', 'mousedown', 'keydown']) caja.addEventListener(ev, (e) => e.stopPropagation());

  // si estaba en la voz en la página anterior (de la lobby al juego, por ejemplo), se vuelve a sumar solo
  if (leer(PREF) === '1') entrar(); else consultar();
}
