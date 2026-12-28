import type { Box3, Ray, Vector3 } from "three";

// The ray runs from the player's eye toward the shoulder camera. Testing
// only the intersection can lose the entire camera arm on a tiny turn past
// a post. Start retracting as the line of sight approaches an edge.
export function cameraClearance(ray: Ray, box: Box3, reach: number, point: Vector3) {
  const nearest = box.distanceToPoint(ray.origin);
  if (reach <= 0 || nearest === 0) return 0;
  if (nearest > reach) return reach;
  // The actual intersection is a hard stop even on a fast turn.
  if (ray.intersectBox(box, point)) reach = Math.min(reach, point.distanceTo(ray.origin));

  // Gap divided by range estimates angular clearance. The 3.2 m/radian
  // slope limits the retraction speed during an ordinary turn.
  const limit = (at: number) => at + (3.2 * box.distanceToPoint(ray.at(at, point))) / at;
  // The limit has one minimum along the ray. Narrow in on it instead of
  // sampling at a fixed spacing that might skip a nearby thin corner.
  let lo = 0,
    hi = reach;
  while (hi - lo > 0.0001) {
    const third = (hi - lo) / 3;
    const a = lo + third,
      b = hi - third;
    if (limit(a) < limit(b)) hi = b;
    else lo = a;
  }
  return Math.min(reach, limit((lo + hi) / 2));
}
