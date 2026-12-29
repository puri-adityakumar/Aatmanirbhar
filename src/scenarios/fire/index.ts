import { example } from "./example.ts";
import type { FieldDefinition } from "../../field/types.ts";
import { advance, read, startDrill } from "./drill.ts";
import { view } from "./view.ts";
import { text } from "./words.ts";

const fire: FieldDefinition = {
  id: "fire",
  example,
  copy: text,
  bindings(lang) {
    const t = text[lang];
    return [
      { action: "crouch", label: t.crouch },
      { action: "use", label: t.front },
      { action: "use", label: t.push },
      { action: "call", label: t.call },
    ];
  },
  create(renderer, mode, cue) {
    const state = startDrill(mode);
    return {
      ...view(renderer, state),
      advance: (input, dt, speaking) => advance(state, input, dt, cue, speaking),
      read: (language) => read(state, language),
    };
  },
};
export default fire;
