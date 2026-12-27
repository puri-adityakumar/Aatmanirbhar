// Metres, Y up. Bounds describe the surfaces, before padding for body or camera.
export const room = { left: -3.25, right: 3.05, front: -2.55, back: 3.45 };
export const desk = { left: -0.67, right: 0.75, front: -0.339, back: 0.509 };
export const legs = [
  [-0.608, -0.295],
  [-0.608, 0.427],
  [0.686, -0.295],
  [0.686, 0.427],
].map(([x, z]) => ({
  left: x - 0.0395,
  right: x + 0.0395,
  front: z - 0.0395,
  back: z + 0.0395,
}));

export const fixtures = [
  { left: -0.9, right: 1, front: 2.585, back: 3.335, top: 0 }, // NPC shelter
  { left: 0.01, right: 1.57, front: room.front, back: -2.065, top: 0.09 },
  { left: room.left, right: -2.775, front: -0.72, back: 1.2, top: 0.55 },
  { left: 2.125, right: room.right, front: room.front, back: -1.775, top: 0.55 },
  { left: -2.48, right: -1.32, front: room.front, back: -2.41, top: 1.48 },
  { left: -2.43, right: -2.12, front: room.front, back: -2.34, top: 0.29 },
  { left: -1.38, right: -0.92, front: room.front, back: -2.385, top: 0.91 },
  { left: -0.89, right: -0.025, front: room.front, back: -2.477, top: 2.55 },
  { left: 2.93, right: room.right, front: room.front, back: room.back, top: 2.55 },
];

type Point = { x: number; z: number };
export type Obstacle = Point & { radius: number };
type Bounds = typeof desk;
export const radius = 0.155;

export function insideDesk(x: number, z: number, pad = 0) {
  return x > desk.left - pad && x < desk.right + pad && z > desk.front - pad && z < desk.back + pad;
}

export function nearDesk(p: Point) {
  return insideDesk(p.x, p.z, 0.66);
}

export function canStand(p: Point) {
  const dx = p.x - clamp(p.x, desk.left, desk.right);
  const dz = p.z - clamp(p.z, desk.front, desk.back);
  return dx * dx + dz * dz >= radius * radius - 1e-10;
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

type Body = Point & { vx: number; vz: number; crouched: boolean };

// Remove only the inward velocity. Retaining the tangent allows the player to
// slide, and avoids accumulating speed while pushing against a wall.
function separate(p: Body, x: number, z: number, gap: number) {
  const dx = p.x - x,
    dz = p.z - z;
  if (dx * dx + dz * dz >= gap * gap) return;
  const distance = Math.hypot(dx, dz);
  const nx = distance ? dx / distance : 1,
    nz = distance ? dz / distance : 0;
  p.x = x + nx * gap;
  p.z = z + nz * gap;
  const inward = Math.min(0, p.vx * nx + p.vz * nz);
  p.vx -= inward * nx;
  p.vz -= inward * nz;
}

function pushOut(p: Body, box: Bounds) {
  const x = clamp(p.x, box.left, box.right);
  const z = clamp(p.z, box.front, box.back);
  separate(p, x, z, radius);
}

export function collide(p: Body, obstacles: readonly Obstacle[]) {
  const startX = p.x,
    startZ = p.z;
  for (const obstacle of obstacles) {
    separate(p, obstacle.x, obstacle.z, radius + obstacle.radius);
  }
  // An NPC can appear already overlapping the player. Limit the correction
  // per substep so even a deep overlap cannot force a body through furniture.
  if (obstacles.length) {
    const push = Math.hypot(p.x - startX, p.z - startZ);
    if (push > 0.08) {
      p.x = startX + ((p.x - startX) * 0.08) / push;
      p.z = startZ + ((p.z - startZ) * 0.08) / push;
    }
  }
  for (const box of fixtures) pushOut(p, box);
  if (p.crouched) {
    for (const leg of legs) pushOut(p, leg);
  } else pushOut(p, desk);

  const x = clamp(p.x, room.left + radius, room.right - radius);
  const z = clamp(p.z, room.front + radius, room.back - radius);
  if (x !== p.x) p.vx = 0;
  if (z !== p.z) p.vz = 0;
  p.x = x;
  p.z = z;
}
