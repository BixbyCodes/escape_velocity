import type { Source } from "../types";

export class CaptureError extends Error {}

export async function openMic(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch {
    throw new CaptureError("Microphone blocked. Click the icon in the address bar, allow the microphone, and try again.");
  }
}

export async function openTab(): Promise<MediaStream> {
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: true, // required by the browser; the picture is never read or sent
      audio: { suppressLocalAudioPlayback: false },
      selfBrowserSurface: "exclude",
    } as DisplayMediaStreamOptions);
  } catch {
    throw new CaptureError("Tab sharing was cancelled.");
  }
  if (!stream.getAudioTracks().length) {
    stream.getTracks().forEach((t) => t.stop());
    throw new CaptureError('No audio was shared. Choose a Chrome/Edge tab and turn on "Also share tab audio".');
  }
  return stream;
}

export type Capture = { stop: () => Promise<void> };

export async function startPcm(streams: [Source, MediaStream][], onChunk: (source: Source, chunk: ArrayBuffer) => void): Promise<Capture> {
  const context = new AudioContext({ sampleRate: 16000 });
  await context.audioWorklet.addModule("/pcm-worklet.js");
  await context.resume();
  for (const [source, stream] of streams) {
    const input = context.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
    const node = new AudioWorkletNode(context, "pcm-worklet", { numberOfOutputs: 0 });
    node.port.onmessage = (e: MessageEvent<ArrayBuffer>) => onChunk(source, e.data);
    input.connect(node);
  }
  return {
    stop: async () => {
      streams.forEach(([, s]) => s.getTracks().forEach((t) => t.stop()));
      if (context.state !== "closed") await context.close();
    },
  };
}
