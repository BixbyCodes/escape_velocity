import { z } from "zod";
import { fail, limited, owner } from "@/lib/http";
import { listGrowth } from "@/lib/memory";
import { meetingMessage, send, SendError } from "@/lib/send";
import { getOwned } from "@/lib/store";

const To = z.discriminatedUnion("target", [
  z.object({ target: z.literal("discord"), url: z.string().max(300) }),
  z.object({ target: z.literal("telegram"), token: z.string().max(100), chatId: z.string().max(60) }),
  z.object({ target: z.literal("webhook"), url: z.string().max(1000) }),
]);
const Body = z.object({ to: To, meetingId: z.string().max(60).optional(), what: z.enum(["meeting", "focus", "test"]) });

/** Messages are built here from the caller's own data; callers cannot send free text. */
export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail(400, "Invalid request.");
  const me = await owner(true);
  if (limited(`send:${me}`, 30, 10 * 60_000)) return fail(429, "Too many messages. Try again shortly.");
  const { to, what, meetingId } = body.data;
  let text = "Vinxa is connected. Notes and reminders will arrive here.";
  let data: unknown = { test: true };

  if (what === "meeting") {
    const meeting = meetingId ? await getOwned(me!, meetingId) : null;
    if (!meeting?.notes) return fail(404, "Write the notes first.");
    const origin = process.env.APP_URL || new URL(req.url).origin;
    text = meetingMessage(meeting, meeting.shareId ? `${origin}/s/${meeting.shareId}` : null);
    data = { meeting: meeting.title, actions: meeting.notes.actions.map(({ text, owner, due, done }) => ({ text, owner, due, done: Boolean(done) })) };
  } else if (what === "focus") {
    const focus = (await listGrowth(me!)).find((p) => p.focus);
    if (!focus) return fail(404, "Choose a focus first.");
    text = `🎯 Your focus: ${focus.text}`;
    data = { focus: focus.text };
  }

  try {
    await send(to, text, data);
    return Response.json({ sent: true });
  } catch (error) {
    if (error instanceof SendError) return fail(502, error.message);
    throw error;
  }
}
