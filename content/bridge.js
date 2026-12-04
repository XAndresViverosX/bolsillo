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
      '[data-bolsillo-fx="h"]{visibility:hidden!important}' +
      'html[data-bolsillo-inspect],html[data-bolsillo-inspect] *{cursor:crosshair!important}';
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

    // ---- inspector de elementos ------------------------------------------------------
    // Al pasar el puntero se dibuja la caja del elemento (contenido, relleno y margen, con los
    // colores de las herramientas de desarrollo) y una ficha con su tamaño, tipografía y colores.
    // Un clic copia esos estilos. Esc o el mismo botón lo apagan.
    const INSPECT = (() => {
      let on = false;
      let host = null;
      let root = null;
      let current = null;
      let W = { font: 'Fuente', color: 'Color', bg: 'Fondo', pad: 'Relleno', mar: 'Margen', rad: 'Radio', none: 'transparente' };
      const WORDS_EN = { font: 'Font', color: 'Color', bg: 'Background', pad: 'Padding', mar: 'Margin', rad: 'Radius', none: 'transparent' };
      const WORDS_ES = W;
      const px = (v) => Math.round(parseFloat(v) * 10) / 10 || 0;
      const hex = (c) => {
        const m = /rgba?\(([^)]+)\)/.exec(c || '');
        if (!m) return c || '';
        const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);
        const hx = (n) => Math.round(n).toString(16).padStart(2, '0');
        const a = p.length > 3 ? p[3] : 1;
        if (a === 0) return W.none;
        return '#' + hx(p[0]) + hx(p[1]) + hx(p[2]) + (a < 1 ? hx(a * 255) : '');
      };
      const four = (cs, k) => {
        const v = ['Top', 'Right', 'Bottom', 'Left'].map((s) => px(cs[k + s]));
        if (v.every((x) => x === v[0])) return String(v[0]);
        if (v[0] === v[2] && v[1] === v[3]) return v[0] + ' ' + v[1];
        return v.join(' ');
      };
      const name = (el) => {
        let s = el.tagName.toLowerCase();
        if (el.id) s += '#' + el.id;
        const cls = [...el.classList].slice(0, 2);
        if (cls.length) s += '.' + cls.join('.');
        return s;
      };
      const build = () => {
        host = document.createElement('bolsillo-inspect');
        host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none';
        root = host.attachShadow({ mode: 'closed' });
        root.innerHTML =
          '<style>' +
          '.b{position:fixed;box-sizing:border-box;border-style:solid}' +
          '.m{border-color:rgba(246,178,107,.55)}' +
          '.p{border-color:rgba(147,196,125,.6);background:rgba(111,168,220,.55)}' +
          '.t{position:fixed;max-width:min(300px,calc(100vw - 16px));background:#15171f;color:#eef0f5;border-radius:9px;padding:8px 10px;' +
          'font:500 11.5px/1.45 -apple-system,"Segoe UI",Roboto,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.35)}' +
          '.t b{font-weight:650;color:#8fb4ff}.t .s{color:#a3a8b8}.t i{display:inline-block;width:10px;height:10px;border-radius:3px;margin:0 4px -1px 0;box-shadow:0 0 0 1px rgba(255,255,255,.25)}' +
          '</style><div class="b m"></div><div class="b p"></div><div class="t"></div>';
        document.documentElement.appendChild(host);
      };
      const info = (el) => {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        const family = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
        return {
          name: name(el), w: px(r.width), h: px(r.height),
          font: `${px(cs.fontSize)}px / ${cs.lineHeight === 'normal' ? 'normal' : px(cs.lineHeight) + 'px'}, ${cs.fontWeight}, ${family}`,
          color: hex(cs.color), bg: hex(cs.backgroundColor),
          pad: four(cs, 'padding'), mar: four(cs, 'margin'), radius: px(cs.borderTopLeftRadius),
          cs, r,
        };
      };
      const draw = (el) => {
        const i = info(el);
        const { cs, r } = i;
        const mt = px(cs.marginTop), mr = px(cs.marginRight), mb = px(cs.marginBottom), ml = px(cs.marginLeft);
        const m = root.querySelector('.m');
        Object.assign(m.style, {
          left: r.left - Math.max(0, ml) + 'px', top: r.top - Math.max(0, mt) + 'px',
          width: r.width + Math.max(0, ml) + Math.max(0, mr) + 'px', height: r.height + Math.max(0, mt) + Math.max(0, mb) + 'px',
          borderWidth: `${Math.max(0, mt)}px ${Math.max(0, mr)}px ${Math.max(0, mb)}px ${Math.max(0, ml)}px`,
        });
        const bt = px(cs.borderTopWidth), br = px(cs.borderRightWidth), bb = px(cs.borderBottomWidth), bl = px(cs.borderLeftWidth);
        const p = root.querySelector('.p');
        Object.assign(p.style, {
          left: r.left + bl + 'px', top: r.top + bt + 'px', width: Math.max(0, r.width - bl - br) + 'px', height: Math.max(0, r.height - bt - bb) + 'px',
          borderWidth: `${px(cs.paddingTop)}px ${px(cs.paddingRight)}px ${px(cs.paddingBottom)}px ${px(cs.paddingLeft)}px`,
        });
        const t = root.querySelector('.t');
        const sw = (c) => (c && c !== W.none ? `<i style="background:${c}"></i>` : '');
        t.innerHTML =
          `<b></b> <span class="s">${i.w} × ${i.h}</span><br>` +
          `<span class="s">${W.font}</span> ${i.font.replace(/</g, '')}<br>` +
          `<span class="s">${W.color}</span> ${sw(i.color)}${i.color} &nbsp;<span class="s">${W.bg}</span> ${sw(i.bg)}${i.bg}<br>` +
          `<span class="s">${W.pad}</span> ${i.pad} &nbsp;<span class="s">${W.mar}</span> ${i.mar}` +
          (i.radius ? ` &nbsp;<span class="s">${W.rad}</span> ${i.radius}` : '');
        t.querySelector('b').textContent = i.name;
        const below = r.bottom + 8;
        const th = t.offsetHeight;
        const top = below + th < innerHeight ? below : Math.max(4, r.top - th - 8);
        t.style.top = top + 'px';
        t.style.left = Math.max(8, Math.min(r.left, innerWidth - t.offsetWidth - 8)) + 'px';
      };
      const pick = (x, y) => {
        host.style.display = 'none';
        const el = document.elementFromPoint(x, y);
        host.style.display = '';
        return el && el !== document.documentElement ? el : null;
      };
      const move = (e) => {
        if (!e.isTrusted) return;
        const el = pick(e.clientX, e.clientY);
        if (el && el !== current) {
          current = el;
          draw(el);
        }
      };
      const block = (e) => {
        if (!e.isTrusted) return;
        e.preventDefault();
        e.stopImmediatePropagation();
      };
      const click = (e) => {
        block(e);
        const el = pick(e.clientX, e.clientY);
        if (!el) return;
        const i = info(el);
        const css =
          `/* ${i.name} */\n` +
          `width: ${i.w}px;\nheight: ${i.h}px;\n` +
          `font: ${i.cs.fontWeight} ${px(i.cs.fontSize)}px/${i.cs.lineHeight === 'normal' ? 'normal' : px(i.cs.lineHeight) + 'px'} ${i.cs.fontFamily};\n` +
          `color: ${i.color};\n` +
          (i.bg !== W.none ? `background-color: ${i.bg};\n` : '') +
          `padding: ${i.pad.split(' ').map((v) => v + 'px').join(' ')};\n` +
          `margin: ${i.mar.split(' ').map((v) => v + 'px').join(' ')};\n` +
          (i.radius ? `border-radius: ${i.radius}px;\n` : '');
        send({ type: 'bolsillo-inspect-copy', name: i.name, css });
      };
      const key = (e) => {
        if (e.key === 'Escape') {
          block(e);
          set(false);
          send({ type: 'bolsillo-inspect-off' });
        }
      };
      const scroll = () => current && draw(current);
      const EVENTS = ['pointerdown', 'mousedown', 'mouseup', 'pointerup', 'touchstart', 'touchend', 'contextmenu', 'dblclick'];
      const set = (v, lang) => {
        if (lang) W = lang === 'en' ? WORDS_EN : WORDS_ES;
        if (v === on) return;
        on = v;
        const de = document.documentElement;
        if (on) {
          if (!host) build();
          host.style.display = '';
          de.setAttribute('data-bolsillo-inspect', '');
          window.addEventListener('mousemove', move, true);
          window.addEventListener('click', click, true);
          window.addEventListener('keydown', key, true);
          window.addEventListener('scroll', scroll, true);
          EVENTS.forEach((t) => window.addEventListener(t, block, true));
        } else {
          de.removeAttribute('data-bolsillo-inspect');
          if (host) host.style.display = 'none';
          current = null;
          window.removeEventListener('mousemove', move, true);
          window.removeEventListener('click', click, true);
          window.removeEventListener('keydown', key, true);
          window.removeEventListener('scroll', scroll, true);
          EVENTS.forEach((t) => window.removeEventListener(t, block, true));
        }
      };
      return { set };
    })();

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
      } else if (msg.cmd === 'inspect') {
        INSPECT.set(!!msg.on, msg.lang);
        respond({ ok: true });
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
