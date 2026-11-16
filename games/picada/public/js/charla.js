// Lo que dicen los NPC en La Carrera de Elidiprimio. Se mezcla con lo de cada personaje (dichos.js y sus frases de siempre).
// {jugador} se reemplaza por el nombre de alguien de la carrera.
import { dicho } from '/comun/dichos.js';
import { frase, POR_ID } from '/comun/npcs.js';

const COMUN = {
  largada: ['Agarrate que salgo.', '¿Quién se anima a una picada?', 'Esta la gano yo, anotalo.', 'Motor caliente, cabeza fría.', 'El que llega último paga las facturas.'],
  pasa: ['¡Chau, {jugador}!', 'Te pasé por afuera, {jugador}.', 'Permiso, permiso…', 'Correte que vengo fuerte.', 'Saludos desde adelante, {jugador}.', '¿Ese era tu kart o una carretilla?'],
  pasado: ['¡Eh, {jugador}! Eso fue con ventaja.', 'Ya te alcanzo, {jugador}.', 'Disfrutalo, que dura poco.', 'Te dejé pasar, no te agrandes.'],
  golpe: ['¿Quién me tiró eso?', '¡Así no se juega!', 'Me hiciste trompo, {jugador}…', 'Esto lo hablamos después.', 'Me mareé todo.'],
  pega: ['¡Tomá, {jugador}!', 'Puntería de profesional.', 'Perdón, {jugador}, se me escapó.', 'Ni lo vio venir.'],
  muro: ['¿Quién puso ese muro ahí?', 'El muro se me tiró encima.', 'Eso no cuenta.'],
  ultima: ['¡Última vuelta! Ahora sí se pone bueno.', 'Última vuelta, agárrense.', 'Se viene el final, chicos.'],
  salto: ['¡Vuelooo!', '¡Miren cómo vuelo!', 'Aterrizaje de diez.'],
  miniturbo: ['Derrape perfecto.', '¡Turbo!', 'Así se dobla.'],
};
const ITEM = {
  mate: ['Un matecito y arranco.', 'Mate cebado, motor cargado.'],
  fichas: ['Apuesto todo a esta recta.', 'Ficha va, ficha viene.'],
  tiza: ['¡Tiza va!', 'Pasá al frente, {jugador}.', 'Esto entra en la prueba.'],
  medialuna: ['Te dejo una medialuna de regalo.', 'Cuidado que resbala.', 'Factura gratis para el de atrás.'],
  resumen: ['Te mando el resumen, {jugador}.', 'Leelo, que entra todo.', 'Resumen en camino.'],
  shofar: ['¡Tuuuuuu!', '¡Shofar para todos!', 'Escuchen esto.'],
  wooop: ['WOOOOOOOOOOP', '¡Dale MXD, dale dale MXD!', 'Corranse que llegó el WOOOP.'],
};

const elegir = (lista) => lista[Math.floor(Math.random() * lista.length)];

// Una frase para el bot `npc` en una situación. A veces usa lo propio del personaje.
export function charla(npc, situacion, jugador = 'alguien', item = null) {
  const propio = Math.random();
  let texto;
  if (situacion === 'item' && item && ITEM[item]) texto = propio < 0.75 ? elegir(ITEM[item]) : frase(npc);
  else if (situacion === 'largada') texto = propio < 0.5 ? dicho(npc, 'saludo', jugador) : elegir(COMUN.largada);
  else if (situacion === 'gana' || situacion === 'pierde') texto = dicho(npc, situacion, jugador);
  else if (situacion === 'pasa' || situacion === 'pega') texto = propio < 0.3 ? dicho(npc, 'gana', jugador) : elegir(COMUN[situacion]);
  else if (situacion === 'golpe') texto = propio < 0.3 ? dicho(npc, 'pierde', jugador) : elegir(COMUN.golpe);
  else if (situacion === 'charla') texto = propio < 0.55 ? frase(npc) : dicho(npc, 'turno', jugador);
  else texto = COMUN[situacion] ? elegir(COMUN[situacion]) : frase(npc);
  return String(texto || frase(npc) || '').replace('{jugador}', jugador);
}

export const nombreNpc = (npc) => POR_ID[npc]?.nombre || 'Bot';
