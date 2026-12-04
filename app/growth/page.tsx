"use client";

import { useEffect, useState } from "react";
import Reminder from "@/components/Reminder";
import { api } from "@/lib/client/api";
import { chatTargets, loadConnections, sendTo } from "@/lib/client/connections";
import type { GrowthPoint, Kind } from "@/lib/types";

const RESULT = { yes: "✅ managed", partly: "🟡 partly", no: "⏳ not yet" } as const;
const month = (ms: number) => new Date(ms).toLocaleDateString(undefined, { month: "long", year: "numeric" });

export default function Growth() {
  const [points, setPoints] = useState<GrowthPoint[] | null>(null);
  const [kind, setKind] = useState<Kind>("strength");
  const [text, setText] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const load = () => api<{ points: GrowthPoint[] }>("/api/growth").then((r) => setPoints(r.points));
  useEffect(() => {
    load().catch((e: Error) => setMessage(e.message));
  }, []);

  const run = async (work: () => Promise<unknown>, done?: string) => {
    try {
      await work();
      await load();
      setMessage(done ?? null);
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  const focus = points?.find((p) => p.focus);
  const months = [...new Set((points ?? []).map((p) => month(p.createdAt)))];

  return (
    <>
      <h1>My growth</h1>
      <p className="muted">Private to this browser. No scores, no rankings: only what you chose to keep.</p>

      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            await api("/api/growth", "POST", { kind, text });
            setText("");
          });
        }}
      >
        <h2>Write it down before it gets lost</h2>
        <div className="row">
          <select aria-label="Kind" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
            <option value="strength">Strength</option>
            <option value="improve">To work on</option>
          </select>
          <input className="grow" aria-label="Feedback" placeholder="e.g. Let others finish speaking" value={text} maxLength={500} onChange={(e) => setText(e.target.value)} />
          <button className="primary" disabled={!text.trim()}>Save</button>
        </div>
      </form>

      {message && <p className="warn" role="status">{message}</p>}

      {focus && (
        <section className="card">
          <h2>🎯 Current focus</h2>
          <p><strong>{focus.text}</strong></p>
          <p>Did you manage it lately?</p>
          <div className="row">
            <button onClick={() => void run(() => api(`/api/growth/${focus.id}`, "PATCH", { checkin: "yes" }))}>Yes</button>
            <button onClick={() => void run(() => api(`/api/growth/${focus.id}`, "PATCH", { checkin: "partly" }))}>Partly</button>
            <button onClick={() => void run(() => api(`/api/growth/${focus.id}`, "PATCH", { checkin: "no" }))}>Not yet</button>
          </div>
          {focus.checkins.length > 0 && (
            <p className="muted">{focus.checkins.slice(-8).map((c) => `${new Date(c.at).toLocaleDateString()} ${RESULT[c.result]}`).join(" · ")}</p>
          )}
          <p><strong>Remind me</strong></p>
          <Reminder title={`Focus: ${focus.text}`} details="Check how it went in Vinxa, under My growth." />
          <div className="row">
            <button
              onClick={() =>
                void run(async () => {
                  const targets = chatTargets(loadConnections());
                  if (!targets.length) throw new Error("Connect Discord or Telegram in Settings first.");
                  for (const t of targets) await sendTo(t, "focus");
                }, "Reminder sent.")
              }
            >
              Send to Discord / Telegram now
            </button>
          </div>
        </section>
      )}

      {points?.length === 0 && <p className="muted">Nothing yet. Add a point above, or pick up feedback from a meeting page.</p>}
      {months.map((name) => (
        <section key={name}>
          <h2>{name}</h2>
          <ul className="list">
            {(points ?? [])
              .filter((p) => month(p.createdAt) === name)
              .sort((a, b) => Number(a.kind === "improve") - Number(b.kind === "improve")) // strengths first
              .map((p) => (
                <li key={p.id}>
                  <span className="tag">{p.kind === "strength" ? "💪 Strength" : "🌱 To work on"}</span> {p.text}
                  {p.quote && (
                    <div className="muted">
                      Said: “{p.quote}” {p.meetingId && <a href={`/m/${p.meetingId}#${p.segmentId}`}>open</a>}
                    </div>
                  )}
                  <div className="row">
                    {p.kind === "improve" && !p.focus && <button onClick={() => void run(() => api(`/api/growth/${p.id}`, "PATCH", { focus: true }))}>Make this my focus</button>}
                    <button className="danger" onClick={() => void run(() => api(`/api/growth/${p.id}`, "DELETE"))}>Remove</button>
                  </div>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </>
  );
}
