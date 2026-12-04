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

export type Decision = { text: string; segmentIds: string[] };
export type Action = { text: string; owner: string | null; due: string | null; segmentIds: string[] };

export type Notes = {
  summary: string;
  decisions: Decision[];
  actions: Action[];
  simulated?: boolean;
};

export type MeetingView = {
  title: string;
  createdAt: number;
  endedAt: number | null;
  speakerNames: Record<string, string>;
  notes: Notes | null;
};

export type Meeting = MeetingView & { id: string; shareId: string | null };
