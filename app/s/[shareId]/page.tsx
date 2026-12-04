import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Flags from "@/components/Flags";
import Highlights from "@/components/Highlights";
import NotesBlock from "@/components/Notes";
import Transcript from "@/components/Transcript";
import { speakerLabels } from "@/lib/speakers";
import { getShared } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Shared notes · Vinxa", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function Shared({ params }: { params: Promise<{ shareId: string }> }) {
  const data = await getShared((await params).shareId);
  if (!data) notFound();
  const { meeting, segments } = data;
  return (
    <>
      <p className="muted">Read-only shared notes</p>
      <h1>{meeting.title}</h1>
      <p className="muted">{new Date(meeting.createdAt).toISOString().slice(0, 10)}</p>
      {meeting.notes && <Flags flags={meeting.notes.flags ?? []} segments={segments} labels={speakerLabels(segments, meeting.speakerNames)} />}
      <Highlights at={meeting.highlights} segments={segments} />
      {meeting.notes ? <NotesBlock notes={meeting.notes} segments={segments} /> : <p className="card">Notes are not written yet.</p>}
      <h2>Transcript</h2>
      <Transcript segments={segments} labels={speakerLabels(segments, meeting.speakerNames)} />
    </>
  );
}
