// cadalado en Cloudflare: el Worker recibe los pedidos, sirve los archivos del sitio (páginas, modelos,
// imágenes: no pasan por acá salvo las rutas de abajo) y manda cada pedido de /api al Durable Object
// que corresponde: el de la sala (si es de una sala) o el del club (todo lo demás).
export { Objeto } from './objeto.js';

const SALA = /^\/api\/(memes|casino|carrera|royale|haxball|pelea|futbol|picada|basket|gta)\/salas\/([A-Za-z0-9-]{3,24})(?:\/|$)/;
const TRUCO = /^\/api\/truco\/rooms\/([A-Za-z0-9]{5})(?:\/|$)/;
const AJEDREZ = /^\/ajedrez\/api\/game\/([a-z0-9]{4,16})(?:\/|$)/;
const POS = /^\/api\/(royale|haxball|carrera|pelea|futbol|picada|basket|gta)\/pos$/;
// páginas de sala: se sirve el juego y él acomoda la dirección
const PAGINA_SALA = /^\/(royale|carrera|casino|memes|haxball|pelea|futbol|picada|truco|basket|gta)\/(?:sala|mesa)\/[A-Za-z0-9-]+\/?$|^\/(ajedrez)\/(?:game\/[a-z0-9]+|local)\/?$|^\/(pelea|futbol)\/(?:bots|local)\/?$|^\/(haxball)\/(?:local|entrenar)\/?$|^\/(basket)\/jugar\/?$/;
const REDIRIGIR = { '/equipo': '/', '/creadores': '/' };
// juegos ocultos por ahora (en obras): ni la página ni la API se pueden usar. Para volver a mostrarlo, sacalo
// de acá, de "run_worker_first" en wrangler.json y el `oculto` de portal/public/js/datos.js.
const OCULTOS = /^\/(?:api\/)?(gta)(?:\/|$)/;
const DOMINIO = 'https://cadalado.com';

// La dirección vieja (*.workers.dev): las páginas muestran que el sitio se mudó y te llevan a cadalado.com
// (a la misma página). La API sigue andando para que no se corten las partidas que ya estaban abiertas.
function paginaMudanza(destino) {
  const d = destino.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  return new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><meta http-equiv="refresh" content="4;url=${d}"><link rel="canonical" href="${d}">
<title>cadalado se mudó a cadalado.com</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@800;900&family=Barlow:wght@500;700&display=swap">
<style>
  :root{color-scheme:dark}
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(ellipse at 50% 0%,#2a3320,#141413 70%);color:#f4f1ea;font-family:Barlow,system-ui,sans-serif;padding:16px;box-sizing:border-box}
  main{max-width:520px;width:100%;text-align:center;padding:34px 26px;border-radius:18px;background:#1b1d19;box-shadow:inset 0 0 0 2px #c5f04a55,0 30px 80px #0009}
  .etq{display:inline-block;padding:5px 12px;border-radius:99px;background:#c5f04a;color:#141413;font:800 13px 'Barlow Condensed',sans-serif;letter-spacing:.12em;text-transform:uppercase}
  h1{margin:16px 0 8px;font:900 48px/.95 'Barlow Condensed',sans-serif;text-transform:uppercase}
  h1 em{color:#c5f04a;font-style:normal}
  p{margin:0 0 22px;color:#c9c6bd;font-size:17px;line-height:1.45}
  a.btn{display:inline-block;padding:14px 26px;border-radius:12px;background:#c5f04a;color:#141413;text-decoration:none;font:900 20px 'Barlow Condensed',sans-serif;text-transform:uppercase;letter-spacing:.04em}
  .barra{height:4px;margin-top:22px;border-radius:9px;background:#2c3127;overflow:hidden}
  .barra i{display:block;height:100%;width:0;background:#c5f04a;animation:carga 4s linear forwards}
  @keyframes carga{to{width:100%}}
</style></head><body><main>
<span class="etq">Nos mudamos</span>
<h1>Ahora estamos en <em>cadalado.com</em></h1>
<p>Esta dirección ya no se usa. Te llevamos solo en unos segundos. Allá entrá con tu usuario y contraseña: tus fichas y tus skins te están esperando.</p>
<a class="btn" href="${d}">Ir a cadalado.com</a>
<div class="barra"><i></i></div>
</main><script>setTimeout(()=>location.replace(${JSON.stringify(destino)}),4000)</script></body></html>`, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

async function objetoPara(request, path) {
  let m;
  if ((m = SALA.exec(path))) return `${m[1]}:${m[2].toUpperCase()}`;
  if ((m = TRUCO.exec(path))) return `truco:${m[1].toUpperCase()}`;
  if ((m = AJEDREZ.exec(path))) return `ajedrez:${m[1]}`;
  if ((m = POS.exec(path))) {
    // el plan B de posiciones va a la sala (el código viene en la consulta o en el cuerpo)
    let code = new URL(request.url).searchParams.get('code');
    if (!code && request.method === 'POST') code = (await request.clone().json().catch(() => ({}))).code;
    if (code && /^[A-Za-z0-9-]{3,24}$/.test(code)) return `${m[1]}:${String(code).toUpperCase()}`;
  }
  return 'club';
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (OCULTOS.test(path)) {
      const pagina = await env.ASSETS.fetch(new Request(new URL('/404.html', url), { method: 'GET' }));
      return new Response(path.startsWith('/api/') ? JSON.stringify({ error: 'No existe' }) : pagina.body, { status: 404, headers: { 'content-type': path.startsWith('/api/') ? 'application/json' : 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
    }
    if (url.hostname.endsWith('.workers.dev') && request.method === 'GET' && !path.startsWith('/api/') && !path.startsWith('/ajedrez/api/') && (request.headers.get('accept') || '').includes('text/html')) {
      return paginaMudanza(DOMINIO + path + url.search);
    }
    if (path.startsWith('/api/') || path.startsWith('/ajedrez/api/')) {
      const nombre = await objetoPara(request, path);
      // El cuerpo se lee una vez: así el pedido se puede repetir si el objeto se reinició en el medio
      // (pasa en cada deploy: Cloudflare reinicia los Durable Objects y corta lo que estaba en curso).
      const cuerpo = request.method === 'GET' || request.method === 'HEAD' || request.headers.get('upgrade') === 'websocket' ? null : await request.arrayBuffer();
      let ultimo;
      for (let intento = 0; intento < 3; intento++) {
        const stub = env.OBJETOS.get(env.OBJETOS.idFromName(nombre)); // un stub nuevo por intento (el viejo puede quedar roto)
        const pedido = new Request(request, cuerpo === null ? {} : { body: cuerpo });
        pedido.headers.set('x-objeto', nombre);
        try {
          return await stub.fetch(pedido);
        } catch (e) {
          ultimo = e;
          // solo se repite lo que Cloudflare marca como seguro de repetir (y no si el objeto está sobrecargado)
          if (!e?.retryable || e?.overloaded) break;
          await new Promise((r) => setTimeout(r, 120 * (intento + 1)));
        }
      }
      console.error(ultimo);
      // el detalle dice qué pasó (por ejemplo, un límite diario de Cloudflare) y se pide esperar antes de reintentar
      return Response.json({ error: 'No se pudo completar la operación. Probá de nuevo.', detalle: String(ultimo?.message || ultimo || '').slice(0, 200) }, { status: 503, headers: { 'retry-after': '10' } });
    }
    if (REDIRIGIR[path]) return Response.redirect(new URL(REDIRIGIR[path], url), 302);
    const m = PAGINA_SALA.exec(path);
    if (m) return env.ASSETS.fetch(new Request(new URL(`/${m[1] || m[2] || m[3] || m[4] || m[5]}/`, url), request));
    return env.ASSETS.fetch(request);
  },
};
