<p align="center">
  <img src="docs/logo.png" alt="Logo de Bolsillo: un celular asomando de un bolsillo" width="132">
</p>

<h1 align="center">Bolsillo</h1>

<p align="center">Tu página en un celular, sin sacar el celular del bolsillo.</p>

<p align="center">
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black&style=for-the-badge" alt="JavaScript">
  <img src="https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white&style=for-the-badge" alt="HTML5">
  <img src="https://img.shields.io/badge/CSS-663399?logo=css&logoColor=white&style=for-the-badge" alt="CSS">
  <img src="https://img.shields.io/badge/SVG-FFB13B?logo=svg&logoColor=black&style=for-the-badge" alt="SVG">
  <img src="https://img.shields.io/badge/Manifest_V3-4285F4?logo=googlechrome&logoColor=white&style=for-the-badge" alt="Manifest V3">
  <img src="https://img.shields.io/badge/WebCodecs-5B6CF9?style=for-the-badge" alt="WebCodecs">
  <img src="https://img.shields.io/badge/Canvas-151827?style=for-the-badge" alt="Canvas">
  <img src="https://img.shields.io/badge/GSAP-0AE448?logo=greensock&logoColor=black&style=for-the-badge" alt="GSAP">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/versión-3.14.0-5B6CF9?style=flat-square" alt="versión 3.14.0">
  <img src="https://img.shields.io/badge/licencia-MIT-2EA44F?style=flat-square" alt="licencia MIT">
  <img src="https://img.shields.io/badge/sin_frameworks-ni_compilación-151827?style=flat-square" alt="sin frameworks ni compilación">
  <img src="https://img.shields.io/github/last-commit/XAndresViverosX/bolsillo?label=%C3%BAltimo%20cambio&color=5B6CF9&style=flat-square" alt="último cambio">
</p>

<p align="center"><sub>Español · English: la interfaz viene en los dos idiomas. <i>The interface is available in English (Settings → Language).</i></sub></p>

<p align="center">
  <a href="#instalar">Instalar</a>&nbsp;&nbsp;|&nbsp;&nbsp;<a href="#qué-trae">Qué trae</a>&nbsp;&nbsp;|&nbsp;&nbsp;<a href="#usar">Usar y atajos</a>&nbsp;&nbsp;|&nbsp;&nbsp;<a href="#cómo-funciona">Cómo funciona</a>&nbsp;&nbsp;|&nbsp;&nbsp;<a href="#límites">Límites</a>
</p>

![El simulador con un iPhone 16 y el panel de medidas abierto](docs/simulador.png)

Bolsillo es una extensión de navegador que mete cualquier página dentro de un celular o una tablet, con su marco, su barra de estado, su navegador y su teclado. De ahí mismo salen las capturas y los videos, sin abrir un editor.

Sirve para dos cosas: revisar cómo se porta un sitio en pantallas pequeñas mientras lo desarrollas, y sacar material para mostrarlo (capturas con marco, capturas anotadas, videos cortos).

<p align="center">
  <img src="https://img.shields.io/badge/Chrome-4285F4?logo=googlechrome&logoColor=white&style=flat-square" alt="Chrome">
  <img src="https://img.shields.io/badge/Opera_GX-FA1E4E?logo=operagx&logoColor=white&style=flat-square" alt="Opera GX">
  <img src="https://img.shields.io/badge/Brave-FB542B?logo=brave&logoColor=white&style=flat-square" alt="Brave">
  <br>
  <sub>También en Edge y en los demás navegadores basados en Chromium.</sub>
</p>

## Qué trae

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/dispositivos.png" alt="Lista de dispositivos con buscador y favoritos">
      <h3>33 equipos, medidos de verdad</h3>
      iPhone (también el iPhone Duo), iPad, Samsung Galaxy, Pixel, Xiaomi, OnePlus, Honor, Huawei y Surface Duo, con buscador, filtros y favoritos. El marco se dibuja con las medidas reales del cuerpo y del panel, no con una imagen.
    </td>
    <td width="50%" valign="top">
      <img src="docs/teclado.png" alt="Teclado en pantalla escribiendo en un campo">
      <h3>Un teclado que sí escribe</h3>
      Sale al tocar un campo, escribe en él y enciende la tecla que oprimes en el teclado del computador.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/areas-seguras.png" alt="Vista App con las áreas seguras marcadas">
      <h3>Áreas seguras a la vista</h3>
      Pinta lo que tapan el recorte y el indicador de inicio, con sus medidas, para que nada importante quede debajo.
    </td>
    <td width="50%" valign="top">
      <img src="docs/anotaciones.png" alt="Editor de anotaciones sobre una captura">
      <h3>Anota antes de guardar</h3>
      Flechas, recuadros, resaltados, texto y números sobre la captura, sin salir del simulador.
    </td>
  </tr>
</table>

### Comparar equipos lado a lado

<img src="docs/comparar.png" alt="La misma página en un iPhone, un Galaxy, un Pixel y un iPad lado a lado">

Con el botón de comparar (o la tecla `V`) la misma página se abre en varios equipos a la vez, a la misma escala para que se note la diferencia de tamaño. Al desplazar uno, los demás bajan a la misma altura. Arranca con tus favoritos y se agregan o quitan equipos ahí mismo, hasta cinco.

### Herramientas de desarrollo

<img src="docs/inspector.png" alt="Inspector de elementos sobre una tarjeta de producto" width="560">

- **Inspector de elementos (`E`):** al pasar el puntero se marca la caja del elemento con su contenido, relleno y margen, y una ficha muestra tamaño, tipografía, colores, relleno, margen y radio. Un clic copia esos estilos como CSS.
- **Gotero de color (`O`):** toma el color de cualquier punto de la pantalla, lo copia en hexadecimal y guarda los últimos doce en el menú.

### Capturas sin mover la pantalla

Por defecto las capturas se toman en segundo plano: la página se dibuja aparte a la resolución pedida, sin agrandarse en pantalla. Si algo no aparece (un video, un mapa, un canvas), en Ajustes se cambia a *Exacta*, que agranda la página un momento y la fotografía tal cual.

### Más herramientas

- **GIF:** desde el menú de Capturar, o como formato fijo en Ajustes. Sale a 15 cuadros por segundo y 400 px de ancho, hasta 30 segundos.
- **Reglas y cuadrícula:** se encienden en Ajustes, con cuadrícula de 4, 8, 16 o 24 px. No salen en capturas ni videos.
- **Recordar el equipo por sitio:** cada sitio abre con el último equipo y la orientación que usaste ahí.
- **Abrir en tu celular:** un código QR con la dirección actual, al lado del botón de recargar.

### Dispositivos

- Plegables (Galaxy Z Fold7 y Z Flip7, Pixel 10 Pro Fold, iPhone Duo, Surface Duo 2) que se abren y cierran con una animación en 3D: la tapa gira sobre la bisagra con su sombra. Abiertos, el pliegue de la pantalla se nota muy suave, y el Surface Duo 2 muestra la bisagra entre sus dos pantallas.
- Formulario para crear dispositivos propios con sus medidas.
- Rotación y varios acabados por equipo.

### Lo que se ve dentro de la pantalla

- Tres vistas: *Navegador* (barra de estado, barra de direcciones y botones), *App* (como una web app instalada, respetando las áreas seguras) y *Completa* (la página ocupa todo, también detrás del recorte).
- Las barras del navegador se encogen al bajar y vuelven al subir, y el alto de la página cambia con ellas.
- La barra de estado toma el `theme-color` de la página.

### El mouse como un dedo

- El cursor es un círculo del tamaño de una yema.
- Arrastrar desplaza la página con inercia; un toque deja una onda; dejar presionado dispara el menú contextual.
- La página recibe eventos táctiles y el User-Agent del dispositivo.

### Capturas y video

<img src="docs/captura.png" alt="Captura con marco, fondo y sombra" width="230" align="right">

- PNG con marco y fondo transparente, o solo la pantalla, a 1x, 2x o 3x.
- Página completa de arriba abajo.
- Fondo y sombra opcionales.
- Video MP4 (H.264) a 30 o 60 fps, recortado al equipo, o GIF.

### Demostración

Un botón pone el simulador en pantalla completa, quita todos los controles y agranda el equipo. Solo queda un selector para cambiar de dispositivo, que se esconde solo; también sirven las flechas del teclado. Sirve para mostrarle un sitio a un cliente sin que se vea la herramienta.

### Animaciones, ajustes e idioma

Al abrir el simulador, el celular sale del bolsillo y el logo vuela a su lugar en la barra; al darle Salir, se guarda otra vez antes de volver a la página normal. Están hechas con GSAP y se apagan en Ajustes (o solas, si el sistema pide reducir el movimiento). Ajustes es un panel lateral con secciones, y ahí se cambia el idioma entre español e inglés.

### Medidas

Un panel lateral muestra el tamaño lógico, la resolución, la densidad, el viewport real de la página en cada vista, las áreas seguras, el corte de Tailwind y de Bootstrap que aplica, y el User-Agent. Todo se copia con un botón.

<br clear="right">

## Instalar

No está publicada en la tienda de extensiones. Se carga desde la carpeta:

1. Descarga el repositorio (botón **Code**, luego **Download ZIP**) y descomprímelo en una carpeta que no vayas a mover.
2. Abre `chrome://extensions` (en Opera, `opera://extensions`) y activa el **modo de desarrollador**.
3. Pulsa **Cargar extensión sin empaquetar** y elige la carpeta que contiene `manifest.json`.

Para actualizar, reemplaza los archivos de esa carpeta y pulsa el botón de recargar de la extensión.

## Usar

Ve a la pestaña que quieres probar y haz clic en el ícono de Bolsillo. Esa misma pestaña pasa a mostrar la página dentro del dispositivo, y su nombre queda como "Bolsillo · título de la página". Para volver a la página normal usa el botón Salir de la barra o haz clic otra vez en el ícono. También puedes escribir la dirección en la barra del simulador; sirve `localhost`.

Atajos, cuando el foco no está dentro de la página:

| Tecla | Acción |
| --- | --- |
| `R` | Girar |
| `D` | Lista de dispositivos |
| `1` `2` `3` | Vista Navegador, App, Completa |
| `C` | Capturar con marco |
| `A` | Capturar y anotar |
| `G` | Grabar o detener el video |
| `K` | Teclado en pantalla |
| `S` | Áreas seguras |
| `I` | Panel de medidas |
| `F` | Plegar o desplegar |
| `P` | Demostración a pantalla completa |
| `V` | Comparar equipos lado a lado |
| `E` | Inspeccionar elementos |
| `O` | Gotero de color |

![iPad Air apaisado](docs/tablet.png)

## Cómo funciona

La extensión abre una página propia y carga el sitio en un `iframe` del tamaño del dispositivo. Para que eso sea posible hace tres cosas, todas limitadas a la pestaña del simulador:

- Quita de la respuesta las cabeceras `X-Frame-Options` y `Content-Security-Policy`, que impiden mostrar una página dentro de un marco (`declarativeNetRequest`, reglas de sesión por pestaña).
- Envía el User-Agent del dispositivo y lo expone también en `navigator`.
- Inyecta dos scripts en la página simulada: uno convierte el mouse en toques y desplazamiento, el otro avisa al simulador del color de la página, el foco de los campos y el desplazamiento.

Las capturas en segundo plano inyectan [modern-screenshot](https://github.com/qq15725/modern-screenshot) en el marco de la página (`chrome.scripting`), que se dibuja a sí misma a 2x o 3x; las imágenes y fuentes se piden desde el service worker para evitar el bloqueo entre sitios. Las capturas exactas agrandan la página un momento y la fotografían por partes con `captureVisibleTab`. El video usa `getDisplayMedia` con recorte por región, WebCodecs para codificar en H.264 y [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) para escribir el archivo.

No envía datos a ningún servidor. Las preferencias se guardan en el almacenamiento local del navegador.

## Agregar o corregir un dispositivo

El catálogo está en [`lib/devices.js`](lib/devices.js). Cada equipo se define con su viewport, densidad, resolución del panel, diagonal y medidas del cuerpo en milímetros; el marco se calcula solo a partir de eso.

```js
{
  id: 'iphone-16', name: 'iPhone 16', brand: 'Apple', os: 'ios', type: 'phone', year: 2024,
  vw: 393, vh: 852, dpr: 3,          // viewport en px CSS y densidad
  res: [1179, 2556], diag: 6.12,     // panel: resolución y diagonal en pulgadas
  body: [71.6, 147.6],               // cuerpo en mm: ancho, alto
  screenR: 55,                       // radio de las esquinas de la pantalla
  safe: { t: 59, b: 34 },            // áreas seguras en vertical
  cutout: { type: 'island', w: 125, h: 37, top: 11 },
  // ...
}
```

## Límites

- El motor sigue siendo Chromium. Los fallos propios de Safari en iOS no aparecen aquí; para eso hace falta un iPhone o un servicio de dispositivos reales.
- Las medidas de Android dependen del fabricante y de la configuración de pantalla del usuario. Las del catálogo son las de fábrica según fuentes públicas, y algunas no coinciden entre fuentes. En el Xiaomi 15, el Honor Magic7 Pro y el Huawei Pura 70 Pro el viewport es la resolución del panel dividida entre 3, porque el fabricante no lo publica. La isla de los iPhone 18 Pro es aproximada: Apple no publica su tamaño.
- La página no recibe `env(safe-area-inset-*)`: una extensión no puede fijar esos valores dentro de un `iframe`. La vista App deja la página dentro de la zona segura para compensarlo.
- Algunos sitios detectan que están dentro de un marco y se niegan a cargar (ciertos inicios de sesión y pasarelas de pago).
- Los eventos de puntero siguen diciendo `mouse`; lo táctil se simula con eventos `touch*`.
- No simula el modo oscuro del sistema ni una red lenta.
- En la vista de comparar, el servidor recibe el User-Agent del equipo principal; dentro de cada página `navigator.userAgent` sí es el de su equipo. Los clics en un enlace no se repiten en los demás equipos, solo el desplazamiento y la barra de direcciones.
- El video sale con el detalle que cabe en el monitor: una grabación de pestaña no trae más pixeles que los que el equipo ocupa en pantalla.

## Permisos

Al instalarla, el navegador avisa que puede leer y modificar datos en todos los sitios. Lo necesita para quitar las cabeceras y para inyectar los scripts, y solo actúa en la pestaña del simulador.

## Licencia

[MIT](LICENSE). Puedes usarlo, modificarlo y distribuirlo conservando el aviso de autoría.

## Créditos

Las piezas de terceros conservan su propia licencia:

- Tipografía [Geist](https://github.com/vercel/geist-font), licencia SIL Open Font (`fonts/OFL.txt`).
- [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) de Vanilagy, licencia MIT (`lib/mp4-muxer.LICENSE.txt`).
- [modern-screenshot](https://github.com/qq15725/modern-screenshot), licencia MIT (`lib/modern-screenshot.LICENSE.txt`).
- [gifenc](https://github.com/mattdesl/gifenc) de Matt DesLauriers, licencia MIT (`lib/gifenc.LICENSE.txt`).
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) de Kazuhiko Arase, licencia MIT (aviso dentro de `lib/qrcode.mjs`).
- [GSAP](https://gsap.com) de GreenSock, gratuito bajo su [licencia estándar](https://gsap.com/standard-license) (`lib/gsap.LICENSE.txt`).

Los nombres de los dispositivos son marcas de sus fabricantes y se usan solo para identificar cada modelo. Bolsillo no está afiliada a ninguno.
