import { timeOf, tremorStart, goodIntervals, type Action, type Run } from "./engine.ts";
import type { Copy } from "../copy.ts";

// Timings use the drill's active clock. Device-directed pauses are separated
// from the player's own pauses and the assisted Practice beat is labelled.
export function summary(r: Run, c: Copy) {
  const clock = (value: number | undefined, start = 0) =>
    value === undefined || value < 0 ? "—" : Math.max(0, value - start).toFixed(1) + c.seconds;
  const read = (a: Action) => timeOf(r, a);
  const failures = r.history.filter((ev) => !ev.correct && ev.action !== "fetch");
  const scored = goodIntervals(r);
  const rate = r.intervals.length ? scored + "/" + r.intervals.length : "—";
  const timing = r.mode === "practice" ? c.withBeat : c.onTime;
  const feedback = [...new Set(failures.map((ev) => ev.action))];
  if (r.intervals.length && scored < r.intervals.length * 0.65 && !feedback.includes("pace"))
    feedback.push("pace");
  const hint = r.passed ? feedback[0] : failures.at(-1)?.action;
  const fromAED = read(r.shockAdvised ? "shock" : "noShock");
  const stats =
    r.story === "quake"
      ? [
          [c.event.drop, clock(read("drop"), tremorStart)],
          [c.event.cover, clock(read("cover"), tremorStart)],
          [c.event.grip, clock(read("grip"), tremorStart)],
        ]
      : r.story === "pain"
        ? [
            [c.calling, clock(r.callAt)],
            [c.event.check, clock(r.checkedAt)],
            [c.event.rest, clock(r.restAt)],
          ]
        : [
            [c.firstPush, clock(read("compress"), read("collapse"))],
            [timing, rate],
            [c.gaps, String(r.interruptions.length)],
            [c.resumed, clock(read("resume"), fromAED)],
          ];
  return { feedback, hint, stats };
}
