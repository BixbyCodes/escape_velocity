import { formatTime } from "@/lib/speakers";
import type { Notes, Segment } from "@/lib/types";

type Props = { notes: Notes; segments: Segment[]; onProof?: (ids: string[]) => void; onDone?: (actionId: string, done: boolean) => void; help?: (action: Notes["actions"][number]) => React.ReactNode };

export default function NotesBlock({ notes, segments, onProof, onDone, help }: Props) {
  const proof = (ids: string[]) => {
    const first = segments.find((s) => s.id === ids[0]);
    if (!first) return null;
    return (
      <a href={`#${first.id}`} className="proof" onClick={onProof && (() => onProof(ids))}>
        proof {formatTime(first.startMs)}
      </a>
    );
  };
  return (
    <section className="card">
      {notes.simulated && <p className="warn">Simulated notes: no AI service is connected.</p>}
      <h2>Summary</h2>
      <p>{notes.summary}</p>
      <h2>Decisions</h2>
      {notes.decisions.length ? (
        <ul>{notes.decisions.map((d, i) => <li key={i}>{d.text} {proof(d.segmentIds)}</li>)}</ul>
      ) : <p className="muted">None recorded.</p>}
      <h2>Action items</h2>
      {notes.actions.length ? (
        <ul>
          {notes.actions.map((a, i) => (
            <li key={i} className={a.done ? "done" : undefined}>
              {onDone ? (
                <input type="checkbox" aria-label={`Done: ${a.text}`} checked={Boolean(a.done)} onChange={(e) => onDone(a.id, e.target.checked)} />
              ) : a.done ? "✓ " : null}{" "}
              {a.text} <span className="tag">{a.owner ?? "Unassigned"}</span>
              {a.due && <span className="tag">Due {a.due}</span>} {proof(a.segmentIds)}
              {help?.(a)}
            </li>
          ))}
        </ul>
      ) : <p className="muted">None recorded.</p>}
    </section>
  );
}
