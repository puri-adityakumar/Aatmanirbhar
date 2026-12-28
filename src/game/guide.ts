// A rehearsal has its own motor and clock. It never calls the scored scenario
// engine. A paused drill can therefore lend the room to the guide and resume.
import { walk } from "../motion/index.ts";
import { alignWithDesk, chooseLeg, idle, isUnder, releaseGrip, start, type Input } from "./engine.ts";
import type { Language } from "../languages.ts";
import durations from "../voice-duration.json" with { type: "json" };

export const steps = ["look", "duck", "crawl", "grip"] as const;
export type GuideStep = (typeof steps)[number] | "ready";
export const guideLines = { duck: "drop", crawl: "crawl", grip: "grip" } as const;
export const holdTime = 1.65;
export type Guide = ReturnType<typeof newGuide>;

export function newGuide(demo = false) {
  const run = start("quake", "practice");
  run.rehearsing = true;
  run.announcements.length = 0;
  return {
    run,
    demo,
    step: "look" as GuideStep,
    since: 0,
    spokenAt: 0,
    retry: false,
    wrongWay: 0,
    // Which input should be highlighted when watching the example.
    acting: false,
  };
}

function enter(g: Guide, step: GuideStep) {
  g.step = step;
  g.since = g.spokenAt = g.run.elapsed;
  g.acting = false;
  g.run.cues.push(step === "ready" ? "complete" : "tap");
}

export function demoLine(g: Guide) {
  if (!g.demo || g.step === "look" || g.step === "ready") return;
  return guideLines[g.step];
}

// A language change replays the current sentence, without rewinding the
// player's motor, the demonstration gesture or a half-finished hold.
export function restartDemoLine(g: Guide) {
  if (demoLine(g)) g.spokenAt = g.run.elapsed;
}

// Drive the exact same viewpoint, crawl and hand contact as the playable
// lesson. Pace the demonstration to the selected language's recorded speech.
function example(g: Guide, age: number, dt: number, reduced: boolean) {
  const input = idle();
  if (g.step === "look" && age < 1.8 && !reduced)
    input.dx = 115 * (Math.sin(age * 3.49) - Math.sin((age - dt) * 3.49));
  input.crouch = g.step === "duck" && age >= 0.52;
  input.forward = g.step === "crawl" && age >= 0.4 ? 1 : 0;
  input.use = g.step === "grip" && age >= 0.38;
  return input;
}

export function advanceGuide(g: Guide, raw: Input, dt: number, lang: Language, reduced: boolean) {
  const { run: r, step, demo } = g;
  r.elapsed += dt;
  if (step === "ready") return;
  const m = r.motor,
    age = r.elapsed - g.since;
  const input = demo ? example(g, age, dt, reduced) : raw;
  const id = demoLine(g);
  const wait = id && r.elapsed - g.spokenAt < durations[lang][id] + 0.45;
  if (step === "look") {
    walk(m, { ...input, locked: true }, dt);
    const moved = Math.hypot(m.yaw, m.pitch + 0.19);
    if (demo ? age >= 1.92 : moved >= 0.105) enter(g, "duck");
    return;
  }

  if (step === "duck") {
    // Reframe the entrance so a first swipe cannot strand a player facing
    // away from the desk. The live drill keeps full free movement.
    const ease = reduced ? 1 : 1 - Math.exp(-dt * 7);
    m.yaw *= 1 - ease;
    m.pitch += (-0.19 - m.pitch) * ease;
    if (input.crouch && !m.crouched) {
      m.crouched = true;
      r.cues.push("drop");
      g.acting = true;
    }
    if (m.crouched && !wait) enter(g, "crawl");
    return;
  }

  if (step === "crawl") {
    const z = m.z;
    // This step only teaches the forward axis. Keep one-thumb movement
    // forgiving. The regular collision model still determines the distance.
    m.yaw = 0;
    m.pitch += (-0.115 - m.pitch) * (reduced ? 1 : 1 - Math.exp(-dt * 6));
    const forward = Math.max(0, input.forward);
    if (forward > 0.12) g.wrongWay = 0;
    else if (input.forward < -0.1 || Math.abs(input.side) + Math.abs(input.turn) > 0.2)
      g.wrongWay += dt;
    walk(m, { ...idle(), forward, locked: r.covered }, dt);
    r.steps += Math.abs(z - m.z);
    if (r.steps - r.lastFootfall >= 0.4) {
      r.lastFootfall = r.steps;
      r.cues.push("crawl");
    }
    g.acting = forward > 0 && !r.covered;
    r.covered = isUnder(r);
    if (r.covered && !wait) {
      m.speed = m.vx = m.vz = 0;
      enter(g, "grip");
    }
    return;
  }

  if (!input.use) {
    if (r.grip) {
      g.retry = true;
      g.acting = false;
      releaseGrip(r);
    }
    return;
  }
  if (!r.grip) {
    g.retry = false;
    g.acting = true;
    r.grip = true;
    r.gripSince = r.elapsed;
    chooseLeg(r);
    r.cues.push("grab");
  }
  alignWithDesk(r, dt);
  r.progress = Math.min(1, (r.elapsed - r.gripSince) / holdTime);
  if (r.progress === 1 && !wait) enter(g, "ready");
}
