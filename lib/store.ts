import { randomBytes, randomUUID } from "node:crypto";
import { db, type Row } from "./db";
import type { Meeting, MeetingView, Notes, Segment, Source } from "./types";

const toMeeting = (r: Row): Meeting => ({
  id: r.id as string,
  title: r.title as string,
  createdAt: Number(r.created_at),
  endedAt: r.ended_at == null ? null : Number(r.ended_at),
  shareId: (r.share_id as string | null) ?? null,
  speakerNames: JSON.parse(r.speaker_names as string),
  notes: r.notes ? (JSON.parse(r.notes as string) as Notes) : null,
});

export async function createMeeting(owner: string, title: string): Promise<string> {
  const q = await db();
  const id = randomUUID();
  const now = Date.now();
  await q(`INSERT INTO meetings (id, owner_hash, title, created_at, consent_at) VALUES ($1,$2,$3,$4,$5)`, [id, owner, title, now, now]);
  return id;
}

/** Returns the meeting only if this owner created it. Call before any write. */
export async function getOwned(owner: string, id: string): Promise<Meeting | null> {
  const q = await db();
  const rows = await q(`SELECT * FROM meetings WHERE id = $1 AND owner_hash = $2`, [id, owner]);
  return rows[0] ? toMeeting(rows[0]) : null;
}

export async function getSegments(meetingId: string): Promise<Segment[]> {
  const q = await db();
  const rows = await q(`SELECT * FROM segments WHERE meeting_id = $1 ORDER BY start_ms, id`, [meetingId]);
  return rows.map((r) => ({
    id: r.id as string,
    source: r.source as Source,
    speakerKey: r.speaker_key as string,
    startMs: Number(r.start_ms),
    endMs: Number(r.end_ms),
    text: r.body as string,
  }));
}

/** Safe to repeat: a retried batch updates the same lines instead of duplicating them. */
export async function saveSegments(meetingId: string, segments: Segment[]): Promise<void> {
  const q = await db();
  for (const s of segments) {
    await q(
      `INSERT INTO segments (meeting_id, id, source, speaker_key, start_ms, end_ms, body) VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (meeting_id, id) DO UPDATE SET end_ms = EXCLUDED.end_ms, body = EXCLUDED.body`,
      [meetingId, s.id, s.source, s.speakerKey, s.startMs, s.endMs, s.text],
    );
  }
}

export async function setTitle(id: string, title: string) {
  await (await db())(`UPDATE meetings SET title = $2 WHERE id = $1`, [id, title]);
}

export async function setSpeakerNames(id: string, names: Record<string, string>) {
  await (await db())(`UPDATE meetings SET speaker_names = $2 WHERE id = $1`, [id, JSON.stringify(names)]);
}

export async function setLineSpeaker(meetingId: string, segmentId: string, speakerKey: string) {
  await (await db())(`UPDATE segments SET speaker_key = $3 WHERE meeting_id = $1 AND id = $2`, [meetingId, segmentId, speakerKey]);
}

export async function endMeeting(id: string) {
  await (await db())(`UPDATE meetings SET ended_at = COALESCE(ended_at, $2) WHERE id = $1`, [id, Date.now()]);
}

export async function saveNotes(id: string, notes: Notes) {
  const words = [notes.summary, ...notes.decisions.map((d) => d.text), ...notes.actions.flatMap((a) => [a.text, a.owner ?? ""])];
  await (await db())(`UPDATE meetings SET notes = $2, notes_text = $3 WHERE id = $1`, [id, JSON.stringify(notes), words.join("\n")]);
}

/** Turning sharing off discards the link for good; turning it on again makes a new one. */
export async function setShared(id: string, shared: boolean): Promise<string | null> {
  const q = await db();
  if (!shared) {
    await q(`UPDATE meetings SET share_id = NULL WHERE id = $1`, [id]);
    return null;
  }
  const rows = await q(`UPDATE meetings SET share_id = COALESCE(share_id, $2) WHERE id = $1 RETURNING share_id`, [
    id,
    randomBytes(24).toString("base64url"),
  ]);
  return (rows[0]?.share_id as string) ?? null;
}

/** What a share-link viewer may see: no ids, no owner data. */
export async function getShared(shareId: string): Promise<{ meeting: MeetingView; segments: Segment[] } | null> {
  const q = await db();
  const rows = await q(`SELECT * FROM meetings WHERE share_id = $1`, [shareId]);
  if (!rows[0]) return null;
  const { id, title, createdAt, endedAt, speakerNames, notes } = toMeeting(rows[0]);
  return { meeting: { title, createdAt, endedAt, speakerNames, notes }, segments: await getSegments(id) };
}

export async function listMeetings(owner: string, search: string) {
  const q = await db();
  const term = search.trim();
  const like = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await q(
    `SELECT m.id, m.title, m.created_at,
       (SELECT s.body FROM segments s WHERE s.meeting_id = m.id AND s.body ILIKE $2 ORDER BY s.start_ms LIMIT 1) AS match
     FROM meetings m
     WHERE m.owner_hash = $1 AND ($3 = '' OR m.title ILIKE $2 OR m.notes_text ILIKE $2
       OR EXISTS (SELECT 1 FROM segments s WHERE s.meeting_id = m.id AND s.body ILIKE $2))
     ORDER BY m.created_at DESC LIMIT 100`,
    [owner, like, term],
  );
  return rows.map((r) => ({
    id: r.id as string,
    title: r.title as string,
    createdAt: Number(r.created_at),
    match: term ? ((r.match as string | null) ?? null) : null,
  }));
}

/** Permanent: lines are removed with the meeting, and any share link stops working. */
export async function deleteMeeting(id: string) {
  const q = await db();
  await q(`DELETE FROM meetings WHERE id = $1`, [id]);
}
