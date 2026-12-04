import { randomUUID } from "node:crypto";
import { evidenceIds } from "./compact";
import { db, type Row } from "./db";
import { speakerLabels } from "./speakers";
import { meetingStats } from "./stats";
import { getOwned, getSegments } from "./store";
import type { GrowthPoint, Kind } from "./types";

export const RETENTION_CHOICES = [0, 30, 90, 180, 365] as const;
export const DEFAULT_RETENTION = 180;

const toPoint = (r: Row): GrowthPoint => ({
  id: r.id as string,
  kind: r.kind as Kind,
  text: r.body as string,
  quote: (r.quote as string | null) ?? null,
  meetingId: (r.meeting_id as string | null) ?? null,
  segmentId: (r.segment_id as string | null) ?? null,
  createdAt: Number(r.created_at),
  focus: Boolean(r.focus),
  checkins: JSON.parse(r.checkins as string),
});

export async function listGrowth(owner: string): Promise<GrowthPoint[]> {
  const rows = await (await db())(`SELECT * FROM growth WHERE owner_hash = $1 ORDER BY created_at DESC LIMIT 500`, [owner]);
  return rows.map(toPoint);
}

/** A point typed by hand, or taken from a line of the owner's own meeting (the quote is read from the database). */
export async function addGrowth(owner: string, input: { kind: Kind; text: string; meetingId?: string; segmentId?: string }) {
  let quote: string | null = null;
  let meetingId: string | null = null;
  let segmentId: string | null = null;
  if (input.meetingId && (await getOwned(owner, input.meetingId))) {
    meetingId = input.meetingId;
    const line = (await getSegments(meetingId)).find((s) => s.id === input.segmentId);
    if (line) [segmentId, quote] = [line.id, line.text];
  }
  const id = randomUUID();
  await (await db())(
    `INSERT INTO growth (id, owner_hash, kind, body, quote, meeting_id, segment_id, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [id, owner, input.kind, input.text, quote, meetingId, segmentId, Date.now()],
  );
  return id;
}

export type GrowthChange = { text?: string; kind?: Kind; focus?: boolean; checkin?: "yes" | "partly" | "no" };

export async function updateGrowth(owner: string, id: string, change: GrowthChange): Promise<boolean> {
  const q = await db();
  const rows = await q(`SELECT * FROM growth WHERE id = $1 AND owner_hash = $2`, [id, owner]);
  if (!rows[0]) return false;
  const point = toPoint(rows[0]);
  if (change.focus) await q(`UPDATE growth SET focus = false WHERE owner_hash = $1`, [owner]); // one focus at a time
  const checkins = change.checkin ? [...point.checkins, { at: Date.now(), result: change.checkin }].slice(-100) : point.checkins;
  await q(`UPDATE growth SET body = $3, kind = $4, focus = $5, checkins = $6 WHERE id = $1 AND owner_hash = $2`, [
    id, owner, change.text ?? point.text, change.kind ?? point.kind, change.focus ?? point.focus, JSON.stringify(checkins),
  ]);
  return true;
}

export async function deleteGrowth(owner: string, id: string) {
  await (await db())(`DELETE FROM growth WHERE id = $1 AND owner_hash = $2`, [id, owner]);
}

/** What to look at before the next meeting. */
export async function brief(owner: string) {
  const q = await db();
  const focus = (await listGrowth(owner)).find((p) => p.focus) ?? null;
  const rows = await q(`SELECT id FROM meetings WHERE owner_hash = $1 AND notes IS NOT NULL ORDER BY created_at DESC LIMIT 10`, [owner]);
  const openActions: { meetingId: string; title: string; text: string; owner: string | null; due: string | null }[] = [];
  let last = null;
  for (const row of rows) {
    const meeting = (await getOwned(owner, row.id as string))!;
    for (const a of meeting.notes!.actions) {
      if (!a.done) openActions.push({ meetingId: meeting.id, title: meeting.title, text: a.text, owner: a.owner, due: a.due });
    }
    if (!last) {
      const segments = await getSegments(meeting.id);
      const stats = meetingStats(meeting, segments);
      last = {
        id: meeting.id,
        title: meeting.title,
        createdAt: meeting.createdAt,
        summary: meeting.notes!.summary,
        stats: meeting.compactedAt ? { ...stats, speakers: [] } : stats,
        toConfirm: (meeting.notes!.flags ?? []).filter((f) => !f.answer && !f.dismissed).map((f) => f.question),
      };
    }
  }
  return { focus, last, openActions: openActions.slice(0, 15) };
}

export async function getRetention(owner: string): Promise<number> {
  const rows = await (await db())(`SELECT retention_days FROM owners WHERE owner_hash = $1`, [owner]);
  return rows[0] ? Number(rows[0].retention_days) : DEFAULT_RETENTION;
}

export async function setRetention(owner: string, days: number) {
  await (await db())(
    `INSERT INTO owners (owner_hash, retention_days) VALUES ($1,$2) ON CONFLICT (owner_hash) DO UPDATE SET retention_days = $2`,
    [owner, days],
  );
}

/** After the chosen age, keep the notes and the lines that prove them; delete the rest of the transcript. */
export async function compact(owner: string, now = Date.now()): Promise<number> {
  const days = await getRetention(owner);
  if (!days) return 0;
  const q = await db();
  const rows = await q(
    `SELECT id FROM meetings WHERE owner_hash = $1 AND compacted_at IS NULL AND notes IS NOT NULL AND created_at < $2 LIMIT 20`,
    [owner, now - days * 86_400_000],
  );
  for (const row of rows) {
    const id = row.id as string;
    const meeting = (await getOwned(owner, id))!;
    const segments = await getSegments(id);
    const growth = await q(`SELECT segment_id FROM growth WHERE meeting_id = $1 AND segment_id IS NOT NULL`, [id]);
    const keep = evidenceIds(meeting, segments, growth.map((g) => g.segment_id as string));
    // Fix speaker names first, so "Speaker 2" does not become "Speaker 1" when lines go.
    await q(`UPDATE meetings SET speaker_names = $2, compacted_at = $3 WHERE id = $1`, [
      id, JSON.stringify(speakerLabels(segments, meeting.speakerNames)), now,
    ]);
    for (const s of segments) if (!keep.has(s.id)) await q(`DELETE FROM segments WHERE meeting_id = $1 AND id = $2`, [id, s.id]);
  }
  return rows.length;
}

export async function deleteEverything(owner: string) {
  const q = await db();
  await q(`DELETE FROM growth WHERE owner_hash = $1`, [owner]);
  await q(`DELETE FROM meetings WHERE owner_hash = $1`, [owner]);
  await q(`DELETE FROM owners WHERE owner_hash = $1`, [owner]);
}
