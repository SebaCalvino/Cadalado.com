// Personajes RETIRADOS del juego (escondidos, no se borraron).
// No aparecen en ningún lado: ni en los bots, ni en la tienda, ni en el casillero, ni en los cofres.
// Para volver a ponerlos: pasar el objeto que quieras de RETIRADOS a la lista NPCS de npcs.js (y su fila
// a SKINS en tienda.js si querés que se vendan). Sus modelos (.glb), fotos, dichos y caras siguen en su lugar.
// Retirados el 25/11/2026: Glinsky, Julo, Faur, Marti, Sandra Bernstein y Ángeles Peña.
export const RETIRADOS = [
  {
    id: 'glinsky',
    nombre: 'Glinsky',
    // foto: pelo corto canoso con entradas, flaco, camisa celeste, sonrisa
    look: { modelo: 'glinsky', clips: { habla: 'Stand_Talking_Angry', baila: 'Cardio_Dance' }, foto: 'glinsky', piel: '#e9c2a2', pelo: { estilo: 'entradas', color: '#a9a49b' }, ojos: '#5a3a22', cuerpo: 'flaco', camisa: true, ropa: { remera: '#a9c4e8', pantalon: '#3a3f4a', bolso: false, zapatillas: '#3a2f28' }, genero: 'h' },
    frases: [
      '¡Qué grande que sos, Julo!',
      'Julo es el Momo de la informática.',
      'Chicos, para la tesina pueden usar Claude, Gemini, ¡lo que quieran! jajaja',
      'Esto es una tecnología exponencial, ¿se dan cuenta?',
      '¿Cómo viene esa tesina?',
      'La IA no les va a sacar el laburo. Bueno, un poco sí.',
      '¡Aplausos para Julo, por favor!',
      'En cinco años esto lo hace una IA sola. En tres, capaz.',
      'Anoten: tecnologías exponenciales. Va al final.',
    ],
  },
  {
    id: 'julo',
    nombre: 'Julo',
    // foto: rapado, barba corta colorada, remera negra, mochila y cámara de fotos colgada
    look: { modelo: 'julo', clips: { festeja: 'Hip_Hop_Dance_4', voltereta: 'Parkour_Vault_with_Roll', muerto: 'dying_backwards' }, travesuras: { quieto: ['flexiones', 'baila', 'habla', 'saluda'] }, foto: 'julo', piel: '#efcfb6', pelo: { estilo: 'rapado', color: '#9a7350' }, ojos: '#4f8fc9', cuerpo: 'normal', barba: '#a16f45', barbaCorta: true, camara: true, mochila: '#6b6658', ropa: { remera: '#18181c', pantalon: '#2a2d36', bolso: false }, genero: 'h' },
    frases: [
      'Si cacheás el kernel en el ruteador, el JSON se desfragmenta solo.',
      'El puntero apunta a sí mismo. Eso es amor.',
      'Le bajé la latencia al mouse compilando en hexadecimal.',
      'Hay que recursionar el firewall, no queda otra.',
      'El bit 7 está cansado hoy.',
      'Hice un deploy en la heladera. Anda.',
      'Si el ping da negativo, llegás antes de salir.',
      'Le puse un semáforo a la RAM y se ordenó.',
      'El TCP es un UDP que se preocupa por vos.',
      'Compilé la sombra del personaje. Pesa 4 megas.',
    ],
  },
  {
    id: 'faur',
    nombre: 'Faur',
    // foto: rapado, barba tupida oscura, anteojos rectangulares, camisa a cuadros y campera
    look: { modelo: 'faur', clips: { baila: 'ymca_dance', festeja: 'ymca_dance', habla: 'Talk_with_Left_Hand_Raised' }, foto: 'faur', piel: '#e3b58f', pelo: { estilo: 'rapado', color: '#3b2a1e' }, ojos: '#3a2a1c', cuerpo: 'gordito', barba: '#2b1d14', lentes: '#26282d', lentesForma: 'cuadrada', kipa: '#141414', campera: '#8a9488', ropa: { remera: '#4f73b0', estampado: 'cuadros', pantalon: '#2b2b33' }, genero: 'h' },
    frases: [
      'Bibi, uno más y nos vamos. Mentira, nos quedamos.',
      '¿Quién trajo las facturas?',
      'Esto lo charlamos después de clase.',
      'Tranquilos, que esta la ganamos.',
      'Yo vine por el asado, lo demás es ganancia.',
      'Uno más y me voy. Mentira, me quedo.',
      '¿Vieron el partido de ayer?',
      'Paciencia, muchachos, paciencia.',
    ],
  },
  {
    id: 'angeles',
    nombre: 'Ángeles Peña',
    // informática, danza artística y boludeces. Modelo de Meshy: shared/public/modelos/angeles.glb
    look: { modelo: 'angeles', clips: { festeja: 'All_Night_Dance', baila: 'All_Night_Dance' }, travesuras: { quieto: ['baila', 'baila', 'habla', 'festeja'], corre: 'voltereta' }, estilo: 'meshy', piel: '#efc6a8', pelo: { estilo: 'largo', color: '#141414' }, ojos: '#3a2618', cuerpo: 'normal', lentes: '#141414', ropa: { remera: '#c9cbcc', pantalon: '#3d6fae', zapatillas: '#8d93a8' }, genero: 'm' },
    frases: [
      'Un algoritmo es como una coreografía: pasos, pasos y error.',
      'Hoy hice un pas de bourrée y compilé a la primera.',
      'Mi stack: HTML, CSS y danza contemporánea.',
      'Si se cuelga la compu, hago un arabesque y se arregla.',
      'Conté los tiempos del ensayo en Excel. Cinco, seis, siete, ocho.',
      'El backend es como el ballet: nadie lo ve, pero si falla se cae todo.',
      'Hice un salto tan alto que me desconecté del wifi.',
      'Le puse un if a la coreo: si aplauden, repito.',
      'Estoy aprendiendo Python. La víbora no, el lenguaje.',
      'La danza y las bases de datos tienen relaciones complicadas.',
      'Me tropecé y lo vendí como danza contemporánea.',
      'Reinicié el router con un giro triple.',
      'Le pusieron mi nombre a la carrera. Obvio.',
      'Ctrl+Z en la vida real, ya, por favor.',
      '¿Esto es una carrera? Yo vine al ensayo.',
    ],
  },
  {
    id: 'sandra',
    nombre: 'Sandra Bernstein',
    // solo habla del caso Bernstein (desde entonces no volvió a ser la misma), de Israel y de las festividades.
    // Modelo de Meshy: modelos/sandra.glb
    look: { modelo: 'sandra', clips: { baila: 'Hip_Hop_Dance_1', pina: 'Elbow_Strike', patada: 'Counterstrike' }, travesuras: { quieto: ['habla', 'habla', 'saluda', 'flexiones', 'baila'], corre: ['voltereta'] }, estilo: 'meshy', piel: '#f0cdb0', pelo: { estilo: 'poco', color: '#6a3a22' }, ojos: '#4a3020', cuerpo: 'normal', ropa: { remera: '#8a9f55', pantalon: '#1a1a1c', zapatillas: '#f2efe8' }, genero: 'm' },
    frases: [
      'Bibi, el caso Bernstein lo tenés que ver. Te lo cuento de nuevo.',
      'Desde el caso Bernstein no volví a ser la misma.',
      '¿Ustedes se acuerdan del caso Bernstein? Yo todos los días.',
      'El caso Bernstein me cambió la vida. Literalmente.',
      'Nadie habla del caso Bernstein. Yo sí.',
      'Antes del caso Bernstein yo era otra persona.',
      'Esto me hace acordar al caso Bernstein. Todo me hace acordar.',
      'Cuando estuve en Israel me olvidé del caso Bernstein. Dos días.',
      'En Tel Aviv la playa es otra cosa, eh.',
      'Fui al Muro de los Lamentos y dejé un papelito. Adivinen de qué caso.',
      '¡Shaná Tová! Que sea un año dulce, con miel y manzana.',
      'En Iom Kipur ayuno. En el caso Bernstein también ayuné.',
      'Pésaj: matzá una semana entera. Se sobrevive.',
      'En Janucá prendo las velitas y pienso en el caso Bernstein.',
      'Sucot es mi festividad favorita. Comer en la sucá no tiene precio.',
      'En Purim me disfracé de jueza del caso Bernstein. Nadie lo entendió.',
      'El próximo año en Jerusalén. Y sin casos.',
    ],
  },
  {
    id: 'marti',
    nombre: 'Marti',
    // La profe de Lengua y Literatura: prolepsis, suspenso y otros recursos, Operación Masacre (Giunta y Livraga),
    // Nul que grita en sus clases y aquella vez que Asman le entró al aula y ella le enseñó quién manda.
    // muletilla: la dice muy seguido (en cualquier situación, cerca de 4 de cada 10 veces)
    muletilla: { texto: '¡Felicidades, descubriste la ironía!', prob: 0.4 },
    look: { modelo: 'marti', clips: { quieto: 'Idle_4', patada: 'Roundhouse_Kick', baila: 'Hip_Hop_Dance_1' }, travesuras: { quieto: ['habla', 'habla', 'saluda', 'baila'], corre: ['festeja'] }, estilo: 'meshy', piel: '#ecc8ab', pelo: { estilo: 'largo', color: '#7a3424' }, ojos: '#4a3020', cuerpo: 'normal', ropa: { remera: '#3a9a8a', pantalon: '#2a5a6a', zapatillas: '#1e1e22' }, genero: 'm' },
    frases: [
      'Hoy vemos la prolepsis: adelantar lo que va a pasar. Spoiler, chicos: se sacan un 4.',
      'Prolepsis, analepsis, in media res. Anoten, que entra en la prueba.',
      'El suspenso es un recurso literario. Como cuando les digo "mañana hay prueba"… y no les digo de qué.',
      'Operación Masacre. Walsh. Giunta y Livraga sobrevivieron para contarlo. Léanlo.',
      'Livraga se hizo el muerto y vivió. Ustedes se hacen los muertos cuando pregunto y no zafan.',
      '¡Nul, dejá de gritar! Sos un hincha pelotas, nene.',
      'Nul, una palabra más y te vas afuera. Con la mochila.',
      'Una vez Asman me entró a la clase. Lo dejé pillo. Le enseñé quién manda.',
      'Asman todavía se acuerda. Pregúntenle.',
      'Metáfora, hipérbole, personificación. Y la paciencia mía, que es un oxímoron.',
      'Esto no es un recurso literario, es una amenaza: entreguen el trabajo.',
      '¡Felicidades, descubriste la ironía!',
    ],
  },
];
