import * as T from "three";
import { v } from "./sculpt.js";
import { wardrobe } from "./wardrobe.js";

const { sin, cos, PI } = Math;
const clamp = T.MathUtils.clamp,
  mix = T.MathUtils.lerp;
const down = v(0, -1, 0),
  front = v(0, 0, 1),
  up = v(0, 1, 0);
const rotate = (x = 0, y = 0, z = 0) =>
  new T.Quaternion().setFromEuler(new T.Euler(x, y, z, "YXZ"));
function align(axis, hint = front) {
  const y = axis.clone().normalize().negate();
  const x = v().crossVectors(y, hint);
  if (x.lengthSq() < 0.00001) return new T.Quaternion().setFromUnitVectors(down, y.negate());
  x.normalize();
  return new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(x, y, v().crossVectors(x, y)),
  );
}

// Analytic two-link solve with a pole to select the elbow/knee plane. Keep
// endpoints attached even when the target passes just outside the reach arc.
function limb(a, b, start, end, pole, l1, l2, contact) {
  const axis = end.clone().sub(start),
    len = Math.max(1, axis.length());
  axis.divideScalar(len);
  const span = clamp(len, Math.abs(l1 - l2) + 1, l1 + l2 - 1);
  const along = (span * span + l1 * l1 - l2 * l2) / (2 * span);
  const perp = pole.clone().addScaledVector(axis, -axis.dot(pole)).normalize();
  const pivot =
    contact ??
    start
      .clone()
      .addScaledVector(axis, (along * len) / span)
      .addScaledVector(perp, Math.sqrt(Math.max(0, l1 * l1 - along * along)));
  a.position.copy(start);
  b.position.copy(pivot);
  const upper = pivot.sub(start),
    lower = end.clone().sub(b.position);
  a.scale.y = upper.length() / l1;
  b.scale.y = lower.length() / l2;
  a.quaternion.copy(align(upper, pole));
  b.quaternion.copy(align(lower, pole));
}
function contact() {
  const geo = new T.PlaneGeometry(1, 1);
  geo.rotateX(-PI / 2);
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader:
      "varying vec2 p; void main(){p=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec2 p; void main(){float a=max(0.,1.-dot(p,p)); gl_FragColor=vec4(.065,.037,.032,.46*a*a);}",
  });
  const shadow = new T.Mesh(geo, mat);
  shadow.name = "Contact";
  shadow.position.y = 0.002;
  return shadow;
}

/**
 * Face +Z, ground at the root. Set root position and yaw in world space.
 * update takes seconds, metres per second, a fractional gait phase, and
 * head angles in radians (+yaw right in local X, +pitch down). Pass dt=0
 * for an immediate pose, or positive dt for target interpolation.
 *
 * Supine Arun's chest is at (0, .26, 0). Place the compressing actor .35 m
 * to one side, facing him. Match the rescuer's amount with the patient's
 * optional compression. pads enables the training insert in this pose.
 */
export function createActor(kind = "player") {
  const root = new T.Group(),
    rig = wardrobe(kind),
    shadow = contact();
  root.name = kind;
  const { mesh, hips, torso, head, eyes, lashes, brows, jaw, mouth, skirt, pony, phone, sides } =
    rig;
  root.add(mesh, shadow);
  let previous,
    from,
    elapsed = 0,
    current;
  const seed = kind === "mira" ? 1.7 : kind === "arun" ? 4.3 : 0;
  function update(input = {}) {
    const {
      pose = "idle",
      time = 0,
      dt = 0,
      talking = false,
      speed = 0,
      phase = time * 0.9,
      lookYaw = 0,
      lookPitch = 0,
      amount = 0,
    } = input ?? {};
    const run = pose === "run",
      walk = run || pose === "walk" || pose === "carryWalk",
      crawl = pose === "crawl",
      low = crawl || pose === "shelter";
    const crouch = pose === "crouch",
      kneel = ["kneel", "apply", "check", "clear", "standby"].includes(pose),
      compress = pose === "compress";
    const fall = pose === "collapse",
      lying = pose === "supine",
      chest = pose === "chest" || fall;
    const rest = pose === "rest",
      brace = pose === "brace",
      call = pose === "phone",
      point = pose === "point",
      carry = pose === "carry" || pose === "carryWalk";
    const depth = clamp(amount, 0, 1),
      flat = lying ? 1 : fall ? depth : 0;
    const breath = sin(time * 2.7 + seed) * (1 - flat),
      beat = sin(phase * PI * 2),
      swing = cos(phase * PI * 2);
    const motion = walk ? clamp(speed / (run ? 3.35 : 1.85), 0.45, 1) : 0;
    const talk = talking && !lying ? (typeof talking === "number" ? clamp(talking, 0, 1) : 1) : 0;
    const gesture = talk * (0.6 + 0.4 * sin(time * 4 + seed));
    let hx = walk ? beat * 23 : 14 * sin(time * 1.4 + seed),
      hy = 895 + breath * 2,
      hz = 0;
    let pitch = 0.028 + breath * 0.009,
      yaw = walk ? swing * 0.14 * motion : sin(time * 1.3 + seed) * 0.023;
    let headPitch = -0.035,
      tilt = 0;
    if (walk) {
      hy -= (run ? 40 : 10) + (run ? 64 : 59) * swing * swing * motion;
      pitch = run ? 0.26 : 0.1;
      headPitch = -pitch * 0.84;
    }
    if (brace) {
      hy = 737;
      hz = -67;
      pitch = 0.35;
      headPitch = 0.22;
    }
    if (crouch) {
      hy = 451;
      hz = -148;
      pitch = 0.62;
      headPitch = -0.52;
    }
    if (low) {
      hy = 350 + (crawl ? beat * 9 : 0);
      hz = -270;
      pitch = 1.62;
      headPitch = crawl ? -1.23 : -1.03;
      hx = crawl ? swing * 24 : 0;
      yaw = crawl ? beat * 0.08 : 0;
    }
    if (kneel) {
      hy = 403;
      hz = -153;
      pitch = 0.43;
      headPitch = 0.36;
    }
    if (pose === "clear" || pose === "standby") {
      pitch = 0.08;
      headPitch = 0.62;
    }
    if (pose === "apply" || pose === "check") {
      pitch = 0.76 + 0.075 * sin(time * 7);
      headPitch = 0.5;
    }
    if (compress) {
      hy = 495 - 20 * depth;
      hz = -132;
      hx = 0;
      pitch = 0.86 + 0.068 * depth;
      headPitch = 0.53;
      yaw = 0;
    }
    if (chest) {
      pitch = 0.31 + 0.045 * sin(time * 5);
      tilt = 0.14;
      hy -= 43;
      hz = -47;
      headPitch = 0.16;
    }
    if (rest) {
      hy = 554;
      hx = hz = 0;
      pitch = 0.19 + 0.025 * breath;
      tilt = 0.045;
      headPitch = -0.18;
    }
    if (call) {
      tilt = 0.16;
      headPitch = 0.07;
    }
    if (flat) {
      hx *= 1 - flat;
      hy = mix(hy, 117, flat) - 154 * sin(PI * flat);
      hz = mix(hz, 353, flat);
      pitch = mix(pitch, -PI / 2, flat);
      headPitch = mix(headPitch, 0.035, flat);
      tilt *= 1 - flat;
      yaw *= 1 - flat;
    }
    const pelvis = v(hx, hy, hz),
      spine = rotate(pitch, yaw, tilt);
    const local = (x, y, z) => v(x, y, z).applyQuaternion(spine).add(pelvis);
    const neck = rotate(
      headPitch +
        (clamp(lookPitch, low ? -0.3 : -0.72, low ? 0.55 : 0.85) +
          0.035 * gesture * sin(time * 9)) *
          (1 - flat),
      clamp(lookYaw, -1.15, 1.15) * (1 - flat) + (call ? -0.08 : 0),
      call ? 0.13 : 0,
    );
    const next = {
      pelvis,
      spine,
      neck,
      extension: v(compress ? 1 : 0, 0, 0),
      cloth: v(1, low ? 0.9 : 1, 1),
      waist: rotate(mix(low ? 0.37 : rest ? -0.12 : pitch * 0.4, -PI / 2, flat)),
      hem: rotate(
        mix(
          low ? -0.29 : crouch || rest ? -0.69 : kneel ? -0.36 : compress ? -0.08 : 0,
          -PI / 2,
          flat,
        ),
      ),
      shadow: v(
        low ? 0.84 : 0.72,
        1,
        low ? 1.43 : flat ? mix(0.58, 2.4, flat) : kneel || compress || rest ? 1.13 : 0.58,
      ),
      center: v(
        0,
        0.002,
        low ? 0 : flat ? 0.36 * flat : kneel || compress ? -0.13 : rest ? 0.38 : 0.034,
      ),
    };
    for (const { s } of sides) {
      const step = s * swing,
        lift = Math.max(0, -beat * s);
      const ankle = v(s * 110, 74, s * 29);
      let shoe = rotate(0, s * 0.13);
      if (walk) {
        // Linear stance matches the distance-based phase in the movement
        // controller. The recovering foot travels forward in a higher arc.
        const cycle = T.MathUtils.euclideanModulo(phase + (s < 0 ? 0.5 : 0), 1);
        const stride = 1550 + 350 * Math.max(0, speed - 1.85);
        const reach = Math.min(stride * 0.24, 470) * (0.72 + 0.28 * motion);
        const travel = cycle < 0.5 ? 1 - 4 * cycle : step;
        const toe = lift * (run ? 1.06 : 0.39) * (0.54 - 0.46 * step) * motion;
        const rise = lift * (run ? 232 : 105) * (0.5 + 0.5 * motion);
        ankle.set(s * 98, 74 + rise, travel * reach);
        shoe = rotate(toe, s * 0.08);
      } else if (brace || crouch) ankle.set(s * (brace ? 210 : 174), 74, s * 66);
      else if (rest) ankle.set(s * 148, 74, 439 + s * 47);
      else if (low || kneel || compress) {
        ankle.set(
          s * (low ? 157 : 134),
          112,
          low ? -365 + (crawl ? step * 55 : 0) : kneel ? -314 : -532,
        );
        shoe = rotate(0.21, s * 0.24);
      }
      const knee = v(s * (crouch ? 0.45 : 0.12), 0, 1);
      if (flat) {
        ankle.lerp(v(s * 118, 81, 1175), flat);
        ankle.y += 27 * sin(PI * flat);
        shoe.slerp(rotate(-1.47, s * 0.22, -s * 0.14), flat);
        knee.lerp(v(s * 0.1, 1, 0), flat);
      }
      let wrist = local(s * (rig.shoulder + 65), -67 + breath * 4, 102 + s * 17);
      let hand = rotate(-0.14, s * 0.04, -s * 0.14),
        elbow = v(s * 0.58, -0.45, -1);
      if (walk) {
        if (run) {
          wrist = local(s * (rig.shoulder + 33), 160 - 101 * step, 190 - step * 239 * motion);
          hand = align(v(-s * 0.24, 0.07 - step * 0.65, 1).applyQuaternion(spine), up);
        } else {
          wrist = local(
            s * (rig.shoulder + 49),
            -70 + Math.abs(step) * 53,
            64 - step * 233 * motion,
          );
          hand = rotate(-0.34 + step * 0.57, s * 0.04, -s * 0.12);
        }
      } else if (low) {
        if (crawl) {
          wrist = v(s * 222, 33 + Math.max(0, beat * s) * 54, 256 - step * 121);
          hand = align(front, v(-s, 0, 0));
          elbow = v(s * 0.78, 0.05, -1);
        } else if (input.handSide === s) {
          wrist = v(input.postX * 0.87, 298, input.postZ - 55);
          hand = align(v(s * 0.85, 0, 0.49), v(0, 0.63, -0.7));
          elbow = v(s, -0.45, -0.3);
        } else {
          wrist = v(s * 128, 387, 299);
          hand = align(v(-s * 0.46, 0.65, -0.61), v(0, 1, 1));
          elbow = v(s * 0.5, -1, 0.5);
        }
      } else if (compress) {
        wrist = v(s * 41, 281 - 44 * depth + (s > 0 ? 40 : 0), 343);
        hand = align(v(-s, 0.055, 0.13), v(0, 0, -1));
        elbow = v(s, 0, -0.35);
      } else if (pose === "standby") {
        wrist = v(s * 148, 268, 36);
        hand = align(v(0, -0.46, 0.8), up);
        elbow = v(s, 0, -1);
      } else if (pose === "clear") {
        wrist = v(s * 239, 738, 126);
        hand = align(v(0.13 * s, 1, 0.14), v(0, 0, -1));
        elbow = v(s, -1, -0.35);
      } else if (pose === "apply" || (pose === "check" && s > 0)) {
        if (pose === "apply") {
          const right = s === input.handSide;
          const press = right ? 0.96 : 2.17;
          const reach = 1 - T.MathUtils.smoothstep(Math.abs(input.padStep - press), 0.14, 0.72);
          const forward = right ? 475 : 607;
          wrist = v(s * mix(180, 83, reach), mix(332, 263, reach), mix(289, forward, reach));
        } else wrist = v(s * 135, 260 + 23 * sin(time * 8 + s), 448);
        hand = align(v(-s * 0.45, -0.21, 0.83), up);
        elbow = v(s, 0.3, -0.4);
      } else if (kneel || crouch) {
        wrist = v(s * 185, kneel ? 254 : 513, kneel ? 310 : 345);
        hand = rotate(-0.55, 0, -s * 0.25);
      } else if (call && s < 0) {
        wrist = v(-148, -18, 79)
          .applyQuaternion(neck)
          .add(v(0, 589, 10))
          .applyQuaternion(spine)
          .add(pelvis);
        hand = align(
          v(0.13, 0.9, -0.4).applyQuaternion(neck).applyQuaternion(spine),
          v(0, -0.5, -1),
        );
        elbow = v(-0.68, -1, 0.53);
      } else if (brace) {
        wrist = local(s * 141, 585, 96);
        hand = align(v(-s * 0.34, 0.95, -0.14), v(0, 0, -1));
        elbow = v(s * 0.65, -0.65, 0.95);
      } else if (rest && s > 0) {
        wrist = local(84, 280, 179);
        hand = align(v(-0.9, 0.36, 0).applyQuaternion(spine), up.clone().applyQuaternion(spine));
        elbow = v(0.9, -1, 0.07);
      } else if ((chest || rest) && s < 0) {
        wrist = local(-65, rest ? 357 : 317, 173);
        hand = align(v(0.87, 0.38, 0).applyQuaternion(spine), up.clone().applyQuaternion(spine));
        elbow = v(-0.9, -1, 0.08);
      } else if (point && s > 0) {
        wrist = local(147, 437, 546);
        hand = align(v(-0.12, 0.05, 1), up);
        elbow = v(0.5, -1, -0.15);
      } else if (carry || (talk && s > 0 && !chest && !call)) {
        wrist = local(
          s * (carry ? 134 : 216),
          carry ? 233 : 205 + gesture * 96,
          carry ? 313 : 308 + gesture * 68,
        );
        hand = align(v(-s * 0.27, carry ? 0.05 : gesture * 0.44, 1), up);
        elbow = v(s * 0.66, -1, -0.5);
      }
      if (flat) {
        wrist.lerp(v(s * 315, 45, 414), flat);
        hand.slerp(align(v(s * 0.14, -0.1, 1), v(-s, 0, 0)), flat);
        elbow.lerp(v(s, -0.12, 0.1), flat);
      }
      const kneePoint = low
        ? v(s * 143, 74, 36 + (crawl ? step * 57 : 0))
        : kneel
          ? v(s * 143, 74, 94)
          : compress
            ? v(s * 143, 74, -126)
            : null;
      Object.assign(next, {
        ["contact" + s]: kneePoint ?? v(),
        ["lock" + s]: v(kneePoint ? 1 : 0, 0, 0),
      });
      Object.assign(next, {
        ["ankle" + s]: ankle,
        ["shoe" + s]: shoe,
        ["knee" + s]: knee,
        ["wrist" + s]: wrist,
        ["hand" + s]: hand,
        ["elbow" + s]: elbow,
      });
    }
    // Blend targets, then solve the limbs. Gait and compression depth are
    // already time-varying inputs and must remain in phase with the caller.
    const action = talk && pose === "idle" ? "speaking" : pose;
    if (previous !== action) {
      from = current;
      elapsed = 0;
      previous = action;
    }
    elapsed += Math.max(0, dt);
    const duration = low ? 0.2 : 0.24;
    if (from && dt > 0 && elapsed < duration && !fall && !lying) {
      const t = T.MathUtils.smoothstep(elapsed, 0, duration);
      for (const key in next) {
        const val = next[key];
        if (val.isQuaternion) val.slerp(from[key], 1 - t);
        else val.lerp(from[key], 1 - t);
      }
    } else from = null;
    current = next;
    hips.position.copy(next.pelvis);
    hips.quaternion.copy(next.waist);
    torso.quaternion.copy(next.waist).invert().multiply(next.spine);
    skirt.quaternion.copy(next.waist).invert().multiply(next.hem);
    if (rig.insert) {
      const applied = input?.padStep ?? 0;
      const training = lying && (input?.pads || applied > 0.18);
      for (const [n, patch] of rig.insert.userData.pads.entries()) {
        const on = input?.pads || applied > (n === 0 ? 1.04 : 2.26);
        patch.scale.setScalar(on ? 1 : 0.00001);
      }
      rig.shirtBone.scale.setScalar(training ? 0.00001 : 1);
      rig.insert.scale.setScalar(training ? 1 : 0.00001);
      for (const bone of rig.chestBones)
        bone.position.z = lying ? -44 * clamp(input.compression ?? 0, 0, 1) : 0;
    }
    head.position.set(0, 589, 10);
    head.quaternion.copy(next.neck);
    pony.rotation.x = 0.07 * sin(time * 3.5) + (walk ? 0.19 * beat : 0);
    pony.rotation.z = walk ? 0.15 * swing : 0.035 * sin(time * 2) + flat * 1.31;
    pony.position.z = -117 + flat * 94;
    const blink = (time + seed + 0.42) % 3.67;
    const openness = Math.min(1, Math.abs(blink - 0.1) * 12) * (1 - flat);
    eyes.scale.y = Math.max(0.01, openness);
    eyes.position.z = -17 * (1 - T.MathUtils.smoothstep(openness, 0, 0.4));
    lashes.position.z = -17 * T.MathUtils.smoothstep(openness, 0.15, 0.45);
    mouth.scale.y =
      0.18 +
      talk * (0.75 + 0.37 * sin(time * 26) + 0.26 * sin(time * 17)) +
      (chest ? 0.47 * (1 - flat) : rest ? 0.23 : 0);
    jaw.position.y = 5 - 6 * mouth.scale.y;
    brows.forEach((b, i) => {
      b.position.y = 93 + gesture * 5 + (brace || chest || rest ? 5 * (1 - flat) : 0);
      b.rotation.z = (i ? 1 : -1) * (brace || chest || rest ? -0.29 * (1 - flat) : talk ? 0.07 : 0);
    });
    phone.scale.setScalar(call ? 1 : 0.00001);
    shadow.scale.copy(next.shadow);
    shadow.position.copy(next.center);
    for (const { s, thigh, shin, foot, upper, fore, hand, finger, fold } of sides) {
      const hip = next.pelvis.clone().add(v(s * 86, 0, 0));
      const contactWeight = next["lock" + s].x;
      const target = next["contact" + s].clone();
      if (contactWeight > 0 && contactWeight < 1) {
        limb(thigh, shin, hip, next["ankle" + s], next["knee" + s], 420, 410);
        target.addScaledVector(shin.position, 1 - contactWeight);
      }
      limb(
        thigh,
        shin,
        hip,
        next["ankle" + s],
        next["knee" + s],
        420,
        410,
        contactWeight ? target : null,
      );
      if (fold) {
        fold.quaternion.setFromUnitVectors(down, shin.position.clone().sub(hip).normalize());
        fold.scale.copy(next.cloth);
        fold.position
          .set(-s * 86, 0, 0)
          .applyQuaternion(fold.quaternion)
          .add(hip);
      }
      foot.position.copy(next["ankle" + s]);
      foot.quaternion.copy(next["shoe" + s]);
      const shoulder = v(s * rig.shoulder, 451, 0)
        .applyQuaternion(next.spine)
        .add(next.pelvis);
      const wrist = next["wrist" + s];
      const stretch = next.extension.x;
      const straight = stretch
        ? shoulder
            .clone()
            .lerp(wrist, 0.52)
            .add(v(s * 13, 0, -13))
        : null;
      if (stretch > 0 && stretch < 1) {
        limb(upper, fore, shoulder, wrist, next["elbow" + s], 292, 274);
        straight.lerp(fore.position, 1 - stretch);
      }
      limb(upper, fore, shoulder, wrist, next["elbow" + s], 292, 274, straight);
      hand.position.copy(next["wrist" + s]);
      hand.quaternion.copy(next["hand" + s]);
      finger.rotation.z =
        -s * (point && s > 0 ? 1.56 : call && s < 0 ? 0.48 : walk ? 0.26 : compress ? 0 : 0.15);
    }
  }
  update();
  previous = current = undefined;
  return { root, update };
}
