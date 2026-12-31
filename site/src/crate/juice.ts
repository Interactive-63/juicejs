// Juice JS, straight from the library's source, with everything the crate uses of it. It does what the library's
// one-script build does on a page: registers every juice and defines the named blends.
import type { JuiceDef } from '../../../src/core/registry.js'
import * as feedback from '../../../src/feedback/index.js'
import { define, use } from '../../../src/index.js'
import * as intent from '../../../src/intent/index.js'
import * as motion from '../../../src/motion/index.js'

export { bind, parse } from '../../../src/dom/index.js'
export { attach, clock, config, play, preload, sounds, use } from '../../../src/index.js'
export { resist } from '../../../src/intent/index.js'
export { move, spring } from '../../../src/motion/index.js'

// Everything an entry exports that is a juice.
const juicesOf = (entry: object) => Object.values<any>(entry).filter((value) => value.kind) as JuiceDef[]

use(...[motion, intent, feedback].flatMap(juicesOf))
define(feedback.blends)
