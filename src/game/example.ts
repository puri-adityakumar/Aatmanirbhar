import { idle, nearPatient, beat, type Run } from "./engine.ts";
import type { Language } from "../languages.ts";
import lengths from "../voice-duration.json" with { type: "json" };

// The example has no scoring privileges. Drive the same inputs a person can
// use, including the witness, recognition, analysis and handover windows.
export function officeExample(r: Run, language: Language) {
  const i = idle(),
    age = r.elapsed - r.entered;
  if (r.story === "quake") {
    if (r.stage === "shake") {
      i.crouch = !r.motor.crouched && age > 0.62;
      i.forward = r.motor.crouched && age > 1.35 && !r.covered ? 1 : 0;
      i.use = r.covered;
    }
    i.signal = r.stage === "after" && age > 1.2;
  } else if (r.story === "pain") {
    i.call = r.callAt < 0 && age > 1.75;
    i.forward = age >= 2.4 && age < 3.06 ? 1 : 0;
    i.use = age > 3.4 && nearPatient(r) && r.checkedAt < 0;
    i.signal = r.restAt >= 0 && r.elapsed - r.restAt > 0.75 && r.signalAt < 0;
  } else if (r.stage === "down") {
    i.signal = r.signalAt < 0 && age > 0.45;
    i.forward = age >= 0.75 && age < 1.42 ? 1 : 0;
    i.use = age > 1.65 && nearPatient(r);
  } else if (r.stage === "place") i.use = age >= 0.83;
  else if (r.stage === "press" || r.stage === "resume") {
    // Anchor each beat to the beginning of this phase to avoid frame drift.
    const offset = r.stage === "press" ? 0.28 : 0.4;
    const count = r.stage === "press" ? r.pressTimes.length : r.resumeCount;
    i.press = age >= offset + beat * count;
  } else if (r.stage === "clear") i.use = age >= 0.95;
  else if (r.stage === "shock") i.use = age >= lengths[language].shock;
  return i;
}
