import { randomUUID } from "node:crypto";
import { db } from "./db";

export const MAX_CLIPS = 20;
export const MAX_CLIP_MS = 30_000;
/** 30 s of 16 kHz mono 16-bit audio plus the file header. */
export const MAX_CLIP_BYTES = 44 + 16000 * 2 * 30;

export type ClipInfo = { id: string; startMs: number; endMs: number; text: string; createdAt: number };

/** Null when the meeting already holds the most clips allowed. Call only after checking ownership and consent. */
export async function addClip(meetingId: string, clip: { startMs: number; endMs: number; text: string; audio: string }): Promise<string | null> {
  const q = await db();
  const [{ n }] = await q(`SELECT count(*) AS n FROM clips WHERE meeting_id = $1`, [meetingId]);
  if (Number(n) >= MAX_CLIPS) return null;
  const id = randomUUID();
  await q(`INSERT INTO clips (id, meeting_id, start_ms, end_ms, body, audio, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7)`, [
    id, meetingId, clip.startMs, clip.endMs, clip.text, clip.audio, Date.now(),
  ]);
  return id;
}

export async function listClips(meetingId: string): Promise<ClipInfo[]> {
  const rows = await (await db())(`SELECT id, start_ms, end_ms, body, created_at FROM clips WHERE meeting_id = $1 ORDER BY start_ms`, [meetingId]);
  return rows.map((r) => ({ id: r.id as string, startMs: Number(r.start_ms), endMs: Number(r.end_ms), text: r.body as string, createdAt: Number(r.created_at) }));
}

export async function clipAudio(meetingId: string, clipId: string): Promise<Buffer | null> {
  const rows = await (await db())(`SELECT audio FROM clips WHERE id = $1 AND meeting_id = $2`, [clipId, meetingId]);
  return rows[0] ? Buffer.from(rows[0].audio as string, "base64") : null;
}

export async function deleteClip(meetingId: string, clipId: string) {
  await (await db())(`DELETE FROM clips WHERE id = $1 AND meeting_id = $2`, [clipId, meetingId]);
}
