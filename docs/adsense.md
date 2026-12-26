# Alcance de AdSense

La versión para revisión no carga el SDK publicitario. La etiqueta de verificación en la portada y el archivo público `ads.txt` no muestran anuncios. Que el dominio esté verificado no significa que Google haya aprobado la publicación de anuncios.

Si Google aprueba el sitio, **no volver a insertar el script global**. Antes de habilitarlo:

- Elegir solo páginas editoriales públicas con contenido propio y útil. No habilitar anuncios en el lobby, partidas, pantallas de carga, menús, páginas de error, perfiles, tienda, inicio de sesión, listados de contenido de usuarios ni casino. No usar anuncios automáticos para deducir estos límites.
- Verificar derechos de uso comercial de imágenes, música y demás material de terceros de cualquier página que se monetice. La licencia del código no cubre esos recursos.
- Configurar y probar el consentimiento de usuarios donde corresponda. Google exige una CMP certificada en EEE, Reino Unido y Suiza; mantener visible y actualizada la política de privacidad.
- Probar en navegadores nuevos y con JS deshabilitado que portada, catálogo y guías sean legibles, que los enlaces no requieran sesión y que no haya solicitudes publicitarias en rutas excluidas.

## Contenido propio: dónde está y cómo se mantiene

Google rechazó el sitio el 24 de diciembre de 2026 por «Contenido de poco valor». Desde entonces:

- **Portada** (`portal/public/index.html`): los 15 juegos, con captura y enlace a su guía, están en el HTML. A quien entra sin cuenta no se le abre la pantalla de novedades y el primer juego que se ofrece no es el casino.
- **Página de cada juego**: la guía corta (`<section class="gj">`) va afuera de `<main id="app">`, porque el juego reemplaza lo de adentro. `shared/public/guia-junto.js` la esconde mientras se juega.
- **Guías completas** (`games/*/public/como-jugar/`; la del GTA, en `games/gta/client/public/`): con capturas de partidas reales, guardadas en `portal/public/img/capturas/`. Si cambia un control o una regla, hay que cambiar la guía y la guía corta.
- **Diario** (`portal/public/diario/`): solo cosas que pasaron y se pueden comprobar en el código o en el registro de cambios. No agregar cifras de uso, testimonios ni relleno.
- **Muro**: sin cuenta se ven solo las publicaciones, los comentarios y las fotos de las cuentas admin (`filtroVisita()` en `shared/muro.js`). Quien publicó sin cuenta sigue viendo lo suyo.
- **Chat general**: sin cuenta se lee, sin los mensajes que frena `aptoParaPublico()` (`shared/nombres.js`). Es un filtro de palabras: no reemplaza la moderación.
- `shared/test/guias.test.js` y `shared/test/contenido.test.js` avisan si un juego nuevo queda sin guía, captura, lugar en la portada o entrada en el sitemap.

Referencias: [Políticas para Editores](https://support.google.com/adsense/answer/10502938) · [Requisitos de la CMP](https://support.google.com/adsense/answer/13554116).
