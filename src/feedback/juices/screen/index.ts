// The screen group: four fired juices that act on the whole view, through the element marked as the screen
// (data-juice-channel="screen") and the shared overlay.
import type { FiredDef } from '../../../core/registry.js'
import { screenFlash } from './screenFlash.js'
import { screenShake } from './screenShake.js'
import { vignette } from './vignette.js'
import { zoom } from './zoom.js'

export { screenFlash, screenShake, vignette, zoom }

// The whole group, to register in one call: use(...screen).
export const screen: FiredDef<any>[] = [screenShake, zoom, screenFlash, vignette]
