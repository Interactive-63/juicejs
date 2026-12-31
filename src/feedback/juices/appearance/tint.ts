// Tint: washes one of the target's colours to another and back, such as its background or its stroke.
import type { FiredDef } from '../../../core/registry.js'
import { pulse } from '../../pulse.js'

interface TintParams {
  color: string
  /** A colour property as CSS writes it: background-color, color, border-color, outline-color, fill or stroke. */
  property: string
  attack: number
}

export const tint: FiredDef<TintParams> = {
  name: 'tint',
  kind: 'fired',
  defaults: { color: '#fff', property: 'background-color', attack: 40, duration: 300 },
  args: ['color', 'property'],
  reduced: 'safe',
  paints: true,
  // The property's CSS name becomes the name a keyframe takes (background-color to backgroundColor).
  play: (ctx, p) =>
    ctx.animate(pulse(ctx, { [p.property.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())]: p.color }, p)),
}
