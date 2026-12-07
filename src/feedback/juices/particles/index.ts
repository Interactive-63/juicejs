// The particles group: three fired juices that throw particles on one canvas over the page, sharing one emitter.
import type { FiredDef } from '../../../core/registry.js'
import { burst } from './burst.js'
import { confetti } from './confetti.js'
import { sparks } from './sparks.js'

export { burst, confetti, sparks }

// The whole group, to register in one call: use(...particles).
export const particles: FiredDef<any>[] = [burst, confetti, sparks]
