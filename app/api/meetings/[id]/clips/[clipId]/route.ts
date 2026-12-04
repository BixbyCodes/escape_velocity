import { clipAudio, deleteClip } from "@/lib/clips";
import { ownedMeeting } from "@/lib/guard";
import { fail } from "@/lib/http";

type Ctx = { params: Promise<{ id: string; clipId: string }> };

export async function GET(_: Request, ctx: Ctx) {
  const found = await ownedMeeting(ctx);
  const audio = found && (await clipAudio(found.meeting.id, (await ctx.params).clipId));
  if (!audio) return fail(404, "Clip not found.");
  return new Response(new Uint8Array(audio), { headers: { "Content-Type": "audio/wav", "Cache-Control": "private, no-store" } });
}

export async function DELETE(_: Request, ctx: Ctx) {
  const found = await ownedMeeting(ctx);
  if (!found) return fail(404, "Meeting not found.");
  await deleteClip(found.meeting.id, (await ctx.params).clipId);
  return Response.json({ deleted: true });
}
