# Ferchus City 6

Ciudad multijugador de Cadalado con Ferchus y Vicky. La integración inicial partió de [GTA Times Square](https://github.com/pattssun/GTA-Times-Square), revisión `46247fd70c84b1059c1e2bbf3e3291f36e0c8fdb` (MIT). Su cliente original permanece en el repositorio como referencia; el punto de entrada actual importa `client/src/juego/index.js` y **no carga ni distribuye** el escenario, los autos, el postprocesado ni los 85 MB de recursos del cliente origin## Qué hay en la ciudad

- **Misiones** (círculos amarillos, se aceptan con E): pizzas de Batata, taxi trucho de Milei, picada de Ferchus, ajuste de cuentas de Glinsky, auto de colección de Volcho, escape de Netanyahu, caos en la plaza de Mati y pelea clandestina de Olcho (tres rondas). Las define `lib/misiones.js` y las valida el servidor.
- **Locales atendidos por personajes**: armería (armas y balas), farmacia (vida y chaleco), pizzería, bar, taller (arreglo y pintura, baja la búsqueda) y concesionaria.
- **Armas**: puños, bate, pistola, escopeta, uzi, rifle y granadas (`lib/armas.js`). Tiro a la cabeza hace el doble.
- **Minijuegos**: tiro al blanco en la armería y baile por plata en el bar.
- **Autos**: kart, sedán, taxi, patrullero, camioneta y deportivo, con derrape, nitro, rampas y saltos pagos. Tránsito local que respeta semáforos.
- **Policía**: la búsqueda (estrellas) sube con atropellos, tiros y robos; los patrulleros persiguen.
- **Peatones** con animaciones (caminar, huir, pelear, salir volando al ser atropellados, levantarse). Sin subtítulos: los personajes no hablan en pantalla.
- **Fichas doradas** escondidas por manzana, ciclo de día y noche de 30 minutos, mapa grande (M) y minimapa.

## Gráficos

Esc → Gráficos: preajustes Bajo, Medio, Alto y Ultra más controles finos (resolución, distancia, peatones, tránsito, decoración, partículas, sombras, antialias). Todo se aplica en vivo y se guarda en el navegador. El preajuste inicial es Bajo y, si el juego baja de 26 cuadros por segundo, la calidad se reduce sola (se puede desactivar).

La pantalla de carga muestra ilustraciones rotativas y consejos. Cuando el juego queda listo, pasa a la ciudad tras una breve transición. Con movimiento reducido, la espera adicional se omite.

## Estructura

- `lib/gta.js`: reglas de la sala (servidor), sobre `shared/salas.js`. `lib/mapa.js` (calles, edificios, tiendas, rampas, fichas), `lib/peatones.js`, `lib/misiones.js`, `lib/armas.js`, `lib/precios.js` (constantes que también usa el cliente).
- `client/src/juego/`: `index.js` (bucle principal, controles, red), `ciudad.js`, `cielo.js`, `texturas.js`, `personajes.js` (modelos, animaciones y poses), `autos.js` (modelos, manejo y tránsito), `armas3d.js`, `fx.js`, `audio.js` (sonido sintetizado), `hud.js`, `paneles.js` (pausa, tiendas, misiones, minijuegos) y `graficos.js`.
- Esteban, el Guardián y Pedro tienen esqueleto propio: usan sus modelos originales del club con sus animaciones (`client/src/juego/especiales.js`). A Pedro se le pasan las del GTA desde un esqueleto de muestra.

## Controles

WASD mover/manejar, Shift correr/nitro, Espacio saltar/freno de mano, click pegar o disparar, click derecho apuntar, 1–7 o rueda armas, F subir/bajar/robar auto, E hablar y comprar, C cámara, H bocina, Q abandonar misión, M mapa, T chat, Esc menú.

## Desarrollo y validación

- `npm run build`: genera el cliente y el portal; luego `npm run dev`. `node scripts/build-gta.mjs` arma solo el GTA.
- `node --test games/gta/test/*.test.js`: sala compartida, autos exclusivos, capacidad, mapa, piñas y tiros, atropellos, tiendas, misiones, muerte y reaparición.
- `npm test`: suite completa.
- `window.__gta`: estado del jugador, cámara, NPCs, autos y paneles, para pruebas con Playwright.

PU.

Para regenerar los modelos, instalar temporalmente `@gltf-transform/core@4`, `@gltf-transform/extensions@4`, `@gltf-transform/functions@4`, `meshoptimizer` y `sharp` (`npm install --no-save --package-lock=false ...`) y ejecutar `node scripts/optimizar-gta.mjs`. Es una tarea offline opcional; el build normal usa los archivos ya generados. Revisar visualmente modelos y animaciones después de regenerar.

`LICENSE`, `CREDITS.md` y `/gta/creditos.html` conservan las atribuciones del proyecto de origen y sus recursos. Las fotografías de Port Authority y el arte original de título no se distribuyen.
