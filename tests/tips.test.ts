import { expect, it } from "vitest";
import { meetingTips } from "@/lib/tips";
import type { Notes } from "@/lib/types";

const action = (id: string, owner: string | null, due: string | null, done = false) => ({ id, text: id, owner, due, done, segmentIds: ["a"] });
const notes = (actions: Notes["actions"]): Notes => ({ summary: "", decisions: [], flags: [], actions });
const stats = (share: number, durationMs = 120_000) => ({
  durationMs, decisions: 0, openActions: 0, toConfirm: 0,
  speakers: [{ label: "Priya", share }, { label: "Speaker 2", share: 100 - share }],
});

it("points out open tasks without an owner or date, and uneven talk", () => {
  expect(meetingTips(notes([action("1", null, null), action("2", null, "Friday"), action("3", null, null, true)]), stats(80))).toEqual([
    "2 open tasks have no owner. Agree who will do them.",
    "1 open task has no deadline. Agree a date.",
    "Priya spoke 80% of the time. Ask the others for their view next time.",
  ]);
});

it("stays quiet when there is nothing to improve or too little to judge", () => {
  const complete = notes([action("1", "Priya", "Friday")]);
  expect(meetingTips(complete, stats(60))).toEqual([]);
  expect(meetingTips(complete, stats(90, 20_000))).toEqual([]);
  expect(meetingTips(complete, { ...stats(100), speakers: [{ label: "Priya", share: 100 }] })).toEqual([]);
});
