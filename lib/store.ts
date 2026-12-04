import { randomBytes, randomUUID } from "node:crypto";
import { db, type Row } from "./db";
import type { Draft, Flag, Meeting, MeetingView, Notes, Segment, Source } from "./types";

const toMeeting = (r: Row): Meeting => ({
  id: r.id as string,
  title: r.title as string,
  createdAt: Number(r.created_at),
  endedAt: r.ended_at == null ? null : Number(r.ended_at),
  shareId: (r.share_id as string | null) ?? null,
  compactedAt: r.compacted_at == null ? null : Number(r.compacted_at),
  allowHelp: Boolean(r.allow_help),
  allowClips: Boolean(r.allow_clips),
  speakerNames: JSON.parse(r.speaker_names as string),
  notes: r.notes ? (JSON.parse(r.notes as string) as Notes) : null,
  highlights: JSON.parse(r.highlights as string) as number[],
});

export async function createMeeting(owner: string, title: string, allowHelp = false, allowClips = false): Promise<string> {
  const q = await db();
  const id = randomUUID();
  const now = Date.now();
  await q(`INSERT INTO meetings (id, owner_hash, title, created_at, consent_at, allow_help, allow_clips) VALUES ($1,$2,$3,$4,$5,$6,$7)`, [id, owner, title, now, now, allowHelp, allowClips]);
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
  const words = [notes.summary, ...notes.decisions.map((d) => d.text), ...notes.actions.flatMap((a) => [a.text, a.owner ?? ""]), ...notes.flags.map((f) => f.answer ?? "")];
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
  const { id, title, createdAt, endedAt, speakerNames, notes, highlights } = toMeeting(rows[0]);
  const visible = notes && {
    ...notes,
    actions: notes.actions.map(({ help: _private, ...a }) => a),
    flags: (notes.flags ?? []).filter((f) => !f.dismissed),
  };
  return { meeting: { title, createdAt, endedAt, speakerNames, notes: visible, highlights }, segments: await getSegments(id) };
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

export async function getDraft(id: string): Promise<{ draft: Draft | null; version: number }> {
  const rows = await (await db())(`SELECT draft, draft_version FROM meetings WHERE id = $1`, [id]);
  const row = rows[0];
  return { draft: row?.draft ? (JSON.parse(row.draft as string) as Draft) : null, version: Number(row?.draft_version ?? 0) };
}

/** False if another request saved a newer draft first. */
export async function saveDraft(id: string, draft: Draft, version: number): Promise<boolean> {
  const rows = await (await db())(
    `UPDATE meetings SET draft = $2, draft_version = draft_version + 1 WHERE id = $1 AND draft_version = $3 RETURNING id`,
    [id, JSON.stringify(draft), version],
  );
  return rows.length > 0;
}

/** A person's answer to a flag, kept in both the draft and the final notes. */
export async function decideFlag(meeting: Meeting, flagId: string, change: Partial<Pick<Flag, "answer" | "dismissed">>) {
  const apply = <T extends Notes>(notes: T): T => ({ ...notes, flags: notes.flags.map((f) => (f.id === flagId ? { ...f, ...change } : f)) });
  const { draft, version } = await getDraft(meeting.id);
  if (draft) await saveDraft(meeting.id, apply(draft), version);
  if (meeting.notes) await saveNotes(meeting.id, apply(meeting.notes));
}

export async function addHighlight(id: string, atMs: number) {
  const q = await db();
  const rows = await q(`SELECT highlights FROM meetings WHERE id = $1`, [id]);
  const list = [...new Set([...(JSON.parse((rows[0]?.highlights as string) ?? "[]") as number[]), atMs])].sort((a, b) => a - b).slice(0, 200);
  await q(`UPDATE meetings SET highlights = $2 WHERE id = $1`, [id, JSON.stringify(list)]);
}

export async function setActionDone(meeting: Meeting, actionId: string, done: boolean) {
  const apply = <T extends Notes>(notes: T): T => ({ ...notes, actions: notes.actions.map((a) => (a.id === actionId ? { ...a, done } : a)) });
  const { draft, version } = await getDraft(meeting.id);
  if (draft) await saveDraft(meeting.id, apply(draft), version);
  if (meeting.notes) await saveNotes(meeting.id, apply(meeting.notes));
}
