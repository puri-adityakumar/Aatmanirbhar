import { MathUtils } from "three";

const { smoothstep: ease } = MathUtils;

// Prepare, hold and release. Sampling the scene clock keeps the two actors
// together across slow frames and when a chapter is opened mid-conversation.
function pulse(t, start, peak, end, settle) {
  return ease(t, start, peak) * (1 - ease(t, end, settle));
}

export function blinkAt(time) {
  const t = time % 11.7;
  const age = t >= 8.1 ? t - 8.1 : t >= 3.48 ? t - 3.48 : t;
  return pulse(age, 0, 0.067, 0.102, 0.221);
}

export function acting(kind, pose, time, voice, { menu, chair, yaw, concern = 0 }) {
  const mira = kind === "mira";
  let raise = 0,
    accent = 0,
    nod = 0,
    strain = 0,
    attend = 0,
    indicate = 0;
  let turn = 0,
    down = 0,
    eyesX = 0,
    eyesY = 0;
  if (pose === "idle" && menu && (mira || kind === "arun")) {
    // Mira speaks at 0–3 s and Arun at 6–9 s. Lead the line with a hand,
    // acknowledge the other speaker, then share a glance at the laptop.
    const t = ((time + (mira ? 1 : 7)) % 12) - 1;
    raise = pulse(t, -0.66, -0.04, mira ? 4.21 : 2.95, mira ? 5.14 : 3.86);
    indicate = mira ? pulse(t, 2.68, 3.52, 4.4, 5.13) : 0;
    accent = pulse(t, -0.46, 0.14, 0.44, 1.28) + pulse(t, 1.48, 1.91, 2.19, 2.81);
    attend = pulse(t, 5.74, 6.48, 8.94, 9.57);
    nod = pulse(t, 6.64, 6.88, 6.91, 7.26) + 0.69 * pulse(t, 8.28, 8.5, 8.55, 8.91);
    const glance = pulse(t, 2.84, 3.48, 4.64, 5.24) + pulse(t, 9.26, 9.77, 10.04, 10.61);
    const lead = pulse(t, 2.72, 2.94, 4.54, 4.77) + pulse(t, 9.13, 9.38, 9.94, 10.23);
    turn = (mira ? 0.26 : -0.48) * glance;
    down = 0.42 * glance;
    eyesX = (mira ? -2.6 : 1.4) * (1 - glance) + (mira ? 3 : -4) * (lead - glance);
    eyesY = -3.6 * lead + 1.8 * glance;
  } else if (pose === "idle" && mira && concern) {
    // Mira follows the fall, then looks back up to the player for help.
    const t = time % 6.4;
    const witnessed = ease(concern, 0.36, 1);
    attend = pulse(t, 1.7, 2.24, 3.36, 4.03);
    turn = (0.23 + 0.54 * witnessed) * attend;
    down = -0.65 * attend * witnessed;
    raise = Math.max(voice, 0.88 * attend);
    accent = pulse(t, 1.94, 2.45, 2.62, 3.39);
  } else if (pose === "idle" && (kind === "arun" || mira)) {
    const t = (time + (mira ? 1.6 : 0)) % 7.6;
    raise = Math.max(voice, pulse(t, 1.1, 1.65, 2.44, 3.08) * 0.87);
    accent = pulse(t, 1.41, 1.9, 2.04, 2.68);
    nod = pulse(t, 0.46, 0.72, 0.76, 1.12);
  } else if (pose === "phone") {
    const t = time % (menu ? 6.7 : 5.6);
    raise = Math.max(voice, pulse(t, 0.28, 0.97, 2.2, 3.04));
    accent = pulse(t, 0.68, 1.24, 1.45, 2.58);
    nod = pulse(t, 3.21, 3.47, 3.5, 3.83);
    turn = 0.18 * raise;
    down = 0.16 * raise;
  } else if ((pose === "chest" && chair) || pose === "rest") {
    const t = time % 6.7;
    strain = pulse(t, 0.47, 1.03, 1.35, 2.24) + 0.6 * pulse(t, 4.33, 4.72, 4.97, 5.88);
    down = 0.19 * strain - 0.11 * voice;
    eyesY = -1.7 * strain;
    raise = Math.max(voice, 0.69 * strain);
  } else if (mira && (pose === "kneel" || pose === "standby" || pose === "clear")) {
    // Look from the patient's chest to the rescuer. Mirror the look when
    // approaching from the other side. Hands stay outside the working area.
    const t = time % 5.9;
    attend = pulse(t, 1.24, 1.86, 2.68, 3.36);
    turn = menu ? -0.21 - 0.3 * attend : -0.26 * Math.sign(yaw || 1) * attend;
    down = (menu ? -0.36 : 0) - 0.52 * attend;
    nod = pulse(t, 2.08, 2.32, 2.37, 2.67);
  }
  return { raise, accent, nod, strain, attend, indicate, turn, down, eyesX, eyesY };
}
