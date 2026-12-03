# GTA Gays City

Ciudad multijugador de Cadalado con Ferchus y Vicky. La integración inicial partió de [GTA Times Square](https://github.com/pattssun/GTA-Times-Square), revisión `46247fd70c84b1059c1e2bbf3e3291f36e0c8fdb` (MIT). Su cliente original permanece en el repositorio como referencia; el punto de entrada actual importa `client/src/ligero.js` y **no carga ni distribuye** el escenario, los autos, el postprocesado ni los 85 MB de recursos del cliente original.

## Rendimiento e identidad

Ciudad compacta de 32 edificios, geometría estática instanciada, ventanas planas, 18 karts inspirados en el clásico de La Picada, iluminación simple sin sombras dinámicas ni reflejos. Resolución inicial 85%, DPR limitado a 1 y reducción gradual hasta 60% si la tasa de cuadros cae. Esc permite elegir resolución y primera/tercera persona. No hay controlador remoto para celular.

Los modelos originales del club se convierten en copias específicas para GTA: geometría simplificada, texturas WebP de 256 px, compresión Meshopt y una sola biblioteca pequeña de movimiento. Los 34 modelos derivados ocupan aproximadamente 5,9 MB en total, pero se solicitan por proximidad; no se descargan todos al entrar. El resto usa representación procedural. Los originales del casillero y de otros juegos permanecen intactos. Los personajes a más de 85 metros no se dibujan; las animaciones de los invisibles no avanzan.

La portada y dos ilustraciones originales de Ferchus/Vicky están en `/img/gta/`. La carga alterna imágenes cada 5,5 segundos con fundido y respeta movimiento reducido. No añade una espera artificial si la ciudad ya está lista. Once carteles reutilizan las portadas de los otros juegos y frases propias del club.

## Sala y combate

Hasta ocho jugadores. El anfitrión abre la ciudad. Cada miembro puede elegir Ferchus, Vicky o la skin de su cuenta desde la sala o Esc. Las posiciones se interpolan, los autos tienen una reserva exclusiva del servidor y se liberan al bajar o desconectarse. Una sala anterior al mapa `club-v2` ofrece crear otra en vez de mezclar posiciones incompatibles.

Doce peatones activos rotan entre los **39 personajes actuales, secretos, retirados y recuperados del historial**. Se reemplazan lejos de los jugadores o al reaparecer. Hay cuatro en la plaza y ocho en las veredas. Caminan, evitan edificios y se separan entre sí. Puños, pistola, rifle y atropellos causan daño. Solo el agredido persigue al atacante; tiene alcance, cadencia y salud. El servidor controla sus posiciones, represalias, muerte y reaparición para que todos vean el mismo estado. No hay combate PvP, misiones ni persistencia de la ciudad entre salas.

WASD mover/manejar, Shift correr, Espacio saltar/frenar, F subir/bajar, 1/2/3 armas, click atacar, arrastrar con botón derecho mirar, V cambiar cámara, T chat, Esc ajustes. Los mensajes se ven sin tomar el foco del juego. El minimapa identifica jugadores, peatones y autos.

## Desarrollo y validación

- `npm run build`: genera el cliente y el portal; luego `npm run dev`.
- `node --test games/gta/test/*.test.js`: salas, concurrencia de autos, colisiones, elenco, combate, daño, reaparición y protagonistas.
- `npm test`: suite completa.
- `npx wrangler deploy --dry-run`: comprueba el bundle del Worker sin publicar.
- `window.__gta.stats`: FPS, draw calls, triángulos, geometrías, texturas y población. Las mediciones con Chromium/SwiftShader no predicen los FPS de una PC con GPU.

Para regenerar los modelos, instalar temporalmente `@gltf-transform/core@4`, `@gltf-transform/extensions@4`, `@gltf-transform/functions@4`, `meshoptimizer` y `sharp` (`npm install --no-save --package-lock=false ...`) y ejecutar `node scripts/optimizar-gta.mjs`. Es una tarea offline opcional; el build normal usa los archivos ya generados. Revisar visualmente modelos y animaciones después de regenerar.

`LICENSE`, `CREDITS.md` y `/gta/creditos.html` conservan las atribuciones del proyecto de origen y sus recursos. Las fotografías de Port Authority y el arte original de título no se distribuyen.
