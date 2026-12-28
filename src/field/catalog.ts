import { stories, type Story } from "../game/engine.ts";
import { text } from "../copy.ts";
import type { Preferences } from "../game/preferences.ts";
import type { FieldDefinition, FieldId } from "./types.ts";

export type Scenario = Story | FieldId;
// Each independent scene contributes one definition. The menu never offers
// an uninstalled drill. Only the selected scene instantiates 3D resources.
const modules = import.meta.glob<FieldDefinition>("../scenarios/*/index.ts", {
  eager: true,
  import: "default",
});
export const fields = new Map(Object.values(modules).map((def) => [def.id, def]));
export const scenarios: Scenario[] = [...stories, ...Array.from(fields.keys()).sort()];
export const isOffice = (id: Scenario): id is Story => stories.includes(id as Story);

export function current(p: Preferences): Scenario {
  return p.field && fields.has(p.field) ? p.field : p.story;
}
export function description(p: Preferences, id = current(p)) {
  const c = text[p.language];
  if (isOffice(id)) return { ...c.stories[id], location: c.office };
  return fields.get(id)!.copy[p.language];
}
export function setScenario(p: Preferences, id: Scenario) {
  if (isOffice(id)) {
    p.story = id;
    delete p.field;
  } else if (fields.has(id)) p.field = id;
}
export function sibling(id: Scenario, delta = 1) {
  return scenarios[(scenarios.indexOf(id) + delta + scenarios.length) % scenarios.length];
}
