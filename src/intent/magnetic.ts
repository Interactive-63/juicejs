// magnetic: the element is drawn towards the pointer before it is touched, a share of the distance and never
// more than its cap, and springs home when the pointer leaves. Built on near; off under reduced motion.
import { feel } from '../core/feel.js'
import type { AttachedDef } from '../core/registry.js'
import { NEAR_RADIUS, nearness } from './near.js'

export const magnetic: AttachedDef<{ strength: number; radius: number; max: number }> = {
  name: 'magnetic',
  kind: 'attached',
  layer: 'intent',
  // Strength is the share of the pointer's offset the element moves by; max caps that move, in px.
  defaults: { strength: 0.05, radius: NEAR_RADIUS, max: 24 },
  args: ['strength', 'radius', 'max'],
  reduced: 'off',

  attach(el, p, api) {
    const mover = api.move(el)
    return nearness(el, p.radius, api, (value, _x, _y, dx, dy) => {
      const pull = value ? p.strength * feel().intensity : 0
      const length = Math.hypot(dx, dy) * pull
      const cap = length > p.max ? p.max / length : 1
      mover.to({ x: dx * pull * cap, y: dy * pull * cap }, { spring: api.feel('press') })
    })
  },
}
