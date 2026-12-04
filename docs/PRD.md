# Vinxa Web: one-page PRD (draft for mentor sign-off)

**Product lead:** Utsav Tripathi (proposed) · **Mentor sign-off:** pending

## User

Priya, a team lead with back-to-back online and in-room meetings. (Persona is an example; replace with a real person we can talk to.)

**Job to be done:** "When a call ends, give me clean notes I can share before my next one starts."

## Problem

Taking notes means not listening. Writing them afterwards does not happen when the next call starts in two minutes, so decisions and owners get lost.

## Must-haves

- Open a link and record. No install, no sign-up.
- Consent prompt before capture; recording indicator always visible.
- Record the microphone and a shared meeting tab.
- Live transcript under 2 seconds behind, with speaker label and time on every line.
- On stop: summary, decisions, action items with owners.
- Read-only share link, Markdown/PDF export, text search across saved notes.
- Permanent delete.
- Desktop Chrome and Edge.

## Not building

- Mobile, Safari, Firefox
- Capturing audio from desktop meeting apps
- A bot that joins meetings
- Accounts, teams, billing
- Storing full recordings
- Editing the full transcript (only speaker names and labels)

## How we know it works

| Measure | Target |
|---|---|
| Transcript lag | 95% under 2 s |
| Notes ready after stop (30-minute meeting) | Under 20 s |
| Correct speaker label, two people, quiet room | 90% or better |
| Word error rate, clear English | Under 10% |
| New user starts recording unaided | Under 30 s |
| Running cost per meeting hour | Under US$1.50 |

Targets are goals, not results. We replace them with measured numbers after testing.

## Key trade-offs

- **No full recordings:** better privacy and lower cost. Only short clips a user saves, with an opt-in, can be replayed.
- **No sign-up:** fastest start; meeting history and search stay tied to one browser.
- **Hosted speech-to-text instead of self-hosted Whisper:** live speaker labels and low lag without running GPUs; audio goes to a third party, which we disclose.
