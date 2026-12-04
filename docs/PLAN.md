# Winning Plan: EscapeVelocity, Vinxa Web track

Team: Utsav Tripathi, Anant Tiwari. Draft v1, 2026-12-04.

Related: [PRD](PRD.md) · [Requirements](REQUIREMENTS.md) · [Architecture](ARCHITECTURE.md) · [Why / What / How](WHY.md)

## 0. Open blockers (clear these first)

| # | Blocker | Why it matters | Action |
|---|---|---|---|
| 1 | Team of 2 is fine (confirmed by Utsav, 2026-12-04), though the posted rules say 3–5 | Avoid a surprise at check-in | Keep the organisers' confirmation in writing. |
| 2 | Build window dates are unknown | The schedule below uses percentages until we know. | Get date, start, freeze, demo times. |
| 3 | "All code is written during the build window" | Early code can disqualify us. | Before the window: documents, accounts, practice only. No product code in the repo. |
| 4 | GitHub repo is public and Anant is not a collaborator | Pushing now shows our strategy to other teams. | Utsav is making it private. Add Anant. Make it public before code freeze. |
| 5 | Which STT and LLM credits are provided? | Decides the providers. | Ask organisers. Until then, keep both swappable. |

## 1. How we win: follow the rubric

| Criterion | Weight | Our answer | Proof shown to jury |
|---|---|---|---|
| Working product | 30% | End-to-end loop working early, then only hardening | Live demo, no slides first |
| Product thinking | 20% | One user, written non-goals, written trade-offs | PRD and decision log |
| Transcription quality | 15% | Separate mic and tab audio, speaker rename, measured lag | On-screen lag meter, test results table |
| Experience and design | 15% | One button to start, no sign-up, plain error messages | A stranger uses it at the booth without help |
| Privacy and trust | 10% | Consent first, red recording banner, no full recordings, real delete | Delete a meeting and show the share link is dead |
| Showcase | 10% | A rehearsed 5-minute story | "Notes ready before your next meeting" |

## 2. Our three differentiators

Build these only after every must-have works.

1. **Proof for every note.** Each decision and action item links to the exact transcript line and time. Users can check the AI instead of trusting it.
2. **Speed you can see.** A live lag number while recording and "Notes ready in N seconds" after stop.
3. **Trust by design.** No full recordings (only opt-in short clips), one-click permanent delete, share links that can be switched off.

## 3. Task split

Assumption: we do not yet know each person's strengths. Swap if needed.

| Owner | Roles | Work |
|---|---|---|
| **Utsav** | Product lead, app engineer | PRD, scope cuts, UI, consent and recording indicator, live transcript view, notes page, share page, search, export, delete, pitch |
| **Anant** | AI/speech engineer, platform engineer | Mic and tab capture, streaming STT, speaker labels, summary prompt, database, API, deployment, latency and accuracy tests |
| **Both** | Tester, designer, showcase | Real-speech testing (each checks the other's work), booth. Utsav: visual design, privacy note, demo video. Anant: architecture diagram |

Rule for working in parallel: agree the data shapes first (see Architecture, "Contract"). Utsav builds the UI against fake transcript data while Anant builds the real stream.

## 4. Schedule (percent of the build window)

| By | Checkpoint (must be true) | Utsav | Anant |
|---|---|---|---|
| Before kickoff | Accounts, keys, tools, test audio ready. PRD drafted | PRD, screen sketches | Compare STT providers by hand, outside the repo |
| Kickoff + product sprint | Mentor signs off PRD | Get sign-off | Confirm providers |
| 10% | Skeleton deployed to a public URL | App shell | Deploy, database |
| **35%** | **Thin loop works: mic → live text → notes** (ugly is fine) | Live view | Capture, STT, summary |
| 60% | All must-ship items work, including tab audio | Share, export, delete, search | Tab audio, speaker labels, autosave |
| 75% | Tested with real speech, worst problem fixed | UI polish, errors | Measure lag and accuracy |
| 85% | Feature freeze. Stretch only if everything is green | README, PRD final | Rate limits, privacy check |
| 100% | Code freeze: video recorded, repo public | Demo video | Clean-machine run of README |

**Cut order if we fall behind:** Jira webhook → ask past meetings → multi-language → highlight. Never cut a must-have.

## 5. Stretch goals: all four in scope, built in this order

Start them only after every must-have is verified.

1. Highlight a moment (cheap, looks great in a demo)
2. Multi-language (mostly a provider setting; test Hindi + English before claiming it)
3. Send action items to Jira / Azure DevOps by webhook
4. Ask questions of past meetings

## 6. Git working rules

- `main` always deploys and always works.
- Branches: `utsav/<task>`, `anant/<task>`. Small pull requests, merged the same day.
- Commit message starts with the requirement ID, for example `W-02: stream transcript`.
- Never commit API keys. Keys live in `.env.local`; `.env.example` lists the names only.
- Tag `demo-ready` on the last tested commit.

## 7. Testing

| Test | Method | Target |
|---|---|---|
| Lag | Time from end of a spoken word to its appearance, 5-minute run | 95% under 2 s |
| Accuracy | Word error rate on the provided sample audio | Under 10% on clear English |
| Speakers | Two people, count lines with the correct label | 90% or better in a quiet room |
| Noise, accents, crosstalk | Play background noise, talk over each other | Record results, fix the worst |
| Long meeting | 45-minute recording | No lost lines, notes still generate |
| Failure | Turn Wi-Fi off mid-meeting, refresh the tab, deny mic, share a tab without audio | Clear message, saved lines survive |
| Browsers | Desktop Chrome and Edge, Mac and Windows | Every must-have passes |
| First-time user | Someone new, no instructions | Recording within 30 seconds |

## 8. Demo plan (5 minutes + 3 minutes questions)

| Time | Show |
|---|---|
| 0:00 | The user: a team lead with back-to-back calls |
| 0:30 | Open link, consent, hit record |
| 0:45 | Live two-person talk that contains one decision and two action items; lag meter visible; highlight one moment |
| 2:45 | Stop. Notes appear. Click a decision, jump to its proof line |
| 3:30 | Rename Speaker 1, open the share link on a phone, export |
| 4:00 | Delete; share link stops working |
| 4:30 | Architecture and cost on one slide |

**Backups:** phone hotspot, second laptop, tested external mic, recorded video (allowed only if the venue network fails).

**Booth:** a "Try with sample audio" button, a QR code for the share link, and automatic deletion of guest data at the end of the day.

## 9. Risks

| Risk | Plan |
|---|---|
| Speaker labels fail with two people on one mic in a noisy hall | Test early with that exact setup, use a good mic, allow rename and per-line correction |
| Tab audio missing (desktop Zoom/Teams app, or "share tab audio" not ticked) | Detect no audio, show a fix message; tell users to join in the browser |
| Speakers echo into the mic, so lines appear twice | Echo cancellation, recommend headphones, test it |
| Venue network drops | Autosave lines, reconnect automatically, hotspot |
| Strangers abuse our public link and burn credits | Rate limit, maximum meeting length, daily spend cap |
| LLM invents an action item or owner | Require a source line for each item; owner is "Unassigned" if not said |
| Too much scope | Cut order above |
