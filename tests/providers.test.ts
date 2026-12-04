// The real services are replaced by fakes here: this checks what we send, not what they answer.
import { afterEach, expect, it, vi } from "vitest";
import { SttStream } from "@/lib/client/stt";
import { suggestFeedback } from "@/lib/feedback";
import { advance, emptyDraft } from "@/lib/notes";
import type { Parsed } from "@/lib/transcript";
import type { Segment } from "@/lib/types";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const segments: Segment[] = [{ id: "a", source: "mic", speakerKey: "mic:0", startMs: 0, endMs: 900, text: "I will send it." }];

function fakeAi(answer: unknown) {
  const calls: { url: string; body: any; headers: Headers }[] = [];
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  vi.stubEnv("NOTES_PROVIDER", "");
  vi.stubGlobal("fetch", async (url: unknown, init: RequestInit) => {
    calls.push({ url: String(url), body: JSON.parse(init.body as string), headers: new Headers(init.headers) });
    return Response.json({
      id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-5", stop_reason: "end_turn",
      content: [{ type: "text", text: JSON.stringify(answer) }], usage: { input_tokens: 1, output_tokens: 1 },
    });
  });
  return calls;
}

/** Every schema keyword we send, at any depth. */
const keywords = (node: unknown): string[] =>
  node && typeof node === "object" ? Object.entries(node).flatMap(([k, v]) => [k, ...keywords(v)]) : [];

it("asks the AI for notes in a format it accepts, and reads the answer", async () => {
  const calls = fakeAi({
    summary: "Sending agreed.",
    items: [{ id: null, type: "action", text: "Send it", owner: null, due: null, help: { kind: "message", value: "Here it is" }, lines: [1] }],
    remove: [], flags: [],
  });
  const draft = await advance(emptyDraft(), segments, {});
  expect(draft.actions[0]).toMatchObject({ text: "Send it", segmentIds: ["a"], help: { kind: "message" } });

  const [{ url, body, headers }] = calls;
  expect(url).toContain("/v1/messages");
  expect(body.model).toBe("claude-opus-5-5");
  expect(body.output_config).toMatchObject({ effort: "low", format: { type: "json_schema" } });
  expect(body.fallbacks).toBe("default");
  expect(headers.get("anthropic-beta")).toContain("server-side-fallback");
  const used = keywords(body.output_config.format.schema);
  for (const unsupported of ["minimum", "maximum", "minLength", "maxLength", "$schema"]) expect(used).not.toContain(unsupported);
  expect(body.messages[0].content).toContain("[1] 00:00 Speaker 1: I will send it.");
});

it("does not ask for a fallback on a model without one", async () => {
  const calls = fakeAi({ points: [] });
  vi.stubEnv("NOTES_MODEL", "claude-haiku-5-5");
  await suggestFeedback(segments, {});
  expect(calls[0].body.model).toBe("claude-haiku-5-5");
  expect(calls[0].body.fallbacks).toBeUndefined();
});

class FakeSocket {
  static OPEN = 1;
  static all: FakeSocket[] = [];
  readyState = 0;
  sent: unknown[] = [];
  onopen?: () => void;
  onmessage?: (e: { data: string }) => void;
  onclose?: () => void;
  private closers: (() => void)[] = [];
  constructor(public url: string, public protocols: string[]) {
    FakeSocket.all.push(this);
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  send(data: unknown) {
    this.sent.push(data);
    if (typeof data === "string") this.close(); // the service closes after CloseStream
  }
  close() {
    this.readyState = 3;
    this.onclose?.();
    this.closers.forEach((f) => f());
  }
  addEventListener(_: string, f: () => void) {
    this.closers.push(f);
  }
}

it("streams audio to the speech service, reconnects, and closes cleanly", async () => {
  vi.useFakeTimers();
  FakeSocket.all = [];
  vi.stubGlobal("WebSocket", FakeSocket);
  const results: Parsed[] = [];
  const statuses: (string | null)[] = [];
  let ready = 0;
  const stream = new SttStream({
    source: "tab",
    language: "multi",
    getToken: async () => ({ provider: "deepgram", token: "short-lived" }),
    onResult: (p) => results.push(p),
    onStatus: (s) => statuses.push(s),
    onReady: () => ready++,
  });

  stream.push(new ArrayBuffer(3200), 5100);
  await vi.advanceTimersByTimeAsync(0);
  const first = FakeSocket.all[0];
  const url = new URL(first.url);
  expect(url.origin + url.pathname).toBe("wss://api.deepgram.com/v1/listen");
  expect(Object.fromEntries(url.searchParams)).toMatchObject({
    model: "nova-3", language: "multi", encoding: "linear16", sample_rate: "16000", interim_results: "true", diarize_model: "latest",
  });
  expect(url.searchParams.has("diarize")).toBe(false);
  expect(first.protocols).toEqual(["bearer", "short-lived"]);

  expect(ready).toBe(0);
  first.open();
  expect(ready).toBe(1);
  expect(first.sent).toHaveLength(1); // audio held until connected
  first.onmessage!({ data: JSON.stringify({ type: "Results", is_final: true, channel: { alternatives: [{ transcript: "hi", words: [{ word: "hi", start: 0.2, end: 0.5, speaker: 1 }] }] } }) });
  expect(results[0].segments[0]).toMatchObject({ speakerKey: "tab:1", startMs: 5200, text: "hi" });

  first.close(); // network drop
  stream.push(new ArrayBuffer(3200), 9100);
  await vi.advanceTimersByTimeAsync(1000);
  expect(statuses.some((s) => s?.includes("Reconnecting"))).toBe(true);
  const second = FakeSocket.all[1];
  second.open();
  expect(second.sent).toHaveLength(1); // nothing lost while offline

  await stream.close();
  expect(second.sent.at(-1)).toBe(JSON.stringify({ type: "CloseStream" }));
  vi.useRealTimers();
});
