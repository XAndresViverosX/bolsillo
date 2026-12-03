// Lo que el sistema y el navegador ocupan dentro de la pantalla:
// barra de estado, barras del navegador, indicador de inicio y áreas seguras.

export function safeInsets(d, landscape) {
  const s = d.safe || { t: 0, b: 0 };
  const hasCut = d.cutout && d.cutout.type !== 'none';
  if (d.type === 'tablet' || !landscape) return { t: s.t, b: s.b, l: 0, r: 0 };
  if (d.os !== 'android') {
    // iPhone apaisado: la barra de estado se oculta y el recorte queda a un lado.
    return hasCut ? { t: 0, b: 21, l: s.t, r: s.t } : { t: 0, b: 0, l: 0, r: 0 };
  }
  return { t: 24, b: 16, l: s.t, r: 0 };
}

/**
 * mode: 'browser' (navegador del sistema), 'app' (web app instalada, respeta áreas seguras)
 *       o 'full' (la página ocupa toda la pantalla, como con viewport-fit=cover).
 */
export function screenLayout(d, landscape, mode, collapse = false) {
  const W = landscape ? d.vh : d.vw;
  const H = landscape ? d.vw : d.vh;
  const safe = safeInsets(d, landscape);
  const ios = d.os !== 'android';
  const phone = d.type === 'phone';
  let top = 0, bottom = 0, left = 0, right = 0, bar = null, collapsed = false;

  if (mode === 'app') {
    top = safe.t; bottom = safe.b; left = safe.l; right = safe.r;
  } else if (mode === 'browser') {
    left = safe.l; right = safe.r;
    if (ios && phone && !landscape) {
      bar = 'ios-phone'; top = safe.t;
      // Al bajar, la barra se reduce a una tira con el dominio.
      collapsed = collapse;
      bottom = collapse ? (d.home ? 24 : safe.b + 16) : (d.home ? 99 : 100) + safe.b;
    }
    else if (ios && phone) { bar = 'ios-land'; top = 48; bottom = 0; }
    else if (ios) { bar = 'ipad'; top = safe.t + 50; bottom = 0; }
    else if (phone) {
      bar = 'android'; collapsed = collapse && !landscape;
      top = collapsed ? safe.t : safe.t + (landscape ? 48 : 56); bottom = safe.b;
    }
    else { bar = 'android'; top = safe.t + 56; bottom = safe.b; }
  }

  return {
    W, H, safe, bar, collapsed, top, bottom, left, right,
    statusH: mode === 'full' ? 0 : safe.t,
    indicator: mode !== 'full' && !d.home,
    view: { x: left, y: top, w: W - left - right, h: H - top - bottom },
  };
}

export function ppi(d) {
  return Math.round(Math.hypot(d.res[0], d.res[1]) / d.diag);
}
