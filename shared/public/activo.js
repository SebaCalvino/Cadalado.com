// "En línea" de verdad: avisa al club que estás acá solo si tocaste algo hace poco y la pestaña se ve.
// Una pestaña abierta y olvidada ya no te deja "en línea" por horas (antes contaba cualquier consulta al servidor).
(() => {
  if (window.__cadaladoActivo) return;
  window.__cadaladoActivo = true;
  const INPUT_MS = 2 * 60_000, CADA_MS = 45_000;
  let ultimoInput = 0, ultimoAviso = 0;
  const avisar = () => {
    const ahora = Date.now();
    if (document.visibilityState !== 'visible' || ahora - ultimoInput > INPUT_MS || ahora - ultimoAviso < CADA_MS) return;
    ultimoAviso = ahora;
    fetch('/api/club/activo', { method: 'POST', credentials: 'same-origin', keepalive: true }).catch(() => {});
  };
  const tocar = () => { ultimoInput = Date.now(); avisar(); };
  for (const ev of ['keydown', 'pointerdown', 'pointermove', 'touchstart', 'wheel']) addEventListener(ev, tocar, { passive: true, capture: true });
  addEventListener('visibilitychange', avisar);
  setInterval(avisar, CADA_MS);
})();
