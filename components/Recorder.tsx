"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { CaptureError, openMic, openTab, startPcm, type Capture } from "@/lib/client/capture";
import { ClipBuffer, toBase64 } from "@/lib/client/clips";
import { SttStream, type TokenReply } from "@/lib/client/stt";
import { MENTIONS_MONEY_OR_PROMISE, MENTIONS_SLIDES } from "@/lib/mentions";
import { formatTime, speakerLabels } from "@/lib/speakers";
import { percentile } from "@/lib/transcript";
import type { Notes, Segment, Source } from "@/lib/types";
import Flags from "./Flags";
import Slides from "./Slides";
import TaskHelp from "./TaskHelp";
import Transcript from "./Transcript";

type Mode = "mic" | "tab" | "both";
type Phase = "idle" | "consent" | "starting" | "recording" | "paused" | "saving";

const MAX_MS = 90 * 60_000;
// Live notes: every 90 s, or after 20 s when someone mentions a day or deadline. Each update costs money.
const LIVE_EVERY_MS = 90_000;
const LIVE_SOON_MS = 20_000;
// A second mention of a day or time may clash with the first: look almost at once.
const CLASH_SOON_MS = 8_000;
// Words that usually mean a date or a task someone wants done.
const TIMING = /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|deadline|due|submit|send|medicine|tablet|schedule|book|order)\b/i;
// Only days, dates and clock times can clash with each other.
const WHEN = /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow|tonight|morning|afternoon|evening|noon|midnight|\d{1,2}\s?(am|pm)|\d{1,2}:\d{2}|\d{1,2}(st|nd|rd|th)|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i;
const notice = (clips: boolean) =>
  `Heads up: I'm recording and transcribing this meeting with Vinxa to write notes.${clips ? " I may also save short audio clips of important moments." : ""} Tell me if you'd rather I didn't.`;

type Moment = { key: string; startMs: number; endMs: number; text: string; audio: Uint8Array; saved: boolean };

type Session = {
  meetingId: string;
  capture: Capture;
  streams: Map<Source, SttStream>;
  recordedMs: number; // time spent recording, pauses excluded
  resumedAt: number | null;
  unsaved: Map<string, Segment>;
  lags: number[];
  simulated: boolean;
  fresh: number; // lines not yet covered by live notes
  urgent: boolean;
  whenHits: number; // lines that named a day or time
  lastLive: number;
  liveRun: Promise<void> | null;
  clips: ClipBuffer | null; // only when clips were allowed
  asked: Set<string>;
};

export default function Recorder() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [mode, setMode] = useState<Mode>("mic");
  const [language, setLanguage] = useState("en");
  const [agreed, setAgreed] = useState(false);
  const [allowHelp, setAllowHelp] = useState(false);
  const [allowClips, setAllowClips] = useState(false);
  const [moments, setMoments] = useState<Moment[]>([]);
  const [ready, setReady] = useState(false);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [interim, setInterim] = useState<Partial<Record<Source, Segment[]>>>({});
  const [elapsed, setElapsed] = useState(0);
  const [lag, setLag] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [simulated, setSimulated] = useState(false);
  const [captureEnded, setCaptureEnded] = useState(false);
  const [notes, setNotes] = useState<Notes | null>(null);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [highlights, setHighlights] = useState(0);
  const session = useRef<Session | null>(null);
  const live = phase === "recording" || phase === "paused";

  const clock = () => {
    const s = session.current!;
    return s.recordedMs + (s.resumedAt ? Date.now() - s.resumedAt : 0);
  };

  const flush = useCallback(async () => {
    const s = session.current;
    if (!s || !s.unsaved.size) return true;
    const batch = [...s.unsaved.values()].slice(0, 200);
    try {
      await api(`/api/meetings/${s.meetingId}/segments`, "POST", { segments: batch });
      batch.forEach((x) => s.unsaved.delete(x.id));
      return true;
    } catch {
      setStatus("Could not save yet. Retrying…");
      return false;
    }
  }, []);

  const newStream = (source: Source) => {
    const s = session.current!;
    return new SttStream({
      source,
      language,
      getToken: async () => {
        const reply = await api<TokenReply>("/api/stt-token", "POST", { meetingId: s.meetingId });
        s.simulated = reply.provider === "mock";
        setSimulated(s.simulated);
        return reply;
      },
      onStatus: setStatus,
      onReady: () => setReady(true),
      onResult: (parsed, lagMs) => {
        if (!parsed.isFinal) {
          if (!s.simulated) {
            s.lags = [...s.lags.slice(-99), lagMs];
            setLag(percentile(s.lags, 95));
          }
          setInterim((v) => ({ ...v, [source]: parsed.segments }));
          return;
        }
        parsed.segments.forEach((x) => s.unsaved.set(x.id, x));
        for (const line of parsed.segments) {
          if (!s.clips || s.asked.has(line.id) || !MENTIONS_MONEY_OR_PROMISE.test(line.text)) continue;
          s.asked.add(line.id);
          // Wait a moment so the clip includes what was said just after.
          setTimeout(() => offer(Math.max(0, line.startMs - 3000), line.endMs + 3000, line.text), 3000);
        }
        s.fresh += parsed.segments.length;
        if (parsed.segments.some((x) => TIMING.test(x.text))) s.urgent = true;
        for (const x of parsed.segments) if (WHEN.test(x.text)) s.whenHits++;
        setInterim((v) => ({ ...v, [source]: [] }));
        setSegments((v) => {
          const byId = new Map(v.map((x) => [x.id, x]));
          parsed.segments.forEach((x) => byId.set(x.id, x));
          return [...byId.values()].sort((a, b) => a.startMs - b.startMs);
        });
      },
    });
  };

  const updateLive = () => {
    const s = session.current;
    if (!s || s.liveRun || !s.fresh) return;
    const since = Date.now() - s.lastLive;
    const wait = s.whenHits >= 2 ? CLASH_SOON_MS : s.urgent ? LIVE_SOON_MS : LIVE_EVERY_MS;
    if (since < wait) return;
    const covered = s.fresh;
    s.liveRun = (async () => {
      try {
        if (!(await flush())) return;
        s.urgent = false;
        s.whenHits = 0;
        s.lastLive = Date.now();
        const reply = await api<{ notes: Notes }>(`/api/meetings/${s.meetingId}/live`, "POST");
        s.fresh = Math.max(0, s.fresh - covered);
        setNotes(reply.notes);
        setLiveError(null);
      } catch (e) {
        setLiveError((e as Error).message);
      } finally {
        s.liveRun = null;
      }
    })();
  };

  const highlight = async () => {
    const s = session.current!;
    try {
      await api(`/api/meetings/${s.meetingId}/highlights`, "POST", { atMs: Math.round(clock()) });
      setHighlights((n) => n + 1);
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  /** Hold a clip in memory and ask whether to save it. */
  const offer = (fromMs: number, toMs: number, text: string) => {
    const s = session.current;
    const startMs = Math.round(Math.max(fromMs, toMs - 30_000));
    const audio = s?.clips?.cut(startMs, toMs);
    if (!audio) return;
    const endMs = startMs + Math.round((audio.length - 44) / 32);
    setMoments((v) => [...v.slice(-9), { key: `${startMs}-${Date.now()}`, startMs, endMs, text, audio, saved: false }]);
  };

  const saveMoment = async (m: Moment) => {
    const s = session.current;
    if (!s) return;
    try {
      await api(`/api/meetings/${s.meetingId}/clips`, "POST", { startMs: m.startMs, endMs: m.endMs, text: m.text.slice(0, 1000), audio: toBase64(m.audio) });
      setMoments((v) => v.map((x) => (x.key === m.key ? { ...x, saved: true } : x)));
    } catch (e) {
      setStatus((e as Error).message);
    }
  };

  const saveRecent = () => {
    const now = clock();
    const said = segments.filter((x) => x.endMs > now - 20_000).map((x) => x.text).join(" ");
    offer(Math.max(0, now - 20_000), now, said || "Saved by hand");
  };

  const closeStreams = async () => {
    const s = session.current!;
    await Promise.all([...s.streams.values()].map((x) => x.close()));
    s.streams.clear();
    setReady(false);
    setInterim({});
  };

  const stop = async () => {
    const s = session.current;
    if (!s) return;
    setPhase("saving");
    s.recordedMs = clock();
    s.resumedAt = null;
    await s.capture.stop();
    s.clips?.clear(); // unsaved audio is gone
    setCaptureEnded(true);
    await closeStreams();
    for (let attempt = 0; attempt < 5 && s.unsaved.size; attempt++) {
      if (!(await flush())) await new Promise((r) => setTimeout(r, 2000));
    }
    if (s.unsaved.size) {
      setError("Some lines could not be saved. Check your connection and press Stop again.");
      setPhase("paused");
      return;
    }
    await s.liveRun;
    await api(`/api/meetings/${s.meetingId}`, "PATCH", { ended: true }).catch(() => {});
    session.current = null;
    router.push(`/m/${s.meetingId}?generate=1`);
  };

  const pause = async () => {
    const s = session.current!;
    s.recordedMs = clock();
    s.resumedAt = null;
    setPhase("paused");
    await closeStreams(); // nothing is sent or billed while paused
    await flush();
  };

  const resume = () => {
    session.current!.resumedAt = Date.now();
    setError(null);
    setPhase("recording");
  };

  const start = async () => {
    setPhase("starting");
    setError(null);
    const opened: [Source, MediaStream][] = [];
    try {
      // Tab sharing goes first: the browser only allows it directly after a click.
      if (mode !== "mic") opened.push(["tab", await openTab()]);
      if (mode !== "tab") opened.push(["mic", await openMic()]);
      const { id } = await api<{ id: string }>("/api/meetings", "POST", { consent: true, allowHelp, allowClips });
      const s: Session = {
        meetingId: id, capture: { stop: async () => {} }, streams: new Map(), recordedMs: 0,
        resumedAt: Date.now(), unsaved: new Map(), lags: [], simulated: false,
        fresh: 0, urgent: false, whenHits: 0, lastLive: Date.now() - LIVE_EVERY_MS + 30_000, liveRun: null,
        clips: allowClips ? new ClipBuffer() : null, asked: new Set(),
      };
      session.current = s;
      s.capture = await startPcm(opened, (source, chunk) => {
        if (!s.resumedAt) return; // paused
        s.clips?.push(source, chunk, clock()); // copies before the chunk is sent on
        let stream = s.streams.get(source);
        if (!stream) {
          stream = newStream(source);
          s.streams.set(source, stream);
        }
        stream.push(chunk, clock());
      });
      opened.find(([source]) => source === "tab")?.[1].getTracks().forEach((t) =>
        t.addEventListener("ended", () => setStatus("Tab sharing ended. Press Stop to finish and write the notes.")),
      );
      setSegments([]);
      setCaptureEnded(false);
      setNotes(null);
      setReady(false);
      setMoments([]);
      setLiveError(null);
      setHighlights(0);
      setPhase("recording");
    } catch (e) {
      opened.forEach(([, stream]) => stream.getTracks().forEach((t) => t.stop()));
      session.current = null;
      setError(e instanceof CaptureError || e instanceof Error ? e.message : "Could not start recording.");
      setPhase("idle");
    }
  };

  useEffect(() => {
    if (!live && phase !== "saving") return;
    const tick = setInterval(() => {
      if (!live) return;
      const ms = clock();
      setElapsed(ms);
      updateLive();
      if (ms >= MAX_MS) void stop();
    }, 500);
    const save = setInterval(() => void (live && flush()), 3000);
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    const title = document.title;
    document.title = phase === "paused" ? "⏸ Paused · Vinxa" : "● Recording · Vinxa";
    return () => {
      clearInterval(tick);
      clearInterval(save);
      window.removeEventListener("beforeunload", warn);
      document.title = title;
    };
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Leaving the page must release the microphone.
  useEffect(() => () => void session.current?.capture.stop(), []);

  const pending = Object.values(interim).flat();
  const labels = speakerLabels([...segments, ...pending], {});

  return (
    <section>
      {live && (
        <div className={`banner ${phase}`} role="status">
          <span className="dot" /> {phase === "paused" ? "Paused. Nothing is being sent." : ready ? "Recording and transcribing" : "Recording. Connecting, wait a moment before speaking…"}
          <span>{formatTime(elapsed)}</span>
          {lag !== null && <span title="95th percentile delay from speech to text">lag {(lag / 1000).toFixed(1)} s</span>}
        </div>
      )}
      {simulated && live && <p className="warn">Simulated transcript: no speech service is connected. These are not your words.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {status && live && <p className="warn">{status}</p>}

      {(phase === "idle" || phase === "starting") && (
        <div className="card center">
          <fieldset>
            <legend>What should we listen to?</legend>
            {([["mic", "Microphone (in the room)"], ["tab", "A meeting tab"], ["both", "Both (online call)"]] as const).map(([value, text]) => (
              <label key={value}>
                <input type="radio" name="mode" checked={mode === value} onChange={() => setMode(value)} /> {text}
              </label>
            ))}
          </fieldset>
          {mode === "both" && <p className="muted">Wear headphones so the call is not heard twice.</p>}
          {mode !== "mic" && (
            <p className="muted">For Meet, Zoom or Teams, join the call in a browser tab, pick that tab, and turn on “Also share tab audio”.</p>
          )}
          <p>
            <label>
              Language{" "}
              <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="multi">Mixed languages</option>
              </select>
            </label>
          </p>
          <button className="record" disabled={phase === "starting"} onClick={() => { setAgreed(false); setAllowHelp(false); setAllowClips(false); setPhase("consent"); }}>
            {phase === "starting" ? "Starting…" : "Record"}
          </button>
        </div>
      )}

      {phase === "consent" && (
        <div className="card" role="dialog" aria-labelledby="consent-title">
          <h2 id="consent-title">Before you record</h2>
          <p>Everyone in the meeting must know. Audio is sent to a speech service and the text to an AI service. We do not keep the audio, except short clips if you allow them below and press Save.</p>
          <p className="quote">{notice(allowClips)}</p>
          <button onClick={() => void navigator.clipboard.writeText(notice(allowClips))}>Copy message for the meeting chat</button>
          <label className="consent">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /> I have told everyone and they agree.
          </label>
          <label className="consent">
            <input type="checkbox" checked={allowHelp} onChange={(e) => setAllowHelp(e.target.checked)} /> Optional: also prepare next steps for tasks said aloud (slides, messages, links, medicine). Nothing is sent without your click.
          </label>
          <label className="consent">
            <input type="checkbox" checked={allowClips} onChange={(e) => setAllowClips(e.target.checked)} /> Optional: allow saving short audio clips of important moments (up to 30 seconds, only when you press Save). Tell everyone.
          </label>
          <div className="row">
            <button className="primary" disabled={!agreed} onClick={() => void start()}>Start recording</button>
            <button onClick={() => setPhase("idle")}>Cancel</button>
          </div>
        </div>
      )}

      {live && (
        <div className="row">
          {!captureEnded && (phase === "recording" ? <button onClick={() => void pause()}>Pause</button> : <button onClick={resume}>Resume</button>)}
          <button onClick={() => void highlight()}>★ Highlight this moment{highlights ? ` (${highlights})` : ""}</button>
          {allowClips && phase === "recording" && <button onClick={saveRecent}>🎙 Keep the last 20 seconds</button>}
          <button className="primary" onClick={() => void stop()}>Stop and write notes</button>
        </div>
      )}
      {phase === "saving" && <p className="card">Saving the last words…</p>}
      {live && moments.map((m) => (
        <div key={m.key} className="flag">
          <strong>{m.saved ? "✓ Clip saved" : "Save this clip?"}</strong> <span className="muted">{formatTime(m.startMs)} to {formatTime(m.endMs)}</span>
          <p>“{m.text.slice(0, 200)}”</p>
          {!m.saved && (
            <div className="row">
              <button className="primary" onClick={() => void saveMoment(m)}>Save clip</button>
              <button onClick={() => setMoments((v) => v.filter((x) => x.key !== m.key))}>Discard</button>
            </div>
          )}
        </div>
      ))}
      {live && moments.some((m) => !m.saved) && <p className="muted">Unsaved clips are thrown away when you stop.</p>}
      {live && allowHelp && session.current && segments.some((x) => MENTIONS_SLIDES.test(x.text)) && (
        <Slides meetingId={session.current.meetingId} asked before={flush} />
      )}
      {live && notes && <Flags flags={notes.flags} segments={segments} labels={labels} />}
      {live && liveError && <p className="muted">{liveError} Your transcript is still being saved.</p>}
      {live && notes && (notes.decisions.length > 0 || notes.actions.length > 0) && (
        <section className="card">
          <h2>Notes so far</h2>
          <ul>
            {notes.decisions.map((d) => <li key={d.id}><span className="tag">Decision</span> {d.text}</li>)}
            {notes.actions.map((a) => (
              <li key={a.id}>
                <span className="tag">Action</span> {a.text}{a.due ? ` (due ${a.due})` : ""}
                {a.help?.kind !== "slides" && <TaskHelp action={a} meetingId={session.current!.meetingId} before={flush} />}
              </li>
            ))}
          </ul>
        </section>
      )}
      {(live || phase === "saving") && <Transcript segments={segments} interim={pending} labels={labels} />}
    </section>
  );
}
