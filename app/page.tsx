import Ask from "@/components/Ask";
import Brief from "@/components/Brief";
import MeetingList from "@/components/MeetingList";
import Recorder from "@/components/Recorder";

export default function Home() {
  return (
    <>
      <h1>Open a tab. Start talking.</h1>
      <p className="muted">Live transcript while you meet, clean notes when you stop. Nothing to install.</p>
      <Brief />
      <Recorder />
      <div className="idle-only">
        <MeetingList />
        <Ask />
      </div>
    </>
  );
}
