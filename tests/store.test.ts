import { beforeAll, describe, expect, it } from "vitest";
import * as store from "@/lib/store";
import type { Segment } from "@/lib/types";

beforeAll(() => {
  process.env.PGLITE_DIR = "memory://";
  delete process.env.DATABASE_URL;
});

const line: Segment = { id: "mic-0", source: "mic", speakerKey: "mic:0", startMs: 0, endMs: 900, text: "Pricing launches 100% on Friday" };

describe("meeting store", () => {
  it("keeps meetings private to their owner and saves lines without duplicates", async () => {
    const id = await store.createMeeting("alice", "Planning");
    await store.saveSegments(id, [line]);
    await store.saveSegments(id, [line]);
    expect(await store.getSegments(id)).toEqual([line]);
    expect(await store.getOwned("alice", id)).not.toBeNull();
    expect(await store.getOwned("mallory", id)).toBeNull();
    expect(await store.listMeetings("mallory", "")).toEqual([]);
  });

  it("searches lines and notes, and treats % literally", async () => {
    const id = await store.createMeeting("bob", "Weekly");
    await store.saveSegments(id, [line]);
    await store.saveNotes(id, { summary: "Budget approved", decisions: [], actions: [], flags: [] });
    expect((await store.listMeetings("bob", "pricing"))[0].match).toContain("Pricing");
    expect(await store.listMeetings("bob", "budget")).toHaveLength(1);
    expect(await store.listMeetings("bob", "100%")).toHaveLength(1);
    expect(await store.listMeetings("bob", "9%9")).toHaveLength(0);
    expect(await store.listMeetings("bob", "decisions")).toHaveLength(0);
  });

  it("shares read-only data, revokes the link, and deletes everything", async () => {
    const id = await store.createMeeting("carol", "Review");
    await store.saveSegments(id, [line]);
    const action = { id: "i1", text: "Take it", owner: null, due: null, segmentIds: [line.id], help: { kind: "medicine" as const, value: "Secretol" } };
    await store.saveNotes(id, { summary: "s", decisions: [], flags: [], actions: [action] });
    const first = (await store.setShared(id, true))!;
    expect(first).toHaveLength(32);
    const shared = (await store.getShared(first))!;
    expect(shared.segments).toHaveLength(1);
    expect(shared.meeting).not.toHaveProperty("id");
    expect(JSON.stringify(shared.meeting)).not.toContain("Secretol");

    await store.setShared(id, false);
    expect(await store.getShared(first)).toBeNull();
    const second = (await store.setShared(id, true))!;
    expect(second).not.toBe(first);

    await store.deleteMeeting(id);
    expect(await store.getShared(second)).toBeNull();
    expect(await store.getSegments(id)).toEqual([]);
  });
});
