import { speakerLabels } from "./speakers";
import type { MeetingView, Segment } from "./types";

/** Facts about how a meeting went. No judgement of people. */
export function meetingStats(meeting: MeetingView, segments: Segment[]) {
  const labels = speakerLabels(segments, meeting.speakerNames);
  const time = new Map<string, number>();
  for (const s of segments) time.set(s.speakerKey, (time.get(s.speakerKey) ?? 0) + (s.endMs - s.startMs));
  const total = [...time.values()].reduce((a, b) => a + b, 0);
  return {
    durationMs: segments.reduce((max, s) => Math.max(max, s.endMs), 0),
    speakers: [...time].map(([key, ms]) => ({ label: labels[key], share: total ? Math.round((ms / total) * 100) : 0 })).sort((a, b) => b.share - a.share),
    decisions: meeting.notes?.decisions.length ?? 0,
    openActions: meeting.notes?.actions.filter((a) => !a.done).length ?? 0,
    toConfirm: meeting.notes?.flags?.filter((f) => !f.answer && !f.dismissed).length ?? 0,
  };
}
