const RATE = 16000;
const KEEP_MS = 60_000;

type Chunk = { source: string; atMs: number; samples: Int16Array };

/** The last minute of audio, in memory only. Nothing leaves it unless a person saves a clip. */
export class ClipBuffer {
  private chunks: Chunk[] = [];

  /** `endMs` is the recording clock when the chunk was completed. */
  push(source: string, data: ArrayBuffer, endMs: number) {
    const samples = new Int16Array(data.slice(0));
    this.chunks.push({ source, atMs: endMs - (samples.length / RATE) * 1000, samples });
    while (this.chunks.length && this.chunks[0].atMs < endMs - KEEP_MS) this.chunks.shift();
  }

  clear() {
    this.chunks = [];
  }

  /** A WAV file of that stretch, microphone and tab mixed. Null if none of it is still held. */
  cut(fromMs: number, toMs: number): Uint8Array | null {
    const held = this.chunks.filter((c) => c.atMs < toMs && c.atMs + (c.samples.length / RATE) * 1000 > fromMs);
    if (!held.length) return null;
    const start = Math.max(fromMs, Math.min(...held.map((c) => c.atMs)));
    const end = Math.min(toMs, Math.max(...held.map((c) => c.atMs + (c.samples.length / RATE) * 1000)));
    const mix = new Int32Array(Math.round(((end - start) / 1000) * RATE));
    // Chunks of one source follow each other exactly; timer jitter must not create gaps or overlaps.
    const next = new Map<string, number>();
    for (const c of held) {
      let at = Math.round(((c.atMs - start) / 1000) * RATE);
      const expected = next.get(c.source);
      if (expected !== undefined && Math.abs(expected - at) < RATE / 2) at = expected;
      next.set(c.source, at + c.samples.length);
      for (let i = Math.max(0, -at); i < c.samples.length && at + i < mix.length; i++) mix[at + i] += c.samples[i];
    }
    return wav(mix);
  }
}

function wav(samples: Int32Array): Uint8Array {
  const out = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(out.buffer);
  const text = (at: number, value: string) => [...value].forEach((ch, i) => view.setUint8(at + i, ch.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-32768, Math.min(32767, s)), true));
  return out;
}

export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
