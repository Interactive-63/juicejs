// The appearance group: eight fired juices that change how an element looks rather than where it is.
import type { FiredDef } from '../../../core/registry.js'
import { blur } from './blur.js'
import { draw } from './draw.js'
import { fade } from './fade.js'
import { flash } from './flash.js'
import { flicker } from './flicker.js'
import { glow } from './glow.js'
import { reveal } from './reveal.js'
import { tint } from './tint.js'

export { blur, draw, fade, flash, flicker, glow, reveal, tint }

// The whole group, to register in one call: use(...appearance).
export const appearance: FiredDef<any>[] = [fade, tint, flash, flicker, blur, glow, draw, reveal]
