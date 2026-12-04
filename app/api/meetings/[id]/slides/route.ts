import { ownedMeeting, type Ctx } from "@/lib/guard";
import { fail, limited } from "@/lib/http";
import { NotConfigured } from "@/lib/llm";
import { draftSlides } from "@/lib/slides";
import { getSegments } from "@/lib/store";

export const maxDuration = 60;

export async function POST(_: Request, ctx: Ctx) {
  const found = await ownedMeeting(ctx);
  if (!found) return fail(404, "Meeting not found.");
  if (limited(`slides:${found.me}`, 10, 10 * 60_000)) return fail(429, "Too many drafts. Try again shortly.");
  const segments = await getSegments(found.meeting.id);
  if (!segments.length) return fail(409, "Nothing has been transcribed yet.");
  try {
    return Response.json({ deck: await draftSlides(segments, found.meeting.speakerNames) });
  } catch (error) {
    if (error instanceof NotConfigured) return fail(503, error.message);
    console.error("slides failed:", error instanceof Error ? error.message : error);
    return fail(502, "Could not draft slides right now.");
  }
}
