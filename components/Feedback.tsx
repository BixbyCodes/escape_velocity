"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { formatTime } from "@/lib/speakers";
import type { Kind, Segment } from "@/lib/types";

type Suggestion = { about: string; kind: Kind; text: string; segmentId: string; quote: string };

/** Feedback said in the meeting. The person decides what to keep. */
export default function Feedback({ meetingId, segments }: { meetingId: string; segments: Segment[] }) {
  const [list, setList] = useState<Suggestion[] | null>(null);
  const [simulated, setSimulated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const find = async () => {
    setBusy(true);
    setError(null);
    try {
      const reply = await api<{ suggestions: Suggestion[]; simulated: boolean }>(`/api/meetings/${meetingId}/feedback`, "POST");
      setList(reply.suggestions);
      setSimulated(reply.simulated);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const drop = (s: Suggestion) => setList((v) => v!.filter((x) => x !== s));

  const keep = async (s: Suggestion, text: string) => {
    try {
      await api("/api/growth", "POST", { kind: s.kind, text: text.trim() || s.text, meetingId, segmentId: s.segmentId });
      drop(s);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <section className="card noprint">
      <h2>Feedback for you</h2>
      <p className="muted">Only you can see what you keep. It is never part of the share link.</p>
      <button onClick={() => void find()} disabled={busy}>{busy ? "Looking…" : "Find feedback said in this meeting"}</button>
      {error && <p className="error">{error}</p>}
      {simulated && <p className="warn">Simulated suggestions: no AI service is connected.</p>}
      {list?.length === 0 && <p className="muted">Nothing left to review.</p>}
      {list?.map((s) => {
        const line = segments.find((x) => x.id === s.segmentId);
        return (
          <form
            key={`${s.segmentId}-${s.kind}`}
            className="suggestion"
            onSubmit={(e) => {
              e.preventDefault();
              void keep(s, String(new FormData(e.currentTarget).get("text")));
            }}
          >
            <span className="tag">{s.kind === "strength" ? "Strength" : "To work on"}</span> <span className="muted">for {s.about}</span>
            <input name="text" aria-label="Wording" defaultValue={s.text} maxLength={500} />
            <p className="quote">{line && `${formatTime(line.startMs)} `}“{s.quote}”</p>
            <div className="row">
              <button className="primary">This is about me, keep it</button>
              <button type="button" onClick={() => drop(s)}>Skip</button>
            </div>
          </form>
        );
      })}
    </section>
  );
}
