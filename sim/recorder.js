// Graba una pista de video en un MP4 normal (no fragmentado), con su duración y su índice
// al principio del archivo, para que lo abra cualquier reproductor.
// Codifica en H.264 con WebCodecs, pidiendo el codificador por hardware cuando existe.
import { Muxer, ArrayBufferTarget } from '../lib/mp4-muxer.mjs';

const even = (v) => Math.max(2, Math.floor(v / 2) * 2);
const CODECS = ['avc1.640034', 'avc1.640033', 'avc1.64002a', 'avc1.4d0034', 'avc1.4d002a', 'avc1.42002a', 'avc1.42001f'];

async function pickConfig(width, height, fps, bitrate) {
  if (typeof VideoEncoder !== 'function') return null;
  for (const hw of ['prefer-hardware', 'no-preference']) {
    for (const codec of CODECS) {
      const config = {
        codec, width, height, bitrate, framerate: fps,
        hardwareAcceleration: hw, latencyMode: 'realtime', avc: { format: 'avc' },
      };
      try {
        const res = await VideoEncoder.isConfigSupported(config);
        if (res && res.supported) return { config, hardware: hw === 'prefer-hardware' };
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
export async function recordMp4(track, { fps, bitrate }) {
  const processor = new MediaStreamTrackProcessor({ track });
  const reader = processor.readable.getReader();

  // El tamaño real sale del primer cuadro.
  const first = await reader.read();
  if (first.done || !first.value) throw new Error('la captura no entregó imagen');
  const width = even(first.value.displayWidth);
  const height = even(first.value.displayHeight);
  const picked = await pickConfig(width, height, fps, bitrate);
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
    encoder.encode(frame, { keyFrame: frames % keyEvery === 0 });
    frames++;
    if (last) last.close();
    last = frame.clone();
    lastTs = frame.timestamp;
    lastWall = performance.now();
    frame.close();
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
    info: () => ({ width, height, frames, dropped, hardware: picked.hardware, codec: picked.config.codec }),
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
