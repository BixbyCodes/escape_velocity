export type Source = "mic" | "tab";

export type Segment = {
  id: string;
  source: Source;
  /** Which voice said this, e.g. "mic:0". Names are mapped separately. */
  speakerKey: string;
  startMs: number;
  endMs: number;
  text: string;
};

/** A tool that can help with a task: what to open or prepare, and with which words. */
export type Help = { kind: "slides" | "calendar" | "message" | "search" | "medicine"; value: string };

export type Decision = { id: string; text: string; segmentIds: string[] };
export type Action = { id: string; text: string; owner: string | null; due: string | null; segmentIds: string[]; done?: boolean; help?: Help | null };

/** Two statements that may not agree. The AI asks; a person decides. */
export type Flag = {
  id: string;
  kind: "changed" | "conflict" | "unclear";
  question: string;
  segmentIds: string[];
  answer: string | null;
  dismissed: boolean;
};

export type Notes = {
  summary: string;
  decisions: Decision[];
  actions: Action[];
  flags: Flag[];
  simulated?: boolean;
};

/** Notes as they grow during a meeting. `done` lists the lines already read, in a fixed order. */
export type Draft = Notes & { done: string[]; nextId: number };

export type MeetingView = {
  title: string;
  createdAt: number;
  endedAt: number | null;
  speakerNames: Record<string, string>;
  notes: Notes | null;
  highlights: number[];
};

export type Meeting = MeetingView & {
  id: string;
  shareId: string | null;
  compactedAt: number | null;
  /** The recorder agreed to have next steps prepared for tasks. */
  allowHelp: boolean;
  /** The recorder agreed that short audio clips may be saved. */
  allowClips: boolean;
};

export type Kind = "strength" | "improve";

/** Private to its owner. Never part of a share link or export. */
export type GrowthPoint = {
  id: string;
  kind: Kind;
  text: string;
  quote: string | null;
  meetingId: string | null;
  segmentId: string | null;
  createdAt: number;
  focus: boolean;
  checkins: { at: number; result: "yes" | "partly" | "no" }[];
};
