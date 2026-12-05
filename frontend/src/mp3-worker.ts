/// <reference lib="webworker" />
import { Mp3Encoder } from "@breezystack/lamejs";

/**
 * Encodes decoded audio to MP3 off the main thread, so the page stays responsive on a long mix.
 * In: { channels: Float32Array[] (1 or 2), sampleRate, kbps }. Out: { progress } messages, then { mp3: Blob }.
 */
export interface EncodeRequest {
  channels: Float32Array[];
  sampleRate: number;
  kbps: number;
}

const FRAME = 1152; // MP3 frame size in samples
const CHUNK = FRAME * 64;

const toInt16 = (data: Float32Array, start: number, end: number) => {
  const out = new Int16Array(end - start);
  for (let i = start; i < end; i++) {
    const s = Math.max(-1, Math.min(1, data[i]));
    out[i - start] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
};

self.onmessage = (e: MessageEvent<EncodeRequest>) => {
  const { channels, sampleRate, kbps } = e.data;
  const [left, right] = channels;
  const encoder = new Mp3Encoder(channels.length, sampleRate, kbps);
  const parts: Uint8Array[] = [];
  let lastReport = 0;
  for (let start = 0; start < left.length; start += CHUNK) {
    const end = Math.min(start + CHUNK, left.length);
    const chunk = right ? encoder.encodeBuffer(toInt16(left, start, end), toInt16(right, start, end)) : encoder.encodeBuffer(toInt16(left, start, end));
    if (chunk.length) parts.push(new Uint8Array(chunk));
    const progress = end / left.length;
    if (progress - lastReport >= 0.02) {
      lastReport = progress;
      self.postMessage({ progress });
    }
  }
  const tail = encoder.flush();
  if (tail.length) parts.push(new Uint8Array(tail));
  self.postMessage({ mp3: new Blob(parts as BlobPart[], { type: "audio/mpeg" }) });
};
