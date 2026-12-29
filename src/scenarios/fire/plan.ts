// Metres, +Y up. The flat looks down -Z. After the lift lobby turn east (+X).
export const hall = -2.2;
export const stairDoor = 7;
export const firstStep = 9;
export const tread = 0.31;
export const flight = 9;
export const landing = 1.5;
export const secondStep = firstStep + tread * flight + landing;
export const outside = 17;
export const meeting = 26;
export const drop = 3;
export const start = { x: 0, z: 5.45 };
export const flatWidth = 3.6;
export const aperture = 0.8;
export const openFlatDoor: Bounds = [-aperture - 0.05, -aperture + 0.05, -2 * aperture, 0];
export const doorCloseTime = 0.56;
export const stairWidth = 1.3;
export const radius = 0.26;

export function floorAt(x: number) {
  const fraction = (start: number) => Math.min(1, Math.max(0, (x - start) / (tread * flight)));
  return -(drop / 2) * (fraction(firstStep) + fraction(secondStep));
}

export type Bounds = [left: number, right: number, front: number, back: number, height?: number];
export const walls: Bounds[] = [
  [-4, -flatWidth, -5, 8],
  [flatWidth, 4, 0, 8],
  [-4, 4, 7.6, 8],
  [-4, -aperture, -0.08, 0.08],
  [aperture, 7, -0.08, 0.08],
  // Include the lift surround, flat doors and mailboxes on the north
  // wall. A single smooth boundary also lets players slide along it.
  [-4, 7, -5, -4.06],
  // Recesses and handrails leading into the protected stair.
  [6.9, 17, -5, hall - stairWidth],
  [6.9, 17, hall + stairWidth, 0.1],
  [16.8, outside, -10, hall - stairWidth],
  [16.8, outside, hall + stairWidth, 6],
  // Furniture and planters.
  [2.5, 3.6, 2.38, 5.46, 1.06],
  [1.05, 1.98, 2.92, 4.82, 0.56],
  [1.34, 3.6, 0, 0.7, 1.5],
  [-3.6, -2.92, 2.7, 5.4, 0.7],
  [-3.6, -2.64, 6.35, 7.6, 1.45],
  [17, 30, -9, -6.2, 1.2],
  [17, 30, 1.8, 6, 1.2],
  [28, 30, -9, 6, 1.2],
  [26.88, 27.15, hall - 0.14, hall + 0.14, 2.6],
  [25.6, 26.14, hall - 1.55, hall - 1.03, 1.8],
];
// Leave an arm's length at closed doors for the crawl pose and the door check.
// Extend across the approach so a player sidestepping along a wall can line up.
export const flatGate: Bounds = [-flatWidth, flatWidth, -0.08, 0.5];
export const stairGate: Bounds = [6.5, 7.1, -4.4, 0];
export const returnGate: Bounds = [16.8, 17, hall - stairWidth, hall + stairWidth];
