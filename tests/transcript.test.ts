import { describe, expect, it } from "vitest";
import { parseResults, percentile } from "@/lib/transcript";
import { speakerLabels } from "@/lib/speakers";

const word = (w: string, start: number, speaker: number) => ({ word: w, start, end: start + 0.4, speaker });

describe("parseResults", () => {
  it("splits lines where the speaker changes and adds the connection offset", () => {
    const parsed = parseResults(
      { type: "Results", is_final: true, channel: { alternatives: [{ transcript: "", words: [word("hello", 0, 0), word("there", 0.5, 0), word("hi", 1, 1)] }] } },
      "mic",
      10_000,
    )!;
    expect(parsed.segments).toEqual([
      { id: "mic-10000", source: "mic", speakerKey: "mic:0", startMs: 10000, endMs: 10900, text: "hello there" },
      { id: "mic-11000", source: "mic", speakerKey: "mic:1", startMs: 11000, endMs: 11400, text: "hi" },
    ]);
    expect(parsed.lastWordEndSec).toBeCloseTo(1.4);
  });

  it("ignores other messages and empty results", () => {
    expect(parseResults({ type: "Metadata" }, "mic", 0)).toBeNull();
    expect(parseResults({ type: "Results", channel: { alternatives: [{ transcript: "", words: [] }] } }, "mic", 0)).toBeNull();
  });
});

it("labels speakers by first appearance and keeps chosen names", () => {
  const seg = (speakerKey: string, startMs: number) => ({ id: `${startMs}`, source: "mic" as const, speakerKey, startMs, endMs: startMs + 1, text: "x" });
  expect(speakerLabels([seg("tab:0", 5), seg("mic:0", 1)], { "tab:0": "Priya" })).toEqual({ "mic:0": "Speaker 1", "tab:0": "Priya" });
});

it("computes a percentile", () => {
  expect(percentile([], 95)).toBeNull();
  expect(percentile(Array.from({ length: 100 }, (_, i) => i + 1), 95)).toBe(95);
});
