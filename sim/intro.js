// Bolsillo: animaciones de entrada y salida, hechas con GSAP (lib/gsap.min.js).
//
// Entrada: aparece el bolsillo, se cosen las puntadas, el celular sale disparado hacia arriba,
// se enciende su pantalla, aparece el nombre y el logo vuela a su lugar en la barra mientras
// el simulador entra por detrás.
// Salida: el equipo se encoge, el celular se guarda en el bolsillo y la pestaña vuelve a la página.

const gsap = window.gsap;

const INK = '#151827';
const SCREEN = '#f4f6ff';
const POCKET = '#5b6cf9';
const POCKET_D = '#4656e0';
const STITCH = '#c3caff';
const ACCENT = '#8390ff';

const STITCH_D = 'M19 85v11q0 4.5 4 6.5l35 14.5q6 2.5 12 0l35-14.5q4-2 4-6.5V85';

function logoSvg(uid) {
  return `
<svg class="intro-logo" viewBox="-20 -40 168 186" aria-hidden="true" overflow="visible">
  <defs>
    <clipPath id="clip-${uid}"><rect x="-40" y="-120" width="208" height="220"/></clipPath>
    <mask id="mask-${uid}" maskUnits="userSpaceOnUse" x="-20" y="-40" width="168" height="186">
      <path class="i-sew" d="${STITCH_D}" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
    </mask>
  </defs>
  <g class="i-ring-wrap"><circle class="i-ring" cx="66" cy="62" r="30" fill="none" stroke="${ACCENT}" stroke-width="2.5"/></g>
  <g class="i-sparks">
    ${[-62, -38, -14, 14, 38, 62]
      .map((a) => `<circle class="i-spark" data-a="${a}" cx="66" cy="62" r="4.6" fill="${a % 2 ? ACCENT : STITCH}"/>`)
      .join('')}
  </g>
  <g clip-path="url(#clip-${uid})">
    <g class="i-phone">
      <g transform="rotate(8 66 64)">
        <rect x="39" y="3" width="54" height="104" rx="13" fill="${INK}"/>
        <rect class="i-screen" x="44" y="8" width="44" height="94" rx="8.5" fill="${SCREEN}"/>
        <rect class="i-glow" x="44" y="8" width="44" height="94" rx="8.5" fill="${ACCENT}" opacity="0"/>
        <rect class="i-island" x="56" y="15" width="20" height="7" rx="3.5" fill="${INK}"/>
      </g>
    </g>
  </g>
  <g class="i-pocket">
    <path d="M9 72q0-8 8-8h94q8 0 8 8v25q0 9-8 13l-38 16q-9 4-18 0L17 110q-8-4-8-13z" fill="${POCKET}"/>
    <path d="M9 72q0-8 8-8h94q8 0 8 8v5H9z" fill="${POCKET_D}"/>
    <path d="${STITCH_D}" fill="none" stroke="${STITCH}" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="5.5 5.5" mask="url(#mask-${uid})"/>
  </g>
</svg>`;
}

let running = null;

function makeOverlay(withWord) {
  const uid = Math.random().toString(36).slice(2, 8);
  const ov = document.createElement('div');
  ov.className = 'intro';
  ov.innerHTML =
    `<div class="intro-stage">${logoSvg(uid)}` +
    (withWord ? `<div class="intro-word" aria-hidden="true">${[...'Bolsillo'].map((c) => `<span>${c}</span>`).join('')}</div>` : '') +
    `</div>`;
  document.body.appendChild(ov);
  return ov;
}

function sparksOut(tl, ov, at) {
  ov.querySelectorAll('.i-spark').forEach((s, i) => {
    const a = ((Number(s.dataset.a) - 90) * Math.PI) / 180;
    const dist = 58 + (i % 3) * 16;
    tl.fromTo(
      s,
      { x: 0, y: 0, scale: 0, opacity: 1 },
      { x: Math.cos(a) * dist, y: Math.sin(a) * dist, scale: 1, opacity: 0, duration: 0.7, ease: 'power2.out', transformOrigin: '50% 50%' },
      at
    );
  });
}

// Entrada. Devuelve una promesa que se cumple cuando el simulador ya quedó a la vista.
export function playIntro() {
  if (!gsap) return Promise.resolve();
  if (running) running.progress(1);
  const ov = makeOverlay(true);
  const q = (s) => ov.querySelector(s);
  const qa = (s) => ov.querySelectorAll(s);
  const logo = q('.intro-logo');
  const sew = q('.i-sew');
  const sewLen = sew.getTotalLength();
  const brand = document.querySelector('.brand img');
  const pills = document.querySelectorAll('#bar > *');
  const device = document.getElementById('device');
  const readout = document.getElementById('readout');

  if (brand) brand.style.visibility = 'hidden';
  gsap.set(sew, { strokeDasharray: sewLen, strokeDashoffset: sewLen });
  gsap.set(q('.i-pocket'), { transformOrigin: '50% 100%', scale: 0.3, y: 30, opacity: 0 });
  gsap.set(q('.i-phone'), { y: 112, rotation: -14, transformOrigin: '50% 100%' });
  gsap.set(q('.i-island'), { scaleX: 0, transformOrigin: '50% 50%' });
  gsap.set(q('.i-ring'), { scale: 0.2, opacity: 0, transformOrigin: '50% 50%' });
  gsap.set(qa('.intro-word span'), { y: 26, opacity: 0, rotation: 8 });

  return new Promise((resolve) => {
    const tl = gsap.timeline({
      defaults: { ease: 'power3.out' },
      onComplete: () => {
        if (brand) brand.style.visibility = '';
        ov.remove();
        gsap.set([pills, device, readout].filter(Boolean), { clearProps: 'transform,opacity' });
        running = null;
        resolve();
      },
    });
    running = tl;

    // 1. El bolsillo cae y rebota.
    tl.to(q('.i-pocket'), { scale: 1, y: 0, opacity: 1, duration: 0.6, ease: 'back.out(2.2)' }, 0.05);
    // 2. Las puntadas se cosen.
    tl.to(sew, { strokeDashoffset: 0, duration: 0.55, ease: 'power2.inOut' }, 0.3);
    // 3. El bolsillo se aprieta un instante y el celular sale disparado.
    tl.to(q('.i-pocket'), { scaleY: 0.86, scaleX: 1.06, duration: 0.12, ease: 'power2.in' }, 0.62);
    tl.to(q('.i-pocket'), { scaleY: 1, scaleX: 1, duration: 0.55, ease: 'elastic.out(1.1, 0.4)' }, 0.74);
    tl.to(q('.i-phone'), { y: 0, rotation: 0, duration: 0.75, ease: 'back.out(2.6)' }, 0.72);
    tl.to(q('.i-ring'), { scale: 2.6, opacity: 0.9, duration: 0.08, ease: 'none' }, 0.8);
    tl.to(q('.i-ring'), { scale: 3.6, opacity: 0, duration: 0.6, ease: 'power2.out' }, 0.88);
    sparksOut(tl, ov, 0.8);
    // 4. Se enciende la pantalla y aparece la isla.
    tl.to(q('.i-glow'), { opacity: 0.85, duration: 0.12, ease: 'none' }, 1.02);
    tl.to(q('.i-glow'), { opacity: 0, duration: 0.45, ease: 'power2.out' }, 1.14);
    tl.to(q('.i-island'), { scaleX: 1, duration: 0.4, ease: 'back.out(3)' }, 1.05);
    // 5. El nombre, letra por letra.
    tl.to(qa('.intro-word span'), { y: 0, opacity: 1, rotation: 0, duration: 0.55, stagger: 0.035, ease: 'back.out(2)' }, 1.0);

    // 6. El logo vuela a la barra y el simulador entra por detrás.
    const fly = 1.85;
    tl.add(() => {
      const from = logo.getBoundingClientRect();
      const to = brand && brand.offsetWidth ? brand.getBoundingClientRect() : null;
      if (to) {
        tl.to(
          logo,
          {
            x: to.left + to.width / 2 - (from.left + from.width / 2),
            y: to.top + to.height / 2 - (from.top + from.height / 2),
            scale: (to.width / from.width) * (168 / 128),
            duration: 0.7,
            ease: 'power3.inOut',
          },
          fly
        );
      } else {
        tl.to(logo, { scale: 0.2, opacity: 0, duration: 0.5, ease: 'power3.in' }, fly);
      }
    }, fly - 0.01);
    tl.to(qa('.intro-word span'), { y: -14, opacity: 0, duration: 0.3, stagger: 0.02, ease: 'power2.in' }, fly);
    tl.to(ov, { backgroundColor: 'rgba(0,0,0,0)', duration: 0.6, ease: 'power2.inOut' }, fly + 0.15);
    tl.from(pills, { y: -18, opacity: 0, duration: 0.55, stagger: 0.045, ease: 'back.out(1.8)' }, fly + 0.25);
    if (device) tl.from(device, { y: 46, scale: 0.94, opacity: 0, duration: 0.8, ease: 'power3.out' }, fly + 0.2);
    if (readout) tl.from(readout, { y: 14, opacity: 0, duration: 0.5 }, fly + 0.55);

    // Un clic o una tecla adelantan la animación.
    const skip = () => {
      if (tl.progress() < 0.6) tl.seek(fly - 0.02);
      tl.timeScale(2.2);
      ov.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', skip, true);
    };
    ov.addEventListener('pointerdown', skip);
    window.addEventListener('keydown', skip, true);
  });
}

// Salida: el equipo se encoge, el celular vuelve al bolsillo. Se cumple cuando ya se puede navegar.
export function playExit() {
  if (!gsap || matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
  if (running) running.progress(1);
  const stage = document.getElementById('stage');
  const bar = document.getElementById('bar');
  const ov = makeOverlay(false);
  ov.classList.add('intro-exit');
  const q = (s) => ov.querySelector(s);
  const sew = q('.i-sew');
  gsap.set(sew, { strokeDasharray: 'none' });
  gsap.set(q('.i-phone'), { transformOrigin: '50% 100%' });
  gsap.set(q('.i-pocket'), { transformOrigin: '50% 100%' });
  gsap.set(q('.i-ring'), { opacity: 0, transformOrigin: '50% 50%' });
  gsap.set(ov, { backgroundColor: 'rgba(0,0,0,0)' });
  gsap.set(q('.intro-logo'), { scale: 0.6, opacity: 0, y: 30 });

  return new Promise((resolve) => {
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete: resolve });
    running = tl;
    tl.to(stage, { scale: 0.86, y: 40, opacity: 0, duration: 0.45, ease: 'power3.in' }, 0);
    tl.to(bar, { y: -20, opacity: 0, duration: 0.35, ease: 'power2.in' }, 0.02);
    tl.to(ov, { backgroundColor: getComputedStyle(document.body).backgroundColor, duration: 0.35 }, 0.1);
    tl.to(q('.intro-logo'), { scale: 1, opacity: 1, y: 0, duration: 0.45, ease: 'back.out(2)' }, 0.18);
    // El celular se hunde en el bolsillo.
    tl.to(q('.i-phone'), { y: 114, rotation: -10, duration: 0.42, ease: 'back.in(1.6)' }, 0.55);
    tl.to(q('.i-pocket'), { scaleY: 0.88, scaleX: 1.05, duration: 0.1, ease: 'power2.in' }, 0.9);
    tl.to(q('.i-pocket'), { scaleY: 1, scaleX: 1, duration: 0.4, ease: 'elastic.out(1.1, 0.45)' }, 1.0);
    tl.to(q('.i-ring'), { scale: 3.2, opacity: 0.8, duration: 0.05, ease: 'none' }, 0.95);
    tl.to(q('.i-ring'), { scale: 4.2, opacity: 0, duration: 0.45 }, 1.0);
    tl.to(q('.intro-logo'), { scale: 0.9, opacity: 0, duration: 0.25, ease: 'power2.in' }, 1.22);
  });
}

// ---------------------------------------------------------------------------------------------
// Plegar y desplegar en 3D. El equipo se arma con dos mitades: una queda quieta y la otra
// (la "tapa") gira sobre la bisagra. Por delante, la tapa lleva la mitad de la pantalla abierta;
// por detrás, la pantalla exterior del equipo cerrado. axis 'y' es un libro (Fold, Pixel Fold,
// iPhone Duo, Surface Duo) y axis 'x' una concha (Flip).
//
// o: { opening, axis, open: {left, top, width, height}, closed: {...}, openSrc, closedSrc }
export function playFold(o) {
  if (!gsap || matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
  const O = o.open;
  const C = o.closed;
  const book = o.axis === 'y';
  const rot = book ? 'rotationY' : 'rotationX';
  const ov = document.createElement('div');
  ov.className = 'fold3d';
  const wrap = document.createElement('div');
  wrap.className = 'fold3d-wrap';
  Object.assign(wrap.style, { left: O.left + 'px', top: O.top + 'px', width: O.width + 'px', height: O.height + 'px' });
  const face = (cls, src, size, pos) => {
    const f = document.createElement('div');
    f.className = cls;
    f.style.backgroundImage = `url("${src}")`;
    f.style.backgroundSize = size;
    f.style.backgroundPosition = pos;
    const shade = document.createElement('div');
    shade.className = 'fold3d-shade';
    f.appendChild(shade);
    return f;
  };
  const full = `${O.width}px ${O.height}px`;
  // Mitad quieta: izquierda (libro) o inferior (concha).
  const still = face('fold3d-still', o.openSrc, full, book ? '0 0' : `0 ${-O.height / 2}px`);
  Object.assign(still.style, book
    ? { left: 0, top: 0, width: O.width / 2 + 'px', height: O.height + 'px' }
    : { left: 0, top: O.height / 2 + 'px', width: O.width + 'px', height: O.height / 2 + 'px' });
  // Tapa: derecha (libro) o superior (concha), con la bisagra en el borde que toca a la otra mitad.
  const flap = document.createElement('div');
  flap.className = 'fold3d-flap';
  Object.assign(flap.style, book
    ? { left: O.width / 2 + 'px', top: 0, width: O.width / 2 + 'px', height: O.height + 'px', transformOrigin: '0% 50%' }
    : { left: 0, top: 0, width: O.width + 'px', height: O.height / 2 + 'px', transformOrigin: '50% 100%' });
  const front = face('fold3d-face', o.openSrc, full, book ? `${-O.width / 2}px 0` : '0 0');
  const back = face('fold3d-face fold3d-back', o.closedSrc, '100% 100%', '0 0');
  back.style.transform = book ? 'rotateY(180deg)' : 'rotateX(180deg)';
  flap.append(front, back);
  wrap.append(still, flap);
  ov.appendChild(wrap);
  document.body.appendChild(ov);

  // Transformación que pone la mitad quieta exactamente donde está (o estará) el equipo cerrado.
  const half = book ? { x: 0, y: 0, w: O.width / 2, h: O.height } : { x: 0, y: O.height / 2, w: O.width, h: O.height / 2 };
  const sx = C.width / half.w;
  const sy = C.height / half.h;
  const atClosed = { x: C.left - O.left - sx * half.x, y: C.top - O.top - sy * half.y, scaleX: sx, scaleY: sy };
  const atOpen = { x: 0, y: 0, scaleX: 1, scaleY: 1 };
  const shades = [front.lastChild, back.lastChild];
  const stillShade = still.lastChild;
  const light = () => {
    // Más sombra cuanto más de canto está la tapa (90°), como si le diera menos luz.
    const a = Math.abs(gsap.getProperty(flap, rot));
    const edge = Math.sin((a * Math.PI) / 180);
    shades.forEach((s) => (s.style.opacity = (0.42 * edge).toFixed(3)));
    stillShade.style.opacity = (0.22 * edge).toFixed(3);
  };

  return new Promise((resolve) => {
    const tl = gsap.timeline({ onUpdate: light, onComplete: () => resolve(() => gsap.to(ov, { opacity: 0, duration: 0.18, onComplete: () => ov.remove() })) });
    if (o.opening) {
      gsap.set(wrap, atClosed);
      gsap.set(flap, { [rot]: -180 });
      tl.to(wrap, { ...atOpen, duration: 0.38, ease: 'power2.inOut' }, 0);
      tl.to(flap, { [rot]: 0, duration: 0.78, ease: 'power3.inOut' }, 0.14);
    } else {
      gsap.set(wrap, atOpen);
      gsap.set(flap, { [rot]: 0 });
      tl.to(flap, { [rot]: -180, duration: 0.72, ease: 'power3.inOut' }, 0);
      tl.to(wrap, { ...atClosed, duration: 0.36, ease: 'power2.inOut' }, 0.56);
    }
  });
}
