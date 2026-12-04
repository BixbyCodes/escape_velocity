"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, useRef, useState } from "react";
import Flags from "@/components/Flags";
import Highlights from "@/components/Highlights";
import NotesBlock from "@/components/Notes";
import Transcript from "@/components/Transcript";
import { api } from "@/lib/client/api";
import { speakerLabels } from "@/lib/speakers";
import type { Meeting, Notes, Segment } from "@/lib/types";

export default function MeetingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [writing, setWriting] = useState(false);
  const [readyIn, setReadyIn] = useState<number | null>(null);
  const [highlighted, setHighlighted] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const started = useRef(false);
  const url = `/api/meetings/${id}`;

  const load = async () => {
    const data = await api<{ meeting: Meeting; segments: Segment[] }>(url);
    setMeeting(data.meeting);
    setSegments(data.segments);
  };

  const write = async (rebuild = false) => {
    setWriting(true);
    setError(null);
    const from = Date.now();
    try {
      const { notes } = await api<{ notes: Notes }>(`${url}/notes${rebuild ? "?rebuild" : ""}`, "POST");
      setMeeting((m) => (m ? { ...m, notes } : m));
      setReadyIn((Date.now() - from) / 1000);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setWriting(false);
    }
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    load()
      .then(() => {
        if (new URLSearchParams(window.location.search).has("generate")) {
          window.history.replaceState(null, "", window.location.pathname);
          return write();
        }
      })
      .catch((e: Error) => setError(e.message));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const patch = async (change: object) => {
    try {
      const { meeting } = await api<{ meeting: Meeting }>(url, "PATCH", change);
      setMeeting(meeting);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const remove = async () => {
    if (!window.confirm("Delete this meeting, its transcript, notes and share link? This cannot be undone.")) return;
    try {
      await api(url, "DELETE");
      router.push("/");
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (!meeting) return error ? <p className="error">{error}</p> : <p>Loading…</p>;
  const labels = speakerLabels(segments, meeting.speakerNames);
  const link = meeting.shareId ? `${window.location.origin}/s/${meeting.shareId}` : null;

  return (
    <>
      <input className="title" aria-label="Meeting title" defaultValue={meeting.title} onBlur={(e) => e.target.value.trim() && void patch({ title: e.target.value.trim() })} />
      <div className="row noprint">
        {link ? (
          <button onClick={() => void patch({ share: false })}>Turn off sharing</button>
        ) : (
          <button className="primary" onClick={() => void patch({ share: true })}>Create share link</button>
        )}
        <a className="button" href={`${url}/export`}>Download Markdown</a>
        <button onClick={() => window.print()}>Save as PDF</button>
        <button className="danger" onClick={() => void remove()}>Delete</button>
      </div>
      {link && (
        <p className="card noprint">
          Anyone with this link can read the notes and transcript: <a href={link}>{link}</a>{" "}
          <button onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}>{copied ? "Copied" : "Copy"}</button>
        </p>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {writing && <p className="card">Writing notes…</p>}
      {readyIn !== null && <p className="ok">Notes ready in {readyIn.toFixed(1)} s</p>}
      {meeting.notes && (
        <Flags flags={meeting.notes.flags ?? []} segments={segments} labels={labels} onDecide={(flagId, change) => void patch({ flag: { id: flagId, ...change } })} />
      )}
      <Highlights at={meeting.highlights} segments={segments} onJump={(segmentId) => setHighlighted([segmentId])} />
      {meeting.notes && <NotesBlock notes={meeting.notes} segments={segments} onProof={setHighlighted} />}
      {!writing && (
        <button className="noprint" onClick={() => void write(Boolean(meeting.notes))}>{meeting.notes ? "Rewrite notes" : "Write notes"}</button>
      )}

      {Object.keys(labels).length > 0 && (
        <section className="card noprint">
          <h2>Who is speaking?</h2>
          {Object.entries(labels).map(([key, label]) => (
            <label key={key} className="name">
              {label}
              <input
                placeholder="Type a name"
                defaultValue={meeting.speakerNames[key] ?? ""}
                onBlur={(e) => void patch({ speakerNames: { ...meeting.speakerNames, [key]: e.target.value } })}
              />
            </label>
          ))}
          <p className="muted">After renaming, press “Rewrite notes” to use the names in action items.</p>
        </section>
      )}

      <h2>Transcript</h2>
      <Transcript
        segments={segments}
        labels={labels}
        highlighted={highlighted}
        onReassign={(segmentId, speakerKey) => void patch({ line: { segmentId, speakerKey } }).then(load)}
      />
    </>
  );
}
