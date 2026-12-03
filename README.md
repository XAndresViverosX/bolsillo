# Bolsillo

Extensión de navegador para ver cualquier página dentro de un celular o una tablet, con su marco, su barra de estado y su navegador, y sacar capturas y videos de ahí mismo. Funciona en Chrome y en los navegadores basados en Chromium (Opera, Edge, Brave).

![El simulador con un iPhone 16 y el panel de medidas abierto](docs/simulador.png)

Sirve para dos cosas: revisar cómo se comporta un sitio en pantallas pequeñas mientras se desarrolla, y producir material (capturas con marco, capturas anotadas, videos cortos) sin pasar por un editor.

## Qué trae

**Dispositivos**

- 27 equipos entre iPhone, iPad, Samsung Galaxy, Pixel, Xiaomi y OnePlus, con buscador, filtros y favoritos.
- El marco de cada uno se dibuja a partir de las medidas reales del cuerpo y del panel, no de una imagen, así que sale nítido a cualquier tamaño.
- Plegables con botón para pasar de la pantalla exterior a la interior.
- Formulario para crear dispositivos propios con sus medidas.
- Rotación y varios acabados por equipo.

![Lista de dispositivos](docs/dispositivos.png)

**Lo que se ve dentro de la pantalla**

- Tres vistas: *Navegador* (barra de estado, barra de direcciones y botones), *App* (como una web app instalada, respetando las áreas seguras) y *Completa* (la página ocupa todo, también detrás del recorte).
- Las barras del navegador se encogen al bajar y vuelven al subir, y el alto de la página cambia con ellas.
- La barra de estado toma el `theme-color` de la página.
- Capa de áreas seguras con sus medidas.
- Teclado en pantalla que escribe en el campo enfocado y marca las teclas que se oprimen en el teclado físico.

![Teclado en pantalla](docs/teclado.png)

**El mouse como un dedo**

- El cursor es un círculo del tamaño de una yema.
- Arrastrar desplaza la página con inercia; un toque deja una onda; dejar presionado dispara el menú contextual.
- La página recibe eventos táctiles y el User-Agent del dispositivo.

**Capturas y video**

- PNG con marco y fondo transparente, o solo la pantalla, a 1x, 2x o 3x.
- Página completa de arriba abajo.
- Fondo y sombra opcionales.
- Editor de anotaciones: flechas, recuadros, resaltados, texto y números.
- Video MP4 (H.264) recortado al equipo, en dos modos: fluido, a 30 o 60 fps, y nítido, que dibuja la página al doble de densidad a cambio de menos cuadros.

<img src="docs/captura.png" alt="Captura con marco, fondo y sombra" width="300">

![Editor de anotaciones](docs/anotaciones.png)

**Demostración**

Un botón pone el simulador en pantalla completa, quita todos los controles y agranda el equipo. Solo queda un selector para cambiar de dispositivo, que se esconde solo; también sirven las flechas del teclado. Pensado para mostrarle un sitio a un cliente sin que se vea la herramienta.

**Medidas**

Un panel lateral muestra el tamaño lógico, la resolución, la densidad, el viewport real de la página en cada vista, las áreas seguras, el corte de Tailwind y de Bootstrap que aplica, y el User-Agent. Todo se copia con un botón.

![Vista App con las áreas seguras marcadas](docs/areas-seguras.png)

## Instalar

No está publicada en la tienda de extensiones. Se carga desde la carpeta:

1. Descarga el repositorio (botón **Code**, luego **Download ZIP**) y descomprímelo en una carpeta que no vayas a mover.
2. Abre `chrome://extensions` (en Opera, `opera://extensions`) y activa el **modo de desarrollador**.
3. Pulsa **Cargar extensión sin empaquetar** y elige la carpeta que contiene `manifest.json`.

Para actualizar, reemplaza los archivos de esa carpeta y pulsa el botón de recargar de la extensión.

## Usar

Ve a la pestaña que quieres probar y haz clic en el ícono de Bolsillo. La página se abre en una pestaña nueva dentro del dispositivo. También puedes escribir la dirección en la barra del simulador; sirve `localhost`.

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

![iPad Air apaisado](docs/tablet.png)

## Cómo funciona

La extensión abre una página propia y carga el sitio en un `iframe` del tamaño del dispositivo. Para que eso sea posible hace tres cosas, todas limitadas a la pestaña del simulador:

- Quita de la respuesta las cabeceras `X-Frame-Options` y `Content-Security-Policy`, que impiden mostrar una página dentro de un marco (`declarativeNetRequest`, reglas de sesión por pestaña).
- Envía el User-Agent del dispositivo y lo expone también en `navigator`.
- Inyecta dos scripts en la página simulada: uno convierte el mouse en toques y desplazamiento, el otro avisa al simulador del color de la página, el foco de los campos y el desplazamiento.

Las capturas a 2x y 3x se hacen agrandando la página un momento y fotografiándola por partes con `captureVisibleTab`. El video tiene dos caminos. El modo fluido usa `getDisplayMedia` con recorte por región: llega a 60 fps, pero una captura de pestaña nunca trae más pixeles que los que el equipo ocupa en el monitor. El modo nítido usa `chrome.debugger`: sube la densidad de la pestaña con `Emulation.setDeviceMetricsOverride` y toma fotos de la zona del equipo con `Page.captureScreenshot`, una tras otra. Sale con el doble de detalle y menos cuadros por segundo (entre 10 y 30, según el computador). En los dos, WebCodecs codifica en H.264 y [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) escribe el archivo.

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
- Las medidas de Android dependen del fabricante y de la configuración de pantalla del usuario. Las del catálogo son las de fábrica según fuentes públicas, y algunas no coinciden entre fuentes. La isla de los iPhone 18 Pro es aproximada: Apple no publica su tamaño.
- La página no recibe `env(safe-area-inset-*)`: una extensión no puede fijar esos valores dentro de un `iframe`. La vista App deja la página dentro de la zona segura para compensarlo.
- Algunos sitios detectan que están dentro de un marco y se niegan a cargar (ciertos inicios de sesión y pasarelas de pago).
- Los eventos de puntero siguen diciendo `mouse`; lo táctil se simula con eventos `touch*`.
- No simula el modo oscuro del sistema ni una red lenta.
- El video nítido no llega a 60 fps y, mientras graba, la página puede perder algún toque o arrastre. El cursor del sistema no sale en él: Bolsillo dibuja el dedo encima.

## Permisos

Al instalarla, el navegador avisa que puede leer y modificar datos en todos los sitios. Lo necesita para quitar las cabeceras y para inyectar los scripts, y solo actúa en la pestaña del simulador.

El permiso `debugger` se usa únicamente para el video nítido, y solo sobre la pestaña del simulador. Mientras graba, el navegador muestra una barra avisando que Bolsillo está depurando esa pestaña; se quita al detener.

## Licencia

[MIT](LICENSE). Puedes usarlo, modificarlo y distribuirlo conservando el aviso de autoría.

## Créditos

Las piezas de terceros conservan su propia licencia:

- Tipografía [Geist](https://github.com/vercel/geist-font), licencia SIL Open Font (`fonts/OFL.txt`).
- [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) de Vanilagy, licencia MIT (`lib/mp4-muxer.LICENSE.txt`).

Los nombres de los dispositivos son marcas de sus fabricantes y se usan solo para identificar cada modelo. Bolsillo no está afiliada a ninguno.
