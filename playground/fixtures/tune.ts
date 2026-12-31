// The tuning panel's test page: a probe juice that records each play with the numbers it was given, two named blends
// that use it, one with a duration given as a time role, one that holds the juice twice, one that names a juice nobody registered, and the panel, the checker and the feel set on the window.
import { define, feel, use } from '../../src/index.js'
import { bind } from '../../src/dom/index.js'
import { inspect, tune } from '../../src/dev/index.js'
import { press } from '../../src/intent/index.js'

interface Play {
  id: string
  amount: number
  x: number
  y: number
}

const plays: Play[] = []

use(
  {
    name: 'probe',
    kind: 'fired',
    defaults: { amount: 1, x: 0, y: 0 },
    args: ['amount'],
    reduced: 'safe',
    // Records the play and the numbers it was given.
    play(ctx, p) {
      const el = ctx.el as Element
      plays.push({ id: el.id || el.className, amount: p.amount as number, x: p.x as number, y: p.y as number })
    },
  },
  press,
)
define('tap', [{ type: 'probe', amount: 1 }])
define('enter', [{ type: 'probe', amount: 2, y: 16 }])
define('slow', [{ type: 'probe', duration: 'arrive' }])
define('twice', [
  { type: 'probe', amount: 1 },
  { type: 'probe', amount: 5 },
])
define('ghost', [{ type: 'unregistered' }])
bind()

const lib = { tune, inspect, feel, define, plays }

declare global {
  interface Window {
    tuneFixture: typeof lib
    closeTune?: () => void
  }
}

window.tuneFixture = lib
document.body.dataset.ready = ''
