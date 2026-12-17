// Catálogo de dispositivos de Bolsillo.
//
// vw / vh   viewport en pixeles CSS, en vertical
// dpr       densidad de pixeles (pixeles físicos por pixel CSS)
// res       resolución física del panel [ancho, alto]
// diag      diagonal del panel en pulgadas (rectángulo completo)
// body      cuerpo del equipo en milímetros [ancho, alto]
// screenR   radio de las esquinas de la pantalla, en pixeles CSS
// band      grosor visible del marco metálico visto de frente, en mm
// chin      milímetros que la pantalla está corrida hacia arriba (mentón más grueso)
// safe      áreas seguras en vertical, en pixeles CSS: t arriba (barra de estado), b abajo (indicador de inicio).
//           En iPhone son las de iOS; en Android dependen de la capa del fabricante y son aproximadas.
//
// El marco se dibuja a partir de body + diag + res, así que las proporciones
// del bisel salen de las medidas reales y no de una imagen.

const UA = {
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
  ipadMobile:
    'Mozilla/5.0 (iPad; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
  // iPadOS pide la versión de escritorio por defecto en los iPad grandes.
  ipadDesktop:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
  androidPhone: (v) =>
    `Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${v}.0.0.0 Mobile Safari/537.36`,
  androidTablet: (v) =>
    `Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${v}.0.0.0 Safari/537.36`,
};

export function userAgentFor(device, chromeMajor) {
  switch (device.ua) {
    case 'iphone':
      return { ua: UA.iphone, platform: 'iPhone', vendor: 'Apple Computer, Inc.', mobile: true };
    case 'ipadMobile':
      return { ua: UA.ipadMobile, platform: 'iPad', vendor: 'Apple Computer, Inc.', mobile: true };
    case 'ipadDesktop':
      return { ua: UA.ipadDesktop, platform: 'MacIntel', vendor: 'Apple Computer, Inc.', mobile: false };
    case 'androidTablet':
      return { ua: UA.androidTablet(chromeMajor), platform: 'Linux armv81', vendor: 'Google Inc.', mobile: false };
    default:
      return { ua: UA.androidPhone(chromeMajor), platform: 'Linux armv81', vendor: 'Google Inc.', mobile: true };
  }
}

const ISLAND_17 = { type: 'island', w: 125, h: 37, top: 14 };
const ISLAND_15 = { type: 'island', w: 125, h: 37, top: 11 };
// Apple redujo la isla en los 18 Pro pero no publica la medida; este tamaño es aproximado.
const ISLAND_18 = { type: 'island', w: 88, h: 34, top: 14 };

export const DEVICES = [
  // ------------------------------------------------------------- iPhone
  {
    id: 'iphone-18-pro-max', safe: { t: 62, b: 34 }, name: 'iPhone 18 Pro Max', brand: 'Apple', os: 'ios', type: 'phone', year: 2026,
    vw: 440, vh: 956, dpr: 3, res: [1320, 2868], diag: 6.86, body: [78.0, 163.4],
    screenR: 62, band: 1.2, cutout: ISLAND_18, buttons: 'iphone', ua: 'iphone', model: 'iPhone',
    finishes: [
      { name: 'Negro', hex: '#2b2c2e' }, { name: 'Plata', hex: '#e2e3e4' },
      { name: 'Glaciar', hex: '#c7d5e1' }, { name: 'Borgoña', hex: '#5b2230' },
    ],
  },
  {
    id: 'iphone-18-pro', safe: { t: 62, b: 34 }, name: 'iPhone 18 Pro', brand: 'Apple', os: 'ios', type: 'phone', year: 2026,
    vw: 402, vh: 874, dpr: 3, res: [1206, 2622], diag: 6.27, body: [71.9, 150.0],
    screenR: 62, band: 1.2, cutout: ISLAND_18, buttons: 'iphone', ua: 'iphone', model: 'iPhone',
    finishes: [
      { name: 'Negro', hex: '#2b2c2e' }, { name: 'Plata', hex: '#e2e3e4' },
      { name: 'Glaciar', hex: '#c7d5e1' }, { name: 'Borgoña', hex: '#5b2230' },
    ],
  },
  {
    id: 'iphone-17', safe: { t: 62, b: 34 }, name: 'iPhone 17', brand: 'Apple', os: 'ios', type: 'phone', year: 2025,
    vw: 402, vh: 874, dpr: 3, res: [1206, 2622], diag: 6.27, body: [71.5, 149.6],
    screenR: 62, band: 1.1, cutout: ISLAND_17, buttons: 'iphone', ua: 'iphone', model: 'iPhone',
    finishes: [
      { name: 'Negro', hex: '#353839' }, { name: 'Blanco', hex: '#f3f3ef' },
      { name: 'Azul neblina', hex: '#a9bfdc' }, { name: 'Salvia', hex: '#a9b5a0' },
      { name: 'Lavanda', hex: '#d8cbe8' },
    ],
  },
  {
    id: 'iphone-air', safe: { t: 62, b: 34 }, name: 'iPhone Air', brand: 'Apple', os: 'ios', type: 'phone', year: 2025,
    vw: 420, vh: 912, dpr: 3, res: [1260, 2736], diag: 6.55, body: [74.7, 156.2],
    screenR: 62, band: 1.1, cutout: ISLAND_17, buttons: 'iphone', ua: 'iphone', model: 'iPhone',
    finishes: [
      { name: 'Negro espacial', hex: '#232425' }, { name: 'Blanco nube', hex: '#f1f1ef' },
      { name: 'Oro claro', hex: '#efe5d1' }, { name: 'Azul cielo', hex: '#d9e7f3' },
    ],
  },
  {
    id: 'iphone-16', safe: { t: 59, b: 34 }, name: 'iPhone 16', brand: 'Apple', os: 'ios', type: 'phone', year: 2024,
    vw: 393, vh: 852, dpr: 3, res: [1179, 2556], diag: 6.12, body: [71.6, 147.6],
    screenR: 55, band: 1.25, cutout: ISLAND_15, buttons: 'iphone', ua: 'iphone', model: 'iPhone',
    finishes: [
      { name: 'Negro', hex: '#3b3f41' }, { name: 'Blanco', hex: '#f6f6f4' },
      { name: 'Rosa', hex: '#f0a8d6' }, { name: 'Verde azulado', hex: '#acd2cf' },
      { name: 'Ultramar', hex: '#97a9f2' },
    ],
  },
  {
    id: 'iphone-15', safe: { t: 59, b: 34 }, name: 'iPhone 15', brand: 'Apple', os: 'ios', type: 'phone', year: 2023,
    vw: 393, vh: 852, dpr: 3, res: [1179, 2556], diag: 6.12, body: [71.6, 147.6],
    screenR: 55, band: 1.25, cutout: ISLAND_15, buttons: 'iphoneClassic', ua: 'iphone', model: 'iPhone',
    finishes: [
      { name: 'Negro', hex: '#35393b' }, { name: 'Azul', hex: '#d3dbdf' },
      { name: 'Verde', hex: '#c9d3c4' }, { name: 'Amarillo', hex: '#ece5c7' },
      { name: 'Rosa', hex: '#e2c7c9' },
    ],
  },
  {
    id: 'iphone-16e', safe: { t: 47, b: 34 }, name: 'iPhone 16e', brand: 'Apple', os: 'ios', type: 'phone', year: 2025,
    vw: 390, vh: 844, dpr: 3, res: [1170, 2532], diag: 6.06, body: [71.5, 146.7],
    screenR: 47.33, band: 1.25, cutout: { type: 'notch', w: 160, h: 32 }, buttons: 'iphoneClassic', ua: 'iphone', model: 'iPhone',
    finishes: [{ name: 'Negro', hex: '#2a2b2d' }, { name: 'Blanco', hex: '#f3f3f1' }],
  },
  {
    id: 'iphone-17-pro-max', safe: { t: 62, b: 34 }, name: 'iPhone 17 Pro Max', brand: 'Apple', os: 'ios', type: 'phone', year: 2025,
    vw: 440, vh: 956, dpr: 3, res: [1320, 2868], diag: 6.86, body: [78.0, 163.4],
    screenR: 62, band: 1.2, cutout: ISLAND_17, buttons: 'iphone', ua: 'iphone', model: 'iPhone',
    finishes: [
      { name: 'Naranja cósmico', hex: '#e2783f' }, { name: 'Azul profundo', hex: '#2f3b55' }, { name: 'Plata', hex: '#e2e3e4' },
    ],
  },
  {
    id: 'iphone-13-mini', safe: { t: 50, b: 34 }, name: 'iPhone 13 mini', brand: 'Apple', os: 'ios', type: 'phone', year: 2021,
    vw: 375, vh: 812, dpr: 3, res: [1080, 2340], diag: 5.42, body: [64.2, 131.5],
    screenR: 44, band: 1.2, cutout: { type: 'notch', w: 150, h: 30 }, buttons: 'iphoneClassic', ua: 'iphone', model: 'iPhone',
    finishes: [
      { name: 'Medianoche', hex: '#232a31' }, { name: 'Blanco estrella', hex: '#f7f3ee' },
      { name: 'Azul', hex: '#3f6a8c' }, { name: 'Rosa', hex: '#f6dcd8' },
    ],
  },
  {
    id: 'iphone-se-3', safe: { t: 20, b: 0 }, name: 'iPhone SE (3.ª gen.)', brand: 'Apple', os: 'ios', type: 'phone', year: 2022,
    vw: 375, vh: 667, dpr: 2, res: [750, 1334], diag: 4.7, body: [67.3, 138.4],
    screenR: 0, bodyR: 58, band: 0.9, cutout: { type: 'none' }, home: true, buttons: 'iphoneSE', ua: 'iphone', model: 'iPhone',
    finishes: [
      { name: 'Medianoche', hex: '#232a31' }, { name: 'Blanco estrella', hex: '#f7f3ee' },
      { name: 'Rojo', hex: '#b8141f' },
    ],
  },

  // ------------------------------------------------------------- Android
  {
    id: 'galaxy-s26-ultra', safe: { t: 36, b: 24 }, name: 'Galaxy S26 Ultra', brand: 'Samsung', os: 'android', type: 'phone', year: 2026,
    vw: 412, vh: 891, dpr: 3.5, res: [1440, 3120], diag: 6.9, body: [78.1, 163.6],
    screenR: 28, band: 0.9, cutout: { type: 'punch', d: 17, cy: 22 }, buttons: 'galaxy', ua: 'androidPhone', model: 'SM-S948B',
    finishes: [
      { name: 'Negro', hex: '#2d2e31' }, { name: 'Blanco', hex: '#e9e9e7' },
      { name: 'Azul cielo', hex: '#b9cfe6' }, { name: 'Violeta cobalto', hex: '#5a55a8' },
    ],
  },
  {
    id: 'galaxy-s26', safe: { t: 36, b: 24 }, name: 'Galaxy S26', brand: 'Samsung', os: 'android', type: 'phone', year: 2026,
    vw: 360, vh: 780, dpr: 3, res: [1080, 2340], diag: 6.3, body: [71.7, 149.6],
    screenR: 36, band: 1.1, cutout: { type: 'punch', d: 17, cy: 22 }, buttons: 'galaxy', ua: 'androidPhone', model: 'SM-S942B',
    finishes: [
      { name: 'Negro', hex: '#2d2e31' }, { name: 'Blanco', hex: '#e9e9e7' },
      { name: 'Azul cielo', hex: '#b9cfe6' }, { name: 'Violeta cobalto', hex: '#5a55a8' },
    ],
  },
  {
    id: 'galaxy-s25-ultra', safe: { t: 36, b: 24 }, name: 'Galaxy S25 Ultra', brand: 'Samsung', os: 'android', type: 'phone', year: 2025,
    vw: 412, vh: 891, dpr: 3.5, res: [1440, 3120], diag: 6.9, body: [77.6, 162.8],
    screenR: 15, band: 0.9, cutout: { type: 'punch', d: 17, cy: 22 }, buttons: 'galaxy', ua: 'androidPhone', model: 'SM-S938B',
    finishes: [
      { name: 'Titanio azul plata', hex: '#a6b0c1' }, { name: 'Titanio negro', hex: '#3a3a3c' },
      { name: 'Titanio gris', hex: '#8e8d8a' }, { name: 'Titanio blanco plata', hex: '#e4e4e2' },
    ],
  },
  {
    id: 'galaxy-s25', safe: { t: 36, b: 24 }, name: 'Galaxy S25', brand: 'Samsung', os: 'android', type: 'phone', year: 2025,
    vw: 360, vh: 780, dpr: 3, res: [1080, 2340], diag: 6.2, body: [70.5, 146.9],
    screenR: 34, band: 1.1, cutout: { type: 'punch', d: 17, cy: 22 }, buttons: 'galaxy', ua: 'androidPhone', model: 'SM-S931B',
    finishes: [
      { name: 'Azul marino', hex: '#2f3a56' }, { name: 'Azul hielo', hex: '#cddeec' },
      { name: 'Menta', hex: '#cde6da' }, { name: 'Plata sombra', hex: '#c8c8ca' },
    ],
  },
  {
    id: 'galaxy-a56', safe: { t: 40, b: 24 }, name: 'Galaxy A56', brand: 'Samsung', os: 'android', type: 'phone', year: 2025,
    vw: 412, vh: 891, dpr: 2.625, res: [1080, 2340], diag: 6.7, body: [77.5, 162.2],
    screenR: 32, band: 1.3, cutout: { type: 'punch', d: 20, cy: 27 }, buttons: 'galaxy', ua: 'androidPhone', model: 'SM-A566B',
    finishes: [
      { name: 'Grafito', hex: '#3a3b3d' }, { name: 'Gris claro', hex: '#d7d8da' },
      { name: 'Oliva', hex: '#6f7560' }, { name: 'Rosa', hex: '#efd5da' },
    ],
  },
  {
    id: 'pixel-10', safe: { t: 48, b: 24 }, name: 'Pixel 10', brand: 'Google', os: 'android', type: 'phone', year: 2025,
    vw: 412, vh: 923, dpr: 2.625, res: [1080, 2424], diag: 6.3, body: [72.0, 152.8],
    screenR: 48, band: 1.5, cutout: { type: 'punch', d: 23, cy: 30 }, buttons: 'pixel', ua: 'androidPhone', model: 'Pixel 10',
    finishes: [
      { name: 'Obsidiana', hex: '#2b2c2e' }, { name: 'Escarcha', hex: '#cbd4e4' },
      { name: 'Limoncillo', hex: '#dde1a4' }, { name: 'Índigo', hex: '#5567c9' },
    ],
  },
  {
    id: 'pixel-10-pro-xl', safe: { t: 47, b: 24 }, name: 'Pixel 10 Pro XL', brand: 'Google', os: 'android', type: 'phone', year: 2025,
    vw: 414, vh: 921, dpr: 3.25, res: [1344, 2992], diag: 6.8, body: [76.6, 162.8],
    screenR: 46, band: 1.3, cutout: { type: 'punch', d: 23, cy: 29 }, buttons: 'pixel', ua: 'androidPhone', model: 'Pixel 10 Pro XL',
    finishes: [
      { name: 'Obsidiana', hex: '#2b2c2e' }, { name: 'Porcelana', hex: '#eae6dd' },
      { name: 'Piedra lunar', hex: '#99a2ac' }, { name: 'Jade', hex: '#b7cbb3' },
    ],
  },
  {
    id: 'redmi-note-14', safe: { t: 38, b: 24 }, name: 'Redmi Note 14', brand: 'Xiaomi', os: 'android', type: 'phone', year: 2025,
    vw: 393, vh: 873, dpr: 2.75, res: [1080, 2400], diag: 6.67, body: [76.6, 163.3],
    screenR: 28, band: 1.4, chin: 0.9, cutout: { type: 'punch', d: 19, cy: 25 }, buttons: 'redmi', ua: 'androidPhone', model: '24117RN76L',
    finishes: [
      { name: 'Negro medianoche', hex: '#26272b' }, { name: 'Morado niebla', hex: '#c6bde4' },
      { name: 'Verde lima', hex: '#c6d99e' }, { name: 'Azul océano', hex: '#6fa3d8' },
    ],
  },

  {
    id: 'galaxy-z-fold7', safe: { t: 36, b: 24 }, name: 'Galaxy Z Fold7', brand: 'Samsung', os: 'android', type: 'phone', year: 2025,
    foldable: true, pair: 'galaxy-z-fold7-open',
    vw: 360, vh: 840, dpr: 3, res: [1080, 2520], diag: 6.5, body: [72.8, 158.4],
    screenR: 30, band: 1.2, cutout: { type: 'punch', d: 17, cy: 22 }, buttons: 'galaxy', ua: 'androidPhone', model: 'SM-F966B',
    finishes: [
      { name: 'Azul sombra', hex: '#2c3a5c' }, { name: 'Plata sombra', hex: '#c8c8ca' }, { name: 'Negro azabache', hex: '#232427' },
    ],
  },
  {
    // La pantalla interior del mismo equipo. No sale en la lista: se llega con el botón de desplegar.
    id: 'galaxy-z-fold7-open', safe: { t: 32, b: 24 }, name: 'Galaxy Z Fold7 abierto', brand: 'Samsung', os: 'android', type: 'phone', year: 2025,
    hidden: true, foldable: true, pair: 'galaxy-z-fold7', crease: { axis: 'y', k: 1 },
    vw: 750, vh: 832, dpr: 2.625, res: [1968, 2184], diag: 8.0, body: [143.2, 158.4],
    screenR: 22, band: 1.2, cutout: { type: 'punch', d: 14, cy: 19, fx: 0.87 }, buttons: 'galaxy', ua: 'androidPhone', model: 'SM-F966B',
    finishes: [
      { name: 'Azul sombra', hex: '#2c3a5c' }, { name: 'Plata sombra', hex: '#c8c8ca' }, { name: 'Negro azabache', hex: '#232427' },
    ],
  },
  {
    id: 'galaxy-z-flip7', safe: { t: 36, b: 24 }, name: 'Galaxy Z Flip7', brand: 'Samsung', os: 'android', type: 'phone', year: 2025,
    foldable: true, pair: 'galaxy-z-flip7-cover', flip: true, crease: { axis: 'x', k: 1 },
    vw: 360, vh: 840, dpr: 3, res: [1080, 2520], diag: 6.9, body: [75.2, 166.7],
    screenR: 34, band: 1.2, cutout: { type: 'punch', d: 17, cy: 22 }, buttons: 'galaxy', ua: 'androidPhone', model: 'SM-F766B',
    finishes: [
      { name: 'Azul sombra', hex: '#2c3a5c' }, { name: 'Negro azabache', hex: '#232427' }, { name: 'Rojo coral', hex: '#e8604f' },
    ],
  },
  {
    // Pantalla exterior del Flip7 (FlexWindow), con el equipo cerrado. Se llega con el botón de plegar.
    id: 'galaxy-z-flip7-cover', safe: { t: 28, b: 16 }, name: 'Galaxy Z Flip7 cerrado', brand: 'Samsung', os: 'android', type: 'phone', year: 2025,
    hidden: true, foldable: true, pair: 'galaxy-z-flip7', flip: true,
    vw: 361, vh: 399, dpr: 2.625, res: [948, 1048], diag: 4.1, body: [75.2, 85.5],
    screenR: 34, band: 1.2, cutout: { type: 'none' }, buttons: 'galaxy', ua: 'androidPhone', model: 'SM-F766B',
    finishes: [
      { name: 'Azul sombra', hex: '#2c3a5c' }, { name: 'Negro azabache', hex: '#232427' }, { name: 'Rojo coral', hex: '#e8604f' },
    ],
  },
  {
    // Pantalla exterior; la interior (8") se abre con el botón de desplegar.
    id: 'pixel-10-pro-fold', safe: { t: 44, b: 24 }, name: 'Pixel 10 Pro Fold', brand: 'Google', os: 'android', type: 'phone', year: 2025,
    foldable: true, pair: 'pixel-10-pro-fold-open',
    vw: 411, vh: 900, dpr: 2.625, res: [1080, 2364], diag: 6.4, body: [76.3, 155.2],
    screenR: 40, band: 1.5, cutout: { type: 'punch', d: 20, cy: 26 }, buttons: 'pixel', ua: 'androidPhone', model: 'Pixel 10 Pro Fold',
    finishes: [{ name: 'Piedra lunar', hex: '#7d8590' }, { name: 'Jade', hex: '#c9dccb' }],
  },
  {
    id: 'pixel-10-pro-fold-open', safe: { t: 40, b: 24 }, name: 'Pixel 10 Pro Fold abierto', brand: 'Google', os: 'android', type: 'phone', year: 2025,
    hidden: true, foldable: true, pair: 'pixel-10-pro-fold', crease: { axis: 'y', k: 0.8 },
    vw: 791, vh: 820, dpr: 2.625, res: [2076, 2152], diag: 8.0, body: [150.4, 155.2],
    screenR: 26, band: 1.5, cutout: { type: 'punch', d: 16, cy: 22, fx: 0.82 }, buttons: 'pixel', ua: 'androidPhone', model: 'Pixel 10 Pro Fold',
    finishes: [{ name: 'Piedra lunar', hex: '#7d8590' }, { name: 'Jade', hex: '#c9dccb' }],
  },
  {
    // iPhone Duo (2026): formato pasaporte. Cerrado, pantalla de 5,4"; abierto, 7,6" más ancha que alta.
    id: 'iphone-duo', safe: { t: 54, b: 30 }, name: 'iPhone Duo', brand: 'Apple', os: 'ios', type: 'phone', year: 2026,
    foldable: true, pair: 'iphone-duo-open',
    vw: 466, vh: 678, dpr: 3, res: [1398, 2034], diag: 5.4, body: [84.1, 117.8],
    screenR: 46, band: 1.2, cutout: ISLAND_15, buttons: 'iphoneDuo', ua: 'iphone', model: 'iPhone',
    finishes: [{ name: 'Cielo nocturno', hex: '#2e3138' }, { name: 'Blanco estelar', hex: '#ece9e2' }],
  },
  {
    // Por dentro no hay isla: la cámara está bajo la pantalla. El pliegue casi no se ve.
    id: 'iphone-duo-open', safe: { t: 32, b: 22 }, name: 'iPhone Duo abierto', brand: 'Apple', os: 'ios', type: 'phone', year: 2026,
    hidden: true, foldable: true, pair: 'iphone-duo', crease: { axis: 'y', k: 0.45 },
    vw: 890, vh: 626, dpr: 3, res: [2670, 1878], diag: 7.6, body: [164.6, 117.8],
    screenR: 30, band: 1.2, cutout: { type: 'none' }, buttons: 'iphoneDuo', ua: 'iphone', model: 'iPhone',
    finishes: [{ name: 'Cielo nocturno', hex: '#2e3138' }, { name: 'Blanco estelar', hex: '#ece9e2' }],
  },
  {
    // Dos pantallas separadas por la bisagra: abierto, la página pasa por debajo de la bisagra.
    id: 'surface-duo-2', safe: { t: 26, b: 18 }, name: 'Surface Duo 2', brand: 'Microsoft', os: 'android', type: 'phone', year: 2021,
    foldable: true, pair: 'surface-duo-2-open',
    vw: 538, vh: 757, dpr: 2.5, res: [1344, 1892], diag: 5.8, body: [92.1, 145.2],
    screenR: 4, band: 1.6, cutout: { type: 'none' }, buttons: 'galaxy', ua: 'androidPhone', model: 'Surface Duo 2',
    finishes: [{ name: 'Glaciar', hex: '#e9ecef' }, { name: 'Obsidiana', hex: '#2a2c30' }],
  },
  {
    id: 'surface-duo-2-open', safe: { t: 26, b: 18 }, name: 'Surface Duo 2 abierto', brand: 'Microsoft', os: 'android', type: 'phone', year: 2021,
    hidden: true, foldable: true, pair: 'surface-duo-2', hinge: 28,
    vw: 1104, vh: 757, dpr: 2.5, res: [2688, 1892], diag: 8.3, body: [184.5, 145.2],
    screenR: 4, band: 1.6, cutout: { type: 'none' }, buttons: 'galaxy', ua: 'androidPhone', model: 'Surface Duo 2',
    finishes: [{ name: 'Glaciar', hex: '#e9ecef' }, { name: 'Obsidiana', hex: '#2a2c30' }],
  },
  {
    id: 'oneplus-13', safe: { t: 38, b: 24 }, name: 'OnePlus 13', brand: 'OnePlus', os: 'android', type: 'phone', year: 2025,
    vw: 412, vh: 905, dpr: 3.5, res: [1440, 3168], diag: 6.82, body: [76.5, 162.9],
    screenR: 40, band: 1.2, cutout: { type: 'punch', d: 17, cy: 23 }, buttons: 'galaxy', ua: 'androidPhone', model: 'CPH2653',
    finishes: [
      { name: 'Eclipse negro', hex: '#26272a' }, { name: 'Amanecer ártico', hex: '#e9e7e2' }, { name: 'Océano medianoche', hex: '#27405e' },
    ],
  },
  // En estos tres el viewport es la resolución del panel entre 3: los fabricantes no lo publican
  // y cambia con el tamaño de pantalla que elija el usuario en los ajustes.
  {
    id: 'xiaomi-15', safe: { t: 38, b: 24 }, name: 'Xiaomi 15', brand: 'Xiaomi', os: 'android', type: 'phone', year: 2025,
    vw: 400, vh: 890, dpr: 3, res: [1200, 2670], diag: 6.36, body: [71.2, 152.3],
    screenR: 44, band: 1.2, cutout: { type: 'punch', d: 17, cy: 24 }, buttons: 'redmi', ua: 'androidPhone', model: '24129PN74G',
    finishes: [
      { name: 'Negro', hex: '#232427' }, { name: 'Blanco', hex: '#eceae6' },
      { name: 'Verde', hex: '#b9cdb4' }, { name: 'Plata líquida', hex: '#c9ccd1' },
    ],
  },
  {
    // El recorte es una píldora con la cámara y el sensor de profundidad; su tamaño es aproximado.
    id: 'honor-magic7-pro', safe: { t: 40, b: 24 }, name: 'Honor Magic7 Pro', brand: 'Honor', os: 'android', type: 'phone', year: 2025,
    vw: 427, vh: 933, dpr: 3, res: [1280, 2800], diag: 6.8, body: [77.1, 162.7],
    screenR: 46, band: 1.2, cutout: { type: 'island', w: 76, h: 28, top: 12 }, buttons: 'galaxy', ua: 'androidPhone', model: 'PTP-N49',
    finishes: [
      { name: 'Gris sombra lunar', hex: '#8f9197' }, { name: 'Azul brisa', hex: '#a9c4dc' }, { name: 'Negro', hex: '#222326' },
    ],
  },
  {
    id: 'huawei-pura-70-pro', safe: { t: 38, b: 24 }, name: 'Huawei Pura 70 Pro', brand: 'Huawei', os: 'android', type: 'phone', year: 2024,
    vw: 420, vh: 948, dpr: 3, res: [1260, 2844], diag: 6.8, body: [75.1, 162.6],
    screenR: 44, band: 1.2, cutout: { type: 'punch', d: 18, cy: 25 }, buttons: 'galaxy', ua: 'androidPhone', model: 'HBN-LX9',
    finishes: [
      { name: 'Negro', hex: '#232427' }, { name: 'Blanco', hex: '#ecebe7' }, { name: 'Morado', hex: '#c8bfe0' },
    ],
  },

  // ------------------------------------------------------------- Tablets
  {
    id: 'ipad-pro-13', safe: { t: 24, b: 20 }, name: 'iPad Pro 13″', brand: 'Apple', os: 'ipados', type: 'tablet', year: 2025,
    vw: 1032, vh: 1376, dpr: 2, res: [2064, 2752], diag: 13.04, body: [215.5, 281.6],
    screenR: 18, band: 0.7, cutout: { type: 'none' }, cam: 'right', buttons: 'ipad', ua: 'ipadDesktop', model: 'iPad',
    finishes: [{ name: 'Negro espacial', hex: '#2e2e30' }, { name: 'Plata', hex: '#e1e2e4' }],
  },
  {
    id: 'ipad-pro-11', safe: { t: 24, b: 20 }, name: 'iPad Pro 11″', brand: 'Apple', os: 'ipados', type: 'tablet', year: 2025,
    vw: 834, vh: 1210, dpr: 2, res: [1668, 2420], diag: 11.13, body: [177.5, 249.7],
    screenR: 18, band: 0.7, cutout: { type: 'none' }, cam: 'right', buttons: 'ipad', ua: 'ipadDesktop', model: 'iPad',
    finishes: [{ name: 'Negro espacial', hex: '#2e2e30' }, { name: 'Plata', hex: '#e1e2e4' }],
  },
  {
    id: 'ipad-air-11', safe: { t: 24, b: 20 }, name: 'iPad Air 11″', brand: 'Apple', os: 'ipados', type: 'tablet', year: 2025,
    vw: 820, vh: 1180, dpr: 2, res: [1640, 2360], diag: 10.86, body: [178.5, 247.6],
    screenR: 18, band: 0.8, cutout: { type: 'none' }, cam: 'right', buttons: 'ipad', ua: 'ipadDesktop', model: 'iPad',
    finishes: [
      { name: 'Gris espacial', hex: '#6c6d71' }, { name: 'Azul', hex: '#cbd7e3' },
      { name: 'Morado', hex: '#dad4e4' }, { name: 'Blanco estrella', hex: '#eee7dd' },
    ],
  },
  {
    id: 'ipad-mini-7', safe: { t: 24, b: 20 }, name: 'iPad mini', brand: 'Apple', os: 'ipados', type: 'tablet', year: 2024,
    vw: 744, vh: 1133, dpr: 2, res: [1488, 2266], diag: 8.3, body: [134.8, 195.4],
    screenR: 21.5, band: 0.8, cutout: { type: 'none' }, cam: 'top', buttons: 'ipadMini', ua: 'ipadMobile', model: 'iPad',
    finishes: [
      { name: 'Gris espacial', hex: '#6c6d71' }, { name: 'Azul', hex: '#ced9e4' },
      { name: 'Morado', hex: '#d8d3e2' }, { name: 'Blanco estrella', hex: '#eee7dd' },
    ],
  },
  {
    id: 'galaxy-tab-s10-plus', safe: { t: 24, b: 24 }, name: 'Galaxy Tab S10+', brand: 'Samsung', os: 'android', type: 'tablet', year: 2024,
    vw: 876, vh: 1400, dpr: 2, res: [1752, 2800], diag: 12.4, body: [185.4, 285.4],
    screenR: 16, band: 0.7, cutout: { type: 'none' }, cam: 'right', buttons: 'galaxyTab', ua: 'androidTablet', model: 'SM-X820',
    finishes: [{ name: 'Gris piedra lunar', hex: '#6f7378' }, { name: 'Plata platino', hex: '#dadbde' }],
  },
  {
    id: 'galaxy-tab-a9-plus', safe: { t: 24, b: 24 }, name: 'Galaxy Tab A9+', brand: 'Samsung', os: 'android', type: 'tablet', year: 2023,
    vw: 800, vh: 1280, dpr: 1.5, res: [1200, 1920], diag: 11.0, body: [168.7, 257.1],
    screenR: 13, band: 0.9, cutout: { type: 'none' }, cam: 'right', buttons: 'galaxyTab', ua: 'androidTablet', model: 'SM-X210',
    finishes: [
      { name: 'Grafito', hex: '#4a4c50' }, { name: 'Plata', hex: '#d6d8db' },
      { name: 'Azul marino', hex: '#2c3550' },
    ],
  },
];

export const DEFAULT_DEVICE = 'iphone-16';

// Convierte un dispositivo creado por el usuario en una ficha completa.
// No se conocen las medidas del cuerpo, así que el marco usa un bisel genérico.
export function makeCustom(c) {
  const phone = c.type !== 'tablet';
  const ios = c.os === 'ios';
  const cut = c.cutout || 'none';
  const cutout =
    cut === 'island' ? { type: 'island', w: 125, h: 37, top: 11 }
    : cut === 'notch' ? { type: 'notch', w: 160, h: 32 }
    : cut === 'punch' ? { type: 'punch', d: 18, cy: 24 }
    : { type: 'none' };
  const safeT = cut === 'island' ? 59 : cut === 'notch' ? 47 : cut === 'punch' ? 40 : 24;
  const safeB = phone ? (ios ? (cut === 'none' ? 0 : 34) : 24) : ios ? 20 : 24;
  const vw = Number(c.vw), vh = Number(c.vh), dpr = Number(c.dpr) || 2;
  return {
    id: c.id, custom: true, name: c.name, brand: 'Personalizado', year: '',
    os: ios ? (phone ? 'ios' : 'ipados') : 'android', type: phone ? 'phone' : 'tablet',
    vw, vh, dpr, res: [Math.round(vw * dpr), Math.round(vh * dpr)], diag: Math.hypot(vw, vh) / 160,
    screenR: Number(c.screenR) || 0, bezel: phone ? 14 : 38, cutout,
    home: ios && phone && cut === 'none',
    safe: { t: safeT, b: safeB },
    buttons: ios ? (phone ? 'iphoneClassic' : 'ipad') : phone ? 'galaxy' : 'galaxyTab',
    ua: ios ? (phone ? 'iphone' : 'ipadDesktop') : phone ? 'androidPhone' : 'androidTablet',
    model: c.name,
    finishes: [{ name: 'Grafito', hex: '#34363b' }, { name: 'Plata', hex: '#dcdde1' }, { name: 'Azul', hex: '#3d4f7a' }],
  };
}

export function deviceById(id) {
  return DEVICES.find((d) => d.id === id) || DEVICES.find((d) => d.id === DEFAULT_DEVICE);
}
