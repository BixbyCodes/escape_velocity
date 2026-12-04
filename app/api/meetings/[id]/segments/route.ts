import { z } from "zod";
import { ownedMeeting, type Ctx } from "@/lib/guard";
import { fail } from "@/lib/http";
import { saveSegments } from "@/lib/store";

const Body = z.object({
  segments: z
    .array(
      z.object({
        id: z.string().max(40),
        source: z.enum(["mic", "tab"]),
        speakerKey: z.string().regex(/^(mic|tab):\d{1,2}$/),
        startMs: z.number().int().min(0).max(6 * 3600_000),
        endMs: z.number().int().min(0).max(6 * 3600_000),
        text: z.string().min(1).max(4000),
      }),
    )
    .max(200),
});

export async function POST(req: Request, ctx: Ctx) {
  const found = await ownedMeeting(ctx);
  if (!found) return fail(404, "Meeting not found.");
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail(400, "Invalid transcript lines.");
  await saveSegments(found.meeting.id, body.data.segments);
  return Response.json({ saved: body.data.segments.length });
}
