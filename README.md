# Vinxa Web

EscapeVelocity hackathon, Vinxa Web track.

- Team: Utsav Tripathi, Anant Tiwari
- Pass code: ESCAPEVE-PRNEGA

Open a tab and start talking: live transcript with speaker labels, notes that grow during the meeting,
warnings when statements clash, next steps for tasks said aloud (slides, calendar, message, medicine check),
and a private list of feedback to work on. Nothing to install for users.

Live: https://vinxa-web-snowy.vercel.app

[Architecture and data flow](architecture/README.md)

## Run it

Needs Node.js 22 or newer.

```bash
npm install
cp .env.example .env.local   # fill in keys, see below
npm run dev                  # http://localhost:3000
```

| Setting | Meaning |
|---|---|
| `DEEPGRAM_API_KEY` | Live speech-to-text |
| `ANTHROPIC_API_KEY` or `GEMINI_API_KEY` | Notes, flags, slides, task help, feedback, questions about past meetings. Claude is used if both are set |
| `NOTES_MODEL` | Optional. Default `claude-opus-5-5`, or `gemini-3.5-flash` on Gemini |
| `STT_PROVIDER=mock`, `NOTES_PROVIDER=mock` | Run without keys. Output is **simulated** and labelled so on screen |
| `DATABASE_URL` | Postgres. Required when deployed; empty uses a local embedded database |
| `APP_URL` | Public address, used in links inside messages |

## Test it

```bash
npm run typecheck
npm test
npx playwright install chromium
npm run build && STT_PROVIDER=mock NOTES_PROVIDER=mock npx next start -p 3100
npm run e2e                  # in a second terminal
```

The browser test uses simulated speech and AI services. It checks this app, not the providers.

## Deploy

Any Node host with HTTPS and Postgres. Set the variables above in the host's settings, then `npm run build` and `npm start`.

## How it works

Audio goes from the browser straight to the speech service using a short-lived token. Full recordings are never
sent to or stored by our server. The one exception is opt-in: a clip of up to 30 seconds that the user chooses to
save (for example when money is promised). Text and notes are stored in Postgres. Share links are read-only and can be switched off.
Growth points are private and never appear on a share link or export.

## Known limits

- A saved clip shows what was heard. It is not by itself legal proof.
- Only the last minute of audio is held in memory; unsaved clips are lost when recording stops.
- Task help is a draft. Speech recognition can mishear names, including medicine names; a person must check.
  Not approved or suitable for real medical use: demonstrate with made-up data only.
- `npm audit` reports a flaw in `image-size`, used by the PowerPoint library for pictures. Our slides are text only.
- No sign-up: meetings belong to one browser. Clearing its data loses access.
- Tab audio needs a Chrome or Edge tab with "Also share tab audio" turned on. Desktop meeting apps are not captured.
- Rate limits are per server process.
