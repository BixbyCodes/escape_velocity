import { beforeAll, expect, it } from "vitest";
import { ClipBuffer, toBase64 } from "@/lib/client/clips";
import { addClip, clipAudio, deleteClip, listClips, MAX_CLIPS } from "@/lib/clips";
import { MENTIONS_MONEY_OR_PROMISE } from "@/lib/mentions";
import * as store from "@/lib/store";

beforeAll(() => {
  process.env.PGLITE_DIR = "memory://";
  delete process.env.DATABASE_URL;
});

/** 100 ms of one constant value, like the audio worklet sends. */
const chunk = (value: number) => new Int16Array(1600).fill(value).buffer;
const samples = (wav: Uint8Array) => new Int16Array(wav.slice(44).buffer);

it("cuts the asked stretch, mixes both sources, and forgets audio older than a minute", () => {
  const buffer = new ClipBuffer();
  for (let i = 1; i <= 700; i++) {
    buffer.push("mic", chunk(100), i * 100);
    buffer.push("tab", chunk(20), i * 100);
  }
  const wav = buffer.cut(65_000, 66_000)!;
  expect(new TextDecoder().decode(wav.slice(0, 4))).toBe("RIFF");
  expect(samples(wav)).toHaveLength(16_000);
  expect(new Set(samples(wav))).toEqual(new Set([120]));
  expect(buffer.cut(0, 5_000)).toBeNull(); // older than the last minute
  buffer.clear();
  expect(buffer.cut(65_000, 66_000)).toBeNull();
});

it("leaves no gaps when chunks arrive slightly early or late", () => {
  const buffer = new ClipBuffer();
  [100, 213, 296, 405].forEach((endMs) => buffer.push("mic", chunk(7), endMs));
  expect(new Set(samples(buffer.cut(0, 400)!).slice(0, 6000))).toEqual(new Set([7]));
});

it("notices money and promises", () => {
  for (const text of ["I owe you 500 rupees", "I'm owing you money", "I promise to pay you back", "मुझे पैसे दो"]) expect(MENTIONS_MONEY_OR_PROMISE.test(text)).toBe(true);
  for (const text of ["Let us review the slides", "The tower is tall"]) expect(MENTIONS_MONEY_OR_PROMISE.test(text)).toBe(false);
});

it("stores clips privately, limits them, and deletes them with the meeting", async () => {
  const buffer = new ClipBuffer();
  buffer.push("mic", chunk(5), 100);
  const audio = toBase64(buffer.cut(0, 100)!);
  const id = await store.createMeeting("zed", "Loan", false, true);
  expect((await store.getOwned("zed", id))!.allowClips).toBe(true);

  const clipId = (await addClip(id, { startMs: 0, endMs: 100, text: "I owe you 500 rupees", audio }))!;
  expect((await clipAudio(id, clipId))!.length).toBe(44 + 3200);
  const share = (await store.setShared(id, true))!;
  expect(JSON.stringify(await store.getShared(share))).not.toContain("clip");

  await deleteClip(id, clipId);
  expect(await clipAudio(id, clipId)).toBeNull();

  for (let i = 0; i < MAX_CLIPS; i++) await addClip(id, { startMs: i, endMs: i + 100, text: "x", audio });
  expect(await addClip(id, { startMs: 0, endMs: 100, text: "x", audio })).toBeNull();
  await store.deleteMeeting(id);
  expect(await listClips(id)).toEqual([]);
});
