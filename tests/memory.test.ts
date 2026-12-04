import { beforeAll, describe, expect, it, vi } from "vitest";
import { findEvidence, keywords } from "@/lib/ask";
import { googleCalendarUrl, icsFile } from "@/lib/calendar";
import { db } from "@/lib/db";
import * as memory from "@/lib/memory";
import { buildRequest, meetingMessage, send, SendError } from "@/lib/send";
import { meetingStats } from "@/lib/stats";
import * as store from "@/lib/store";
import type { Notes, Segment } from "@/lib/types";

beforeAll(() => {
  process.env.PGLITE_DIR = "memory://";
  delete process.env.DATABASE_URL;
});

const seg = (id: string, speaker: number, startMs: number, text: string): Segment => ({ id, source: "mic", speakerKey: `mic:${speaker}`, startMs, endMs: startMs + 1000, text });
const lines = [seg("a", 0, 0, "Small talk about lunch"), seg("b", 1, 2000, "We launch pricing on Friday"), seg("c", 0, 4000, "You explained that really well")];
const notes: Notes = {
  summary: "Pricing launch agreed.",
  decisions: [{ id: "i1", text: "Launch Friday", segmentIds: ["b"] }],
  actions: [{ id: "i2", text: "Tell @everyone", owner: null, due: null, segmentIds: ["b"] }],
  flags: [],
};

async function meeting(owner: string) {
  const id = await store.createMeeting(owner, "Pricing");
  await store.saveSegments(id, lines);
  await store.saveNotes(id, notes);
  return id;
}

describe("growth and briefing", () => {
  it("keeps points private, allows one focus, and takes the quote from the stored line", async () => {
    const id = await meeting("dee");
    const first = await memory.addGrowth("dee", { kind: "strength", text: "Clear explaining", meetingId: id, segmentId: "c" });
    const second = await memory.addGrowth("dee", { kind: "improve", text: "Listen more" });
    await memory.updateGrowth("dee", first, { focus: true });
    await memory.updateGrowth("dee", second, { focus: true, checkin: "partly" });
    const points = await memory.listGrowth("dee");
    expect(points.filter((p) => p.focus).map((p) => p.id)).toEqual([second]);
    expect(points.find((p) => p.id === first)!.quote).toBe("You explained that really well");
    expect(points.find((p) => p.id === second)!.checkins[0].result).toBe("partly");
    expect(await memory.listGrowth("eve")).toEqual([]);
    expect(await memory.updateGrowth("eve", first, { text: "x" })).toBe(false);
    await memory.addGrowth("eve", { kind: "strength", text: "steal", meetingId: id, segmentId: "c" });
    expect((await memory.listGrowth("eve"))[0].quote).toBeNull();

    // deleting the meeting also removes quotes taken from it
    await store.deleteMeeting(id);
    expect((await memory.listGrowth("dee")).map((p) => p.id)).toEqual([second]);
  });

  it("shows the last meeting and only open tasks", async () => {
    const id = await meeting("fay");
    expect((await memory.brief("fay")).openActions).toHaveLength(1);
    await store.setActionDone((await store.getOwned("fay", id))!, "i2", true);
    const brief = await memory.brief("fay");
    expect(brief.openActions).toEqual([]);
    expect(brief.last!.summary).toBe("Pricing launch agreed.");
  });

  it("cleans old transcripts but keeps proof lines and speaker names", async () => {
    const id = await meeting("gil");
    await memory.addGrowth("gil", { kind: "strength", text: "Clear", meetingId: id, segmentId: "c" });
    expect(await memory.compact("gil")).toBe(0); // still recent
    await (await db())(`UPDATE meetings SET created_at = $2 WHERE id = $1`, [id, Date.now() - 200 * 86_400_000]);
    await memory.setRetention("gil", 0);
    expect(await memory.compact("gil")).toBe(0);
    await memory.setRetention("gil", 180);
    expect(await memory.compact("gil")).toBe(1);
    expect((await store.getSegments(id)).map((s) => s.id)).toEqual(["b", "c"]);
    expect((await store.getOwned("gil", id))!.speakerNames).toEqual({ "mic:0": "Speaker 1", "mic:1": "Speaker 2" });
    await memory.deleteEverything("gil");
    expect(await store.getOwned("gil", id)).toBeNull();
    expect(await memory.listGrowth("gil")).toEqual([]);
  });

  it("finds evidence only in the asker's meetings", async () => {
    await meeting("hal");
    expect(keywords("What did we decide on pricing?")).toEqual(["pricing"]);
    expect((await findEvidence("hal", "pricing launch?")).some((e) => e.segmentId === "b")).toBe(true);
    expect(await findEvidence("ivy", "pricing launch?")).toEqual([]);
  });
});

describe("sending", () => {
  const meetingView = { id: "m", shareId: null, compactedAt: null, allowHelp: false, allowClips: false, title: "Pricing", createdAt: 0, endedAt: null, speakerNames: {}, highlights: [], notes };

  it("writes a message from the notes and never pings people", () => {
    const text = meetingMessage(meetingView, "https://x/s/1");
    expect(text).toContain("• Launch Friday");
    expect(text).toContain("https://x/s/1");
    const { body } = buildRequest({ target: "discord", url: "https://discord.com/api/webhooks/1/abc" }, text, null);
    expect(body).toMatchObject({ allowed_mentions: { parse: [] } });
  });

  it("refuses addresses outside the allowed services", () => {
    for (const url of ["http://discord.com/api/webhooks/1/a", "https://discord.com.evil.io/api/webhooks/1/a", "https://localhost/api/webhooks/1/a"]) {
      expect(() => buildRequest({ target: "discord", url }, "x", null)).toThrow(SendError);
    }
    expect(() => buildRequest({ target: "webhook", url: "https://169.254.169.254/latest" }, "x", null)).toThrow(SendError);
    expect(() => buildRequest({ target: "telegram", token: "1/../x", chatId: "1" }, "x", null)).toThrow(SendError);
    expect(buildRequest({ target: "webhook", url: "https://dev.azure.com/org/_apis/x" }, "x", { a: 1 }).body).toEqual({ a: 1 });
  });

  it("reports a rejected message", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: false, status: 401 });
    const to = { target: "telegram" as const, token: `123456:${"a".repeat(35)}`, chatId: "-100123" };
    await expect(send(to, "hi", null, fetcher as never)).rejects.toThrow("401");
    expect(fetcher.mock.calls[0][0]).toContain("api.telegram.org/bot123456:");
  });
});

it("builds calendar reminders", () => {
  const reminder = { title: "Focus: listen", details: "line1\nline2, ok", start: new Date("2026-12-05T09:00:00Z") };
  expect(googleCalendarUrl(reminder)).toContain("dates=20261205T090000Z%2F20261205T091500Z");
  expect(icsFile(reminder, new Date(0))).toContain("DESCRIPTION:line1\\nline2\\, ok");
});

it("gives facts about a meeting", () => {
  const view = { title: "t", createdAt: 0, endedAt: null, speakerNames: {}, highlights: [], notes };
  expect(meetingStats(view, lines)).toMatchObject({ durationMs: 5000, decisions: 1, openActions: 1, speakers: [{ label: "Speaker 1", share: 67 }, { label: "Speaker 2", share: 33 }] });
});
