import { formatTime } from "@/lib/speakers";
import type { Flag, Segment } from "@/lib/types";

const TITLE = { changed: "Changed", conflict: "Conflict", unclear: "Unclear" } as const;

type Props = {
  flags: Flag[];
  segments: Segment[];
  labels: Record<string, string>;
  onDecide?: (id: string, change: { answer?: string; dismissed?: boolean }) => void;
};

export default function Flags({ flags, segments, labels, onDecide }: Props) {
  const visible = flags.filter((f) => !f.dismissed);
  if (!visible.length) return null;
  return (
    <section className="flags" aria-live="polite">
      <h2>Please confirm</h2>
      {visible.map((f) => (
        <div key={f.id} className={`flag${f.answer ? " answered" : ""}`}>
          <strong>⚠ {TITLE[f.kind]}: {f.question}</strong>
          <ul>
            {f.segmentIds.map((id) => {
              const s = segments.find((x) => x.id === id);
              return s ? (
                <li key={id}>
                  <a href={`#${id}`}>{formatTime(s.startMs)}</a> {labels[s.speakerKey]}: “{s.text}”
                </li>
              ) : null;
            })}
          </ul>
          {f.answer && <p className="ok">Confirmed: {f.answer}</p>}
          {onDecide && (
            <form
              className="row noprint"
              onSubmit={(e) => {
                e.preventDefault();
                const answer = new FormData(e.currentTarget).get("answer")?.toString().trim();
                if (answer) onDecide(f.id, { answer });
              }}
            >
              {!f.answer && <input name="answer" aria-label="What was meant" placeholder="What was meant? e.g. Tuesday" maxLength={300} />}
              {!f.answer && <button>Confirm</button>}
              <button type="button" onClick={() => onDecide(f.id, { dismissed: true })}>Not a problem</button>
            </form>
          )}
        </div>
      ))}
    </section>
  );
}
