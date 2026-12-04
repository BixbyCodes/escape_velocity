import { z } from "zod";
import { addClip, listClips, MAX_CLIP_BYTES, MAX_CLIP_MS } from "@/lib/clips";
import { ownedMeeting, type Ctx } from "@/lib/guard";
import { fail, limited } from "@/lib/http";

const Body = z
  .object({
    startMs: z.number().int().min(0).max(6 * 3600_000),
    endMs: z.number().int().min(0).max(6 * 3600_000),
    text: z.string().max(1000),
    audio: z.string().max(Math.ceil(MAX_CLIP_BYTES / 3) * 4),
  })
  .refine((c) => c.endMs > c.startMs && c.endMs - c.startMs <= MAX_CLIP_MS + 100);

export async function GET(_: Request, ctx: Ctx) {
  const found = await ownedMeeting(ctx);
  if (!found) return fail(404, "Meeting not found.");
  return Response.json({ clips: await listClips(found.meeting.id) });
}

export async function POST(req: Request, ctx: Ctx) {
  const found = await ownedMeeting(ctx);
  if (!found) return fail(404, "Meeting not found.");
  if (!found.meeting.allowClips) return fail(403, "Audio clips were not allowed for this meeting.");
  if (limited(`clips:${found.me}`, 40, 10 * 60_000)) return fail(429, "Too many clips. Try again shortly.");
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success || Buffer.from(body.data.audio.slice(0, 8), "base64").toString("latin1", 0, 4) !== "RIFF") return fail(400, "Invalid clip.");
  const id = await addClip(found.meeting.id, body.data);
  return id ? Response.json({ id }) : fail(409, "This meeting already has the most clips allowed.");
}
