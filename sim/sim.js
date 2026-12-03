import { DEVICES, DEFAULT_DEVICE, userAgentFor, makeCustom } from '../lib/devices.js';
import { buildFrame, buildMini } from '../lib/frame.js';
import { screenLayout, ppi } from '../lib/chrome.js';
import { buildKeyboard, keyboardHeight, keyboardClass } from '../lib/keyboard.js';
import { openAnnotator } from './annotate.js';
import { recordMp4, mp4Available, recordSharp, sharpAvailable } from './recorder.js';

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
  recMode: 'fluido',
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
  finger: null,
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
const comma = (v) => String(v).replace('.', ',');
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

async function setDevice(id) {
  if (state.rec) stopRecord();
  const prev = state.device;
  state.device = findDevice(id);
  state.collapsed = false;
  state.kb.open = false;
  prefs.deviceId = state.device.id;
  savePrefs();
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
  const folding = prev && prev.pair === d.id;
  animateDevice(folding ? (d.vw > prev.vw ? 'unfold' : 'fold') : 'swap');
}

function rotate() {
  if (state.rec) stopRecord();
  state.collapsed = false;
  state.landscape = !state.landscape;
  prefs.landscape = state.landscape;
  savePrefs();
  layout();
  animateDevice(state.landscape ? 'rot-l' : 'rot-p');
  const vp = viewport();
  try {
    state.iframe.contentWindow.postMessage({ __bolsillo: { sw: vp.w, sh: vp.h } }, '*');
  } catch (_) {}
  renderSettings();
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
        layer: state.kb.layer, shift: state.kb.shift,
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

function setUrl(url) {
  const changedHost = hostOf(url) !== hostOf(state.url);
  state.url = url;
  if (document.activeElement !== el.url) el.url.value = url;
  try {
    const u = new URL(location.href);
    if (url) u.searchParams.set('url', url);
    else u.searchParams.delete('url');
    history.replaceState(null, '', u);
    document.title = url ? hostOf(url) + ' en Bolsillo' : 'Bolsillo';
  } catch (_) {}
  if (changedHost && state.frame) renderChrome();
}

function navigate(raw) {
  const url = normalizeUrl(raw);
  if (!url) return;
  setUrl(url);
  el.url.value = url;
  if (state.iframe) state.iframe.src = url;
  else mountIframe();
}

function reload() {
  if (state.url && state.iframe) state.iframe.src = state.url;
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
  open.panel.hidden = true;
  open.anchor.setAttribute('aria-expanded', 'false');
  state.openPopover = null;
}

function togglePopover(panel, anchor, align) {
  const same = state.openPopover && state.openPopover.panel === panel;
  closePopover();
  if (same) return false;
  placePopover(panel, anchor, align);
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
  markSeg($('segRecMode'), prefs.recMode);
  $('recModeHint').textContent = prefs.recMode === 'nitido'
    ? 'Nítido: la página se dibuja al doble de densidad y el video sale con detalle real, pero a menos cuadros por segundo, y mientras graba la página puede perder algún toque o arrastre. El navegador muestra una barra de depuración hasta que detienes.'
    : 'Fluido: hasta 60 cuadros por segundo, con el detalle que cabe en tu pantalla.';
  el.chkTouch.checked = !!prefs.touch;
  el.chkKbAuto.checked = !!prefs.kbAuto;
  el.chkCollapse.checked = !!prefs.collapse;
  el.chkFixedTime.checked = !!prefs.fixedTime;
  el.chkAnnotate.checked = !!prefs.annotate;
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

async function capture(kind, dest) {
  if (state.capturing) return;
  closePopover();
  if (!state.url) {
    toast('Abre una página antes de capturar.');
    return;
  }
  const base = state.frame;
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
        y = real + view.h;
        i++;
        if (i > 80) break;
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
  if (rec.sharp) {
    pageCmd({ cmd: 'ptr', on: false });
    if (state.finger) state.finger.hidden = true;
  }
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

// En la grabación nítida el dedo también se dibuja sobre las barras y el teclado del simulador.
function fingerOverChrome(e) {
  const f = state.finger;
  if (!f || !state.rec || !state.rec.sharp) return;
  if (e.type === 'mouseleave') {
    f.hidden = true;
    return;
  }
  if (e.target.tagName === 'IFRAME') return; // sobre la página avisa la propia página
  const r = el.screen.getBoundingClientRect();
  const k = r.width / el.screen.offsetWidth || 1;
  f.hidden = false;
  f.style.left = (e.clientX - r.left) / k + 'px';
  f.style.top = (e.clientY - r.top) / k + 'px';
  f.classList.toggle('down', (e.buttons & 1) === 1);
}

function recStartUi(rec) {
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
}

// Grabación nítida: fotos a doble densidad por el protocolo de depuración. Devuelve false si no arrancó.
async function startSharpRecord() {
  const rec = { stream: { getTracks: () => [] }, raf: 0, timer: 0, t0: 0, finish: null, ext: 'mp4', describe: () => '', sharp: true };
  state.rec = rec;
  el.btnRec.setAttribute('aria-pressed', 'true');
  el.recTime.classList.add('on');
  el.recTime.textContent = 'Iniciando';
  const bg = prefs.capBg === 'custom' ? prefs.capBgColor : CAP_BGS[prefs.capBg] ? CAP_BGS[prefs.capBg][0] : '';
  el.recArea.style.background = bg || getComputedStyle(document.body).getPropertyValue('--bg').trim() || '#0b0d11';
  document.body.classList.add('recording');
  // El cursor no sale en las fotos: la página avisa dónde está y se dibuja encima.
  if (!state.finger) {
    state.finger = h('div', 'rec-finger');
    state.finger.hidden = true;
    el.screen.appendChild(state.finger);
    for (const type of ['mousemove', 'mousedown', 'mouseup', 'mouseleave']) el.screen.addEventListener(type, fingerOverChrome);
  }
  pageCmd({ cmd: 'ptr', on: true });
  try {
    const native = window.devicePixelRatio;
    const density = Math.min(3, Math.max(2, Math.round(native * 2)));
    const sharp = await recordSharp({
      tabId: state.tabId,
      density,
      fps: 30,
      quality: prefs.recQuality,
      onEnd: () => {
        if (state.rec === rec) stopRecord();
      },
      getClip: () => {
        const r = el.recArea.getBoundingClientRect();
        return { x: r.left, y: r.top, width: r.width, height: r.height };
      },
    });
    if (state.rec !== rec) {
      sharp.finish().catch(() => {});
      return true;
    }
    rec.finish = sharp.finish;
    rec.describe = () => {
      const i = sharp.info();
      return `MP4 nítido ${i.width} × ${i.height} (${comma(i.density)}x), ${comma(i.fps)} cuadros por segundo, ${i.constant ? 'calidad constante' : 'tasa variable'}, ${i.hardware ? 'GPU' : 'CPU'}`;
    };
    recStartUi(rec);
    return true;
  } catch (e) {
    console.warn('Bolsillo: no se pudo grabar en modo nítido, se usa el fluido.', e);
    if (state.rec === rec) state.rec = null;
    document.body.classList.remove('recording');
    pageCmd({ cmd: 'ptr', on: false });
    if (state.finger) state.finger.hidden = true;
    el.btnRec.setAttribute('aria-pressed', 'false');
    el.recTime.textContent = 'Grabar';
    el.recTime.classList.remove('on');
    toast('El modo nítido no arrancó (' + e.message + '). Se graba en modo fluido.');
    return false;
  }
}

async function toggleRecord() {
  if (state.rec) {
    stopRecord();
    return;
  }
  closePopover();
  if (prefs.recMode === 'nitido' && prefs.recFormat !== 'webm' && sharpAvailable()) {
    if (await startSharpRecord()) return;
  }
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
    if (prefs.recFormat !== 'webm' && mp4Available()) {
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
    if (mp4) {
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
      rec.describe = () => `WebM, ${how}` + (prefs.recFormat !== 'webm' ? `. No se pudo en MP4${mp4Error ? ': ' + mp4Error : ''}` : '');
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
function toggleFold() {
  if (state.device.pair) setDevice(state.device.pair);
}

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
  segPref($('segRecMode'), 'recMode');
  el.btnRecStop.addEventListener('click', stopRecord);

  el.btnFold.addEventListener('click', toggleFold);
  el.btnKb.addEventListener('click', toggleKeyboard);
  el.btnRec.addEventListener('click', toggleRecord);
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
    fit();
  });

  chrome.webNavigation.onCommitted.addListener(onFrameNavigation);
  chrome.webNavigation.onCommitted.addListener(onFrameCommitted);
  chrome.webNavigation.onHistoryStateUpdated.addListener(onFrameNavigation);
  chrome.webNavigation.onReferenceFragmentUpdated.addListener(onFrameNavigation);

  // La página simulada avisa su color de fondo o theme-color.
  chrome.runtime.onMessage.addListener((msg, sender, respond) => {
    if (!msg || !sender.tab || sender.tab.id !== state.tabId) return;
    if (msg.type === 'bolsillo-theme') {
      setPageColor(msg.color, msg.bg);
    } else if (msg.type === 'bolsillo-ptr') {
      const f = state.finger;
      if (!f) return;
      if (msg.hide) {
        f.hidden = true;
        return;
      }
      const v = state.layout.view;
      f.hidden = false;
      f.style.left = v.x + msg.x + 'px';
      f.style.top = v.y + msg.y + 'px';
      f.classList.toggle('down', !!msg.down);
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
  state.device = findDevice(prefs.deviceId);
  state.landscape = !!prefs.landscape;
  document.body.dataset.theme = prefs.theme === 'claro' ? 'claro' : 'oscuro';
  document.body.classList.toggle('finger', !!prefs.touch);

  const initial = new URLSearchParams(location.search).get('url') || '';
  setUrl(/^https?:\/\//i.test(initial) ? initial : '');
  el.url.value = state.url;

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

init();
