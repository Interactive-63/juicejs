// The rate clock time runs at against real time. The clock reads it every frame; the time controller sets it.

export let rate = 1

// Sets the rate.
export function setRate(next: number): void {
  rate = next
}
