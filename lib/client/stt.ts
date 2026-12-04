import { parseResults, type Parsed, type SttMessage } from "../transcript";
import type { Source } from "../types";

type Chunk = { data: ArrayBuffer; clockMs: number; wall: number };
export type TokenReply = { provider: "deepgram"; token: string } | { provider: "mock" };

type Options = {
  source: Source;
  language: string;
  getToken: () => Promise<TokenReply>;
  onResult: (parsed: Parsed, lagMs: number) => void;
  onStatus: (message: string | null) => void;
  /** The connection is live: words now appear as they are spoken. */
  onReady?: () => void;
};

const MAX_QUEUE = 300; // about 30 seconds of audio kept while reconnecting

/** One live connection for one audio source, with reconnect. */
export class SttStream {
  private socket: WebSocket | null = null;
  private mock: MockSocket | null = null;
  private queue: Chunk[] = [];
  private start: Chunk | null = null; // first chunk of the current connection
  private connecting = false;
  private closing = false;
  private failures = 0;

  constructor(private opts: Options) {}

  push(data: ArrayBuffer, clockMs: number) {
    if (this.closing) return;
    // A chunk arrives once its 100 ms of audio are complete, so its audio began 100 ms ago.
    this.queue.push({ data, clockMs: Math.max(0, clockMs - 100), wall: Date.now() - 100 });
    if (this.queue.length > MAX_QUEUE) this.queue.shift();
    if (!this.socket && !this.mock) void this.connect();
    else this.drain();
  }

  private async connect() {
    if (this.connecting || this.closing) return;
    this.connecting = true;
    try {
      const auth = await this.opts.getToken();
      if (this.closing) return;
      if (auth.provider === "mock") {
        this.mock = new MockSocket((msg) => this.receive(msg));
        this.start = null;
        this.opts.onReady?.();
        this.drain();
        return;
      }
      const params = new URLSearchParams({
        model: "nova-3",
        language: this.opts.language,
        encoding: "linear16",
        sample_rate: "16000",
        channels: "1",
        interim_results: "true",
        punctuate: "true",
        smart_format: "true",
        diarize_model: "latest",
        endpointing: "300",
      });
      const socket = new WebSocket(`wss://api.deepgram.com/v1/listen?${params}`, ["bearer", auth.token]);
      this.start = null;
      socket.onopen = () => {
        this.failures = 0;
        this.opts.onStatus(null);
        this.opts.onReady?.();
        this.drain();
      };
      socket.onmessage = (e) => this.receive(JSON.parse(e.data as string) as SttMessage);
      socket.onclose = () => {
        if (this.socket !== socket) return;
        this.socket = null;
        if (!this.closing) this.retry("Connection to the speech service dropped. Reconnecting…");
      };
      this.socket = socket;
    } catch (error) {
      this.retry(error instanceof Error ? error.message : "Could not reach the speech service.");
    } finally {
      this.connecting = false;
    }
  }

  private retry(message: string) {
    this.opts.onStatus(message);
    const wait = Math.min(15000, 1000 * 2 ** this.failures++);
    this.connecting = true;
    setTimeout(() => {
      this.connecting = false;
      void this.connect();
    }, wait);
  }

  private drain() {
    const ready = this.mock || this.socket?.readyState === WebSocket.OPEN;
    if (!ready) return;
    for (const chunk of this.queue.splice(0)) {
      this.start ??= chunk;
      if (this.mock) this.mock.send(chunk.data);
      else this.socket!.send(chunk.data);
    }
  }

  private receive(msg: SttMessage) {
    if (!this.start) return;
    const parsed = parseResults(msg, this.opts.source, this.start.clockMs);
    if (!parsed) return;
    // Time between the last word being spoken and its text arriving here.
    const lag = Date.now() - (this.start.wall + parsed.lastWordEndSec * 1000);
    this.opts.onResult(parsed, lag);
  }

  /** Ask for the remaining words, then close. */
  async close(): Promise<void> {
    this.drain();
    this.closing = true;
    this.mock?.flush();
    const socket = this.socket;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      socket?.close();
      return;
    }
    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        socket.close();
        resolve();
      }, 4000);
      socket.addEventListener("close", () => {
        clearTimeout(timer);
        resolve();
      });
      socket.send(JSON.stringify({ type: "CloseStream" }));
    });
  }
}

const SCRIPT = [
  [0, "We need to decide the launch date for the new pricing page."],
  [1, "I think Friday works if the copy is ready by Wednesday."],
  [0, "Agreed, we launch on Friday."],
  [1, "Let us make a PPT about the pricing launch."],
  [0, "Please take the medicine Paracetamol after food."],
  [1, "I owe you 500 rupees."],
  [1, "I will send the final copy to the design team by Wednesday."],
  [0, "Great, I will update the customers after the launch."],
  [1, "You explained the plan really well."],
  [0, "You should let others finish speaking."],
  [0, "Please submit the report by Tuesday."],
  [1, "Actually, do it after Monday."],
] as const;

/** SIMULATED speech service for development without a key. Not real transcription. */
class MockSocket {
  private chunks = 0;
  private line = 0;
  constructor(private emit: (msg: SttMessage) => void) {}

  send(_: ArrayBuffer) {
    this.chunks++;
    const inLine = this.chunks % 25; // one line every 2.5 s of audio
    if (inLine === 12) this.result(false);
    if (inLine === 0) {
      this.result(true);
      this.line++;
    }
  }

  flush() {
    if (this.chunks % 25 >= 12) this.result(true);
  }

  private result(final: boolean) {
    const [speaker, text] = SCRIPT[this.line % SCRIPT.length];
    const all = text.split(" ");
    const words = final ? all : all.slice(0, Math.ceil(all.length / 2));
    const end = this.chunks * 0.1;
    const from = Math.floor((this.chunks - 1) / 25) * 2.5;
    const step = (end - from) / words.length;
    this.emit({
      type: "Results",
      is_final: final,
      channel: {
        alternatives: [
          { transcript: words.join(" "), words: words.map((word, i) => ({ word, speaker, start: from + i * step, end: from + (i + 1) * step })) },
        ],
      },
    });
  }
}
