import { formatTime } from "@/lib/speakers";
import type { Segment } from "@/lib/types";

export default function Highlights({ at, segments, onJump }: { at: number[]; segments: Segment[]; onJump?: (segmentId: string) => void }) {
  if (!at.length) return null;
  return (
    <section className="card">
      <h2>Highlights</h2>
      <ul>
        {at.map((ms) => {
          // The line being said when the button was pressed.
          const line = segments.findLast((s) => s.startMs <= ms) ?? segments[0];
          return (
            <li key={ms}>
              {line ? (
                <a href={`#${line.id}`} onClick={onJump && (() => onJump(line.id))}>★ {formatTime(ms)} “{line.text}”</a>
              ) : (
                <span>★ {formatTime(ms)}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
