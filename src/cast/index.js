import * as T from "three";
import { acting, blinkAt } from "./acting.js";
import { v } from "./sculpt.js";
import { wardrobe } from "./wardrobe.js";

const { sin, cos, PI } = Math;
const clamp = T.MathUtils.clamp,
  mix = T.MathUtils.lerp,
  ease = T.MathUtils.smoothstep;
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

// The motor advances one phase per stride. Subtract its displacement throughout
// stance and make up the entire stride during recovery, with matching velocities
// on either side of toe-off and heel strike.
function stepAt(phase, stride, stance) {
  const cycle = T.MathUtils.euclideanModulo(phase, 1);
  const swing = clamp((cycle - stance) / (1 - stance), 0, 1);
  return {
    z: stride * (stance / 2 - cycle + ease(swing, 0, 1)),
    lift: sin(PI * swing) ** 2,
    swing,
    cycle,
  };
}

function footfall(phase, speed, run, s) {
  const stride = 1550 + 350 * Math.max(0, speed - 1.85);
  const stance = run ? 0.38 : 0.52;
  const { z, lift, cycle, swing } = stepAt(phase, stride, stance);
  const roll = run ? 0.48 : 0.33;
  const heel = run ? -0.085 : -0.16;
  const toe =
    cycle < stance
      ? heel * (1 - ease(cycle, 0, 0.09)) + roll * ease(cycle, stance - 0.15, stance)
      : mix(roll, heel, ease(swing, 0.26, 0.86)) + (run ? 0.52 : 0.14) * sin(PI * swing) ** 2;
  // Pivot about the sole, first at the heel and then the toe. A rotating
  // ankle alone would send the shoe through the floor.
  const pivot = toe > 0 ? 187 : -69;
  const dz = pivot * (1 - cos(toe)) + 74 * sin(toe);
  const yaw = s * 0.07;
  return {
    ankle: v(
      s * (86 + 16 * lift) + sin(yaw) * dz,
      74 * cos(toe) + pivot * sin(toe) + lift * (run ? 147 : 67),
      z + cos(yaw) * dz,
    ),
    shoe: rotate(toe, yaw),
  };
}

// The pad snaps stay fixed in Arun's frame, even during compressions.
// Convert them into Mira's local frame for either approach to the patient.
function padReach(side, t) {
  const first = t < 1.56;
  const z = first ? 217 : 372;
  const x = 485 * side + (first ? -104 : 170);
  const yaw = side * 1.028;
  return {
    hand: first ? side : -side,
    position: v(x * cos(yaw) - z * sin(yaw), first ? 238 : 200, x * sin(yaw) + z * cos(yaw)),
    weight:
      ease(t, 0.28, 0.94) * (1 - ease(t, 1.13, 1.56)) +
      ease(t, 1.56, 2.16) * (1 - ease(t, 2.34, 2.92)),
  };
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
  // Use one bend plane for both bones. Aiming each sleeve separately at
  // the pole made it spin half a turn as the elbow passed the pole.
  const hinge = v().crossVectors(pole, axis);
  a.quaternion.copy(align(upper, v().crossVectors(upper, hinge)));
  b.quaternion.copy(align(lower, v().crossVectors(lower, hinge)));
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
 * for an immediate pose, or positive dt for target interpolation. menu uses
 * the chapter's shared clock. reduced pauses incidental motion only.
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
    gaze = 0,
    voice = 0,
    armLift = 0,
    current;
  const seed = kind === "mira" ? 1.7 : kind === "arun" ? 4.3 : kind === "medic" ? 2.9 : 0;
  const gestureSide = kind === "arun" ? -1 : 1;
  function update(input = {}) {
    const {
      pose = "idle",
      time = 0,
      dt = 0,
      talking = false,
      reduced = false,
      menu = false,
      speed = 0,
      phase = time * 0.9,
      lookYaw = 0,
      lookPitch = 0,
      amount = pose === "rest" ? 1 : 0,
      concern = 0,
      shuffle = 0,
      pivot = 0,
      handSide = 0,
      postX = 0,
      postZ = 0,
    } = input ?? {};
    const signalMoving = (pose === "phone" || pose === "point") && speed > 0.04;
    const run = pose === "run" || (signalMoving && speed > 2.04),
      walk = run || pose === "walk" || pose === "carryWalk" || signalMoving,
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
    const seat = rest ? ease(depth, 0, 1) : 0;
    const drop = carry ? depth : 0;
    const apply = pose === "apply" ? padReach(handSide || 1, input.padStep ?? 0) : null;
    const gripping = pose === "shelter" && handSide;
    const buckle = ease(flat, 0.05, 0.34),
      land = ease(flat, 0.28, 0.7),
      roll = ease(flat, 0.49, 0.91);
    const t = reduced ? 0 : time;
    const breath = sin(t * 2.17 + 0.33 * sin(t * 0.87) + seed) * (1 - flat),
      beat = sin(phase * PI * 2),
      swing = cos(phase * PI * 2);
    const motion = walk ? clamp(speed / (run ? 3.35 : 1.85), 0.45, 1) : 0;
    const level = talking ? (typeof talking === "number" ? clamp(talking, 0, 1) : 1) : 0;
    // Speech switches on and off at the dialogue boundary. Let the jaw
    // respond promptly while the free arm takes longer to rise and settle.
    if (current && dt > 0 && !reduced) {
      voice = mix(voice, level, -Math.expm1(-dt * 12));
      armLift = clamp(level, armLift - dt * 2.1, armLift + dt * 2.8);
    } else {
      voice = level;
      armLift = reduced ? 0 : level;
    }
    const cue = acting(kind, pose, t, ease(armLift, 0, 1), input ?? {});
    const talk = (menu && call && !reduced ? cue.raise : voice) * (1 - ease(flat, 0.28, 0.59));
    const gesture = talk * (0.52 + 0.34 * sin(t * 4 + seed) + 0.14 * sin(t * 7.6));
    const startled = ease(concern, 0.36, 1);
    let hx = walk ? beat * (run ? 22 : 36) : 21 * sin(t * 1.1 + seed),
      hy = 895 + breath * 2,
      hz = 0;
    let pitch = 0.028 + breath * 0.009,
      yaw = walk ? swing * 0.12 * motion : sin(t * 1.3 + seed) * 0.027;
    let headPitch = -0.035,
      tilt = 0;
    if (walk) {
      hy = run ? 785 + 57 * cos(phase * PI * 2 - 0.77) ** 2 : 829 + 59 * beat ** 2;
      pitch = run ? 0.245 : 0.078;
      tilt = -0.035 * beat;
      headPitch = -pitch * 0.84;
    }
    if (pose === "idle" || point) {
      const recoil = 4 * startled * (1 - startled);
      hz = -38 * recoil;
      hy -= 16 * concern;
      pitch += 0.055 * concern - 0.09 * recoil;
      yaw += 0.19 * lookYaw + (point ? -0.125 : -0.05 * gesture);
      if (point) {
        tilt = 0.025 * sin(1.07 * t + seed) - 0.027 * gesture;
      } else {
        // Settle over the supporting leg and counterbalance at the shoulders.
        const shift = ease(sin(0.91 * t + seed), -0.75, 0.75) * 2 - 1;
        hx = 46 * shift + 15 * startled;
        hy -= 7 * (1 - shift * shift);
        tilt = 0.048 * shift - gestureSide * 0.044 * cue.raise;
        pitch += 0.057 * cue.attend + 0.046 * cue.accent;
        yaw += 0.28 * cue.turn - gestureSide * 0.11 * cue.accent;
      }
    }
    if (brace) {
      const flinch = sin(PI * depth);
      hy = 760 - 66 * flinch;
      hz = -67;
      hx += (kind === "mira" ? -1 : 1) * flinch * 48;
      pitch = 0.28 + flinch * 0.19;
      headPitch = 0.27 + flinch * 0.16;
    }
    if (crouch) {
      hy = 451;
      hz = -148;
      pitch = 0.62;
      headPitch = -0.52;
    }
    if (low) {
      hy = crawl ? 430 + 42 * beat ** 2 : 344 + 5 * breath;
      hz = crawl ? -148 : -286;
      pitch = crawl ? 1.75 : 1.56;
      headPitch = crawl ? -1.14 : -0.63;
      hx = crawl ? -beat * 17 : gripping ? handSide * 24 : 0;
      yaw = crawl ? -swing * 0.08 : 0;
    }
    if (kneel) {
      hy = kind === "mira" ? 403 : 444;
      hz = kind === "mira" ? -153 : -305;
      pitch = 0.57 + 0.019 * breath - 0.13 * cue.attend;
      headPitch = 0.38;
    }
    if (pose === "clear" || pose === "standby") {
      pitch = 0.08 + 0.019 * breath - 0.07 * cue.attend;
      headPitch = 0.62;
    }
    if (pose === "check") {
      hy = 475;
      hz = -205;
      pitch = 0.94 + 0.038 * sin(t * 7);
      headPitch = 0.42;
    }
    if (apply) {
      const reach = apply.weight;
      pitch = 0.76 + reach * (0.15 + 0.28 * ease(apply.position.z, 438, 755));
      hx = apply.position.x * 0.5 * reach;
      hz += 89 * reach;
      hy += 54 * reach;
      headPitch = 0.49 - 0.18 * reach;
      yaw = -apply.hand * 0.17 * reach;
    }
    if (carry) {
      yaw = mix(yaw * 0.34, -handSide * 1.04, drop);
      hy = mix(hy, 397, drop);
      hz = mix(hz, -132, drop);
      pitch = mix(pitch, 1.22, drop);
      headPitch = mix(0.09, 0.23, drop);
      tilt *= 1 - drop;
      hx = mix(hx, -handSide * 87, drop) - 27 * sin(4 * PI * pivot);
    }
    if (compress) {
      hy = 495 - 20 * depth;
      hz = -132;
      hx = 0;
      pitch = 0.86 + 0.068 * depth;
      headPitch = 0.53 - 0.05 * depth + 0.021 * breath;
      yaw = 0;
    }
    if (chest || rest) {
      const lean = sin(PI * seat);
      pitch = mix(0.31 + 0.038 * sin(t * 4), 0.19 + 0.024 * breath, seat) + 0.19 * lean;
      pitch += 0.083 * cue.strain;
      tilt = mix(0.14, 0.045, seat) + 0.036 * cue.strain;
      hy = mix(hy - 43, 554, seat);
      hz = mix(-47, 0, seat);
      hx *= 1 - seat;
      headPitch = mix(0.16, -0.18, seat) - 0.08 * lean;
    }
    if (call) {
      tilt = 0.11 + 0.039 * breath;
      yaw += 0.1 * cue.raise;
      pitch += 0.05 * cue.accent;
      headPitch = 0.07;
    }
    if (shuffle) {
      hy += 12 * Math.abs(shuffle * beat);
      tilt += 0.044 * beat * shuffle;
    }
    if (flat) {
      // A catching step, buckling knees, hips contacting first and the upper
      // back following. The head comes to rest last. Preserve the exact final
      // spine frame shared by the training shell, pads, cables and hands.
      hx = mix(hx, 57, buckle) * (1 - roll);
      hy = mix(hy - 158 * buckle, 117, land);
      hz = mix(mix(hz, 432, ease(flat, 0.04, 0.54)), 353, land);
      pitch = mix(pitch + 0.14 * buckle - 0.47 * land, -PI / 2, roll);
      headPitch = mix(headPitch + 0.23 * land, 0.035, ease(flat, 0.8, 1));
      tilt = (tilt - 0.29 * buckle) * (1 - roll);
      yaw = (yaw - 0.13 * buckle) * (1 - roll);
    }
    const pelvis = v(hx, hy, hz),
      spine = rotate(pitch, yaw, tilt);
    const local = (x, y, z) => v(x, y, z).applyQuaternion(spine).add(pelvis);
    const targetYaw = apply
      ? Math.atan2(apply.position.x - hx, apply.position.z - hz) * apply.weight
      : mix(lookYaw + cue.turn, yaw, drop);
    gaze = current && dt > 0 ? mix(gaze, targetYaw, -Math.expm1(-dt * 13)) : targetYaw;
    const limit = low || call ? 0.31 : 1;
    const neckYaw = clamp(gaze - yaw, -limit, limit);
    const neck = rotate(
      headPitch +
        cue.down +
        0.15 * cue.nod +
        (clamp(lookPitch, low ? -0.2 : -0.72, low ? 0.26 : 0.85) +
          0.067 * gesture * sin(t * 7.2 + seed)) *
          (1 - flat),
      neckYaw * (1 - flat),
      call ? 0.13 : 0.042 * gesture + gestureSide * 0.087 * cue.attend - 0.07 * cue.strain,
    );
    const next = {
      pelvis,
      spine,
      neck,
      extension: v(compress ? 1 : 0, 0, 0),
      expression: v(
        gesture + 0.44 * cue.accent + 0.37 * cue.attend,
        brace || chest || rest ? 1 - flat : Math.max(concern, call || kneel ? 0.53 : 0),
        call ? 1 : 0,
      ),
      cloth: v(1, low ? 0.9 : 1, 1.07),
      waist: rotate(
        mix(low ? 0.37 : mix(pitch * 0.4, -0.12, seat), -PI / 2, land),
        walk ? -swing * motion * 0.09 : 0,
        walk ? 0.044 * beat : 0,
      ),
      hem: rotate(
        mix(
          low ? -0.29 : crouch || rest ? -0.69 : kneel ? -0.36 : compress ? -0.08 : -0.39 * drop,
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
    const caseGrip = carry ? 1 : point && kind === "mira" ? depth : 0;
    let caseRotation, caseCenter;
    if (caseGrip) {
      // Express the staged case's orientation and descent in the actor's frame.
      const angle = input.yaw || 0;
      caseRotation = rotate(0, -angle).multiply(
        new T.Quaternion().setFromEuler(new T.Euler(0.22 * (1 - drop), angle * (1 - drop), 0)),
      );
      caseCenter = v(0, 1105 + sin(phase * PI * 4) * 18, 312).lerp(v(postX, 2, postZ), drop);
    }
    for (const { s } of sides) {
      const step = s * swing;
      const cycle = phase + (s < 0 ? 0.5 : 0);
      let ankle = v(s * 110, 74, s * 29);
      let shoe = rotate(0, s * 0.13);
      let kneePoint;
      if (walk) {
        ({ ankle, shoe } = footfall(cycle, speed, run, s));
      } else if (pivot) {
        // Step around with the case. Between lifts, counter the root turn
        // about the planted foot so neither sole spins on the carpet.
        const start = s > 0 ? 0 : 0.25;
        const first = ease(pivot, start, start + 0.25);
        const last = ease(pivot, start + 0.5, start + 0.75);
        const angle = PI * (pivot - mix(first * (start + 0.375), 1, last));
        ankle.applyAxisAngle(up, angle);
        ankle.y += 43 * (sin(PI * first) + sin(PI * last));
        shoe = rotate(0, angle + s * 0.13);
      } else if (brace || crouch) ankle.set(s * 174, 74, s * 66);
      else if (rest || input.chair) {
        // The root retreats to the chair. Keep both planted soles in world space.
        const slide = rest ? 320 * depth : 0;
        ankle.set(s * 148 - slide * sin(0.1), 74, 72 + s * 47 + slide * cos(0.1));
      } else if (low || kneel || compress || drop) {
        const plant = crawl ? stepAt(cycle, 850, 0.5) : null;
        const z = plant ? -140 + plant.z : low ? 28 : kind === "mira" ? 94 : -126;
        const lateral = shuffle ? stepAt(cycle, 360, 0.5) : null;
        const lift = plant ? plant.lift : lateral ? Math.abs(shuffle) * lateral.lift : 0;
        const offset = lateral ? lateral.z * shuffle : 0;
        kneePoint = v(s * 143 + offset, 70 + 28 * lift, z);
        const weight = drop || 1;
        ankle.lerp(v(s * 158 + offset, 112 + 49 * lift, z - 405), weight);
        shoe.slerp(rotate(0.21, s * 0.24), weight);
        kneePoint.multiplyScalar(weight);
      }
      const knee = v(s * (crouch ? 0.45 : 0.12), 0, 1);
      if (flat) {
        const step = s > 0 ? ease(flat, 0.04, 0.32) : ease(flat, 0.26, 0.59);
        const settle = s > 0 ? ease(flat, 0.47, 0.94) : ease(flat, 0.59, 1);
        ankle.z = mix(mix(ankle.z, s > 0 ? 602 : 846, step), 1175, settle);
        ankle.x += s * (35 * step - 27 * settle);
        ankle.y += 68 * sin(PI * step) + 7 * settle + 28 * sin(PI * settle);
        shoe.slerp(rotate(-1.47, s * 0.22, -s * 0.14), settle);
        knee.lerp(v(s * 0.1, 1, 0), land);
      }
      let wrist = local(s * (rig.shoulder + 65), -67 + breath * 4, 102 + s * 17);
      let hand = rotate(-0.14, s * 0.04, -s * 0.14),
        elbow = v(s * 0.58, -0.45, -1);
      let curl = point && s > 0 ? 1.56 : call && s < 0 ? 0.48 : walk ? 0.26 : compress ? 0 : 0.15;
      if (walk && !carry && !(call && s < 0) && !(point && s > 0)) {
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
          // Support the weight on a diagonal pair. Each palm and opposite
          // knee stay still for half a stride while the other pair advances.
          const palm = stepAt(cycle + 0.5, 850, 0.5);
          wrist = v(s * 222, 33 + palm.lift * 69, 321 + palm.z);
          hand = align(front, v(-s, 0, 0));
          elbow = v(s * 0.78, 0.05, -1);
        } else if (gripping === s) {
          // Place the palm against the outside face of the square post.
          // Reach around the far edge with the fingers, thumb on the near edge.
          const q = rotate(0, input.postYaw || 0);
          wrist = v(s * 62, 0, -39)
            .applyQuaternion(q)
            .add(v(postX, 298, postZ));
          hand = q.multiply(align(front, up));
          elbow = v(s, -0.83, -0.3);
          curl = 0.65;
        } else {
          // Cover the crown and nape in the head's frame as the gaze moves.
          const q = spine.clone().multiply(neck);
          wrist = v(s * 127, s * 20 + 63, -107)
            .applyQuaternion(q)
            .add(local(0, 589, 10));
          hand = q.multiply(align(v(-s, 0.14, -0.18), down));
          elbow = v(s * 0.58, -1, 0.76);
        }
      } else if (compress) {
        wrist = v(s * 41, 281 - 44 * depth + (s > 0 ? 40 : 0), 343);
        hand = align(v(-s, 0.055, 0.13), v(0, 0, -1));
        elbow = v(s, 0, -0.35);
      } else if (kind === "mira" && (pose === "standby" || pose === "kneel")) {
        // Rest both palms along the sloping pleats, clear of the patient.
        // A fixed target lets her lean towards the rescuer without sliding.
        wrist = v(s * 152, 362, 88 + 2 * s);
        hand = align(v(-s * 0.09, -0.82, 0.58), v(-s, 0, 0));
        elbow = v(s, 0, -0.45);
        curl = 0.04;
      } else if (pose === "standby") {
        wrist = v(s * 148, 355, -121);
        hand = align(v(0, -0.46, 0.8), up);
        elbow = v(s, 0, -1);
      } else if (pose === "clear") {
        wrist = v(s * 239, 738, 126);
        hand = align(v(0.13 * s, 1, 0.14), v(0, 0, -1));
        elbow = v(s, -1, -0.35);
      } else if (apply || (pose === "check" && s === (handSide || 1))) {
        if (apply) {
          wrist = v(s * 180, 340, 218);
          if (s === apply.hand) wrist.lerp(apply.position.clone().add(v(0, 24, -72)), apply.weight);
        } else wrist = v(s * 118, 253 + 20 * sin(time * 8 + s), 224);
        hand = align(front, v(-s, 0, 0));
        elbow = v(s, 0.3, -0.4);
      } else if (kneel || crouch) {
        wrist = v(s * 185, kneel ? 335 : 513, kneel ? 133 : 345);
        hand = rotate(-0.55, 0, -s * 0.25);
      } else if (call && s < 0) {
        wrist = v(-144, -23, 48)
          .applyQuaternion(neck)
          .add(v(0, 589, 10))
          .applyQuaternion(spine)
          .add(pelvis);
        hand = spine
          .clone()
          .multiply(neck)
          .multiply(rotate(PI - 0.35));
        elbow = v(-0.68, -1, 0.53);
      } else if (brace) {
        wrist = local(s * 141, 585, 96);
        hand = align(v(-s * 0.34, 0.95, -0.14), v(0, 0, -1));
        elbow = v(s * 0.65, -0.65, 0.95);
      } else if ((rest || chest) && s > 0) {
        const support = mix(cue.raise, 1, seat);
        wrist.lerp(local(136 - 52 * seat, 173 + 107 * seat, 168), support);
        wrist.z += 54 * sin(PI * support);
        hand.slerp(
          align(v(-0.9, 0.36, 0).applyQuaternion(spine), up.clone().applyQuaternion(spine)),
          support,
        );
        elbow.lerp(v(0.9, -1, 0.07), support);
      } else if ((chest || rest) && s < 0) {
        wrist = local(-65, 317 + 40 * seat, 165);
        hand = align(v(0.87, 0.38, 0).applyQuaternion(spine), up.clone().applyQuaternion(spine));
        elbow = v(-0.9, -1, 0.08);
      } else if (point && s > 0) {
        wrist = local(147, 437, 546);
        hand = align(v(-0.12, 0.05, 1), up);
        elbow = v(0.5, -1, -0.15);
      } else if (pose === "idle" && s < 0 && startled > 0) {
        wrist.lerp(local(-124, 342, 188), startled);
        hand.slerp(align(v(0.48, 0.79, -0.22), v(0, 0, -1)), startled);
        elbow.lerp(v(-0.64, -1, 0.13), startled);
      } else if (pose === "idle" || call) {
        const relax = sin(t * 1.49 + seed + s);
        wrist.z += 24 * relax - (menu ? 18 : 0);
        curl = 0.25 + 0.09 * relax;
        if (s === gestureSide && cue.raise) {
          // The elbow leads out. Turn the palm up and uncurl the fingers
          // towards the end of the arc, with a smaller beat on each phrase.
          const lift = cue.raise;
          const emphasis = 0.77 * cue.accent + 0.23 * gesture;
          const open = ease(lift, 0.12, 1);
          const reach = local(
            s * (142 + 62 * emphasis),
            145 + 114 * emphasis - 38 * cue.indicate,
            272 + 108 * emphasis + 143 * cue.indicate,
          );
          wrist.lerp(reach, lift);
          wrist.x += s * 52 * sin(PI * lift);
          wrist.y += 42 * sin(PI * lift);
          const palm = align(v(-s * 0.48, 0.1 + emphasis * 0.37, 1), v(s, 0.62, 0));
          if (cue.indicate) palm.slerp(align(v(-0.15, -0.34, 1), v(-1, 0.39, 0)), cue.indicate);
          hand.slerp(palm, open);
          elbow.lerp(v(s * 0.72, -1, -0.45), lift);
          curl = mix(curl, 0.12 - 0.08 * emphasis, open);
        }
      }
      if (caseGrip) {
        wrist.lerp(
          v(s * 139, 30, -61)
            .applyQuaternion(caseRotation)
            .add(caseCenter),
          caseGrip,
        );
        hand.slerp(align(front, up).premultiply(caseRotation), caseGrip);
        elbow.lerp(v(s * 0.73, -1, -0.36), caseGrip);
        curl = mix(curl, 0.13, caseGrip);
      }
      if (flat) {
        const release = ease(flat, s > 0 ? 0.16 : 0.33, s > 0 ? 0.62 : 0.78);
        const settle = ease(flat, 0.56, s > 0 ? 0.89 : 1);
        wrist.lerp(local(s * 381, -28, 129), release).lerp(v(s * 315, 47, 414), settle);
        wrist.y = Math.max(wrist.y, 45 + 117 * (1 - release));
        hand.slerp(align(v(s * 0.14, -0.1, 1), v(-s, 0, 0)), release);
        elbow.lerp(v(s, -0.12, 0.1), release);
      }
      Object.assign(next, {
        ["contact" + s]: kneePoint ?? v(),
        ["lock" + s]: v(kneePoint ? drop || 1 : 0, curl, 0),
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
    const action = gripping ? "grip" + gripping : signalMoving ? "moving" + pose : pose;
    if (previous !== action) {
      from = current;
      elapsed = 0;
      previous = action;
    }
    elapsed += Math.max(0, dt);
    const duration = gripping ? 0.46 : low || crouch || call ? 0.34 : 0.24;
    if (from && dt > 0 && elapsed < duration && !fall && !lying && !rest) {
      const t = ease(elapsed, 0, duration);
      for (const key in next) {
        const val = next[key];
        if (val.isQuaternion) val.slerp(from[key], 1 - t);
        else val.lerp(from[key], 1 - t);
      }
      // A lifting hand passes outside the torso instead of cutting through it.
      if (call !== from.expression.z > 0.5) {
        next["wrist-1"].x -= 96 * sin(t * PI);
        next["wrist-1"].z += 158 * sin(t * PI);
      }
      if (low && from["lock1"].x === 1) {
        next.pelvis.y += 46 * sin(t * PI);
      }
    } else from = null;
    current = next;
    hips.position.copy(next.pelvis);
    hips.quaternion.copy(next.waist);
    torso.quaternion.copy(next.waist).invert().multiply(next.spine);
    skirt.quaternion.copy(next.waist).invert().multiply(next.hem);
    // Leave room behind the pleats for the pelvis to counter-rotate.
    if (kind === "mira") skirt.scale.z = 1.17;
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
    const lean = ease(
      up.clone().applyQuaternion(next.neck).applyQuaternion(next.spine).z,
      0.36,
      0.98,
    );
    pony.rotation.x =
      0.045 * sin(t * 3.5) + (walk ? 0.13 * sin(phase * 4 * PI - 0.61) : 0) - lean * 0.55;
    pony.rotation.z = lean * 0.58 + (walk ? 0.14 * swing : 0.035 * sin(t * 2) + flat * 1.31);
    pony.position.z = -117 + flat * 94;
    const squeeze = brace ? 0.61 * sin(PI * depth) : 0.53 * cue.strain;
    const openness = (1 - blinkAt(t + seed + 0.42)) * (1 - squeeze) * (1 - ease(flat, 0.28, 0.49));
    // Eyes acquire a new target first, then recenter as the neck catches up.
    const eyeLead = targetYaw - yaw - neckYaw;
    mesh.material.userData.gaze.set(
      clamp(cue.eyesX + 13 * eyeLead, -4.8, 4.8) * (1 - flat),
      cue.eyesY - (apply || compress || kneel ? 1.5 : 0),
      openness,
    );
    eyes.scale.y = Math.max(0.01, openness);
    eyes.position.y = 67 - 2.4 * (1 - openness);
    eyes.position.z = -17 * (1 - ease(openness, 0, 0.4));
    lashes.position.z = -17 * ease(openness, 0.15, 0.45);
    const syllable = 0.75 + 0.42 * sin(time * 26 + seed) + 0.28 * sin(time * 17);
    mouth.scale.x = 1 - 0.095 * talk * syllable;
    mouth.scale.y =
      0.18 +
      talk * syllable +
      (chest || rest ? (0.47 - 0.24 * seat + 0.12 * breath - 0.21 * cue.strain) * (1 - flat) : 0);
    jaw.position.y = 5 - 6 * mouth.scale.y;
    brows.forEach((b, i) => {
      const { x: emphasis, y: tension } = next.expression;
      b.position.y = 93 + emphasis * (i ? 6 : 4) + tension * 5 - squeeze * 9;
      b.rotation.z = (i ? 1 : -1) * (0.07 * emphasis - 0.29 * tension - 0.14 * squeeze);
    });
    // Phone geometry is parented to the head. Drive it from the hand, even
    // while the hand is lifting to the ear or lowering to the waist.
    phone.scale.setScalar(Math.max(0.00001, ease(next.expression.z, 0.05, 0.23)));
    if (next.expression.z) {
      const inverseHead = next.spine.clone().multiply(next.neck).invert();
      phone.position
        .set(29, -59, 0)
        .applyQuaternion(next["hand-1"])
        .add(next["wrist-1"])
        .sub(next.pelvis)
        .sub(head.position.clone().applyQuaternion(next.spine))
        .applyQuaternion(inverseHead);
      phone.quaternion.copy(inverseHead).multiply(next["hand-1"]).multiply(rotate(PI));
    }
    shadow.scale.copy(next.shadow);
    shadow.position.copy(next.center);
    for (const { s, thigh, shin, foot, upper, fore, hand, finger, fold } of sides) {
      const hip = next.pelvis.clone().add(v(s * 86, 0, 0));
      const contactWeight = next["lock" + s].x;
      const target = next["contact" + s].clone();
      if (contactWeight > 0 && contactWeight < 1) {
        limb(thigh, shin, hip, next["ankle" + s], next["knee" + s], 420, 410);
        // Keep leg lengths through the descent. Only pin the knee once
        // it has almost reached the carpet.
        target.divideScalar(contactWeight).lerp(shin.position, 1 - ease(contactWeight, 0.86, 1));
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
      finger.rotation.z = -s * next["lock" + s].y;
    }
  }
  update();
  previous = current = undefined;
  return { root, update };
}
