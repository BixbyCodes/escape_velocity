import { z } from "zod";
import { fail, limited, owner } from "@/lib/http";
import { addGrowth, listGrowth } from "@/lib/memory";

const Body = z.object({
  kind: z.enum(["strength", "improve"]),
  text: z.string().trim().min(1).max(500),
  meetingId: z.string().max(60).optional(),
  segmentId: z.string().max(40).optional(),
});

export async function GET() {
  const me = await owner();
  return Response.json({ points: me ? await listGrowth(me) : [] });
}

export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail(400, "Write the point first.");
  const me = (await owner(true))!;
  if (limited(`growth:${me}`, 100, 60 * 60_000)) return fail(429, "Too many points at once.");
  return Response.json({ id: await addGrowth(me, body.data) });
}
