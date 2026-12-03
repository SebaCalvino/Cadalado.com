// Los NPC de cadalado: los bots de todos los juegos son estos personajes.
// Cada uno tiene cómo se ve (lo usan los modelos 3D y los avatares) y sus frases.
// Hablan cada tanto (no todo el tiempo) y las frases aparecen en un globito arriba de ellos.
// Este archivo es puro (sin navegador): lo usan también los servidores de los juegos.
//
// look: piel, pelo (estilo y color), ojos, cuerpo (flaco | normal | gordito), ropa, extras.
//   pelo.estilo: 'calvo' | 'poco' (solo a los costados) | 'corto' | 'rulos' | 'rulosPoco' | 'largo'

export const NPCS = [
  {
    id: 'bigjeff', nombre: 'Big Jeff',
    // Personaje ficticio de la isla virtual del juego.
    look: { modelo: 'bigjeff', clips: { corre: 'Running', camina: 'Walking' }, piel: '#e4c3a7', pelo: { estilo: 'corto', color: '#a19a8c' }, ojos: '#4e6480', cuerpo: 'normal', ropa: { remera: '#e9e4d8', pantalon: '#353b4b' }, genero: 'h' },
    frases: [
      'En mi isla virtual hay un torneo de ajedrez. Toto ya va primero.',
      'Mi sobrino Toto me ganó tres partidas seguidas. ¡Tres!',
      'Toto dibujó el mapa del tesoro de la isla. Yo perdí el mapa.',
      'Las vacaciones con Toto siempre terminan en una revancha de truco.',
      'Mi isla del juego tiene más palmeras que señal de wifi.',
      'Toto eligió el nombre del barco. Le puso «Barco».',
      'Tengo una isla virtual y aun así siempre llego tarde al muelle.',
    ],
  },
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
    id: 'trosman', nombre: 'La Parca', // (el id sigue siendo trosman: así no se rompen las cuentas ni las salas guardadas)
    look: { modelo: 'trosman', piel: '#dcb69b', pelo: { estilo: 'corto', color: '#38291f' }, ropa: { remera: '#7045aa', pantalon: '#292434' } },
    frases: ['¿Dónde están el Volcho, Sacho y el Olcho?', 'Chicha, dejá de romper las pelotas.', 'YA ESTÁ, Shmitz y Jávila.', 'Volcho y Olcho, vengan que Sacho ya está listo.'],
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
    id: 'batata', nombre: 'Batata',
    look: { modelo: 'batata', clips: { quieto: 'Idle_15', festeja: 'Hip_Hop_Dance_4', baila: 'Hip_Hop_Dance_1', corre: 'Running', salto: 'Run_and_Leap' }, piel: '#e4bf9d', pelo: { estilo: 'corto', color: '#403023' }, ropa: { remera: '#84bedd', pantalon: '#f3eee4' } },
    frases: [ 'Donald, vos y yo: socios. ¡Y viva la libertad, carajo!','Soy católico, apostólico y romano. ¡Amén!', '¡Qué alegría sería recibir al papa León XIV en Argentina!', 'Primero la misa, después alentar al Gasolero.', '¡Vamos Temperley, carajo!', 'Jugadores, pónganse las pilas, la puta madre.', 'Dios nos da paciencia, pero esa defensa me la gasta toda.', 'A mí me gusta Milei: banco que ponga las cuentas en orden.', '¡Peronismo del orto, dejen de vender humo!', 'Que la Virgen nos acompañe. Y que Temperley meta un gol.'],
  },
  {
    id: 'dobro',
    nombre: 'Dobro',
    // modelo de Meshy: modelos/dobro.glb (buzo azul con capucha y anteojos de marco claro)
    look: { modelo: 'dobro', clips: { corre: 'run_fast_7_inplace', festeja: 'Clapping_Run' }, travesuras: { quieto: ['habla', 'saluda', 'festeja', 'habla'], corre: ['voltereta'] }, foto: 'dobro', piel: '#e2b48f', pelo: { estilo: 'calvo', color: '#2a1d14' }, ojos: '#5a3a22', cuerpo: 'flaco', lentes: '#d9cfc2', lentesClaros: true, capucha: '#1f2a4d', ropa: { remera: '#1f2a4d', pantalon: '#15171c', bolso: false, zapatillas: '#e9e6e0' }, genero: 'h' },
    // en el casino aparece de smoking (lo pone la mesa de blackjack); en el resto, con su buzo
    smoking: true,
    frases: [
      'Recuerden: la ludopatía es una enfermedad. ¿Otra mano?',
      'Yo no juego, yo reparto.',
      'Fichas de mentira, emociones de verdad.',
      'Si apostás lo del alquiler, por lo menos que sea al rojo.',
      'La casa siempre gana. La casa soy yo.',
      'Jugar está bueno. Saber parar, mejor.',
      'Hagan sus apuestas, señores.',
      '¿Le pido al cajero que te frene? Es un chiste. Más o menos.',
    ],
  },
  {
    id: 'volcho',
    nombre: 'El volcho',
    look: { modelo: 'volcho', clips: { baila: 'Shake_It_Off_Dance', festeja: 'Shake_It_Off_Dance' }, estilo: 'meshy', piel: '#f2d2b8', pelo: { estilo: 'largo', color: '#7a4b2a' }, ojos: '#5b3b22', cuerpo: 'flaco', ropa: { remera: '#c084fc', pantalon: '#2f3a5c' }, genero: 'm' },
    frases: ['Soy el volcho.', 'Soy el volcho, che.', '¿Quién? El volcho.', 'Acá está el volcho.', 'El volcho no pierde.'],
  },
  {
    id: 'claude',
    nombre: 'Claude',
    look: { foto: 'claude',  estilo: 'meshy', piel: '#d97757', pelo: { estilo: 'calvo', color: '#d97757' }, ojos: '#2b1a12', cuerpo: 'normal', ropa: { remera: '#c4623f', pantalon: '#a84f30' }, genero: 'h', liso: true },
    frases: [
      'Yo armé este juego. Ahora solo miro cómo se divierten.',
      'Si encuentran un bug, era una función.',
      'Tranquilos, nadie me pidió un juego así antes.',
      'Esta pista la diseñé un martes.',
      'Me encanta verlos jugar.',
      '¿Quieren que agregue más obstáculos? Ya sé que sí.',
    ],
  },
  {
    id: 'capitan',
    nombre: 'Capitán Mate',
    look: { foto: 'capitan',  estilo: 'meshy', piel: '#e3b48f', pelo: { estilo: 'corto', color: '#2b1a10' }, ojos: '#3b6e3b', cuerpo: 'normal', capa: '#2f8f4e', antifaz: '#123d22', ropa: { remera: '#f2c94c', pantalon: '#2f8f4e' }, genero: 'h' },
    frases: ['¡El Capitán Mate llegó para salvar la ronda!', 'Con agua a 80 grados, ni un grado más.', '¡Ningún pibe se queda sin mate!', '¡Mi superpoder es cebar rápido!'],
  },
  {
    id: 'chapa',
    nombre: 'Chapa Max',
    look: { foto: 'chapa',  estilo: 'meshy', piel: '#b9c2cc', pelo: { estilo: 'calvo', color: '#000' }, ojos: '#38d9e6', cuerpo: 'normal', robot: true, ropa: { remera: '#8a96a3', pantalon: '#5d6773' }, genero: 'h' },
    frases: ['Soy Chapa Max. Hecho de chapa y ganas.', 'Bip bup. Calculando la victoria.', 'Necesito aceite. Y un abrazo.', 'Mi batería está al 3%. Igual corro.'],
  },
  {
    id: 'angie',
    nombre: 'Angie',
    // Modelo propio de Angie, con movimientos y gestos incluidos en su GLB.
    look: { modelo: 'angie', estilo: 'meshy', piel: '#f2d0b5', pelo: { estilo: 'largo', color: '#a8743f' }, ojos: '#5a3a22', cuerpo: 'normal', ropa: { remera: '#ffd6e5', pantalon: '#4a5a8a', zapatillas: '#f4f1ea' }, genero: 'm', clips: { quieto: 'Axe_Breathe_and_Look_Around', corre: 'Running', salto: 'Jump_Over_Obstacle', festeja: 'Joyful_Dance_with_Hand_Sway', baila: 'Hip_Hop_Dance_3', pina: 'Left_Hook_from_Guard', patada: 'Roundhouse_Kick', recarga: 'Running_Reload_inplace' } },
    frases: [
      'Nacho me mandó un audio de cuatro minutos. Lo escuché doce veces.',
      '¿Vieron a Nacho? Qué lindo que es Nacho.',
      'Hoy vamos a comer sushi con Nacho. Yo me pido un wok de pollo.',
      'Chicha dice que estoy obsesionada. Chicha tiene razón.',
      'Le pregunté a Chicha si Nacho me quiere. Dijo "puede ser".',
      'Amo el sushi. Bueno, el wok de pollo del lugar de sushi.',
      'Si gano, se lo dedico a Nacho. Si pierdo, también.',
      'Chicha, ¿le escribo o no le escribo? Ya le escribí.',
      'Me puse el perfume que le gusta a Nacho. Para correr.',
      '¿Sushi? ¡Me encanta! ¿Tienen wok de pollo?',
      'Nacho me dijo "dale". Estoy procesando.',
      'Chicha, sacame una foto acá que se la mando a Nacho.',
      'Le puse Nacho al wifi de mi casa.',
      'Pedí sushi sin pescado y sin arroz. Me trajeron un wok. Perfecto.',
    ],
  },
  {
    id: 'olcho',
    nombre: 'El Olcho',
    // la rata: habla de La Parca, shimyz, javila y Shana Tova Umeka. Modelo de Meshy: modelos/olcho.glb
    look: { modelo: 'olcho', clips: { baila: 'Denim_Pop_Dance', festeja: 'Show_Both_Arm_Muscles', pina: 'Punch_Combo', patada: 'Boxing_Guard_Right_Straight_Kick' }, travesuras: { quieto: ['musculos', 'baila', 'habla', 'musculos'], corre: ['voltereta', 'festeja'] }, estilo: 'meshy', piel: '#efc6a6', pelo: { estilo: 'largo', color: '#4a2a16' }, ojos: '#3a2618', cuerpo: 'flaco', gorra: '#f07a1a', ropa: { remera: '#f07a1a', pantalon: '#5b7fa8', zapatillas: '#d9a0a8' }, genero: 'm' },
    frases: [
      'Hola, soy la rata. Jaja.',
      'La ratatata. Sí, la rata soy.',
      'Hola soy la rata jaja, la ratatata, si la rata soy.',
      '¿Alguien vio a La Parca? Me debe una.',
      'La Parca dice que no juega. La Parca miente.',
      'Esto lo hubiera ganado La Parca. Y después lo negaba.',
      'Shimyz.',
      'Shimyz, shimyz.',
      'Javila.',
      'Shana Tova Umeka.',
      '¡Shana Tova Umeka a todos!',
      'La rata no pierde: la rata se escabulle.',
      'Si me ves correr, es la rata huyendo.',
    ],
  },
  {
    id: 'franba',
    nombre: 'Franba',
    // el ciber como lugar sagrado, el pelo (que NO se le está cayendo), Independiente, Montiel, el pibe Parmo y Gabito.
    // Modelo de Meshy: modelos/franba.glb. Cuando habla se agarra la cabeza (se revisa el pelo).
    look: { modelo: 'franba', clips: { habla: 'Headache_Relief', baila: 'Breakdance_1990', pina: 'Punch_Combo_4', patada: 'Sweep_Kick' }, travesuras: { quieto: ['habla', 'baila', 'habla', 'festeja', 'saluda'], corre: ['voltereta', 'festeja'] }, estilo: 'meshy', piel: '#e8bf9c', pelo: { estilo: 'rulosCorto', color: '#2a1d14' }, ojos: '#4a3020', cuerpo: 'normal', ropa: { remera: '#bfe3f2', pantalon: '#cfc2a3', zapatillas: '#f4f1ea' }, genero: 'h' },
    frases: [
      'Trump dice que mi pelo está perfecto. Trump sabe.',
      'Dorin, Racing es un club de barrio con buena prensa.',
      'Dorin, vos sí te estás quedando pelado. Yo no. Es distinto.',
      'Qué épocas las del ciber… el olor a gaseosa caliente y el CS a las 3 de la tarde.',
      'Yo me crié en el ciber. Media hora, después otra media hora, después le debía plata al del ciber.',
      'El ciber era nuestro club. Más que Independiente, casi.',
      'No me estoy quedando pelado. Es la luz.',
      'Es la frente amplia de la familia. Pelado no.',
      '¿Pelado? Tengo rulos, hermano. Rulos.',
      'Vamos el Rojo, carajo. Independiente es un sentimiento.',
      'Rey de copas. Siete Libertadores. Buscalo.',
      'Montiel, la concha de tu madre, ¿qué hacés ahí?',
      'Sacá a Montiel, por favor. Sacalo ya.',
      '¡Que entre el pibe Parmo! ¡Pónganlo al pibe Parmo!',
      'El pibe Parmo tiene que jugar de titular. No se discute.',
      'Gabito, si leés esto: te quiero mucho. El mejor profe de química.',
      'Gabito me enseñó la tabla periódica y la vida. Te quiero, Gabito.',
      'Como decía Gabito: todo es química. Hasta esto.',
    ],
  },
  {
    id: 'elidiprimio',
    nombre: 'Elidiprimio',
    // Le dice "wop" a todo el mundo (como "amigo"), saluda con «¿Qué hacen, manga de wops?», banca a Maxdream (MXD),
    // manda a todos a desayunar y avisa que se van los micros. Su WOOOOOP es contagioso (ver wooop.js).
    // Modelo de Meshy: modelos/elidiprimio.glb. Cuando baila (su baile, Hip_Hop_Dance) dice "dale MXD".
    look: { modelo: 'elidiprimio', contagia: true, alBailar: ['¡Dale MXD, dale dale MXD!', 'Dale MXD dale dale MXD'], clips: { quieto: 'Idle_03', baila: 'Hip_Hop_Dance', festeja: 'ymca_dance', corre: 'Running', salto: 'Jump_Over_Obstacle_2', pina: 'Punch_Combo_5', muerto: 'dying_backwards' }, travesuras: { quieto: ['baila', 'habla', 'baila', 'festeja', 'saluda'], corre: ['voltereta', 'festeja'] }, estilo: 'meshy', piel: '#efc7a8', pelo: { estilo: 'corto', color: '#4a2e1c' }, ojos: '#3a2a1e', cuerpo: 'normal', ropa: { remera: '#1b2440', pantalon: '#16161c', zapatillas: '#f4f1ea' }, genero: 'h' },
    frases: [
      '¿Qué hacen, manga de wops?',
      '¿Qué hacen, wops?',
      'WOOOOOOOOOPP',
      'WOOOOOOOOOOOOP',
      'Qué hacés, wop.',
      'Tranqui, wop, tranqui.',
      'Wop, vení que te cuento.',
      'Dale wop, vamos que ganamos.',
      'Dale MXD, dale dale MXD.',
      'MXD. Maxdream. Un estilo de vida, wop.',
      'Todo es Maxdream, wop.',
      '¡Bajen a desayunar!',
      '¡Bajen a desayunar que se enfría!',
      'Vamos que se van los micros, wopss.',
      '¡Los micros, wop! ¡Que se van los micros!',
    ],
  },
  {
    id: 'maica',
    nombre: 'Maica',
    // Dice pelotudeces, su mejor amiga es Mica y siempre pide resúmenes para las pruebas.
    look: { modelo: 'maica', clips: { quieto: 'Idle_02', baila: 'Cardio_Dance' }, travesuras: { quieto: ['baila', 'habla', 'saluda', 'baila'], corre: ['voltereta', 'festeja'] }, estilo: 'meshy', piel: '#f2d2b8', pelo: { estilo: 'largo', color: '#6b4a30' }, ojos: '#5a4030', cuerpo: 'flaco', ropa: { remera: '#1e1e22', pantalon: '#1e1e22', zapatillas: '#7a5a3a' }, genero: 'm' },
    frases: [
      '¿Alguien tiene el resumen de inglés? Mañana hay prueba y no entiendo ni el "to be".',
      '¿Me pasan el resumen de lengua? Lo que sea, aunque esté en fotos.',
      '¿Quién tiene el resumen de química? La tabla periódica me odia.',
      'Mica, ¿vos tenés el resumen? Mica tiene todos los resúmenes.',
      'Mi mejor amiga es Mica. Mica es lo más. Mica, te amo.',
      'Si los peces viven en el agua, ¿los peces tienen sed?',
      '¿Por qué se dice "dormir como un bebé" si los bebés se despiertan cada dos horas?',
      'Yo estudio mejor si alguien me lo cuenta. Resumido. En dos líneas.',
      'Tengo una teoría: los lunes son domingos que salieron mal.',
      'Mica y yo vamos a hacer un emprendimiento. Todavía no sabemos de qué.',
    ],
  },
  {
    id: 'teo',
    nombre: 'Teo Perles',
    // Sionista de pura cepa: las tradiciones de Israel, los tefilín, el shofar que toca todo el tiempo,
    // Aieka con Dani Aieka (y a veces Menorá). Habla trabado de vez en cuando.
    look: { modelo: 'teo', clips: { habla: 'Talk_Passionately', baila: 'Step_Hip_Hop_Dance', festeja: 'Cheer_with_Both_Hands' }, travesuras: { quieto: ['habla', 'festeja', 'baila', 'habla'], corre: ['festeja'] }, estilo: 'meshy', piel: '#ecc4a2', pelo: { estilo: 'rulosCorto', color: '#2a1d14' }, ojos: '#3a2a1e', cuerpo: 'normal', ropa: { remera: '#f4f1ea', pantalon: '#1e1e22', zapatillas: '#1e1e22' }, genero: 'h' },
    frases: [
      'B-B-Bibi, ¿ve-venís al templo?',
      'T-t-todo bien, Ma-Maica?',
      '¡Am Israel Jai! Israel es mi casa.',
      'Hoy a la mañana me puse los tefilín. Arranqué el día como corresponde.',
      'Los tefilín se ponen en el brazo y en la cabeza. ¿Querés que te enseñe?',
      '¿Vamos a Aieka? Dani Aieka ya nos guarda la mesa.',
      'Dani Aieka es un genio. Comí ahí toda la semana.',
      'Hoy no hay Aieka: hoy vamos a Menorá, que también se come bárbaro.',
      '¡Tuuuuuuu! Perdón, estaba tocando el shofar.',
      'El shofar se toca en Rosh Hashaná. Yo lo toco todos los días, por las dudas.',
      'Ch-ch-chicos, ¿me esperan? Me olvidé el shofar.',
      'Shabat shalom a todos, aunque sea martes.',
      'Pe-pe-perdón, ¿qué decían? Estaba pensando en Israel.',
    ],
  },
  {
    id: 'ferchus',
    nombre: 'Ferchus',
    // El del kiosco: le vende medialunas, paninis y café a todo el club. No para de bailar ni de grabar TikToks.
    // Le hace caso a Vicky, la otra cocinera, que lo tiene medio pillo. Modelo de Meshy: modelos/ferchus.glb.
    look: { modelo: 'ferchus', clips: { quieto: 'Idle_5', baila: ['Boom_Dance', 'Hip_Hop_Dance_3', 'Ferchus_Breakdance'], tiktok: ['Hip_Hop_Dance_3', 'Boom_Dance'], festeja: 'Hip_Hop_Dance_3', corre: 'run_fast_5', parkour: 'Jump_Down_from_Wall' }, travesuras: { quieto: ['tiktok', 'baila', 'tiktok', 'baila', 'habla', 'tiktok'], corre: ['festeja', 'voltereta'], pausa: [.6, 2.5] }, alBailar: ['¡Esto va para TikTok!', 'Mirá este pasito.', '¡Uh, este tema!'], alGesto: { tiktok: ['¡Grabando! Sonrían.', 'Esto lo subo ya.', 'Para los seguidores.', 'Otro TikTok, dale.', 'Vicky, no salgas en el video.'] }, estilo: 'meshy', piel: '#e2b48f', pelo: { estilo: 'corto', color: '#1e1610' }, ojos: '#2a1d14', cuerpo: 'gordito', ropa: { remera: '#f4f1ea', pantalon: '#f4f1ea', zapatillas: '#6b3d1e' }, genero: 'h' },
    frases: [
      '¿Querés panini, medialunas, café?',
      '¿Panini? ¿Medialunas? ¿Un cafecito?',
      'Medialunas recién salidas. De manteca y de grasa.',
      'Dobro, ¿te llevo unas medialunas? Para vos, precio de casino.',
      'Glinsky, el café con leche que pediste. Exponencial, como te gusta.',
      'Julo, ¿un panini para compilar mejor?',
      'Maica, si me traés el resumen te regalo una medialuna.',
      'Teo, ¿unas medialunas para después de los tefilín?',
      'Franba, un café para el ciber. Invita la casa… no, mentira, son mil.',
      'Esperá que grabo un TikTok y te atiendo.',
      'Este paso lo vi ayer y ya lo tengo. Mirá.',
      'Un TikTok más y vuelvo al kiosco, lo juro.',
      'Vicky me dijo que deje de bailar. Ya dejo. Ahora sí. Bueno, uno más.',
      'Sí, Vicky. Ya voy, Vicky.',
      'Vicky me tiene cortito. Pero las medialunas las hago yo.',
      'Si viene Vicky, decile que estoy trabajando.',
      '¡Vicky, se quema el panini!',
      'Kiosco abierto. Bailando, pero abierto.',
      'Hoy Vicky grabó conmigo. Se viene viral.',
      'Vicky es la jefa. Yo solo pongo los pasos.',
    ],
  },
  {
    id: 'vicky',
    nombre: 'Vicky',
    // La jefa del comedor del colegio. Trabaja con Ferchus y lo tiene pillo: él le hace caso porque ella manda.
    // Lo carga con sus TikToks (aunque a veces graban juntos). Vende medialunas y paninis: solo tarjeta o efectivo.
    // Modelo de Meshy: modelos/vicky.glb (el delantal y el gorro de abajo son para el avatar dibujado).
    look: { modelo: 'vicky', estilo: 'meshy', clips: { habla: 'Talk_with_Hands_Open', baila: ['Hip_Hop_Dance_3', 'Cardio_Dance'], tiktok: ['Hip_Hop_Dance_3', 'Boom_Dance'] }, delantal: '#f4f1ea', toca: '#24356b', camisa: true, liso: true, piel: '#e9b996', pelo: { estilo: 'largo', color: '#2a1a12' }, ojos: '#3a2a1e', cuerpo: 'normal', ropa: { remera: '#f4f1ea', pantalon: '#f4f1ea', zapatillas: '#1e1e22', bolso: false }, genero: 'm', travesuras: { quieto: ['habla', 'habla', 'tiktok', 'saluda', 'baila', 'habla'], corre: ['festeja'] }, alGesto: { tiktok: ['Uno juntos, Ferchus. Uno solo.', 'Grabo yo, que vos tardás.', 'Este sí lo subimos.'] } },
    frases: [
      '¿Medialunas? ¿Un panini? Pagás con tarjeta o en efectivo, nada más.',
      'Solo tarjeta o efectivo. Transferencia no, mi amor.',
      'Paninis de jamón y queso recién hechos. Tarjeta o efectivo.',
      'Medialunas a mil. Y no, fiado no hay.',
      '¡Ferchus! Dejá el celular y atendé.',
      'Ferchus, ¿otra vez grabando? El panini se quema solo, eh.',
      'Ferchus me hace caso porque acá la jefa soy yo.',
      'Ferchus, al mostrador. Ya.',
      'Ese TikTok de Ferchus lo vieron tres personas. Las tres somos nosotros.',
      'Bueno, uno juntos. Pero rápido que hay cola.',
      'El comedor abre a las doce. Antes no me pidan nada.',
      '¿Café con leche y dos medialunas? Tarjeta o efectivo.',
      'El que no lleva la bandeja de vuelta no come mañana.',
    ],
  },
  {
    id: 'dorin',
    nombre: 'Dorin',
    // Hincha de Racing hasta la médula (y putea a los jugadores de Racing, sobre todo a Conechny). Habla de las
    // Macabeadas y del judaísmo, jura que no se está quedando pelado y lo bardea a Franba por ser del Rojo.
    // Modelo de Meshy: modelos/dorin.glb (con la camiseta de la Academia).
    look: { modelo: 'dorin', clips: { quieto: 'Idle_3', habla: 'Talk_with_Hands_Open', baila: 'ymca_dance', festeja: 'Hop_with_Arms_Raised', muerto: 'dying_backwards' }, travesuras: { quieto: ['habla', 'habla', 'festeja', 'baila', 'saluda'], corre: ['voltereta', 'festeja'] }, estilo: 'meshy', piel: '#ecc8ab', pelo: { estilo: 'corto', color: '#8a5a32' }, ojos: '#3a2a1e', cuerpo: 'flaco', ropa: { remera: '#7cc6ee', pantalon: '#6f8aa0', zapatillas: '#f4f1ea' }, genero: 'h' },
    frases: [
      '¡Vamos Racing, la puta madre!',
      'Conechny, ¿qué hacés? ¡Pasala, nene!',
      'Conechny la tuvo y la tiró a la tribuna. Un clásico.',
      'Otra vez Conechny. No puede ser, no puede ser.',
      'Los quiero a todos, pero a este Racing lo putearía una hora entera.',
      'Soy de la Academia. Sufrir es parte del abono.',
      'Franba, sos del Rojo. Opinás de fútbol cuando ganen algo.',
      'Franba, Independiente no existe. Es un rumor.',
      'Franba, andá al ciber y dejá hablar a los grandes.',
      'En las Macabeadas la rompí. Torneo de fútbol judío, nivel altísimo.',
      'Las Macabeadas son como un Mundial, pero con más bobes en la tribuna.',
      'Shabat shalom. Hoy no juego… bueno, un partidito.',
      'En Pésaj no hay pan, pero hay Racing.',
      'No me estoy quedando pelado. Es la luz.',
      'No es entrada, es frente amplia. Hay una diferencia.',
      'El pelo está perfecto. Franba sí que se está quedando pelado.',
    ],
  },
  {
    id: 'suti',
    nombre: 'Suti',
    // Habla de la Torá todo el tiempo, es el fan número uno de Teo Perles, es bastante raro y se ríe solo
    // (y te hace reír). Modelo de Meshy: modelos/suti.glb.
    look: { modelo: 'suti', clips: { habla: 'Talk_with_Hands_Open', festeja: 'Cheer_with_Both_Hands', baila: 'FunnyDancing_02' }, travesuras: { quieto: ['habla', 'festeja', 'baila', 'saluda', 'festeja'], corre: ['festeja', 'voltereta'] }, estilo: 'meshy', piel: '#ecc8ab', pelo: { estilo: 'rulosCorto', color: '#2a1d14' }, ojos: '#3a2a1e', cuerpo: 'flaco', ropa: { remera: '#f4f1ea', pantalon: '#1e1e22', zapatillas: '#f4f1ea' }, genero: 'h' },
    frases: [
      'Jajaja… perdón, me acordé de algo de la parashá.',
      'La Torá dice que hay que estar alegre. Yo me lo tomé en serio. Jajajaja.',
      'Teo Perles es mi ídolo. Tengo un póster. Bueno, dos.',
      '¿Viste cómo toca el shofar Teo? Un genio. Jajaja, un genio.',
      'Estudié la parashá de esta semana. No entendí nada, pero me reí.',
      'Jijiji. No, nada, nada. Jijiji.',
      'En la Torá no dice nada de perder. Así que esta no vale.',
      'Teo, firmame la kipá. Dale, Teo. Una firmita.',
      'Son 613 mitzvot y yo me acuerdo de cuatro. Jajaja.',
      'Me río solo. Es normal. ¿No es normal? Jajaja.',
      'Si Teo dice que es kosher, es kosher.',
      'Bereshit: en el principio… me reí. Jajaja.',
      'Moisés abrió el mar. Yo no puedo abrir ni un paquete de galletitas. Jajaja.',
      '¿Te cuento un chiste de la Torá? No, mejor no. Jajajaja. Bueno, sí.',
      '{jugador}, ¿vos también sos fan de Teo? Decime que sí.',
      'Shabat shalom, {jugador}. Jajaja, no sé por qué me río.',
      'Teo me saludó una vez. Fue el mejor día de mi vida. Jajaja.',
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
  {
    id: 'brunorot',
    nombre: 'Bruno Roth',
    // Mítico. Repartidor de PedidosYa (y, según él, el creador de la compañía). Ludópata como Dobro, a quien le
    // debe un palo en apuestas; muy judío, cita la Torá; amigo de Turquie; dice que el caso Bernstein lo empezó él.
    // Todo inventado para el show. Modelo de Meshy: modelos/brunorot.glb.
    look: { modelo: 'brunorot', clips: { habla: 'Talk_Passionately', festeja: 'Cheer_with_Both_Hands', baila: 'Shake_It_Off_Dance' }, travesuras: { quieto: ['habla', 'habla', 'festeja', 'baila'], corre: ['festeja'] }, piel: '#e8c4a8', pelo: { estilo: 'rulos', color: '#5a3a22' }, ojos: '#4a3020', cuerpo: 'normal', ropa: { remera: '#e0262f', pantalon: '#1c1c22', zapatillas: '#e0262f' }, genero: 'h' },
    frases: [
      'Le debo un palo a Dobro. Un palo. No le digan que estoy acá.',
      'Dobro, te pago la semana que viene. Te lo juro por la Torá.',
      'Perdí 300 lucas en la ruleta. Ya las recupero, tranqui.',
      'Una más y lo recupero todo. Una más.',
      'Doble o nada, {jugador}. Dale, doble o nada.',
      'Todo al rojo. Siempre todo al rojo.',
      'Tu pedido está en camino, {jugador}. Bueno, lo aposté. Pero está en camino.',
      'Soy repartidor de PedidosYa. Y el creador de la compañía, ojo.',
      'Yo fundé PedidosYa. Nadie me cree, pero la fundé yo.',
      'El caso Bernstein lo empecé yo. El original soy yo.',
      'La contraseña de Sandra Bernstein la saqué en dos minutos. No pregunten cómo.',
      'Turquie es mi amigo. Si pregunta alguien, estuve con él toda la noche.',
      'Como dice la Torá: no apostarás. Mentira, no dice eso. Apuesto.',
      'Shabat shalom, {jugador}. ¿Apostamos algo?',
      'Leí la parashá de la semana mientras esperaba el pedido.',
      'Hashem me ilumina en el blackjack. A veces.',
      'Dobro, ¿me fiás una ficha? Una sola.',
      'Si gano esta, le pago a Dobro. Si pierdo, también. Algún día.',
    ],
  },
  {
    id: 'alfred',
    nombre: 'Alfred',
    // Trabaja en Kiwi con Vane. Hace ensaladas de sushi y pokes, y siempre te pregunta cómo le transferís. Es venezolano.
    // Modelo de Meshy: modelos/alfred.glb (trae bailes propios).
    look: { modelo: 'alfred', clips: { baila: 'Boom_Dance', festeja: 'Step_Hip_Hop_Dance' }, travesuras: { quieto: ['habla', 'baila', 'saluda', 'festeja'], corre: ['voltereta'] }, piel: '#c48c64', pelo: { estilo: 'corto', color: '#1f1712' }, ojos: '#3a2a1c', cuerpo: 'normal', ropa: { remera: '#2f6b4f', pantalon: '#1a1a1c', zapatillas: '#f4f1ea' }, genero: 'h' },
    frases: [
      '¿Y cómo me vas a transferir, pana?',
      'Chamo, ¿me transferís o efectivo? Alias en el mostrador.',
      'Hoy en Kiwi: poke de salmón, palta y mango. Brutal.',
      'La ensalada de sushi me quedó arrecha, vale.',
      'Vane, pasame el arroz que viene un pedido de doce pokes.',
      'Vane me dijo que no corra en horario de trabajo. Shhh.',
      '¿Poke chico o grande? Te recomiendo el grande, mi pana.',
      '¿Le pongo sésamo? Siempre le pongo sésamo.',
      '{jugador}, me debés un poke. ¿Cómo me transferís?',
      'Epa, chamo, qué fino ese derrape.',
      'Ganas la carrera y te invito una ensalada de sushi. Bueno, me la transferís.',
      'En Venezuela este kart ya tendría arepas de repuesto.',
      'Salió un poke para {jugador}. ¿Transferencia o Mercado Pago?',
    ],
  },
  // La Paloma del Urito (mítica): su modelo (modelos/paloma.glb) tiene la cara de un amigo de Seba.
  {
    id: 'paloma',
    nombre: 'La Paloma del Urito',
    look: { modelo: 'paloma', piel: '#8d96a6', pelo: { estilo: 'calvo', color: '#8d96a6' }, ojos: '#ff8a1f', cuerpo: 'normal', ropa: { remera: '#4f8a6e', pantalon: '#8d96a6', bolso: false, zapatillas: '#e07a8a' }, genero: 'h' },
    frases: ['Currucucú.', 'Currucucú, {jugador}.', '¿Tenés miguitas?', 'Me cagué en tu auto. Perdón. Mentira, no perdón.', 'Yo vivo en la plaza. La plaza es mía.', 'Rrrrrucucú.', 'No soy una rata con alas. Soy una paloma.'],
  },
  {
    id: 'mati',
    nombre: 'Mati Nadeo',
    raro: true, // easter egg: aparece poco y con brillo dorado
    // foto: rulos cortos oscuros con los costados rebajados, chomba y pantalón negros, reloj
    look: { modelo: 'mati', clips: { baila: 'FunnyDancing_02' }, travesuras: { quieto: ['duerme', 'duerme', 'baila', 'habla', 'saluda'], corre: ['voltereta', 'festeja'] }, foto: 'mati', piel: '#ecc5a5', pelo: { estilo: 'rulosCorto', color: '#1f1712' }, ojos: '#4a3424', cuerpo: 'gordito', dorado: true, polo: true, ropa: { remera: '#151518', pantalon: '#18181b', bolso: false, zapatillas: '#2a2a2e' }, genero: 'h' },
    frases: ['Queque.', 'Queque.', '¿Hay Queque?', 'A {jugador} le gusta el Queque.', 'Queque, queque.', 'Todo es Queque.'],
  },
  // De vuelta (3/12/2026): los que se habían retirado el 25/11.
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

// Personajes secretos: no aparecen en ningún listado (elenco, bots, tienda, cofres). Solo los tiene quien los desbloquea.
// (Asman se borró: ya no es skin)
export const SECRETOS = [
];
// El Cyborg: otra skin de una sola cuenta (elcreador).
SECRETOS.push({
  id: 'cyborg',
  nombre: 'Cyborg',
  secreto: true,
  look: { modelo: 'cyborg', piel: '#9aa3ad', pelo: { estilo: 'calvo', color: '#3a3f46' }, ojos: '#ff3b3b', cuerpo: 'normal', ropa: { remera: '#3a3f46', pantalon: '#22262c', bolso: false, zapatillas: '#141414' }, genero: 'h' },
  frases: ['Sistema en línea.', 'Objetivo detectado: {jugador}.', 'Procesando… sos malísimo.', 'Batería al 100 %. ¿Y vos?', 'Error 404: tu puntería no existe.', 'Bip bup. Te gané.'],
});
// Poppy: la skin de la leyenda del inframundo (solo la tienen los que le ganaron en Imposible). Como skin mide
// lo mismo que todos; en El basket de Poppy, el de verdad mide 4 metros (6 en Imposible).
SECRETOS.push({
  id: 'poppy',
  nombre: 'Poppy',
  secreto: true,
  look: {
    modelo: 'poppy', medirPose: true, piel: '#2a6fd6', pelo: { estilo: 'calvo', color: '#1d4fa8' }, ojos: '#111', cuerpo: 'flaco', ropa: { remera: '#2a6fd6', pantalon: '#2a6fd6', bolso: false, zapatillas: '#f2c230' }, genero: 'h',
    clips: { quieto: 'quieto', habla: 'quieto', saluda: 'susto', camina: 'camina', trota: 'corre2', corre: 'corre4', corre2: 'corre2', armaCorre: 'corre4', armaCamina: 'camina', atras: 'camina', festeja: 'susto', baila: 'corre3', tiktok: 'corre3', salto: 'corre3', voltereta: 'corre3', parkour: 'corre3', pina: 'susto', patada: 'susto', golpe: 'susto', dispara: 'susto', apunta: 'quieto' },
  },
  frases: ['¿Querés jugar?', 'Te estaba esperando, {jugador}.', 'Abrazo gratis. Bueno, no tan gratis.', 'En el inframundo no se cobra falta.', 'Cuatro metros de amor.', 'Me ganaste una vez. Una.'],
});
// Los retirados no salen en ningún listado, pero se pueden dibujar si el creador se los pone a alguien.
import { RETIRADOS } from './npcs-retirados.js';
export const POR_ID = Object.fromEntries([...RETIRADOS, ...NPCS, ...SECRETOS].map((n) => [n.id, n]));

// Personajes que aparecen como bots en Make it Meme (además de los NPC de arriba).
export const LOOKS_EXTRA = {
  Lior: { piel: '#e9c3a0', pelo: { estilo: 'rulos', color: '#2a1a10' }, cuerpo: 'normal', ropa: { remera: '#ff7a45' } },
  Polshu: { piel: '#f0cfb4', pelo: { estilo: 'corto', color: '#6b4226' }, cuerpo: 'flaco', lentes: '#1d1d22', ropa: { remera: '#4fd1c5' } },
  'Familia Maica': { piel: '#e3b48f', pelo: { estilo: 'largo', color: '#3b2a1e' }, cuerpo: 'normal', ropa: { remera: '#ffd166', franja: '#ff4fa3' } },
  Guivi: { piel: '#d9a982', pelo: { estilo: 'corto', color: '#141414' }, cuerpo: 'gordito', ropa: { remera: '#7aa2ff' } },
  'Milton Giménez': { piel: '#b98463', pelo: { estilo: 'corto', color: '#141414' }, cuerpo: 'normal', ropa: { remera: '#1d4ed8', franja: '#f2c94c' } },
  Maica: { piel: '#f2d2b8', pelo: { estilo: 'largo', color: '#c49a5a' }, cuerpo: 'flaco', ropa: { remera: '#e599f7' } },
  Mafi: { piel: '#e8c4a8', pelo: { estilo: 'largo', color: '#141414' }, cuerpo: 'normal', lentes: '#7a1f2b', ropa: { remera: '#9be15d' } },
  'Simja Tora': { piel: '#ecc8a6', pelo: { estilo: 'rulosPoco', color: '#3b2a1e' }, cuerpo: 'normal', kipa: '#2f6fd6', barba: '#3b2a1e', ropa: { remera: '#f4f1ea' } },
  Herma: { piel: '#e3b48f', pelo: { estilo: 'poco', color: '#6b4226' }, cuerpo: 'gordito', barba: '#6b4226', ropa: { remera: '#c084fc' } },
};

// Generador determinístico (misma semilla → mismos resultados en todos lados).
export function rngNpc(semilla) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Los que el anfitrión eligió a mano para la partida: ids válidos (se pueden repetir) hasta el tope.
export function limpiarElegidos(ids, max = 24) {
  const lista = [];
  for (const id of Array.isArray(ids) ? ids : []) if (typeof id === 'string' && POR_ID[id] && lista.length < max) lista.push(id);
  return lista;
}
// Lo que manda "Agregar bots": personajes elegidos (con repetidos) + cuántos al azar → { elegidos, total }
export function botsPedidos(msg, max) {
  const elegidos = limpiarElegidos(msg?.ids, max);
  const azar = Number.isInteger(Number(msg?.azar)) ? Math.max(0, Math.min(max - elegidos.length, Number(msg.azar))) : null;
  return { elegidos, total: azar === null ? null : elegidos.length + azar };
}

// Qué personajes son los bots de una partida: primero los elegidos a mano y el resto se sortea.
// Mati Nadeo aparece solo de vez en cuando (o si lo eligen).
export function elegirNpcs(n, semilla, elegidos = []) {
  const r = rngNpc(semilla ^ 0xa11ce);
  const fijos = limpiarElegidos(elegidos, n);
  const comunes = NPCS.filter((x) => !x.raro && !fijos.includes(x.id)).map((x) => x.id);
  for (let i = comunes.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [comunes[i], comunes[j]] = [comunes[j], comunes[i]];
  }
  const lista = [...fijos];
  for (let i = 0; lista.length < n; i++) lista.push(comunes.length ? comunes[i % comunes.length] : fijos[i % fijos.length]);
  const libres = n - fijos.length;
  if (libres > 0 && !fijos.includes('mati') && r() < 0.18) lista[fijos.length + Math.floor(r() * libres)] = 'mati';
  return lista;
}

// Elige una frase sin repetir la anterior. {jugador} se reemplaza por un nombre.
export function frase(id, r = Math.random, jugador = 'alguien', anterior = null) {
  const n = POR_ID[id];
  if (!n) return '';
  if (n.muletilla && n.muletilla.texto !== anterior && r() < n.muletilla.prob) return n.muletilla.texto;
  let f = n.frases[Math.floor(r() * n.frases.length)];
  if (f === anterior && n.frases.length > 1) f = n.frases[(n.frases.indexOf(f) + 1) % n.frases.length];
  return f.replace('{jugador}', jugador);
}

// Cuándo habla cada bot en una partida con tiempo compartido (carrera): cada 25 a 55 s.
export function charlas(id, semilla, idx, duracion = 200) {
  const r = rngNpc((semilla ^ (idx * 2654435761)) >>> 0);
  const out = [];
  let t = 4 + r() * 18;
  let ant = null;
  while (t < duracion) {
    ant = frase(id, r, '{jugador}', ant); // quien muestra la frase pone el nombre
    out.push({ t, texto: ant });
    t += 25 + r() * 30;
  }
  return out;
}
