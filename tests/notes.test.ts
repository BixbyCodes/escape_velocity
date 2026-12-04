import { expect, it } from "vitest";
import { toMarkdown } from "@/lib/export";
import { formatTranscript, toNotes } from "@/lib/notes";
import type { Segment } from "@/lib/types";

const segments: Segment[] = [
  { id: "a", source: "mic", speakerKey: "mic:0", startMs: 0, endMs: 1000, text: "Launch Friday." },
  { id: "b", source: "mic", speakerKey: "mic:1", startMs: 61_000, endMs: 62_000, text: "I will send the copy." },
];

it("numbers the transcript lines for the model", () => {
  expect(formatTranscript(segments, { "mic:1": "Anant" })).toBe("[1] 00:00 Speaker 1: Launch Friday.\n[2] 01:01 Anant: I will send the copy.");
});

it("drops any decision or action without a real proof line, and exports the rest", () => {
  const notes = toNotes(
    {
      summary: "Launch agreed.",
      decisions: [{ text: "Launch Friday", lines: [1, 1] }, { text: "Invented", lines: [99] }],
      actions: [{ text: "Send copy", owner: null, due: null, lines: [2] }, { text: "No proof", owner: "X", due: null, lines: [] }],
    },
    segments,
  );
  expect(notes.decisions).toEqual([{ text: "Launch Friday", segmentIds: ["a"] }]);
  expect(notes.actions).toHaveLength(1);

  const md = toMarkdown({ title: "T", createdAt: 0, endedAt: null, speakerNames: {}, notes }, segments);
  expect(md).toContain("- Launch Friday (at 00:00)");
  expect(md).toContain("- [ ] Send copy (owner: unassigned) (at 01:01)");
  expect(md).toContain("**01:01 Speaker 2:** I will send the copy.");
});
