// The haptics group: one fired juice that vibrates the device.
import type { FiredDef } from '../../../core/registry.js'
import { vibrate } from './vibrate.js'

export { vibrate }

// The whole group, to register in one call: use(...haptics).
export const haptics: FiredDef<any>[] = [vibrate]
