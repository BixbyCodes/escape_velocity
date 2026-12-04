import { formatTime } from "@/lib/speakers";
import type { Segment } from "@/lib/types";

type Props = {
  segments: Segment[];
  labels: Record<string, string>;
  interim?: Segment[];
  highlighted?: string[];
  onReassign?: (segmentId: string, speakerKey: string) => void;
};

export default function Transcript({ segments, labels, interim = [], highlighted = [], onReassign }: Props) {
  const line = (s: Segment, pending: boolean) => (
    <li key={`${pending ? "p" : "f"}-${s.id}`} id={pending ? undefined : s.id} className={`line${pending ? " pending" : ""}${highlighted.includes(s.id) ? " hit" : ""}`}>
      <time>{formatTime(s.startMs)}</time>
      {onReassign ? (
        <select aria-label="Speaker for this line" value={s.speakerKey} onChange={(e) => onReassign(s.id, e.target.value)}>
          {Object.entries(labels).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
      ) : (
        <strong>{labels[s.speakerKey] ?? "Speaker"}</strong>
      )}
      <span>{s.text}</span>
    </li>
  );
  return (
    <ol className="transcript">
      {segments.map((s) => line(s, false))}
      {interim.map((s) => line(s, true))}
    </ol>
  );
}
