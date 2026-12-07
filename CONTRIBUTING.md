# Sumarte a Cadalado

Gracias por pasar. Cadalado es un club de juegos hecho entre amigos, y cualquiera puede ayudar: probando, reportando bugs, proponiendo juegos o mandando código. *English is welcome too: open issues and PRs in English if you prefer.*

## Formas de ayudar (sin programar)

- **Jugá** en [cadalado.com](https://cadalado.com) y contanos qué se rompe o qué se siente raro.
- **Abrí un issue** con lo que viste: qué juego, qué navegador, qué hiciste y qué esperabas. Una captura o un video corto ayuda un montón.
- **Proponé ideas** en los issues o en la sección de sugerencias del sitio.
- **Dejá una estrella** en el repo: hace que más gente lo encuentre.

## Primer PR

1. Buscá un issue con la etiqueta `good first issue` y avisá en un comentario que lo tomás.
2. Hacé un fork y creá una rama con un nombre corto (`arreglo-chat-movil`, `bot-arquero`).
3. Corré el sitio en tu compu:
   ```bash
   npm install
   npm run dev      # http://localhost:3000, sin Redis guarda en memoria
   ```
4. Antes de mandar el PR, corré los tests y el build:
   ```bash
   npm test
   node scripts/build.mjs
   ```
5. Abrí el PR contra `main` contando qué cambia y cómo lo probaste. Si es visual, sumá una captura.

## Cómo está organizado

- `portal/public/`: la portada, el perfil y el club.
- `games/<juego>/`: cada juego, con `public/` (navegador), `lib/` (reglas del servidor) y `test/`.
- `shared/`: lo común (salas, cuentas, Redis, personajes 3D).
- Para sumar un juego nuevo, mirá `games/memes/lib/memes.js`, el ejemplo más corto del motor de salas.

El detalle está en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## Estilo

- HTML, CSS y JS sin frameworks. Preferí lo simple a lo ingenioso.
- Los textos del sitio van en español rioplatense (voseo), con el tono de [MARCA.md](MARCA.md).
- Pensá en notebooks comunes: si algo 3D va lento en una compu modesta, es un bug.
- Si usás IA para programar (acá la usamos todo el tiempo), revisá y probá lo que genera antes de mandarlo.

## Assets

El código es MIT, pero los modelos 3D, las imágenes, el audio y la marca están reservados (ver [ASSETS.md](ASSETS.md)). No subas assets de terceros sin una licencia que lo permita.

## Convivencia

Tratá bien a la gente, criticá ideas y no personas. Los comentarios agresivos o discriminatorios se borran.
