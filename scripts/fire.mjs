import { playField } from "./field-play.mjs";
await playField(
  "fire",
  async ({ move }) => move("w", 3300),
  async ({ stage, move, tap, step, act }) => {
    await stage("alarm");
    await act("pause");
    await act("resume");
    await tap("crouch", "c");
    await step(50);
    await stage("crawl");
    await move("w", 5000);
    await tap("use", "e");
    await step(650);
    await stage("door");
    await move("w", 2200);
    await stage("hall");
    await move("d", 3700);
    await tap("use", "e");
    await step(650);
    await move("d", 7600);
    await stage("courtyard");
    await tap("call", "f");
    await move("d", 5500);
  },
);
