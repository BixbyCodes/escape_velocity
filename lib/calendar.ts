const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");

export type Reminder = { title: string; details: string; start: Date };

/** Opens Google Calendar with the event filled in. No sign-in to our app needed. */
export function googleCalendarUrl({ title, details, start }: Reminder): string {
  const end = new Date(start.getTime() + 15 * 60_000);
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: title, details, dates: `${stamp(start)}/${stamp(end)}` })}`;
}

export function icsFile({ title, details, start }: Reminder, now = new Date()): string {
  const clean = (v: string) => v.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/[,;]/g, "\\$&");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Vinxa Web//EN", "BEGIN:VEVENT",
    `UID:${now.getTime()}-${start.getTime()}@vinxa`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(start)}`, "DURATION:PT15M",
    `SUMMARY:${clean(title)}`, `DESCRIPTION:${clean(details)}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${clean(title)}`, "TRIGGER:PT0M", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
}
