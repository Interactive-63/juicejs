// The time group: two fired juices that freeze or slow every Juice JS animation and the clock.
import type { FiredDef } from '../../../core/registry.js'
import { freeze } from './freeze.js'
import { timeScale } from './timeScale.js'

export { freeze, timeScale }

// The whole group, to register in one call: use(...timing). Not named time, which is the core's controller.
export const timing: FiredDef<any>[] = [freeze, timeScale]
