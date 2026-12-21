# Videos de El robo del saco (no es parte del sitio)

Herramientas para grabar el juego `/saco/` y editar videos verticales 1080x1920 con three.js.
Esta carpeta vive en la rama `videos-saco-estudio` y no se mergea a `main`.

## Arrancar
Desde la raíz del repo:

    redis-server --port 6390 --daemonize yes --save ""
    MP_ACCESS_TOKEN=prueba REDIS_URL=redis://127.0.0.1:6390 PORT=8787 nohup node dev-server.js > /tmp/dev.log 2>&1 &
    curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8787/saco/

Playwright y Chromium ya están instalados (`require('playwright')`).

## Grabar (desde tools/videos-saco)
- `node capturar-cam.cjs <nombre> <normal|dificil> <cerca|lado|frente|elidi|bajo>`: una partida entera con el piloto
  automático, sin HUD y con la cámara pegada al trineo. Guarda `crudo/<nombre>/cNNNNN.jpg` (30 fps) y `log.json`
  con un registro por cuadro: `j` regalos, `ch` choque, `v` vuelo de los renos, `g` gigantes activos,
  `d` distancia a Elidiprimio, `f` fase. Tarda ~0,45 s por cuadro (una partida ~2100 cuadros). `MAX=n` corta antes.
- `capturar-gigantes.cjs`, `capturar-atrapa.cjs` (salto final), `capturar-fuga.cjs` (portazo), `tomas-v.cjs`
  (tomas cinematográficas de la ciudad, las del video 09 que más gustó).
- Hoja de contactos: `python3 hoja.py crudo/<nombre> desde hasta paso salida.jpg` (prefijo `f` para salida).

## Editar
Un guion es un módulo en `guiones/` (ver `09-ciudad.js` y `comun.js`): `clips` con `src`, `f` (cuadro inicial),
`vel` (número o rampa `[v0,v1]`), `zoom`, `centro`, `trans` (corte/zoom/flash/barrido/negro, evitar `giro`),
`pulso`; `capas` (titulo, placa, nieve, confeti, modelo, fondo); `sacudidas`, `flashes`, `sfx`.
`node render.cjs guiones/<x>.js` arma `salida/<x>/` y el mp4 con música y efectos. Los regalos juntados,
choques y despegues del `log.json` suenan solos.

## Estilo pedido por el dueño
- Gameplay con cámara cerca, que se vea bien el mapa, los detalles y el juego.
- Casi sin texto: como mucho un gancho de 2-4 palabras al principio y `cadalado.com` chiquito al final,
  sobre el juego (nada de placas 3D finales).
- Ritmo adictivo: cortes al pulso de la música cada 0,6-1,5 s, rampas de velocidad y zoom en los golpes,
  final que empalme con el principio (loop).
- Todo en inglés. Nunca mostrar ni nombrar a Peter Griffin, Steve, Warden, Trump, Milei, Netanyahu,
  Charlie Kirk, Big Jeff ni Bruno Roth. Nada de religión.
