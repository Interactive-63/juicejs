// The transform group: nine fired juices that move, turn and scale an element on top of its own transform.
import type { FiredDef } from '../../../core/registry.js'
import { lift } from './lift.js'
import { pop } from './pop.js'
import { punch } from './punch.js'
import { rotate } from './rotate.js'
import { scale } from './scale.js'
import { shake } from './shake.js'
import { shift } from './shift.js'
import { squash } from './squash.js'
import { wiggle } from './wiggle.js'

export { lift, pop, punch, rotate, scale, shake, shift, squash, wiggle }

// The whole group, to register in one call: use(...transform).
export const transform: FiredDef<any>[] = [shift, rotate, scale, pop, punch, squash, shake, wiggle, lift]
