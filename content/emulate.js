// Bolsillo: corre en el mundo principal de cada marco, antes que los scripts de la página.
// Solo actúa dentro del simulador. La configuración del dispositivo llega en window.name,
// que el simulador fija en el atributo name del iframe.
(() => {
  const PREFIX = '__bolsillo__:';
  let cfg = null;

  try {
    if (window.top === window) return;
    const ao = location.ancestorOrigins;
    if (!ao || !ao.length) return;
    if (!String(ao[ao.length - 1]).startsWith('chrome-extension://')) return;

    if (typeof window.name === 'string' && window.name.startsWith(PREFIX)) {
      cfg = JSON.parse(window.name.slice(PREFIX.length));
    } else {
      // Marco anidado dentro de la página simulada: hereda del padre si es del mismo origen.
      try {
        cfg = window.parent.__bolsilloCfg || null;
      } catch (_) {
        cfg = null;
      }
    }
  } catch (_) {
    return;
  }
  if (!cfg || typeof cfg.ua !== 'string') return;

  try {
    Object.defineProperty(window, '__bolsilloCfg', { value: cfg, enumerable: false, configurable: true });
  } catch (_) {}

  const getter = (obj, prop, fn) => {
    try {
      Object.defineProperty(obj, prop, { get: fn, configurable: true, enumerable: true });
    } catch (_) {}
  };

  // ---- navigator -----------------------------------------------------------
  const N = Navigator.prototype;
  getter(N, 'userAgent', () => cfg.ua);
  getter(N, 'appVersion', () => cfg.ua.replace(/^Mozilla\//, ''));
  getter(N, 'platform', () => cfg.platform);
  getter(N, 'vendor', () => cfg.vendor);
  getter(N, 'maxTouchPoints', () => 5);

  if (cfg.os === 'android') {
    const real = navigator.userAgentData;
    const brands = real && real.brands ? real.brands : [];
    const low = { brands, mobile: !!cfg.mobile, platform: 'Android' };
    const uaData = {
      brands,
      mobile: !!cfg.mobile,
      platform: 'Android',
      getHighEntropyValues: async (hints) => {
        const all = {
          ...low,
          architecture: '',
          bitness: '',
          model: cfg.model || '',
          platformVersion: '15.0.0',
          uaFullVersion: (cfg.ua.match(/Chrome\/([\d.]+)/) || [, ''])[1],
          fullVersionList: brands,
          wow64: false,
          formFactors: [cfg.mobile ? 'Mobile' : 'Tablet'],
        };
        const out = { ...low };
        (hints || []).forEach((h) => {
          if (h in all) out[h] = all[h];
        });
        return out;
      },
      toJSON: () => ({ ...low }),
    };
    getter(N, 'userAgentData', () => uaData);
  } else {
    // Safari no expone userAgentData.
    getter(N, 'userAgentData', () => undefined);
  }

  // ---- screen --------------------------------------------------------------
  const scr = { w: cfg.sw, h: cfg.sh };
  const S = Screen.prototype;
  getter(S, 'width', () => scr.w);
  getter(S, 'height', () => scr.h);
  getter(S, 'availWidth', () => scr.w);
  getter(S, 'availHeight', () => scr.h);

  // El simulador avisa cuando se gira el dispositivo.
  window.addEventListener('message', (ev) => {
    try {
      if (!String(ev.origin).startsWith('chrome-extension://')) return;
      const m = ev.data && ev.data.__bolsillo;
      if (m && m.sw && m.sh) {
        scr.w = m.sw;
        scr.h = m.sh;
      }
    } catch (_) {}
  });

  if (!cfg.touch) return;

  // =========================================================================
  // El mouse como un dedo
  // =========================================================================
  try {
    if (!('ontouchstart' in window)) window.ontouchstart = null;
    if (!('ontouchstart' in document)) document.ontouchstart = null;
  } catch (_) {}

  // (pointer: coarse) y (hover: none) deben dar verdadero desde JS.
  try {
    const TRUE = '(min-width: 0px)';
    const FALSE = '(max-width: 0px)';
    const native = window.matchMedia.bind(window);
    const rewrite = (q) =>
      String(q)
        .replace(/\(\s*(any-)?pointer\s*:\s*coarse\s*\)/gi, TRUE)
        .replace(/\(\s*(any-)?pointer\s*:\s*(fine|none)\s*\)/gi, FALSE)
        .replace(/\(\s*(any-)?hover\s*:\s*none\s*\)/gi, TRUE)
        .replace(/\(\s*(any-)?hover\s*:\s*hover\s*\)/gi, FALSE);
    window.matchMedia = function matchMedia(q) {
      return native(rewrite(q));
    };
  } catch (_) {}

  // ---- cursor: un círculo del tamaño de la yema, que se hunde al presionar ----
  const cursor = (r, alpha) => {
    const svg =
      `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'>` +
      `<circle cx='16' cy='16' r='${r + 1.3}' fill='none' stroke='rgba(0,0,0,.3)' stroke-width='1'/>` +
      `<circle cx='16' cy='16' r='${r}' fill='rgba(70,72,82,${alpha})' stroke='rgba(255,255,255,.92)' stroke-width='1.6'/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 16 16, auto`;
  };
  const style = document.createElement('style');
  style.setAttribute('data-bolsillo-touch', '');
  style.textContent =
    `*,*::before,*::after{cursor:${cursor(12, 0.26)}!important;-webkit-tap-highlight-color:transparent}` +
    `html[data-bolsillo-press],html[data-bolsillo-press] *,html[data-bolsillo-press] *::before,html[data-bolsillo-press] *::after{cursor:${cursor(9.5, 0.5)}!important}`;
  const mountStyle = () => {
    const host = document.head || document.documentElement;
    if (!host) return false;
    host.appendChild(style);
    return true;
  };
  if (!mountStyle()) {
    const mo = new MutationObserver(() => {
      if (mountStyle()) mo.disconnect();
    });
    mo.observe(document, { childList: true, subtree: true });
  }
  const setPressed = (on) => {
    const el = document.documentElement;
    if (!el) return;
    if (on) el.setAttribute('data-bolsillo-press', '');
    else el.removeAttribute('data-bolsillo-press');
  };

  // ---- onda al tocar y al dejar presionado --------------------------------------
  let rippleHost = null;
  let rippleRoot = null;
  const ripple = (x, y, long) => {
    try {
      if (!rippleHost || !rippleHost.isConnected) {
        rippleHost = document.createElement('bolsillo-touch');
        rippleHost.style.cssText = 'all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483647';
        rippleRoot = rippleHost.attachShadow({ mode: 'closed' });
        const st = document.createElement('style');
        st.textContent =
          'i{position:absolute;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;' +
          'background:rgba(110,114,126,.34);box-shadow:0 0 0 1px rgba(255,255,255,.4);animation:t .4s ease-out forwards}' +
          'i.l{width:64px;height:64px;margin:-32px 0 0 -32px;background:rgba(110,114,126,.16);' +
          'box-shadow:0 0 0 2px rgba(110,114,126,.6),0 0 0 3px rgba(255,255,255,.35);animation:l .55s ease-out forwards}' +
          '@keyframes t{from{transform:scale(.45);opacity:1}to{transform:scale(1.2);opacity:0}}' +
          '@keyframes l{from{transform:scale(.4);opacity:0}35%{opacity:1}to{transform:scale(1);opacity:0}}' +
          '@media (prefers-reduced-motion:reduce){i{animation-duration:.01s}}';
        rippleRoot.appendChild(st);
        document.documentElement.appendChild(rippleHost);
      }
      const dot = document.createElement('i');
      if (long) dot.className = 'l';
      dot.style.left = x + 'px';
      dot.style.top = y + 'px';
      rippleRoot.appendChild(dot);
      setTimeout(() => dot.remove(), 800);
    } catch (_) {}
  };

  if (typeof Touch !== 'function' || typeof TouchEvent !== 'function') return;

  // ---- eventos táctiles ------------------------------------------------------
  // Devuelve false si la página canceló el evento (preventDefault), igual que dispatchEvent.
  const fire = (type, e, target) => {
    if (!target || typeof target.dispatchEvent !== 'function') return true;
    let t;
    try {
      t = new Touch({
        identifier: 1, target,
        clientX: e.clientX, clientY: e.clientY, screenX: e.screenX, screenY: e.screenY,
        pageX: e.pageX, pageY: e.pageY,
        radiusX: 11.5, radiusY: 11.5, rotationAngle: 0, force: type === 'touchend' ? 0 : 1,
      });
    } catch (_) {
      return true;
    }
    const live = type === 'touchend' ? [] : [t];
    return target.dispatchEvent(
      new TouchEvent(type, {
        bubbles: true, cancelable: true, composed: true,
        touches: live, targetTouches: live, changedTouches: [t],
        ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey,
      })
    );
  };

  // ---- arrastrar para desplazar, con inercia ----------------------------------
  const SLOP = 8; // px que hay que mover para que deje de ser un toque
  const LONG_PRESS = 550; // ms
  let g = null; // gesto en curso
  let momentum = 0;
  let longTimer = 0;

  const rootScroller = () => document.scrollingElement || document.documentElement;
  const canScroll = (el, axis, delta) => {
    const cs = getComputedStyle(el);
    const ov = axis === 'y' ? cs.overflowY : cs.overflowX;
    if (ov !== 'auto' && ov !== 'scroll' && ov !== 'overlay') return false;
    if (axis === 'y') {
      if (el.scrollHeight <= el.clientHeight + 1) return false;
      return delta < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    }
    if (el.scrollWidth <= el.clientWidth + 1) return false;
    return delta < 0 ? el.scrollLeft > 0 : el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
  };
  // El contenedor que se mueve: el más cercano que pueda desplazarse en esa dirección, o la página.
  const findScroller = (start, axis, delta) => {
    const root = rootScroller();
    for (let el = start; el && el.nodeType === 1; el = el.parentElement || (el.getRootNode().host || null)) {
      if (el === root || el === document.body || el === document.documentElement) break;
      if (canScroll(el, axis, delta)) return el;
    }
    return root;
  };
  const touchAction = (start) => {
    let x = true;
    let y = true;
    for (let el = start; el && el.nodeType === 1; el = el.parentElement) {
      const ta = getComputedStyle(el).touchAction || '';
      if (ta === 'none') return { x: false, y: false };
      if (ta.includes('pan-x') && !ta.includes('pan-y')) y = false;
      if (ta.includes('pan-y') && !ta.includes('pan-x')) x = false;
    }
    return { x, y };
  };
  const scrollAxis = (el, axis, d) => {
    if (axis === 'y') el.scrollBy({ top: d, left: 0, behavior: 'instant' });
    else el.scrollBy({ top: 0, left: d, behavior: 'instant' });
  };
  const stopMomentum = () => {
    if (momentum) cancelAnimationFrame(momentum);
    momentum = 0;
  };
  const startMomentum = (el, axis, v0) => {
    let v = Math.max(-4, Math.min(4, v0)); // px por ms
    if (Math.abs(v) < 0.1) return;
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(34, now - last);
      last = now;
      const before = axis === 'y' ? el.scrollTop : el.scrollLeft;
      scrollAxis(el, axis, v * dt);
      const after = axis === 'y' ? el.scrollTop : el.scrollLeft;
      v *= Math.exp(-dt / 325); // el mismo tipo de freno que un deslizamiento real
      if (Math.abs(v) < 0.02 || Math.abs(after - before) < 0.05) {
        momentum = 0;
        return;
      }
      momentum = requestAnimationFrame(step);
    };
    momentum = requestAnimationFrame(step);
  };
  // Tras arrastrar o dejar presionado, el clic que suelta el mouse no cuenta como toque.
  const swallowClick = () => {
    const eat = (ev) => {
      ev.stopImmediatePropagation();
      ev.preventDefault();
    };
    window.addEventListener('click', eat, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', eat, { capture: true }), 320);
  };
  // Campos de texto: en un teléfono, arrastrar desde un campo desplaza la página y solo un toque lo enfoca.
  const NOT_TEXT = ['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'range', 'color', 'image', 'hidden'];
  const textField = (el) => {
    const f = el && el.closest && el.closest('input,textarea,[contenteditable]:not([contenteditable="false"])');
    if (!f) return null;
    if (f.tagName === 'INPUT' && NOT_TEXT.includes((f.type || 'text').toLowerCase())) return null;
    return f;
  };
  // Controles que se dejan al navegador tal cual.
  const nativeOnly = (el) => !!(el && el.closest && el.closest('select,input[type="range"]'));

  const finish = (e) => {
    const cur = g;
    if (!cur) return;
    g = null;
    clearTimeout(longTimer);
    setPressed(false);
    fire('touchend', e, cur.target);
    if (cur.pan) {
      swallowClick();
      if (performance.now() - cur.t < 90) startMomentum(cur.scroller, cur.axis, cur.v);
    } else if (cur.long) {
      swallowClick();
    } else if (!cur.moved) {
      ripple(e.clientX, e.clientY, false);
      if (cur.field && !cur.native) {
        // El toque sobre un campo sin foco lo enfoca, con el cursor de texto al final.
        try {
          cur.field.focus();
          const n = cur.field.value.length;
          cur.field.setSelectionRange(n, n);
        } catch (_) {}
      }
    }
  };

  window.addEventListener(
    'mousedown',
    (e) => {
      if (!e.isTrusted || e.button !== 0) return;
      if (document.documentElement.hasAttribute('data-bolsillo-inspect')) return; // inspeccionando
      stopMomentum();
      g = {
        target: e.target,
        x0: e.clientX, y0: e.clientY,
        lx: e.clientX, ly: e.clientY, sx: e.screenX, sy: e.screenY,
        t: performance.now(), v: 0, k: null,
        moved: false, decided: false, pan: false, long: false,
        axis: null, scroller: null,
        field: null, native: false,
        startOk: true,
      };
      g.field = textField(e.target);
      // Un campo que ya tiene el foco se maneja como siempre: clic para ubicar el cursor, arrastre para seleccionar.
      g.native = nativeOnly(e.target) || (!!g.field && document.activeElement === g.field);
      if (g.field && !g.native) e.preventDefault(); // todavía no se enfoca: puede ser el inicio de un deslizamiento
      setPressed(true);
      g.startOk = fire('touchstart', e, g.target);
      const cur = g;
      clearTimeout(longTimer);
      longTimer = setTimeout(() => {
        if (g !== cur || cur.moved) return;
        cur.long = true;
        ripple(cur.x0, cur.y0, true);
        // En un teléfono, dejar presionado dispara contextmenu.
        try {
          cur.target.dispatchEvent(
            new MouseEvent('contextmenu', {
              bubbles: true, cancelable: true, composed: true, view: window,
              clientX: cur.x0, clientY: cur.y0, button: 2,
            })
          );
        } catch (_) {}
      }, LONG_PRESS);
    },
    true
  );

  window.addEventListener(
    'mousemove',
    (e) => {
      if (!e.isTrusted || !g) return;
      if ((e.buttons & 1) === 0) {
        finish(e); // se soltó fuera de la página
        return;
      }
      const dx = e.clientX - g.x0;
      const dy = e.clientY - g.y0;
      if (!g.moved) {
        if (Math.hypot(dx, dy) < SLOP) return;
        g.moved = true;
        clearTimeout(longTimer);
      }
      const ok = fire('touchmove', e, g.target);
      if (!g.decided) {
        g.decided = true;
        // La página manda: si canceló el toque (un carrusel, un mapa), no se desplaza.
        if (ok && g.startOk && !g.native && !g.long) {
          const axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
          if (touchAction(g.target)[axis]) {
            g.pan = true;
            g.axis = axis;
            g.scroller = findScroller(g.target, axis, axis === 'y' ? -dy : -dx);
            const sel = window.getSelection && window.getSelection();
            if (sel && sel.removeAllRanges) sel.removeAllRanges();
          }
        }
      }
      const now = performance.now();
      if (g.pan) {
        // Se mide en pantalla y no dentro del marco: si las barras del navegador se encogen
        // mientras arrastras, el marco cambia de sitio y las coordenadas internas saltan.
        const cdx = e.clientX - g.lx;
        const cdy = e.clientY - g.ly;
        const sdx = e.screenX - g.sx;
        const sdy = e.screenY - g.sy;
        if (g.k == null) {
          const cd = Math.hypot(cdx, cdy);
          const sd = Math.hypot(sdx, sdy);
          if (cd >= 4 && sd >= 4) {
            const k = cd / sd;
            if (k > 0.2 && k < 8) g.k = k;
          }
        }
        const d = g.axis === 'y' ? (g.k != null ? sdy * g.k : cdy) : g.k != null ? sdx * g.k : cdx;
        scrollAxis(g.scroller, g.axis, -d);
        const dt = Math.max(1, now - g.t);
        g.v = 0.75 * (-d / dt) + 0.25 * g.v;
      }
      g.lx = e.clientX;
      g.ly = e.clientY;
      g.sx = e.screenX;
      g.sy = e.screenY;
      g.t = now;
    },
    true
  );

  window.addEventListener(
    'mouseup',
    (e) => {
      if (!e.isTrusted || e.button !== 0) return;
      finish(e);
    },
    true
  );

  // Con el dedo no se arrastran imágenes ni se selecciona texto al deslizar.
  window.addEventListener(
    'dragstart',
    (e) => {
      if (e.isTrusted) e.preventDefault();
    },
    true
  );
  window.addEventListener(
    'selectstart',
    (e) => {
      if (g && !g.native) e.preventDefault();
    },
    true
  );
})();
