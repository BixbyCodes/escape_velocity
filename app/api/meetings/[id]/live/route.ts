import { ownedMeeting, type Ctx } from "@/lib/guard";
import { fail, limited } from "@/lib/http";
import { NotConfigured } from "@/lib/llm";
import { toNotes } from "@/lib/notes";
import { refreshDraft } from "@/lib/refresh";

export const maxDuration = 60;

/** Notes so far, while the meeting is still running. */
export async function POST(_: Request, ctx: Ctx) {
  const found = await ownedMeeting(ctx);
  if (!found) return fail(404, "Meeting not found.");
  if (found.meeting.endedAt) return fail(409, "This recording has ended.");
  if (limited(`live:${found.me}`, 90, 30 * 60_000)) return fail(429, "Live notes are paused for a while.");
  try {
    return Response.json({ notes: toNotes(await refreshDraft(found.meeting)) });
  } catch (error) {
    if (error instanceof NotConfigured) return fail(503, error.message);
    console.error("live notes failed:", error instanceof Error ? error.message : error);
    return fail(502, "Live notes are not available right now.");
  }
}
