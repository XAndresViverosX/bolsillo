// Bolsillo: corre en el mundo aislado de cada marco.
// Solo actúa cuando la página está dentro del simulador de esta extensión.
(() => {
  try {
    if (window.top === window) return;
    const ao = location.ancestorOrigins;
    if (!ao || !ao.length) return;
    const own = new URL(chrome.runtime.getURL('')).origin;
    if (ao[ao.length - 1] !== own) return;

    // En la vista de comparar cada equipo lleva un número; con él se etiquetan sus avisos
    // y se filtran las órdenes del simulador.
    let cmpId = null;
    try {
      if (window.parent === window.top && window.name.startsWith('__bolsillo__:')) {
        const c = JSON.parse(window.name.slice(13)).cmp;
        if (typeof c === 'number') cmpId = c;
      }
    } catch (_) {}
    let syncedUntil = 0;

    const send = (msg, cb) => {
      if (cmpId !== null) msg.cmp = cmpId;
      try {
        const p = chrome.runtime.sendMessage(msg);
        if (p && p.then) p.then((r) => cb && cb(r)).catch(() => {});
      } catch (_) {}
    };

    // ---- barras de desplazamiento: en un celular no ocupan ancho ----------------
    const style = document.createElement('style');
    style.setAttribute('data-bolsillo', '');
    style.textContent =
      '*{scrollbar-width:none!important}' +
      '::-webkit-scrollbar{width:0!important;height:0!important;display:none!important}' +
      '[data-bolsillo-fx="h"]{visibility:hidden!important}';
    const mount = () => {
      const host = document.head || document.documentElement;
      if (!host) return false;
      host.appendChild(style);
      return true;
    };
    if (!mount()) {
      const mo = new MutationObserver(() => {
        if (mount()) mo.disconnect();
      });
      mo.observe(document, { childList: true, subtree: true });
    }

    // ---- teclado en pantalla: avisar cuando un campo recibe o pierde el foco -----
    const NO_KEYBOARD = ['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'range', 'color', 'image', 'hidden', 'date', 'time', 'datetime-local', 'month', 'week'];
    const editable = (el) => {
      if (!el || el.nodeType !== 1) return false;
      if (el.isContentEditable) return true;
      if (el.tagName === 'TEXTAREA') return !el.readOnly && !el.disabled;
      if (el.tagName === 'INPUT') {
        return !el.readOnly && !el.disabled && !NO_KEYBOARD.includes((el.type || 'text').toLowerCase());
      }
      return false;
    };
    const numeric = (el) => {
      const mode = (el.getAttribute('inputmode') || '').toLowerCase();
      const type = (el.type || '').toLowerCase();
      return ['numeric', 'decimal', 'tel'].includes(mode) || ['number', 'tel'].includes(type);
    };
    let kbTimer = 0;
    let spacer = null;
    document.addEventListener(
      'focusin',
      (e) => {
        const el = e.target;
        if (!editable(el)) return;
        clearTimeout(kbTimer);
        send({ type: 'bolsillo-kb', open: true, numeric: numeric(el) }, (res) => {
          // El teclado tapa la parte de abajo: subir el campo si quedó escondido.
          if (!res || !(res.overlap > 0) || window.parent !== window.top) return;
          const r = el.getBoundingClientRect();
          const limit = window.innerHeight - res.overlap - 16;
          if (r.bottom <= limit) return;
          // Si el campo está al final de la página no hay hacia dónde desplazar:
          // se agrega espacio temporal, que es lo que logra el teléfono al mover la vista.
          const room = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
          if (room < r.bottom - limit && document.body && !spacer) {
            spacer = document.createElement('div');
            spacer.setAttribute('data-bolsillo-kb', '');
            spacer.style.cssText = 'height:' + res.overlap + 'px;flex:none;pointer-events:none';
            document.body.appendChild(spacer);
          }
          window.scrollBy({ top: r.bottom - limit, behavior: 'smooth' });
        });
      },
      true
    );
    document.addEventListener(
      'focusout',
      () => {
        clearTimeout(kbTimer);
        kbTimer = setTimeout(() => {
          if (editable(document.activeElement)) return;
          send({ type: 'bolsillo-kb', open: false });
          if (spacer) {
            spacer.remove();
            spacer = null;
          }
        }, 150);
      },
      true
    );

    // ---- teclado físico: avisar cada tecla para que el teclado en pantalla la marque ----
    const keyFx = (e, down) => {
      if (!e.isTrusted || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (!editable(t)) return;
      // En campos de contraseña no se avisa nada, igual que un teléfono no muestra la tecla.
      if (t.tagName === 'INPUT' && (t.type || '').toLowerCase() === 'password') return;
      send({ type: 'bolsillo-keyfx', key: e.key, down });
    };
    document.addEventListener('keydown', (e) => keyFx(e, true), true);
    document.addEventListener('keyup', (e) => keyFx(e, false), true);

    // Lo que sigue solo aplica a la página principal del simulador, no a marcos anidados.
    if (window.parent !== window.top) return;

    // ---- color de la página, para pintar la barra de estado ----------------------
    const opaque = (c) => c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c);
    const report = () => {
      try {
        const meta = document.querySelector('meta[name="theme-color"]');
        let bg = '#ffffff';
        if (document.body) {
          const b = getComputedStyle(document.body).backgroundColor;
          const h = getComputedStyle(document.documentElement).backgroundColor;
          bg = opaque(b) ? b : opaque(h) ? h : '#ffffff';
        }
        const color = meta && meta.content ? meta.content.trim() : bg;
        send({ type: 'bolsillo-theme', color, bg });
      } catch (_) {}
    };
    // ---- título de la página, para el nombre de la pestaña ---------------------------
    let lastTitle = null;
    const reportTitle = () => {
      const t = (document.title || '').trim().slice(0, 200);
      if (t === lastTitle) return;
      lastTitle = t;
      send({ type: 'bolsillo-title', title: t });
    };
    const watchTitle = () => {
      reportTitle();
      // El <title> puede cambiar o crearse después (aplicaciones de una sola página).
      if (document.head) new MutationObserver(reportTitle).observe(document.head, { childList: true, subtree: true, characterData: true });
    };
    document.addEventListener('DOMContentLoaded', watchTitle);
    window.addEventListener('load', reportTitle);

    document.addEventListener('DOMContentLoaded', report);
    window.addEventListener('load', () => {
      report();
      setTimeout(report, 1500);
    });

    // ---- desplazamiento: el navegador del teléfono encoge sus barras al bajar ----
    let lastY = window.scrollY;
    let pending = false;
    window.addEventListener(
      'scroll',
      () => {
        if (pending) return;
        pending = true;
        setTimeout(() => {
          pending = false;
          const y = window.scrollY;
          const dy = y - lastY;
          lastY = y;
          if (!dy) return;
          // Un desplazamiento que vino de otro equipo de la comparación no se reenvía.
          if (cmpId !== null && performance.now() < syncedUntil) return;
          send({
            type: 'bolsillo-scroll', y, dy,
            range: document.documentElement.scrollHeight - window.innerHeight,
          });
        }, cmpId !== null ? 24 : 90);
      },
      { passive: true }
    );

    // ---- órdenes del simulador para la captura de página completa ---------------
    let fixedEls = [];
    const setFixed = (mode) => {
      if (mode === 'mark') {
        fixedEls = [];
        const all = document.body ? document.body.querySelectorAll('*') : [];
        const max = Math.min(all.length, 6000);
        for (let i = 0; i < max; i++) {
          const pos = getComputedStyle(all[i]).position;
          if (pos === 'fixed' || pos === 'sticky') fixedEls.push(all[i]);
        }
        return;
      }
      const half = window.innerHeight / 2;
      for (const el of fixedEls) {
        let hide = mode === 'hide';
        if (mode === 'top' || mode === 'bottom') {
          el.removeAttribute('data-bolsillo-fx');
          const r = el.getBoundingClientRect();
          const isBottom = r.top + r.height / 2 > half;
          hide = mode === 'top' ? isBottom : !isBottom;
        }
        if (hide) el.setAttribute('data-bolsillo-fx', 'h');
        else el.removeAttribute('data-bolsillo-fx');
      }
    };

    chrome.runtime.onMessage.addListener((msg, _sender, respond) => {
      if (!msg || msg.type !== 'bolsillo-cmd') return;
      // Cada orden va al equipo principal o a uno concreto de la comparación.
      if ((msg.cmp ?? null) !== cmpId) return;
      if (msg.cmd === 'scrollRatio') {
        const range = document.documentElement.scrollHeight - window.innerHeight;
        syncedUntil = performance.now() + 160;
        window.scrollTo({ top: Math.round(range * msg.ratio), left: 0, behavior: 'instant' });
        return;
      }
      const doc = document.documentElement;
      if (msg.cmd === 'measure') {
        respond({
          sh: Math.max(doc.scrollHeight, document.body ? document.body.scrollHeight : 0),
          ih: window.innerHeight,
          y: window.scrollY,
        });
      } else if (msg.cmd === 'scroll') {
        window.scrollTo({ top: msg.y, left: 0, behavior: 'instant' });
        requestAnimationFrame(() => requestAnimationFrame(() => respond({ y: window.scrollY })));
        return true; // respuesta asíncrona
      } else if (msg.cmd === 'fixed') {
        setFixed(msg.mode);
        respond({ ok: true });
      } else if (msg.cmd === 'key') {
        // Una tecla del teclado en pantalla: se escribe en el campo que tiene el foco.
        const el = document.activeElement;
        if (!editable(el)) {
          respond({ ok: false });
          return;
        }
        const k = msg.key;
        const name = k === 'back' ? 'Backspace' : k === 'enter' ? 'Enter' : k;
        const init = { key: name, code: name.length > 1 ? name : '', bubbles: true, cancelable: true, composed: true };
        const allowed = el.dispatchEvent(new KeyboardEvent('keydown', init));
        if (allowed) {
          if (k === 'back') document.execCommand('delete');
          else if (k === 'enter') {
            if (el.tagName === 'TEXTAREA' || el.isContentEditable) document.execCommand('insertLineBreak');
            else if (el.form && el.form.requestSubmit) el.form.requestSubmit();
          } else document.execCommand('insertText', false, k);
        }
        el.dispatchEvent(new KeyboardEvent('keyup', init));
        respond({ ok: true });
      }
    });
  } catch (_) {
    /* fuera del simulador no se hace nada */
  }
})();
