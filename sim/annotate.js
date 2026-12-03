// Editor de anotaciones: flechas, recuadros, resaltados, texto y números sobre una captura.
// Recibe el canvas de la captura y entrega otro canvas con las marcas ya pintadas.

const COLORS = ['#f0445a', '#f4b740', '#3b82f6', '#22b573', '#ffffff', '#12141a'];
const TOOLS = [
  ['arrow', 'Flecha', '<path d="M4 16 15.5 4.5M9 4.5h6.5V11"/>'],
  ['rect', 'Recuadro', '<rect x="3.5" y="5" width="13" height="10" rx="2"/>'],
  ['mark', 'Resaltar', '<path d="M3.5 13.5 12 5l3 3-8.5 8.5H3.5z"/><path d="M11 17h5.5"/>'],
  ['text', 'Texto', '<path d="M5 5.5h10M10 5.5v10M8 15.5h4"/>'],
  ['num', 'Número', '<circle cx="10" cy="10" r="6.5"/><path d="M9 8l1.3-1v6"/>'],
];

const h = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};
const lum = (hex) => {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};

function drawShape(ctx, s, unit) {
  const w = unit * (s.type === 'rect' ? 1 : 1.15);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.color;
  ctx.lineWidth = w;
  if (s.type !== 'mark') {
    ctx.shadowColor = 'rgba(0,0,0,.35)';
    ctx.shadowBlur = unit * 1.2;
    ctx.shadowOffsetY = unit * 0.3;
  }
  if (s.type === 'arrow') {
    const dx = s.x2 - s.x1;
    const dy = s.y2 - s.y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const head = Math.min(len * 0.6, w * 4.6);
    const bx = s.x2 - ux * head;
    const by = s.y2 - uy * head;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(bx + ux * w * 0.5, by + uy * w * 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s.x2, s.y2);
    ctx.lineTo(bx - uy * head * 0.52, by + ux * head * 0.52);
    ctx.lineTo(bx + uy * head * 0.52, by - ux * head * 0.52);
    ctx.closePath();
    ctx.fill();
  } else if (s.type === 'rect' || s.type === 'mark') {
    const x = Math.min(s.x1, s.x2);
    const y = Math.min(s.y1, s.y2);
    const rw = Math.abs(s.x2 - s.x1);
    const rh = Math.abs(s.y2 - s.y1);
    ctx.beginPath();
    ctx.roundRect(x, y, rw, rh, Math.min(unit * 1.6, rw / 2, rh / 2));
    if (s.type === 'mark') {
      ctx.globalAlpha = 0.34;
      ctx.fill();
    } else ctx.stroke();
  } else if (s.type === 'text') {
    const size = unit * 5.6;
    ctx.font = `700 ${size}px "Geist", "Segoe UI", system-ui, sans-serif`;
    ctx.textBaseline = 'top';
    ctx.lineWidth = size / 5;
    ctx.strokeStyle = lum(s.color) > 0.6 ? 'rgba(10,12,16,.85)' : 'rgba(255,255,255,.92)';
    ctx.shadowColor = 'transparent';
    ctx.strokeText(s.text, s.x1, s.y1);
    ctx.fillText(s.text, s.x1, s.y1);
  } else if (s.type === 'num') {
    const r = unit * 4.2;
    ctx.beginPath();
    ctx.arc(s.x1, s.y1, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = unit * 0.5;
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.stroke();
    ctx.fillStyle = lum(s.color) > 0.6 ? '#12141a' : '#ffffff';
    ctx.font = `700 ${r * 1.15}px "Geist", "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(s.n), s.x1, s.y1 + r * 0.06);
  }
  ctx.restore();
}

/**
 * @param {HTMLCanvasElement} shot  captura original
 * @param {{onSave:(c:HTMLCanvasElement)=>void, onCopy:(c:HTMLCanvasElement)=>void}} actions
 */
export function openAnnotator(shot, actions) {
  // Margen alrededor para poder apuntar desde afuera del equipo.
  const margin = Math.round(Math.max(shot.width, shot.height) * 0.12);
  const W = shot.width + margin * 2;
  const H = shot.height + margin * 2;
  const unit = Math.max(3, Math.round(shot.width / 150)); // grosor base, proporcional a la imagen

  const state = { tool: 'arrow', color: COLORS[0], shapes: [], draft: null, input: null };

  const dlg = h('dialog', 'ann');
  dlg.setAttribute('aria-label', 'Anotar la captura');
  const bar = h('div', 'ann-bar');
  const tools = h('div', 'ann-group');
  TOOLS.forEach(([id, label, path]) => {
    const b = h('button', 'ann-tool', `<svg class="ico" viewBox="0 0 20 20" aria-hidden="true">${path}</svg><span>${label}</span>`);
    b.type = 'button';
    b.dataset.tool = id;
    tools.appendChild(b);
  });
  const colors = h('div', 'ann-group');
  COLORS.forEach((c) => {
    const b = h('button', 'ann-color');
    b.type = 'button';
    b.dataset.color = c;
    b.style.background = c;
    b.setAttribute('aria-label', 'Color ' + c);
    colors.appendChild(b);
  });
  const edit = h('div', 'ann-group');
  edit.innerHTML =
    '<button type="button" class="ann-btn" data-act="undo">Deshacer</button>' +
    '<button type="button" class="ann-btn" data-act="clear">Borrar todo</button>';
  const done = h('div', 'ann-group ann-end');
  done.innerHTML =
    '<button type="button" class="ann-btn" data-act="cancel">Descartar</button>' +
    '<button type="button" class="ann-btn" data-act="copy">Copiar</button>' +
    '<button type="button" class="ann-btn primary" data-act="save">Guardar</button>';
  bar.append(tools, colors, edit, done);

  const area = h('div', 'ann-area');
  const canvas = h('canvas', 'ann-canvas');
  canvas.width = W;
  canvas.height = H;
  area.appendChild(canvas);
  const tip = h('p', 'ann-tip');
  tip.textContent = 'Arrastra sobre la imagen para dibujar. Con Texto o Número, haz clic donde lo quieres.';
  dlg.append(bar, area, tip);
  document.body.appendChild(dlg);
  const ctx = canvas.getContext('2d');

  const paint = (target = ctx, clean = false) => {
    target.clearRect(0, 0, W, H);
    if (!clean) {
      // El margen solo es guía mientras se edita.
      target.fillStyle = 'rgba(127,127,127,.07)';
      target.fillRect(0, 0, W, H);
    }
    target.drawImage(shot, margin, margin);
    state.shapes.forEach((s) => drawShape(target, s, unit));
    if (state.draft && target === ctx) drawShape(ctx, state.draft, unit);
  };
  const sync = () => {
    tools.querySelectorAll('.ann-tool').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === state.tool)));
    colors.querySelectorAll('.ann-color').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.color === state.color)));
    canvas.style.cursor = state.tool === 'text' ? 'text' : 'crosshair';
  };
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
  };

  const commitText = () => {
    const box = state.input;
    if (!box) return;
    state.input = null;
    const text = box.el.value.trim();
    box.el.remove();
    if (text) state.shapes.push({ type: 'text', x1: box.x, y1: box.y, text, color: state.color });
    paint();
  };
  const startText = (p, e) => {
    commitText();
    const r = canvas.getBoundingClientRect();
    const k = r.width / W;
    const input = h('input', 'ann-input');
    input.type = 'text';
    input.placeholder = 'Escribe y pulsa Intro';
    Object.assign(input.style, {
      left: e.clientX - r.left + canvas.offsetLeft + 'px',
      top: e.clientY - r.top + canvas.offsetTop + 'px',
      fontSize: Math.max(12, unit * 5.6 * k) + 'px',
      color: state.color,
    });
    area.appendChild(input);
    state.input = { el: input, x: p.x, y: p.y };
    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') commitText();
      else if (ev.key === 'Escape') {
        ev.stopPropagation();
        ev.preventDefault();
        state.input = null;
        input.remove();
      }
    });
    input.addEventListener('blur', commitText);
    setTimeout(() => input.focus(), 0);
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const p = pos(e);
    if (state.tool === 'text') {
      e.preventDefault();
      startText(p, e);
      return;
    }
    commitText();
    if (state.tool === 'num') {
      const n = state.shapes.filter((s) => s.type === 'num').length + 1;
      state.shapes.push({ type: 'num', x1: p.x, y1: p.y, n, color: state.color });
      paint();
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    state.draft = { type: state.tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y, color: state.color };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!state.draft) return;
    const p = pos(e);
    state.draft.x2 = p.x;
    state.draft.y2 = p.y;
    paint();
  });
  const endDraft = () => {
    const d = state.draft;
    if (!d) return;
    state.draft = null;
    if (Math.hypot(d.x2 - d.x1, d.y2 - d.y1) > unit * 3) state.shapes.push(d);
    paint();
  };
  canvas.addEventListener('pointerup', endDraft);
  canvas.addEventListener('pointercancel', endDraft);

  // La imagen final: se recorta a la captura más lo que se haya dibujado fuera de ella.
  const result = () => {
    commitText();
    const full = document.createElement('canvas');
    full.width = W;
    full.height = H;
    paint(full.getContext('2d'), true);
    let x0 = margin, y0 = margin, x1 = margin + shot.width, y1 = margin + shot.height;
    const grow = unit * 7;
    for (const s of state.shapes) {
      const xs = [s.x1, s.x2 != null ? s.x2 : s.x1];
      const ys = [s.y1, s.y2 != null ? s.y2 : s.y1];
      let right = Math.max(...xs);
      if (s.type === 'text') {
        ctx.save();
        ctx.font = `700 ${unit * 5.6}px "Geist", "Segoe UI", system-ui, sans-serif`;
        right += ctx.measureText(s.text).width;
        ctx.restore();
        ys.push(s.y1 + unit * 6.5);
      }
      x0 = Math.min(x0, Math.min(...xs) - grow);
      y0 = Math.min(y0, Math.min(...ys) - grow);
      x1 = Math.max(x1, right + grow);
      y1 = Math.max(y1, Math.max(...ys) + grow);
    }
    x0 = Math.max(0, Math.floor(x0));
    y0 = Math.max(0, Math.floor(y0));
    x1 = Math.min(W, Math.ceil(x1));
    y1 = Math.min(H, Math.ceil(y1));
    const out = document.createElement('canvas');
    out.width = x1 - x0;
    out.height = y1 - y0;
    out.getContext('2d').drawImage(full, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    return out;
  };

  const close = () => {
    dlg.close();
    dlg.remove();
  };
  bar.addEventListener('click', (e) => {
    const tool = e.target.closest('.ann-tool');
    if (tool) {
      commitText();
      state.tool = tool.dataset.tool;
      sync();
      return;
    }
    const color = e.target.closest('.ann-color');
    if (color) {
      state.color = color.dataset.color;
      if (state.input) state.input.el.style.color = state.color;
      sync();
      return;
    }
    const act = e.target.closest('[data-act]');
    if (!act) return;
    const a = act.dataset.act;
    if (a === 'undo') {
      state.shapes.pop();
      paint();
    } else if (a === 'clear') {
      state.shapes = [];
      paint();
    } else if (a === 'cancel') {
      close();
    } else if (a === 'save') {
      const out = result();
      close();
      actions.onSave(out);
    } else if (a === 'copy') {
      const out = result();
      close();
      actions.onCopy(out);
    }
  });
  dlg.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      state.shapes.pop();
      paint();
    }
  });
  dlg.addEventListener('cancel', (e) => {
    // Esc cierra sin guardar; el diálogo se quita del documento.
    e.preventDefault();
    close();
  });

  // El lienzo se ajusta al espacio libre conservando su proporción.
  const fitCanvas = () => {
    const box = area.getBoundingClientRect();
    const k = Math.min((box.width - 32) / W, (box.height - 16) / H, 1);
    canvas.style.width = Math.max(40, Math.floor(W * k)) + 'px';
    canvas.style.height = Math.max(40, Math.floor(H * k)) + 'px';
  };
  const onResize = () => {
    commitText();
    fitCanvas();
  };
  window.addEventListener('resize', onResize);
  dlg.addEventListener('close', () => window.removeEventListener('resize', onResize));

  sync();
  paint();
  dlg.showModal();
  fitCanvas();
  return dlg;
}
