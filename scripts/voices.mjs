// Run with "npm run voices -- hi" to check a pack. Only --generate can send text.
// SARVAM_SPEAKER_MIRA, _ARUN, _COACH and _AED override SARVAM_SPEAKER.
import fs from "node:fs/promises";
import { languages, isLanguage } from "../src/languages.ts";

const actors = ["mira", "arun", "coach", "aed"];
const choices = Object.keys(languages).join("|");

export function plan(dialogue, lang) {
  if (!isLanguage(lang)) throw Error("Choose a language from " + choices);
  const pack = dialogue?.[lang];
  if (
    !pack ||
    typeof pack !== "object" ||
    Array.isArray(pack) ||
    !Object.keys(pack).length
  )
    throw Error("Missing dialogue pack for " + lang);
  return Object.entries(pack).map(([id, line]) => {
    if (!/^[\w-][\w.-]*$/.test(id)) throw Error("Invalid line ID in " + lang);
    if (!actors.includes(line?.actor)) throw Error("Invalid actor for " + id);
    if (
      typeof line.text !== "string" ||
      !line.text.trim() ||
      Array.from(line.text).length > 2500
    )
      throw Error("Expected 1–2500 characters for " + id);
    return { id, actor: line.actor, text: line.text };
  });
}

export async function produce(lang, generate = false, env = process.env) {
  const script = plan(
    JSON.parse(
      await fs.readFile(
        new URL("../src/dialogue.json", import.meta.url),
        "utf8",
      ),
    ),
    lang,
  );
  const folder = new URL("../voice-drafts/" + lang + "/", import.meta.url);
  const pending = [];
  for (const line of script) {
    const file = new URL(line.id + ".mp3", folder);
    try {
      await fs.access(file);
    } catch (err) {
      if (err.code !== "ENOENT") throw err;
      pending.push({ ...line, file });
    }
  }
  console.log(
    lang,
    script.length,
    "lines,",
    pending.length,
    "new,",
    pending.reduce((n, line) => n + Array.from(line.text).length, 0),
    "new characters.",
  );
  if (!generate) {
    console.log("Dry run. No requests sent.");
    return;
  }
  if (!pending.length) return;

  const {
    SARVAM_API_KEY: key,
    SARVAM_MODEL: model,
    SARVAM_SPEAKER: fallback,
  } = env;
  if (!key?.trim() || !model?.trim())
    throw Error(
      "Set SARVAM_API_KEY and SARVAM_MODEL in your local environment.",
    );
  // Preflight the entire cast before making the first billable request.
  const jobs = pending.map(({ id, actor, text, file }) => {
    const variable = "SARVAM_SPEAKER_" + actor.toUpperCase();
    const speaker = env[variable]?.trim() || fallback?.trim();
    if (!speaker) throw Error("Set " + variable + " or SARVAM_SPEAKER.");
    return {
      id,
      file,
      body: {
        text,
        language_code: lang + "-IN",
        speaker,
        model,
        output_audio_codec: "mp3",
      },
    };
  });
  await fs.mkdir(folder, { recursive: true });
  for (const { id, file, body } of jobs) {
    const res = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(30000),
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": key,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok)
      throw Error(
        "Speech request failed for " + id + " (HTTP " + res.status + ").",
      );
    const { audios } = await res.json();
    const encoded = audios?.[0];
    if (typeof encoded !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))
      throw Error("Missing or invalid audio for " + id);
    const bytes = Buffer.from(encoded, "base64");
    if (!bytes.length) throw Error("Empty audio for " + id);
    await fs.writeFile(file, bytes, { flag: "wx" });
    console.log("Saved", lang, id);
  }
}

if (import.meta.main) {
  const [lang = "en", flag, ...extra] = process.argv.slice(2);
  if (extra.length || (flag !== undefined && flag !== "--generate"))
    throw Error("Usage: npm run voices -- <" + choices + "> [--generate]");
  try {
    await produce(lang, flag === "--generate");
  } catch (err) {
    console.error(
      err.code === "ENOENT" ? "Expected src/dialogue.json." : err.message,
    );
    process.exitCode = 1;
  }
}
