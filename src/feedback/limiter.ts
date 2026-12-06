// Real time for the rules that must hold on a page whose clock never starts, and the flash limiter that
// shares one sliding second between every flashing juice on the page.
import { config } from '../core/config.js'

const FLASH_WINDOW_MS = 1000

const starts: number[] = []

// The animation timeline's time in ms, which cooldowns and the limiter measure by.
export function now(): number {
  return document.timeline.currentTime as number
}

// Whether a flash may start at time t, counting it when it may. A limit of 0 lets every flash through.
export function flash(t: number): boolean {
  const limit = config().flashLimit
  while (starts.length && t - starts[0]! >= FLASH_WINDOW_MS) starts.shift()
  return !limit || (starts.length < limit && !!starts.push(t))
}
