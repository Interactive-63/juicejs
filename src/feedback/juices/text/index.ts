// The text group: four fired juices that float a little text or change an element's text in motion.
import type { FiredDef } from '../../../core/registry.js'
import { countUp } from './countUp.js'
import { floatText } from './floatText.js'
import { roll } from './roll.js'
import { scramble } from './scramble.js'

export { countUp, floatText, roll, scramble }

// The whole group, to register in one call: use(...text).
export const text: FiredDef<any>[] = [floatText, countUp, scramble, roll]
