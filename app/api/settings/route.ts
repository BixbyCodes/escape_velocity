import { z } from "zod";
import { fail, owner } from "@/lib/http";
import { DEFAULT_RETENTION, deleteEverything, getRetention, RETENTION_CHOICES, setRetention } from "@/lib/memory";

const Body = z.object({ retentionDays: z.number().refine((n) => (RETENTION_CHOICES as readonly number[]).includes(n)) });

export async function GET() {
  const me = await owner();
  return Response.json({ retentionDays: me ? await getRetention(me) : DEFAULT_RETENTION });
}

export async function PUT(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail(400, "Invalid setting.");
  await setRetention((await owner(true))!, body.data.retentionDays);
  return Response.json({ saved: true });
}

export async function DELETE() {
  const me = await owner();
  if (me) await deleteEverything(me);
  return Response.json({ deleted: true });
}
