export const NPC_NAVIDAD = ['ferchus', 'elidiprimio'];
export const tieneEstilos = id => NPC_NAVIDAD.includes(id);

export const ESTILOS_NAVIDAD = [
  ['', 'Según la temporada'],
  ['original', 'Original'],
  ['navidad', 'Navideño'],
];

// En los juegos con selector propio, el estilo solo acompaña a la skin equipada.
export const estiloPara = (npc, look) => tieneEstilos(npc) && look?.npc === npc ? look.estiloNpc : undefined;

export const navidadActiva = () => globalThis.document?.documentElement.dataset.temporada === 'navidad';

export function modeloVisual(modelo, estiloNpc) {
  if (tieneEstilos(modelo) && (estiloNpc === 'navidad' || (!estiloNpc && navidadActiva()))) {
    return `${modelo}-navidad`;
  }
  return modelo;
}

export function lookVisual(look) {
  const modelo = modeloVisual(look.modelo, look.estiloNpc);
  if (modelo === look.modelo) return look;
  return { ...look, modelo, clips: { ...look.clips, corre: 'Running', camina: 'Walking' } };
}
