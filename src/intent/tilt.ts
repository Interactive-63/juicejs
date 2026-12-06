// tilt: the element turns so the side nearest the pointer comes towards the viewer, fullest at its edges and
// fading out across near's range. Built on near; needs perspective on its parent; off under reduced motion.
import { feel } from '../core/feel.js'
import type { AttachedDef } from '../core/registry.js'
import { warn } from '../core/warn.js'
import { NEAR_RADIUS, nearness } from './near.js'
import { unit } from './shared.js'

export const tilt: AttachedDef<{ max: number }> = {
  name: 'tilt',
  kind: 'attached',
  layer: 'intent',
  defaults: { max: 8 },
  args: ['max'],
  reduced: 'off',

  attach(el, p, api) {
    const mover = api.move(el)
    const parent = el.parentElement
    if (process.env.NODE_ENV !== 'production' && parent && getComputedStyle(parent).perspective == 'none') {
      warn('juice-tilt needs perspective on its parent element, which the author sets, or the tilt looks flat.', el)
    }
    return nearness(el, NEAR_RADIUS, api, (value, _x, _y, dx, dy) => {
      const box = api.rect(el)
      const angle = value * p.max * feel().intensity
      const x = unit(dx / (box.width / 2 || 1)) * angle
      const y = unit(dy / (box.height / 2 || 1)) * angle
      mover.to({ rotateX: y, rotateY: -x }, { spring: api.feel('press') })
    })
  },
}
