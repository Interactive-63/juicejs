// The checker's page: registers a few juices, so that others are missing, with a blend and two juices of its own.
import { define, use, type AttachedDef, type FiredDef } from '../../src/index.js'
import { bind } from '../../src/dom/index.js'
import { transform } from '../../src/feedback/index.js'
import { drag, press } from '../../src/intent/index.js'

const mine: AttachedDef = { name: 'mine', kind: 'attached', layer: 'motion', defaults: {}, args: ['size'], reduced: 'same', attach: () => () => {} }
const own: FiredDef = { name: 'own', kind: 'fired', defaults: {}, reduced: 'safe', play: () => undefined }

use(...transform, press, drag, mine, own)
define('mine', 'pop shake(4)')
bind()
document.body.dataset.ready = ''
