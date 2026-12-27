// Offline production tool. Dry-run by default, writes only to ignored drafts.
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
const lines = JSON.parse(
  await readFile(new URL("../src/lines.json", import.meta.url), "utf8"),
);
export function plan(lang) {
  const { alert, tips, wrong, holding, done } = lines[lang];
  return {
    alert,
    holding,
    done,
    ...Object.fromEntries(tips.map((t, i) => ["hint" + i, t])),
    ...wrong,
  };
}
async function produce(lang) {
  if (!Object.hasOwn(lines, lang)) throw Error("Choose en, hi or bn.");
  const script = Object.entries(plan(lang));
  const folder = new URL("../voice-drafts/" + lang + "/", import.meta.url);
  const live = process.argv.includes("--generate");
  if (!live) {
    console.log(
      lang,
      script.length,
      "lines,",
      script.reduce((n, [, s]) => n + s.length, 0),
      "characters. Dry run. No requests sent.",
    );
    return;
  }
  const {
    SARVAM_API_KEY: key,
    SARVAM_MODEL: model,
    SARVAM_SPEAKER: speaker,
  } = process.env;
  if (!key || !model || !speaker)
    throw Error(
      "Set SARVAM_API_KEY, SARVAM_MODEL and SARVAM_SPEAKER in your local environment.",
    );
  await mkdir(folder, { recursive: true });
  for (const [id, text] of script) {
    const file = new URL(id + ".mp3", folder);
    if (
      await access(file).then(
        () => true,
        () => false,
      )
    )
      continue;
    const res = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(30000),
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": key,
      },
      body: JSON.stringify({
        text,
        language_code: lang + "-IN",
        speaker,
        model,
        output_audio_codec: "mp3",
      }),
    });
    if (!res.ok)
      throw Error(
        "Speech request failed for " + id + " (HTTP " + res.status + ").",
      );
    const { audios } = await res.json();
    if (!audios?.[0]) throw Error("No audio returned for " + id);
    await writeFile(file, Buffer.from(audios[0], "base64"), { flag: "wx" });
    console.log("Saved", lang, id);
  }
}
await produce(process.argv[2] ?? "en");
