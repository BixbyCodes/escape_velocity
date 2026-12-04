# Vinxa Web: everything in one page

For Anant and anyone who has to explain this project. Read top to bottom; it takes 5 minutes.

Live site: **https://vinxa-web-snowy.vercel.app** · Track: Vinxa Web · Team: Utsav Tripathi, Anant Tiwari

---

## 1. The problem

A team lead finishes a call and the next one starts in two minutes.

- Taking notes means not listening.
- Writing notes afterwards never happens.
- So decisions, owners and deadlines are lost.

Same problem for a teacher after mentor meetings, and for anyone told "you did this well, work on that" who writes it in a notebook and never looks again.

## 2. Our one-line answer

> **Open a tab. Start talking.** Live transcript while you meet, clean notes the moment you stop. Nothing to install.

## 3. What a user does

1. Opens the link. No sign-up, no download.
2. Confirms everyone in the meeting knows they are being recorded.
3. Presses **Record**, waits for the banner to say "Recording and transcribing", and talks.
4. Watches words appear live, with Speaker 1 / Speaker 2 and times.
5. Presses **Stop**. Notes are already mostly written, so they appear quickly.
6. Shares a read-only link, downloads Markdown or PDF, or deletes everything.

## 4. What makes ours different

Five things other notetakers do not do together.

| | What it does | Why it matters |
|---|---|---|
| **Proof on every note** | Each decision and task links to the exact transcript line | The AI can be wrong; a user can check it in one click |
| **Clash warnings** | "Submit by Tuesday" then "do it after Monday" → the app asks which is right | Catches the mistake inside the meeting, not next week |
| **Notes while you talk** | Notes are built every 90 seconds, not after the call | Stop → notes in seconds, not minutes |
| **Next step for a task** | "Make a PPT" → a draft deck. "Take this medicine" → a checked link | Saves the work that comes after the meeting |
| **My growth** | Feedback said about you, kept privately, with one focus and check-ins | Replaces the notebook that gets lost |

## 5. How it works

![Architecture](../architecture/architecture.png)

Three parts:

1. **The browser** captures the microphone or a shared meeting tab, cuts the audio into 100 ms pieces, and streams them straight to the speech service.
2. **Our server** hands out a short-lived speech token, stores text, and talks to the AI.
3. **Storage and outside services:** Postgres for text, an AI model for notes, and Discord, Telegram or Jira when the user sends something.

**The key design choice:** audio goes from the browser **directly** to the speech service. It never passes through our server. That keeps it fast, cheap and private, and means more users do not slow our server down.

## 6. How the data flows

![Data flow](../architecture/dataflow.png)

In words:

1. Everyone is told → the recorder confirms consent.
2. Browser captures audio → streams it to speech-to-text.
3. Words come back with speaker and time → shown live.
4. Finished lines are saved every 3 seconds, so nothing is lost if the page reloads.
5. Every 90 seconds the AI updates the notes using only the new lines.
6. On Stop, only the last lines are read, then the summary is written.
7. Anything the AI is unsure about is shown as a question for a person to answer.

## 7. Privacy, in one breath

- **We do not store recordings.** Audio is streamed and thrown away.
- **The one exception** is a short clip (up to 30 seconds) that the user chooses to save, for example when money is promised. It is opt-in, needs a click, and only the owner can play it.
- **Consent first:** you cannot record without confirming everyone knows. We give a message to paste into the chat.
- **Private stays private:** the growth list and task drafts never appear on a share link.
- **Delete means delete:** the meeting, transcript, notes, clips and share link all go.
- **We do not train AI on your meetings and we do not show ads from them.**

## 8. What we chose, and why

| Decision | Why | What we gave up |
|---|---|---|
| One user: a team lead on back-to-back calls | Sharp scope beats a long feature list | Other audiences |
| Web, no install | Work laptops block installs; judges can try it instantly | Desktop app audio |
| Audio skips our server | Lower delay, lower cost, scales | Processing audio ourselves |
| Mic and tab kept separate | We know for certain who is "me" | Possibly higher speech cost |
| Proof line on every note | AI makes mistakes; users must be able to check | A little more prompt work |
| Flag, never decide | "By Tuesday" and "after Monday" can both be true | Not fully automatic |
| Services behind adapters | Credits and prices change at a hackathon | A little extra code |
| Thin working loop first | "If it does not run live, it does not count" | Early polish |

## 9. Measured, not guessed

Tested on the live site on 4 December 2026 with two computer voices:

| | Result |
|---|---|
| Transcription | 6 of 6 sentences correct |
| Speakers | Two voices separated correctly |
| **Delay** | **0.4 s typical, 0.8 s worst** (the rule is under 2 s) |
| Start-up | About 3 s from Record to live words |
| AI notes after Stop | 11 s, including saving and loading the page |
| Clash warning | Appeared during the meeting, naming both quotes |
| Automatic tests | 33 unit tests, 26 browser checks, all passing |

What the AI produced from that test conversation:

- **Summary:** "The team confirmed the Friday launch date... There is a request to submit the report, but the exact deadline is unclear."
- **Decision:** Launch on Friday
- **Action:** Send the final copy to the design team, owner Speaker 1, due Wednesday
- **Warning:** "Is the report due by Tuesday or after Monday?" with both quotes

## 10. Scale and cost

- Our server never carries audio, so load stays small. More copies can be added.
- The first real limit is the speech provider's connection limit.
- Text is small: roughly 50 to 200 KB per meeting hour.
- Old transcripts are cleaned up after 6 months (changeable), keeping notes and the lines that prove them.
- Live notes cost more than one summary at the end, so the model choice is a cost lever.

## 11. Questions the jury will ask

| Question | Answer |
|---|---|
| Other notetakers exist. Why yours? | No install, no bot joining the call, notes you can verify, no stored recordings. |
| How accurate is it? | Give the numbers in section 9 and the conditions. Say what fails: noise and people talking over each other. |
| Where does the data go? | Text in our database. Audio only to the speech provider, not stored by us. |
| What if the AI invents a task? | Every item shows its source line. We never guess an owner. |
| Does it scale? | Audio never touches our server. The first limit is the provider's connection limit. |
| What would you build next? | Accounts and teams, more integrations, search by meaning. |

## 12. Demo script, 5 minutes

Full runbook with the exact lines to say: [DEMO.md](DEMO.md).

| Time | Do this |
|---|---|
| 0:00 | Name the user: a team lead with back-to-back calls |
| 0:30 | Open the link, consent, press Record, **wait for "Recording and transcribing"** |
| 0:45 | Two-person conversation with one decision, two tasks, and a clashing deadline |
| 2:00 | Point at the clash warning while it is on screen |
| 2:45 | Stop. Notes appear. Click a decision and jump to the proof line |
| 3:30 | Rename a speaker, open the share link on a phone |
| 4:00 | Delete; show the share link is dead |
| 4:30 | One slide: architecture and cost |

**Backups:** phone hotspot, second laptop, recorded video (allowed only if the venue network fails).

## 13. Repo map

| Folder | What is in it |
|---|---|
| `app/` | Screens and server routes |
| `components/` | Recorder, transcript, notes, flags, growth |
| `lib/` | Speech client, audio capture, AI, database, export |
| `architecture/` | Both diagrams and who-gets-what-data |
| `tests/`, `e2e/` | Unit tests and browser tests |
| `docs/` | Plan, requirements, this page |

## 14. Honest status

Working on the live site: recording, live transcript, speaker labels, saving, sharing, search, export, delete, growth list, briefing.

Also working live, measured 4 December 2026: AI notes, decisions, action items with owners and dates, and the clash warning. Notes appeared 11 seconds after Stop.

**Not proven yet:** real human voices in a noisy room, Microsoft Edge, a real Zoom or Teams call, and real messages to Discord, Telegram or Jira.

Do not claim anything in this section as working until it has been tested.
