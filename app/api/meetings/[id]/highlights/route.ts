import { z } from "zod";
import { ownedMeeting, type Ctx } from "@/lib/guard";
import { fail } from "@/lib/http";
import { addHighlight } from "@/lib/store";

const Body = z.object({ atMs: z.number().int().min(0).max(6 * 3600_000) });

export async function POST(req: Request, ctx: Ctx) {
  const found = await ownedMeeting(ctx);
  if (!found) return fail(404, "Meeting not found.");
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail(400, "Invalid highlight.");
  await addHighlight(found.meeting.id, body.data.atMs);
  return Response.json({ saved: true });
}
