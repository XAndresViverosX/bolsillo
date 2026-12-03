// Graba una pista de video en un MP4 normal (no fragmentado), con su duración y su índice
// al principio del archivo, para que lo abra cualquier reproductor.
// Codifica en H.264 con WebCodecs, pidiendo el codificador por hardware cuando existe.
import { Muxer, ArrayBufferTarget } from '../lib/mp4-muxer.mjs';

const even = (v) => Math.max(2, Math.floor(v / 2) * 2);
const CODECS = ['avc1.640034', 'avc1.640033', 'avc1.64002a', 'avc1.4d0034', 'avc1.4d002a', 'avc1.42002a', 'avc1.42001f'];

// Bits por pixel y por cuadro según la calidad elegida. Texto e interfaces piden más que un video de cámara.
const BPP = { normal: 0.1, alta: 0.18, max: 0.3 };

async function pickConfig(width, height, fps, bitrate) {
  if (typeof VideoEncoder !== 'function') return null;
  // Primero el modo que cuida la imagen; el de tiempo real queda de reserva.
  for (const latencyMode of ['quality', 'realtime']) {
    for (const hw of ['prefer-hardware', 'no-preference']) {
      for (const codec of CODECS) {
        const config = {
          codec, width, height, bitrate, framerate: fps, bitrateMode: 'variable',
          hardwareAcceleration: hw, latencyMode, avc: { format: 'avc' },
        };
        try {
          const res = await VideoEncoder.isConfigSupported(config);
          if (res && res.supported) return { config, hardware: hw === 'prefer-hardware' };
        } catch (_) {}
      }
    }
  }
  return null;
}

// Calidad constante: en vez de repartir un presupuesto de bits por segundo, cada cuadro se
// codifica con el mismo nivel de detalle. Es lo que conviene cuando los cuadros llegan a ritmo
// irregular. No todos los codificadores lo aceptan, así que se prueba con un cuadro antes de usarlo.
const QP = { normal: 27, alta: 22, max: 17 };

async function pickQuantizer(width, height, fps, sample) {
  for (const hw of ['prefer-hardware', 'no-preference']) {
    for (const codec of CODECS) {
      const config = {
        codec, width, height, framerate: fps, bitrateMode: 'quantizer',
        hardwareAcceleration: hw, latencyMode: 'quality', avc: { format: 'avc' },
      };
      try {
        const res = await VideoEncoder.isConfigSupported(config);
        if (!res || !res.supported) continue;
        let chunks = 0;
        let bad = false;
        const probe = new VideoEncoder({ output: () => chunks++, error: () => { bad = true; } });
        probe.configure(config);
        const frame = new VideoFrame(sample, { timestamp: 0, duration: 33333 });
        probe.encode(frame, { keyFrame: true, avc: { quantizer: QP.alta } });
        frame.close();
        await Promise.race([probe.flush(), new Promise((r) => setTimeout(r, 2500))]).catch(() => { bad = true; });
        if (probe.state !== 'closed') probe.close();
        if (!bad && chunks > 0) return { config, hardware: hw === 'prefer-hardware', quantizer: true };
      } catch (_) {}
    }
  }
  return null;
}

export function mp4Available() {
  return typeof VideoEncoder === 'function' && typeof MediaStreamTrackProcessor === 'function';
}

/**
 * Empieza a grabar la pista. Lanza un error si este navegador no puede codificar H.264.
 * @returns {Promise<{finish: () => Promise<Blob>, info: () => object}>}
 */
export async function recordMp4(track, { fps, quality, scale = 1 }) {
  // Un lector creado justo cuando la captura cambia de recorte a veces se queda sin recibir cuadros,
  // aunque la pista siga viva. Si no llega nada pronto, se descarta y se abre otro.
  let reader = null;
  let first = null;
  for (let attempt = 0; attempt < 8 && !first; attempt++) {
    if (track.readyState !== 'live') break;
    const candidate = new MediaStreamTrackProcessor({ track }).readable.getReader();
    const got = await Promise.race([
      candidate.read(),
      new Promise((resolve) => setTimeout(() => resolve({ late: true }), 700)),
    ]);
    if (got && !got.late && !got.done && got.value) {
      reader = candidate;
      first = got;
    } else {
      candidate.cancel().catch(() => {});
    }
  }
  if (!first) throw new Error('la captura no entregó imagen');
  const srcW = first.value.displayWidth;
  const srcH = first.value.displayHeight;
  // El video no puede tener más detalle que la pantalla. A 2x se amplía con un filtro de buena
  // calidad, para que no lo amplíe peor el reproductor o la red social donde se publique.
  const k = scale > 1 && srcW * scale <= 4096 && srcH * scale <= 4096 ? scale : 1;
  const width = even(srcW * k);
  const height = even(srcH * k);
  const bitrate = Math.round(Math.min(80e6, Math.max(6e6, width * height * fps * (BPP[quality] || BPP.alta))));
  const picked = await pickConfig(width, height, fps, bitrate);
  let canvas = null;
  let ctx = null;
  if (picked && k !== 1) {
    canvas = new OffscreenCanvas(width, height);
    ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
  }
  if (!picked) {
    first.value.close();
    reader.cancel().catch(() => {});
    throw new Error('este navegador no codifica H.264');
  }

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: 'avc', width, height, frameRate: fps },
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });
  let failure = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      try {
        muxer.addVideoChunk(chunk, meta);
      } catch (e) {
        failure = failure || e;
      }
    },
    error: (e) => {
      failure = failure || e;
    },
  });
  encoder.configure(picked.config);

  const keyEvery = Math.max(1, Math.round(fps * 2));
  let frames = 0;
  let dropped = 0;
  let last = null; // copia del último cuadro, para cerrar el video con la duración real
  let lastTs = 0;
  let lastWall = 0;
  let stopping = false;

  const push = (frame) => {
    if (encoder.state !== 'configured') {
      frame.close();
      return;
    }
    // Si el codificador se atrasa se salta el cuadro en vez de acumular retraso.
    if (encoder.encodeQueueSize > 8) {
      dropped++;
      frame.close();
      return;
    }
    let out = frame;
    if (ctx) {
      ctx.drawImage(frame, 0, 0, width, height);
      // Un cuadro creado desde un canvas no trae duración y el MP4 la necesita.
      out = new VideoFrame(canvas, { timestamp: frame.timestamp, duration: frame.duration || Math.round(1e6 / fps) });
      frame.close();
    }
    encoder.encode(out, { keyFrame: frames % keyEvery === 0 });
    frames++;
    if (last) last.close();
    last = out.clone();
    lastTs = out.timestamp;
    lastWall = performance.now();
    out.close();
  };

  push(first.value);
  const loop = (async () => {
    try {
      while (!stopping) {
        const { value, done } = await reader.read();
        if (done) break;
        if (stopping || failure) {
          value.close();
          break;
        }
        push(value);
      }
    } catch (e) {
      if (!stopping) failure = failure || e;
    }
  })();

  return {
    info: () => ({ width, height, srcW, srcH, scale: k, bitrate, frames, dropped, hardware: picked.hardware, codec: picked.config.codec }),
    finish: async () => {
      stopping = true;
      reader.cancel().catch(() => {});
      await loop;
      // La captura solo manda cuadros cuando algo cambia: si el final fue una pausa,
      // se repite el último cuadro para que el video dure lo que duró la grabación.
      if (last && encoder.state === 'configured') {
        const gap = (performance.now() - lastWall) * 1000;
        if (gap > 40000) {
          const tail = new VideoFrame(last, { timestamp: lastTs + gap });
          encoder.encode(tail);
          tail.close();
          frames++;
        }
      }
      if (last) last.close();
      if (encoder.state === 'configured') await encoder.flush();
      if (encoder.state !== 'closed') encoder.close();
      if (failure) throw failure;
      muxer.finalize();
      return new Blob([target.buffer], { type: 'video/mp4' });
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Grabación nítida. La captura de pestaña nunca trae más pixeles que la pantalla, así que este
// camino hace otra cosa: le pide al navegador, por el protocolo de depuración, que pinte la
// pestaña al doble o al triple de densidad y toma fotos de la zona del equipo una tras otra.
// Cada foto tiene detalle real (la página se dibuja a 2x o 3x, como en un teléfono), a cambio
// de menos cuadros por segundo y de la barra de "depurando este navegador" mientras graba.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function sharpAvailable() {
  return typeof VideoEncoder === 'function' && !!(chrome.debugger && chrome.debugger.attach);
}

/**
 * @param {{tabId:number, getClip:() => {x:number,y:number,width:number,height:number}, density:number, fps:number, quality:string}} o
 */
export async function recordSharp({ tabId, getClip, density, fps, quality, onEnd }) {
  const target = { tabId };
  const send = (method, params) => chrome.debugger.sendCommand(target, method, params);
  await chrome.debugger.attach(target, '1.3');
  let detached = false;
  const onDetach = (src) => {
    if (src.tabId === tabId) detached = true;
  };
  chrome.debugger.onDetach.addListener(onDetach);
  const release = async () => {
    chrome.debugger.onDetach.removeListener(onDetach);
    if (detached) return;
    try {
      await send('Emulation.clearDeviceMetricsOverride');
    } catch (_) {}
    try {
      await chrome.debugger.detach(target);
    } catch (_) {}
  };

  try {
    const c0 = getClip();
    const longest = Math.max(c0.width, c0.height);
    if (longest * density > 4096) density = Math.max(1, Math.floor((4096 / longest) * 100) / 100);
    await send('Emulation.setDeviceMetricsOverride', { width: 0, height: 0, deviceScaleFactor: density, mobile: false });
    await sleep(650); // la barra de depuración mueve la página; se espera a que se acomode

    const shoot = async () => {
      const c = getClip();
      const shot = await send('Page.captureScreenshot', {
        format: 'jpeg', quality: 95,
        clip: { x: c.x, y: c.y, width: c.width, height: c.height, scale: 1 },
      });
      return shot.data;
    };
    const decode = async (data) => createImageBitmap(await (await fetch('data:image/jpeg;base64,' + data)).blob());
    const grab = async () => decode(await shoot());

    const firstBmp = await grab();
    const width = even(firstBmp.width);
    const height = even(firstBmp.height);
    const rate = Math.min(fps, 30);
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.drawImage(firstBmp, 0, 0, width, height);
    // Los cuadros llegan a un ritmo menor que el pedido, así que el presupuesto se calcula generoso.
    const bitrate = Math.round(Math.min(80e6, Math.max(12e6, width * height * 15 * 0.5)));
    const picked = (await pickQuantizer(width, height, rate, canvas)) || (await pickConfig(width, height, 15, bitrate));
    if (!picked) {
      firstBmp.close();
      throw new Error('este navegador no codifica H.264 a ese tamaño');
    }
    const qp = QP[quality] || QP.alta;
    const target2 = new ArrayBufferTarget();
    const muxer = new Muxer({
      target: target2,
      video: { codec: 'avc', width, height, frameRate: rate },
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset',
    });
    let failure = null;
    const encoder = new VideoEncoder({
      output: (chunk, meta) => {
        try {
          muxer.addVideoChunk(chunk, meta);
        } catch (e) {
          failure = failure || e;
        }
      },
      error: (e) => {
        failure = failure || e;
      },
    });
    encoder.configure(picked.config);

    const t0 = performance.now();
    const minGap = 1000 / rate;
    let frames = 0;
    let lastKey = -1e9;
    let prevT = 0;
    let stopping = false;

    const push = (bmp, tMs) => {
      ctx.drawImage(bmp, 0, 0, width, height);
      bmp.close();
      const gap = Math.max(minGap, tMs - prevT || minGap);
      const frame = new VideoFrame(canvas, { timestamp: Math.round(tMs * 1000), duration: Math.round(gap * 1000) });
      const key = tMs - lastKey >= 2000;
      if (key) lastKey = tMs;
      encoder.encode(frame, picked.quantizer ? { keyFrame: key, avc: { quantizer: qp } } : { keyFrame: key });
      frame.close();
      prevT = tMs;
      frames++;
    };
    push(firstBmp, 0);

    // La foto siguiente se pide mientras la anterior se decodifica y se codifica.
    let chain = Promise.resolve();
    let pending = 0;
    const loop = (async () => {
      while (!stopping && !detached && !failure) {
        const started = performance.now();
        let data;
        try {
          data = await shoot();
        } catch (e) {
          if (!stopping && !detached) failure = failure || e;
          break;
        }
        if (stopping) break;
        const t = started - t0;
        pending++;
        chain = chain.then(async () => {
          try {
            push(await decode(data), t);
          } catch (e) {
            failure = failure || e;
          } finally {
            pending--;
          }
        });
        if (pending > 2) await chain;
        const spare = minGap - (performance.now() - started);
        if (spare > 1) await sleep(spare);
      }
      await chain;
      // Si la depuración se cortó sola (alguien cerró la barra del navegador), se avisa para guardar lo grabado.
      if (!stopping && onEnd) onEnd();
    })();

    return {
      info: () => ({
        width, height, frames, density, hardware: picked.hardware, constant: !!picked.quantizer,
        fps: Math.round((frames / Math.max(0.001, (performance.now() - t0) / 1000)) * 10) / 10,
      }),
      finish: async () => {
        stopping = true;
        await loop;
        try {
          if (encoder.state === 'configured') await encoder.flush();
          if (encoder.state !== 'closed') encoder.close();
        } finally {
          await release();
        }
        if (failure) throw failure;
        muxer.finalize();
        return new Blob([target2.buffer], { type: 'video/mp4' });
      },
    };
  } catch (e) {
    await release();
    throw e;
  }
}
