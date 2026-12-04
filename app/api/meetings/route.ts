import { z } from "zod";
import { clientIp, fail, limited, owner } from "@/lib/http";
import { compact } from "@/lib/memory";
import { createMeeting, listMeetings } from "@/lib/store";

const Body = z.object({ consent: z.literal(true), allowHelp: z.boolean().optional(), allowClips: z.boolean().optional(), title: z.string().trim().max(120).optional() });

export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail(400, "Consent is required before recording.");
  if (limited(`create:${clientIp(req)}`, 60, 60 * 60_000)) return fail(429, "Too many recordings. Try again later.");
  const me = (await owner(true))!;
  const title = body.data.title || `Meeting ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`;
  return Response.json({ id: await createMeeting(me, title, body.data.allowHelp, body.data.allowClips) });
}

export async function GET(req: Request) {
  const me = await owner();
  if (!me) return Response.json({ meetings: [] });
  // Old transcripts are cleaned up when their owner visits, at most hourly.
  if (!limited(`compact:${me}`, 1, 60 * 60_000)) await compact(me);
  const q = new URL(req.url).searchParams.get("q")?.slice(0, 100) ?? "";
  return Response.json({ meetings: await listMeetings(me, q) });
}
