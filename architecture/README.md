# Architecture and data flow

## Architecture

![Architecture](architecture.png)

Our server gets the short-lived token from Deepgram with the secret key, so the key never reaches the browser.

Share-link viewers reach only the read-only meeting page. Calendar, email and web links open in the user's browser when clicked.

## Data flow

![Data flow](dataflow.png)

## What goes to whom

| Receiver | What it gets | When |
|---|---|---|
| Speech-to-text (Deepgram) | Audio | While recording, not while paused |
| AI model (Claude) | Transcript text and speaker names; for questions, matching lines and notes | Live notes, stop, and when a button asks |
| Our database | Text: transcript, notes, highlights, growth points, settings. Audio only for clips the user saved | During and after the meeting |
| Share-link viewer | Notes, transcript, confirmed points. No growth data, no task drafts | Only while sharing is on |
| Discord, Telegram, Jira, Azure DevOps | Notes, tasks or the chosen focus | Only when the user sends, or turns on auto-send |
| Google Calendar, web search, email | The title or words in the link | Only when the user clicks |

Full recordings are never stored. The only audio kept is a short clip (up to 30 s) that the user saved. Outside services have their own retention rules; check them before making promises.

## Permissions

1. The recorder confirms that everyone was told, before any capture.
2. The browser asks for the microphone or tab.
3. Task help is a separate opt-in, off by default.
4. A medicine link appears only after the prescriber confirms the name and dose.
5. Audio clips are a separate opt-in, off by default, and each clip needs a click. The suggested message tells everyone.
6. Nothing is sent to another person or service without a click, except auto-send if the user switched it on.

Sources: [architecture.mmd](architecture.mmd), [dataflow.mmd](dataflow.mmd).
