<p align="center">
  <a href="https://cadalado.com"><img src="docs/media/cadalado.gif" alt="Gameplay de Cadalado: fútbol 3D, pelea y karts en el navegador" width="100%"></a>
</p>

<h1 align="center">Cadalado</h1>

<p align="center">
  <b>Cada juego, en cada lado.</b><br>
  14 juegos multijugador en el navegador. Sin instalar nada: mandás un link y ya están jugando.
</p>

<p align="center">
  <a href="https://cadalado.com"><b>Jugar ahora en cadalado.com</b></a> ·
  <a href="docs/ARQUITECTURA.md">Arquitectura</a> ·
  <a href="CONTRIBUTING.md">Sumarte</a> ·
  <a href="#in-english">English</a>
</p>

<p align="center">
  <img alt="Licencia MIT" src="https://img.shields.io/badge/c%C3%B3digo-MIT-c6f432">
  <img alt="Three.js" src="https://img.shields.io/badge/3D-Three.js-111">
  <img alt="Sin frameworks" src="https://img.shields.io/badge/JS-sin%20frameworks-f7df1e">
  <img alt="Hecho con IA" src="https://img.shields.io/badge/hecho%20con-Claude%20Code%20%2B%20Codex-7c5cff">
</p>

---

## ¿A qué jugamos hoy?

Cadalado nació de esa pregunta en un grupo de amigos. Empezó el 4 de noviembre de 2026 como un ajedrez online y en un mes se convirtió en un club con 14 juegos, un elenco de 25 personajes 3D y más de 400 commits.

Lo hizo una sola persona **dirigiendo asistentes de programación con IA** (Claude Code y Codex). El código está acá, abierto, para que veas cómo se hizo y lo uses para aprender o para armar lo tuyo.

> **Si te sirve o te divierte, dejá una estrella.** Es la forma más simple de ayudar a que más gente lo encuentre.

## Los juegos

| Juego | Qué es |
|---|---|
| [Ferchus City 6](https://cadalado.com/gta/) | Mundo abierto: misiones, autos, locales atendidos por el club y caos multijugador |
| [La Carrera de Elidiprimio](https://cadalado.com/picada/) | Karts 3D para hasta 12, con derrape, turbo, rampas y cajas de ítems |
| [La Canchita](https://cadalado.com/futbol/) | Fútbol 5 a 8 en 3D, con trucos, penales y arqueros que vuelan |
| [Cada Lado Kombat](https://cadalado.com/pelea/) | Pelea 1v1 y 2v2 con elementos, armas y súpers |
| [Battle Shmitz](https://cadalado.com/royale/) | Battle royale 3D |
| [Fall Pibes](https://cadalado.com/carrera/) | Carrera de obstáculos 3D |
| [Stanca Dash](https://cadalado.com/cadadash/) | Plataformas al ritmo de la música |
| [El basket del club](https://cadalado.com/basket/) | Básquet |
| [Haxball](https://cadalado.com/haxball/) | Fútbol 2D por equipos |
| [El casino de Dobro](https://cadalado.com/casino/) | Ruleta, blackjack y slots con fichas de mentira, sin dinero real |
| [Truco](https://cadalado.com/truco/) | El truco argentino, en 3D |
| [Chessort](https://cadalado.com/ajedrez/) | Ajedrez online, el primer juego del club |
| [Make it Meme](https://cadalado.com/memes/) | Armá el mejor meme y votá |

Todos comparten cuentas, amigos, chat, lobbys y un mismo elenco de personajes. Si falta gente, **bots que completan la sala**. En la pelea y en el fútbol, además, **los bots aprenden cómo jugás**: si siempre saltás, te esperan con un gancho; si pateás siempre al mismo palo, el arquero se tira ahí.

## Cómo está hecho

- **HTML, CSS y JavaScript sin frameworks.** Cada juego es una carpeta con su `public/` (navegador) y su `lib/` (reglas del servidor).
- **Three.js** para todo el 3D. Los 25 personajes se hicieron con [Meshy](https://www.meshy.ai) y comparten **un esqueleto y una biblioteca de animaciones**, así que cualquier personaje entra en cualquier juego.
- **Un motor de salas común** ([`shared/salas.js`](shared/salas.js)): códigos de invitación, presencia, chat, eventos y "ticks". Cada juego solo escribe sus reglas (`nueva`, `accion`, `tick`, `vista`). El ejemplo más corto es [`games/memes/lib/memes.js`](games/memes/lib/memes.js).
- **Multijugador en tiempo real** por WebRTC entre navegadores (karts, pelea, haxball) con el servidor como respaldo, o por WebSocket cuando el hosting lo permite.
- **Redis** para salas, cuentas y chats, con deploy en **Vercel** o en **Cloudflare Workers** con Durable Objects.
- **Pensado para notebooks comunes:** sin sombras reales, objetos repetidos (instancing) y resolución automática.
- **Hecho dirigiendo IA:** cada cambio se pidió, se revisó y se probó con Claude Code y Codex. Hay tests para las reglas de cada juego (`npm test`).

El detalle está en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## Correrlo en tu compu

Necesitás [Node.js](https://nodejs.org) 22 o superior.

```bash
git clone https://github.com/SebaCalvino/Cadalado.com.git
cd Cadalado.com
npm install
npm run dev
```

Abrí http://localhost:3000. Sin Redis, todo se guarda en memoria. Para correr los tests: `npm test`.

## Sumarte

Se aceptan ideas, bugs y PRs. Mirá [CONTRIBUTING.md](CONTRIBUTING.md) y los issues marcados como `good first issue`. Si hiciste algo con este código, contanos: nos encanta verlo.

## Licencia

El código es open source bajo licencia [MIT](LICENSE). Los modelos 3D (hechos con Meshy), las imágenes, el audio y la marca Cadalado tienen todos los derechos reservados. El detalle está en [ASSETS.md](ASSETS.md).

---

## In English

**Cadalado** is a club of 14 multiplayer games that run in the browser: open world, 3D karts, 3D football, a fighting game, a battle royale, chess, truco and more. No installs: you send a link and your friends are in.

It was built in one month by one person **directing AI coding assistants** (Claude Code and Codex): plain HTML/CSS/JS with no frameworks, Three.js, a shared cast of 25 Meshy-made 3D characters on one skeleton, a shared room engine with bots that fill empty seats (and learn how you play), Redis, and Vercel or Cloudflare Workers.

**[Play now](https://cadalado.com)** · Run it locally with `npm install && npm run dev` · Code under [MIT](LICENSE) (assets reserved, see [ASSETS.md](ASSETS.md)).

**If you like it, a star really helps more people find it.**
