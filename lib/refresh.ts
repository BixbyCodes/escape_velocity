import { advance, emptyDraft, keepDecisions, keepDone } from "./notes";
import { getDraft, getSegments, saveDraft } from "./store";
import type { Draft, Meeting } from "./types";

/** Bring a meeting's draft notes up to date. Retries once if another request saved first. */
export async function refreshDraft(meeting: Meeting, rebuild = false): Promise<Draft> {
  for (let attempt = 0; ; attempt++) {
    const { draft, version } = await getDraft(meeting.id);
    const segments = await getSegments(meeting.id);
    const base = rebuild || !draft ? emptyDraft() : draft;
    const next = await advance(base, segments, meeting.speakerNames);
    if (rebuild && draft) {
      next.flags = keepDecisions(next.flags, draft.flags);
      next.actions = keepDone(next.actions, draft.actions);
    }
    if (next === draft) return draft;
    // Without permission, next-step drafts are never kept, whatever the model returned.
    if (!meeting.allowHelp) next.actions = next.actions.map(({ help: _unused, ...a }) => a);
    if (!segments.length) next.summary = "Nothing was transcribed in this recording.";
    if (await saveDraft(meeting.id, next, version)) return next;
    if (attempt) return (await getDraft(meeting.id)).draft ?? next;
    rebuild = false;
  }
}
