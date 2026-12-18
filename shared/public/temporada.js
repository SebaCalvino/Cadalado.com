// La portada y los juegos comparten esta bandera. La vista previa solo se guarda en la pestaña.
(() => {
  const temporadaPredeterminada = 'normal';
  const clave = 'cadalado.temporada';
  const tema = new URLSearchParams(location.search).get('tema');
  const elegido = tema === 'navidad' || tema === 'normal' ? tema : null;
  let temporada = elegido ?? temporadaPredeterminada;

  try {
    if (elegido) sessionStorage.setItem(clave, elegido);
    else temporada = sessionStorage.getItem(clave) ?? temporadaPredeterminada;
  } catch {
    // El parámetro sigue funcionando cuando el navegador bloquea el almacenamiento.
  }

  if (temporada !== 'navidad') return;
  document.documentElement.dataset.temporada = temporada;
  for (const texto of document.querySelectorAll('[data-texto-navidad]')) {
    texto.textContent = texto.dataset.textoNavidad;
  }
  for (const imagen of document.querySelectorAll('[data-img-navidad]')) {
    imagen.src = imagen.dataset.imgNavidad;
  }
  const estilo = document.createElement('link');
  estilo.rel = 'stylesheet';
  estilo.href = '/comun/navidad/tema.css';
  document.head.append(estilo);
})();
