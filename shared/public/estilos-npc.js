export const ESTILOS_FERCHUS = [
  ['', 'Según la temporada'],
  ['original', 'Original'],
  ['navidad', 'Navideño'],
];

export const navidadActiva = () => globalThis.document?.documentElement.dataset.temporada === 'navidad';

export function modeloVisual(modelo, estiloNpc) {
  if (modelo === 'ferchus' && (estiloNpc === 'navidad' || (!estiloNpc && navidadActiva()))) {
    return 'ferchus-navidad';
  }
  return modelo;
}

export function lookVisual(look) {
  const modelo = modeloVisual(look.modelo, look.estiloNpc);
  if (modelo === look.modelo) return look;
  return { ...look, modelo, clips: { ...look.clips, corre: 'Running', camina: 'Walking' } };
}
