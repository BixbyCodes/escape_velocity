"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";

type Reply = { answer: string; simulated?: boolean; sources: { meetingId: string; title: string; segmentId: string | null; text: string }[] };

export default function Ask() {
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState<Reply | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setReply(null);
    try {
      setReply(await api<Reply>("/api/ask", "POST", { question }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section>
      <h2>Ask your past meetings</h2>
      <form className="row" onSubmit={ask}>
        <input className="grow" aria-label="Question about past meetings" placeholder="What did we decide on pricing?" value={question} onChange={(e) => setQuestion(e.target.value)} />
        <button disabled={busy || question.trim().length < 3}>{busy ? "Looking…" : "Ask"}</button>
      </form>
      {error && <p className="error">{error}</p>}
      {reply && (
        <div className="card">
          {reply.simulated && <p className="warn">Simulated answer: no AI service is connected.</p>}
          <p>{reply.answer}</p>
          <ul>
            {reply.sources.map((s, i) => (
              <li key={i}>
                <a href={`/m/${s.meetingId}${s.segmentId ? `#${s.segmentId}` : ""}`}>{s.title}</a> <span className="muted">{s.text.slice(0, 160)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
