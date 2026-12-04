import { owner } from "@/lib/http";
import { brief } from "@/lib/memory";

export async function GET() {
  const me = await owner();
  return Response.json(me ? await brief(me) : { focus: null, last: null, openActions: [] });
}
