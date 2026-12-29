# Sarvam voice production

We used [Sarvam text-to-speech](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/rest-api) during development to record the four roles in the three office drills. Each of the nine languages has 36 scripted cues. The 324 bundled MP3s total just over 17 minutes.

The [fire drill](fire-drill.md) reuses two of those cues. An installed device voice can read additional warnings and the [flood](flood-drill.md) volunteer’s reply. These messages stay visible even without audio. The [standalone build](../README.md#run-locally) lets you finish all five drills offline.

[Dialogue](../src/dialogue.json) assigns each line an actor and caption. [Narration](../src/game/narration.ts) uses the [clip lengths](../src/voice-duration.json) to queue replies. Urgent instructions take priority and queued hints expire when their action is complete. The audio engine positions the two coworkers relative to the player.

## Cast

These are the speaker IDs from the [Sarvam voice catalogue](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/voices). Two roles share a speaker in Bengali and Gujarati. The device voice also goes through a separate audio filter.

| Language | Mira | Arun | Coach | AED |
| --- | --- | --- | --- | --- |
| English · en | roopa_en_conversational | dev_en_conversational | aparna_en_edtech | girish_en_documentary |
| Hindi · hi | roopa_hi_conversational | aditya_hi_conversational | ritu_hi_edtech | anand_hi_documentary |
| Bengali · bn | roopa_bn_conversational | arnab_bn_conversation | bimal_bn_suspense | roopa_bn_conversational |
| Marathi · mr | ishita_mr_conversational | nilesh_mr_conversation | neha_mr_narration | soham_mr_narration |
| Gujarati · gu | pooja_gu_conversational | bhavik_gu_conversation | pooja_gu_customer | bhavik_gu_conversation |
| Tamil · ta | nila_ta_customer | arun_ta_customer | meenakshi_ta_narration | senthil_ta_documentary |
| Telugu · te | pooja_te_conversation | charan_te_companion | lavanya_te_narration | raviteja_te_narration |
| Kannada · kn | chaitra_kn_conversation | chetan_kn_conversation | hamsa_kn_narration | manjunath_kn_ivr |
| Malayalam · ml | anagha_ml_companion | midhun_ml_companion | nimisha_ml_companion | sreejith_ml_customer |

## Mix and timing

The bundled speech is mono MP3 at 24 kHz and 64 kbps. We measured each decoded clip, targeted −18 LUFS for speech and checked the final peaks. The game lowers room noise during speech and keeps the practice beat audible. The Sound menu has master and effects levels, spoken dialogue and captions.

A change of language during a pause preserves the conversation queue. The game accepts immediate input while a cue plays. Short-lived prompts expire when the action is complete. The final reply can hold the results screen long enough to finish speaking.

## Revising dialogue

1. Edit the script across the affected languages. Keep the cue IDs and actor assignments aligned.
2. Run `npm run voices -- en` with any code from the table to validate a pack and count characters locally.
3. For a new recording, set `SARVAM_API_KEY`, `SARVAM_MODEL` and the appropriate `SARVAM_SPEAKER_MIRA`, `SARVAM_SPEAKER_ARUN`, `SARVAM_SPEAKER_COACH` and `SARVAM_SPEAKER_AED` in a private shell. Keep credentials outside client code, browser environment variables and version control.
4. Only `npm run voices -- en --generate` (or its language equivalent) sends billable requests. It generates the entire pack except for files already present under `voice-drafts/en/`. To replace one line, first copy that language’s approved clips into the draft folder and remove just that line’s draft. Check the count in a dry run before generating.
5. Check pronunciation, pacing and volume with a fluent speaker. Copy approved clips into `src/voices/<language>/`, update their measured durations in seconds, and run the unit and browser tests.

The game never needs access to production credentials. If a bundled clip cannot play, the audio engine can use a matching local device voice. Missing audio also enables captions for that line. Automated timing checks cannot validate pronunciation or medical translation.
