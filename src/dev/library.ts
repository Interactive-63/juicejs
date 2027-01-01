// Every juice and named blend the library has, so the checker can tell one a site has not registered from one that
// does not exist. Imported by name: an import of a whole entry makes the build add to that entry's file.
import type { JuiceDef } from '../core/registry.js'
import { appearance, audio, blends, flow, haptics, particles, screen, text, timing, transform } from '../feedback/index.js'
import { drag, edge, hold, intent, linger, magnetic, near, patience, press, quiet, reorder, tilt, toward } from '../intent/index.js'
import { become, follow, open, smooth, travel } from '../motion/index.js'

/** Each juice's definition, and the code that registers it. */
export const library = new Map<string, [def: JuiceDef, how: string]>()

for (const def of [become, follow, open, smooth, travel]) library.set(def.name, [def, `use(${def.name}) from @interactive-63/juicejs/motion`])
for (const def of [drag, edge, hold, intent, linger, magnetic, near, patience, press, quiet, reorder, tilt, toward]) {
  library.set(def.name, [def, `use(${def.name}) from @interactive-63/juicejs/intent`])
}
for (const [group, juices] of Object.entries({ appearance, audio, flow, haptics, particles, screen, text, timing, transform })) {
  for (const def of juices) library.set(def.name, [def, `use(...${group}) from @interactive-63/juicejs/feedback`])
}

/** The named blends' names. */
export const BLENDS = Object.keys(blends)
