import { formatTime, speakerLabels } from "./speakers";
import type { MeetingView, Segment } from "./types";

export function toMarkdown(meeting: MeetingView, segments: Segment[]): string {
  const labels = speakerLabels(segments, meeting.speakerNames);
  const at = (ids: string[]) => {
    const s = segments.find((x) => x.id === ids[0]);
    return s ? ` (at ${formatTime(s.startMs)})` : "";
  };
  const out = [`# ${meeting.title}`, "", new Date(meeting.createdAt).toISOString().slice(0, 10), ""];
  const n = meeting.notes;
  if (n) {
    if (n.simulated) out.push("> SIMULATED NOTES: no AI service was connected.", "");
    out.push("## Summary", "", n.summary, "", "## Decisions", "");
    out.push(...(n.decisions.length ? n.decisions.map((d) => `- ${d.text}${at(d.segmentIds)}`) : ["None recorded."]));
    out.push("", "## Action items", "");
    out.push(
      ...(n.actions.length
        ? n.actions.map((a) => `- [${a.done ? "x" : " "}] ${a.text} (owner: ${a.owner ?? "unassigned"}${a.due ? `, due: ${a.due}` : ""})${at(a.segmentIds)}`)
        : ["None recorded."]),
    );
    out.push("");
    const flags = (n.flags ?? []).filter((f) => !f.dismissed);
    if (flags.length) {
      out.push("## Points to confirm", "");
      for (const f of flags) {
        out.push(`- ${f.kind.toUpperCase()}: ${f.question} ${f.answer ? `Confirmed: ${f.answer}` : "(not confirmed)"}`);
        for (const id of f.segmentIds) {
          const s = segments.find((x) => x.id === id);
          if (s) out.push(`  - ${formatTime(s.startMs)} ${labels[s.speakerKey]}: "${s.text}"`);
        }
      }
      out.push("");
    }
  }
  if (meeting.highlights.length) out.push("## Highlights", "", ...meeting.highlights.map((ms) => `- ${formatTime(ms)}`), "");
  out.push("## Transcript", "");
  out.push(...segments.map((s) => `**${formatTime(s.startMs)} ${labels[s.speakerKey]}:** ${s.text}  `));
  return out.join("\n") + "\n";
}
