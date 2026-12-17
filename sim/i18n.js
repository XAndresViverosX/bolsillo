// Bolsillo: idioma de la interfaz.
//
// La interfaz está escrita en español. En inglés, un traductor recorre el documento y cambia
// cada texto y cada atributo visible (title, aria-label, placeholder, alt) por su versión en
// inglés; un MutationObserver hace lo mismo con todo lo que se pinta después (avisos, listas,
// el panel de medidas). Así el resto del código no necesita saber en qué idioma está.

let lang = 'es';

export function autoLang() {
  const l = (navigator.language || 'es').toLowerCase();
  return l.startsWith('es') ? 'es' : 'en';
}
export function setLang(l) {
  lang = l === 'en' ? 'en' : 'es';
  document.documentElement.lang = lang;
}
export function getLang() {
  return lang;
}

// Textos exactos.
const EN = {
  'Atrás': 'Back',
  'Adelante': 'Forward',
  'Recargar': 'Reload',
  'Dirección de la página': 'Page address',
  'Escribe una dirección: localhost:3000, misitio.co': 'Type an address: localhost:3000, mysite.com',
  'Girar (R)': 'Rotate (R)',
  'Girar el dispositivo': 'Rotate the device',
  'Plegar o desplegar (F)': 'Fold or unfold (F)',
  'Plegar o desplegar': 'Fold or unfold',
  'Qué se ve dentro de la pantalla': 'What shows inside the screen',
  'La página dentro del navegador del equipo': 'The page inside the device browser',
  'Navegador': 'Browser',
  'Como una app instalada: sin barras del navegador y respetando las áreas seguras': 'Like an installed app: no browser bars, respecting the safe areas',
  'La página ocupa toda la pantalla, también detrás del recorte': 'The page fills the whole screen, even behind the cutout',
  'Completa': 'Full',
  'Teclado en pantalla (K)': 'On-screen keyboard (K)',
  'Teclado en pantalla': 'On-screen keyboard',
  'Áreas seguras (S)': 'Safe areas (S)',
  'Mostrar las áreas seguras': 'Show the safe areas',
  'Medidas del dispositivo (I)': 'Device measurements (I)',
  'Medidas del dispositivo': 'Device measurements',
  'Ajustes': 'Settings',
  'Demostración a pantalla completa (P)': 'Full-screen demo (P)',
  'Demostración a pantalla completa': 'Full-screen demo',
  'Demostración': 'Demo',
  'Grabar video': 'Record video',
  'Grabar': 'Record',
  'Capturar': 'Capture',
  'Opciones de captura': 'Capture options',
  'Salir del simulador y abrir la página normal': 'Leave the simulator and open the normal page',
  'Salir': 'Exit',
  'Copiar medidas': 'Copy measurements',
  'Las áreas seguras de Android cambian según el fabricante. Confirma en un equipo real antes de publicar.': 'Android safe areas vary by manufacturer. Check on a real device before shipping.',
  'Elegir dispositivo': 'Choose device',
  'Buscar dispositivo': 'Search devices',
  'Filtrar': 'Filter',
  'Todos': 'All',
  'Teléfonos': 'Phones',
  'Teléfono': 'Phone',
  'Crear dispositivo': 'Create device',
  'Capturar y anotar': 'Capture and annotate',
  'Anotar': 'Annotate',
  'iPhone SE (3.ª gen.)': 'iPhone SE (3rd gen)',
  'Equipo': 'Device',
  'Guardar con marco': 'Save with frame',
  'Guardar solo la pantalla': 'Save screen only',
  'Guardar la página completa': 'Save the full page',
  'Copiar con marco': 'Copy with frame',
  'Copiar solo la pantalla': 'Copy screen only',
  'Cerrar': 'Close',
  'Acabado': 'Finish',
  'Tamaño en pantalla': 'Size on screen',
  'Ajustar': 'Fit',
  'Fondo del simulador': 'Simulator background',
  'Oscuro': 'Dark',
  'Claro': 'Light',
  'Capturas': 'Screenshots',
  'Resolución': 'Resolution',
  'Fondo con marco': 'Background with frame',
  'Transparente': 'Transparent',
  'Blanco': 'White',
  'Gris claro': 'Light gray',
  'Gris': 'Gray',
  'Negro': 'Black',
  'Otro color': 'Other color',
  'Otro color de fondo': 'Other background color',
  'Con fondo, la captura lleva margen y sombra. También se usa en los videos.': 'With a background, the screenshot gets a margin and a shadow. Videos use it too.',
  'Anotar antes de guardar': 'Annotate before saving',
  'Abre el editor de flechas, recuadros y texto cada vez que capturas.': 'Opens the arrows, boxes and text editor every time you capture.',
  'Cuadros por segundo': 'Frames per second',
  'Calidad': 'Quality',
  'Calidad del video': 'Video quality',
  'Alta': 'High',
  'Máxima': 'Maximum',
  'Formato': 'Format',
  'Formato del video': 'Video format',
  'Tamaño': 'Size',
  'Tamaño del video': 'Video size',
  'Real': 'Actual',
  'El video sale con el detalle que cabe en tu pantalla. Para que salga más grande, graba en Demostración.': 'Videos carry the detail that fits on your screen. To make them bigger, record in Demo mode.',
  'Comportamiento': 'Behavior',
  'Usar el mouse como un dedo': 'Use the mouse as a finger',
  'Arrastrar desplaza con inercia y la página recibe eventos táctiles. Al cambiarlo se recarga.': 'Dragging scrolls with momentum and the page gets touch events. Changing it reloads the page.',
  'Abrir el teclado al tocar un campo': 'Open the keyboard when tapping a field',
  'Encoger las barras del navegador al bajar': 'Shrink the browser bars when scrolling down',
  'Como en el celular: la página gana alto al desplazarse.': 'Like on a phone: the page gains height as you scroll.',
  'Hora fija 9:41 en la barra de estado': 'Fixed 9:41 time in the status bar',
  'Animación de entrada': 'Intro animation',
  'El celular sale del bolsillo al abrir el simulador.': 'The phone pops out of the pocket when the simulator opens.',
  'Atajos': 'Shortcuts',
  'Girar': 'Rotate',
  'Dispositivos': 'Devices',
  'Vistas': 'Views',
  'Teclado': 'Keyboard',
  'Áreas seguras': 'Safe areas',
  'Medidas': 'Measurements',
  'Plegar': 'Fold',
  'Funcionan cuando el foco no está dentro de la página.': 'They work when the focus is not inside the page.',
  'Nombre': 'Name',
  'Ancho en px CSS': 'Width in CSS px',
  'Alto en px CSS': 'Height in CSS px',
  'Densidad': 'Density',
  'Radio de las esquinas': 'Corner radius',
  'Sistema': 'System',
  'Tipo': 'Type',
  'Recorte de la pantalla': 'Screen cutout',
  'Cámara en punto': 'Punch-hole camera',
  'Isla': 'Island',
  'Muesca': 'Notch',
  'Ninguno': 'None',
  'En el equipo real, las medidas salen de': 'On the real device, the values come from',
  'con la página en pantalla completa.': 'with the page in full screen.',
  'Cancelar': 'Cancel',
  'Equipo anterior': 'Previous device',
  'Equipo siguiente': 'Next device',
  'Detener': 'Stop',
  'Iniciando': 'Starting',
  'Tomando la captura': 'Taking the screenshot',
  'La página se agranda un momento para fotografiarla a más resolución.': 'The page grows for a moment so it can be captured at a higher resolution.',
  'Página simulada': 'Simulated page',
  'Buscar o escribir una dirección': 'Search or type an address',
  'Pestañas': 'Tabs',
  'Nueva pestaña': 'New tab',
  'Página de inicio': 'Home page',
  'Más': 'More',
  'Tamaño lógico': 'Logical size',
  'Diagonal': 'Diagonal',
  'Viewport': 'Viewport',
  'Barras': 'Bars',
  'Corte de Tailwind': 'Tailwind breakpoint',
  'Corte de Bootstrap': 'Bootstrap breakpoint',
  'Zona segura': 'Safe zone',
  'Arriba': 'Top',
  'Abajo': 'Bottom',
  'Izquierda': 'Left',
  'Derecha': 'Right',
  'Pantalla': 'Screen',
  'Medidas copiadas': 'Measurements copied',
  'No hay una página cargada a la cual volver.': 'There is no page loaded to go back to.',
  'Plegable': 'Foldable',
  'Favoritos': 'Favorites',
  'Creados por ti': 'Created by you',
  'Ningún dispositivo coincide. Prueba con otro nombre o quita el filtro.': 'No device matches. Try another name or clear the filter.',
  'Abre una página antes de capturar.': 'Open a page before capturing.',
  'La página no respondió. Recárgala e inténtalo de nuevo.': 'The page did not respond. Reload it and try again.',
  'Grabación cancelada antes de empezar.': 'Recording cancelled before it started.',
  'No se inició la grabación: el navegador necesita permiso para compartir esta pestaña.': 'Recording did not start: the browser needs permission to share this tab.',
  'Toca primero un campo de la página para escribir en él.': 'Tap a field on the page first to type in it.',
  'Sin nombre': 'Untitled',
  'Número': 'Number',
  'Flecha': 'Arrow',
  'Recuadro': 'Box',
  'Resaltar': 'Highlight',
  'Texto': 'Text',
  'Anotar la captura': 'Annotate the screenshot',
  'Deshacer': 'Undo',
  'Borrar todo': 'Clear all',
  'Descartar': 'Discard',
  'Copiar': 'Copy',
  'Guardar': 'Save',
  'Arrastra sobre la imagen para dibujar. Con Texto o Número, haz clic donde lo quieres.': 'Drag on the image to draw. With Text or Number, click where you want it.',
  'Escribe y pulsa Intro': 'Type and press Enter',
  'espacio': 'space',
  'intro': 'return',
  'Escribe una dirección en la barra de arriba': 'Type an address in the bar above',
  'Vertical': 'Portrait',
  'Horizontal': 'Landscape',
  'Bolsillo, el simulador': 'Bolsillo, the simulator',
  'Comparar equipos lado a lado (V)': 'Compare devices side by side (V)',
  'Comparar equipos lado a lado': 'Compare devices side by side',
  'Comparar': 'Compare',
  'Quitar de la comparación': 'Remove from comparison',
  'Agregar equipo': 'Add device',
  'El desplazamiento va sincronizado entre los equipos.': 'Scrolling is synced across the devices.',
  'Abrir en tu celular': 'Open on your phone',
  'Escanéalo con la cámara del celular.': 'Scan it with your phone camera.',
  'Copiar la dirección': 'Copy the address',
  'Dirección copiada': 'Address copied',
  'Abre una página primero.': 'Open a page first.',
  'Esta dirección es de tu computador: el celular no la abre. Usa la IP del computador en tu red, por ejemplo 192.168.1.20 con el mismo puerto.': 'This address only exists on your computer, so your phone cannot open it. Use your computer\'s IP on your network, for example 192.168.1.20 with the same port.',
  'Guías': 'Guides',
  'Reglas': 'Rulers',
  'Reglas en px CSS arriba y a la izquierda de la página.': 'CSS px rulers along the top and left of the page.',
  'Cuadrícula': 'Grid',
  'Una retícula encima de la página para revisar alineaciones.': 'A grid over the page to check alignment.',
  'Tamaño de la cuadrícula': 'Grid size',
  'No salen en las capturas ni en los videos.': 'They do not show up in screenshots or videos.',
  'Recordar el equipo por sitio': 'Remember the device per site',
  'Cada sitio abre con el último equipo y la orientación que usaste ahí.': 'Each site opens with the last device and orientation you used there.',
  'Grabar un GIF': 'Record a GIF',
  'El GIF sale a 15 cuadros por segundo y 400 px de ancho, hasta 30 segundos.': 'GIFs are 15 frames per second and 400 px wide, up to 30 seconds.',
  'El GIF llegó a 30 segundos. Se guarda hasta ahí.': 'The GIF reached 30 seconds. It is saved up to there.',
  'Guardando': 'Saving',
  'salió en blanco': 'it came out blank',
  'salió vacía': 'it came out empty',
  'salió distinta a la pantalla': 'it did not match the screen',
  'la página tardó demasiado': 'the page took too long',
  'Tomando la captura…': 'Taking the screenshot…',
  'Tomando la página completa…': 'Capturing the full page…',
  'Herramientas de desarrollo': 'Developer tools',
  'Inspeccionar elementos': 'Inspect elements',
  'Inspeccionar': 'Inspect',
  'Gotero de color': 'Color picker',
  'Gotero': 'Color picker',
  'Colores recientes': 'Recent colors',
  'Con el inspector, un clic copia los estilos del elemento. Esc lo apaga.': 'With the inspector on, a click copies the element styles. Esc turns it off.',
  'Inspector encendido: pasa el puntero por la página. Un clic copia los estilos.': 'Inspector on: hover over the page. A click copies the styles.',
  'Este navegador no trae el gotero de color.': 'This browser has no color picker.',
  'No se pudieron copiar los estilos': 'Could not copy the styles',
  'Cómo se toma': 'How it is taken',
  'En segundo plano': 'In the background',
  'Exacta': 'Exact',
  'Exacta: la página se agranda un momento y se fotografía tal cual se ve. Sale idéntica, incluido lo que dibuja con canvas o video.': 'Exact: the page grows for a moment and is captured as it looks. It comes out identical, including canvas and video.',
  'En segundo plano: la página se dibuja aparte, sin moverse en pantalla. Casi siempre sale igual; si algo no aparece (un video, un mapa), usa Exacta.': 'In the background: the page is drawn separately, without moving on screen. It almost always matches; if something is missing (a video, a map), use Exact.',
  'No se pudo en segundo plano. Se toma la captura exacta.': 'The background capture failed. Taking the exact one instead.',
};

// Textos con partes variables.
const PATTERNS = [
  [/^Página$/, 'Page'],
  [/^Vista al$/, 'View at'],
  [/^Página en vista (.+)$/, (m) => 'Page in ' + tr(m[1]) + ' view'],
  [/^(\d+) arriba, (\d+) abajo$/, '$1 top, $2 bottom'],
  [/^La pantalla sale de (.+)\.$/, 'The screen comes out at $1.'],
  [/^Captura copiada, (.+)$/, 'Screenshot copied, $1'],
  [/^Captura guardada, (.+)$/, 'Screenshot saved, $1'],
  [/^No se pudo guardar la captura: (.*)$/, 'Could not save the screenshot: $1'],
  [/^No se pudo capturar la página: (.*)$/, 'Could not capture the page: $1'],
  [/^No se pudo capturar: (.*)$/, 'Could not capture: $1'],
  [/^No se pudo guardar el video: (.*)$/, 'Could not save the video: $1'],
  [/^No se pudo grabar: (.*)$/, 'Could not record: $1'],
  [/^No se pudieron copiar las medidas: (.*)$/, 'Could not copy the measurements: $1'],
  [/^No se pudieron aplicar las reglas de red: (.*)$/, 'Could not apply the network rules: $1'],
  [/^No se pudo dibujar el marco$/, 'Could not draw the frame'],
  [/^Video guardado: (.+)$/, (m) => 'Video saved: ' + videoDesc(m[1])],
  [/^Dispositivo creado: (.+)$/, 'Device created: $1'],
  [/^Equipo recordado para (.+): (.+)$/, 'Remembered device for $1: $2'],
  [/^Color (#[0-9a-f]+) copiado$/, 'Color $1 copied'],
  [/^No se pudo en segundo plano \((.*)\)\. Se toma la captura exacta, y en este sitio se usará siempre\.$/, 'The background capture failed ($1). Taking the exact one, and this site will always use it.'],
  [/^Estilos de (.+) copiados$/, 'Styles of $1 copied'],
  [/^Quitar de favoritos: (.+)$/, 'Remove from favorites: $1'],
  [/^Agregar a favoritos: (.+)$/, 'Add to favorites: $1'],
  [/^Borrar (.+)$/, 'Delete $1'],
  [/^Detener (\d+:\d\d)$/, 'Stop $1'],
  [/^(.+), (\d{4})\. (Vertical|Horizontal)\.$/, (m) => `${m[1]}, ${m[2]}. ${tr(m[3])}.`],
  [/^Paso (\d+) de (\d+)$/, 'Step $1 of $2'],
  [/^(.+) abierto$/, '$1 open'],
  [/^(.+) cerrado$/, '$1 closed'],
  [/^Parte (\d+) de (\d+)$/, 'Part $1 of $2'],
  [/^Agregar a favoritos: iPhone SE \(3\.ª gen\.\)$/, 'Add to favorites: iPhone SE (3rd gen)'],
];

function videoDesc(s) {
  return s
    .replace(/\(ampliado desde/g, '(upscaled from')
    .replace(/cuadros saltados/g, 'dropped frames')
    .replace(/cuadros/g, 'frames')
    .replace(/No se pudo en MP4/g, 'MP4 failed')
    .replace(/recorte directo/g, 'direct crop')
    .replace(/composición/g, 'composited');
}

export function tr(text) {
  if (lang !== 'en' || !text) return text;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
  const core = m[2];
  if (!core) return text;
  let out = EN[core];
  if (out === undefined) {
    for (const [re, rep] of PATTERNS) {
      const hit = re.exec(core);
      if (!hit) continue;
      out = typeof rep === 'function' ? rep(hit) : core.replace(re, rep);
      break;
    }
  }
  return out === undefined ? text : m[1] + out + m[3];
}

const ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];

function translateAttrs(el) {
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (!v) continue;
    const next = tr(v);
    if (next !== v) el.setAttribute(a, next);
  }
}

function translateText(node) {
  const p = node.parentNode;
  if (p && (p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE')) return;
  const next = tr(node.nodeValue);
  if (next !== node.nodeValue) node.nodeValue = next;
}

function translateNode(node) {
  if (node.nodeType === 3) return translateText(node);
  if (node.nodeType !== 1) return;
  translateAttrs(node);
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === 3) translateText(n);
    else translateAttrs(n);
  }
}

export function startTranslator(root = document.body) {
  if (lang !== 'en') return;
  translateNode(root);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') translateNode(m.target);
      else if (m.type === 'attributes') {
        translateAttrs(m.target);
      } else m.addedNodes.forEach(translateNode);
    }
  }).observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
