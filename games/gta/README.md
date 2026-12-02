# Ciudad Cadalado

Adaptación de https://github.com/pattssun/GTA-Times-Square, revisión `46247fd70c84b1059c1e2bbf3e3291f36e0c8fdb` (MIT). El código del cliente se conserva bajo `client/`; Vite genera `public/` durante `npm run build`. Para desarrollo de toda la página: construir primero y luego `npm run dev`.

## Qué comparte una sala

Hasta ocho personas, con el personaje equipado de su cuenta (o del navegador), en el mismo mapa y disposición de autos. El anfitrión abre la ciudad; se admite ingreso tardío y reconexión. Las salas funcionan con el sistema de grupos del club, HTTP y WebSocket de Cloudflare.

Las posiciones y animaciones se interpolan. Los 558 autos estacionados tienen una reserva exclusiva del servidor. Se sincronizan sus posiciones cuando alguien los usa; se libera la reserva al salir o perder presencia. El registro inicial queda en la sala, pero en las respuestas solo viajan los autos usados. Los PID privados nunca se exponen como identificadores públicos.

Es exploración cooperativa: los peatones, la policía, el tránsito y los daños ambientales son simulaciones locales. No hay combate PvP, misiones cooperativas ni persistencia de la ciudad después de que vence la sala. No se incluye el controlador remoto de teléfono, su relay ni sus dependencias.

## Identidad y recursos

Skins: `/comun/persona3d.js` y `/comun/look.js`. Catálogo y lobby: `portal/public/js/datos.js` y `shared/public/juegos-lobby.js`. Afiches: `client/src/world/billboards/club.js`, reutilizan imágenes del portal; se ubican en 91 pantallas del mapa actual con mensajes propios de once juegos.

Las imágenes originales excluidas de la licencia (Port Authority y título) se reemplazaron por cartelería propia. `CREDITS.md`, `LICENSE` y `/gta/creditos.html` conservan los créditos. Las texturas de entorno se redujeron a un máximo de 1024 píxeles y comparten fuentes de GPU aunque tengan repeticiones diferentes. Un import map mantiene una única versión de Three para la ciudad y los cargadores de skins, sin cambiar la versión de los otros juegos. Los peatones usan los modelos ligeros originales; los jugadores usan las skins del club.

## Controles y validación

WASD, Shift para correr, Espacio para saltar/freno de mano, F para subir/bajar, V para primera/tercera persona, Esc para mapa/ajustes/controles. La calidad gráfica puede cambiarse desde Esc; recarga la misma sala.

- `node --test --test-force-exit games/gta/test/*.test.js`: identidad, anfitrión, aforo, reserva concurrente, movimiento, reconexión y desconexión.
- `npm test`: suite del repositorio.
- `npm run build`: cliente Vite y portal completo.
- `npx wrangler deploy --dry-run`: rutas/API y bundle del Worker.

La escena es exigente. Las capturas de pruebas con Chromium/SwiftShader no permiten certificar FPS de una PC real.
