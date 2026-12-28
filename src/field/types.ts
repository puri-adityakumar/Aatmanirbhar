import type { WebGLRenderer } from "three";
import type { Input, Mode } from "../game/engine.ts";
import type { Language } from "../languages.ts";
import type { Preferences } from "../game/preferences.ts";
import type { Cue } from "../sound/mixer.ts";

export type FieldId = "fire" | "flood";
export const fieldKeys = {
  call: ["F", "phone"],
  signal: ["G", "talk"],
  crouch: ["C", "crouch"],
  use: ["E", "hand"],
} as const;
export type FieldAction = keyof typeof fieldKeys;
export type FieldCopy = {
  title: string;
  short: string;
  location: string;
  description: string;
  lesson: string;
};
export type FieldFrame = {
  stage: string; // short stable ASCII id
  objective?: string; // Practice guidance, hidden in Simulation
  message?: string; // situational dialogue or information
  speaker?: string;
  speech?: "drop" | "connected" | "message"; // bundled line or on-device reading of message
  danger?: boolean;
  outside?: boolean; // audible distance from an indoor alarm
  actions: Partial<Record<FieldAction, string>>; // current localized button labels
  hold?: number; // 0..1 progress if E is held
  direction?: "left" | "right" | "up" | "down"; // optional Practice hint
  result?: { passed: boolean; feedback: string; events: { at: number; label: string }[] };
};
export type FieldHands = {
  pose: "idle" | "walk" | "run" | "crawl" | "reach" | "testDoor" | "phone";
  phase: number;
  fov: number;
};

export type FieldSession = {
  // The host supplies live input at up to 1/60 s per step. Handle all
  // gameplay/movement internally. Enqueue sound cues through the callback.
  advance(input: Input, dt: number, speaking: boolean): void;
  read(language: Language): FieldFrame;
  // Render in the existing WebGL context. The host supplies size and pixel
  // resolution. Own your camera, scene, collisions, cast and preview framing.
  draw(prefs: Preferences, dt: number, menu: boolean, time: number): FieldHands | void;
  dispose(): void;
};
export type FieldDefinition = {
  id: FieldId;
  copy: Record<Language, FieldCopy>;
  bindings(language: Language): readonly { action: FieldAction; label: string }[];
  // The demonstration uses ordinary controls, with no access to progress.
  example(at: number, dt: number): Input;
  create(renderer: WebGLRenderer, mode: Mode, cue: (id: Cue) => void): FieldSession;
};
