import type { Segment, Source } from "./types";

type Word = { word: string; punctuated_word?: string; start: number; end: number; speaker?: number };

export type SttMessage = {
  type: string;
  is_final?: boolean;
  channel?: { alternatives?: { transcript: string; words?: Word[] }[] };
};

export type Parsed = { isFinal: boolean; segments: Segment[]; lastWordEndSec: number };

/** Turn one provider "Results" message into lines, split wherever the speaker changes. */
export function parseResults(msg: SttMessage, source: Source, offsetMs: number): Parsed | null {
  if (msg.type !== "Results") return null;
  const words = msg.channel?.alternatives?.[0]?.words ?? [];
  if (!words.length) return null;

  const segments: Segment[] = [];
  for (const w of words) {
    const speakerKey = `${source}:${w.speaker ?? 0}`;
    const text = w.punctuated_word ?? w.word;
    const startMs = Math.round(offsetMs + w.start * 1000);
    const endMs = Math.round(offsetMs + w.end * 1000);
    const last = segments.at(-1);
    if (last && last.speakerKey === speakerKey) {
      last.text += ` ${text}`;
      last.endMs = endMs;
    } else {
      segments.push({ id: `${source}-${startMs}`, source, speakerKey, startMs, endMs, text });
    }
  }
  return { isFinal: Boolean(msg.is_final), segments, lastWordEndSec: words[words.length - 1].end };
}

export function percentile(values: number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}
