# Architecture, data, cost and privacy (proposed)

## Diagram

```mermaid
flowchart LR
  subgraph Browser["Browser (Chrome / Edge)"]
    C[Consent + recording banner] --> M[Mic: getUserMedia]
    C --> T[Meeting tab: getDisplayMedia]
    M --> W[AudioWorklet: small audio chunks]
    T --> W
    UI[Live transcript and notes]
  end
  subgraph App["Our app (Next.js)"]
    K[Short-lived STT token]
    API[Meetings, notes, share, search, delete]
  end
  W -- audio over WebSocket --> STT[Speech-to-text provider]
  STT -- words, speakers, times --> UI
  K -. token .-> W
  UI -- final lines, saved as we go --> API
  API --> DB[(Postgres: text only)]
  API -- transcript on stop --> LLM[LLM provider]
  LLM -- summary, decisions, actions --> API
```

## Choices

| Part | Proposed | Reason | Alternative |
|---|---|---|---|
| Frontend + API | Next.js, TypeScript | One codebase, one deployment | Any modern framework |
| Capture | getUserMedia, getDisplayMedia, AudioWorklet | Built into the browser, no install | MediaRecorder |
| STT | Streaming provider behind our own small adapter; decide after credits are known | Providers can be swapped in one file | Self-hosted Whisper (needs GPU; live speakers are extra work) |
| LLM | Provided credits, behind an adapter, fixed JSON output | Reliable structure | |
| Database | Postgres with full-text search | Notes and search in one place | Provided demo environment, if different |
| PDF | Browser print with a print style | No extra library or server cost | PDF library |

## Speaker labels

- **Online meeting:** mic and tab stay as separate streams, so "me" and "others" are known for certain. The provider separates several voices inside each stream.
- **In the room (our stage demo):** only the provider can tell voices apart. This is the hardest part; test it first.
- Users can rename a speaker once (applies everywhere) and correct a single line.

## Contract (agree before parallel work)

```ts
type Segment = { id: string; meetingId: string; source: "mic" | "tab";
  speaker: number; startMs: number; endMs: number; text: string };

type Notes = { summary: string;
  decisions: { text: string; segmentIds: string[] }[];
  actions: { text: string; owner: string | null; due: string | null; segmentIds: string[] }[] };
```

Interim words are shown but not saved. Only final segments are saved.

## Data stored

| Data | Stored? | Where |
|---|---|---|
| Audio | **No** | Streamed to STT only |
| Transcript, notes, speaker names | Yes | Our database |
| Consent time | Yes | Our database |
| Owner secret and share ID | Yes (owner secret hashed) | Cookie and database |
| API keys | Server only | Environment variables |

## Cost estimate (unverified, check provider pages)

| Item | Per meeting hour, one audio stream |
|---|---|
| STT, Deepgram Nova-3 streaming with speaker labels (about $0.0097/min) | about $0.58 |
| STT, AssemblyAI streaming with speaker labels | about $0.27 |
| STT, Soniox real-time (vendor's own figure) | about $0.12 |
| LLM notes, Claude Opus 5.5 (about 16k input, 3k output tokens) | about $0.12 |
| LLM notes, Claude Haiku 5.5 (cheaper, quality to be tested) | under $0.01 |

STT figures come from web search results on 2026-12-04, mostly third-party pages that disagree with each other. Two streams (mic + tab) can double the STT cost. Claude prices are from Anthropic's list as cached 2026-11-03; token counts are our estimate.

Cost controls: open the second stream only when a tab is shared, stop streaming when paused, one LLM call per meeting, maximum meeting length, daily spend cap.

## Scalability

- Audio goes from the browser straight to STT, so our server load stays small.
- The server holds no session state, so more copies can be added.
- Likely first limit: the provider's simultaneous-connection limit. Check it before the booth.
- Long meetings: save lines in small batches; load transcripts in pages.
- Later: accounts and teams, a job queue for notes, search by meaning, data region choice.

## Security

- The browser gets a short-lived STT token, never the real key.
- Share links are long random IDs, read-only, can be switched off, hidden from search engines.
- Rate limits on token, notes and webhook routes.
- The transcript is untrusted input to the LLM: the LLM can only return notes, it cannot act.
- Webhook (S-03): user presses send; only HTTPS to allowed Jira / Azure DevOps hosts.

## Privacy and consent note (draft)

1. Before recording, the user must confirm that everyone has been told. We offer a message to paste into the meeting chat.
2. While recording or paused, a banner and the tab title show it.
3. We do not store full recordings. If the recorder allows it, a clip of up to 30 seconds is stored when they press Save. Audio is sent to the speech provider; the transcript is sent to the LLM provider. Their retention rules apply and we will state them once providers are chosen.
4. Delete removes the transcript, notes, highlights and share link from our database. It cannot remove files already exported or copies a viewer saved.
5. Anyone with the share link can read the notes until the owner switches it off or deletes.

## Added during the build

- **Live notes:** the AI reads the whole transcript with new lines marked and returns only the changes.
- **Cost of live notes (estimate, not measured):** about US$0.60 per 30 minutes with Claude Opus 5.5, more if days and deadlines are mentioned often. This can break the US$1.50 per hour target. `NOTES_MODEL=claude-haiku-5-5` would cost cents; quality untested.
- **Data size (estimate):** text only, roughly 50 to 200 KB per meeting hour. Each saved clip adds up to about 1.3 MB (at most 20 per meeting).
- **Cleanup:** after the chosen age, only notes, growth points and proof lines remain.
- **Sending:** only to Discord, Telegram, Atlassian and Azure DevOps addresses. Their secrets stay in the user's browser.
- **New tables:** `growth` (private points) and `owners` (cleanup setting).

## Deployment

It is a web app, deployed to a public HTTPS address. Browsers allow mic and tab capture only on HTTPS (or localhost).

- Host: the provided demo environment if it fits; otherwise Vercel for the app and a hosted Postgres (Neon or Supabase).
- Deploy a skeleton early, then every merge to `main` deploys.
- Keys are set in the host's environment settings, never in the repo.
- Every requirement is verified on the deployed site, not only on localhost.
- Before the demo: spend limits on, database reachable, full run on Chrome and Edge from another laptop.

## To verify before relying on it

- Chosen provider: browser token support, live speaker labels, Hindi + English, connection limit, data retention.
- Tab audio behaviour on Mac and Windows in both Chrome and Edge.
- Whether the "hosted demo environment" allows our stack.
