// The audio group: two fired juices that play a sound file or a synthesised tone, silent until a site turns
// sound on with config({ sound: true }).
import type { FiredDef } from '../../../core/registry.js'
import { blip } from './blip.js'
import { sound } from './sound.js'

export { blip, sound }

// The whole group, to register in one call: use(...audio).
export const audio: FiredDef<any>[] = [sound, blip]
