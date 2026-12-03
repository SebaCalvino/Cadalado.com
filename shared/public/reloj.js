// Reloj para la simulación del anfitrión (Haxball, La Canchita, Cada Lado Kombat).
// Con setInterval, si el anfitrión cambia de pestaña o minimiza, el navegador lo frena a una vuelta por
// segundo (o menos) y la partida se congela para todos. Los temporizadores de un Worker no se frenan así.
// Uso: const parar = cadaTanto(fn, 1000 / 60);  …  parar();
export function cadaTanto(fn, ms) {
  let w = null, url = null, id = null;
  try {
    url = URL.createObjectURL(new Blob([`let t;onmessage=(e)=>{clearInterval(t);if(e.data>0)t=setInterval(()=>postMessage(0),e.data)}`], { type: 'text/javascript' }));
    w = new Worker(url);
    w.onmessage = () => {
      try {
        fn();
      } catch (e) {
        console.error(e);
      }
    };
    w.postMessage(ms);
  } catch {
    w = null;
    id = setInterval(fn, ms);
  }
  return () => {
    if (w) {
      w.postMessage(0);
      w.terminate();
      URL.revokeObjectURL(url);
    }
    clearInterval(id);
  };
}
