import { suggestFeedback } from "@/lib/feedback";
import { ownedMeeting, type Ctx } from "@/lib/guard";
import { fail, limited } from "@/lib/http";
import { NotConfigured } from "@/lib/llm";
import { getSegments } from "@/lib/store";

export const maxDuration = 60;

/** Suggestions only. Nothing is saved until the person accepts a point. */
export async function POST(_: Request, ctx: Ctx) {
  const found = await ownedMeeting(ctx);
  if (!found) return fail(404, "Meeting not found.");
  if (limited(`feedback:${found.me}`, 20, 10 * 60_000)) return fail(429, "Too many requests. Try again shortly.");
  try {
    return Response.json(await suggestFeedback(await getSegments(found.meeting.id), found.meeting.speakerNames));
  } catch (error) {
    if (error instanceof NotConfigured) return fail(503, error.message);
    console.error("feedback failed:", error instanceof Error ? error.message : error);
    return fail(502, "Could not look for feedback right now.");
  }
}
