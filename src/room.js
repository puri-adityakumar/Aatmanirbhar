import { architecture } from "./environment/architecture.js";
import { entry } from "./environment/entry.js";
import { planter, skyline } from "./environment/garden.js";
import { library, workstation } from "./environment/studio.js";
import { createSignage } from "./environment/signage.js";

export function furnish(scene, kit, room) {
  const lights = architecture(scene, kit, room);
  const signs = createSignage(kit.noteMap);
  const doorway = entry(scene, kit, room, signs);
  const monitors = workstation(scene, kit, room, signs);
  const fern = library(scene, kit, room);
  const palm = planter(scene, kit, 2.53, -0.75, -2.14, 1.06, "#e8d1ac");
  skyline(scene);

  return (time, strength, state) => {
    signs.update(state.language, state.invalidate);
    lights(time, strength);
    doorway(time, strength, state);
    monitors(time, strength);
    palm.rotation.z = strength * 0.075 * Math.sin(7 * time);
    palm.rotation.x = strength * 0.056 * Math.sin(8.9 * time);
    fern.rotation.z = strength * 0.12 * Math.sin(10 * time);
  };
}
