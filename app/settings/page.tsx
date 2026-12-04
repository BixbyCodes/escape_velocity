"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { chatTargets, EMPTY, loadConnections, saveConnections, sendTo, type Connections } from "@/lib/client/connections";

const KEEP = [[30, "30 days"], [90, "3 months"], [180, "6 months"], [365, "1 year"], [0, "Keep everything"]] as const;

export default function Settings() {
  const [c, setC] = useState<Connections>(EMPTY);
  const [days, setDays] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setC(loadConnections());
    api<{ retentionDays: number }>("/api/settings").then((r) => setDays(r.retentionDays)).catch(() => {});
  }, []);

  const change = (patch: Partial<Connections>) => {
    const next = { ...c, ...patch };
    setC(next);
    saveConnections(next);
  };

  const keepFor = async (value: number) => {
    try {
      await api("/api/settings", "PUT", { retentionDays: value });
      setDays(value);
      setMessage("Saved.");
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  const test = async () => {
    try {
      const targets = chatTargets(c);
      if (!targets.length) throw new Error("Fill in Discord or Telegram first.");
      for (const t of targets) await sendTo(t, "test");
      setMessage("Test message sent.");
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  const wipe = async () => {
    if (!window.confirm("Delete all your meetings, transcripts, notes and growth points? This cannot be undone.")) return;
    await api("/api/settings", "DELETE");
    localStorage.removeItem("vinxa.connections");
    window.location.href = "/";
  };

  return (
    <>
      <h1>Settings</h1>
      <section className="card">
        <h2>How long to keep full transcripts</h2>
        <p className="muted">After this time we keep your notes and the lines that prove them, and delete the rest of the transcript. Audio is not kept, except clips you chose to save; those stay until you delete them.</p>
        {days !== null && (
          <select aria-label="Keep full transcripts for" value={days} onChange={(e) => void keepFor(Number(e.target.value))}>
            {KEEP.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        )}
      </section>

      <section className="card">
        <h2>Send notes and reminders</h2>
        <p className="muted">These details stay in this browser. They pass through our server only when a message is sent, and are not saved there.</p>
        <label className="name">Discord<input type="password" placeholder="Channel webhook URL" value={c.discord} onChange={(e) => change({ discord: e.target.value.trim() })} /></label>
        <label className="name">Telegram bot<input type="password" placeholder="Bot token from @BotFather" value={c.telegramToken} onChange={(e) => change({ telegramToken: e.target.value.trim() })} /></label>
        <label className="name">Telegram chat<input placeholder="Chat ID" value={c.telegramChat} onChange={(e) => change({ telegramChat: e.target.value.trim() })} /></label>
        <label className="name">Jira / DevOps<input type="password" placeholder="Incoming webhook URL" value={c.webhook} onChange={(e) => change({ webhook: e.target.value.trim() })} /></label>
        <label className="consent">
          <input type="checkbox" checked={c.auto} onChange={(e) => change({ auto: e.target.checked })} /> Send notes to Discord / Telegram automatically after each meeting
        </label>
        <button onClick={() => void test()}>Send a test message</button>
      </section>

      {message && <p className="warn" role="status">{message}</p>}
      <section className="card">
        <h2>Delete my data</h2>
        <button className="danger" onClick={() => void wipe()}>Delete everything</button>
      </section>
    </>
  );
}
