import type { Segment } from "./types";

/** "Speaker 1", "Speaker 2"... in order of first appearance, unless renamed. */
export function speakerLabels(segments: Segment[], names: Record<string, string>): Record<string, string> {
  const labels: Record<string, string> = {};
  let next = 1;
  for (const s of [...segments].sort((a, b) => a.startMs - b.startMs)) {
    if (labels[s.speakerKey]) continue;
    labels[s.speakerKey] = names[s.speakerKey]?.trim() || `Speaker ${next}`;
    next++;
  }
  return labels;
}

export function formatTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${String(m).padStart(2, "0")}:${s}`;
}
