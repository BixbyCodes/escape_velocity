import { owner } from "./http";
import { getOwned } from "./store";

export type Ctx = { params: Promise<{ id: string }> };

/** The meeting for this request, only if the caller owns it. */
export async function ownedMeeting(ctx: Ctx) {
  const me = await owner();
  if (!me) return null;
  const meeting = await getOwned(me, (await ctx.params).id);
  return meeting ? { me, meeting } : null;
}
