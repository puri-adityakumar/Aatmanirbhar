import type { FieldDefinition } from "../../field/types.ts";
import { advance, read, startDrill } from "./drill.ts";
import { view } from "./view.ts";
import { text } from "./words.ts";

const fire: FieldDefinition = {
  id: "fire",
  copy: text,
  create(renderer, mode, cue) {
    const state = startDrill(mode);
    return {
      ...view(renderer, state),
      advance: (input, dt) => advance(state, input, dt, cue),
      read: (language) => read(state, language),
    };
  },
};
export default fire;
