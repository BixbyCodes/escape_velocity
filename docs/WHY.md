# Why, What, How: presentation notes

Add one row to the decision log whenever we decide something.

## The 30-second story

**Why:** People in back-to-back calls cannot listen and take notes at once, so decisions get lost.
**What:** A web page that writes the transcript live and gives clean notes when the call ends. Open a tab, start talking.
**How:** The browser captures the mic or meeting tab, streams it to speech-to-text, and an AI turns the transcript into a summary, decisions and action items, each linked to the line that proves it.

**Our real moment:** "Someone tells me my plus and minus points, I write them in a notebook, and then I lose track." (Utsav) We want to remind people and help them improve. (Memory features are proposed, not yet confirmed.)

## Decision log

| # | What we decided | Why | How | What we gave up |
|---|---|---|---|---|
| 1 | One user: a team lead on back-to-back calls | A sharp user keeps scope small | PRD | Other audiences |
| 2 | Web, no install, no sign-up | Start in seconds; work laptops often block installs | Browser capture APIs | Desktop app audio, cross-device history |
| 3 | Do not store full recordings (changed by #19) | Less sensitive data, lower cost | Stream and discard; keep text | Replay |
| 4 | Audio goes straight to STT | Lower lag, cheaper, scales | Short-lived token | Audio processing on our server |
| 5 | Keep mic and tab separate | Better speaker labels | Two streams | Possible higher STT cost |
| 6 | Proof link on every note | AI can be wrong; users must be able to check | Segment IDs in notes | Slightly more prompt work |
| 7 | Providers behind adapters | Credits and prices can change | One interface each | A little extra code |
| 8 | Thin end-to-end loop first | "If it does not run live, it does not count" | 35% checkpoint | Early polish |
| 9 | Aim to ship all four stretch goals | Team wants the full brief | After every must-have is verified, in plan order | Time for extra polish |

## Decisions during the build

| # | What | Why | How | What we gave up |
|---|---|---|---|---|
| 10 | Notes grow during the meeting | Ready quickly after stop | Every 90 s, sooner when a day or deadline is said | More AI cost |
| 11 | Flag, never decide | "By Tuesday" and "after Monday" can both be true | Show both quotes; a person confirms | Not fully automatic |
| 12 | Feedback kept only when accepted, private, no scores | People can be hurt by AI judgement | Suggestions from words actually said | No ratings or dashboards |
| 13 | Clean old transcripts, keep proof | We cannot keep everything for ever | After 6 months (changeable) delete lines that prove nothing | Full replay of old talk |
| 14 | Reminders through calendar, Discord, Telegram | Meet people where they look | Links and the user's own webhook or bot | No automatic timed push |
| 15 | Tips about the meeting, not about people | Useful without judging anyone | Simple rules, no AI | Deeper coaching |
| 16 | No AI training on transcripts, no product suggestions | Private talk; consent and child data law | We do neither | Possible revenue |
| 17 | Task help for anything said aloud, opt-in | Save the follow-up work | AI marks the right tool; person clicks | Fully automatic sending |
| 18 | Medicine needs the prescriber's check | A misheard drug name can harm someone | Editable name and a tick box before any link | Instant delivery to patients |
| 19 | Save short audio of important moments | Keep a record of promises, such as money owed | Opt-in, last minute in memory, Save click, owner only | The simple "we never store audio" promise |

Say "saved moment", not "legal proof". Pitch: "We don't keep your recordings, only the short moments you choose to save."

Before saying "we do not train on your data" on stage, check the speech and AI providers' own data settings.

## Likely jury questions

| Question | Answer |
|---|---|
| Other notetakers exist. Why yours? | No install or bot joining, notes you can verify, no stored audio. Do not claim we are the only one. |
| How accurate is it? | Give our measured numbers and the conditions. Say what fails: noise, crosstalk. |
| Where does the data go? | Text in our database; audio to the speech provider; we store only short clips the user chose to save. |
| What does a meeting cost? | Give the measured figure per hour. |
| Does it scale? | Server never carries audio; first limit is the provider's connection limit. |
| What if the AI invents a task? | Every item shows its source line; no owner is guessed. |
| What would you build next? | Accounts and teams, more integrations, search by meaning. |
