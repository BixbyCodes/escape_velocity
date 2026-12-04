"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";

type Item = { id: string; title: string; createdAt: number; match: string | null };

export default function MeetingList() {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Item[] | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      api<{ meetings: Item[] }>(`/api/meetings?q=${encodeURIComponent(query)}`)
        .then((r) => setItems(r.meetings))
        .catch(() => setItems([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  return (
    <section>
      <h2>Your meetings</h2>
      <input type="search" placeholder="Search words in your meetings" aria-label="Search your meetings" value={query} onChange={(e) => setQuery(e.target.value)} />
      {items?.length === 0 && <p className="muted">{query ? "No meeting matches." : "Nothing recorded yet. Saved meetings belong to this browser."}</p>}
      <ul className="list">
        {items?.map((m) => (
          <li key={m.id}>
            <a href={`/m/${m.id}`}>{m.title}</a>
            <span className="muted"> {new Date(m.createdAt).toLocaleDateString()}</span>
            {m.match && <div className="muted">“{m.match}”</div>}
          </li>
        ))}
      </ul>
    </section>
  );
}
