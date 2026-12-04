import { z } from "zod";
import { ownedMeeting, type Ctx } from "@/lib/guard";
import { fail } from "@/lib/http";
import * as store from "@/lib/store";

const speakerKey = z.string().regex(/^(mic|tab):\d{1,2}$/);
const Patch = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  speakerNames: z.record(speakerKey, z.string().max(60)).optional(),
  line: z.object({ segmentId: z.string().max(40), speakerKey }).optional(),
  share: z.boolean().optional(),
  ended: z.literal(true).optional(),
  action: z.object({ id: z.string().max(20), done: z.boolean() }).optional(),
  flag: z.object({ id: z.string().max(20), answer: z.string().trim().max(300).optional(), dismissed: z.boolean().optional() }).optional(),
});

export async function GET(_: Request, ctx: Ctx) {
  const found = await ownedMeeting(ctx);
  if (!found) return fail(404, "Meeting not found.");
  return Response.json({ meeting: found.meeting, segments: await store.getSegments(found.meeting.id) });
}

export async function PATCH(req: Request, ctx: Ctx) {
  const found = await ownedMeeting(ctx);
  if (!found) return fail(404, "Meeting not found.");
  const body = Patch.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail(400, "Invalid change.");
  const { id } = found.meeting;
  const { title, speakerNames, line, share, ended, flag, action } = body.data;
  if (title) await store.setTitle(id, title);
  if (speakerNames) await store.setSpeakerNames(id, speakerNames);
  if (line) await store.setLineSpeaker(id, line.segmentId, line.speakerKey);
  if (share !== undefined) await store.setShared(id, share);
  if (ended) await store.endMeeting(id);
  if (action) await store.setActionDone(found.meeting, action.id, action.done);
  if (flag) {
    const { id: flagId, ...change } = flag;
    await store.decideFlag(found.meeting, flagId, change);
  }
  return Response.json({ meeting: await store.getOwned(found.me, id) });
}

export async function DELETE(_: Request, ctx: Ctx) {
  const found = await ownedMeeting(ctx);
  if (!found) return fail(404, "Meeting not found.");
  await store.deleteMeeting(found.meeting.id);
  return Response.json({ deleted: true });
}
