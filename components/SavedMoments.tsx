"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import type { ClipInfo } from "@/lib/clips";
import { formatTime } from "@/lib/speakers";

/** Short audio the owner chose to keep. Never on the share link. */
export default function SavedMoments({ meetingId }: { meetingId: string }) {
  const [clips, setClips] = useState<ClipInfo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const url = `/api/meetings/${meetingId}/clips`;

  const load = () => api<{ clips: ClipInfo[] }>(url).then((r) => setClips(r.clips)).catch((e: Error) => setError(e.message));
  useEffect(() => void load(), [url]); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = async (id: string) => {
    if (!window.confirm("Delete this audio clip for good?")) return;
    try {
      await api(`${url}/${id}`, "DELETE");
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (!clips.length && !error) return null;
  return (
    <section className="card noprint">
      <h2>Saved moments</h2>
      <p className="muted">Only you can play these. A clip shows what was heard; it is not by itself legal proof.</p>
      {error && <p className="error">{error}</p>}
      {clips.map((c) => (
        <div key={c.id} className="slide">
          <p>
            <strong>{formatTime(c.startMs)}</strong> “{c.text}” <span className="muted">saved {new Date(c.createdAt).toLocaleString()}</span>
          </p>
          <div className="row">
            <audio controls preload="metadata" src={`${url}/${c.id}`} />
            <button className="danger" onClick={() => void remove(c.id)}>Delete clip</button>
          </div>
        </div>
      ))}
    </section>
  );
}
