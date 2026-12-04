import { ownedMeeting, type Ctx } from "@/lib/guard";
import { fail, limited } from "@/lib/http";
import { generateNotes, NotConfigured } from "@/lib/notes";
import { endMeeting, getSegments, saveNotes } from "@/lib/store";

export const maxDuration = 120;

export async function POST(_: Request, ctx: Ctx) {
  const found = await ownedMeeting(ctx);
  if (!found) return fail(404, "Meeting not found.");
  if (limited(`notes:${found.me}`, 10, 10 * 60_000)) return fail(429, "Too many requests. Try again in a few minutes.");
  const { meeting } = found;
  try {
    await endMeeting(meeting.id);
    const notes = await generateNotes(await getSegments(meeting.id), meeting.speakerNames);
    await saveNotes(meeting.id, notes);
    return Response.json({ notes });
  } catch (error) {
    if (error instanceof NotConfigured) return fail(503, error.message);
    console.error("notes failed:", error instanceof Error ? error.message : error);
    return fail(502, "Could not write the notes. Your transcript is saved; please try again.");
  }
}
