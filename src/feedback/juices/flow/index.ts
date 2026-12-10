// The flow group: four fired juices that hand a moment to the page, the author's CSS or the author's own code.
// `pause`, which splits a blend into steps, belongs to the runtime and has no file.
import type { FiredDef } from '../../../core/registry.js'
import { call } from './call.js'
import { event } from './event.js'
import { setVar } from './setVar.js'
import { toggleClass } from './toggleClass.js'

export { call, event, setVar, toggleClass }

// The whole group, to register in one call: use(...flow).
export const flow: FiredDef<any>[] = [event, toggleClass, setVar, call]
