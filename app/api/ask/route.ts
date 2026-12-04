import { z } from "zod";
import { askPast } from "@/lib/ask";
import { fail, limited, owner } from "@/lib/http";
import { NotConfigured } from "@/lib/llm";

export const maxDuration = 60;
const Body = z.object({ question: z.string().trim().min(3).max(300) });

export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail(400, "Ask a longer question.");
  const me = await owner();
  if (!me) return Response.json({ answer: "There are no saved meetings to answer from yet.", sources: [] });
  if (limited(`ask:${me}`, 20, 10 * 60_000)) return fail(429, "Too many questions. Try again shortly.");
  try {
    return Response.json(await askPast(me, body.data.question));
  } catch (error) {
    if (error instanceof NotConfigured) return fail(503, error.message);
    console.error("ask failed:", error instanceof Error ? error.message : error);
    return fail(502, "Could not answer right now.");
  }
}
