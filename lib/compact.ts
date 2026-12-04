import type { MeetingView, Segment } from "./types";

/** The lines that prove something: kept when an old transcript is cleaned up. */
export function evidenceIds(meeting: MeetingView, segments: Segment[], growthSegmentIds: string[]): Set<string> {
  const keep = new Set(growthSegmentIds);
  const n = meeting.notes;
  for (const item of [...(n?.decisions ?? []), ...(n?.actions ?? []), ...(n?.flags ?? [])]) item.segmentIds.forEach((id) => keep.add(id));
  for (const ms of meeting.highlights) {
    const line = segments.findLast((s) => s.startMs <= ms) ?? segments[0];
    if (line) keep.add(line.id);
  }
  return keep;
}
