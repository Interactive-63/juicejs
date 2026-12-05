// The rate clock time runs at against real time: 1 is normal speed and 0 holds everything on the clock still.
import { warn } from './warn.js'

let rate = 1

export const time = {
  // The current rate.
  get rate(): number {
    return rate
  },

  // Sets the rate. Time cannot run backwards, so a negative rate is held at 0.
  scale(next: number): void {
    if (process.env.NODE_ENV !== 'production' && next < 0) warn(`time.scale(${next}) is below 0; holding time at 0.`)
    rate = Math.max(next, 0)
  },
}
