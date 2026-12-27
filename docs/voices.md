# Sarvam voice production

The three languages each have 36 scripted cues for the same four roles. We generated the speech with [Sarvam text-to-speech](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/rest-api) during development. Gameplay uses the bundled MP3s. A player can finish all three scenarios offline.

[Dialogue](../src/dialogue.json) assigns each line an actor and caption. [Narration](../src/game/narration.ts) uses the [clip lengths](../src/voice-duration.json) to queue replies. Urgent instructions take priority and queued hints expire when their action is complete. The audio engine positions the two coworkers relative to the player.

| Role | English | Hindi | Bengali |
| --- | --- | --- | --- |
| Mira | roopa_en_conversational | roopa_hi_conversational | roopa_bn_conversational |
| Arun | dev_en_conversational | aditya_hi_conversational | arnab_bn_conversation |
| Coach | aparna_en_edtech | ritu_hi_edtech | bimal_bn_suspense |
| AED | girish_en_documentary | anand_hi_documentary | roopa_bn_conversational |

## Revising dialogue

1. Edit the script in all three languages. Keep the cue IDs and actor assignments aligned.
2. Run `npm run voices -- en`, `npm run voices -- hi` or `npm run voices -- bn` to validate a pack and count characters locally.
3. For a new recording, set `SARVAM_API_KEY`, `SARVAM_MODEL` and the appropriate `SARVAM_SPEAKER_MIRA`, `SARVAM_SPEAKER_ARUN`, `SARVAM_SPEAKER_COACH` and `SARVAM_SPEAKER_AED` in a private shell. Keep credentials outside client code, browser environment variables and version control.
4. Only `npm run voices -- en --generate` (or its language equivalent) sends billable requests. It generates the entire pack except for files already present under `voice-drafts/en/`. To replace one line, first copy that language’s approved clips into the draft folder and remove just that line’s draft. Check the count in a dry run before generating.
5. Check pronunciation, pacing and volume. The shipped clips are mono MP3 at 24 kHz and 64 kbps. Copy approved clips into `src/voices/<language>/`, update their measured durations in seconds, and run the unit and browser tests.

The game never needs access to production credentials. If a bundled clip cannot play, the audio engine can use a matching local device voice. Captions are available independently.
