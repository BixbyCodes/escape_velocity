"use client";

import { useEffect, useState } from "react";
import { googleCalendarUrl, icsFile } from "@/lib/calendar";

const tomorrowMorning = () => {
  const d = new Date(Date.now() + 86_400_000);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T09:00`;
};

/** Add a reminder to Google Calendar, or download it for any other calendar. */
export default function Reminder({ title, details }: { title: string; details: string }) {
  const [when, setWhen] = useState("");
  useEffect(() => setWhen(tomorrowMorning()), []);
  const start = new Date(when);
  const valid = !Number.isNaN(start.getTime());

  const download = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([icsFile({ title, details, start })], { type: "text/calendar" }));
    link.download = "reminder.ics";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <span className="reminder noprint">
      <input type="datetime-local" aria-label="Remind me at" value={when} onChange={(e) => setWhen(e.target.value)} />
      {valid && (
        <>
          <a className="button" target="_blank" rel="noreferrer" href={googleCalendarUrl({ title, details, start })}>Google Calendar</a>
          <button type="button" onClick={download}>Other calendar (.ics)</button>
        </>
      )}
    </span>
  );
}
