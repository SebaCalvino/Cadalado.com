// Personajes RETIRADOS del juego (escondidos, no se borraron).
// No aparecen en ningún lado: ni en los bots, ni en la tienda, ni en el casillero, ni en los cofres.
// Para volver a ponerlos: pasar el objeto que quieras de RETIRADOS a la lista NPCS de npcs.js (y su fila
// a SKINS en tienda.js si querés que se vendan). Sus modelos (.glb), fotos, dichos y caras siguen en su lugar.
// Los retirados el 25/11/2026 (Glinsky, Julo, Faur, Marti, Sandra Bernstein y Ángeles Peña) volvieron el 3/12/2026.
// Retirados el 5/12/2026 para el concurso Z-Axis Awards de Meshy (las reglas no permiten personajes de otras
// franquicias ni la imagen de personas reales sin su permiso): Peter Griffin, Warden, Steve, Charlie Kirk,
// Netanyahu, Trump y Milei. El concurso cierra el 24/1/2027.
// Los OCULTOS no salen ni siquiera como peatones del GTA (el resto de los retirados sí).
export const OCULTOS = new Set(['pedro', 'esteban', 'guardian', 'trump', 'milei', 'netanyahu', 'charliekirk']);
export const RETIRADOS = [
  {
    id: 'charliekirk', nombre: 'Charlie Kirk',
    // Representación satírica para el juego; sus diálogos son inventados.
    look: { modelo: 'charliekirk', clips: { corre: 'Running', camina: 'Walking' }, piel: '#e9c5a7', pelo: { estilo: 'corto', color: '#543b2a' }, ojos: '#557392', cuerpo: 'normal', ropa: { remera: '#293e66', pantalon: '#252731' }, genero: 'h' },
    frases: [
      'Soy fan de Trump. Batata dice que antes tengo que ganarle esta ronda.',
      'Con Batata debatí una hora. Terminamos discutiendo de fútbol.',
      'Jorge y Glinsky me invitaron a debatir. Yo traje un cronómetro.',
      'Sobre inmigración prefiero discutir ideas sin atacar a las personas.',
      'Mi discurso de apertura duró más que la partida.',
      'Trump tiene su gorra; yo tengo esta skin legendaria.',
      'Glinsky dice que esto es exponencial. Yo digo que necesito practicar.',
    ],
  },
  {
    // Pedro Grinfeld (mítico, en la tienda). Su esqueleto no es de Mixamo: modelo3d.js le pasa la biblioteca
    // de animaciones de todos (look.retarget), así juega a todo como el resto del elenco.
    id: 'pedro', nombre: 'Peter Griffin',
    look: { modelo: 'pedro', retarget: true, piel: '#e2bd9c', pelo: { estilo: 'corto', color: '#2e2118' }, ropa: { remera: '#2f4f8f', pantalon: '#26262c' } },
    frases: [
      'Jejejejeje… ¿vieron eso? Dobro perdió todas las fichas otra vez.',
      '¿No escucharon? ¡La paloma es la palabra! La paloma, la paloma es la palabra.',
      'Ssssss… ahhh. Me raspé la rodilla jugando a la pelota con el Volcho.',
      '¿Saben qué me molesta? Cuando Steve dice que todo es cuadrado. ¡Yo soy redondo!',
      'Esto es peor que la vez que Batata me ganó al Truco. Fue un capítulo entero.',
      'Una vez le gané un debate a Charlie Kirk. Bueno, él se fue a buscar el cronómetro.',
      'Jejeje, {jugador}, sos como La Parca pero sin la capucha.',
      '¡Qué dulce! Digo… ¡qué dulce, Teo! ¿Dónde compraste esas medialunas?',
      'Esto me recuerda a cuando Milei y yo nos peleamos con un pollo gigante. Duró como diez minutos.',
      'Oh, oh, oh… ¡Volcho, mirá! ¡Soy un bot!',
    ],
  },
  {
    // El Guardián del labo (mítico, en la tienda y premio del torneo de truco). Bloques animados por piezas:
    // trae sus propias animaciones (olfatear, caminar, ataque, rugido, onda sónica, baile, aparecer y desaparecer).
    id: 'guardian', nombre: 'Warden',
    look: {
      modelo: 'guardian', girar: Math.PI, piel: '#1f3a44', pelo: { estilo: 'calvo', color: '#0c1a1f' }, ropa: { remera: '#123038', pantalon: '#0d2329' },
      clips: { quieto: 'wardensniff.new', habla: 'wardensniff.new', saluda: 'wardensniff.new', camina: 'wardenwalk.new', trota: 'wardenwalk.new', corre: 'wardenwalk.new', corre2: 'wardenwalk.new', armaCorre: 'wardenwalk.new', armaCamina: 'wardenwalk.new', atras: 'wardenwalk.new', pina: 'wardenattack.new', patada: 'wardenmeleeattack.new', golpe: 'wardenattack.new', festeja: 'wardenscream.new', baila: 'wardenhopak.new', tiktok: 'wardenhopak.new', salto: 'wardenspawn.new', voltereta: 'wardenspawn.new', despierta: 'wardenspawn.new', muerto: 'wardendespawn.new', dispara: 'wardensonicboom.new', apunta: 'wardensonicboom.new' },
      alBailar: ['Warden… baila… secreto.', 'Labo… fiesta… shhh.'],
    },
    frases: [
      'Yo… defenderé… el labo.',
      'Labo… mío.',
      'Shhh… tubos… duermen.',
      'Vos… ruido… mucho.',
      'Warden… no… duerme. Warden… defiende.',
      'Nadie… toca… pizarra.',
      'Huelo… alumno… sin guardapolvo.',
      '{jugador}… amigo? No… sé. Labo… primero.',
      'Yo… soy… Warden. Yo… soy… Warden.',
      'Mechero… apagado. Bien.',
    ],
  },
  {
    // Esteban: el de los cubitos. Skin gratis: se gana mandando un mensaje en el muro (ver shared/misiones.js).
    // Su modelo tiene esqueleto propio (no Mixamo): la corrida viene en el GLB y el resto de las animaciones
    // las arma modelo3d.js (clipsEsteban).
    id: 'esteban', nombre: 'Steve',
    look: {
      modelo: 'esteban', medirPose: true, piel: '#c99a74', pelo: { estilo: 'corto', color: '#3a2716' }, ropa: { remera: '#2fb5b5', pantalon: '#3a3f9a' },
      clips: { quieto: 'EstebanQuieto', habla: 'EstebanHabla', saluda: 'EstebanSaluda', camina: 'EstebanCamina', trota: 'ArmatureAction', corre: 'ArmatureAction', corre2: 'ArmatureAction', armaCorre: 'ArmatureAction', armaCamina: 'EstebanCamina', festeja: 'EstebanFesteja', baila: 'EstebanBaila', tiktok: 'EstebanBaila', salto: 'EstebanSalta', voltereta: 'EstebanSalta', pina: 'EstebanPina', patada: 'EstebanPatada', golpe: 'EstebanGolpe', muerto: 'EstebanCae' },
      alBailar: ['¿Por qué bailo en bloques?', 'Paso cuadrado, como todo acá.'],
    },
    frases: [
      '¿Por qué todo es cuadrado?',
      '¿Alguien más ve todo en cubitos o soy yo?',
      'Mi mamá dice que soy redondo. Mentira, soy cuadrado.',
      'Che, ¿por qué el sol también es cuadrado?',
      'Pegué un árbol y me dio madera. ¿Eso es normal?',
      '¿Por qué ustedes tienen dedos y yo no?',
      'Si todo es cuadrado, ¿la pelota también? Explica muchas cosas.',
      'Esa pared es igual a mí. Somos parientes.',
      '{jugador}, ¿vos también sos cuadrado o es la luz?',
      'Me duermo y aparezco en mi cama. Siempre.',
    ],
  },
  {
    id: 'netanyahu',
    nombre: 'Netanyahu',
    // Primer ministro de Israel (en el juego, "el presidente"). Habla de Israel (algunas en hebreo) y le tira palos al presidente
    // de Irán. Muy amigo de Sandra Bernstein, de Teo Perles y de Faur. Modelo de Meshy: modelos/netanyahu.glb.
    look: { modelo: 'netanyahu', clips: { habla: 'Talk_with_Hands_Open', festeja: 'Cheer_with_Both_Hands', baila: 'Hip_Hop_Dance_1' }, travesuras: { quieto: ['habla', 'habla', 'saluda', 'festeja'], corre: ['festeja'] }, piel: '#e8c4a8', pelo: { estilo: 'poco', color: '#b9b4ab' }, ojos: '#4a3020', cuerpo: 'normal', ropa: { remera: '#1f2a4d', pantalon: '#1f2a4d', zapatillas: '#141414' }, genero: 'h' },
    frases: [
      'Israel es el mejor país del mundo. Esto no es una opinión.',
      'ישראל היא המדינה הכי טובה בעולם.',
      'עם ישראל חי!',
      'Am Israel Jai. Siempre.',
      '¿Sabían que el pendrive lo inventaron en Israel? De nada.',
      'El presidente de Irán no sabe ni prender la computadora.',
      'נשיא איראן לא יודע אפילו להדליק מחשב.',
      'Le gané a {jugador}. El presidente de Irán ni llega a la largada.',
      'El presidente de Irán me mandó un mensaje. Lo dejé en visto.',
      'Sandra, contame otra vez el caso Bernstein. Me encanta.',
      'Teo, tocá el shofar que arranca la carrera.',
      'Faur, uno más y nos vamos a Tel Aviv. Yo invito.',
      'בוא נלך לתל אביב, אני מזמין.',
      'שבת שלום!',
      'יאללה, קדימה!',
      'ניצחתי. ברור שניצחתי.',
      'Jerusalén, Tel Aviv, Haifa, Eilat. Elegí una y vamos.',
    ],
  },
  {
    id: 'trump',
    nombre: 'Donald Trump',
    // Habla en inglés y putea a todos por igual (menos a Netanyahu, que es su amigo). Amigo de Franba y de Batata.
    // Lo de México lo dice en castellano, y lo agarra de punto a Augusto, que es mexicano.
    // Modelo de Meshy: modelos/trump.glb.
    look: { modelo: 'trump', clips: { habla: 'Talk_Passionately', festeja: 'Cheer_with_Both_Hands', baila: 'FunnyDancing_02' }, travesuras: { quieto: ['habla', 'habla', 'baila', 'festeja', 'saluda'], corre: ['festeja'] }, piel: '#f0b98a', pelo: { estilo: 'corto', color: '#e6c36a' }, ojos: '#4a6a8a', cuerpo: 'gordito', ropa: { remera: '#1f2a4d', franja: '#c8102e', pantalon: '#1f2a4d', zapatillas: '#141414' }, genero: 'h' },
    frases: [
      // en inglés (lo de México, en castellano y para Augusto, que es mexicano)
      "You're a loser, {jugador}. A tremendous loser. Everybody says so.",
      'Nobody drives better than me. Nobody. The best people told me.',
      "Fake news. I didn't crash, the wall jumped at me.",
      'I have the best karts. The biggest. Beautiful.',
      'Bibi is the only one worth anything here. The rest, losers.',
      'Franba, your hair is perfect. Like mine. Nobody here is going bald.',
      'Batata, you and me, partners. Everybody else, a disaster.',
      "I'm gonna build a wall on this curve. Huge. Beautiful.",
      "I invented the word turbo. It didn't exist before me.",
      "{jugador}, you're fired. I know you don't work here. Still fired.",
      "I won. And if I didn't win, it was rigged.",
      'Covfefe.',
      'Make cadalado great again.',
      'Esta pista es un desastre. Yo hago una mejor. Y la paga México.',
      'Augusto, el muro lo paga México. O sea, vos. Andá juntando.',
      'Augusto, México no mandó a su mejor piloto. Te mandó a vos.',
      'Augusto, mostrame el pasaporte antes de la largada. Es por las dudas.',
      'Augusto, el mariachi no te va a ayudar a ganar esta carrera.',
      'Augusto, en Cancún manejan mejor que vos. Y eso que van en ojotas.',
      'Augusto, cuando ganes una carrera te dejo cruzar la frontera. Spoiler: no vas a ganar.',
    ],
  },
  {
    id: 'milei',
    nombre: 'Milei',
    // Presidente de la Argentina. Sus frases célebres: ¡viva la libertad, carajo! y todo lo de la libertad.
    // Modelo de Meshy: modelos/milei.glb.
    look: { modelo: 'milei', clips: { habla: 'Stand_Talking_Angry', festeja: 'Cheer_with_Both_Hands', baila: 'Hip_Hop_Dance_4' }, travesuras: { quieto: ['habla', 'habla', 'festeja', 'baila'], corre: ['festeja'] }, piel: '#e8c4a8', pelo: { estilo: 'largo', color: '#3b2a1e' }, ojos: '#4a3020', cuerpo: 'normal', ropa: { remera: '#141416', pantalon: '#141416', zapatillas: '#141414' }, genero: 'h' },
    frases: [
      '¡Viva la libertad, carajo!',
      '¡VIVA LA LIBERTAD, CARAJO!',
      '¡AFUERA! ¡Afuera la casta de esta carrera!',
      'No hay plata. Para los frenos tampoco.',
      'La casta tiene miedo. Y {jugador} también.',
      'Yo no vine a guiar corderos, vine a despertar leones. Y a ganar esta carrera.',
      'El mercado decide quién gana. Y el mercado dice que yo.',
      'Libertad para doblar donde quiera. ¡Carajo!',
      'Que nadie te regule el turbo, {jugador}. Libertad.',
      'Dolarizá el kart. Confiá en mí.',
      'Esto es un fenómeno barrial. Un fenómeno.',
      'Batata me banca. Batata entiende.',
      'Motosierra en la curva. ¡Afuera los conos!',
      '¡Viva la libertad, carajo! Ya lo dije, ¿no? Lo digo de nuevo.',
    ],
  },
];
