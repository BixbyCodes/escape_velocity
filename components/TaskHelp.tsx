"use client";

import { useState } from "react";
import type { Action } from "@/lib/types";
import Reminder from "./Reminder";
import Slides from "./Slides";

const searchUrl = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;

/** The next step for a task someone said aloud. Nothing is sent without a person pressing a button. */
export default function TaskHelp({ action, meetingId, before }: { action: Action; meetingId: string; before?: () => Promise<unknown> }) {
  const help = action.help;
  const [value, setValue] = useState(help?.value ?? "");
  const [checked, setChecked] = useState(false);
  const [copied, setCopied] = useState(false);
  if (!help) return null;

  const copy = (text: string) => void navigator.clipboard.writeText(text).then(() => setCopied(true));
  const mail = (subject: string, body: string) => `mailto:?${new URLSearchParams({ subject, body }).toString().replace(/\+/g, "%20")}`;
  const edit = (label: string) => (
    <input
      className="grow"
      aria-label={label}
      value={value}
      onChange={(e) => {
        setValue(e.target.value);
        setChecked(false);
        setCopied(false);
      }}
    />
  );

  if (help.kind === "slides") return <Slides meetingId={meetingId} before={before} />;
  if (help.kind === "calendar") return <div className="help"><Reminder title={value || action.text} details={action.text} /></div>;

  if (help.kind === "medicine") {
    const message = `Your doctor asked you to get: ${value}\nInformation: ${searchUrl(value)}\nFollow your prescription. Ask your doctor or pharmacist if anything is unclear.`;
    return (
      <div className="help medicine">
        <strong>Medicine heard. Check it before sharing.</strong>
        <div className="row">{edit("Medicine name and dose")}</div>
        <label>
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} /> I am the prescriber and I have checked the name and dose
        </label>
        {checked && value.trim() && (
          <div className="row">
            <a className="button" target="_blank" rel="noreferrer" href={searchUrl(value)}>Open medicine link</a>
            <button onClick={() => copy(message)}>{copied ? "Copied" : "Copy message for patient"}</button>
            <a className="button" href={mail("Your medicine", message)}>Email the patient</a>
          </div>
        )}
      </div>
    );
  }

  if (help.kind === "message") {
    return (
      <div className="help">
        <div className="row">
          {edit("Message draft")}
          <button onClick={() => copy(value)}>{copied ? "Copied" : "Copy"}</button>
          <a className="button" href={mail(action.text, value)}>Open in email</a>
        </div>
      </div>
    );
  }

  return (
    <div className="help">
      <div className="row">
        {edit("What to look up")}
        {value.trim() && <a className="button" target="_blank" rel="noreferrer" href={searchUrl(value)}>Open link</a>}
      </div>
    </div>
  );
}
