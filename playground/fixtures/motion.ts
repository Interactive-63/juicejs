// Puts the library's Motion functions and core on the window, for the browser suite to drive.
import { clock, config, feel, time } from '../../src/index.js'
import { move, spring, springAt } from '../../src/motion/index.js'
import { solveSpring } from '../../src/motion/solve.js'

const juice = { move, spring, springAt, solveSpring, clock, config, feel, time }

declare global {
  interface Window {
    juice: typeof juice
  }
}

window.juice = juice
document.body.dataset.ready = ''
