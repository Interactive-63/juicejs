// Seeded noise for shake, drawn from the generator it is handed so a fixed seed gives the same shake.

// A random offset from -1 up to 1.
export function noise(rand: () => number): number {
  return rand() * 2 - 1
}
