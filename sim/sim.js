import { DEVICES, DEFAULT_DEVICE, userAgentFor, makeCustom } from '../lib/devices.js';
import { buildFrame, buildMini } from '../lib/frame.js';
import { screenLayout, ppi } from '../lib/chrome.js';
import { buildKeyboard, keyboardHeight, keyboardClass } from '../lib/keyboard.js';
import { openAnnotator } from './annotate.js';
import { recordMp4, mp4Available } from './recorder.js';
import { autoLang, setLang, getLang, startTranslator } from './i18n.js';
import { playIntro, playExit, playFold } from './intro.js';
import { recordGif } from './gif.js';
import qrcode from '../lib/qrcode.mjs';

const PREFIX = '__bolsillo__:';
const PREFS_KEY = 'prefs2';
const CHROME_MAJOR = (navigator.userAgent.match(/Chrome\/(\d+)/) || [0, '140'])[1];
const RESOURCE_TYPES = [
  'sub_frame', 'stylesheet', 'script', 'image', 'font', 'object',
  'xmlhttprequest', 'ping', 'media', 'websocket', 'other',
];
const UI_FONT = '-apple-system, "SF Pro Text", "Segoe UI Variable Text", "Segoe UI", Roboto, system-ui, sans-serif';
const MODE_NAMES = { browser: 'Navegador', app: 'App', full: 'Completa' };

const $ = (id) => document.getElementById(id);
const el = {
  stage: $('stage'), device: $('device'), inner: $('deviceInner'), shadow: $('deviceShadow'),
  screen: $('screen'), view: $('view'), ui: $('ui'), safeOv: $('safeOv'), frame: $('frame'), readout: $('readout'),
  url: $('url'), urlForm: $('urlForm'),
  btnBack: $('btnBack'), btnFwd: $('btnFwd'), btnReload: $('btnReload'),
  btnDevice: $('btnDevice'), devMini: $('devMini'), devName: $('devName'), devDims: $('devDims'),
  btnRotate: $('btnRotate'), segView: $('segView'),
  btnSafe: $('btnSafe'), btnInspector: $('btnInspector'), btnSettings: $('btnSettings'),
  split: $('split'), btnShot: $('btnShot'), btnShotMenu: $('btnShotMenu'),
  inspector: $('inspector'), inspName: $('inspName'), inspSub: $('inspSub'), inspBody: $('inspBody'), btnCopySpecs: $('btnCopySpecs'),
  devicePanel: $('devicePanel'), search: $('search'), chips: $('chips'), deviceList: $('deviceList'),
  shotMenu: $('shotMenu'), settingsPanel: $('settingsPanel'),
  swatches: $('swatches'), segZoom: $('segZoom'), segRes: $('segRes'), segTheme: $('segTheme'),
  resHint: $('resHint'), chkTouch: $('chkTouch'), toast: $('toast'),
  btnFold: $('btnFold'), btnKb: $('btnKb'), btnRec: $('btnRec'), recTime: $('recTime'),
  capBgs: $('capBgs'), capBgColor: $('capBgColor'), chkKbAuto: $('chkKbAuto'), chkCollapse: $('chkCollapse'), chkFixedTime: $('chkFixedTime'),
  btnCustom: $('btnCustom'), dlgCustom: $('dlgCustom'), formCustom: $('formCustom'), btnCustomCancel: $('btnCustomCancel'),
  btnPresentExit: $('btnPresentExit'), recArea: $('recArea'), btnRecStop: $('btnRecStop'), recFloatTime: $('recFloatTime'),
  capNote: $('capNote'), capNoteStep: $('capNoteStep'), chkAnnotate: $('chkAnnotate'),
  btnDemo: $('btnDemo'), demoPill: $('demoPill'), demoPrev: $('demoPrev'), demoNext: $('demoNext'), demoName: $('demoName'),
  demoNameText: $('demoNameText'), demoDims: $('demoDims'), demoExit: $('demoExit'),
  segFps: $('segFps'), segRecQ: $('segRecQ'), segRecFmt: $('segRecFmt'),
};

const prefs = {
  deviceId: DEFAULT_DEVICE,
  landscape: false,
  finishes: {},
  favorites: [DEFAULT_DEVICE],
  theme: 'oscuro',
  touch: true,
  zoom: 'fit',
  captureScale: 2,
  mode: 'browser',
  safe: false,
  inspector: false,
  custom: [],
  kbAuto: true,
  collapse: true,
  fixedTime: false,
  capBg: 'none',
  annotate: false,
  recFps: 60,
  recQuality: 'alta',
  recFormat: 'mp4',
  recScale: 2,
  intro: true,
  capMode: 'fondo',
  bgFail: {},
  colors: [],
  rulers: false,
  grid: false,
  gridSize: 8,
  rememberSite: true,
  sites: {},
  compareIds: [],
  lang: '',
  capBgColor: '#dfe3ea',
};

const state = {
  tabId: null,
  windowId: null,
  device: DEVICES.find((d) => d.id === DEFAULT_DEVICE),
  landscape: false,
  url: '',
  frame: null,
  layout: null,
  scale: 1,
  iframe: null,
  pageColor: '#ffffff',
  pageBg: '#ffffff',
  filter: 'todos',
  capturing: false,
  openPopover: null,
  lastGrab: 0,
  kb: { open: false, numeric: false, manual: false, layer: 'abc', shift: false },
  kbH: 0,
  kbShown: false,
  collapsed: false,
  scrollQuietUntil: 0,
  rec: null,
  recFormatOnce: null,
  compare: false,
  inspect: false,
  cmpFrames: [],
  cmpSyncUntil: 0,
  pageTitle: '',
};

// ------------------------------------------------------------------ utilidades
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

async function waitFor(test, timeout) {
  const t0 = performance.now();
  while (performance.now() - t0 < timeout) {
    if (test()) return true;
    await sleep(30);
  }
  return false;
}

function h(tag, cls, html) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
}

let toastTimer = 0;
// Un aviso que se queda hasta que otro lo reemplace (mientras algo trabaja).
function toastHold(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
}

function toast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('show'), 3200);
}

const colorCtx = document.createElement('canvas').getContext('2d');
// Cualquier color CSS -> [r, g, b]. Los colores con transparencia se toman como blanco.
function toRgb(color) {
  colorCtx.fillStyle = '#ffffff';
  colorCtx.fillStyle = String(color || '');
  const v = colorCtx.fillStyle;
  if (v.startsWith('#')) return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16));
  return [255, 255, 255];
}
function toHex(color) {
  return '#' + toRgb(color).map((v) => v.toString(16).padStart(2, '0')).join('');
}
function luminance(color) {
  const [r, g, b] = toRgb(color).map((v) => v / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

async function loadPrefs() {
  try {
    const got = await chrome.storage.local.get(PREFS_KEY);
    if (got && got[PREFS_KEY]) Object.assign(prefs, got[PREFS_KEY]);
  } catch (_) {}
  if (!Array.isArray(prefs.favorites)) prefs.favorites = [];
  if (!prefs.finishes || typeof prefs.finishes !== 'object') prefs.finishes = {};
  if (!MODE_NAMES[prefs.mode]) prefs.mode = 'browser';
  if (!Array.isArray(prefs.custom)) prefs.custom = [];
  if (!prefs.sites || typeof prefs.sites !== 'object') prefs.sites = {};
  if (!Array.isArray(prefs.compareIds)) prefs.compareIds = [];
  if (!Array.isArray(prefs.colors)) prefs.colors = [];
  if (prefs.capMode !== 'exacta') prefs.capMode = 'fondo';
  if (!prefs.bgFail || typeof prefs.bgFail !== 'object') prefs.bgFail = {};
  if (prefs.capBg !== 'none' && prefs.capBg !== 'custom' && !CAP_BGS[prefs.capBg]) prefs.capBg = 'none';
}

// Catálogo de fábrica más los dispositivos creados por el usuario.
function allDevices() {
  return DEVICES.concat(prefs.custom.map(makeCustom));
}
function findDevice(id) {
  const all = allDevices();
  return all.find((d) => d.id === id) || all.find((d) => d.id === DEFAULT_DEVICE);
}
function savePrefs() {
  try {
    chrome.storage.local.set({ [PREFS_KEY]: prefs });
  } catch (_) {}
}

function viewport() {
  const d = state.device;
  return state.landscape ? { w: d.vh, h: d.vw } : { w: d.vw, h: d.vh };
}
function currentFinish() {
  const d = state.device;
  const saved = prefs.finishes[d.id];
  return d.finishes.some((f) => f.hex === saved) ? saved : d.finishes[0].hex;
}
const comma = (v) => (getLang() === 'en' ? String(v) : String(v).replace('.', ','));
const fmtInches = (v) => comma(Math.round(v * 10) / 10) + '″';
function hostOf(url) {
  try {
    return new URL(url).host;
  } catch (_) {
    return '';
  }
}
function clock() {
  if (prefs.fixedTime) return '9:41';
  const d = new Date();
  return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
}

// ------------------------------------------------------------------ red
// Reglas de sesión que solo valen para esta pestaña:
//  1. quitar las cabeceras que impiden mostrar una página dentro de un marco
//  2. enviar el User-Agent del dispositivo elegido
async function applyRules() {
  const d = state.device;
  const ua = userAgentFor(d, CHROME_MAJOR);
  // Los ids de regla son enteros de 32 bits y los ids de pestaña pueden ser muy grandes.
  const base = (state.tabId % 500000000) * 2;
  const requestHeaders = [{ header: 'user-agent', operation: 'set', value: ua.ua }];
  if (d.os === 'android') {
    requestHeaders.push(
      { header: 'sec-ch-ua-mobile', operation: 'set', value: ua.mobile ? '?1' : '?0' },
      { header: 'sec-ch-ua-platform', operation: 'set', value: '"Android"' }
    );
  } else {
    for (const name of ['sec-ch-ua', 'sec-ch-ua-mobile', 'sec-ch-ua-platform']) {
      requestHeaders.push({ header: name, operation: 'remove' });
    }
  }
  await chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: [base + 1, base + 2],
    addRules: [
      {
        id: base + 1,
        priority: 1,
        action: {
          type: 'modifyHeaders',
          responseHeaders: [
            { header: 'x-frame-options', operation: 'remove' },
            { header: 'content-security-policy', operation: 'remove' },
            { header: 'content-security-policy-report-only', operation: 'remove' },
          ],
        },
        condition: { tabIds: [state.tabId], resourceTypes: ['sub_frame'] },
      },
      {
        id: base + 2,
        priority: 1,
        action: { type: 'modifyHeaders', requestHeaders },
        condition: { tabIds: [state.tabId], resourceTypes: RESOURCE_TYPES },
      },
    ],
  });
}

// ------------------------------------------------------------------ dispositivo
function mountIframe() {
  const d = state.device;
  const ua = userAgentFor(d, CHROME_MAJOR);
  const vp = viewport();
  const cfg = {
    ua: ua.ua, platform: ua.platform, vendor: ua.vendor, mobile: ua.mobile,
    os: d.os === 'android' ? 'android' : 'ios', model: d.model,
    touch: !!prefs.touch, sw: vp.w, sh: vp.h,
  };
  const f = document.createElement('iframe');
  f.name = PREFIX + JSON.stringify(cfg);
  f.title = 'Página simulada';
  f.setAttribute('allow', 'clipboard-read; clipboard-write; geolocation; fullscreen; autoplay');
  f.src = state.url || 'start.html';
  el.view.replaceChildren(f);
  state.iframe = f;
  if (!state.url) setPageColor('#f4f5f7');
}

function layout() {
  const d = state.device;
  const fr = buildFrame(d, { landscape: state.landscape, finish: currentFinish() });
  state.frame = fr;
  el.inner.style.width = fr.width + 'px';
  el.inner.style.height = fr.height + 'px';
  Object.assign(el.screen.style, {
    left: fr.screen.x + 'px', top: fr.screen.y + 'px',
    width: fr.screen.w + 'px', height: fr.screen.h + 'px',
    borderRadius: fr.screen.r + 'px',
  });
  Object.assign(el.shadow.style, {
    left: fr.body.x + 'px', top: fr.body.y + 'px',
    width: fr.body.w + 'px', height: fr.body.h + 'px',
    borderRadius: fr.body.r + 'px',
  });
  el.frame.innerHTML = fr.svg;
  // Un equipo nuevo o girado aparece ya con su página en el tamaño final, sin estirarse.
  el.screen.classList.add('still');
  requestAnimationFrame(() => requestAnimationFrame(() => el.screen.classList.remove('still')));
  el.devName.textContent = d.name;
  el.devDims.textContent = `${fr.screen.w} × ${fr.screen.h}`;
  el.devMini.innerHTML = buildMini(d, 22);
  el.demoNameText.textContent = d.name;
  el.demoDims.textContent = `${fr.screen.w} × ${fr.screen.h}`;
  el.btnFold.hidden = !d.pair;
  renderChrome();
  renderInspector();
  fit();
}

// Una animación del equipo: 'swap' al cambiarlo, 'rot-l' / 'rot-p' al girar, 'unfold' / 'fold' al plegar.
let moveTimer = 0;
function animateDevice(name) {
  const d = el.device;
  d.classList.remove('swap', 'rot-l', 'rot-p', 'unfold', 'fold', 'smooth');
  void d.offsetWidth; // reinicia la animación si ya había una
  d.classList.add(name);
  el.stage.classList.add('moving');
  clearTimeout(moveTimer);
  moveTimer = setTimeout(() => {
    d.classList.remove(name);
    el.stage.classList.remove('moving');
  }, 520);
}

function fit(smooth = false) {
  if (state.capturing || !state.frame) return;
  if (smooth) {
    el.device.classList.add('smooth');
    setTimeout(() => el.device.classList.remove('smooth'), 340);
  }
  const fr = state.frame;
  const box = el.stage.getBoundingClientRect();
  const demo = document.body.classList.contains('present');
  const availW = box.width - (demo ? 20 : 48);
  const availH = box.height - (demo ? 20 : 30 + 42); // márgenes y, fuera de la demostración, la fila de medidas
  // En presentación el equipo puede crecer para llenar la ventana (y los videos salen más grandes).
  const cap = document.body.classList.contains('present') ? 2 : 1;
  let s = prefs.zoom === 'fit' ? Math.min(cap, availW / fr.width, availH / fr.height) : Number(prefs.zoom) / 100;
  if (!Number.isFinite(s) || s <= 0) s = 1;
  s = Math.max(0.15, s);
  state.scale = s;
  el.device.style.width = Math.round(fr.width * s) + 'px';
  el.device.style.height = Math.round(fr.height * s) + 'px';
  el.inner.style.transform = `scale(${s})`;
  renderReadout();
}

function renderReadout() {
  const d = state.device;
  const vp = viewport();
  const L = state.layout;
  el.readout.replaceChildren(
    h('span', '', `Página <b>${L.view.w} × ${L.view.h}</b>`),
    h('span', '', `Pantalla <b>${vp.w} × ${vp.h}</b>`),
    h('span', '', `<b>${comma(d.dpr)}x</b>`),
    h('span', '', `Vista al <b>${Math.round(state.scale * 100)} %</b>`)
  );
}

async function setDevice(id, opts = {}) {
  if (state.rec) stopRecord();
  const prev = state.device;
  state.device = findDevice(id);
  state.collapsed = false;
  state.kb.open = false;
  prefs.deviceId = state.device.id;
  savePrefs();
  rememberSite();
  try {
    await applyRules();
  } catch (e) {
    toast('No se pudieron aplicar las reglas de red: ' + e.message);
  }
  layout();
  mountIframe();
  renderDeviceList();
  renderSettings();
  const d = state.device;
  if (opts.quiet) return;
  const isFold = prev && prev.pair === d.id;
  animateDevice(isFold ? (d.vw > prev.vw ? 'unfold' : 'fold') : 'swap');
}

function rotate() {
  if (state.rec) stopRecord();
  state.collapsed = false;
  state.landscape = !state.landscape;
  prefs.landscape = state.landscape;
  savePrefs();
  rememberSite();
  layout();
  animateDevice(state.landscape ? 'rot-l' : 'rot-p');
  const vp = viewport();
  try {
    state.iframe.contentWindow.postMessage({ __bolsillo: { sw: vp.w, sh: vp.h } }, '*');
  } catch (_) {}
  renderSettings();
}

// ------------------------------------------------------------------ pliegue y bisagra
// El pliegue de la pantalla interior se nota apenas: una franja con un poco de sombra a los lados
// y un brillo en el centro. En los equipos de dos pantallas (Surface Duo) hay una bisagra de verdad.
function renderFold(L) {
  const d = state.device;
  if (!d.crease && !d.hinge) return;
  const vertical = (d.crease ? d.crease.axis === 'y' : true) !== !!state.landscape;
  const pos = (w, el) => {
    Object.assign(el.style, vertical
      ? { left: (L.W - w) / 2 + 'px', top: 0, width: w + 'px', height: L.H + 'px' }
      : { top: (L.H - w) / 2 + 'px', left: 0, height: w + 'px', width: L.W + 'px' });
  };
  const dir = vertical ? '90deg' : '180deg';
  if (d.crease) {
    const k = d.crease.k ?? 1;
    const c = h('div', 'crease');
    pos(26, c);
    c.style.background =
      `linear-gradient(${dir}, transparent 0%, rgba(0,0,0,${(0.035 * k).toFixed(3)}) 30%, rgba(255,255,255,${(0.06 * k).toFixed(3)}) 47%, ` +
      `rgba(0,0,0,${(0.05 * k).toFixed(3)}) 53%, rgba(255,255,255,${(0.025 * k).toFixed(3)}) 70%, transparent 100%)`;
    el.ui.appendChild(c);
  }
  if (d.hinge) {
    const g = h('div', 'hinge');
    pos(d.hinge, g);
    g.style.background = `linear-gradient(${dir}, #050506 0%, #1d1f23 22%, #3a3d43 48%, #24262a 62%, #08090a 100%)`;
    el.ui.appendChild(g);
  }
}

// ------------------------------------------------------------------ plegar y desplegar en 3D
// Foto del equipo tal como se ve ahora (sin agrandar nada).
async function grabDeviceShot() {
  const dataUrl = await chrome.tabs.captureVisibleTab(state.windowId, { format: 'png' });
  const img = await loadImage(dataUrl);
  const r = el.device.getBoundingClientRect();
  const k = img.naturalWidth / window.innerWidth;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(r.width * k));
  c.height = Math.max(1, Math.round(r.height * k));
  c.getContext('2d').drawImage(img, r.left * k, r.top * k, r.width * k, r.height * k, 0, 0, c.width, c.height);
  return c;
}

// Imagen del equipo de destino mientras su página carga: el marco nuevo con el contenido de antes,
// difuminado, dentro de la pantalla.
async function targetImage(content) {
  const fr = state.frame;
  const s = state.scale;
  const k = window.devicePixelRatio || 1;
  const c = document.createElement('canvas');
  c.width = Math.round(fr.width * s * k);
  c.height = Math.round(fr.height * s * k);
  const ctx = c.getContext('2d');
  ctx.scale(s * k, s * k);
  const sc = fr.screen;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(sc.x, sc.y, sc.w, sc.h, sc.r || 0);
  ctx.clip();
  ctx.fillStyle = getComputedStyle(el.screen).backgroundColor || '#fff';
  ctx.fillRect(sc.x, sc.y, sc.w, sc.h);
  if (content) {
    const r = Math.max(sc.w / content.width, sc.h / content.height);
    const w = content.width * r;
    const hh = content.height * r;
    ctx.globalAlpha = 0.85;
    ctx.filter = 'blur(10px) saturate(1.1)';
    ctx.drawImage(content, sc.x + (sc.w - w) / 2, sc.y + (sc.h - hh) / 2, w, hh);
    ctx.filter = 'none';
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  const svg = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(fr.svg));
  ctx.drawImage(svg, 0, 0, fr.width, fr.height);
  return c;
}

let folding = false;
async function toggleFold() {
  const prev = state.device;
  if (!prev.pair || folding) return;
  const next = findDevice(prev.pair);
  const opening = next.vw * next.vh > prev.vw * prev.vh;
  if (!window.gsap || matchMedia('(prefers-reduced-motion: reduce)').matches || state.compare) {
    setDevice(prev.pair);
    return;
  }
  folding = true;
  // El color del equipo es el mismo cerrado y abierto.
  const hex = prefs.finishes[prev.id];
  if (hex && next.finishes.some((f) => f.hex === hex)) prefs.finishes[next.id] = hex;
  try {
    const before = el.device.getBoundingClientRect();
    const shot = await grabDeviceShot().catch(() => null);
    await setDevice(prev.pair, { quiet: true });
    el.device.style.visibility = 'hidden';
    await new Promise((r) => requestAnimationFrame(r));
    const after = el.device.getBoundingClientRect();
    // Contenido de la pantalla de antes, recortado, para pintarlo difuminado en la de destino.
    let content = null;
    if (shot) {
      const pf = buildFrame(prev, { landscape: state.landscape, finish: prefs.finishes[prev.id] || prev.finishes[0].hex });
      const k = shot.width / pf.width;
      content = document.createElement('canvas');
      content.width = Math.max(1, Math.round(pf.screen.w * k));
      content.height = Math.max(1, Math.round(pf.screen.h * k));
      content.getContext('2d').drawImage(shot, pf.screen.x * k, pf.screen.y * k, pf.screen.w * k, pf.screen.h * k, 0, 0, content.width, content.height);
    }
    const made = (await targetImage(content)).toDataURL('image/png');
    const was = shot ? shot.toDataURL('image/png') : made;
    const axis = (prev.flip || next.flip ? 'x' : 'y') === 'y' ? (state.landscape ? 'x' : 'y') : state.landscape ? 'y' : 'x';
    const rect = (r) => ({ left: r.left, top: r.top, width: r.width, height: r.height });
    const done = await playFold({
      opening,
      axis,
      open: rect(opening ? after : before),
      closed: rect(opening ? before : after),
      openSrc: opening ? made : was,
      closedSrc: opening ? was : made,
    });
    el.device.style.visibility = '';
    if (typeof done === 'function') done();
  } catch (e) {
    console.warn('Bolsillo: no se pudo animar el pliegue', e);
    el.device.style.visibility = '';
  } finally {
    folding = false;
  }
}

// ------------------------------------------------------------------ guías: reglas y cuadrícula
function rulerSvg(len, horizontal) {
  const T = 16;
  let ticks = '';
  let labels = '';
  for (let p = 10; p < len; p += 10) {
    const big = p % 100 === 0;
    const mid = p % 50 === 0;
    const k = big ? 9 : mid ? 6 : 3;
    ticks += horizontal ? `M${p + 0.5} ${T}v-${k}` : `M${T} ${p + 0.5}h-${k}`;
    if (big) {
      labels += horizontal
        ? `<text x="${p + 2.5}" y="8.5">${p}</text>`
        : `<text transform="translate(8.5 ${p + 2.5}) rotate(90)">${p}</text>`;
    }
  }
  const w = horizontal ? len : T;
  const hgt = horizontal ? T : len;
  return `<svg width="${w}" height="${hgt}" viewBox="0 0 ${w} ${hgt}"><path d="${ticks}" stroke="currentColor" stroke-width="1" opacity=".75"/>` +
    `<g fill="currentColor" font-size="8" font-family='${UI_FONT}' font-weight="600">${labels}</g></svg>`;
}

function renderGuides(L) {
  if (!prefs.rulers && !prefs.grid) return;
  const g = h('div', 'guides');
  Object.assign(g.style, { left: L.view.x + 'px', top: L.view.y + 'px', width: L.view.w + 'px', height: L.view.h + 'px' });
  if (prefs.grid) {
    const n = Number(prefs.gridSize) || 8;
    const major = n * 4;
    const grid = h('div', 'guides-grid');
    grid.style.backgroundImage =
      `linear-gradient(to right, rgba(240,68,90,.32) 1px, transparent 1px), linear-gradient(to bottom, rgba(240,68,90,.32) 1px, transparent 1px),` +
      `linear-gradient(to right, rgba(240,68,90,.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(240,68,90,.14) 1px, transparent 1px)`;
    grid.style.backgroundSize = `${major}px ${major}px, ${major}px ${major}px, ${n}px ${n}px, ${n}px ${n}px`;
    g.appendChild(grid);
  }
  if (prefs.rulers) {
    const x = h('div', 'ruler ruler-x', rulerSvg(L.view.w, true));
    const y = h('div', 'ruler ruler-y', rulerSvg(L.view.h, false));
    g.append(x, y, h('div', 'ruler-corner'));
  }
  el.ui.appendChild(g);
}

// ------------------------------------------------------------------ recordar el equipo por sitio
function siteKey(url) {
  try {
    return new URL(url).host || '';
  } catch (_) {
    return '';
  }
}

function rememberSite() {
  if (prefs.rememberSite === false || state.compare) return;
  const key = siteKey(state.url);
  if (!key) return;
  delete prefs.sites[key];
  prefs.sites[key] = { id: state.device.id, l: !!state.landscape };
  const keys = Object.keys(prefs.sites);
  if (keys.length > 200) delete prefs.sites[keys[0]];
  savePrefs();
}

// Si el sitio tiene un equipo guardado distinto al actual, lo devuelve.
function siteChoice(url) {
  if (prefs.rememberSite === false) return null;
  const saved = prefs.sites[siteKey(url)];
  if (!saved || !DEVICES.concat(prefs.custom).some((d) => d.id === saved.id)) return null;
  if (saved.id === state.device.id && !!saved.l === !!state.landscape) return null;
  return saved;
}

// ------------------------------------------------------------------ comparar equipos lado a lado
const CMP_DEFAULT = ['iphone-16', 'galaxy-s25', 'pixel-10'];
const CMP_MAX = 5;

function compareIds() {
  let ids = prefs.compareIds.filter((id) => allDevices().some((d) => d.id === id && !d.hidden));
  if (!ids.length) {
    ids = prefs.favorites.filter((id) => allDevices().some((d) => d.id === id && !d.hidden)).slice(0, 4);
    for (const id of CMP_DEFAULT) if (ids.length < 3 && !ids.includes(id)) ids.push(id);
    prefs.compareIds = ids;
  }
  return ids.slice(0, CMP_MAX);
}

function cmpCard(d, idx) {
  const fr = buildFrame(d, { landscape: false, finish: prefs.finishes[d.id] || d.finishes[0].hex });
  const L = screenLayout(d, false, 'app');
  const card = h('div', 'cmp-card');
  const dev = h('div', 'cmp-dev');
  dev.style.width = fr.width + 'px';
  dev.style.height = fr.height + 'px';
  const scr = h('div', 'cmp-screen');
  Object.assign(scr.style, {
    left: fr.screen.x + 'px', top: fr.screen.y + 'px', width: fr.screen.w + 'px', height: fr.screen.h + 'px',
    borderRadius: fr.screen.r + 'px',
  });
  const ua = userAgentFor(d, CHROME_MAJOR);
  const f = document.createElement('iframe');
  f.name = PREFIX + JSON.stringify({
    ua: ua.ua, platform: ua.platform, vendor: ua.vendor, mobile: ua.mobile,
    os: d.os === 'android' ? 'android' : 'ios', model: d.model,
    touch: !!prefs.touch, sw: d.vw, sh: d.vh, cmp: idx,
  });
  f.title = d.name;
  Object.assign(f.style, { left: L.view.x + 'px', top: L.view.y + 'px', width: L.view.w + 'px', height: L.view.h + 'px' });
  f.src = state.url || 'start.html';
  scr.appendChild(f);
  const frame = h('div', 'cmp-frame', fr.svg);
  dev.append(scr, frame);
  const label = h('div', 'cmp-label', `<b></b><span>${d.vw} × ${d.vh}</span>`);
  label.querySelector('b').textContent = d.name;
  const del = h('button', 'cmp-del', '<svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><path d="m5.5 5.5 9 9M14.5 5.5l-9 9"/></svg>');
  del.type = 'button';
  del.title = 'Quitar de la comparación';
  del.setAttribute('aria-label', 'Quitar de la comparación');
  del.addEventListener('click', () => {
    prefs.compareIds = compareIds().filter((id) => id !== d.id);
    if (!prefs.compareIds.length) prefs.compareIds = [state.device.id];
    savePrefs();
    renderCompare();
  });
  label.appendChild(del);
  card.append(dev, label);
  return { card, dev, fr, iframe: f };
}

function renderCompare() {
  const box = $('compare');
  const ids = compareIds();
  const row = h('div', 'cmp-row');
  const cards = ids.map((id, i) => cmpCard(findDevice(id), i));
  state.cmpFrames = cards.map((c) => c.iframe);
  cards.forEach((c) => row.appendChild(c.card));
  if (ids.length < CMP_MAX) {
    const add = h('button', 'cmp-add', '<svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12"/></svg><span>Agregar equipo</span>');
    add.type = 'button';
    add.id = 'cmpAdd';
    add.setAttribute('aria-haspopup', 'dialog');
    add.addEventListener('click', () => {
      renderDeviceList();
      if (togglePopover(el.devicePanel, add, 'center')) el.search.focus();
    });
    row.appendChild(add);
  }
  const note = h('p', 'cmp-sync', 'El desplazamiento va sincronizado entre los equipos.');
  box.replaceChildren(row, note);
  fitCompare(cards);
}

function fitCompare(cards) {
  const box = $('compare');
  if (!cards) cards = [...box.querySelectorAll('.cmp-card')].map((card) => ({ card, dev: card.querySelector('.cmp-dev'), fr: { width: parseFloat(card.querySelector('.cmp-dev').style.width), height: parseFloat(card.querySelector('.cmp-dev').style.height) } }));
  if (!cards.length) return;
  const gap = 34;
  const availW = box.clientWidth - 48 - (cards.length < CMP_MAX ? 150 : 0) - gap * (cards.length - 1);
  const availH = box.clientHeight - 40 - 44;
  const sumW = cards.reduce((a, c) => a + c.fr.width, 0);
  const maxH = Math.max(...cards.map((c) => c.fr.height));
  const k = Math.min(1, availW / sumW, availH / maxH);
  cards.forEach((c, i) => {
    c.dev.style.transform = `scale(${k})`;
    c.card.style.width = c.fr.width * k + 'px';
    c.card.style.marginRight = i < cards.length - 1 ? gap + 'px' : '0';
    c.dev.parentNode.style.height = '';
    c.dev.style.marginBottom = -(c.fr.height * (1 - k)) + 'px';
    c.dev.style.marginRight = -(c.fr.width * (1 - k)) + 'px';
  });
  const add = box.querySelector('.cmp-add');
  if (add) add.style.marginLeft = gap + 'px';
}

function setCompare(on) {
  if (on === state.compare) return;
  if (on && state.rec) stopRecord();
  if (on && state.inspect) setInspect(false);
  closePopover();
  state.compare = on;
  document.body.classList.toggle('compare', on);
  $('btnCompare').setAttribute('aria-pressed', String(on));
  const box = $('compare');
  if (on) {
    // El equipo principal se desmonta para que su página no siga corriendo detrás.
    el.view.replaceChildren();
    state.iframe = null;
    box.hidden = false;
    renderCompare();
    if (window.gsap) window.gsap.from(box.querySelectorAll('.cmp-card, .cmp-add'), { y: 40, opacity: 0, duration: 0.55, stagger: 0.07, ease: 'back.out(1.6)' });
  } else {
    box.replaceChildren();
    box.hidden = true;
    state.cmpFrames = [];
    layout();
    mountIframe();
    animateDevice('swap');
  }
}

// Un equipo de la comparación se desplazó: los demás van a la misma altura relativa.
function onCompareScroll(msg) {
  if (performance.now() < state.cmpSyncUntil && msg.cmp !== state.cmpLeader) return;
  state.cmpLeader = msg.cmp;
  state.cmpSyncUntil = performance.now() + 220;
  const ratio = msg.range > 0 ? Math.min(1, Math.max(0, msg.y / msg.range)) : 0;
  state.cmpFrames.forEach((_, i) => {
    if (i === msg.cmp) return;
    chrome.tabs.sendMessage(state.tabId, { type: 'bolsillo-cmd', cmd: 'scrollRatio', ratio, cmp: i }).catch(() => {});
  });
}

// ------------------------------------------------------------------ herramientas de desarrollo
function setInspect(on, tell = true) {
  if (on && state.compare) return;
  state.inspect = on;
  document.body.classList.toggle('inspecting', on);
  $('devInspect').setAttribute('aria-checked', String(on));
  if (tell) pageCmd({ cmd: 'inspect', on, lang: getLang() });
  if (on) toast('Inspector encendido: pasa el puntero por la página. Un clic copia los estilos.');
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (_) {
    // Sin foco en esta ventana: el permiso de portapapeles de la extensión permite este camino.
    const t = document.createElement('textarea');
    t.value = text;
    t.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.body.appendChild(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    return ok;
  }
}

function renderColors() {
  const box = $('devSwatches');
  box.replaceChildren();
  prefs.colors.forEach((c) => {
    const b = h('button');
    b.type = 'button';
    b.style.background = c;
    b.title = c;
    b.setAttribute('aria-label', c);
    b.dataset.c = c;
    box.appendChild(b);
  });
  $('devColors').hidden = !prefs.colors.length;
}

async function pickColor() {
  closePopover();
  if (!window.EyeDropper) {
    toast('Este navegador no trae el gotero de color.');
    return;
  }
  try {
    const { sRGBHex } = await new EyeDropper().open();
    const c = sRGBHex.toLowerCase();
    prefs.colors = [c, ...prefs.colors.filter((x) => x !== c)].slice(0, 12);
    savePrefs();
    renderColors();
    await copyText(c);
    toast(`Color ${c} copiado`);
  } catch (_) {
    // Se canceló con Esc.
  }
}

// ------------------------------------------------------------------ abrir en el celular (QR)
function renderQr() {
  const url = state.url;
  const box = $('qrCode');
  if (!url) {
    box.replaceChildren();
    $('qrUrl').textContent = '';
    $('qrHint').textContent = 'Abre una página primero.';
    return;
  }
  const qr = qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  $('qrUrl').textContent = url;
  const local = /^https?:\/\/(localhost|127\.[\d.]+|\[::1\]|[^/]+\.(local|test|localhost))(:|\/|$)/i.test(url);
  $('qrHint').textContent = local
    ? 'Esta dirección es de tu computador: el celular no la abre. Usa la IP del computador en tu red, por ejemplo 192.168.1.20 con el mismo puerto.'
    : 'Escanéalo con la cámara del celular.';
}

// ------------------------------------------------------------------ interfaz dentro de la pantalla
const UI_ICON = {
  back: '<path d="M14.5 5 8 12l6.5 7"/>',
  fwd: '<path d="M9.5 5 16 12l-6.5 7"/>',
  reload: '<path d="M19 12a7 7 0 1 1-2.2-5.1"/><path d="M18.5 3.5V8H14"/>',
  share: '<path d="M12 15V3.5M8 7l4-4 4 4"/><path d="M7 10.5H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-1"/>',
  book: '<path d="M12 6.5c-1.6-1.3-3.8-2-7-2v13c3.2 0 5.4.7 7 2 1.6-1.3 3.8-2 7-2v-13c-3.2 0-5.4.7-7 2zM12 6.5v13"/>',
  tabs: '<rect x="8" y="8" width="11.5" height="11.5" rx="2.6"/><path d="M5.6 15.5a2 2 0 0 1-1.1-1.8V7a2.5 2.5 0 0 1 2.5-2.5h6.7a2 2 0 0 1 1.8 1.1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  home: '<path d="M4.5 11 12 4.5l7.5 6.5"/><path d="M6.5 9.5V19h11V9.5"/>',
  more: '<circle cx="12" cy="5.5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="18.5" r="1.2" fill="currentColor"/>',
  lock: '<rect x="6" y="11" width="12" height="9" rx="2.2"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
};
const uiIcon = (name) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${UI_ICON[name]}</svg>`;
const uiBtn = (name, act, label) =>
  `<button type="button" ${act ? `data-act="${act}"` : 'tabindex="-1"'} aria-label="${label}">${uiIcon(name)}</button>`;

function sysIcons(k) {
  const s = (v) => Math.round(v * k * 10) / 10;
  const signal =
    `<svg width="${s(18)}" height="${s(12)}" viewBox="0 0 18 12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1"/>` +
    `<rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>`;
  const wifi =
    `<svg width="${s(16)}" height="${s(12)}" viewBox="0 0 16 12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round">` +
    `<path d="M1.2 4.3a9.8 9.8 0 0 1 13.6 0"/><path d="M3.9 7.1a5.9 5.9 0 0 1 8.2 0"/><circle cx="8" cy="10.2" r="1.3" fill="currentColor" stroke="none"/></svg>`;
  const battery =
    `<svg width="${s(27)}" height="${s(13)}" viewBox="0 0 27 13" fill="none"><rect x=".6" y=".6" width="22.8" height="11.8" rx="3.7" stroke="currentColor" stroke-opacity=".42" stroke-width="1.1"/>` +
    `<rect x="2.2" y="2.2" width="19.6" height="8.6" rx="2.3" fill="currentColor"/><rect x="24.8" y="4.2" width="1.9" height="4.6" rx=".95" fill="currentColor" fill-opacity=".45"/></svg>`;
  return { signal, wifi, battery };
}

function statusBar(L, fg) {
  const d = state.device;
  const H = L.statusH;
  const sb = h('div', 'sb');
  sb.style.height = H + 'px';
  sb.style.color = fg;
  const time = h('div', 'sb-time');
  time.textContent = clock();
  const icons = h('div', 'sb-icons');
  const c = d.cutout || { type: 'none' };

  if (d.os === 'android') {
    const cy = c.type === 'punch' && !state.landscape ? c.cy : H / 2;
    const ic = sysIcons(0.88);
    Object.assign(time.style, { left: (state.landscape ? L.safe.l + 16 : 22) + 'px', top: cy + 'px', font: '500 14px/1 Roboto, "Segoe UI", system-ui, sans-serif' });
    Object.assign(icons.style, { right: '20px', top: cy + 'px' });
    icons.innerHTML = ic.wifi + ic.signal + ic.battery;
  } else if (d.type === 'tablet') {
    const ic = sysIcons(0.85);
    Object.assign(time.style, { left: '18px', top: H / 2 + 'px', font: '600 12.5px/1 ' + UI_FONT });
    Object.assign(icons.style, { right: '16px', top: H / 2 + 'px' });
    icons.innerHTML = ic.wifi + ic.battery;
  } else if (c.type === 'island' || c.type === 'notch') {
    const ear = (L.W - c.w) / 2;
    const cy = c.type === 'island' ? c.top + c.h / 2 : H / 2 + 1;
    const ic = sysIcons(1);
    Object.assign(time.style, { left: '6px', width: ear - 6 + 'px', top: cy + 'px', font: '600 17px/1 ' + UI_FONT, letterSpacing: '-.01em' });
    Object.assign(icons.style, { right: '6px', width: ear - 6 + 'px', top: cy + 'px' });
    icons.innerHTML = ic.signal + ic.wifi + ic.battery;
  } else {
    // iPhone con botón de inicio: hora centrada.
    const ic = sysIcons(0.8);
    Object.assign(time.style, { left: '0', right: '0', top: H / 2 + 'px', font: '600 12px/1 ' + UI_FONT });
    Object.assign(icons.style, { right: '8px', top: H / 2 + 'px' });
    icons.innerHTML = ic.battery;
    const left = h('div', 'sb-icons', ic.signal + ic.wifi);
    Object.assign(left.style, { left: '8px', top: H / 2 + 'px' });
    sb.appendChild(left);
  }
  sb.append(time, icons);
  return sb;
}

function addressPill(mat, withReload) {
  const host = hostOf(state.url);
  const pill = h('div', 'bb-pill');
  pill.dataset.act = 'url';
  pill.style.background = mat.field;
  pill.innerHTML =
    (host ? `<span style="color:${mat.sub};display:grid">${uiIcon('lock')}</span>` : '') +
    `<span class="bb-host"></span>` +
    (withReload ? uiBtn('reload', 'reload', 'Recargar') : '');
  const label = pill.querySelector('.bb-host');
  label.textContent = host || 'Buscar o escribir una dirección';
  if (!host) label.style.color = mat.sub;
  return pill;
}

function renderChrome() {
  const d = state.device;
  const L = screenLayout(d, state.landscape, prefs.mode, state.collapsed && prefs.collapse);
  state.layout = L;
  Object.assign(el.view.style, {
    left: L.view.x + 'px', top: L.view.y + 'px', width: L.view.w + 'px', height: L.view.h + 'px',
  });

  const page = state.pageColor;
  const pageFg = luminance(page) < 0.45 ? '#ffffff' : '#0c0c10';
  // Las barras del navegador siguen al fondo de la página; la barra de estado, a su theme-color.
  const mat = luminance(state.pageBg) < 0.45
    ? { bg: '#1b1b1f', fg: '#f3f3f6', field: '#2e2e34', sub: '#a3a3ad', line: 'rgba(255,255,255,.1)' }
    : { bg: '#f5f5f8', fg: '#17171c', field: '#e5e5eb', sub: '#6c6c76', line: 'rgba(0,0,0,.1)' };
  const ios = d.os !== 'android';
  const browser = prefs.mode === 'browser';
  el.screen.style.background = page;
  el.ui.replaceChildren();
  renderFold(L);
  renderGuides(L);

  const block = (css, bg) => {
    const b = h('div', 'ui-block');
    Object.assign(b.style, css, { background: bg });
    el.ui.appendChild(b);
    return b;
  };

  if (prefs.mode !== 'full') {
    // En Android el navegador pinta la barra de estado con el color de su propia barra.
    const statusBg = browser && !ios ? mat.bg : page;
    const statusFg = browser && !ios ? mat.fg : pageFg;
    if (L.left) block({ left: 0, top: 0, bottom: 0, width: L.left + 'px' }, page);
    if (L.right) block({ right: 0, top: 0, bottom: 0, width: L.right + 'px' }, page);
    if (L.top) block({ left: 0, right: 0, top: 0, height: L.top + 'px' }, browser && L.bar !== 'ios-phone' ? mat.bg : page);
    if (L.statusH) block({ left: 0, right: 0, top: 0, height: L.statusH + 'px' }, statusBg);
    if (L.bottom) block({ left: 0, right: 0, bottom: 0, height: L.bottom + 'px' }, browser ? mat.bg : page);
    if (L.statusH >= 20) el.ui.appendChild(statusBar(L, statusFg));

    // Barras del navegador
    if (L.bar === 'ios-phone') {
      const bb = h('div', 'bb bb-ios');
      Object.assign(bb.style, { bottom: L.safe.b + 'px', height: L.bottom - L.safe.b + 'px', color: mat.fg, borderTop: `1px solid ${mat.line}` });
      if (L.collapsed) {
        // Barra reducida: solo el dominio. Un clic la vuelve a abrir.
        bb.className = 'bb bb-mini';
        bb.dataset.act = 'expand';
        const host = h('span', 'bb-mini-host');
        host.textContent = hostOf(state.url);
        bb.appendChild(host);
      } else {
        const tools = h('div', 'bb-tools',
          uiBtn('back', 'back', 'Atrás') + uiBtn('fwd', 'fwd', 'Adelante') + uiBtn('share', '', 'Compartir') +
          uiBtn('book', '', 'Marcadores') + uiBtn('tabs', '', 'Pestañas'));
        bb.append(addressPill(mat, true), tools);
      }
      el.ui.appendChild(bb);
    } else if (L.bar === 'ios-land' || L.bar === 'ipad') {
      const bb = h('div', 'bb bb-row' + (L.bar === 'ipad' ? ' center' : ''));
      const top = L.bar === 'ipad' ? L.statusH : 0;
      Object.assign(bb.style, {
        top: top + 'px', height: L.top - top + 'px', color: mat.fg,
        padding: `0 ${Math.max(10, L.safe.r + 6)}px 0 ${Math.max(10, L.safe.l + 6)}px`,
        borderBottom: `1px solid ${mat.line}`,
      });
      bb.innerHTML = uiBtn('back', 'back', 'Atrás') + uiBtn('fwd', 'fwd', 'Adelante');
      bb.appendChild(addressPill(mat, true));
      bb.insertAdjacentHTML('beforeend',
        uiBtn('share', '', 'Compartir') + (L.bar === 'ipad' ? uiBtn('plus', '', 'Nueva pestaña') : '') + uiBtn('tabs', '', 'Pestañas'));
      el.ui.appendChild(bb);
    } else if (L.bar === 'android' && !L.collapsed) {
      const bb = h('div', 'bb bb-row bb-android');
      Object.assign(bb.style, {
        top: L.statusH + 'px', height: L.top - L.statusH + 'px', color: mat.fg,
        padding: `0 6px 0 ${Math.max(6, L.safe.l)}px`,
      });
      bb.innerHTML = uiBtn('home', '', 'Página de inicio');
      bb.appendChild(addressPill(mat, false));
      bb.insertAdjacentHTML('beforeend',
        `<button type="button" tabindex="-1" aria-label="Pestañas"><span class="bb-tabs">1</span></button>` + uiBtn('more', '', 'Más'));
      el.ui.appendChild(bb);
    }

    // Indicador de inicio
    if (L.indicator) {
      const ind = h('div', 'ui-ind');
      const overPage = L.bottom === 0;
      const color = overPage ? pageFg : browser ? mat.fg : pageFg;
      const tablet = d.type === 'tablet';
      const w = ios ? (tablet ? Math.min(300, L.W * 0.26) : state.landscape ? L.W * 0.26 : L.W * 0.354) : tablet ? 120 : 108;
      Object.assign(ind.style, {
        width: Math.round(w) + 'px', height: (ios ? 5 : 4) + 'px', bottom: (ios ? (tablet ? 7 : 8) : 10) + 'px',
        background: color, opacity: ios ? '.92' : '.7',
      });
      el.ui.appendChild(ind);
    }
  }

  // Teclado en pantalla
  state.kbH = 0;
  const kbOpen = state.kb.manual || (prefs.kbAuto && state.kb.open);
  if (kbOpen || state.kbShown) {
    const dark = luminance(state.pageBg) < 0.45;
    const kh = Math.min(keyboardHeight(d, state.landscape, L.safe), Math.round(L.H * 0.62));
    state.kbH = kh;
    const kb = h('div', keyboardClass({ ios, dark }),
      buildKeyboard({
        ios, numeric: state.kb.numeric && state.kb.open, safeB: L.safe.b, indicator: !d.home,
        layer: state.kb.layer, shift: state.kb.shift, en: getLang() === 'en',
      }));
    kb.style.height = kh + 'px';
    if (L.safe.l || L.safe.r) kb.style.padding = `0 ${L.safe.r}px 0 ${L.safe.l}px`;
    if (kbOpen && !state.kbShown) kb.classList.add('kb-in'); // sube solo la primera vez
    if (!kbOpen) {
      // Se cerró: baja y se quita.
      state.kbH = 0;
      kb.classList.add('kb-out');
      setTimeout(() => kb.remove(), 210);
    }
    el.ui.appendChild(kb);
  }
  state.kbShown = kbOpen;

  // Áreas seguras
  el.safeOv.replaceChildren();
  el.safeOv.hidden = !prefs.safe;
  if (prefs.safe) {
    const s = L.safe;
    const band = (cls, css, px) => {
      const b = h('div', 'safe-band ' + cls, `<span>${px}</span>`);
      Object.assign(b.style, css);
      el.safeOv.appendChild(b);
    };
    if (s.t) band('t', { left: 0, right: 0, top: 0, height: s.t + 'px' }, s.t);
    if (s.b) band('b', { left: 0, right: 0, bottom: 0, height: s.b + 'px' }, s.b);
    if (s.l) band('l', { left: 0, top: s.t + 'px', bottom: s.b + 'px', width: s.l + 'px' }, s.l);
    if (s.r) band('r', { right: 0, top: s.t + 'px', bottom: s.b + 'px', width: s.r + 'px' }, s.r);
  }
}

// Las barras dibujadas aparecen con un fundido cuando cambia la vista o se encogen.
let fadeTimer = 0;
function fadeChrome() {
  el.ui.classList.add('ui-anim');
  clearTimeout(fadeTimer);
  fadeTimer = setTimeout(() => el.ui.classList.remove('ui-anim'), 320);
}

// El teclado físico marca la tecla correspondiente del teclado en pantalla.
const KEY_NAMES = { Backspace: 'back', Enter: 'enter', Shift: 'shift' };
function findKey(key) {
  const kb = el.ui.querySelector('.kb:not(.kb-out)');
  if (!kb) return null;
  const k = KEY_NAMES[key] || key;
  for (const b of kb.querySelectorAll('.kb-key')) {
    const dk = b.dataset.k;
    if (dk === k || (k.length === 1 && dk.length === 1 && dk.toLowerCase() === k.toLowerCase())) return b;
  }
  return null;
}
function keyFx(key, down) {
  let b = findKey(key);
  if (!b && down && key.length === 1 && !el.ui.querySelector('.kb-num')) {
    // La tecla está en la otra capa (letras o números y símbolos): se cambia sola.
    const want = /\p{L}/u.test(key) ? 'abc' : 'sym';
    if (state.kb.layer !== want && el.ui.querySelector('.kb:not(.kb-out)')) {
      state.kb.layer = want;
      renderChrome();
      b = findKey(key);
    }
  }
  if (!b) return;
  clearTimeout(b._fx);
  if (down) {
    b.classList.add('kb-hit');
    b._fx = setTimeout(() => b.classList.remove('kb-hit'), 280);
  } else {
    b._fx = setTimeout(() => b.classList.remove('kb-hit'), 70);
  }
}

function setPageColor(color, bg) {
  const hex = toHex(color);
  const bgHex = toHex(bg || color);
  if (hex === state.pageColor && bgHex === state.pageBg) return;
  state.pageColor = hex;
  state.pageBg = bgHex;
  if (state.frame) renderChrome();
}

function setMode(mode) {
  prefs.mode = mode;
  savePrefs();
  markSeg(el.segView, mode);
  fadeChrome();
  renderChrome();
  renderReadout();
  renderInspector();
  renderSettings();
}

// ------------------------------------------------------------------ inspector
const TAILWIND = [[1536, '2xl'], [1280, 'xl'], [1024, 'lg'], [768, 'md'], [640, 'sm'], [0, 'base']];
const BOOTSTRAP = [[1400, 'xxl'], [1200, 'xl'], [992, 'lg'], [768, 'md'], [576, 'sm'], [0, 'xs']];
const breakpoint = (w, table) => table.find(([min]) => w >= min)[1];

function specs() {
  const d = state.device;
  const vp = viewport();
  const L = state.layout;
  const s = L.safe;
  return {
    d, vp, L, s,
    safeW: vp.w - s.l - s.r,
    safeH: vp.h - s.t - s.b,
    res: state.landscape ? [d.res[1], d.res[0]] : d.res,
    ua: userAgentFor(d, CHROME_MAJOR).ua,
  };
}

function renderInspector() {
  el.inspector.hidden = !prefs.inspector;
  el.btnInspector.setAttribute('aria-pressed', String(!!prefs.inspector));
  if (!prefs.inspector || !state.layout) return;
  const { d, vp, L, s, safeW, safeH, res, ua } = specs();
  el.inspName.textContent = d.name;
  el.inspSub.textContent = `${d.brand}${d.year ? ', ' + d.year : ''}. ${state.landscape ? 'Horizontal' : 'Vertical'}.`;
  const row = (k, v) => `<div class="insp-row"><dt>${k}</dt><dd>${v}</dd></div>`;
  el.inspBody.innerHTML =
    `<h3 class="insp-group"><i style="background:#8a93a6"></i>Pantalla</h3><dl>` +
    row('Tamaño lógico', `${vp.w} × ${vp.h} px`) +
    row('Resolución', `${res[0]} × ${res[1]} px`) +
    row('Densidad', `${comma(d.dpr)}x, ${ppi(d)} ppi`) +
    row('Diagonal', fmtInches(d.diag)) +
    `</dl><h3 class="insp-group"><i style="background:var(--accent)"></i>Página en vista ${MODE_NAMES[prefs.mode]}</h3><dl>` +
    row('Viewport', `${L.view.w} × ${L.view.h} px`) +
    row('Barras', `${L.top} arriba, ${L.bottom} abajo`) +
    row('Corte de Tailwind', breakpoint(L.view.w, TAILWIND)) +
    row('Corte de Bootstrap', breakpoint(L.view.w, BOOTSTRAP)) +
    `</dl><h3 class="insp-group"><i style="background:rgb(var(--safe));opacity:.55"></i>Áreas seguras</h3><dl>` +
    row('Zona segura', `${safeW} × ${safeH} px`) +
    row('Arriba', s.t + ' px') + row('Abajo', s.b + ' px') + row('Izquierda', s.l + ' px') + row('Derecha', s.r + ' px') +
    `</dl><h3 class="insp-group"><i style="background:#8a93a6"></i>User-Agent</h3><p class="insp-ua"></p>`;
  el.inspBody.querySelector('.insp-ua').textContent = ua;
}

async function copySpecs() {
  const { d, vp, L, s, safeW, safeH, res, ua } = specs();
  const text = [
    `${d.name} (${state.landscape ? 'horizontal' : 'vertical'})`,
    `Tamaño lógico: ${vp.w} × ${vp.h} px`,
    `Resolución: ${res[0]} × ${res[1]} px`,
    `Densidad: ${comma(d.dpr)}x, ${ppi(d)} ppi`,
    `Viewport de la página (${MODE_NAMES[prefs.mode]}): ${L.view.w} × ${L.view.h} px`,
    `Cortes: Tailwind ${breakpoint(L.view.w, TAILWIND)}, Bootstrap ${breakpoint(L.view.w, BOOTSTRAP)}`,
    `Zona segura: ${safeW} × ${safeH} px`,
    `Áreas seguras: arriba ${s.t}, abajo ${s.b}, izquierda ${s.l}, derecha ${s.r}`,
    `User-Agent: ${ua}`,
  ].join('\n');
  try {
    await navigator.clipboard.writeText(text);
    toast('Medidas copiadas');
  } catch (e) {
    toast('No se pudieron copiar las medidas: ' + e.message);
  }
}

// ------------------------------------------------------------------ navegación
function normalizeUrl(raw) {
  const s = raw.trim();
  if (!s) return '';
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) return s;
  const local = /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|\[::1\]|[^\s/:]+\.(local|test|localhost))(:\d+)?(\/|$)/i;
  return (local.test(s) ? 'http://' : 'https://') + s;
}

// Nombre de la pestaña: "Bolsillo" y el título de la página simulada (o su dominio mientras llega).
function currentLang() {
  return prefs.lang === 'en' || prefs.lang === 'es' ? prefs.lang : autoLang();
}

function setTabTitle() {
  const page = state.url ? state.pageTitle || hostOf(state.url) : '';
  document.title = page ? 'Bolsillo · ' + page : 'Bolsillo';
}

// Sale del simulador: la misma pestaña vuelve a la página normal, ya sin las reglas del equipo.
async function exitSimulator() {
  if (!/^https?:\/\//i.test(state.url || '')) {
    toast('No hay una página cargada a la cual volver.');
    return;
  }
  if (state.rec) await stopRecord();
  closePopover();
  await playExit();
  const base = (state.tabId % 500000000) * 2;
  try {
    await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [base + 1, base + 2] });
  } catch (_) {}
  location.replace(state.url);
}

function setUrl(url) {
  const changedHost = hostOf(url) !== hostOf(state.url);
  state.url = url;
  if (changedHost && state.frame && !state.compare && !state.capturing && !state.rec) {
    const saved = siteChoice(url);
    if (saved) {
      state.landscape = !!saved.l;
      prefs.landscape = state.landscape;
      setTimeout(() => {
        setDevice(saved.id);
        toast(`Equipo recordado para ${siteKey(url)}: ${findDevice(saved.id).name}`);
      }, 0);
    }
  }
  if (document.activeElement !== el.url) el.url.value = url;
  try {
    const u = new URL(location.href);
    if (url) u.searchParams.set('url', url);
    else u.searchParams.delete('url');
    history.replaceState(null, '', u);
    setTabTitle();
  } catch (_) {}
  if (changedHost && state.frame) renderChrome();
}

function navigate(raw) {
  const url = normalizeUrl(raw);
  if (!url) return;
  setUrl(url);
  el.url.value = url;
  if (state.compare) state.cmpFrames.forEach((f) => (f.src = url));
  else if (state.iframe) state.iframe.src = url;
  else mountIframe();
}

function reload() {
  if (state.compare) state.cmpFrames.forEach((f) => (f.src = state.url || 'start.html'));
  else if (state.url && state.iframe) state.iframe.src = state.url;
}

function onFrameNavigation(details) {
  if (details.tabId !== state.tabId) return;
  if (details.frameId === 0 || details.parentFrameId !== 0) return;
  if (!/^https?:|^file:/i.test(details.url)) return;
  setUrl(details.url);
}

// Una página nueva empieza arriba, con las barras completas y sin teclado.
function onFrameCommitted(details) {
  if (details.tabId !== state.tabId) return;
  if (details.frameId === 0 || details.parentFrameId !== 0) return;
  // La página nueva arranca sin inspector: se vuelve a encender cuando cargue.
  if (state.inspect && !state.compare) setTimeout(() => state.inspect && pageCmd({ cmd: 'inspect', on: true, lang: getLang() }), 700);
  if (state.collapsed || state.kb.open) {
    state.collapsed = false;
    state.kb.open = false;
    renderChrome();
    renderReadout();
  }
}

// La página avisa cuánto se desplazó: al bajar se encogen las barras del navegador y al subir vuelven.
function onPageScroll(msg) {
  if (!prefs.collapse || prefs.mode !== 'browser' || state.capturing) return;
  const now = performance.now();
  if (now < state.scrollQuietUntil) return;
  let next = state.collapsed;
  if (!state.collapsed && msg.dy > 0 && msg.y > 80 && msg.range > 260) next = true;
  else if (state.collapsed && (msg.dy < -6 || msg.y <= 0)) next = false;
  if (next === state.collapsed) return;
  state.collapsed = next;
  // El cambio de alto mueve la página: se ignoran los avisos que eso mismo provoca.
  state.scrollQuietUntil = now + 450;
  fadeChrome();
  renderChrome();
  renderReadout();
  renderInspector();
}

// ------------------------------------------------------------------ paneles
function placePopover(panel, anchor, align) {
  panel.hidden = false;
  // Se mide sin restos de una colocación anterior.
  panel.style.top = '';
  panel.style.bottom = '';
  panel.style.maxHeight = '';
  const a = anchor.getBoundingClientRect();
  const p = panel.getBoundingClientRect();
  let left = align === 'center' ? a.left + a.width / 2 - p.width / 2 : a.right - p.width;
  left = Math.max(8, Math.min(left, window.innerWidth - p.width - 8));
  panel.style.left = Math.round(left) + 'px';

  const gap = 10;
  const below = window.innerHeight - a.bottom - gap - 8; // espacio libre debajo del botón
  const above = a.top - gap - 8; // y encima
  if (p.height <= below || below >= above) {
    panel.style.top = Math.round(a.bottom + gap) + 'px';
    panel.style.maxHeight = Math.max(160, Math.floor(below)) + 'px';
  } else {
    // No cabe debajo: se ancla por abajo para que crezca hacia arriba y nunca se salga de la ventana.
    panel.style.top = 'auto';
    panel.style.bottom = Math.round(window.innerHeight - a.top + gap) + 'px';
    panel.style.maxHeight = Math.max(160, Math.floor(above)) + 'px';
  }
}

function closePopover() {
  const open = state.openPopover;
  if (!open) return;
  if (open.panel.classList.contains('drawer')) {
    // El panel lateral sale deslizándose; se oculta al terminar.
    const p = open.panel;
    p.classList.remove('open');
    p.classList.add('closing');
    setTimeout(() => {
      if (p.classList.contains('closing')) {
        p.classList.remove('closing');
        p.hidden = true;
      }
    }, 190);
  } else open.panel.hidden = true;
  open.anchor.setAttribute('aria-expanded', 'false');
  state.openPopover = null;
}

function togglePopover(panel, anchor, align) {
  const same = state.openPopover && state.openPopover.panel === panel;
  closePopover();
  if (same) return false;
  if (panel.classList.contains('drawer')) {
    panel.classList.remove('closing');
    panel.hidden = false;
    panel.classList.add('open');
  } else placePopover(panel, anchor, align);
  anchor.setAttribute('aria-expanded', 'true');
  state.openPopover = { panel, anchor };
  return true;
}

const STAR =
  '<svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><path d="m10 2.8 2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 8l5-.7z"/></svg>';

function matchesFilter(d) {
  switch (state.filter) {
    case 'telefonos': return d.type === 'phone';
    case 'tablets': return d.type === 'tablet';
    case 'apple': return d.brand === 'Apple';
    case 'android': return d.os === 'android';
    default: return true;
  }
}

function deviceRow(d) {
  const row = h('div', 'dev-row');
  if (d.id === state.device.id || d.pair === state.device.id) row.setAttribute('aria-current', 'true');

  const pick = h('button', 'dev-pick',
    `<span class="dev-mini">${buildMini(d, d.type === 'tablet' ? 26 : 30)}</span>` +
    `<span class="dev-text"><span class="dev-name"></span><span class="dev-sub">${d.brand}${d.year ? ', ' + d.year : ''}${d.foldable ? '<span class="badge">Plegable</span>' : ''}</span></span>` +
    `<span class="dev-dims">${d.vw} × ${d.vh}</span>` +
    `<span class="dev-dpr">${comma(d.dpr)}x</span>`);
  pick.type = 'button';
  pick.dataset.id = d.id;
  pick.querySelector('.dev-name').textContent = d.name;

  const fav = h('button', 'dev-fav', STAR);
  fav.type = 'button';
  fav.dataset.fav = d.id;
  const isFav = prefs.favorites.includes(d.id);
  fav.setAttribute('aria-pressed', String(isFav));
  fav.setAttribute('aria-label', (isFav ? 'Quitar de favoritos: ' : 'Agregar a favoritos: ') + d.name);

  row.append(pick, fav);
  if (d.custom) {
    const del = h('button', 'dev-del',
      '<svg class="ico" viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 6h11M8 6V4.5h4V6M6 6l.7 9.5h6.6L14 6"/></svg>');
    del.type = 'button';
    del.dataset.del = d.id;
    del.setAttribute('aria-label', 'Eliminar ' + d.name);
    row.appendChild(del);
  }
  return row;
}

function renderDeviceList() {
  const q = el.search.value.trim().toLowerCase();
  const list = allDevices().filter((d) => !d.hidden && matchesFilter(d) && (!q || `${d.name} ${d.brand}`.toLowerCase().includes(q)));
  el.deviceList.replaceChildren();
  if (!list.length) {
    const p = h('p', 'empty');
    p.textContent = 'Ningún dispositivo coincide. Prueba con otro nombre o quita el filtro.';
    el.deviceList.appendChild(p);
    return;
  }
  const groups = [
    ['Favoritos', list.filter((d) => prefs.favorites.includes(d.id))],
    ['Creados por ti', list.filter((d) => d.custom && !prefs.favorites.includes(d.id))],
    ['Teléfonos', list.filter((d) => !d.custom && d.type === 'phone' && !prefs.favorites.includes(d.id))],
    ['Tablets', list.filter((d) => !d.custom && d.type === 'tablet' && !prefs.favorites.includes(d.id))],
  ];
  for (const [title, items] of groups) {
    if (!items.length) continue;
    const t = h('h2', 'group-title');
    t.textContent = title;
    el.deviceList.appendChild(t);
    items.forEach((d) => el.deviceList.appendChild(deviceRow(d)));
  }
}

function markSeg(seg, value) {
  seg.querySelectorAll('button').forEach((b) => {
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(b.dataset.v === String(value)));
  });
}

function renderSettings() {
  const d = state.device;
  const cur = currentFinish();
  el.swatches.replaceChildren();
  d.finishes.forEach((f) => {
    const b = h('button', 'swatch');
    b.type = 'button';
    b.style.background = f.hex;
    b.title = f.name;
    b.dataset.hex = f.hex;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', f.name);
    b.setAttribute('aria-checked', String(f.hex === cur));
    el.swatches.appendChild(b);
  });
  markSeg(el.segZoom, prefs.zoom);
  markSeg(el.segRes, prefs.captureScale);
  markSeg(el.segTheme, prefs.theme);
  markSeg(el.segFps, prefs.recFps);
  markSeg(el.segRecQ, prefs.recQuality);
  markSeg(el.segRecFmt, prefs.recFormat);
  markSeg($('segRecScale'), prefs.recScale);

  el.chkTouch.checked = !!prefs.touch;
  el.chkKbAuto.checked = !!prefs.kbAuto;
  el.chkCollapse.checked = !!prefs.collapse;
  el.chkFixedTime.checked = !!prefs.fixedTime;
  el.chkAnnotate.checked = !!prefs.annotate;
  $('chkIntro').checked = prefs.intro !== false;
  markSeg($('segCapMode'), prefs.capMode);
  $('capModeHint').textContent = prefs.capMode === 'exacta'
    ? 'Exacta: la página se agranda un momento y se fotografía tal cual se ve. Sale idéntica, incluido lo que dibuja con canvas o video.'
    : 'En segundo plano: la página se dibuja aparte, sin moverse en pantalla. Casi siempre sale igual; si algo no aparece (un video, un mapa), usa Exacta.';
  $('chkRulers').checked = !!prefs.rulers;
  $('chkGrid').checked = !!prefs.grid;
  $('chkSite').checked = prefs.rememberSite !== false;
  markSeg($('segGrid'), prefs.gridSize);
  markSeg($('segLang'), currentLang());
  el.capBgColor.value = prefs.capBgColor;
  el.capBgs.querySelectorAll('.swatch').forEach((b) => {
    const v = b.dataset.v || 'custom';
    b.setAttribute('aria-checked', String(v === prefs.capBg));
    if (b.dataset.v) b.setAttribute('role', 'radio');
  });
  const vp = viewport();
  const k = prefs.captureScale;
  el.resHint.textContent = `La pantalla sale de ${Math.round(vp.w * k)} × ${Math.round(vp.h * k)} px.`;
}

// ------------------------------------------------------------------ capturas
async function grabVisible() {
  const wait = 560 - (performance.now() - state.lastGrab); // Chrome permite dos capturas por segundo
  if (wait > 0) await sleep(wait);
  let dataUrl;
  try {
    dataUrl = await chrome.tabs.captureVisibleTab(state.windowId, { format: 'png' });
  } catch (e) {
    await sleep(800);
    dataUrl = await chrome.tabs.captureVisibleTab(state.windowId, { format: 'png' });
  }
  state.lastGrab = performance.now();
  const blob = await (await fetch(dataUrl)).blob();
  return createImageBitmap(blob);
}

// Fotografía por partes un rectángulo de la pantalla del dispositivo (en px CSS del equipo)
// y las une. Devuelve un canvas de w*dpr por h*dpr.
async function grabRegion(ox, oy, w, h2) {
  const A = window.devicePixelRatio;
  const outW = Math.round(w * A);
  const outH = Math.round(h2 * A);
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  const stepX = Math.max(64, Math.floor(window.innerWidth * A) - 4);
  const stepY = Math.max(64, Math.floor(window.innerHeight * A) - 4);
  const total = Math.ceil(outW / stepX) * Math.ceil(outH / stepY);
  let n = 0;
  for (let py = 0; py < outH; py += stepY) {
    for (let px = 0; px < outW; px += stepX) {
      // El aviso va a la derecha de la pantalla, donde no entra en la foto; si no cabe, no se muestra.
      const edge = w - px / A;
      n++;
      el.capNoteStep.textContent = total > 1 ? `Parte ${n} de ${total}` : '';
      el.capNote.style.left = edge + 28 + 'px';
      el.capNote.hidden = window.innerWidth - edge < 240;
      el.screen.style.setProperty('--cx', -(ox + px / A) + 'px');
      el.screen.style.setProperty('--cy', -(oy + py / A) + 'px');
      await nextFrame();
      await nextFrame();
      await sleep(140);
      const bmp = await grabVisible();
      const ratio = bmp.width / (window.innerWidth * A);
      const cw = Math.min(stepX, outW - px);
      const ch = Math.min(stepY, outH - py);
      ctx.drawImage(bmp, 0, 0, cw * ratio, ch * ratio, px, py, cw, ch);
      bmp.close();
    }
  }
  return canvas;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo dibujar el marco'));
    img.src = src;
  });
}

const CAP_BGS = {
  white: ['#ffffff'], light: ['#eef0f4'], gray: ['#c8ccd3'], ink: ['#12141a'],
};
function paintBackground(ctx, w, h2) {
  const colors = prefs.capBg === 'custom' ? [prefs.capBgColor] : CAP_BGS[prefs.capBg];
  if (!colors) return false;
  if (colors.length === 1) ctx.fillStyle = colors[0];
  else {
    const g = ctx.createLinearGradient(0, 0, w, h2);
    g.addColorStop(0, colors[0]);
    g.addColorStop(1, colors[1]);
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, w, h2);
  return true;
}
function frameImage(pixelWidth, pixelHeight) {
  const fr = buildFrame(state.device, {
    landscape: state.landscape, finish: currentFinish(), pixelWidth, pixelHeight,
  });
  return loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(fr.svg)).then((img) => ({ fr, img }));
}

async function composeWithFrame(shot, base) {
  const A = shot.width / base.screen.w;
  const fw = Math.round(base.width * A);
  const fh = Math.round(base.height * A);
  const { fr, img } = await frameImage(fw, fh);
  const hasBg = prefs.capBg !== 'none';
  const pad = hasBg ? Math.round(Math.max(fw, fh) * 0.09) : 0;
  const canvas = document.createElement('canvas');
  canvas.width = fw + pad * 2;
  canvas.height = fh + pad * 2;
  const ctx = canvas.getContext('2d');
  if (hasBg && paintBackground(ctx, canvas.width, canvas.height)) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, .38)';
    ctx.shadowBlur = pad * 0.9;
    ctx.shadowOffsetY = pad * 0.28;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.roundRect(pad + fr.body.x * A, pad + fr.body.y * A, fr.body.w * A, fr.body.h * A, fr.body.r * A);
    ctx.fill();
    ctx.restore();
  }
  const sx = pad + Math.round(fr.screen.x * A);
  const sy = pad + Math.round(fr.screen.y * A);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(sx, sy, shot.width, shot.height, fr.screen.r * A);
  ctx.clip();
  ctx.drawImage(shot, sx, sy);
  ctx.restore();
  ctx.drawImage(img, pad, pad, fw, fh);
  return canvas;
}

function stamp() {
  const d = new Date();
  const p = (v) => String(v).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
function saveBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 15000);
}

// Entra al modo captura (solo la pantalla, a la resolución pedida), corre el trabajo y lo deja todo como estaba.
async function captureSession(want, work) {
  state.capturing = true;
  el.split.setAttribute('aria-busy', 'true');
  let z0 = 1;
  try {
    z0 = await chrome.tabs.getZoom(state.tabId);
  } catch (_) {}
  const native = window.devicePixelRatio / z0;
  const z = Math.min(5, Math.max(0.25, want / native));
  const zoomed = Math.abs(z - z0) > 0.01;
  let result = null;
  let error = null;
  document.body.classList.add('capturing');
  try {
    if (zoomed) {
      await chrome.tabs.setZoom(state.tabId, z);
      await waitFor(() => Math.abs(window.devicePixelRatio - native * z) < 0.02, 2500);
    }
    await sleep(380);
    result = await work();
  } catch (e) {
    error = e;
  } finally {
    el.capNote.hidden = true;
    document.body.classList.remove('capturing');
    el.screen.style.removeProperty('--cx');
    el.screen.style.removeProperty('--cy');
    if (zoomed) {
      try {
        await chrome.tabs.setZoom(state.tabId, z0);
        await waitFor(() => Math.abs(window.devicePixelRatio - native * z0) < 0.02, 2500);
      } catch (_) {}
    }
    state.capturing = false;
    el.split.removeAttribute('aria-busy');
    fit();
  }
  return { result, error };
}

async function deliver(canvas, label, dest) {
  el.toast.classList.remove('show'); // quita el aviso de "Tomando la captura…"
  if (dest === 'annotate') {
    openAnnotator(canvas, {
      onSave: (out) => deliver(out, label + '_anotada', 'file'),
      onCopy: (out) => deliver(out, label, 'clipboard'),
    });
    return;
  }
  try {
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    if (dest === 'clipboard') {
      window.focus();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast(`Captura copiada, ${canvas.width} × ${canvas.height} px`);
    } else {
      const vp = viewport();
      saveBlob(blob, `bolsillo_${state.device.id}_${vp.w}x${vp.h}_${label}_${stamp()}.png`);
      toast(`Captura guardada, ${canvas.width} × ${canvas.height} px`);
    }
  } catch (e) {
    toast('No se pudo guardar la captura: ' + e.message);
  }
}

// ------------------------------------------------------------------ captura en segundo plano
// La página se dibuja aparte, con modern-screenshot (lib/modern-screenshot.js, MIT), sin agrandar
// nada en pantalla: se inyecta en el marco de la página, que se pinta a sí mismo a la escala
// pedida. Encima se ponen la barra de estado, las barras del navegador y el teclado del simulador.
async function pageRender(scale, full, maxPx) {
  try {
    const ms = globalThis.modernScreenshot;
    const de = document.documentElement;
    const body = document.body;
    const W = innerWidth;
    const H = full ? Math.max(de.scrollHeight, body ? body.scrollHeight : 0) : innerHeight;
    const k = full ? Math.max(0.5, Math.min(scale, maxPx / H)) : scale;
    const opaque = (c) => c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c);
    const bg = [body, de].map((e) => e && getComputedStyle(e).backgroundColor).find(opaque) || '#ffffff';
    const sx = scrollX;
    const sy = scrollY;
    // Las imágenes diferidas que todavía no cargaron se piden ya; si no, la captura las espera en vano.
    document.querySelectorAll('img[loading="lazy"]').forEach((img) => {
      if (!img.complete) img.loading = 'eager';
    });
    const fetchFn = (url) =>
      new Promise((res) => {
        try {
          if (new URL(url, location.href).origin === location.origin) return res(false);
          chrome.runtime.sendMessage({ type: 'bolsillo-fetch', url }, (r) => res(r && r.data ? r.data : false));
        } catch (_) {
          res(false);
        }
      });
    const canvas = await ms.domToCanvas(de, {
      width: W, height: H, scale: k, backgroundColor: bg, fetchFn, timeout: 4000,
      filter: (n) => !(n.nodeType === 1 && /^BOLSILLO-/.test(n.tagName)),
      onCloneNode: (root) => {
        if (full || !root || !root.style) return;
        root.style.height = H + 'px';
        root.style.overflow = 'hidden';
        const b = root.querySelector && root.querySelector('body');
        if (b) {
          b.style.position = 'relative';
          b.style.top = -sy + 'px';
          b.style.left = -sx + 'px';
        }
      },
    });
    return { url: canvas.toDataURL('image/png'), k };
  } catch (e) {
    return { error: String((e && e.message) || e) };
  }
}

const withTimeout = (p, ms, msg) =>
  Promise.race([p, new Promise((_, reject) => setTimeout(() => reject(new Error(msg)), ms))]);

async function renderPageImage(scale, full = false) {
  return withTimeout(renderPageImageNow(scale, full), full ? 30000 : 10000, 'la página tardó demasiado');
}

async function renderPageImageNow(scale, full) {
  const frames = await chrome.webNavigation.getAllFrames({ tabId: state.tabId });
  const f = frames && frames.find((x) => x.parentFrameId === 0 && /^(https?|file):/i.test(x.url));
  if (!f) throw new Error('la página no está lista');
  const target = { tabId: state.tabId, frameIds: [f.frameId] };
  await chrome.scripting.executeScript({ target, files: ['lib/modern-screenshot.js'] });
  const [r] = await chrome.scripting.executeScript({ target, func: pageRender, args: [scale, full, 16000] });
  const out = r && r.result;
  if (!out || out.error || !out.url) throw new Error((out && out.error) || 'sin imagen');
  return { img: await loadImage(out.url), k: out.k };
}

// Foto rápida de la pantalla del equipo tal como se ve, sin agrandar nada (sirve para comprobar
// que la captura en segundo plano salió bien).
async function grabVisibleScreen() {
  const dataUrl = await chrome.tabs.captureVisibleTab(state.windowId, { format: 'png' });
  state.lastGrab = performance.now();
  const img = await loadImage(dataUrl);
  const r = el.screen.getBoundingClientRect();
  const k = img.naturalWidth / window.innerWidth;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(r.width * k));
  c.height = Math.max(1, Math.round(r.height * k));
  c.getContext('2d').drawImage(img, r.left * k, r.top * k, r.width * k, r.height * k, 0, 0, c.width, c.height);
  return c;
}

// Diferencia media (0 a 255) entre dos imágenes reducidas a una cuadrícula pequeña.
// Solo se compara la zona de la página (rect en fracciones del ancho y alto de la pantalla):
// la barra de estado y las del navegador las dibuja Bolsillo y siempre coinciden.
function imageDiff(a, b, rect = { x: 0, y: 0, w: 1, h: 1 }) {
  const W = 40;
  const H = Math.max(1, Math.round((W * rect.h * a.height) / (rect.w * a.width)));
  const px = (src) => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(src, rect.x * src.width, rect.y * src.height, rect.w * src.width, rect.h * src.height, 0, 0, W, H);
    return x.getImageData(0, 0, W, H).data;
  };
  const pa = px(a);
  const pb = px(b);
  const n = pa.length / 4;
  let sum = 0;
  const ga = [];
  const gb = [];
  for (let i = 0; i < pa.length; i += 4) {
    sum += (Math.abs(pa[i] - pb[i]) + Math.abs(pa[i + 1] - pb[i + 1]) + Math.abs(pa[i + 2] - pb[i + 2])) / 3;
    ga.push((pa[i] + pa[i + 1] + pa[i + 2]) / 3);
    gb.push((pb[i] + pb[i + 1] + pb[i + 2]) / 3);
  }
  const std = (g) => {
    const m = g.reduce((x, y) => x + y, 0) / g.length;
    return Math.sqrt(g.reduce((x, y) => x + (y - m) ** 2, 0) / g.length);
  };
  // Una captura casi lisa cuando la pantalla tiene detalle es una captura en blanco.
  const sa = std(ga);
  const sb = std(gb);
  return { diff: sum / n, flat: sb > 4 && sa < 0.5 * sb, sa, sb };
}

async function grabBackground(scale) {
  const fr = state.frame;
  const L = state.layout;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(fr.screen.w * scale);
  canvas.height = Math.round(fr.screen.h * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = getComputedStyle(el.screen).backgroundColor || '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const [{ img }, ui] = await Promise.all([
    renderPageImage(scale),
    window.modernScreenshot.domToCanvas(el.ui, {
      width: fr.screen.w, height: fr.screen.h, scale, backgroundColor: null,
      filter: (n) => !(n.classList && n.classList.contains('guides')),
    }),
  ]);
  // Si la página salió transparente (el navegador no la dibujó), no se usa.
  const probe = document.createElement('canvas');
  probe.width = 24;
  probe.height = 48;
  const px = probe.getContext('2d', { willReadFrequently: true });
  px.drawImage(img, 0, 0, 24, 48);
  const data = px.getImageData(0, 0, 24, 48).data;
  let alpha = 0;
  for (let i = 3; i < data.length; i += 4) alpha += data[i];
  if (alpha / (data.length / 4) < 128) throw new Error('salió vacía');
  ctx.drawImage(img, L.view.x * scale, L.view.y * scale, L.view.w * scale, L.view.h * scale);
  ctx.drawImage(ui, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function capture(kind, dest) {
  if (state.capturing) return;
  closePopover();
  if (!state.url) {
    toast('Abre una página antes de capturar.');
    return;
  }
  const base = state.frame;
  // Un sitio que ya salió mal en segundo plano va directo a la exacta.
  if (prefs.capMode !== 'exacta' && window.modernScreenshot && !prefs.bgFail[siteKey(state.url)]) {
    state.capturing = true;
    el.split.setAttribute('aria-busy', 'true');
    try {
      // Primero una foto de lo que se ve, para comparar; después el aviso (que podría taparla).
      const ref = await grabVisibleScreen().catch((e) => {
        throw new Error('no se pudo comparar con la pantalla: ' + e.message);
      });
      toastHold('Tomando la captura…');
      const shot = await grabBackground(Number(prefs.captureScale) || 2);
      const L = state.layout;
      const fr = state.frame;
      const area = { x: L.view.x / fr.screen.w, y: L.view.y / fr.screen.h, w: L.view.w / fr.screen.w, h: L.view.h / fr.screen.h };
      const { diff, flat, sa, sb } = imageDiff(shot, ref, area);
      console.info(`Bolsillo: diferencia con la pantalla ${diff.toFixed(1)}, detalle ${sa.toFixed(1)} contra ${sb.toFixed(1)}`);
      if (diff > 20 || flat) throw new Error(flat ? 'salió en blanco' : 'salió distinta a la pantalla');
      const out = kind === 'frame' ? await composeWithFrame(shot, base) : shot;
      state.capturing = false;
      await deliver(out, kind === 'frame' ? 'marco' : 'pantalla', dest);
      return;
    } catch (e) {
      console.warn('Bolsillo: la captura en segundo plano falló, se usa la exacta.', e);
      const key = siteKey(state.url);
      if (key) {
        prefs.bgFail[key] = 1;
        savePrefs();
      }
      toast('No se pudo en segundo plano (' + e.message + '). Se toma la captura exacta, y en este sitio se usará siempre.');
    } finally {
      state.capturing = false;
      el.split.removeAttribute('aria-busy');
    }
  }
  const { result: shot, error } = await captureSession(Number(prefs.captureScale) || 2, () =>
    grabRegion(0, 0, base.screen.w, base.screen.h)
  );
  if (error || !shot) {
    toast('No se pudo capturar: ' + (error ? error.message : 'sin imagen'));
    return;
  }
  const out = kind === 'frame' ? await composeWithFrame(shot, base) : shot;
  await deliver(out, kind === 'frame' ? 'marco' : 'pantalla', dest);
}

// Órdenes a la página simulada (las atiende content/bridge.js).
async function pageCmd(msg) {
  try {
    return await chrome.tabs.sendMessage(state.tabId, { type: 'bolsillo-cmd', ...msg });
  } catch (_) {
    return null;
  }
}

// Recorre la página de arriba abajo y une los tramos en una sola imagen, sin marco ni barras.
async function captureFullPage() {
  if (state.capturing) return;
  closePopover();
  if (!state.url) {
    toast('Abre una página antes de capturar.');
    return;
  }
  if (prefs.capMode !== 'exacta' && window.modernScreenshot) {
    state.capturing = true;
    el.split.setAttribute('aria-busy', 'true');
    toastHold('Tomando la página completa…');
    let done = false;
    try {
      const { img } = await renderPageImage(Number(prefs.captureScale) || 2, true);
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      state.capturing = false;
      await deliver(c, 'pagina', 'file');
      done = true;
    } catch (e) {
      console.warn('Bolsillo: la página completa en segundo plano falló, se usa la exacta.', e);
    } finally {
      state.capturing = false;
      el.split.removeAttribute('aria-busy');
    }
    if (done) return;
  }
  const m = await pageCmd({ cmd: 'measure' });
  if (!m) {
    toast('La página no respondió. Recárgala e inténtalo de nuevo.');
    return;
  }
  if (state.kb.open || state.kb.manual) {
    state.kb.open = false;
    state.kb.manual = false;
    el.btnKb.setAttribute('aria-pressed', 'false');
    renderChrome();
  }
  const view = state.layout.view;
  const MAX_PX = 16000; // alto máximo de un canvas
  const want = Math.max(1, Math.min(Number(prefs.captureScale) || 2, Math.floor(MAX_PX / m.sh) || 1));
  const { result, error } = await captureSession(want, async () => {
    const A = window.devicePixelRatio;
    const total = Math.min(m.sh, Math.floor(MAX_PX / A));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(view.w * A);
    canvas.height = Math.round(total * A);
    const ctx = canvas.getContext('2d');
    const single = total <= view.h + 1;
    if (!single) await pageCmd({ cmd: 'fixed', mode: 'mark' });
    try {
      let y = 0;
      let i = 0;
      while (y < total - 0.5) {
        const r = await pageCmd({ cmd: 'scroll', y });
        const real = r ? r.y : y;
        const last = real + view.h >= total - 1;
        // Las barras fijas solo se dejan donde corresponde: arriba al inicio, abajo al final.
        if (!single) await pageCmd({ cmd: 'fixed', mode: i === 0 ? 'top' : last ? 'bottom' : 'hide' });
        await sleep(i === 0 ? 120 : 320);
        const tile = await grabRegion(view.x, view.y, view.w, view.h);
        const srcY = Math.max(0, Math.round((y - real) * A));
        const dstY = Math.round(y * A);
        const hpx = Math.min(tile.height - srcY, canvas.height - dstY);
        if (hpx > 0) ctx.drawImage(tile, 0, srcY, tile.width, hpx, 0, dstY, tile.width, hpx);
        i++;
        // Si la página ya no baja más (o no se deja desplazar), se terminó.
        if (last || real < y - 1 || i > 80) break;
        y = real + view.h;
      }
    } finally {
      if (!single) await pageCmd({ cmd: 'fixed', mode: 'show' });
      await pageCmd({ cmd: 'scroll', y: m.y });
    }
    return canvas;
  });
  if (error || !result) {
    toast('No se pudo capturar la página: ' + (error ? error.message : 'sin imagen'));
    return;
  }
  await deliver(result, 'pagina', 'file');
}

// ------------------------------------------------------------------ video
// Graba la pestaña con getDisplayMedia. El navegador recorta la captura al área del equipo
// (Region Capture) y los cuadros van directo al codificador H.264, que escribe un MP4 normal.
// Reservas: si no hay recorte, se compone en un canvas; si no hay H.264, se guarda en WebM.
const even = (v) => Math.round(v / 2) * 2;
const REC_BITRATE = { normal: 8e6, alta: 20e6, max: 45e6 };

async function stopRecord() {
  const rec = state.rec;
  if (!rec) return;
  state.rec = null;
  cancelAnimationFrame(rec.raf);
  clearInterval(rec.timer);
  el.btnRec.setAttribute('aria-pressed', 'false');
  el.recTime.textContent = 'Guardando';
  el.btnRecStop.hidden = true;
  let blob = null;
  let error = null;
  const cancelled = !rec.finish; // se detuvo antes de que el grabador alcanzara a arrancar
  if (!cancelled) {
    try {
      blob = await rec.finish();
    } catch (e) {
      error = e;
    }
  }
  rec.stream.getTracks().forEach((t) => t.stop());
  document.body.classList.remove('recording');
  el.recTime.textContent = 'Grabar';
  el.recTime.classList.remove('on');
  if (cancelled) {
    toast('Grabación cancelada antes de empezar.');
    return;
  }
  if (error || !blob || !blob.size) {
    toast('No se pudo guardar el video: ' + (error ? error.message : 'quedó vacío'));
    return;
  }
  saveBlob(blob, `bolsillo_${state.device.id}_${stamp()}.${rec.ext}`);
  toast(`Video guardado: ${rec.describe()}`);
}

// Reserva sin recorte: recorta y compone cada cuadro en un canvas.
async function composedStream(stream, fps, rec) {
  const video = document.createElement('video');
  video.muted = true;
  video.srcObject = stream;
  await video.play();
  const base = state.frame;
  const q = state.scale * (video.videoWidth / window.innerWidth);
  const fw = even(base.width * q);
  const fh = even(base.height * q);
  const { fr, img } = await frameImage(fw, fh);
  const pad = even(Math.max(fw, fh) * 0.05);
  const canvas = document.createElement('canvas');
  canvas.width = fw + pad * 2;
  canvas.height = fh + pad * 2;
  const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
  const kx = fw / base.width;
  const ky = fh / base.height;
  const draw = () => {
    if (state.rec !== rec) return;
    const A = video.videoWidth / window.innerWidth;
    const r = el.screen.getBoundingClientRect();
    if (!paintBackground(ctx, canvas.width, canvas.height)) {
      ctx.fillStyle = '#0b0d11';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    const sx = pad + fr.screen.x * kx;
    const sy = pad + fr.screen.y * ky;
    const sw = fr.screen.w * kx;
    const sh = fr.screen.h * ky;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(sx, sy, sw, sh, fr.screen.r * kx);
    ctx.clip();
    ctx.drawImage(video, r.left * A, r.top * A, r.width * A, r.height * A, sx, sy, sw, sh);
    ctx.restore();
    ctx.drawImage(img, pad, pad, fw, fh);
    rec.raf = requestAnimationFrame(draw);
  };
  draw();
  return canvas.captureStream(fps);
}

// Reserva sin H.264: el grabador del navegador, en WebM.
function recordWebm(stream, bitrate) {
  const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bitrate });
  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size) chunks.push(e.data);
  };
  recorder.start(500);
  return () =>
    new Promise((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
      if (recorder.state !== 'inactive') recorder.stop();
      else resolve(new Blob(chunks, { type: 'video/webm' }));
    });
}

async function toggleRecord() {
  if (state.rec) {
    stopRecord();
    return;
  }
  closePopover();
  const format = state.recFormatOnce || prefs.recFormat;
  state.recFormatOnce = null;
  const fps = Number(prefs.recFps) === 30 ? 30 : 60;
  const bitrate = REC_BITRATE[prefs.recQuality] || REC_BITRATE.alta;
  let stream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: fps, max: fps } }, audio: false, preferCurrentTab: true,
    });
  } catch (e) {
    toast('No se inició la grabación: el navegador necesita permiso para compartir esta pestaña.');
    return;
  }
  const rec = { stream, raf: 0, timer: 0, t0: 0, finish: null, ext: 'mp4', describe: () => '' };
  state.rec = rec;
  el.btnRec.setAttribute('aria-pressed', 'true');
  el.recTime.classList.add('on');
  el.recTime.textContent = 'Iniciando';
  try {
    const track = stream.getVideoTracks()[0];

    // Fondo detrás del equipo: el color elegido para las capturas, o el del simulador.
    const bg = prefs.capBg === 'custom' ? prefs.capBgColor : CAP_BGS[prefs.capBg] ? CAP_BGS[prefs.capBg][0] : '';
    el.recArea.style.background = bg || getComputedStyle(document.body).getPropertyValue('--bg').trim() || '#0b0d11';
    document.body.classList.add('recording');

    let out = null;
    let how = 'recorte directo';
    if (window.CropTarget && typeof track.cropTo === 'function') {
      try {
        await nextFrame();
        await track.cropTo(await CropTarget.fromElement(el.recArea));
        out = stream;
      } catch (_) {
        out = null;
      }
    }
    if (!out) {
      how = 'composición';
      out = await composedStream(stream, fps, rec);
    }

    let mp4 = null;
    let mp4Error = '';
    let gif = null;
    if (format === 'gif') {
      gif = await recordGif(out.getVideoTracks()[0], {
        fps: 15,
        width: 400,
        onLimit: () => {
          toast('El GIF llegó a 30 segundos. Se guarda hasta ahí.');
          stopRecord();
        },
      });
      if (state.rec !== rec) {
        gif.finish().catch(() => {});
        return;
      }
    } else if (format !== 'webm' && mp4Available()) {
      try {
        mp4 = await recordMp4(out.getVideoTracks()[0], { fps, quality: prefs.recQuality, scale: Number(prefs.recScale) === 1 ? 1 : 2 });
      } catch (e) {
        console.warn('Bolsillo: no se pudo grabar en MP4, se usa WebM.', e);
        mp4Error = e && e.message ? e.message : String(e);
        mp4 = null;
      }
    }
    if (state.rec !== rec) {
      // La detuvieron mientras arrancaba: no queda nada que guardar.
      if (mp4) mp4.finish().catch(() => {});
      return;
    }
    if (gif) {
      rec.finish = gif.finish;
      rec.ext = 'gif';
      rec.describe = () => {
        const i = gif.info();
        return `GIF ${i.width} × ${i.height}, ${i.frames} cuadros`;
      };
    } else if (mp4) {
      rec.finish = mp4.finish;
      rec.ext = 'mp4';
      rec.describe = () => {
        const i = mp4.info();
        const lost = i.dropped ? `, ${i.dropped} cuadros saltados` : '';
        const from = i.scale > 1 ? ` (ampliado desde ${i.srcW} × ${i.srcH})` : '';
        return `MP4 ${i.width} × ${i.height}${from}, ${Math.round(i.bitrate / 1e6)} Mbps, ${i.frames} cuadros${lost}, ${i.hardware ? 'GPU' : 'CPU'}`;
      };
    } else {
      rec.finish = recordWebm(out, bitrate);
      rec.ext = 'webm';
      rec.describe = () => `WebM, ${how}` + (format !== 'webm' ? `. No se pudo en MP4${mp4Error ? ': ' + mp4Error : ''}` : '');
    }
    track.addEventListener('ended', stopRecord);

    rec.t0 = Date.now();
    el.btnRec.setAttribute('aria-pressed', 'true');
    el.recTime.classList.add('on');
    el.btnRecStop.hidden = !document.body.classList.contains('present');
    const tick = () => {
      const s = Math.floor((Date.now() - rec.t0) / 1000);
      const txt = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      el.recTime.textContent = txt;
      el.recFloatTime.textContent = 'Detener ' + txt;
    };
    tick();
    rec.timer = setInterval(tick, 500);
  } catch (e) {
    stream.getTracks().forEach((t) => t.stop());
    if (state.rec === rec) state.rec = null;
    document.body.classList.remove('recording');
    el.btnRec.setAttribute('aria-pressed', 'false');
    toast('No se pudo grabar: ' + e.message);
  }
}

// ------------------------------------------------------------------ acciones sueltas

// Una tecla del teclado en pantalla.
function pressKey(k) {
  if (k === 'shift') {
    state.kb.shift = !state.kb.shift;
    renderChrome();
    return;
  }
  if (k === 'layer') {
    state.kb.layer = state.kb.layer === 'abc' ? 'sym' : 'abc';
    state.kb.shift = false;
    renderChrome();
    return;
  }
  pageCmd({ cmd: 'key', key: k }).then((r) => {
    if (!r || !r.ok) toast('Toca primero un campo de la página para escribir en él.');
  });
  if (state.kb.shift && k.length === 1) {
    state.kb.shift = false;
    renderChrome();
  }
}

function toggleKeyboard() {
  state.kb.manual = !state.kb.manual;
  el.btnKb.setAttribute('aria-pressed', String(state.kb.manual));
  renderChrome();
}

// Demostración: pantalla completa, sin controles, y lo único disponible es cambiar de equipo.
let demoIdle = 0;
function demoWake() {
  if (!document.body.classList.contains('present')) return;
  el.demoPill.classList.remove('idle');
  clearTimeout(demoIdle);
  demoIdle = setTimeout(() => {
    if (!state.openPopover) el.demoPill.classList.add('idle');
  }, 2600);
}
// Los equipos de la demostración: los favoritos si hay dos o más; si no, todos.
function demoList() {
  const all = allDevices().filter((d) => !d.hidden);
  const favs = all.filter((d) => prefs.favorites.includes(d.id));
  return favs.length >= 2 ? favs : all;
}
function demoStep(dir) {
  const list = demoList();
  const cur = state.device;
  let i = list.findIndex((d) => d.id === cur.id || d.pair === cur.id);
  if (i < 0) i = dir > 0 ? -1 : 0;
  const next = list[(i + dir + list.length) % list.length];
  closePopover();
  setDevice(next.id);
  demoWake();
}
function setPresent(on) {
  if (on === document.body.classList.contains('present')) return;
  closePopover();
  document.body.classList.toggle('present', on);
  el.demoPill.hidden = !on;
  el.btnRecStop.hidden = !(on && state.rec);
  if (on) {
    const root = document.documentElement;
    if (root.requestFullscreen && !document.fullscreenElement) root.requestFullscreen().catch(() => {});
    demoWake();
  } else {
    clearTimeout(demoIdle);
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  }
  fit(true);
}

// ------------------------------------------------------------------ eventos
function bind() {
  el.urlForm.addEventListener('submit', (e) => {
    e.preventDefault();
    navigate(el.url.value);
    el.url.blur();
  });
  el.url.addEventListener('focus', () => el.url.select());
  el.btnBack.addEventListener('click', () => history.back());
  el.btnFwd.addEventListener('click', () => history.forward());
  el.btnReload.addEventListener('click', reload);
  el.btnRotate.addEventListener('click', rotate);

  // Teclado en pantalla: el clic no debe quitarle el foco al campo de la página.
  let repeat = 0;
  const stopRepeat = () => {
    clearTimeout(repeat);
    clearInterval(repeat);
    repeat = 0;
  };
  el.ui.addEventListener('mousedown', (e) => {
    if (!e.target.closest('.kb')) return;
    e.preventDefault();
    const key = e.target.closest('.kb-key');
    if (!key) return;
    const k = key.dataset.k;
    pressKey(k);
    keyFx(k === 'back' ? 'Backspace' : k === 'enter' ? 'Enter' : k === 'shift' ? 'Shift' : k, true);
    if (k === 'back') {
      // Dejar presionado borrar sigue borrando.
      stopRepeat();
      repeat = setTimeout(() => {
        repeat = setInterval(() => pressKey('back'), 70);
      }, 420);
    }
  });
  window.addEventListener('mouseup', stopRepeat);
  el.ui.addEventListener('mouseleave', stopRepeat);

  // Botones de la interfaz dibujada dentro de la pantalla
  el.ui.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act;
    if (act === 'back') history.back();
    else if (act === 'fwd') history.forward();
    else if (act === 'reload') reload();
    else if (act === 'url') el.url.focus();
    else if (act === 'expand') {
      state.collapsed = false;
      state.scrollQuietUntil = performance.now() + 450;
      renderChrome();
      renderReadout();
    }
  });

  el.segView.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) setMode(b.dataset.v);
  });
  el.btnSafe.addEventListener('click', () => {
    prefs.safe = !prefs.safe;
    savePrefs();
    el.btnSafe.setAttribute('aria-pressed', String(prefs.safe));
    renderChrome();
  });
  el.btnInspector.addEventListener('click', () => {
    prefs.inspector = !prefs.inspector;
    savePrefs();
    renderInspector();
    fit(true);
  });
  el.btnCopySpecs.addEventListener('click', copySpecs);

  el.btnDevice.addEventListener('click', () => {
    renderDeviceList();
    if (togglePopover(el.devicePanel, el.btnDevice, 'center')) {
      el.search.focus();
      const cur = el.deviceList.querySelector('[aria-current="true"]');
      if (cur) cur.scrollIntoView({ block: 'nearest' });
    }
  });
  el.search.addEventListener('input', renderDeviceList);
  el.chips.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    state.filter = chip.dataset.filter;
    el.chips.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    renderDeviceList();
  });
  el.deviceList.addEventListener('click', (e) => {
    const del = e.target.closest('.dev-del');
    if (del) {
      const id = del.dataset.del;
      prefs.custom = prefs.custom.filter((c) => c.id !== id);
      prefs.favorites = prefs.favorites.filter((f) => f !== id);
      savePrefs();
      if (state.device.id === id) setDevice(DEFAULT_DEVICE);
      else renderDeviceList();
      return;
    }
    const fav = e.target.closest('.dev-fav');
    if (fav) {
      const id = fav.dataset.fav;
      const i = prefs.favorites.indexOf(id);
      if (i >= 0) prefs.favorites.splice(i, 1);
      else prefs.favorites.push(id);
      savePrefs();
      renderDeviceList();
      return;
    }
    const pick = e.target.closest('.dev-pick');
    if (pick) {
      closePopover();
      if (state.compare) {
        const ids = compareIds();
        if (!ids.includes(pick.dataset.id) && ids.length < CMP_MAX) {
          prefs.compareIds = ids.concat(pick.dataset.id);
          savePrefs();
          renderCompare();
        }
        return;
      }
      setDevice(pick.dataset.id);
    }
  });

  el.btnShot.addEventListener('click', () => capture('frame', prefs.annotate ? 'annotate' : 'file'));
  el.btnShotMenu.addEventListener('click', () => togglePopover(el.shotMenu, el.btnShotMenu, 'end'));
  el.shotMenu.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-shot]');
    if (!b) return;
    if (b.dataset.shot === 'page') {
      captureFullPage();
      return;
    }
    if (b.dataset.shot === 'gif') {
      state.recFormatOnce = 'gif';
      toggleRecord();
      return;
    }
    const [kind, how] = b.dataset.shot.split('-');
    capture(kind, how === 'copy' ? 'clipboard' : how === 'annotate' ? 'annotate' : 'file');
  });

  el.btnSettings.addEventListener('click', () => {
    renderSettings();
    togglePopover(el.settingsPanel, el.btnSettings, 'end');
  });
  el.swatches.addEventListener('click', (e) => {
    const b = e.target.closest('.swatch');
    if (!b) return;
    prefs.finishes[state.device.id] = b.dataset.hex;
    savePrefs();
    layout();
    renderSettings();
  });
  el.segZoom.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    prefs.zoom = b.dataset.v;
    savePrefs();
    fit(true);
    renderSettings();
  });
  el.segRes.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    prefs.captureScale = Number(b.dataset.v);
    savePrefs();
    renderSettings();
  });
  el.segTheme.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    prefs.theme = b.dataset.v;
    document.body.dataset.theme = prefs.theme;
    savePrefs();
    renderSettings();
  });
  el.chkTouch.addEventListener('change', () => {
    prefs.touch = el.chkTouch.checked;
    document.body.classList.toggle('finger', prefs.touch);
    savePrefs();
    mountIframe();
  });

  el.chkKbAuto.addEventListener('change', () => {
    prefs.kbAuto = el.chkKbAuto.checked;
    savePrefs();
    renderChrome();
  });
  el.chkCollapse.addEventListener('change', () => {
    prefs.collapse = el.chkCollapse.checked;
    state.collapsed = false;
    savePrefs();
    renderChrome();
    renderReadout();
  });
  el.chkAnnotate.addEventListener('change', () => {
    prefs.annotate = el.chkAnnotate.checked;
    savePrefs();
  });
  $('chkIntro').addEventListener('change', () => {
    prefs.intro = $('chkIntro').checked;
    savePrefs();
  });
  $('segLang').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.dataset.v === currentLang()) return;
    prefs.lang = b.dataset.v;
    savePrefs();
    // Se recarga el simulador para que todo salga en el idioma nuevo.
    setTimeout(() => location.reload(), 120);
  });
  $('btnSettingsClose').addEventListener('click', closePopover);
  el.chkFixedTime.addEventListener('change', () => {
    prefs.fixedTime = el.chkFixedTime.checked;
    savePrefs();
    renderChrome();
  });
  el.capBgs.addEventListener('click', (e) => {
    const b = e.target.closest('button.swatch');
    if (!b) return;
    prefs.capBg = b.dataset.v;
    savePrefs();
    renderSettings();
  });
  el.capBgColor.addEventListener('input', () => {
    prefs.capBg = 'custom';
    prefs.capBgColor = el.capBgColor.value;
    savePrefs();
    renderSettings();
  });

  const segPref = (seg, name, cast) =>
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      prefs[name] = cast ? cast(b.dataset.v) : b.dataset.v;
      savePrefs();
      renderSettings();
    });
  segPref(el.segFps, 'recFps', Number);
  segPref(el.segRecQ, 'recQuality');
  segPref(el.segRecFmt, 'recFormat');
  segPref($('segRecScale'), 'recScale', Number);
  el.btnRecStop.addEventListener('click', stopRecord);

  el.btnFold.addEventListener('click', toggleFold);
  el.btnKb.addEventListener('click', toggleKeyboard);
  el.btnRec.addEventListener('click', toggleRecord);
  $('btnExit').addEventListener('click', exitSimulator);
  $('brand').addEventListener('click', () => playIntro());
  $('btnCompare').addEventListener('click', () => setCompare(!state.compare));
  $('btnDev').addEventListener('click', () => {
    renderColors();
    togglePopover($('devMenu'), $('btnDev'), 'end');
  });
  $('devInspect').addEventListener('click', () => {
    closePopover();
    setInspect(!state.inspect);
  });
  $('devPicker').addEventListener('click', pickColor);
  $('devSwatches').addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-c]');
    if (!b) return;
    await copyText(b.dataset.c);
    toast(`Color ${b.dataset.c} copiado`);
  });
  $('segCapMode').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    prefs.capMode = b.dataset.v;
    savePrefs();
    renderSettings();
  });
  $('btnQr').addEventListener('click', () => {
    renderQr();
    togglePopover($('qrPanel'), $('btnQr'), 'center');
  });
  $('btnQrCopy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(state.url || '');
      toast('Dirección copiada');
    } catch (_) {}
  });
  for (const [id, key] of [['chkRulers', 'rulers'], ['chkGrid', 'grid'], ['chkSite', 'rememberSite']]) {
    $(id).addEventListener('change', () => {
      prefs[key] = $(id).checked;
      savePrefs();
      if (key === 'rememberSite') {
        if (prefs.rememberSite) rememberSite();
      } else renderChrome();
    });
  }
  $('segGrid').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    prefs.gridSize = Number(b.dataset.v);
    savePrefs();
    renderSettings();
    renderChrome();
  });
  el.btnDemo.addEventListener('click', () => setPresent(true));
  el.demoExit.addEventListener('click', () => setPresent(false));
  el.demoPrev.addEventListener('click', () => demoStep(-1));
  el.demoNext.addEventListener('click', () => demoStep(1));
  el.demoName.addEventListener('click', () => {
    renderDeviceList();
    if (togglePopover(el.devicePanel, el.demoName, 'center')) el.search.focus();
  });
  document.addEventListener('mousemove', demoWake);
  // Salir de pantalla completa con Esc también termina la demostración; el tamaño se reajusta al entrar y salir.
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) setPresent(false);
    setTimeout(() => fit(true), 60);
  });

  // Crear dispositivo
  el.btnCustom.addEventListener('click', () => {
    closePopover();
    el.formCustom.reset();
    el.dlgCustom.showModal();
  });
  el.btnCustomCancel.addEventListener('click', () => el.dlgCustom.close());
  el.formCustom.addEventListener('submit', () => {
    const f = new FormData(el.formCustom);
    const c = {
      id: 'propio-' + Date.now().toString(36),
      name: String(f.get('name')).trim() || 'Sin nombre',
      vw: Math.round(Number(f.get('vw'))), vh: Math.round(Number(f.get('vh'))),
      dpr: Number(f.get('dpr')), screenR: Number(f.get('screenR')),
      os: f.get('os'), type: f.get('type'), cutout: f.get('cutout'),
    };
    prefs.custom.push(c);
    savePrefs();
    setDevice(c.id);
    toast('Dispositivo creado: ' + c.name);
  });

  // Atajos de teclado (solo cuando el foco está en el simulador y no en un campo)
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    const key = e.key.toLowerCase();
    if (document.body.classList.contains('present')) {
      // En la demostración solo sirven las flechas, Esc, P para salir y G para grabar.
      if (key === 'arrowright' || key === 'arrowleft') {
        e.preventDefault();
        demoStep(key === 'arrowright' ? 1 : -1);
      } else if (key === 'p' || (key === 'escape' && !state.openPopover)) {
        setPresent(false);
      } else if (key === 'g') {
        toggleRecord();
      }
      return;
    }
    const actions = {
      r: rotate,
      c: () => capture('frame', prefs.annotate ? 'annotate' : 'file'),
      a: () => capture('frame', 'annotate'),
      d: () => el.btnDevice.click(),
      k: toggleKeyboard,
      s: () => el.btnSafe.click(),
      i: () => el.btnInspector.click(),
      f: toggleFold,
      p: () => setPresent(true),
      g: toggleRecord,
      v: () => setCompare(!state.compare),
      e: () => setInspect(!state.inspect),
      o: pickColor,
      1: () => setMode('browser'),
      2: () => setMode('app'),
      3: () => setMode('full'),
    };
    if (actions[key]) {
      e.preventDefault();
      actions[key]();
    }
  });

  document.addEventListener('pointerdown', (e) => {
    const open = state.openPopover;
    if (!open) return;
    if (open.panel.contains(e.target) || open.anchor.contains(e.target)) return;
    closePopover();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.openPopover) {
      const a = state.openPopover.anchor;
      closePopover();
      a.focus();
    }
  });
  // Un clic dentro de la página simulada le quita el foco a esta ventana.
  window.addEventListener('blur', () => {
    if (!state.capturing) closePopover();
  });
  window.addEventListener('resize', () => {
    if (state.capturing) return;
    closePopover();
    if (state.compare) fitCompare();
    else fit();
  });

  chrome.webNavigation.onCommitted.addListener(onFrameNavigation);
  chrome.webNavigation.onCommitted.addListener(onFrameCommitted);
  chrome.webNavigation.onHistoryStateUpdated.addListener(onFrameNavigation);
  chrome.webNavigation.onReferenceFragmentUpdated.addListener(onFrameNavigation);

  // La página simulada avisa su color de fondo o theme-color.
  chrome.runtime.onMessage.addListener((msg, sender, respond) => {
    if (!msg || !sender.tab || sender.tab.id !== state.tabId) return;
    if (msg.cmp != null) {
      // Viene de un equipo de la comparación: solo interesa el desplazamiento.
      if (state.compare && msg.type === 'bolsillo-scroll') onCompareScroll(msg);
      return;
    }
    if (msg.type === 'bolsillo-inspect-copy') {
      copyText(msg.css).then((ok) => toast(ok ? `Estilos de ${msg.name} copiados` : 'No se pudieron copiar los estilos'));
      return;
    }
    if (msg.type === 'bolsillo-inspect-off') {
      setInspect(false, false);
      return;
    }
    if (msg.type === 'bolsillo-theme') {
      setPageColor(msg.color, msg.bg);
    } else if (msg.type === 'bolsillo-title') {
      state.pageTitle = String(msg.title || '');
      setTabTitle();
    } else if (msg.type === 'bolsillo-keyfx') {
      keyFx(String(msg.key), !!msg.down);
    } else if (msg.type === 'bolsillo-scroll') {
      onPageScroll(msg);
    } else if (msg.type === 'bolsillo-kb') {
      if (state.capturing) return;
      const changed = state.kb.open !== msg.open || state.kb.numeric !== !!msg.numeric;
      state.kb.open = !!msg.open;
      state.kb.numeric = !!msg.numeric;
      if (changed) renderChrome();
      // Cuánto de la página queda tapado, para que suba el campo enfocado.
      respond({ overlap: Math.max(0, state.kbH - state.layout.bottom) });
    }
  });

  // La hora de la barra de estado.
  setInterval(() => {
    const t = el.ui.querySelector('.sb-time');
    if (t && !state.capturing) t.textContent = clock();
  }, 15000);
}

async function init() {
  const tab = await chrome.tabs.getCurrent();
  state.tabId = tab.id;
  state.windowId = tab.windowId;
  await loadPrefs();
  setLang(currentLang());
  startTranslator();
  // La entrada arranca ya, mientras se arma el simulador detrás.
  if (prefs.intro !== false && !matchMedia('(prefers-reduced-motion: reduce)').matches) playIntro();
  document.documentElement.classList.remove('booting');
  state.device = findDevice(prefs.deviceId);
  state.landscape = !!prefs.landscape;
  document.body.dataset.theme = prefs.theme === 'claro' ? 'claro' : 'oscuro';
  document.body.classList.toggle('finger', !!prefs.touch);

  const initial = new URLSearchParams(location.search).get('url') || '';
  setUrl(/^https?:\/\//i.test(initial) ? initial : '');
  el.url.value = state.url;
  const saved = state.url ? siteChoice(state.url) : null;
  if (saved) {
    state.device = findDevice(saved.id);
    state.landscape = !!saved.l;
  }

  try {
    // El zoom de las capturas se aplica solo a esta pestaña.
    await chrome.tabs.setZoomSettings(tab.id, { mode: 'automatic', scope: 'per-tab' });
  } catch (_) {}
  try {
    await applyRules();
  } catch (e) {
    toast('No se pudieron aplicar las reglas de red: ' + e.message);
  }
  bind();
  markSeg(el.segView, prefs.mode);
  el.btnSafe.setAttribute('aria-pressed', String(!!prefs.safe));
  layout();
  mountIframe();
  renderSettings();
}

setTimeout(() => document.documentElement.classList.remove('booting'), 2500);
init();
