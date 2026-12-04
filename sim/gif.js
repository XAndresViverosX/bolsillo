// Bolsillo: grabación en GIF.
// Toma los cuadros de la captura de la pestaña, los reduce, les arma una paleta de 256 colores
// y los va escribiendo uno a uno con gifenc (lib/gifenc.mjs, MIT). Así no se guardan en memoria.

import { GIFEncoder, quantize, applyPalette } from '../lib/gifenc.mjs';

const MAX_SECONDS = 30;

// Un lector abierto justo después de recortar la captura a veces no recibe nada: se reintenta.
async function openReader(track) {
  for (let attempt = 0; attempt < 8; attempt++) {
    if (track.readyState !== 'live') break;
    const reader = new MediaStreamTrackProcessor({ track }).readable.getReader();
    const got = await Promise.race([reader.read(), new Promise((r) => setTimeout(() => r({ late: true }), 700))]);
    if (got && !got.late && !got.done && got.value) return { reader, first: got.value };
    reader.cancel().catch(() => {});
  }
  throw new Error('la captura no entregó imagen');
}

/**
 * @param {MediaStreamTrack} track
 * @param {{fps?: number, width?: number, onLimit?: () => void}} opts
 */
export async function recordGif(track, { fps = 15, width = 400, onLimit } = {}) {
  const { reader, first } = await openReader(track);
  const srcW = first.displayWidth;
  const srcH = first.displayHeight;
  const w = Math.max(2, Math.min(width, srcW));
  const h = Math.max(2, Math.round((srcH * w) / srcW));
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  const enc = GIFEncoder();
  const gap = 1000 / fps;

  let frames = 0;
  let stopped = false;
  let pending = null; // cuadro listo, esperando saber cuánto dura
  let lastT = -Infinity;
  let t0 = null;

  const flush = (until) => {
    if (!pending) return;
    const delay = Math.max(20, Math.round(until - pending.t));
    enc.writeFrame(pending.index, w, h, { palette: pending.palette, delay, repeat: 0 });
    frames++;
    pending = null;
  };

  const take = (frame) => {
    const t = frame.timestamp / 1000; // microsegundos a milisegundos
    if (t0 === null) t0 = t;
    if (t - lastT < gap - 2) {
      frame.close();
      return;
    }
    lastT = t;
    ctx.drawImage(frame, 0, 0, w, h);
    frame.close();
    const data = ctx.getImageData(0, 0, w, h).data;
    const palette = quantize(data, 256, { format: 'rgb565' });
    const index = applyPalette(data, palette, 'rgb565');
    flush(t);
    pending = { index, palette, t };
    if (t - t0 > MAX_SECONDS * 1000 && onLimit) {
      onLimit();
      onLimit = null;
    }
  };

  take(first);
  const loop = (async () => {
    while (!stopped) {
      const { value, done } = await reader.read();
      if (done) break;
      if (stopped) {
        value.close();
        break;
      }
      take(value);
    }
  })();

  return {
    info: () => ({ width: w, height: h, frames, srcW, srcH }),
    finish: async () => {
      stopped = true;
      reader.cancel().catch(() => {});
      await loop.catch(() => {});
      if (pending) flush(pending.t + gap);
      if (!frames) throw new Error('quedó vacío');
      enc.finish();
      return new Blob([enc.bytes()], { type: 'image/gif' });
    },
  };
}
