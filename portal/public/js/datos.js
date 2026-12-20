import { fetchConTiempo } from '/comun/pedir.js';
// ─────────────────────────────────────────────────────────────
//  Catálogo de cadalado: juegos, ideas, equipo y novedades.
//  Para sumar algo, agregá un objeto a la lista que corresponda.
// ─────────────────────────────────────────────────────────────

// estado: 'disponible' | 'desarrollo'
// lobby: dirección de su lista de salas. formato: cómo leerla (ver LECTORES en inicio.js).
const TODOS_LOS_JUEGOS = [
  {
    id: 'gta', nombre: 'Ferchus City 6', rendimiento: 'medio', estado: 'disponible',
    url: '/gta/', linea: 'Ferchus y Vicky toman la ciudad: misiones, armas, autos, locales atendidos por el club y caos multijugador.',
    datos: [['Jugadores', '1–8'], ['Modalidad', 'Mundo abierto con misiones'], ['Controles', 'Teclado y mouse']],
    color: '#c8f449', captura: '/img/gta/portada-chica.webp?v=2', poster: '/img/gta/portada-chica.webp?v=2',
    lobby: '/api/gta/lobby', formato: 'salas',
  },
  {
    id: 'cadadash', nombre: 'Stanca Dash', rendimiento: 'liviano', estado: 'disponible',
    url: '/cadadash/', linea: 'Cinco niveles al ritmo de la música: cubo, nave, bola, OVNI, onda, robot y araña con las caras del club.',
    datos: [['Jugadores', '1'], ['Modalidad', 'Plataformas rítmicas'], ['Niveles', '5']],
    color: '#39e4d4', captura: '/img/cadadash-poster-chico.webp?v=3', poster: '/img/cadadash-poster.webp?v=3',
  },
  {
    id: 'saco',
    rendimiento: 'pesado',
    nombre: 'El robo del saco',
    estado: 'disponible',
    nuevo: true,
    url: '/saco/',
    linea: 'Elidiprimio le robó el saco a Papá Noel. Perseguilo en el trineo de seis renos por el pueblo nevado, el valle de los gigantes de hielo y el glaciar de la aurora: juntá los regalos que se le caen, tirale bolas de nieve y volá con el polvo de estrellas antes de que llegue al palacio.',
    datos: [['Jugadores', '1'], ['Modalidad', 'Persecución navideña'], ['Actos', '3']],
    color: '#c0392b',
    captura: '/img/saco-poster-chico.webp?v=2',
    poster: '/img/saco-poster.webp?v=2',
  },
  {
    id: 'despacho',
    rendimiento: 'liviano',
    nombre: 'El escape del colegio',
    estado: 'disponible',

    url: '/despacho/',
    linea: 'Te quedaste encerrado en la dirección. Aguantá de 00:00 a 06:00 con dos puertas, dos luces, las cámaras del colegio, medio club suelto y una batería que no alcanza para todo.',
    datos: [['Jugadores', '1'], ['Modalidad', 'Terror, de a uno'], ['Noche', '5 minutos']],
    color: '#c23b3b',
    captura: '/img/despacho-poster-chico.webp?v=6',
    poster: '/img/despacho-poster.webp?v=6',
  },
  {
    id: 'royale',
    rendimiento: 'pesado',
    nombre: 'Battle Shmitz',
    estado: 'disponible',

    url: '/royale/',
    linea: 'Saltá del colectivo, explorá ocho lugares, juntá botín y construí para ser quien gane Battle Shmitz.',
    datos: [['Jugadores', 'Hasta 24, con bots'], ['Modalidad', 'Online, tiempo real'], ['Partida', '3 a 6 min']],
    color: '#ff6b5b',
    captura: '/img/royale-poster-chico.webp?v=6',
    poster: '/img/royale-poster.webp?v=6',
    lobby: '/api/royale/lobby',
    formato: 'salas',
  },
  {
    id: 'carrera',
    rendimiento: 'pesado',
    nombre: 'Fall Pibes',
    estado: 'disponible',

    url: '/carrera/',
    linea: 'Carrera de obstáculos en 3D por rondas: barras, martillos, molinos, baldosas que se caen y piñas.',
    datos: [['Jugadores', 'Hasta 16 + bots'], ['Modalidad', 'Online, tiempo real'], ['Partida', '30 a 60 s']],
    color: '#4fd1c5',
    captura: '/img/carrera-poster-chico.webp?v=5',
    poster: '/img/carrera-poster.webp?v=5',
    lobby: '/api/carrera/lobby',
    formato: 'salas',
  },
  {
    id: 'casino',
    rendimiento: 'pesado',
    nombre: 'El casino de Dobro',
    estado: 'disponible',

    url: '/casino/',
    linea: 'Ruleta, blackjack y tragamonedas con fichas de mentira, en mesas compartidas.',
    datos: [['Jugadores', 'Todos en la misma mesa'], ['Juegos', 'Ruleta · Blackjack · Slots'], ['Fichas', '8.000 para arrancar']],
    color: '#f2c94c',
    captura: '/img/casino-poster-chico.webp?v=6',
    poster: '/img/casino-poster.webp?v=6',
    lobby: '/api/casino/lobby',
    formato: 'salas',
  },
  {
    id: 'picada',
    rendimiento: 'pesado',
    nombre: 'La Carrera de Elidiprimio',
    estado: 'disponible',

    url: '/picada/',
    linea: 'Karts en 3D con los personajes del club: elegí tu vehículo (de la banana a la silla de ruedas) y corré en el Estadio del Club. Derrapes con mini-turbo, salto con barrilete, ítems como la tiza de Marti o el WOOOP de Volcho, podio con copa y NPC que hablan todo el tiempo. En las notebooks, elegí el Circuito del Colegio.',
    datos: [['Jugadores', 'Hasta 12 + bots'], ['Pistas', 'Estadio y Colegio'], ['Carrera', '1 a 5 vueltas']],
    color: '#ff6b2c',
    captura: '/img/picada-poster-chico.jpg?v=5',
    poster: '/img/picada-poster.jpg?v=5',
    lobby: '/api/picada/lobby',
    formato: 'salas',
  },
  {
    id: 'futbol',
    rendimiento: 'pesado',
    nombre: 'La Canchita',
    estado: 'disponible',

    url: '/futbol/',
    linea: 'Fútbol 5 a fútbol 8 en 3D con los personajes del club: paredes, voleas, barridas y arqueros que vuelan.',
    datos: [['Jugadores', 'F5 a F8'], ['Rivales', 'Bots o amigos'], ['Partido', '2 a 8 min']],
    color: '#5ae07a',
    captura: '/img/futbol-poster-chico.jpg?v=5',
    poster: '/img/futbol-poster.jpg?v=5',
    lobby: '/api/futbol/lobby',
    formato: 'salas',
  },
  {
    id: 'basket',
    rendimiento: 'pesado',
    nombre: 'El basket del club',
    estado: 'disponible',

    url: '/basket/',
    linea: 'Básquet 5 contra 5 en 3D con los personajes del club y tiros como el 2K: triples, volcadas, alley-oops y tapones.',
    datos: [['Jugadores', '5 contra 5'], ['Modos', 'Contra bots y online'], ['Partido', '2 a 8 min']],
    color: '#ff7a1a',
    captura: '/img/basket-poster-chico.jpg?v=3',
    poster: '/img/basket-poster.jpg?v=3',
    lobby: '/api/basket/lobby',
    formato: 'salas',
  },
  {
    id: 'pelea',
    rendimiento: 'pesado',
    nombre: 'Cada Lado Kombat',
    estado: 'disponible',

    url: '/pelea/',
    linea: 'Pelea 2D con los personajes del club: combos, katanas, shurikens y poderes. En cada ronda te toca un elemento al azar.',
    datos: [['Jugadores', '1v1 o 2v2'], ['Rivales', 'Bots o amigos'], ['Pelea', 'Al mejor de 3']],
    color: '#ff4a3a',
    captura: '/img/pelea-poster-chico.jpg?v=6',
    poster: '/img/pelea-poster.jpg?v=6',
    lobby: '/api/pelea/lobby',
    formato: 'salas',
  },
  {
    id: 'haxball',
    rendimiento: 'liviano',
    nombre: 'Haxball',
    estado: 'disponible',

    url: '/haxball/',
    linea: 'Fútbol 2D por equipos: cada jugador es la cabeza de su personaje. Rojo contra azul.',
    datos: [['Jugadores', '2 a 12'], ['Equipos', 'Rojo y azul'], ['Partido', '2 a 5 min']],
    color: '#4fd1c5',
    captura: '/img/haxball-poster-chico.webp?v=4',
    poster: '/img/haxball-poster.webp?v=4',
    lobby: '/api/haxball/lobby',
    formato: 'salas',
  },
  {
    id: 'memes',
    rendimiento: 'liviano',
    nombre: 'Make it Meme',
    estado: 'disponible',

    url: '/memes/',
    linea: 'Te toca una plantilla, le ponés el texto y todos votan. El meme más gracioso gana.',
    datos: [['Jugadores', '2 a 12'], ['Plantillas', '100 populares'], ['Rondas', '2 a 5']],
    color: '#ff4fa3',
    captura: '/img/memes-poster-chico.webp?v=4',
    poster: '/img/memes-poster.webp?v=4',
    lobby: '/api/memes/lobby',
    formato: 'salas',
  },
  {
    id: 'truco',
    rendimiento: 'liviano',
    nombre: 'Truco',
    estado: 'disponible',
    url: '/truco/',
    linea: 'Mesa de bar en 3D, con señas, envido y bots si falta gente.',
    datos: [['Jugadores', '1 vs 1, 2 vs 2 o 3 vs 3'], ['Modalidad', 'Online, con bots'], ['Partida', 'A 15 o a 30']],
    color: '#ff7a45',
    captura: '/img/truco-poster-chico.webp?v=4',
    poster: '/img/truco-poster.webp?v=4',
    lobby: '/api/truco/lobby',
    formato: 'truco',
  },
  {
    id: 'ajedrez',
    rendimiento: 'liviano',
    nombre: 'Chessort',
    estado: 'disponible',
    url: '/ajedrez/',
    linea: 'Con reloj, revancha y gente mirando. El de siempre, en serio.',
    datos: [['Jugadores', '2'], ['Modalidad', 'Online o en la misma compu'], ['Ritmos', '1 a 30 min o sin reloj']],
    color: '#7aa2ff',
    captura: '/img/ajedrez-poster-chico.webp?v=6',
    poster: '/img/ajedrez-poster.webp?v=6',
    lobby: '/ajedrez/api/lobby',
    formato: 'ajedrez',
  },
];
export const JUEGOS = TODOS_LOS_JUEGOS.filter((j) => !j.oculto);

// Ideas que todavía no son juegos (se muestran como propuestas, no como algo que se puede jugar).
export const IDEAS = [
  { titulo: 'Dibujá y adiviná', texto: 'Uno dibuja, el resto adivina en el chat. Rondas cortas y palabras argentas.', etiqueta: 'Idea' },
  { titulo: 'Generala', texto: 'Cinco dados, cubilete y anotador, como en la mesa de la casa.', etiqueta: 'Idea' },
  { titulo: 'Preguntados criollo', texto: 'Trivia por categorías en tiempo real: el que contesta primero y bien, suma.', etiqueta: 'Idea' },
];

// Solo datos confirmados y sin nombres: cada tarjeta dice qué hizo, no quién.
export const EQUIPO = [
  { rol: 'Sitio y juegos', juegos: ['ajedrez', 'carrera', 'casino', 'memes', 'royale'] },
  { rol: 'Truco', juegos: ['truco'] },
  { rol: 'Equipo', juegos: [] },
];

export const NOVEDADES = [
  { etiqueta: 'Nuevo', titulo: 'Battle Shmitz', texto: 'Colectivo, ocho lugares, cofres, construcción y partidas con amigos y bots.', juego: 'royale' },
  { etiqueta: 'Nuevo', titulo: 'Fall Pibes', texto: 'Obstáculos en 3D, en tiempo real y con bots para llenar la largada.', juego: 'carrera' },
  { etiqueta: 'Nuevo', titulo: 'El casino de Dobro', texto: 'Ruleta, blackjack y tragamonedas con pozo compartido. Fichas de mentira.', juego: 'casino' },
  { etiqueta: 'Nuevo', titulo: 'Make it Meme', texto: '100 plantillas, textos donde quieras y votación anónima.', juego: 'memes' },
  { etiqueta: 'Club', titulo: 'Tu cuenta', texto: 'Historial de todos los juegos, amigos y chat. Desafiá desde el perfil.', enlace: '/club' },
];

// Salas abiertas de todos los juegos: una sola consulta, compartida por toda la página (y guardada 15 s).
// Si el servidor es viejo y no la tiene, se pide juego por juego como antes.
let salasCache = null;
export function salasAbiertas() {
  if (salasCache && Date.now() - salasCache.t < 15000) return salasCache.p;
  const p = fetch('/api/club/salas')
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
    .catch(async () => {
      const out = {};
      await Promise.all(JUEGOS.filter((j) => j.lobby).map(async (j) => {
        try { out[j.id] = await (await fetchConTiempo(j.lobby, { cache: 'no-store' }, { reintentos: 0 })).json(); } catch {}
      }));
      return out;
    });
  salasCache = { t: Date.now(), p };
  return p;
}

// Dónde anda bien cada juego (medido con la compu frenada, como una notebook común):
// "liviano" anda en las notebooks del colegio (i5); "pesado" pide una PC potente como las del labo (i9).
export const RENDIMIENTO = {
  medio: { texto: 'Gráficos adaptables', titulo: 'Ciudad simplificada con resolución ajustable desde Esc.' },
  liviano: { texto: 'Anda en notebook', titulo: 'Anda bien en las notebooks del colegio (i5) y en las PC del labo.' },
  pesado: { texto: 'Para PC del labo', titulo: 'En las notebooks del colegio (i5) puede ir trabado. En las PC del labo (i9) anda perfecto.' },
};
