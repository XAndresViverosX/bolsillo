// Dibuja el marco de un dispositivo como SVG a partir de sus medidas reales.
// El mismo SVG se usa en pantalla (encima del iframe) y en las capturas,
// por eso el marco sale nítido a cualquier resolución.

const MM = 25.4;
let seq = 0;

const n = (v) => Math.round(v * 100) / 100;

function rgb(hex) {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
function mix(hex, to, t) {
  const a = rgb(hex);
  const b = rgb(to);
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}
const lighten = (hex, t) => mix(hex, '#ffffff', t);
const darken = (hex, t) => mix(hex, '#000000', t);
function luminance(hex) {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Rectángulo redondeado como trazo de path (permite huecos con fill-rule evenodd).
function rr(x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  if (r === 0) return `M${n(x)},${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;
  return (
    `M${n(x + r)},${n(y)}h${n(w - 2 * r)}a${n(r)},${n(r)} 0 0 1 ${n(r)},${n(r)}` +
    `v${n(h - 2 * r)}a${n(r)},${n(r)} 0 0 1 ${n(-r)},${n(r)}` +
    `h${n(-(w - 2 * r))}a${n(r)},${n(r)} 0 0 1 ${n(-r)},${n(-r)}` +
    `v${n(-(h - 2 * r))}a${n(r)},${n(r)} 0 0 1 ${n(r)},${n(-r)}Z`
  );
}

// Botones físicos: [lado, posición a lo largo del borde (0-1), largo (0-1), tipo]
const BUTTONS = {
  iphone: [
    ['L', 0.175, 0.04], ['L', 0.245, 0.068], ['L', 0.33, 0.068],
    ['R', 0.285, 0.115], ['R', 0.565, 0.075, 'flush'],
  ],
  iphoneClassic: [['L', 0.175, 0.04], ['L', 0.245, 0.068], ['L', 0.33, 0.068], ['R', 0.285, 0.115]],
  iphoneSE: [['L', 0.125, 0.045], ['L', 0.2, 0.07], ['L', 0.285, 0.07], ['R', 0.2, 0.07]],
  galaxy: [['R', 0.2, 0.125], ['R', 0.365, 0.065]],
  iphoneDuo: [['T', 0.16, 0.09], ['T', 0.28, 0.09], ['R', 0.26, 0.12], ['R', 0.62, 0.09, 'flush']],
  pixel: [['R', 0.235, 0.06], ['R', 0.33, 0.12]],
  redmi: [['R', 0.2, 0.12], ['R', 0.36, 0.06]],
  ipad: [['T', 0.84, 0.085], ['R', 0.05, 0.04], ['R', 0.1, 0.04]],
  ipadMini: [['T', 0.86, 0.09], ['T', 0.06, 0.06], ['T', 0.135, 0.06]],
  galaxyTab: [['R', 0.07, 0.035], ['R', 0.12, 0.07]],
};

export function geometry(d) {
  let k, side, top, bottom;
  if (d.custom) {
    // Dispositivo creado por el usuario: bisel genérico, sin medidas de cuerpo.
    k = 6;
    side = top = bottom = d.bezel;
  } else {
    const [rw, rh] = d.res;
    const hyp = Math.hypot(rw, rh);
    const sw = (d.diag * MM * rw) / hyp; // ancho del panel en mm
    const sh = (d.diag * MM * rh) / hyp;
    k = d.vw / sw; // pixeles CSS por milímetro
    side = ((d.body[0] - sw) / 2) * k;
    const tb = ((d.body[1] - sh) / 2) * k;
    const shift = (d.chin || 0) * k;
    top = tb - shift;
    bottom = tb + shift;
  }
  const pad = Math.ceil(0.7 * k) + 2; // espacio para los botones que sobresalen
  const sx = Math.round(pad + side);
  const sy = Math.round(pad + top);
  const bx = sx - side;
  const by = sy - top;
  const bw = d.vw + side * 2;
  const bh = d.vh + top + bottom;
  const W = Math.ceil(bx + bw + pad);
  const H = Math.ceil(by + bh + pad);
  const bodyR = d.bodyR != null ? d.bodyR : d.screenR + Math.min(side, top);
  const band = d.custom ? Math.min(6, d.bezel * 0.45) : (d.band != null ? d.band : 1.1) * k;
  return { k, side, top, bottom, pad, sx, sy, bx, by, bw, bh, W, H, bodyR, band };
}

/**
 * @returns {{svg:string,width:number,height:number,screen:{x:number,y:number,w:number,h:number,r:number},body:{x:number,y:number,w:number,h:number,r:number}}}
 * width/height y screen están en pixeles CSS del dispositivo (sin escalar).
 */
export function buildFrame(d, opts = {}) {
  const { landscape = false, finish, pixelWidth, pixelHeight } = opts;
  const g = geometry(d);
  const uid = 'bf' + ++seq;
  const f = finish || d.finishes[0].hex;
  const isDark = luminance(f) < 0.35;
  const front = d.front || '#060607';
  const { k, bx, by, bw, bh, sx, sy } = g;

  const holeInset = 0.75; // el bisel pisa la pantalla menos de un pixel para que no quede costura
  const hole = rr(sx + holeInset, sy + holeInset, d.vw - holeInset * 2, d.vh - holeInset * 2, Math.max(0, d.screenR - holeInset));

  const parts = [];

  // --- botones --------------------------------------------------------------
  const out = 0.5 * k;
  const btnFill = darken(f, isDark ? 0.25 : 0.14);
  for (const [side, pos, len, kind] of BUTTONS[d.buttons] || []) {
    const o = kind === 'flush' ? out * 0.3 : out;
    let x, y, w, h;
    if (side === 'L') {
      x = bx - o; y = by + bh * pos; w = o + 3; h = bh * len;
    } else if (side === 'R') {
      x = bx + bw - 3; y = by + bh * pos; w = o + 3; h = bh * len;
    } else {
      x = bx + bw * pos; y = by - o; w = bw * len; h = o + 3;
    }
    parts.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(Math.min(o * 0.6, 2))}" fill="${btnFill}"/>`);
  }

  // --- canto metálico ---------------------------------------------------------
  parts.push(`<path fill-rule="evenodd" fill="url(#${uid}g)" d="${rr(bx, by, bw, bh, g.bodyR)}${hole}"/>`);
  parts.push(
    `<path fill="none" stroke="${darken(f, isDark ? 0.5 : 0.3)}" stroke-width="1" stroke-opacity="0.9" d="${rr(bx + 0.5, by + 0.5, bw - 1, bh - 1, g.bodyR - 0.5)}"/>`
  );
  parts.push(
    `<path fill="none" stroke="${lighten(f, isDark ? 0.22 : 0.6)}" stroke-width="0.8" stroke-opacity="0.55" d="${rr(bx + 1.4, by + 1.4, bw - 2.8, bh - 2.8, g.bodyR - 1.4)}"/>`
  );

  // --- vidrio frontal (bisel negro) -------------------------------------------
  const b = g.band;
  parts.push(`<path fill-rule="evenodd" fill="${front}" d="${rr(bx + b, by + b, bw - b * 2, bh - b * 2, g.bodyR - b)}${hole}"/>`);
  parts.push(
    `<path fill="none" stroke="${darken(f, 0.55)}" stroke-width="0.8" stroke-opacity="0.7" d="${rr(bx + b, by + b, bw - b * 2, bh - b * 2, g.bodyR - b)}"/>`
  );

  // --- recortes de pantalla ---------------------------------------------------
  const c = d.cutout || { type: 'none' };
  const cx = sx + d.vw / 2;
  if (c.type === 'island') {
    const x = cx - c.w / 2;
    const y = sy + c.top;
    parts.push(`<rect x="${n(x)}" y="${n(y)}" width="${c.w}" height="${c.h}" rx="${c.h / 2}" fill="#000"/>`);
    const lr = c.h * 0.17;
    parts.push(
      `<circle cx="${n(x + c.w - c.h / 2)}" cy="${n(y + c.h / 2)}" r="${n(lr)}" fill="#0a0c14" stroke="#171a2b" stroke-width="1"/>` +
        `<circle cx="${n(x + c.w - c.h / 2 - lr * 0.25)}" cy="${n(y + c.h / 2 - lr * 0.25)}" r="${n(lr * 0.3)}" fill="#232846"/>`
    );
  } else if (c.type === 'punch') {
    const cy = sy + c.cy;
    const px = c.fx != null ? sx + d.vw * c.fx : cx;
    parts.push(
      `<circle cx="${n(px)}" cy="${n(cy)}" r="${n(c.d / 2)}" fill="#000"/>` +
        `<circle cx="${n(px)}" cy="${n(cy)}" r="${n(c.d * 0.24)}" fill="#07080d" stroke="#16182a" stroke-width="1"/>`
    );
  } else if (c.type === 'notch') {
    const L = cx - c.w / 2;
    const R = cx + c.w / 2;
    const t = sy - 1;
    const bt = sy + c.h;
    const fr = 6;
    const br = 20;
    parts.push(
      `<path fill="#000" d="M${n(L - fr)},${n(t)}Q${n(L)},${n(t)} ${n(L)},${n(t + fr)}V${n(bt - br)}Q${n(L)},${n(bt)} ${n(L + br)},${n(bt)}` +
        `H${n(R - br)}Q${n(R)},${n(bt)} ${n(R)},${n(bt - br)}V${n(t + fr)}Q${n(R)},${n(t)} ${n(R + fr)},${n(t)}Z"/>`
    );
    parts.push(`<rect x="${n(cx - 26)}" y="${n(sy + 6)}" width="52" height="5" rx="2.5" fill="#101114"/>`);
    parts.push(`<circle cx="${n(cx + 44)}" cy="${n(sy + 12)}" r="5" fill="#090a10" stroke="#16182a" stroke-width="1"/>`);
  }

  // --- botón de inicio y auricular (iPhone SE) --------------------------------
  if (d.home) {
    const hr = 5.2 * k;
    const hy = sy + d.vh + g.bottom / 2;
    parts.push(
      `<circle cx="${n(cx)}" cy="${n(hy)}" r="${n(hr)}" fill="#050506" stroke="#2c2d31" stroke-width="1.6"/>`
    );
    const ey = sy - g.top / 2;
    parts.push(`<rect x="${n(cx - 30)}" y="${n(ey - 3)}" width="60" height="6" rx="3" fill="#17181b"/>`);
    parts.push(`<circle cx="${n(cx - 52)}" cy="${n(ey)}" r="4.2" fill="#0c0d12" stroke="#1b1d2c" stroke-width="1"/>`);
  }

  // --- cámara frontal en el bisel (tablets) -----------------------------------
  if (d.cam === 'right') {
    parts.push(
      `<circle cx="${n(sx + d.vw + g.side / 2)}" cy="${n(sy + d.vh / 2)}" r="${n(Math.max(2.4, 0.42 * k))}" fill="#0b0c11" stroke="#1c1e2c" stroke-width="1"/>`
    );
  } else if (d.cam === 'top') {
    parts.push(
      `<circle cx="${n(cx)}" cy="${n(sy - g.top / 2)}" r="${n(Math.max(2.4, 0.42 * k))}" fill="#0b0c11" stroke="#1c1e2c" stroke-width="1"/>`
    );
  }

  const defs =
    `<defs><linearGradient id="${uid}g" x1="0" y1="0" x2="1" y2="0">` +
    `<stop offset="0" stop-color="${lighten(f, isDark ? 0.2 : 0.35)}"/>` +
    `<stop offset="0.035" stop-color="${f}"/>` +
    `<stop offset="0.5" stop-color="${lighten(f, 0.06)}"/>` +
    `<stop offset="0.965" stop-color="${f}"/>` +
    `<stop offset="1" stop-color="${darken(f, 0.22)}"/>` +
    `</linearGradient></defs>`;

  const W = g.W;
  const H = g.H;
  const width = landscape ? H : W;
  const height = landscape ? W : H;
  const screen = landscape
    ? { x: sy, y: W - sx - d.vw, w: d.vh, h: d.vw, r: d.screenR }
    : { x: sx, y: sy, w: d.vw, h: d.vh, r: d.screenR };
  const body = landscape
    ? { x: by, y: W - bx - bw, w: bh, h: bw, r: g.bodyR }
    : { x: bx, y: by, w: bw, h: bh, r: g.bodyR };

  const pw = pixelWidth != null ? pixelWidth : width;
  const ph = pixelHeight != null ? pixelHeight : height;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(pw)}" height="${n(ph)}" viewBox="0 0 ${width} ${height}">` +
    defs +
    `<g${landscape ? ` transform="translate(0 ${W}) rotate(-90)"` : ''}>` +
    parts.join('') +
    `</g></svg>`;

  return { svg, width, height, screen, body };
}

// Silueta simplificada para las listas: se lee bien en tamaños de 30 px.
export function buildMini(d, height) {
  const g = geometry(d);
  const sc = height / g.bh;
  const w = g.bw * sc;
  const h = height;
  const bez = Math.max(1.6, Math.min(g.side, g.top) * sc);
  const top = Math.max(bez, g.top * sc);
  const bottom = Math.max(bez, g.bottom * sc);
  const r = Math.max(1.5, g.bodyR * sc);
  const sw = w - bez * 2;
  const sh = h - top - bottom;
  let cut = '';
  const c = d.cutout || {};
  if (c.type === 'island' || c.type === 'notch') {
    cut = `<rect x="${n(w / 2 - sw * 0.16)}" y="${n(top + 1.4)}" width="${n(sw * 0.32)}" height="1.8" rx="0.9" fill="#cfd3da"/>`;
  } else if (c.type === 'punch') {
    cut = `<circle cx="${n(w / 2)}" cy="${n(top + 2.4)}" r="1" fill="#cfd3da"/>`;
  }
  if (d.home) cut += `<circle cx="${n(w / 2)}" cy="${n(h - bottom / 2)}" r="${n(Math.min(1.8, bottom / 3))}" fill="#1a1c21"/>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}" height="${n(h)}" viewBox="0 0 ${n(w)} ${n(h)}">` +
    `<rect width="${n(w)}" height="${n(h)}" rx="${n(r)}" fill="#cfd3da"/>` +
    `<rect x="${n(bez)}" y="${n(top)}" width="${n(sw)}" height="${n(sh)}" rx="${n(Math.max(0, r - bez))}" fill="#3a3f4a"/>` +
    cut +
    `</svg>`
  );
}
