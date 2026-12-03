// Teclado en pantalla. Las teclas escriben en el campo que tiene el foco dentro de la página
// (el simulador le manda cada tecla a content/bridge.js). El teclado físico sigue funcionando.

export function keyboardHeight(d, landscape, safe) {
  const phone = d.type === 'phone';
  if (d.os !== 'android') {
    if (!phone) return landscape ? 400 : 320;
    if (landscape) return 188 + safe.b;
    return d.home ? 260 : 302 + safe.b;
  }
  if (!phone) return 310;
  return landscape ? 196 : 286 + safe.b;
}

const LETTERS = ['qwertyuiop', 'asdfghjklñ', 'zxcvbnm'];
const LETTERS_EN = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const SYMBOLS = ['1234567890', '-/:;()$&@"', '.,?!\'%#+'];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function buildKeyboard({ ios, numeric, safeB, indicator, layer = 'abc', shift = false, en = false }) {
  const key = (label, k, cls = '') => `<button type="button" tabindex="-1" class="kb-key ${cls}" data-k="${esc(k)}">${esc(label)}</button>`;
  const chars = (row) => [...row].map((c) => {
    const out = layer === 'abc' && shift ? c.toUpperCase() : c;
    return key(out, out);
  }).join('');
  let rows;
  if (numeric) {
    rows = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], [',', '0', 'back']]
      .map((r) => `<div class="kb-row">${r.map((k) => (k === 'back' ? key('⌫', 'back', 'kb-fn') : key(k, k, k === ',' ? 'kb-fn' : ''))).join('')}</div>`)
      .join('');
  } else {
    const set = layer === 'sym' ? SYMBOLS : en ? LETTERS_EN : LETTERS;
    rows =
      `<div class="kb-row">${chars(set[0])}</div>` +
      `<div class="kb-row">${chars(set[1])}</div>` +
      `<div class="kb-row">${layer === 'abc' ? key('⇧', 'shift', 'kb-fn kb-wide' + (shift ? ' kb-on' : '')) : ''}${chars(set[2])}${key('⌫', 'back', 'kb-fn kb-wide')}</div>` +
      `<div class="kb-row">${key(layer === 'abc' ? '123' : 'ABC', 'layer', 'kb-fn kb-wide')}${key('espacio', ' ', 'kb-space')}${key(ios ? 'intro' : '↵', 'enter', 'kb-fn kb-enter')}</div>`;
  }
  return (
    `<div class="kb-keys ${numeric ? 'kb-num' : ''}">${rows}</div>` +
    `<div class="kb-safe" style="height:${safeB}px">${indicator ? '<i></i>' : ''}</div>`
  );
}

export function keyboardClass({ ios, dark }) {
  return 'kb ' + (ios ? 'kb-ios' : 'kb-android') + (dark ? ' kb-dark' : '');
}
