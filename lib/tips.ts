import type { meetingStats } from "./stats";
import type { Notes } from "./types";

const plural = (n: number) => (n === 1 ? "1 open task has" : `${n} open tasks have`);

/** Simple rules about the meeting, never about how capable a person is. No AI involved. */
export function meetingTips(notes: Notes, stats: ReturnType<typeof meetingStats>): string[] {
  const open = notes.actions.filter((a) => !a.done);
  const noOwner = open.filter((a) => !a.owner).length;
  const noDate = open.filter((a) => !a.due).length;
  const top = stats.speakers[0];
  const tips: string[] = [];
  if (noOwner) tips.push(`${plural(noOwner)} no owner. Agree who will do ${noOwner === 1 ? "it" : "them"}.`);
  if (noDate) tips.push(`${plural(noDate)} no deadline. Agree a date.`);
  // Only meaningful with several voices and more than a minute of talk.
  if (top && stats.speakers.length > 1 && stats.durationMs >= 60_000 && top.share >= 75) {
    tips.push(`${top.label} spoke ${top.share}% of the time. Ask the others for their view next time.`);
  }
  return tips;
}
