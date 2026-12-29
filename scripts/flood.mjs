import { playField } from "./field-play.mjs";
await playField(
  "flood",
  async ({ move }) => move("w", 2800),
  async ({ stage, move, tap, step }) => {
    await stage("route");
    await move("d", 2000);
    await move("w", 2000);
    await stage("gate");
    await tap("use", "e");
    await step(600);
    await stage("climb");
    await move("w", 7450);
    await stage("report");
    await tap("use", "e");
    await stage("reply");
    await step(7200);
  },
);
