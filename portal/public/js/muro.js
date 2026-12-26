// Muro del club (publicaciones con texto y foto) y sugerencias. Se usan sin cuenta: lo que publicás
// queda marcado en este navegador para poder borrarlo. Con cuenta salís con tu nombre y tu personaje.
import { api, yo, esc, hace, pidDe, toast } from './comun.js';
import { conMenciones, instalarMenciones } from '/comun/menciones.js';
instalarMenciones();
// publicaciones largas: se ven recortadas con "Ver más"
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-ver-mas]'); if (!b) return; const t = b.previousElementSibling; const abierto = t.classList.toggle('abierto'); b.textContent = abierto ? 'Ver menos' : 'Ver más'; });
// misión de Esteban: el primer mensaje en el muro (con cuenta) te da su skin
import { fotoDe, INSIGNIA, insigniaDe, colorDe } from '/comun/foto.js';
// confirmaciones con el estilo del sitio (no el cartel del navegador)
const pregunta = async (texto) => (await import('/comun/confirmar.js')).confirmar({ titulo: texto, si: 'Sí', peligro: /borrar|eliminar|quitar|denunciar/i.test(texto) });

const dispositivo = pidDe('cadalado.dispositivo');
const guardado = (k, def) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? def;
  } catch {
    return def;
  }
};
const guardar = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};
const NOMBRE = 'cadalado.muro.nombre';
const claves = guardado('cadalado.muro.claves', {});
const likes = new Set(guardado('cadalado.muro.likes', []));
const sugClaves = guardado('cadalado.sug.claves', {});
const votos = new Set(guardado('cadalado.sug.votos', []));

const ICONO = {
  corazon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.6 4.5 7 4.5c2 0 3.5 1.1 5 3 1.5-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z"/></svg>',
  globo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  foto: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h3.5L9 5h6l1.5 2H20v12H4z"/><circle cx="12" cy="13" r="3.6"/></svg>',
  flecha: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5l7 8h-4.5v6h-5v-6H5z"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
};

// la foto de perfil del autor (si no subió, su personaje); al tocarla se abre el menú de esa persona
const persona = (a) => (a.usuario ? ` data-persona='${esc(JSON.stringify({ usuario: a.usuario, nombre: a.nombre, foto: a.fotoPerfil || 0, admin: !!a.admin, verde: !!a.verde, colorNombre: a.colorNombre || '', look: a.look || null }))}'` : '');
const cara = (a, clase = '') => `<span class="mu-av ${clase}"${persona(a)}>${fotoDe({ usuario: a.usuario, foto: a.fotoPerfil ?? a.perfil?.foto ?? 0, nombre: a.nombre, look: a.look })}</span>`;
const firma = (a) => `<span class="mu-quien"><b class="mu-nombre"${persona(a)}${colorDe(a) ? ` style="color:${colorDe(a)}"` : ''}>${esc(a.nombre)}</b>${insigniaDe(a)}</span>`;
const fecha = (t) => `<time datetime="${new Date(t).toISOString()}" title="${new Date(t).toLocaleString('es-AR')}">${hace(t)}</time>`;

function aviso(el, texto, mal = true) {
  el.textContent = texto;
  el.classList.toggle('mal', mal);
  el.hidden = !texto;
}

// Achica la foto en el navegador (lado mayor 1280 px, JPG) para que suba rápido y pese poco.
async function achicar(archivo) {
  if (!/^image\//.test(archivo.type)) throw new Error('Eso no es una foto.');
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise((ok, mal) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => mal(new Error('No pudimos abrir esa foto. Probá con otra (JPG o PNG).'));
      i.src = url;
    });
    let lado = 1280;
    for (let intento = 0; intento < 5; intento++) {
      const k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k));
      c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      const datos = c.toDataURL('image/jpeg', 0.82 - intento * 0.08);
      if (datos.length < 850_000) return datos;
      lado = Math.round(lado * 0.75);
    }
    throw new Error('La foto es muy pesada. Probá con otra.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

function lightbox(src, alt) {
  const d = document.createElement('div');
  d.className = 'mu-lightbox';
  d.innerHTML = `<img src="${src}" alt="${esc(alt)}"><button class="mu-cerrar" aria-label="Cerrar">×</button>`;
  const cerrar = () => {
    d.remove();
    removeEventListener('keydown', tecla);
  };
  const tecla = (e) => e.key === 'Escape' && cerrar();
  d.onclick = cerrar;
  addEventListener('keydown', tecla);
  document.body.append(d);
}

// ---------------------------------------------------------------- muro
// zona: '' = el muro de siempre; 'x' = las publicaciones ocultas (se abre con la clave en la lobby). alVolver: botón para salir.
export async function montarMuro(raiz, { zona = '', alVolver = null } = {}) {
  raiz._limpiar?.();
  const limpiezas = [];
  raiz._limpiar = () => limpiezas.splice(0).forEach((f) => f());
  const Z = zona ? `zona=${zona}` : '';
  const conZ = (o) => (zona ? { ...o, zona } : o);
  const u = await yo();
  raiz.classList.toggle('mu-x', zona === 'x');
  raiz.innerHTML = `${zona === 'x' ? '<div class="mu-x-cab"><b>Publicaciones ocultas</b><span>Acá no hay avisos ni bloqueos. Lo que publiques acá no sale en las publicaciones normales.</span><button type="button" class="mu-x-volver" data-volver>Volver a las publicaciones normales</button></div>' : ''}
    <form class="mu-nuevo" data-nuevo>
      <span data-yo-av></span>
      <div class="mu-campos">
        ${u ? `<p class="mu-como">Publicás como <b>${esc(u.nombre)}</b></p>` : `<input class="mu-input mu-nombre-in" name="nombre" maxlength="30" placeholder="Tu nombre (opcional)" autocomplete="nickname" value="${esc(guardado(NOMBRE, ''))}">`}
        <textarea class="mu-input" name="texto" maxlength="2000" rows="2" placeholder="¿Qué onda? Contá algo, subí una foto, tirá un chiste… (con @ nombrás a alguien)"></textarea>
        <div class="mu-previa" data-previa hidden><img alt="Foto elegida"><button type="button" class="mu-quitar" data-quitar aria-label="Sacar la foto">×</button></div>
        <div class="mu-barra">
          ${u || zona === 'x' ? `<label class="mu-boton" data-foto-btn>${ICONO.foto}<span>Foto</span><input type="file" accept="image/*" data-archivo hidden></label>` : `<a class="mu-boton" href="/entrar" title="Para subir fotos tenés que entrar con tu cuenta">${ICONO.foto}<span>Entrá para subir fotos</span></a>`}
          <span class="mu-cuenta-letras" data-letras>0 / 600</span>
          <button class="button primary mu-publicar" data-publicar>Publicar</button>
        </div>
        <p class="mu-aviso" data-aviso hidden></p>
        <p class="mu-normas">${zona === 'x' ? 'Sin avisos ni bloqueos. Las fotos igual pasan por el filtro: nada de desnudos, contenido sexual, violencia real ni símbolos de odio.' : 'Nada de desnudos, contenido sexual, violencia real ni símbolos de odio: las fotos pasan por un filtro automático. Al tercer aviso en el día no podés publicar hasta mañana.'}</p>
      </div>
    </form>
    <div class="mu-lista" data-lista><p class="muted">Cargando las publicaciones…</p></div>
`;
  const $ = (s) => raiz.querySelector(s);
  const form = $('[data-nuevo]');
  $('[data-volver]')?.addEventListener('click', () => alVolver?.());
  const pintarYo = () => {
    const nombre = u?.nombre || form.nombre?.value.trim() || 'Anónimo';
    $('[data-yo-av]').innerHTML = cara(u ? { nombre, look: u.look, usuario: u.usuario, fotoPerfil: u.foto, admin: u.admin } : { nombre }, 'mu-av-grande');
  };
  pintarYo();
  let fotoElegida = null;
  form.texto.addEventListener('input', () => {
    $('[data-letras]').textContent = `${form.texto.value.length} / 600`;
    form.texto.style.height = 'auto';
    form.texto.style.height = Math.min(220, form.texto.scrollHeight + 2) + 'px';
  });
  form.nombre?.addEventListener('change', () => {
    guardar(NOMBRE, form.nombre.value.trim());
    pintarYo();
  });
  $('[data-archivo]')?.addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      aviso($('[data-aviso]'), 'Preparando la foto…', false);
      fotoElegida = await achicar(f);
      $('[data-previa] img').src = fotoElegida;
      $('[data-previa]').hidden = false;
      aviso($('[data-aviso]'), '');
    } catch (err) {
      aviso($('[data-aviso]'), err.message);
    }
  });
  $('[data-quitar]').onclick = () => {
    fotoElegida = null;
    $('[data-previa]').hidden = true;
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const boton = $('[data-publicar]');
    boton.disabled = true;
    boton.textContent = 'Publicando…';
    try {
      const nombre = form.nombre?.value.trim() || '';
      if (form.nombre) guardar(NOMBRE, nombre);
      if (fotoElegida) boton.textContent = 'Revisando la foto…';
      const r = await api('/api/club/muro', conZ({ nombre, texto: form.texto.value, foto: fotoElegida }));
      if (r.post.revision) aviso($('[data-aviso]'), 'Publicado. La foto queda en revisión hasta que un admin la apruebe (mientras, solo la ves vos).', false);
      claves[r.post.id] = r.clave;
      guardar('cadalado.muro.claves', claves);
      posts.unshift(r.post);
      visibles++;
      form.texto.value = '';
      form.texto.dispatchEvent(new Event('input'));
      $('[data-quitar]').click();
      if (!r.post.revision) aviso($('[data-aviso]'), u ? '' : PUBLICADO, false);
      pintar();
    } catch (err) {
      aviso($('[data-aviso]'), err.message);
    } finally {
      boton.disabled = false;
      boton.textContent = 'Publicar';
    }
  };

  // sin cuenta, el servidor manda lo del equipo y lo que publicaste desde este navegador
  const pedir = () => { const mias = u ? '' : Object.keys(claves).slice(-20).join(','); return api('/api/club/muro?' + [Z, mias && 'mias=' + mias].filter(Boolean).join('&')); };
  const PUBLICADO = 'Listo. Lo ven quienes entraron con su cuenta.';
  const misComs = {}; // comentarios sin cuenta de esta visita, por publicación
  let posts = [];
  let hayMas = false;
  let visibles = Infinity; // se muestran todas (el servidor manda las últimas 100)
  const abiertos = new Set();

  // un comentario (el mismo dibujo en la vista previa y en el hilo completo)
  const respHtml = (r, hijo = false) => `<div class="mu-resp ${hijo ? 'mu-resp-hijo' : ''}" data-com="${r.id}">${cara(r, 'mu-av-chico')}<div>${r.a ? `<p class="mu-resp-a">Respondiendo a <b>${esc(r.a.nombre)}</b></p>` : ''}<p>${firma(r)} <span class="mu-meta">${fecha(r.t)} · <button class="mu-borrar mu-responder-a" data-responder-a="${r.id}" data-nombre-a="${esc(r.nombre)}">Responder</button>${r.puedeBorrar ? ` · <button class="mu-borrar" data-borrar-resp="${r.id}">Borrar</button>` : ''}</span></p><p class="mu-resp-texto">${conMenciones(esc(r.texto))}</p></div></div>`;
  // el hilo: cada comentario con sus respuestas abajo (si el comentario de arriba se borró, la respuesta queda suelta)
  const hiloHtml = (lista) => {
    const ids = new Set(lista.map((r) => r.id));
    const raices = lista.filter((r) => !r.raiz || !ids.has(r.raiz));
    return raices.map((r) => respHtml(r) + lista.filter((x) => x.raiz === r.id).sort((a, b) => a.t - b.t).map((x) => respHtml(x, true)).join('')).join('');
  };
  const tarjeta = (p) => `<article class="mu-post ${p.fijado ? 'fijado' : ''}" data-id="${p.id}">
      ${p.fijado ? '<span class="mu-fijado">Fijado por un admin</span>' : ''}
      <header>${cara(p)}<div>${firma(p)}<span class="mu-meta">${fecha(p.t)}${p.editado ? ' · editado' : ''}</span></div></header>
      ${p.texto ? `<p class="mu-texto ${p.texto.length > 480 || p.texto.split('\n').length > 8 ? 'largo' : ''}">${conMenciones(esc(p.texto))}</p>${p.texto.length > 480 || p.texto.split('\n').length > 8 ? '<button type="button" class="mu-ver-mas" data-ver-mas>Ver más</button>' : ''}` : ''}
      ${p.oculto ? `<p class="mu-estado mal">Oculta por denuncias${p.denuncias ? ` (${p.denuncias})` : ''}: ${p.puedeModerar ? 'solo la ven los admins y quien la publicó.' : 'un admin la va a revisar.'}</p>` : ''}
      ${p.revision && (p.tuyo || p.puedeModerar) ? `<p class="mu-estado">Foto en revisión: ${p.puedeModerar ? 'aprobala o borrala.' : 'solo la ven vos y los admins hasta que la aprueben.'}</p>` : ''}
      ${p.foto ? `<button class="mu-foto" data-ver><img src="/api/club/muro/foto?id=${p.id}${p.revision || p.oculto ? '&privada=1' : ''}${Z ? '&' + Z : ''}" alt="Foto de ${esc(p.nombre)}" loading="lazy"></button>` : ''}
      ${p.fotoEnRevision ? '<div class="mu-foto-revision">Foto en revisión</div>' : ''}
      <footer>
        <button class="mu-accion ${likes.has(p.id) ? 'on' : ''}" data-like aria-pressed="${likes.has(p.id)}" aria-label="Me gusta">${ICONO.corazon}<span>${p.likes || ''}</span></button>
        <button class="mu-accion" data-resp aria-expanded="${abiertos.has(p.id)}">${ICONO.globo}<span>${p.respuestas ? p.respuestas : 'Comentar'}</span></button>
        <span class="mu-mod">${p.puedeModerar && p.revision ? '<button class="mu-borrar mu-ok" data-moderar="aprobar">Aprobar foto</button>' : ''}${p.puedeModerar && p.oculto ? '<button class="mu-borrar mu-ok" data-moderar="mostrar">Volver a mostrar</button>' : ''}${p.puedeModerar && p.usuario && !p.tuyo ? '<button class="mu-borrar" data-restringir>Restringir</button>' : ''}${p.puedeDenunciar && !p.puedeModerar ? '<button class="mu-borrar" data-denunciar>Denunciar</button>' : ''}${p.puedeFijar ? `<button class="mu-borrar" data-fijar>${p.fijado ? 'Desfijar' : 'Fijar'}</button>` : ''}${p.puedeEditar ? '<button class="mu-borrar" data-editar>Editar</button>' : ''}${claves[p.id] || p.puedeBorrar ? '<button class="mu-borrar" data-borrar>Borrar</button>' : ''}</span>
      </footer>
      ${!abiertos.has(p.id) && p.primeras?.length ? `<div class="mu-previa">${p.primeras.map(respHtml).join('')}${p.respuestas > p.primeras.length ? `<button class="mu-ver-com" data-resp>Ver los ${p.respuestas} comentarios</button>` : ''}</div>` : ''}
      <div class="mu-hilo" data-hilo ${abiertos.has(p.id) ? '' : 'hidden'}></div>
    </article>`;

  function pintar() {
    const lista = $('[data-lista]');
    const ver = posts.slice(0, visibles);
    lista.innerHTML = ver.length ? ver.map(tarjeta).join('') : '<p class="mu-vacio">Todavía no publicó nadie. ¡Estrenalo vos!</p>';
    if (!u) lista.insertAdjacentHTML('beforeend', '<p class="mu-vacio mu-entrar"><a href="/entrar">Entrá con tu cuenta</a> para ver lo que publica el resto del club.</p>');
    for (const id of abiertos) abrirHilo(id, false);
  }

  // venís de una notificación (/#post-ID): se muestra esa publicación, resaltada y con sus comentarios
  function irAlPost() {
    const m = /^#post-([a-z0-9]{6,24})$/.exec(location.hash);
    if (!m) return;
    const i = posts.findIndex((p) => p.id === m[1]);
    if (i < 0) return;
    if (i >= visibles) { visibles = i + 1; }
    abiertos.add(m[1]);
    pintar();
    const art = $(`[data-id="${m[1]}"]`);
    if (!art) return;
    art.scrollIntoView({ behavior: 'smooth', block: 'center' });
    art.classList.add('mu-resaltado');
    setTimeout(() => art.classList.remove('mu-resaltado'), 3500);
    history.replaceState(null, '', location.pathname + location.search);
  }
  window.addEventListener('hashchange', irAlPost);
  async function cargar() {
    try {
      const d = await pedir();
      posts = d.posts;
      const r = zona === 'x' ? {} : d.restriccion || {};
      const hasta = (ts) => new Date(ts).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      if (r.publicar) { form.querySelectorAll('textarea, button, input').forEach((x) => (x.disabled = true)); aviso($('[data-aviso]'), `No podés publicar hasta el ${hasta(r.publicar)} (subiste fotos que no pasaron el filtro o te restringió un admin).`); }
      else if (r.fotos) { $('[data-foto-btn]')?.remove(); aviso($('[data-aviso]'), `No podés subir fotos hasta el ${hasta(r.fotos)}.`); }
      hayMas = d.mas;
      pintar();
      irAlPost();
    } catch (err) {
      $('[data-lista]').innerHTML = `<p class="mu-vacio">No pudimos cargar las publicaciones (${esc(err.message)}).</p>`;
    }
  }
  // Cada tanto trae lo nuevo sin desarmar lo que estás mirando.
  async function refrescar() {
    if (document.hidden || raiz.contains(document.activeElement)) return;
    try {
      const d = await pedir();
      const ids = new Set(posts.map((p) => p.id));
      const nuevos = d.posts.filter((p) => !ids.has(p.id));
      const porId = Object.fromEntries(d.posts.map((p) => [p.id, p]));
      posts = posts.filter((p) => porId[p.id] || p.t < d.posts.at(-1)?.t).map((p) => (porId[p.id] ? { ...p, likes: porId[p.id].likes, respuestas: porId[p.id].respuestas, primeras: porId[p.id].primeras } : p));
      posts.unshift(...nuevos);
      visibles += nuevos.length;
      pintar();
    } catch {}
  }

  async function abrirHilo(id, recargar = true) {
    const art = raiz.querySelector(`.mu-post[data-id="${id}"]`);
    if (!art) return;
    const hilo = art.querySelector('[data-hilo]');
    hilo.hidden = false;
    if (!hilo.dataset.listo || recargar) {
      hilo.dataset.listo = '1';
      hilo.innerHTML = `<div class="mu-resps"><p class="muted">Cargando…</p></div>
        <form class="mu-responder"><p class="mu-respondiendo" data-respondiendo hidden><span></span><button type="button" class="mu-borrar" data-cancelar-a aria-label="Cancelar la respuesta">×</button></p>${u ? '' : `<input class="mu-input" name="nombre" maxlength="30" placeholder="Tu nombre" value="${esc(guardado(NOMBRE, ''))}">`}<input class="mu-input" name="texto" maxlength="1000" placeholder="Escribí un comentario… (con @ nombrás a alguien)" required><button class="button primary">Enviar</button></form>`;
      const form = hilo.querySelector('form');
      form.onsubmit = async (e) => {
        e.preventDefault();
        const nombre = form.nombre?.value.trim() || '';
        if (form.nombre) guardar(NOMBRE, nombre);
        try {
          const r = await api('/api/club/muro/responder', conZ({ id, nombre, texto: form.texto.value, ...(form.dataset.a ? { aId: form.dataset.a } : {}) }));
          const p = posts.find((x) => x.id === id);
          if (u) {
            if (p) p.respuestas = r.respuestas;
            art.querySelector('[data-resp] span').textContent = r.respuestas;
          } else (misComs[id] ??= []).push(r.respuesta);
          form.texto.value = '';
          responderA(form, null);
          cargarResps(id, hilo);
        } catch (err) {
          alert(err.message);
        }
      };
      form.querySelector('[data-cancelar-a]').onclick = () => responderA(form, null);
      cargarResps(id, hilo);
    }
  }
  // "Responder" en un comentario: el formulario del hilo pasa a responderle a esa persona
  function responderA(form, com, nombre = '') {
    const chip = form.querySelector('[data-respondiendo]');
    if (!com) { delete form.dataset.a; chip.hidden = true; form.texto.placeholder = 'Escribí un comentario…'; return; }
    form.dataset.a = com; chip.hidden = false; chip.querySelector('span').innerHTML = `Respondiendo a <b>${esc(nombre)}</b>`;
    form.texto.placeholder = `Respondele a ${nombre}…`; form.texto.focus();
  }
  async function cargarResps(id, hilo) {
    try {
      const { respuestas } = await api('/api/club/muro/respuestas?id=' + id + (Z ? '&' + Z : ''));
      const vistas = new Set(respuestas.map((r) => r.id));
      respuestas.push(...(misComs[id] || []).filter((r) => !vistas.has(r.id)));
      hilo.querySelector('.mu-resps').innerHTML = respuestas.length
        ? hiloHtml(respuestas)
        : '<p class="mu-meta">Sin comentarios todavía.</p>';
    } catch (err) {
      hilo.querySelector('.mu-resps').innerHTML = `<p class="mu-meta">${esc(err.message)}</p>`;
    }
  }

  $('[data-lista]').addEventListener('click', async (e) => {
    const art = e.target.closest('.mu-post');
    if (!art) return;
    const id = art.dataset.id;
    const p = posts.find((x) => x.id === id);
    if (e.target.closest('[data-ver]')) return lightbox(`/api/club/muro/foto?id=${id}${Z ? '&' + Z : ''}`, `Foto de ${p?.nombre}`);
    const b = e.target.closest('[data-like]');
    if (b) {
      b.disabled = true;
      try {
        const r = await api('/api/club/muro/like', conZ({ id, dispositivo }));
        r.diste ? likes.add(id) : likes.delete(id);
        guardar('cadalado.muro.likes', [...likes].slice(-500));
        if (p) p.likes = r.likes;
        b.classList.toggle('on', r.diste);
        b.setAttribute('aria-pressed', r.diste);
        b.querySelector('span').textContent = r.likes || '';
      } catch (err) {
        alert(err.message);
      } finally {
        b.disabled = false;
      }
      return;
    }
    if (e.target.closest('[data-resp]')) {
      if (abiertos.has(id)) {
        abiertos.delete(id);
        art.querySelector('[data-hilo]').hidden = true;
        pintar(); // vuelve la vista previa con los primeros comentarios
      } else {
        abiertos.add(id);
        art.querySelector('.mu-previa')?.remove(); // el hilo completo reemplaza a la vista previa
        abrirHilo(id);
        art.querySelector('[data-hilo] input[name=texto]')?.focus();
      }
      art.querySelector('[data-resp]').setAttribute('aria-expanded', abiertos.has(id));
      return;
    }
    const ra = e.target.closest('[data-responder-a]');
    if (ra) {
      // abre el hilo (si estaba en la vista previa) y deja el formulario respondiéndole a ese comentario
      if (!abiertos.has(id)) { abiertos.add(id); art.querySelector('.mu-previa')?.remove(); await abrirHilo(id); art.querySelector('[data-resp]')?.setAttribute('aria-expanded', 'true'); }
      const form = art.querySelector('[data-hilo] form');
      if (form) responderA(form, ra.dataset.responderA, ra.dataset.nombreA);
      return;
    }
    const br = e.target.closest('[data-borrar-resp]');
    if (br) {
      if (!await pregunta('¿Borrar este comentario?')) return;
      try {
        const d = await api('/api/club/muro/respuestas/borrar', conZ({ id, rid: br.dataset.borrarResp }));
        if (p) p.respuestas = d.respuestas;
        art.querySelector('[data-resp] span').textContent = d.respuestas || 'Comentar';
        if (abiertos.has(id)) cargarResps(id, art.querySelector('[data-hilo]'));
        else cargar(); // se borró desde la vista previa
      } catch (err) { alert(err.message); }
      return;
    }
    if (e.target.closest('[data-editar]') && p) {
      // se edita ahí mismo, sobre el texto de la publicación
      if (art.querySelector('.mu-editar')) return;
      const form = document.createElement('form');
      form.className = 'mu-editar';
      form.innerHTML = `<textarea class="mu-input" maxlength="2000" rows="3" aria-label="Editar la publicación"></textarea>
        <div><small>Enter guarda · Esc cancela · Shift+Enter baja de renglón</small><button type="button" class="mu-borrar" data-cancelar>Cancelar</button><button class="button primary">Guardar</button></div>`;
      const area = form.querySelector('textarea');
      area.value = p.texto || '';
      const texto = art.querySelector('.mu-texto');
      if (texto) texto.replaceWith(form); else art.querySelector('header').after(form);
      const ajustar = () => { area.style.height = 'auto'; area.style.height = area.scrollHeight + 'px'; };
      ajustar(); area.addEventListener('input', ajustar);
      area.focus(); area.setSelectionRange(area.value.length, area.value.length);
      form.querySelector('[data-cancelar]').onclick = () => pintar();
      area.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') { ev.preventDefault(); pintar(); }
        else if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); form.requestSubmit(); }
      });
      form.onsubmit = async (ev) => {
        ev.preventDefault();
        const boton = form.querySelector('button.primary');
        boton.disabled = true;
        try {
          const d = await api('/api/club/muro/editar', conZ({ id, texto: area.value }));
          p.texto = d.texto;
          p.editado = Date.now();
          pintar();
        } catch (err) { boton.disabled = false; aviso($('[data-aviso]'), err.message); }
      };
      return;
    }
    if (e.target.closest('[data-denunciar]') && p) {
      if (!await pregunta('¿Denunciar esta publicación por contenido inadecuado? Con varias denuncias se oculta hasta que la revise un admin.')) return;
      try {
        const r = await api('/api/club/muro/denunciar', conZ({ id }));
        alert(r.ya ? 'Ya la habías denunciado.' : r.oculta ? 'Gracias. La publicación quedó oculta hasta que la revise un admin.' : 'Gracias por avisar. Un admin la va a revisar.');
        if (r.oculta) cargar();
      } catch (err) { alert(err.message); }
      return;
    }
    const bm = e.target.closest('[data-moderar]');
    if (bm && p) {
      const accion = bm.dataset.moderar;
      try {
        await api('/api/club/muro/moderar', conZ({ id, accion }));
        cargar();
      } catch (err) { alert(err.message); }
      return;
    }
    if (e.target.closest('[data-restringir]') && p) {
      const span = art.querySelector('.mu-mod');
      span.innerHTML = `<span class="mu-meta">Restringir a @${esc(p.usuario)}:</span><button class="mu-borrar" data-restr="fotos">Sin fotos 7 días</button><button class="mu-borrar mu-peligro" data-restr="publicar">Sin publicar 7 días</button><button class="mu-borrar mu-ok" data-restr="nada">Levantar restricciones</button><button class="mu-borrar" data-restr="">Cancelar</button>`;
      return;
    }
    const br2 = e.target.closest('[data-restr]');
    if (br2 && p) {
      if (!br2.dataset.restr) return pintar();
      try {
        const r = await api('/api/club/muro/restringir', { usuario: p.usuario, tipo: br2.dataset.restr, dias: 7 });
        alert(br2.dataset.restr === 'nada' ? `Listo: @${p.usuario} ya no tiene restricciones.` : `Listo: @${p.usuario} quedó restringido.`);
      } catch (err) { alert(err.message); }
      return pintar();
    }
    if (e.target.closest('[data-fijar]') && p) {
      try {
        await api('/api/club/muro/fijar', conZ({ id, valor: !p.fijado }));
        cargar();
      } catch (err) { alert(err.message); }
      return;
    }
    if (e.target.closest('[data-borrar]')) {
      if (!await pregunta('¿Borrar esta publicación?')) return;
      try {
        await api('/api/club/muro/borrar', conZ({ id, clave: claves[id] }));
        delete claves[id];
        guardar('cadalado.muro.claves', claves);
        posts = posts.filter((x) => x.id !== id);
        pintar();
      } catch (err) {
        alert(err.message);
      }
    }
  });

  await cargar();
  const reloj = setInterval(refrescar, 30000);
  const alVolverAVer = () => !document.hidden && refrescar();
  document.addEventListener('visibilitychange', alVolverAVer);
  limpiezas.push(() => { clearInterval(reloj); document.removeEventListener('visibilitychange', alVolverAVer); removeEventListener('hashchange', irAlPost); });
}

// ---------------------------------------------------------------- sugerencias
const TIPOS = [['juego', 'Juego nuevo'], ['cambio', 'Cambio en la página'], ['otro', 'Otra idea']];
const ESTADO = { camino: 'En camino', hecho: 'Hecho' };

export async function montarSugerencias(raiz) {
  const u = await yo();
  let tipo = 'juego';
  let filtro = '';
  let lista = [];
  let admin = false;
  raiz.innerHTML = `
    <form class="sg-form" data-form>
      <span class="eyebrow">Proponé algo</span>
      <div class="sg-tipos" role="radiogroup" aria-label="Tipo de idea">${TIPOS.map(([k, t]) => `<button type="button" role="radio" data-tipo="${k}" aria-checked="${k === tipo}">${t}</button>`).join('')}</div>
      <textarea class="mu-input" name="texto" maxlength="400" rows="4" placeholder="Ej.: un Pictionary para jugar en grupo, un modo por equipos en la carrera, que el casino tenga póker…"></textarea>
      ${u ? `<p class="mu-como">Sugerís como <b>${esc(u.nombre)}</b></p>` : `<input class="mu-input" name="nombre" maxlength="30" placeholder="Tu nombre (opcional)" value="${esc(guardado(NOMBRE, ''))}">`}
      <button class="button primary">Mandar idea <span class="arrow">↗</span></button>
      <p class="mu-aviso" data-aviso hidden></p>
    </form>
    <div class="sg-lado">
      <div class="sg-filtros" role="tablist">${[['', 'Todas'], ['juego', 'Juegos'], ['cambio', 'Cambios'], ['otro', 'Otras']].map(([k, t]) => `<button role="tab" data-filtro="${k}" aria-selected="${k === filtro}">${t}</button>`).join('')}</div>
      <ol class="sg-lista" data-lista><li class="muted">Cargando ideas…</li></ol>
    </div>`;
  const $ = (s) => raiz.querySelector(s);
  const form = $('[data-form]');

  function pintar() {
    const ver = lista.filter((x) => !filtro || x.tipo === filtro);
    $('[data-lista]').innerHTML = ver.length
      ? ver
          .map(
            (x) => `<li class="sg-item ${x.estado === 'hecho' ? 'hecho' : ''}" data-id="${x.id}">
        <button class="sg-voto ${votos.has(x.id) ? 'on' : ''}" data-votar aria-pressed="${votos.has(x.id)}" aria-label="Apoyar esta idea">${ICONO.flecha}<b>${x.votos}</b></button>
        <div class="sg-cuerpo">
          <div class="sg-tags"><span class="sg-tipo">${TIPOS.find(([k]) => k === x.tipo)?.[1] || 'Idea'}</span>${x.estado ? `<span class="sg-estado ${x.estado}">${ESTADO[x.estado]}</span>` : ''}</div>
          <p>${esc(x.texto)}</p>
          <span class="mu-meta">${esc(x.nombre)} · ${fecha(x.t)}${sugClaves[x.id] || x.puedeBorrar ? ' · <button class="mu-borrar" data-borrar>Borrar</button>' : ''}</span>
          ${admin ? `<span class="sg-admin">${['', 'camino', 'hecho'].map((e) => `<button data-estado="${e}" ${x.estado === e ? 'disabled' : ''}>${ESTADO[e] || 'Pendiente'}</button>`).join('')}</span>` : ''}
        </div></li>`
          )
          .join('')
      : `<li class="mu-vacio">${filtro ? 'No hay ideas de este tipo todavía.' : 'Todavía no hay ideas. ¡Tirá la primera!'}</li>`;
  }
  async function cargar() {
    try {
      const d = await api('/api/club/sugerencias');
      lista = d.sugerencias;
      admin = d.admin;
      pintar();
    } catch (err) {
      $('[data-lista]').innerHTML = `<li class="mu-vacio">No pudimos cargar las ideas (${esc(err.message)}).</li>`;
    }
  }

  raiz.querySelector('.sg-tipos').onclick = (e) => {
    const b = e.target.closest('[data-tipo]');
    if (!b) return;
    tipo = b.dataset.tipo;
    raiz.querySelectorAll('[data-tipo]').forEach((x) => x.setAttribute('aria-checked', x === b));
  };
  raiz.querySelector('.sg-filtros').onclick = (e) => {
    const b = e.target.closest('[data-filtro]');
    if (!b) return;
    filtro = b.dataset.filtro;
    raiz.querySelectorAll('[data-filtro]').forEach((x) => x.setAttribute('aria-selected', x === b));
    pintar();
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const boton = form.querySelector('button.primary');
    boton.disabled = true;
    try {
      const nombre = form.nombre?.value.trim() || '';
      if (form.nombre) guardar(NOMBRE, nombre);
      const r = await api('/api/club/sugerencias', { tipo, texto: form.texto.value, nombre });
      sugClaves[r.sugerencia.id] = r.clave;
      guardar('cadalado.sug.claves', sugClaves);
      lista.push(r.sugerencia);
      form.texto.value = '';
      aviso($('[data-aviso]'), '¡Gracias! Ya quedó en la lista.', false);
      filtro = '';
      raiz.querySelectorAll('[data-filtro]').forEach((x) => x.setAttribute('aria-selected', x.dataset.filtro === ''));
      pintar();
    } catch (err) {
      aviso($('[data-aviso]'), err.message);
    } finally {
      boton.disabled = false;
    }
  };
  $('[data-lista]').addEventListener('click', async (e) => {
    const li = e.target.closest('.sg-item');
    if (!li) return;
    const id = li.dataset.id;
    const x = lista.find((y) => y.id === id);
    try {
      if (e.target.closest('[data-votar]')) {
        const r = await api('/api/club/sugerencias/votar', { id, dispositivo });
        r.diste ? votos.add(id) : votos.delete(id);
        guardar('cadalado.sug.votos', [...votos].slice(-500));
        x.votos = r.votos;
        pintar();
      } else if (e.target.closest('[data-borrar]')) {
        if (!await pregunta('¿Borrar esta idea?')) return;
        await api('/api/club/sugerencias/borrar', { id, clave: sugClaves[id] });
        delete sugClaves[id];
        guardar('cadalado.sug.claves', sugClaves);
        lista = lista.filter((y) => y.id !== id);
        pintar();
      } else if (e.target.closest('[data-estado]')) {
        const estado = e.target.closest('[data-estado]').dataset.estado;
        await api('/api/club/sugerencias/estado', { id, estado });
        x.estado = estado;
        pintar();
      }
    } catch (err) {
      alert(err.message);
    }
  });
  await cargar();
}
