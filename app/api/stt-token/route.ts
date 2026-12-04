import { z } from "zod";
import { fail, limited, owner } from "@/lib/http";
import { getOwned } from "@/lib/store";

const Body = z.object({ meetingId: z.string().max(60) });
const MAX_MEETING_MS = 2 * 60 * 60_000;

/** The browser gets a short-lived token. The real key never leaves the server. */
export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  const me = await owner();
  const meeting = body.success && me ? await getOwned(me, body.data.meetingId) : null;
  if (!meeting) return fail(404, "Meeting not found.");
  if (meeting.endedAt || Date.now() - meeting.createdAt > MAX_MEETING_MS) return fail(403, "This recording has ended.");
  if (limited(`token:${me}`, 60, 10 * 60_000)) return fail(429, "Too many reconnects. Try again shortly.");

  if (process.env.STT_PROVIDER === "mock") return Response.json({ provider: "mock" });
  const key = process.env.DEEPGRAM_API_KEY;
  if (!key) return fail(503, "Speech-to-text is not configured (DEEPGRAM_API_KEY).");

  const res = await fetch("https://api.deepgram.com/v1/auth/grant", {
    method: "POST",
    headers: { Authorization: `Token ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ ttl_seconds: 60 }),
  });
  if (!res.ok) {
    console.error("token grant failed:", res.status);
    return fail(502, "The speech service refused the connection.");
  }
  const { access_token } = (await res.json()) as { access_token: string };
  return Response.json({ provider: "deepgram", token: access_token });
}
