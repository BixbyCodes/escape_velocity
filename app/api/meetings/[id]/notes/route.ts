import { ownedMeeting, type Ctx } from "@/lib/guard";
import { fail, limited } from "@/lib/http";
import { NotConfigured } from "@/lib/llm";
import { toNotes } from "@/lib/notes";
import { refreshDraft } from "@/lib/refresh";
import { endMeeting, saveNotes } from "@/lib/store";

export const maxDuration = 120;

/** Final notes. Only the lines not covered during the meeting are read, unless `rebuild` is asked. */
export async function POST(req: Request, ctx: Ctx) {
  const found = await ownedMeeting(ctx);
  if (!found) return fail(404, "Meeting not found.");
  if (limited(`notes:${found.me}`, 20, 10 * 60_000)) return fail(429, "Too many requests. Try again in a few minutes.");
  const rebuild = new URL(req.url).searchParams.has("rebuild");
  if (rebuild && found.meeting.compactedAt) return fail(409, "Only the key lines of this old meeting are kept, so notes cannot be rewritten.");
  try {
    await endMeeting(found.meeting.id);
    const notes = toNotes(await refreshDraft(found.meeting, rebuild));
    await saveNotes(found.meeting.id, notes);
    return Response.json({ notes });
  } catch (error) {
    if (error instanceof NotConfigured) return fail(503, error.message);
    console.error("notes failed:", error instanceof Error ? error.message : error);
    return fail(502, "Could not write the notes. Your transcript is saved; please try again.");
  }
}
