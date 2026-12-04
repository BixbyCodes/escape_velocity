import { toMarkdown } from "@/lib/export";
import { ownedMeeting, type Ctx } from "@/lib/guard";
import { fail } from "@/lib/http";
import { getSegments } from "@/lib/store";

export async function GET(_: Request, ctx: Ctx) {
  const found = await ownedMeeting(ctx);
  if (!found) return fail(404, "Meeting not found.");
  const name = found.meeting.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "meeting";
  return new Response(toMarkdown(found.meeting, await getSegments(found.meeting.id)), {
    headers: { "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.md"` },
  });
}
