import type { Box3, Ray, Vector3 } from "three";

// The ray runs from the player's eye toward the shoulder camera. Testing
// only the intersection can lose the entire camera arm on a tiny turn past
// a post. Start retracting as the line of sight approaches an edge.
export function cameraClearance(ray: Ray, box: Box3, reach: number, point: Vector3) {
  const nearest = box.distanceToPoint(ray.origin);
  if (nearest === 0) return 0;
  if (nearest > reach) return reach;
  // Gap divided by range estimates angular clearance. The 3.2 m/radian
  // slope keeps an ordinary turn smooth at either end of the arm.
  for (let at = 0.05; at < reach; at += 0.05) {
    const gap = box.distanceToPoint(ray.at(at, point));
    reach = Math.min(reach, at + (3.2 * gap) / at);
  }
  // A very thin object can fall between samples. Always apply the exact
  // collision limit as well, even on a fast turn or the first frame.
  return ray.intersectBox(box, point) ? Math.min(reach, point.distanceTo(ray.origin)) : reach;
}
