"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { formatTime } from "@/lib/speakers";

type Data = {
  focus: { text: string } | null;
  last: null | {
    id: string; title: string; createdAt: number; summary: string; toConfirm: string[];
    stats: { durationMs: number; decisions: number; openActions: number; speakers: { label: string; share: number }[] };
  };
  openActions: { meetingId: string; title: string; text: string; owner: string | null; due: string | null }[];
};

export default function Brief() {
  const [data, setData] = useState<Data | null>(null);
  useEffect(() => {
    api<Data>("/api/brief").then(setData).catch(() => {});
  }, []);
  if (!data || (!data.focus && !data.last && !data.openActions.length)) return null;
  const { focus, last, openActions } = data;

  return (
    <section className="card brief">
      <h2>Before your next meeting</h2>
      {focus && <p className="focus">🎯 Your focus: <strong>{focus.text}</strong></p>}
      {last && (
        <>
          <p>
            <strong>Last time:</strong> <a href={`/m/${last.id}`}>{last.title}</a>{" "}
            <span className="muted">{new Date(last.createdAt).toLocaleDateString()}</span>
          </p>
          <p>{last.summary}</p>
          <p className="muted">
            How it went: {formatTime(last.stats.durationMs)} long · {last.stats.decisions} decisions · {last.stats.openActions} open tasks
            {last.stats.speakers.length > 0 && ` · talk time: ${last.stats.speakers.map((s) => `${s.label} ${s.share}%`).join(", ")}`}
          </p>
          {last.toConfirm.map((q) => <p key={q} className="warn">⚠ Still to confirm: {q}</p>)}
        </>
      )}
      {openActions.length > 0 && (
        <>
          <p><strong>Still open</strong></p>
          <ul>
            {openActions.map((a, i) => (
              <li key={i}>
                <a href={`/m/${a.meetingId}`}>{a.text}</a> <span className="tag">{a.owner ?? "Unassigned"}</span>
                {a.due && <span className="tag">Due {a.due}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
