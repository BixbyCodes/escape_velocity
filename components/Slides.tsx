"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { downloadPptx } from "@/lib/client/pptx";
import type { Deck } from "@/lib/slides";

const AUTO_KEY = "vinxa.autoSlides";

type Props = {
  meetingId: string;
  /** Someone in the meeting mentioned slides. */
  asked?: boolean;
  /** Save the latest lines before drafting. */
  before?: () => Promise<unknown>;
};

export default function Slides({ meetingId, asked = false, before }: Props) {
  const [deck, setDeck] = useState<Deck | null>(null);
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [auto, setAuto] = useState(false);
  const made = useRef(false);

  useEffect(() => setAuto(localStorage.getItem(AUTO_KEY) === "1"), []);

  const make = async () => {
    made.current = true;
    setBusy(true);
    setError(null);
    const from = Date.now();
    try {
      await before?.();
      const reply = await api<{ deck: Deck }>(`/api/meetings/${meetingId}/slides`, "POST");
      setDeck(reply.deck);
      setSeconds((Date.now() - from) / 1000);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (asked && auto && !made.current) void make();
  }, [asked, auto]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className={`card noprint${asked && !deck ? " asked" : ""}`}>
      <h2>{asked ? "Slides were mentioned" : "Slides"}</h2>
      <div className="row">
        <button className={asked && !deck ? "primary" : undefined} disabled={busy} onClick={() => void make()}>
          {busy ? "Drafting…" : deck ? "Draft again" : "Make draft slides"}
        </button>
        {deck && <button className="primary" onClick={() => void downloadPptx(deck).catch((e: Error) => setError(e.message))}>Download PowerPoint</button>}
      </div>
      <label className="muted">
        <input
          type="checkbox"
          checked={auto}
          onChange={(e) => {
            setAuto(e.target.checked);
            localStorage.setItem(AUTO_KEY, e.target.checked ? "1" : "0");
          }}
        />{" "}
        Draft automatically when someone mentions slides
      </label>
      {error && <p className="error">{error}</p>}
      {deck && (
        <>
          {deck.simulated && <p className="warn">Simulated slides: no AI service is connected.</p>}
          <p className="ok">Draft ready in {seconds?.toFixed(1)} s. Check it before you use it.</p>
          <h3>{deck.title}</h3>
          {deck.slides.map((s, i) => (
            <div key={i} className="slide">
              <strong>{i + 1}. {s.title}</strong>
              <ul>{s.bullets.map((b, j) => <li key={j}>{b}</li>)}</ul>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
