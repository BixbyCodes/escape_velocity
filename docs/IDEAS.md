# Two core ideas: research notes

As of 2026-12-04: both ideas were confirmed and built (tested with simulated AI only). Notes below are the research behind them.

## Idea 1: notes grow during the meeting, final notes arrive fast

- As built: about every 90 seconds, send the transcript with new lines marked, plus the current list. Only changes come back.
- The AI adds or updates items, each with a proof line.
- On stop: process the last lines and write the summary. Target under 10 s (not measured).
- Risk: an early mistake carries forward. Keep proof lines; optionally re-check against the full transcript afterwards.

## Idea 2: catch contradictions

"Submit by Tuesday" followed later by "do it after Monday" is not strictly a contradiction: Tuesday satisfies both. Flag three kinds and let people decide:

| Kind | Meaning |
|---|---|
| Changed | Someone clearly revised it |
| Conflict | Both cannot be true and nobody acknowledged it |
| Unclear | Could both be true, but people may read it differently |

Show both quotes with their times and ask for confirmation. The AI never picks silently. Compare within the same task only.

## Cost estimate for idea 1 (not measured)

About 15 updates in a 30-minute meeting, roughly 2k input and 1k output tokens each: about US$0.40 with Claude Opus 5.5, about US$0.02 with Claude Haiku 5.5. Quality of the cheaper model is untested.

## What research found (web search, mostly unverified)

- Others already claim contradiction detection (for example [Universal Context](https://universalcontext.ai/features/meeting-intelligence)), so we should not say we are the first.
- Progressive note-taking beat chunked summaries in a [customer-support study](https://arxiv.org/pdf/2510.06677) (not meetings).
- A legitimate revision can be [mistaken for a contradiction](https://arxiv.org/pdf/2605.16650).
- Judging agreement and disagreement in meeting transcripts is still hard for LLMs ([TU Delft thesis](https://repository.tudelft.nl/file/File_58d0119f-dba9-4952-bf17-b4ee44e54632)).
- Found no independent test of live deadline-change detection.

## Open questions

- Show a flag during the meeting, or only in the final notes? Live is more impressive but distracting if wrong.
- What false-alarm rate is acceptable? Test with a scripted conversation.
