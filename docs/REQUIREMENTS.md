# Requirements tracker

Owner: **U** = Utsav, **A** = Anant, Team of two.
Status: `Todo` → `Doing` → `Built` (passes tests with **simulated** speech and AI) → `Done` (works with real services) → `Verified` (the other person ran the check on the deployed site).
A requirement counts only when `Verified` on the deployed site.

## Required on every track

| ID | Requirement | Owner | Acceptance check | Status |
|---|---|---|---|---|
| M-01 | Live transcript during the conversation | A + U | Words appear while talking | Built |
| M-02 | Speaker labels (at least Speaker 1 / 2) | A | Two voices get two labels | Built (real voices untested) |
| M-03 | Summary, decisions, action items with owners on stop | A | Scripted talk yields the planned items | Built |
| M-04 | Text search across saved notes | U | A word from an old meeting finds it | Built |
| M-05 | Export as Markdown or PDF | U | Downloaded file opens and is complete | Built |
| M-06 | Permanently delete recording and transcript | U + A | Database rows gone, share link returns "not found" | Built |
| M-07 | Consent prompt before capture | U | Cannot record without accepting | Built |
| M-08 | Visible recording indicator at all times | U | Banner and tab title show recording, also when paused | Built |

## Web track must ship

| ID | Requirement | Owner | Acceptance check | Status |
|---|---|---|---|---|
| W-01 | Record from microphone | A | Transcript from mic | Built |
| W-02 | Record from a shared browser tab | A | Transcript from a meeting tab | Built (tab capture tested in Chromium) |
| W-03 | Streaming lag under 2 s | A | Measured, 95th percentile | Todo |
| W-04 | Speaker label and timestamp on every line | A + U | No line missing either | Built |
| W-05 | Summary, decisions, action items when recording stops | A | Same as M-03, automatic | Built |
| W-06 | Shareable read-only link | U | Opens in a private window, no edit or delete | Built |
| W-07 | Works on desktop Chrome and Edge | U + A | Full run on both | Todo |
| W-08 | No install | U | Link only; no extension or download | Built |

## Stretch (all four in scope; start after all M and W are Verified)

| ID | Requirement | Owner | Order | Status |
|---|---|---|---|---|
| S-01 | Highlight a moment live, jump to it later | U | 1 | Built |
| S-02 | Multi-language transcription | A | 2 | Built (no real audio tested) |
| S-03 | Send action items to Azure DevOps / Jira by webhook | A | 3 | Built (not tried on real Jira / DevOps) |
| S-04 | Ask questions of past meetings | A | 4 | Built |

## Our additions (confirmed 2026-12-04)

| ID | Requirement | Owner | Acceptance check | Status |
|---|---|---|---|---|
| P-01 | Speaker names, ask across meetings, "last meeting" briefing with facts | U + A | Briefing shows last notes and open tasks | Built |
| P-02 | Open tasks carry forward until ticked, each with proof | A | Unticked task appears in the briefing | Built |
| P-03 | Private strengths / to-work-on list, only what the user accepts | U + A | Never visible on a share link | Built |
| P-04 | Focus reminder: in-app card, Google Calendar, .ics, Discord, Telegram | U | Reminder arrives in a real account | Built (no real account tried) |
| P-05 | Notes grow during the meeting; stop only reads the new lines | A | Final notes under 10 s with real AI | Built (speed unmeasured) |
| P-06 | Flag changed / conflicting / unclear statements; a person decides | A | Scripted clash is flagged; normal talk is not | Built (real AI untested) |
| P-07 | Clean old transcripts, keeping proof lines (default after 6 months) | A | Old meeting keeps only proof lines | Built |
| P-08 | Meeting tips without AI: no owner, no deadline, uneven talk | U | Shown to the owner only, never on a share link | Built |
| P-09 | Slides drafted when mentioned, downloaded as PowerPoint | A | Download opens in PowerPoint | Built |
| P-10 | Next step for spoken tasks: calendar, message, search, medicine | A + U | Medicine link only after the prescriber confirms | Built (real AI untested) |
| P-11 | Task help is opt-in, off by default | U | Without the tick, nothing is drafted or stored | Built |
| P-12 | Save a short audio clip of an important moment (opt-in) | A + U | Saved only on click; owner can play; gone after delete | Built (real voices untested) |

Not built: a timeline per named person other than the user, and reminders that arrive on their own while the app is closed (a calendar event covers this).

## Our own quality requirements

| ID | Requirement | Owner | Acceptance check |
|---|---|---|---|
| N-01 | Easy: one main button, plain error messages | U | New user records within 30 s |
| N-02 | Cost: under US$1.50 per meeting hour | A | Calculated from provider usage |
| N-03 | Scalable: audio does not pass through our server; server keeps no session state | A | Architecture review, two meetings at once |
| N-04 | Reliable: lines saved during the meeting; reconnects | A | Refresh and Wi-Fi tests |
| N-05 | Secure: keys only on server, unguessable share links, rate limits | A | Check browser bundle and network tab |
| N-06 | Proof links from each decision and action item | U + A | Click jumps to the right line |

## Showcase kit

| ID | Deliverable | Owner | Status |
|---|---|---|---|
| D-01 | Working product, live | U + A | Todo |
| D-02 | One-page PRD, mentor signed | U | Drafted |
| D-03 | Architecture diagram including data storage | A | Done: architecture/ folder |
| D-04 | 3-minute demo video with one real conversation | U | Todo |
| D-05 | Public repo with source and a README someone else can follow | A | Drafted |
| D-06 | Privacy and consent note | U | Drafted in ARCHITECTURE |
| D-07 | Latency and accuracy notes | A | Todo |
| D-08 | Persona and job-to-be-done | U | Drafted in PRD |
| D-09 | 5-minute stage demo, 3 minutes questions. Must show: live two-person conversation, words appearing in real time, then the shared notes link | All | Todo |
| D-10 | Booth demo | All | Todo |
| D-11 | Submit the public GitHub repo on the event portal with the team pass code (code is also in README.md, pushed at Utsav's request) | U | Todo |

## Event rules

| ID | Rule | Status |
|---|---|---|
| R-01 | Team size (posted rule: 3–5) | 2 members, confirmed OK by Utsav |
| R-02 | Exactly one track (Web) | Met |
| R-03 | Product lead named before kickoff | Proposed: Utsav |
| R-04 | All code written during build window (libraries and open models allowed) | Follow |
| R-05 | Mentor signs off PRD before build sprint | Pending |
| R-06 | Runs live; recorded fallback only if venue network fails | Follow |
