import { idle } from "../../game/engine.ts";

// Show the dry route and let the shelter volunteer finish the reply.
// A release between the gate and the report is part of the demonstration.
export function example(at: number) {
  const i = idle();
  const during = (a: number, b: number) => at >= a && at < b;
  i.side = during(1.65, 3.65) ? 1 : 0;
  i.forward = during(4.15, 6.32) || during(8.35, 15.8) ? 1 : 0;
  i.use = during(7.2, 7.38) || during(16.7, 16.96);
  return i;
}
