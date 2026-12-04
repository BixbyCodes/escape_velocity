import { z } from "zod";
import type { Ctx } from "@/lib/guard";
import { fail, owner } from "@/lib/http";
import { deleteGrowth, updateGrowth } from "@/lib/memory";

const Patch = z.object({
  text: z.string().trim().min(1).max(500).optional(),
  kind: z.enum(["strength", "improve"]).optional(),
  focus: z.boolean().optional(),
  checkin: z.enum(["yes", "partly", "no"]).optional(),
});

export async function PATCH(req: Request, ctx: Ctx) {
  const me = await owner();
  const body = Patch.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail(400, "Invalid change.");
  if (!me || !(await updateGrowth(me, (await ctx.params).id, body.data))) return fail(404, "Point not found.");
  return Response.json({ saved: true });
}

export async function DELETE(_: Request, ctx: Ctx) {
  const me = await owner();
  if (me) await deleteGrowth(me, (await ctx.params).id);
  return Response.json({ deleted: true });
}
