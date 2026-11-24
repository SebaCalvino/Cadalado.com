// fetch con tiempo límite: si el servidor no contesta (por ejemplo, mientras Cloudflare reinicia algo después
// de un deploy), el pedido se corta y se reintenta en vez de dejar la página trabada esperando para siempre.
// Los GET se reintentan solos; los POST no (podrían hacer dos veces lo mismo).
export async function fetchConTiempo(url, opciones = {}, { ms = 8000, reintentos = null } = {}) {
  const metodo = (opciones.method || 'GET').toUpperCase();
  const intentos = 1 + (reintentos ?? (metodo === 'GET' ? 1 : 0));
  let ultimo;
  for (let i = 0; i < intentos; i++) {
    const corte = new AbortController();
    const reloj = setTimeout(() => corte.abort(), ms);
    try {
      const res = await fetch(url, { ...opciones, signal: corte.signal });
      clearTimeout(reloj);
      return res;
    } catch (e) {
      clearTimeout(reloj);
      ultimo = e;
      if (i + 1 < intentos) await new Promise((ok) => setTimeout(ok, 400 * (i + 1)));
    }
  }
  throw Object.assign(new Error('El servidor no contesta. Probá de nuevo en un rato.'), { status: 0, causa: ultimo });
}
