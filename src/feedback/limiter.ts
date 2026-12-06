// Real time for the rules that must hold on a page whose clock never starts, and the flash limiter that
// shares one sliding second between every flashing juice on the page. A flash can be booked ahead, as each
// of a flicker's dips is.
import { config } from '../core/config.js'

const FLASH_WINDOW_MS = 1000

let starts: number[] = []

// The animation timeline's time in ms, which cooldowns and the limiter measure by.
export function now(): number {
  return document.timeline.currentTime as number
}

// Whether a flash may start `ahead` ms after time t, booking it when it may: it may while fewer than the
// limit start or are booked within a second either side of it. Flashes a second or more before t are
// forgotten. A limit of 0 lets every flash through.
export function flash(t: number, ahead = 0): boolean {
  const limit = config().flashLimit
  const at = t + ahead
  starts = starts.filter((start) => t - start < FLASH_WINDOW_MS)
  return !limit || (starts.filter((start) => Math.abs(start - at) < FLASH_WINDOW_MS).length < limit && !!starts.push(at))
}
