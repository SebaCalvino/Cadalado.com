import { iniciarPagina, api, yo } from './comun.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const volver = (() => {
  try {
    const destino = new URL(params.get('volver') || '/perfil', location.origin);
    if (destino.origin === location.origin) return destino.href;
  } catch {}
  return location.origin + '/perfil';
})();
const fragmento = new URLSearchParams(location.hash.slice(1));
const enlace = fragmento.get('restablecer');
const verificar = fragmento.get('verificar');
let modo = enlace ? 'enlace' : location.hash === '#crear' ? 'registro' : 'entrar';
if (enlace || verificar) history.replaceState(null, '', location.pathname + location.search);
iniciarPagina();

const acciones = {
  entrar: ['Entrar', '/api/club/entrar'],
  registro: ['Crear cuenta', '/api/club/registro'],
  correo: ['Enviar enlace', '/api/club/recuperacion/enlace'],
  codigo: ['Cambiar la contraseña y entrar', '/api/club/recuperar'],
  enlace: ['Cambiar la contraseña y entrar', '/api/club/recuperar'],
};
let correoHabilitado = false, googleHabilitado = false;
const mostrar = (selector, visible) => $(selector).classList.toggle('hidden', !visible);
const mostrarGrupo = (selector, visible) => document.querySelectorAll(selector).forEach((el) => el.classList.toggle('hidden', !visible));

function pintar() {
  const acceso = modo === 'entrar' || modo === 'registro';
  document.querySelectorAll('[data-modo]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.modo === modo)));
  mostrarGrupo('[data-solo-registro]', modo === 'registro');
  mostrar('[data-solo-recuperar]', modo === 'codigo');
  mostrar('[data-campo-usuario]', modo !== 'enlace');
  mostrar('[data-campo-clave]', modo !== 'correo');
  mostrar('[data-ayuda-correo]', modo === 'correo');
  mostrar('[data-ayuda-enlace]', modo === 'enlace');
  mostrar('[data-google]', googleHabilitado && modo !== 'enlace');
  mostrar('[data-google-o]', googleHabilitado && acceso);
  mostrar('[data-otro-metodo]', modo === 'correo' || (modo === 'codigo' && correoHabilitado));
  $('[data-otro-metodo]').textContent = modo === 'correo' ? 'Usar mi código personal' : 'Recibir un enlace por correo';
  $('[data-enviar]').textContent = acciones[modo][0];
  $('[data-label-clave]').textContent = acceso ? 'Contraseña' : 'Contraseña nueva';
  $('[data-label-usuario]').textContent = modo === 'registro' ? 'Usuario' : 'Usuario o correo';
  $('#clave').autocomplete = modo === 'entrar' ? 'current-password' : 'new-password';
  $('[data-olvide]').textContent = acceso ? '¿Te olvidaste la contraseña?' : 'Volver a entrar';
}

function elegir(nuevo) {
  if ($('[data-enviar]').disabled) return;
  modo = nuevo;
  $('[data-error]').textContent = '';
  $('[data-estado]').textContent = '';
  $('#clave').value = '';
  pintar();
  $(modo === 'enlace' ? '#clave' : modo === 'codigo' && $('#usuario').value ? '#codigo' : '#usuario').focus();
}

$('[data-olvide]').onclick = () => elegir(['entrar', 'registro'].includes(modo) ? correoHabilitado ? 'correo' : 'codigo' : 'entrar');
$('[data-otro-metodo]').onclick = () => elegir(modo === 'correo' ? 'codigo' : 'correo');
document.querySelectorAll('[data-modo]').forEach((b) => (b.onclick = () => elegir(b.dataset.modo)));
pintar();

if (verificar) {
  yo().then(async (u) => {
    if (!u) {
      $('[data-estado]').textContent = 'Entrá con tu cuenta para verificar tu correo.';
      return;
    }
    await api('/api/club/recuperacion/verificar', { enlace: verificar });
    location.replace('/perfil#cuenta');
  }).catch((e) => { $('[data-error]').textContent = e.message; });
} else if (!enlace) yo().then((u) => u && location.replace(volver));
api('/api/club/recuperacion/estado').then(({ correo }) => {
  correoHabilitado = !!correo;
  pintar();
}).catch(() => {});
api('/api/club/google/estado').then(({ habilitado }) => {
  googleHabilitado = !!habilitado;
  const ruta = new URL(volver);
  const destino = ruta.pathname.startsWith('//') ? '/perfil' : ruta.pathname + ruta.search + ruta.hash;
  $('[data-google]').href = '/api/club/google?volver=' + encodeURIComponent(destino);
  pintar();
}).catch(() => {});
if (params.has('error')) $('[data-error]').textContent = params.get('error').slice(0, 160);

$('[data-form]').addEventListener('submit', async (e) => {
  e.preventDefault();
  const boton = $('[data-enviar]'), error = $('[data-error]'), estado = $('[data-estado]');
  if (boton.disabled) return;
  error.textContent = '';
  estado.textContent = '';
  const usuario = $('#usuario').value.trim();
  const clave = $('#clave').value;
  const codigo = $('#codigo').value.trim();
  if (modo !== 'enlace' && usuario.length < 3) {
    error.textContent = modo === 'registro' ? 'Poné tu usuario.' : 'Poné tu usuario o tu correo.';
    return;
  }
  if (modo === 'codigo' && !codigo) { error.textContent = 'Poné tu código personal.'; return; }
  if (modo !== 'correo' && clave.length < (modo === 'entrar' ? 1 : 6)) {
    error.textContent = modo === 'entrar' ? 'Poné tu contraseña.' : 'La contraseña tiene que tener al menos 6 caracteres.';
    return;
  }
  const datos = { usuario };
  if (modo !== 'correo') datos.clave = clave;
  if (modo === 'registro') Object.assign(datos, { nombre: $('#nombre').value.trim(), email: $('#email').value.trim() });
  if (modo === 'codigo') datos.codigo = codigo;
  if (modo === 'enlace') datos.enlace = enlace;
  boton.disabled = true;
  try {
    const r = await api(acciones[modo][1], datos);
    if (modo === 'correo') {
      estado.textContent = 'Si la cuenta tiene un correo verificado, te va a llegar un enlace. Revisá también el correo no deseado.';
      return;
    }
    try {
      localStorage.setItem('chessort.name', r.usuario.nombre);
      localStorage.setItem('truco-name', r.usuario.nombre);
    } catch {}
    if (verificar && modo === 'entrar') {
      await api('/api/club/recuperacion/verificar', { enlace: verificar });
      location.replace('/perfil#cuenta');
      return;
    }
    location.replace(volver);
  } catch (err) {
    error.textContent = err.message;
  } finally {
    boton.disabled = false;
  }
});
