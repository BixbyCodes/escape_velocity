import { expect, it } from "vitest";
import { toMarkdown } from "@/lib/export";
import { advance, applyUpdate, emptyDraft, formatLines, keepDecisions, lineOrder, toNotes, type Update } from "@/lib/notes";
import type { Segment } from "@/lib/types";

const seg = (id: string, speaker: number, startMs: number, text: string): Segment => ({ id, source: "mic", speakerKey: `mic:${speaker}`, startMs, endMs: startMs + 900, text });
const segments = [seg("a", 0, 0, "Launch Friday."), seg("b", 1, 61_000, "I will send the copy.")];
const item = { id: null, type: "action" as const, text: "Send copy", owner: null, due: "Tuesday", help: null, lines: [2] };
const base: Update = { summary: "Launch agreed.", items: [], remove: [], flags: [] };

it("numbers the transcript lines for the model", () => {
  expect(formatLines(segments, { "mic:1": "Anant" })).toEqual(["[1] 00:00 Speaker 1: Launch Friday.", "[2] 01:01 Anant: I will send the copy."]);
});

it("adds, changes and removes items, and drops anything without proof", () => {
  const first = applyUpdate(emptyDraft(), { ...base, items: [item, { ...item, text: "Invented", lines: [99] }] }, segments);
  expect(first.actions).toEqual([{ id: "i1", text: "Send copy", owner: null, due: "Tuesday", help: null, segmentIds: ["b"] }]);
  expect(first.done).toEqual(["a", "b"]);

  const changed = applyUpdate(first, { ...base, items: [{ ...item, id: "i1", due: "Wednesday" }] }, segments);
  expect(changed.actions).toHaveLength(1);
  expect(changed.actions[0].due).toBe("Wednesday");
  expect(applyUpdate(changed, { ...base, remove: ["i1"] }, segments).actions).toEqual([]);
});

it("keeps line numbers stable when an earlier line arrives late", () => {
  const draft = applyUpdate(emptyDraft(), base, segments);
  const late = seg("c", 0, 30_000, "Late line");
  const { ordered, fresh, doneCount } = lineOrder(draft, [segments[0], late, segments[1]]);
  expect(ordered.map((s) => s.id)).toEqual(["a", "b", "c"]);
  expect(fresh).toEqual([late]);
  expect(doneCount).toBe(2);
});

it("needs both statements for a flag, and never overrides a person's answer", () => {
  const flag = { id: null, kind: "unclear" as const, question: "Which day?", lines: [1, 2] };
  expect(applyUpdate(emptyDraft(), { ...base, flags: [{ ...flag, lines: [1] }] }, segments).flags).toEqual([]);
  const draft = applyUpdate(emptyDraft(), { ...base, flags: [flag] }, segments);
  draft.flags[0].answer = "Tuesday";
  const again = applyUpdate(draft, { ...base, flags: [{ ...flag, question: "Different?" }] }, segments);
  expect(again.flags).toHaveLength(1);
  expect(again.flags[0].question).toBe("Which day?");
  expect(keepDecisions([{ ...draft.flags[0], answer: null }], draft.flags)[0].answer).toBe("Tuesday");
});

it("makes no request when nothing is new", async () => {
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.NOTES_PROVIDER;
  const draft = applyUpdate(emptyDraft(), base, segments);
  await expect(advance(draft, segments, {})).resolves.toBe(draft);
});

it("exports notes, points to confirm and transcript", () => {
  const notes = toNotes(applyUpdate(emptyDraft(), { ...base, items: [item], flags: [{ id: null, kind: "conflict", question: "Which day?", lines: [1, 2] }] }, segments));
  const md = toMarkdown({ title: "T", createdAt: 0, endedAt: null, speakerNames: {}, notes, highlights: [61_000] }, segments);
  expect(md).toContain("- [ ] Send copy (owner: unassigned, due: Tuesday) (at 01:01)");
  expect(md).toContain("- CONFLICT: Which day? (not confirmed)");
  expect(md).toContain("## Highlights");
  expect(md).toContain("**01:01 Speaker 2:** I will send the copy.");
});
